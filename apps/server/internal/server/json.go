package server

import "net/http"

// writeJSON sends body, or an error if it could not be encoded.
func (s *Server) writeJSON(w http.ResponseWriter, r *http.Request, body []byte, err error) {
	if err != nil {
		s.logger.Error("encode response", "path", r.URL.Path, "error", err)
		http.Error(w, "history unavailable", http.StatusInternalServerError)
		return
	}
	s.allowOrigin(w, r)
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	_, _ = w.Write(body) //nolint:gosec // JSON that browsers must not sniff as HTML
}
