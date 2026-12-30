package server

import (
	"context"
	"math"
	"net/http/httptest"
	"strconv"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
)

func TestBrowserGetsTheTrafficThatWasHeldBack(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	s := New(Options{HistorySize: 1000})
	srv := httptest.NewServer(s.Handler())
	defer srv.Close()
	conn, err := dial(ctx, srv, nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	defer func() { _ = conn.CloseNow() }()
	read[protocol.SnapshotMessage](ctx, t, conn)

	const calls = 500
	for i := range calls {
		e := call(strconv.Itoa(i), "web", "api")
		if err := s.Record(e); err != nil {
			t.Fatal(err)
		}
		s.HoldBack(e)
	}
	s.reportTraffic()

	got := read[protocol.StatsMessage](ctx, t, conn)
	if got.Type != protocol.TypeStats || got.Calls != calls || got.HeldBack != calls {
		t.Fatalf("message = %+v, want stats of %d calls, all held back", got, calls)
	}
	// The same calls that /api and the MCP tools count.
	recorded := len(s.history.Window(math.MinInt64, math.MaxInt64).Events)
	if len(got.Routes) != 1 || got.Routes[0].Count != recorded || recorded != calls {
		t.Errorf("routes = %+v with %d calls in the history, want one route with %d", got.Routes, recorded, calls)
	}
	if edges := s.topology.Snapshot(time.Now()).Edges; len(edges) != 1 {
		t.Errorf("edges = %+v, want the route that was never drawn", edges)
	}
}
