// Command hotaru-server streams communication events to the hotaru web UI.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/demo"
	"github.com/tkwsa/hotaru/apps/server/internal/receiver"
	"github.com/tkwsa/hotaru/apps/server/internal/server"
)

const shutdownTimeout = 5 * time.Second

func main() {
	addr := flag.String("addr", "localhost:8080",
		"address to listen on; use :8080 to accept connections from other hosts")
	otlpAddr := flag.String("otlp-addr", "localhost:4319",
		"address for the OTLP/HTTP traces receiver; empty disables it. 4319 leaves 4318 to an OpenTelemetry Collector")
	webDir := flag.String("web-dir", "",
		"directory of the built web UI (apps/web/dist, built with --mode server) to serve at /")
	demoMode := flag.Bool("demo", false, "generate fake communication events")
	origins := flag.String("allowed-origins", "",
		"comma-separated cross-origin hosts browsers may connect from, such as localhost:5173 (same-origin is always allowed)")
	flag.Parse()

	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	if err := run(config{
		addr:     *addr,
		otlpAddr: *otlpAddr,
		webDir:   *webDir,
		demo:     *demoMode,
		origins:  splitList(*origins),
	}, logger); err != nil {
		logger.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

type config struct {
	addr     string
	otlpAddr string
	webDir   string
	demo     bool
	origins  []string
}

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
		go func() {
			if err := s.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
				errs <- err
			}
		}()
	}
	logger.Info("listening", "addr", cfg.addr, "otlpAddr", cfg.otlpAddr, "demo", cfg.demo)
	if cfg.demo {
		go func() {
			generator := demo.NewGenerator(demo.GeneratorOptions{ErrorRate: demo.DefaultErrorRate})
			errs <- demo.Run(ctx, generator, demo.DefaultInterval, srv.Publish)
		}()
	}

	select {
	case <-ctx.Done():
	case err := <-errs:
		if err != nil {
			return err
		}
	}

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

func newHTTPServer(addr string, handler http.Handler) *http.Server {
	return &http.Server{Addr: addr, Handler: handler, ReadHeaderTimeout: 5 * time.Second}
}

func splitList(value string) []string {
	var items []string
	for item := range strings.SplitSeq(value, ",") {
		if item = strings.TrimSpace(item); item != "" {
			items = append(items, item)
		}
	}
	return items
}
