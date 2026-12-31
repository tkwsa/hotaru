package server

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
)

func TestServesOnlyKnownHosts(t *testing.T) {
	s := New(Options{HistorySize: 10, LogsSize: 10, Web: os.DirFS(t.TempDir()), AllowedHosts: []string{"hotaru.example.com", "*.Corp.test"}})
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
	conn, resp, err := websocket.Dial(ctx, "ws"+strings.TrimPrefix(srv.URL, "http")+"/ws", &websocket.DialOptions{ //nolint:bodyclose // the library closes it
		Host:       "evil.test",
		HTTPHeader: http.Header{"Origin": []string{"http://evil.test"}},
	})
	if err == nil {
		_ = conn.CloseNow()
		t.Fatal("connected from a page whose domain points at the server")
	}
	if resp == nil || resp.StatusCode != http.StatusForbidden {
		t.Errorf("response = %v (%v), want 403", resp, err)
	}
}

func TestAllowedHostReachesMCPBehindProxy(t *testing.T) {
	// A real connection, since the MCP library treats those to localhost differently.
	srv := httptest.NewServer(New(Options{MCP: true, AllowedHosts: []string{"hotaru.example.com"}}).Handler())
	defer srv.Close()
	for host, want := range map[string]int{"hotaru.example.com": http.StatusOK, "evil.test": http.StatusForbidden} {
		req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, srv.URL+"/mcp", strings.NewReader(listTools))
		if err != nil {
			t.Fatal(err)
		}
		req.Host = host
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Accept", "application/json, text/event-stream")
		resp, err := srv.Client().Do(req)
		if err != nil {
			t.Fatal(err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != want {
			t.Errorf("host %q: POST /mcp = %d, want %d", host, resp.StatusCode, want)
		}
	}
}

func TestCheckAllowedHosts(t *testing.T) {
	if err := CheckAllowedHosts([]string{"hotaru", "hotaru.example.com", "*.example.com", "*"}); err != nil {
		t.Error(err)
	}
	for _, pattern := range []string{"hotaru.example.com:8443", "https://hotaru.example.com", "hotaru.example.com.", "["} {
		if CheckAllowedHosts([]string{pattern}) == nil {
			t.Errorf("%q passed, but would never match", pattern)
		}
	}
}
