package server

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/coder/websocket"
)

func TestServesOnlyKnownHosts(t *testing.T) {
	s := New(Options{HistorySize: 10, LogsSize: 10, WebDir: t.TempDir(), AllowedHosts: []string{"hotaru.example.com", "*.Corp.test"}})
	for host, want := range map[string]int{
		"localhost":               http.StatusOK,
		"LOCALHOST:8080":          http.StatusOK,
		"localhost.:8080":         http.StatusOK,
		"app.localhost:8080":      http.StatusOK,
		"127.0.0.1:8080":          http.StatusOK,
		"192.168.1.5":             http.StatusOK,
		"[::1]:8080":              http.StatusOK,
		"[::1]":                   http.StatusOK,
		"hotaru.example.com":      http.StatusOK,
		"hotaru.example.com:8443": http.StatusOK,
		"a.corp.test":             http.StatusOK,
		"evil.test:8080":          http.StatusForbidden,
		"example.com":             http.StatusForbidden,
		"localhost.evil.test":     http.StatusForbidden,
		"127.0.0.1.evil.test":     http.StatusForbidden,
		"notlocalhost":            http.StatusForbidden,
		"":                        http.StatusForbidden,
	} {
		for _, path := range []string{"/", "/api/timeline", "/api/logs?service=a", "/api/traces/a", "/api/events?from=0&to=1"} {
			if code := getFrom(t, s, host, path); code != want {
				t.Errorf("host %q: GET %s = %d, want %d", host, path, code, want)
			}
		}
	}
	if code := getFrom(t, s, "evil.test", "/healthz"); code != http.StatusNoContent {
		t.Errorf("GET /healthz = %d, want 204 for every name", code)
	}
	if code := getFrom(t, New(Options{AllowedHosts: []string{"*"}}), "any.test", "/api/timeline"); code != http.StatusOK {
		t.Errorf("with *: %d, want 200", code)
	}
}

func getFrom(t *testing.T, s *Server, host, path string) int {
	t.Helper()
	req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, path, nil)
	req.Host = host
	rec := httptest.NewRecorder()
	s.Handler().ServeHTTP(rec, req)
	return rec.Code
}

func TestWebSocketRefusesReboundHost(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
	defer cancel()
	srv := httptest.NewServer(New(Options{}).Handler())
	defer srv.Close()
	// The origin equals the host, so the WebSocket's own check would pass.
	conn, err := dial(ctx, srv, &websocket.DialOptions{
		Host:       "evil.test",
		HTTPHeader: http.Header{"Origin": []string{"http://evil.test"}},
	})
	if err == nil {
		_ = conn.CloseNow()
		t.Error("connected from a page whose domain points at the server")
	}
}
