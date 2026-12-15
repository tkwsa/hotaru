// Command microservices runs a small shop whose services call each other
// over HTTP and report traces with OpenTelemetry, so hotaru has real
// traffic to draw:
//
//	loadgen → frontend → inventory → redis
//	                   → orders    → inventory
//	                               → payments
//	                               → postgresql
//
// redis and postgresql are not real: their client spans are recorded as if
// the calls were made. Every service runs in this process by default; pass
// -services to run some of them, one per container for example.
// payments fails 20% of requests by default (-error-rates), and the failure
// travels back to loadgen, so some particles turn red.
//
// To watch it, run each of these from the repository root:
//
//	pnpm server:live                              # hotaru, OTLP on localhost:4319
//	otelcol --config configs/otel-collector.yaml  # Collector, OTLP on localhost:4318
//	pnpm example                                  # this shop, exporting to the Collector
//	pnpm dev:server                               # web UI on http://localhost:5173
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
	"slices"
	"strconv"
	"strings"
	"syscall"
	"time"
)

const shutdownTimeout = 5 * time.Second

func main() {
	cfg := config{addrs: map[string]*string{}}
	services := flag.String("services", strings.Join(allServices, ","),
		"comma-separated services to run in this process")
	flag.StringVar(&cfg.otlpEndpoint, "otlp-endpoint", "http://localhost:4318",
		"OTLP/HTTP endpoint to export traces to, usually an OpenTelemetry Collector")
	errorRates := flag.String("error-rates", "payments=0.2",
		"comma-separated service=rate pairs: the share of requests each service fails")
	flag.DurationVar(&cfg.interval, "interval", 300*time.Millisecond, "time between loadgen requests")
	for i, name := range httpServices {
		cfg.addrs[name] = flag.String(name+"-addr", fmt.Sprintf("localhost:%d", 9001+i),
			"host:port "+name+" listens on and is called at")
	}
	flag.Parse()

	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	cfg.services = splitList(*services)
	rates, err := parseRates(*errorRates)
	if err != nil {
		logger.Error("invalid -error-rates", "error", err)
		os.Exit(2)
	}
	cfg.errorRates = rates
	if err := run(cfg, logger); err != nil {
		logger.Error("microservices stopped", "error", err)
		os.Exit(1)
	}
}

type config struct {
	services     []string
	otlpEndpoint string
	errorRates   map[string]float64
	interval     time.Duration
	addrs        map[string]*string
}

// addr is where service listens and is called.
func (c config) addr(service string) string {
	if a, ok := c.addrs[service]; ok {
		return *a
	}
	return ""
}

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
			go func() { errs <- svc.generateLoad(ctx, cfg.interval) }()
			continue
		}
		handler, err := svc.handler()
		if err != nil {
			return err
		}
		server := &http.Server{Addr: cfg.addr(name), Handler: handler, ReadHeaderTimeout: 5 * time.Second}
		servers = append(servers, server)
		go func() {
			logger.Info("listening", "service", name, "addr", server.Addr)
			if err := server.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
				errs <- fmt.Errorf("%s: %w", name, err)
			}
		}()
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

func parseRates(value string) (map[string]float64, error) {
	rates := map[string]float64{}
	for _, pair := range splitList(value) {
		name, rateText, ok := strings.Cut(pair, "=")
		rate, err := strconv.ParseFloat(rateText, 64)
		if !ok || err != nil || rate < 0 || rate > 1 {
			return nil, fmt.Errorf("error rate %q: want service=rate with rate from 0 to 1", pair)
		}
		name = strings.TrimSpace(name)
		if !slices.Contains(allServices, name) {
			return nil, fmt.Errorf("error rate %q: unknown service %q; want one of %v", pair, name, allServices)
		}
		rates[name] = rate
	}
	return rates, nil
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
