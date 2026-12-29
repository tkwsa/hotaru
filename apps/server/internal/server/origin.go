package server

import (
	"net/http"
	"net/url"
	"path"
	"strings"
)

// allowOrigin lets pages from the allowed origins read the response.
func (s *Server) allowOrigin(w http.ResponseWriter, r *http.Request) {
	w.Header().Add("Vary", "Origin")
	if origin := r.Header.Get("Origin"); s.isAllowedOrigin(origin) {
		w.Header().Set("Access-Control-Allow-Origin", origin)
	}
}

// rejectOtherOrigins refuses requests that a web page makes, unless its origin
// is allowed. Browsers always send Origin with a POST and other clients do
// not. It does not trust an origin that equals the Host header, because a page
// can point its own domain at this server (DNS rebinding).
func (s *Server) rejectOtherOrigins(next http.Handler) http.Handler {
	return originGuard{server: s, next: next}
}

type originGuard struct {
	server *Server
	next   http.Handler
}

func (g originGuard) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if len(r.Header.Values("Origin")) > 0 && !g.server.isAllowedOrigin(r.Header.Get("Origin")) {
		http.Error(w, "origin not allowed", http.StatusForbidden)
		return
	}
	g.next.ServeHTTP(w, r)
}

// isAllowedOrigin matches origin against the allowed ones. The patterns mean
// the same as they do for the WebSocket.
func (s *Server) isAllowedOrigin(origin string) bool {
	u, err := url.Parse(origin)
	if err != nil || origin == "" {
		return false
	}
	for _, pattern := range s.allowedOrigins {
		target := u.Host
		if strings.Contains(pattern, "://") {
			target = u.Scheme + "://" + u.Host
		}
		ok, err := path.Match(strings.ToLower(pattern), strings.ToLower(target))
		if err != nil {
			return false // the WebSocket also rejects every other origin then
		}
		if ok {
			return true
		}
	}
	return false
}
