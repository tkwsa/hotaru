// Command hotaru-server streams communication events to the hotaru web UI.
package main

import (
	"context"
	"errors"
	"flag"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/demo"
	"github.com/tkwsa/hotaru/apps/server/internal/server"
)

const shutdownTimeout = 5 * time.Second

func main() {
	addr := flag.String("addr", "localhost:8080",
		"address to listen on; use :8080 to accept connections from other hosts")
	demoMode := flag.Bool("demo", false, "generate fake communication events")
	origins := flag.String("allowed-origins", "",
		"comma-separated cross-origin hosts browsers may connect from, such as localhost:5173 (same-origin is always allowed)")
	flag.Parse()

	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	if err := run(*addr, *demoMode, splitList(*origins), logger); err != nil {
		logger.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

func run(addr string, demoMode bool, origins []string, logger *slog.Logger) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	srv := server.New(server.Options{AllowedOrigins: origins, Logger: logger})
	httpServer := &http.Server{
		Addr:              addr,
		Handler:           srv.Handler(),
		ReadHeaderTimeout: 5 * time.Second,
	}

	errs := make(chan error, 2)
	go func() {
		logger.Info("listening", "addr", addr, "demo", demoMode)
		if err := httpServer.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
			errs <- err
		}
	}()
	if demoMode {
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
	return httpServer.Shutdown(shutdownCtx)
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
