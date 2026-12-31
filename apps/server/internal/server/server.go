// Package server wires the event pipeline: normalize, update the topology,
// and broadcast to browsers.
package server

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/agent"
	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/failures"
	"github.com/tkwsa/hotaru/apps/server/internal/history"
	"github.com/tkwsa/hotaru/apps/server/internal/logs"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
	"github.com/tkwsa/hotaru/apps/server/internal/topology"
	"github.com/tkwsa/hotaru/apps/server/internal/traffic"
	"github.com/tkwsa/hotaru/apps/server/internal/websocket"
)

const healthPath = "/healthz"

// Server receives communication events from producers and streams them to
// browsers.
type Server struct {
	topology *topology.Manager
	traffic  *traffic.Counter
	failures *failures.Window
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
		traffic:        traffic.NewCounter(),
		failures:       failures.NewWindow(failures.DefaultSettle),
		hub:            websocket.NewHub(websocket.DefaultBufferSize),
		history:        history.NewStore(opts.HistorySize),
		logs:           logs.NewStore(opts.LogsSize),
		logger:         logger,
		allowedOrigins: opts.AllowedOrigins,
	}

	mux := http.NewServeMux()
	mux.Handle("GET /ws", websocket.Handler(s.hub, s.snapshot, opts.AllowedOrigins, logger))
	mux.HandleFunc("GET /api/traces", s.handleTraces)
	mux.HandleFunc("GET /api/traces/{id}", s.handleTrace)
	mux.HandleFunc("GET /api/timeline", s.handleTimeline)
	mux.HandleFunc("GET /api/events", s.handleEvents)
	mux.HandleFunc("GET /api/logs", s.handleLogs)
	mux.HandleFunc("GET "+healthPath, healthz)
	if opts.MCP {
		tools := s.rejectOtherOrigins(agent.Handler(agent.Options{History: s.history, Logs: s.logs, Logger: logger}))
		// "/mcp" for every method would conflict with "GET /" below.
		mux.Handle("POST /mcp", tools)
		mux.Handle("GET /mcp", tools)
	}
	if opts.Web != nil {
		mux.Handle("GET /", webHandler(opts.Web))
	}
	s.handler = hostGuard{allowed: opts.AllowedHosts, next: mux}
	return s
}

func healthz(w http.ResponseWriter, _ *http.Request) {
	w.WriteHeader(http.StatusNoContent)
}

// Handler serves /ws, /api, /healthz and, if turned on in Options, /mcp and
// the web UI.
func (s *Server) Handler() http.Handler { return s.handler }

// Publish normalizes e and sends it to every browser to draw. Record it first.
func (s *Server) Publish(e event.CommunicationEvent) error {
	normalized, err := event.Normalize(e)
	if err != nil {
		return err
	}
	msg, err := protocol.EncodeEvent(normalized)
	if err != nil {
		return err
	}
	s.hub.Broadcast(msg)
	return nil
}

func (s *Server) snapshot() ([]byte, error) {
	return protocol.EncodeSnapshot(s.topology.Snapshot(time.Now()))
}
