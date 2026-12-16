package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/demo"
	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/receiver"
	"github.com/tkwsa/hotaru/apps/server/internal/server"
)

const shutdownTimeout = 5 * time.Second

func run(cfg config, logger *slog.Logger) error {
	if cfg.webDir != "" {
		// Fail at startup rather than serve 404s for a mistyped path.
		info, err := os.Stat(cfg.webDir)
		if err != nil {
			return fmt.Errorf("-web-dir: %w", err)
		}
		if !info.IsDir() {
			return fmt.Errorf("-web-dir %q is not a directory", cfg.webDir)
		}
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	srv := server.New(server.Options{AllowedOrigins: cfg.origins, WebDir: cfg.webDir, Logger: logger})
	httpServers := []*http.Server{newHTTPServer(cfg.addr, srv.Handler())}
	if cfg.otlpAddr != "" {
		recv := receiver.New(receiver.Options{Publish: srv.Publish, Logger: logger})
		httpServers = append(httpServers, newHTTPServer(cfg.otlpAddr, recv.Handler()))
		go recv.Run(ctx)
	}

	errs := make(chan error, len(httpServers)+1)
	for _, s := range httpServers {
		go serve(s, errs)
	}
	logger.Info("listening", "addr", cfg.addr, "otlpAddr", cfg.otlpAddr, "demo", cfg.demo)
	if cfg.demo {
		go runDemo(ctx, srv.Publish, errs)
	}

	select {
	case <-ctx.Done():
	case err := <-errs:
		if err != nil {
			return err
		}
	}

	return shutdown(httpServers)
}

func newHTTPServer(addr string, handler http.Handler) *http.Server {
	return &http.Server{Addr: addr, Handler: handler, ReadHeaderTimeout: 5 * time.Second}
}

// serve runs s until it is shut down and reports any other failure on errs.
func serve(s *http.Server, errs chan<- error) {
	if err := s.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		errs <- err
	}
}

// runDemo publishes fake events until ctx ends.
func runDemo(ctx context.Context, publish func(event.CommunicationEvent) error, errs chan<- error) {
	generator := demo.NewGenerator(demo.GeneratorOptions{ErrorRate: demo.DefaultErrorRate})
	errs <- demo.Run(ctx, generator, demo.DefaultInterval, publish)
}

// shutdown stops every server, waiting up to shutdownTimeout.
func shutdown(httpServers []*http.Server) error {
	shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	// Shutdown does not wait for hijacked WebSocket connections; they end
	// when the process exits.
	var shutdownErrs []error
	for _, s := range httpServers {
		shutdownErrs = append(shutdownErrs, s.Shutdown(shutdownCtx))
	}
	return errors.Join(shutdownErrs...)
}
