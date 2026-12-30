//go:build js && wasm

// Command hotaru-worker is the hotaru server for Cloudflare Workers, built to
// WebAssembly. It cannot listen on a port, so it hands two functions to
// apps/cloudflare, which owns the connections.
package main

import (
	"context"
	"flag"
	"fmt"
	"log/slog"
	"os"
	"strings"
	"syscall/js"

	"github.com/tkwsa/hotaru/apps/server/internal/receiver"
	"github.com/tkwsa/hotaru/apps/server/internal/server"
)

func main() {
	historySize := flag.Int("history", 0, "number of latest calls to keep")
	logsSize := flag.Int("logs", 0, "number of latest log records to keep; 0 takes no logs")
	mcpMode := flag.Bool("mcp", false, "serve /mcp")
	splitBy := flag.String("split-by", "", "attributes that tell apart services of the same name")
	flag.Parse()

	logger := slog.New(slog.NewTextHandler(os.Stderr, nil))
	opts := server.Options{
		// Cloudflare routes by host name, so a page cannot point its own domain here.
		AllowedHosts: []string{"*"},
		HistorySize:  *historySize, LogsSize: *logsSize, MCP: *mcpMode, Logger: logger,
	}
	if err := run(opts, *splitBy); err != nil {
		logger.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

func run(opts server.Options, splitBy string) error {
	var names []string
	if splitBy != "" {
		names = strings.Split(splitBy, ",")
	}
	identity, err := receiver.ParseIdentity(names)
	if err != nil {
		return fmt.Errorf("-split-by: %w", err)
	}
	ctx := context.Background()
	srv := server.New(opts)
	go srv.Run(ctx)
	receiverOpts := receiver.Options{
		Record: srv.Record, Publish: srv.Publish, HoldBack: srv.HoldBack,
		Identity: identity, Logger: opts.Logger,
	}
	if opts.LogsSize > 0 {
		receiverOpts.RecordLog = srv.RecordLog
	}
	recv := receiver.New(receiverOpts)

	b := &bridge{ui: srv.Handler(), otlp: recv.Handler(), server: srv}
	js.Global().Set("hotaru", js.ValueOf(map[string]any{
		"serve": js.FuncOf(b.serve),
		"watch": js.FuncOf(b.watch),
	}))
	recv.Run(ctx)
	return nil
}
