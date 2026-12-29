package server

import "log/slog"

// Options configures a Server.
type Options struct {
	// AllowedOrigins lists the cross-origin hosts browsers may connect from,
	// such as "localhost:5173".
	AllowedOrigins []string
	// AllowedHosts lists the host names the server may be reached by, besides
	// localhost and IP addresses, such as "hotaru.example.com" or
	// "*.example.com". "*" allows every name.
	AllowedHosts []string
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
