package server

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
)

func getTrace(t *testing.T, s *Server, id, origin string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/traces/"+id, nil)
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	rec := httptest.NewRecorder()
	s.Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET trace %q = %d, want 200", id, rec.Code)
	}
	return rec
}

func TestServesRecordedTrace(t *testing.T) {
	s := New(Options{HistorySize: 10})
	recorded := call(" 1 ", "web", "api")
	recorded.TraceID = "abc"
	if err := s.Record(recorded); err != nil {
		t.Fatal(err)
	}
	if err := s.Record(call("2", "", "api")); !errors.Is(err, event.ErrInvalid) {
		t.Errorf("Record(invalid) error = %v, want ErrInvalid", err)
	}

	var got protocol.TraceResponse
	if err := json.Unmarshal(getTrace(t, s, "abc", "").Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if len(got.Events) != 1 || got.Events[0].ID != "1" {
		t.Errorf("events = %+v, want the normalized event 1", got.Events)
	}
	if body := getTrace(t, s, "unknown", "").Body.String(); body != `{"events":[]}` {
		t.Errorf("unknown trace = %s, want no events", body)
	}
}

func TestTraceIsReadableOnlyFromAllowedOrigins(t *testing.T) {
	s := New(Options{AllowedOrigins: []string{"localhost:5173", "https://*.example.com"}})
	for origin, want := range map[string]string{
		"http://localhost:5173":   "http://localhost:5173",
		"https://app.example.com": "https://app.example.com",
		"http://app.example.com":  "",
		"http://evil.test":        "",
		"null":                    "",
		"":                        "",
	} {
		if got := getTrace(t, s, "abc", origin).Header().Get("Access-Control-Allow-Origin"); got != want {
			t.Errorf("origin %q: Access-Control-Allow-Origin = %q, want %q", origin, got, want)
		}
	}
}
