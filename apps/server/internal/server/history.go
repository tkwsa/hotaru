package server

import (
	"net/http"
	"net/url"
	"path"
	"strings"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
)

// Record normalizes e and keeps it in the history. It is separate from
// Publish because a producer may hold back events to spare the browsers, and
// the history should have those too.
func (s *Server) Record(e event.CommunicationEvent) error {
	normalized, err := event.Normalize(e)
	if err != nil {
		return err
	}
	s.history.Add(normalized)
	return nil
}

// handleTrace serves the recorded calls of one trace. An unknown trace has
// no calls rather than being an error.
func (s *Server) handleTrace(w http.ResponseWriter, r *http.Request) {
	body, err := protocol.EncodeTrace(s.history.Trace(r.PathValue("id")))
	if err != nil {
		s.logger.Error("encode trace", "error", err)
		http.Error(w, "trace unavailable", http.StatusInternalServerError)
		return
	}
	s.allowOrigin(w, r)
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	_, _ = w.Write(body) //nolint:gosec // JSON that browsers must not sniff as HTML
}

// allowOrigin lets pages from the allowed origins read the response. The
// patterns mean the same as they do for the WebSocket.
func (s *Server) allowOrigin(w http.ResponseWriter, r *http.Request) {
	w.Header().Add("Vary", "Origin")
	origin := r.Header.Get("Origin")
	u, err := url.Parse(origin)
	if err != nil || origin == "" {
		return
	}
	for _, pattern := range s.allowedOrigins {
		target := u.Host
		if strings.Contains(pattern, "://") {
			target = u.Scheme + "://" + u.Host
		}
		ok, err := path.Match(strings.ToLower(pattern), strings.ToLower(target))
		if err != nil {
			return // the WebSocket also rejects every other origin then
		}
		if ok {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			return
		}
	}
}
