package server

import (
	"net/http"
	"net/url"
	"path"
	"strings"
)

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
