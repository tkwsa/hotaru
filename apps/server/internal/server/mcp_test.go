package server

import (
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

const listTools = `{"jsonrpc":"2.0","id":1,"method":"tools/list"}`

func postMCP(t *testing.T, s *Server, origin string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/mcp", strings.NewReader(listTools))
	req.Host = "localhost"
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json, text/event-stream")
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	rec := httptest.NewRecorder()
	s.Handler().ServeHTTP(rec, req)
	return rec
}

func TestMCPIsOffByDefault(t *testing.T) {
	if code := postMCP(t, New(Options{HistorySize: 10}), "").Code; code != http.StatusNotFound {
		t.Errorf("POST /mcp = %d, want 404", code)
	}
}

func TestMCPRefusesWebPages(t *testing.T) {
	s := New(Options{HistorySize: 10, MCP: true, AllowedOrigins: []string{"localhost:5173"}})
	for origin, want := range map[string]int{
		"":                      http.StatusOK,
		"http://localhost:5173": http.StatusOK,
		"http://evil.test":      http.StatusForbidden,
		"null":                  http.StatusForbidden,
		// The same as the Host, which is not to be trusted either.
		"http://localhost": http.StatusForbidden,
	} {
		rec := postMCP(t, s, origin)
		if rec.Code != want {
			t.Errorf("origin %q: %d %s, want %d", origin, rec.Code, rec.Body.String(), want)
		}
		if want == http.StatusOK && !strings.Contains(rec.Body.String(), "list_services") {
			t.Errorf("origin %q: %s, want the tools", origin, rec.Body.String())
		}
	}
}

func TestMCPWorksWithWeb(t *testing.T) {
	s := New(Options{HistorySize: 10, MCP: true, Web: os.DirFS(t.TempDir())})
	if code := postMCP(t, s, "").Code; code != http.StatusOK {
		t.Errorf("POST /mcp = %d, want 200", code)
	}
	if code := get(t, s, "/mcp", "").Code; code != http.StatusMethodNotAllowed {
		t.Errorf("GET /mcp = %d, want 405 rather than a missing file", code)
	}
	getOK(t, s, "/", "")
}
