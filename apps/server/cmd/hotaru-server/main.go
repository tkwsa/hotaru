// Command hotaru-server streams communication events to the hotaru web UI.
package main

import (
	"flag"
	"log/slog"
	"os"
	"strings"

	"github.com/tkwsa/hotaru/apps/server/internal/history"
)

func main() {
	addr := flag.String("addr", "localhost:8080",
		"address to listen on; use :8080 to accept connections from other hosts")
	otlpAddr := flag.String("otlp-addr", "localhost:4319",
		"address for the OTLP traces receiver (HTTP and gRPC); empty disables it. 4319 leaves 4317 and 4318 to an OpenTelemetry Collector")
	webDir := flag.String("web-dir", "",
		"directory of the built web UI (apps/web/dist, built with --mode server) to serve at /")
	demoMode := flag.Bool("demo", false, "generate fake communication events")
	historySize := flag.Int("history", history.DefaultCapacity,
		"number of latest calls to keep in memory for looking up past traces; 0 keeps none")
	origins := flag.String("allowed-origins", "",
		"comma-separated cross-origin hosts browsers may connect from, such as localhost:5173 (same-origin is always allowed)")
	flag.Parse()

	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	if err := run(config{
		addr:     *addr,
		otlpAddr: *otlpAddr,
		webDir:   *webDir,
		demo:     *demoMode,
		history:  *historySize,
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
	history  int
	origins  []string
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
