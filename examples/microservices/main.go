// Command microservices runs a small shop whose services call each other
// over HTTP and report traces with OpenTelemetry, so hotaru has real
// traffic to draw:
//
//	loadgen → frontend → inventory → redis
//	                   → orders    → inventory
//	                               → payments
//	                               → postgresql
//	                               → email, shipping (one message to both)
//
// redis, postgresql and the message broker are not real: their spans are
// recorded as if the calls were made. Every service runs in this process
// by default; pass -services to run some of them, one per container for
// example. payments fails 20% of requests by default (-error-rates), and
// the failure travels back to loadgen, so some particles turn red.
//
// To watch it, run each of these from the repository root:
//
//	pnpm server:live                              # hotaru, OTLP on localhost:4319
//	otelcol --config configs/otel-collector.yaml  # Collector, OTLP on localhost:4318
//	pnpm example                                  # this shop, exporting to the Collector
//	pnpm dev:server                               # web UI on http://localhost:5173
package main

import (
	"flag"
	"fmt"
	"log/slog"
	"os"
	"strings"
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
