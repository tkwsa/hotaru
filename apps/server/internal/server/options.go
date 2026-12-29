package server

import "log/slog"

// Options configures a Server.
type Options struct {
	// AllowedOrigins lists the cross-origin hosts browsers may connect from,
	// such as "localhost:5173".
	AllowedOrigins []string
	// WebDir, if set, is a built web UI (apps/web/dist) served at /, so
	// the browser reaches /ws on the same origin.
	WebDir string
	// HistorySize is how many events Record keeps; 0 keeps none.
	HistorySize int
	// LogsSize is how many log records RecordLog keeps; 0 keeps none.
	LogsSize int
	// MCP serves the history and the logs to AI agents at /mcp.
	MCP    bool
	Logger *slog.Logger
}
