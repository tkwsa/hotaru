// Package server wires the event pipeline: normalize, update the topology,
// and broadcast to browsers.
package server

import (
	"log/slog"
	"net/http"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/history"
	"github.com/tkwsa/hotaru/apps/server/internal/logs"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
	"github.com/tkwsa/hotaru/apps/server/internal/topology"
	"github.com/tkwsa/hotaru/apps/server/internal/websocket"
)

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
	Logger   *slog.Logger
}

// Server receives communication events from producers and streams them to
// browsers.
type Server struct {
	topology *topology.Manager
	hub      *websocket.Hub
	history  *history.Store
	logs     *logs.Store
	handler  http.Handler
	logger   *slog.Logger

	allowedOrigins []string
}

// New returns a Server with an empty topology.
func New(opts Options) *Server {
	logger := opts.Logger
	if logger == nil {
		logger = slog.Default()
	}
	s := &Server{
		topology:       topology.NewManager(),
		hub:            websocket.NewHub(websocket.DefaultBufferSize),
		history:        history.NewStore(opts.HistorySize),
		logs:           logs.NewStore(opts.LogsSize),
		logger:         logger,
		allowedOrigins: opts.AllowedOrigins,
	}

	mux := http.NewServeMux()
	mux.Handle("GET /ws", websocket.Handler(s.hub, s.snapshot, opts.AllowedOrigins, logger))
	mux.HandleFunc("GET /api/traces/{id}", s.handleTrace)
	mux.HandleFunc("GET /api/timeline", s.handleTimeline)
	mux.HandleFunc("GET /api/events", s.handleEvents)
	mux.HandleFunc("GET /api/logs", s.handleLogs)
	mux.HandleFunc("GET /healthz", healthz)
	if opts.WebDir != "" {
		mux.Handle("GET /", http.FileServer(http.Dir(opts.WebDir)))
	}
	s.handler = mux
	return s
}

func healthz(w http.ResponseWriter, _ *http.Request) {
	w.WriteHeader(http.StatusNoContent)
}

// Handler serves /ws, /api, /healthz and, with Options.WebDir, the web UI.
func (s *Server) Handler() http.Handler { return s.handler }

// Publish normalizes e, records its route and sends it to every browser.
func (s *Server) Publish(e event.CommunicationEvent) error {
	normalized, err := event.Normalize(e)
	if err != nil {
		return err
	}
	msg, err := protocol.EncodeEvent(normalized)
	if err != nil {
		return err
	}
	// Record the route only for events that reach the browsers.
	s.topology.Observe(normalized)
	s.hub.Broadcast(msg)
	return nil
}

func (s *Server) snapshot() ([]byte, error) {
	return protocol.EncodeSnapshot(s.topology.Snapshot())
}
