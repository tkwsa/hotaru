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

	"github.com/tkwsa/hotaru/apps/server/internal/receiver"
	"github.com/tkwsa/hotaru/apps/server/internal/server"
)

const shutdownTimeout = 5 * time.Second

func run(cfg config, logger *slog.Logger) error {
	if err := cfg.check(); err != nil {
		return err
	}
	identity, err := receiver.ParseIdentity(cfg.splitBy)
	if err != nil {
		return fmt.Errorf("-split-by: %w", err)
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	srv := server.New(server.Options{
		AllowedOrigins: cfg.origins,
		AllowedHosts:   cfg.hosts,
		WebDir:         cfg.webDir,
		HistorySize:    cfg.history,
		LogsSize:       cfg.logs,
		MCP:            cfg.mcp,
		Logger:         logger,
	})
	go srv.Run(ctx)
	httpServers := []*http.Server{newHTTPServer(cfg.addr, srv.Handler())}
	if cfg.otlpAddr != "" {
		opts := receiver.Options{
			Record: srv.Record, Publish: srv.Publish, HoldBack: srv.HoldBack,
			Identity: identity, Logger: logger,
		}
		if cfg.logs > 0 {
			opts.RecordLog = srv.RecordLog
		}
		recv := receiver.New(opts)
		otlpServer := newHTTPServer(cfg.otlpAddr, recv.Handler())
		otlpServer.Protocols = receiver.Protocols()
		httpServers = append(httpServers, otlpServer)
		go recv.Run(ctx)
	}

	errs := make(chan error, len(httpServers)+1)
	for _, s := range httpServers {
		go serve(s, errs)
	}
	logger.Info("listening", "addr", cfg.addr, "otlpAddr", cfg.otlpAddr, "demo", cfg.demo)
	if cfg.demo {
		go runDemo(ctx, srv, errs)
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
