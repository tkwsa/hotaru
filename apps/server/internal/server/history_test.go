package server

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/history"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
)

func getTrace(t *testing.T, s *Server, id, origin string) *httptest.ResponseRecorder {
	t.Helper()
	return getOK(t, s, "/api/traces/"+id, origin)
}

func getOK(t *testing.T, s *Server, path, origin string) *httptest.ResponseRecorder {
	t.Helper()
	rec := get(t, s, path, origin)
	if rec.Code != http.StatusOK {
		t.Fatalf("GET %s = %d, want 200", path, rec.Code)
	}
	return rec
}

func get(t *testing.T, s *Server, path, origin string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, path, nil)
	req.Host = "localhost"
	if origin != "" {
		req.Header.Set("Origin", origin)
	}
	rec := httptest.NewRecorder()
	s.Handler().ServeHTTP(rec, req)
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

func TestServesTimelineAndEvents(t *testing.T) {
	s := New(Options{HistorySize: 10})
	now := time.Now().UnixMilli()
	recorded := call("1", "web", "api")
	recorded.StartedAt = now - 30_000
	recent := call("2", "web", "api")
	recent.StartedAt = now - 1000
	for _, e := range []event.CommunicationEvent{recorded, recent} {
		if err := s.Record(e); err != nil {
			t.Fatal(err)
		}
	}

	var timeline history.Timeline
	if err := json.Unmarshal(getOK(t, s, "/api/timeline", "").Body.Bytes(), &timeline); err != nil {
		t.Fatal(err)
	}
	total := 0
	for _, b := range timeline.Buckets {
		total += b.Count
	}
	if total != 2 || timeline.SettledTo >= now {
		t.Errorf("timeline counts %d calls, settled to %d, want 2 and before %d", total, timeline.SettledTo, now)
	}

	var window history.Window
	future := strconv.FormatInt(now+time.Hour.Milliseconds(), 10)
	body := getOK(t, s, "/api/events?from=0&to="+future, "").Body.Bytes()
	if err := json.Unmarshal(body, &window); err != nil {
		t.Fatal(err)
	}
	if len(window.Events) != 1 || window.To > history.SettledTo(time.Now()) {
		t.Errorf("events = %+v, want only the call that is old enough to be settled", window)
	}
	for _, query := range []string{"", "?from=1", "?from=2&to=1", "?from=a&to=b"} {
		if code := get(t, s, "/api/events"+query, "").Code; code != http.StatusBadRequest {
			t.Errorf("GET /api/events%s = %d, want 400", query, code)
		}
	}
}
