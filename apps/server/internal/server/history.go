package server

import (
	"net/http"
	"strconv"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/history"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
)

// Record normalizes e, counts it, and keeps it in the topology and the history.
// It is separate from Publish because a producer may hold back events to spare
// the browsers, and all of these should have those too.
func (s *Server) Record(e event.CommunicationEvent) error {
	normalized, err := event.Normalize(e)
	if err != nil {
		return err
	}
	now := time.Now()
	s.topology.Observe(normalized, now)
	s.traffic.Add(normalized)
	s.failures.Add(normalized, now)
	s.history.Add(normalized, now)
	return nil
}

// handleTrace serves the recorded calls of one trace. An unknown trace has
// no calls rather than being an error.
func (s *Server) handleTrace(w http.ResponseWriter, r *http.Request) {
	body, err := protocol.EncodeTrace(s.history.Trace(r.PathValue("id")))
	s.writeJSON(w, r, body, err)
}

// handleTimeline serves the number of recorded calls over time.
func (s *Server) handleTimeline(w http.ResponseWriter, r *http.Request) {
	body, err := protocol.EncodeTimeline(s.history.Timeline(time.Now()))
	s.writeJSON(w, r, body, err)
}

// handleEvents serves the calls that started in [from, to), both in Unix
// milliseconds. It stops where calls may still arrive: a reader that moves on
// from there would never see the late ones.
func (s *Server) handleEvents(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	from, fromErr := strconv.ParseInt(query.Get("from"), 10, 64)
	to, toErr := strconv.ParseInt(query.Get("to"), 10, 64)
	if fromErr != nil || toErr != nil || to < from {
		http.Error(w, "from and to must be Unix milliseconds in order", http.StatusBadRequest)
		return
	}
	to = max(from, min(to, history.SettledTo(time.Now())))
	body, err := protocol.EncodeEvents(s.history.Window(from, to))
	s.writeJSON(w, r, body, err)
}
