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
)

func run(cfg config, logger *slog.Logger) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	var (
		servers   []*http.Server
		shutdowns []func(context.Context) error
		errs      = make(chan error, len(allServices))
	)
	for _, name := range cfg.services {
		tel, err := newTelemetry(ctx, name, cfg.otlpEndpoint)
		if err != nil {
			return err
		}
		shutdowns = append(shutdowns, tel.shutdown)
		svc := newService(name, tel, cfg)

		if name == loadgen {
			go svc.runLoad(ctx, cfg.interval, errs)
			continue
		}
		handler, err := svc.handler()
		if err != nil {
			return err
		}
		server := &http.Server{Addr: cfg.addr(name), Handler: handler, ReadHeaderTimeout: 5 * time.Second}
		servers = append(servers, server)
		go serve(name, server, logger, errs)
	}

	var runErr error
	select {
	case <-ctx.Done():
	case runErr = <-errs:
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	for _, s := range servers {
		runErr = errors.Join(runErr, s.Shutdown(shutdownCtx))
	}
	// Flush the spans still in the batchers.
	for _, shutdown := range shutdowns {
		runErr = errors.Join(runErr, shutdown(shutdownCtx))
	}
	return runErr
}

// serve runs server until it is shut down and reports any other failure on errs.
func serve(name string, server *http.Server, logger *slog.Logger, errs chan<- error) {
	logger.Info("listening", "service", name, "addr", server.Addr)
	if err := server.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		errs <- fmt.Errorf("%s: %w", name, err)
	}
}
