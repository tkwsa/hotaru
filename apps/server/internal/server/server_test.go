package server

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
)

func call(id, source, target string) event.CommunicationEvent {
	return event.CommunicationEvent{ID: id, Source: source, Target: target, Protocol: "http", Status: event.StatusOK}
}

func dial(ctx context.Context, srv *httptest.Server, opts *websocket.DialOptions) (*websocket.Conn, error) {
	// coder/websocket closes the handshake response body itself
	conn, _, err := websocket.Dial(ctx, "ws"+strings.TrimPrefix(srv.URL, "http")+"/ws", opts) //nolint:bodyclose
	return conn, err
}

func read[T any](ctx context.Context, t *testing.T, conn *websocket.Conn) T {
	t.Helper()
	var msg T
	if err := wsjson.Read(ctx, conn, &msg); err != nil {
		t.Fatalf("read: %v", err)
	}
	return msg
}

func TestBrowserGetsSnapshotThenEvents(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	s := New(Options{})
	if err := s.Publish(call("1", "web", "api")); err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(s.Handler())
	defer srv.Close()
	conn, err := dial(ctx, srv, nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	defer func() { _ = conn.CloseNow() }()

	snapshot := read[protocol.SnapshotMessage](ctx, t, conn)
	if snapshot.Type != protocol.TypeSnapshot || len(snapshot.Topology.Edges) != 1 {
		t.Fatalf("first message = %+v, want a snapshot with the web -> api route", snapshot)
	}

	if err := s.Publish(call(" 2 ", " api ", "db")); err != nil {
		t.Fatal(err)
	}
	got := read[protocol.EventMessage](ctx, t, conn)
	if got.Type != protocol.TypeEvent || got.Event.ID != "2" || got.Event.Source != "api" {
		t.Errorf("event message = %+v, want the normalized api -> db event", got)
	}
}

func TestPublishRejectsInvalidEvents(t *testing.T) {
	s := New(Options{})
	if err := s.Publish(call("1", "", "api")); !errors.Is(err, event.ErrInvalid) {
		t.Errorf("Publish() error = %v, want ErrInvalid", err)
	}
	if got := s.topology.Snapshot(); len(got.Nodes) != 0 {
		t.Errorf("invalid event changed the topology: %+v", got)
	}
}

func TestCrossOriginRequiresAllowList(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	for name, tc := range map[string]struct {
		allowed []string
		wantOK  bool
	}{
		"not allowed": {allowed: nil, wantOK: false},
		"allowed":     {allowed: []string{"localhost:5173"}, wantOK: true},
	} {
		t.Run(name, func(t *testing.T) {
			srv := httptest.NewServer(New(Options{AllowedOrigins: tc.allowed}).Handler())
			defer srv.Close()
			conn, err := dial(ctx, srv, &websocket.DialOptions{
				HTTPHeader: http.Header{"Origin": []string{"http://localhost:5173"}},
			})
			if conn != nil {
				defer func() { _ = conn.CloseNow() }()
			}
			if (err == nil) != tc.wantOK {
				t.Errorf("dial error = %v, want ok=%v", err, tc.wantOK)
			}
		})
	}
}

func TestHealthz(t *testing.T) {
	rec := httptest.NewRecorder()
	New(Options{}).Handler().ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/healthz", nil))
	if rec.Code != http.StatusNoContent {
		t.Errorf("status = %d, want %d", rec.Code, http.StatusNoContent)
	}
}

func TestServesWebDir(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte("<title>hotaru</title>"), 0o600); err != nil {
		t.Fatal(err)
	}
	get := func(handler http.Handler, path string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		handler.ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, path, nil))
		return rec
	}

	withWeb := New(Options{WebDir: dir}).Handler()
	if rec := get(withWeb, "/"); rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), "hotaru") {
		t.Errorf("GET / = %d %q, want the index page", rec.Code, rec.Body.String())
	}
	if rec := get(withWeb, "/healthz"); rec.Code != http.StatusNoContent {
		t.Errorf("GET /healthz = %d: the web UI shadows the API", rec.Code)
	}

	if rec := get(New(Options{}).Handler(), "/"); rec.Code != http.StatusNotFound {
		t.Errorf("GET / without WebDir = %d, want 404", rec.Code)
	}
}
