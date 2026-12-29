package server

import (
	"net/http"

	"github.com/tkwsa/hotaru/apps/server/internal/logs"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
)

// RecordLog keeps r if the server keeps logs.
func (s *Server) RecordLog(r logs.Record) { s.logs.Add(r) }

// handleLogs serves the latest log records of a service or a trace.
func (s *Server) handleLogs(w http.ResponseWriter, r *http.Request) {
	query := logs.Query{Service: r.URL.Query().Get("service"), TraceID: r.URL.Query().Get("trace")}
	if query == (logs.Query{}) {
		http.Error(w, "service or trace is required", http.StatusBadRequest)
		return
	}
	body, err := protocol.EncodeLogs(s.logs, query)
	s.writeJSON(w, r, body, err)
}
