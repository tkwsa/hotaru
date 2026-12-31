package server

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strconv"
	"sync"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"github.com/tkwsa/hotaru/apps/server/internal/history"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
	"github.com/tkwsa/hotaru/apps/server/internal/receiver"
	"github.com/tkwsa/hotaru/apps/server/internal/traffic"
)

// pipeline is a receiver and a server connected as in cmd/hotaru-server, with
// a browser watching. Traffic is reported by hand rather than every second.
type pipeline struct {
	server  *Server
	otlp    http.Handler
	web     *httptest.Server
	browser *websocket.Conn
}

func newPipeline(ctx context.Context, t *testing.T, historySize int) *pipeline {
	t.Helper()
	s := New(Options{HistorySize: historySize})
	recv := receiver.New(receiver.Options{Record: s.Record, Publish: s.Publish, HoldBack: s.HoldBack})
	p := &pipeline{server: s, otlp: recv.Handler(), web: httptest.NewServer(s.Handler())}
	t.Cleanup(p.web.Close)
	p.connect(ctx, t)
	return p
}

// connect opens the browser's connection and returns the snapshot it starts with.
func (p *pipeline) connect(ctx context.Context, t *testing.T) protocol.SnapshotMessage {
	t.Helper()
	conn, err := dial(ctx, p.web, nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	t.Cleanup(func() { _ = conn.CloseNow() })
	p.browser = conn
	return read[protocol.SnapshotMessage](ctx, t, conn)
}

// query is a database call as an OTLP client span: a call that needs no other
// span to be drawn.
type query struct {
	trace, span int
	from, to    string
	failed      bool
}

// otlpBody encodes the queries as one OTLP/JSON request.
func otlpBody(t *testing.T, queries ...query) []byte {
	t.Helper()
	type object = map[string]any
	attribute := func(key, value string) object {
		return object{"key": key, "value": object{"stringValue": value}}
	}
	// The timeline leaves out calls from before the server started recording
	// only once it is a minute old, so a second ago is always inside.
	end := time.Now().Add(-time.Second)
	var resources []object
	for _, q := range queries {
		status := object{}
		if q.failed {
			status["code"] = 2
		}
		span := object{
			"traceId": fmt.Sprintf("%032x", q.trace), "spanId": fmt.Sprintf("%016x", q.span),
			"name": "SELECT", "kind": 3, "status": status,
			"startTimeUnixNano": strconv.FormatInt(end.Add(-20*time.Millisecond).UnixNano(), 10),
			"endTimeUnixNano":   strconv.FormatInt(end.UnixNano(), 10),
			"attributes":        []object{attribute("db.system.name", "postgresql"), attribute("peer.service", q.to)},
		}
		resources = append(resources, object{
			"resource":   object{"attributes": []object{attribute("service.name", q.from)}},
			"scopeSpans": []object{{"spans": []object{span}}},
		})
	}
	body, err := json.Marshal(object{"resourceSpans": resources})
	if err != nil {
		t.Fatal(err)
	}
	return body
}

// send posts body to the OTLP endpoint and returns the status code.
func (p *pipeline) send(ctx context.Context, body []byte) int {
	req := httptest.NewRequestWithContext(ctx, http.MethodPost, receiver.TracesPath, bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	rec := httptest.NewRecorder()
	p.otlp.ServeHTTP(rec, req)
	return rec.Code
}

// readStats reports the traffic and reads up to that report. It returns it
// with the number of calls that came to be drawn before it.
func (p *pipeline) readStats(ctx context.Context, t *testing.T) (stats protocol.StatsMessage, drawn int) {
	t.Helper()
	p.server.reportTraffic()
	for {
		var raw json.RawMessage
		if err := wsjson.Read(ctx, p.browser, &raw); err != nil {
			t.Fatalf("read: %v", err)
		}
		if err := json.Unmarshal(raw, &stats); err != nil {
			t.Fatal(err)
		}
		if stats.Type == protocol.TypeStats {
			return stats, drawn
		}
		drawn++
	}
}

func (p *pipeline) timeline(t *testing.T) (timeline history.Timeline, calls, failed int) {
	t.Helper()
	if err := json.Unmarshal(getOK(t, p.server, "/api/timeline", "").Body.Bytes(), &timeline); err != nil {
		t.Fatal(err)
	}
	for _, b := range timeline.Buckets {
		calls += b.Count
		failed += b.Errors
	}
	return timeline, calls, failed
}

func (p *pipeline) trace(t *testing.T, id int) int {
	t.Helper()
	var got protocol.TraceResponse
	if err := json.Unmarshal(getTrace(t, p.server, fmt.Sprintf("%032x", id), "").Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	return len(got.Events)
}

func routeCounts(report traffic.Report) map[string][2]int {
	counts := map[string][2]int{}
	for _, r := range report.Routes {
		counts[r.Source+">"+r.Target] = [2]int{r.Count, r.ErrorCount}
	}
	return counts
}

func TestPipelineCountsEveryCallOnce(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 10*time.Second)
	defer cancel()
	p := newPipeline(ctx, t, 1000)

	// 30 calls in 10 traces: every fifth call to orders-db fails.
	var queries []query
	for i := range 20 {
		queries = append(queries, query{trace: 1 + i%10, span: 1 + i, from: "orders", to: "orders-db", failed: i%5 == 0})
	}
	for i := range 10 {
		queries = append(queries, query{trace: 1 + i, span: 101 + i, from: "users", to: "users-db"})
	}
	body := otlpBody(t, queries...)
	if code := p.send(ctx, body); code != http.StatusOK {
		t.Fatalf("status = %d, want 200", code)
	}

	stats, drawn := p.readStats(ctx, t)
	if stats.Calls != 30 || drawn != 30 || stats.HeldBack != 0 {
		t.Errorf("stats count %d calls with %d held back, and %d were drawn; want 30, 0 and 30", stats.Calls, stats.HeldBack, drawn)
	}
	want := map[string][2]int{"orders>orders-db": {20, 4}, "users>users-db": {10, 0}}
	if got := routeCounts(stats.Report); fmt.Sprint(got) != fmt.Sprint(want) {
		t.Errorf("routes = %v, want %v", got, want)
	}
	if _, calls, failed := p.timeline(t); calls != 30 || failed != 4 {
		t.Errorf("timeline counts %d calls and %d failures, want 30 and 4", calls, failed)
	}
	if got := p.trace(t, 1); got != 3 {
		t.Errorf("trace 1 has %d calls, want 3", got)
	}

	// An exporter that lost the response sends the same request again.
	if code := p.send(ctx, body); code != http.StatusOK {
		t.Fatalf("status of the resent request = %d, want 200", code)
	}
	if stats, drawn := p.readStats(ctx, t); stats.Calls != 0 || drawn != 0 {
		t.Errorf("resending counted %d calls and drew %d, want none", stats.Calls, drawn)
	}
	if _, calls, _ := p.timeline(t); calls != 30 {
		t.Errorf("timeline counts %d calls after resending, want 30", calls)
	}
}

func TestPipelineCountsCallsThatAreNotDrawn(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 10*time.Second)
	defer cancel()
	p := newPipeline(ctx, t, 10_000)

	const senders, perSender = 10, 200
	var wg sync.WaitGroup
	for i := range senders {
		var queries []query
		for j := range perSender {
			queries = append(queries, query{trace: 1 + i, span: 1 + i*perSender + j, from: "orders", to: "orders-db", failed: j%4 == 0})
		}
		body := otlpBody(t, queries...)
		wg.Go(func() {
			if code := p.send(ctx, body); code != http.StatusOK {
				t.Errorf("status = %d, want 200", code)
			}
		})
	}
	wg.Wait()

	const total, failures = senders * perSender, senders * perSender / 4
	stats, drawn := p.readStats(ctx, t)
	if stats.Calls != total || drawn+stats.HeldBack != total || stats.HeldBack == 0 {
		t.Errorf("stats count %d calls with %d held back, and %d were drawn; want %d in all, and some held back", stats.Calls, stats.HeldBack, drawn, total)
	}
	if got := routeCounts(stats.Report)["orders>orders-db"]; got != [2]int{total, failures} {
		t.Errorf("route counts = %v, want %d calls and %d failures", got, total, failures)
	}
	if _, calls, failed := p.timeline(t); calls != total || failed != failures {
		t.Errorf("timeline counts %d calls and %d failures, want %d and %d", calls, failed, total, failures)
	}
	if got := p.trace(t, 1); got != perSender {
		t.Errorf("trace 1 has %d calls, want %d", got, perSender)
	}
}

// While the browser is away, half of a trace arrives and the history
// overflows. What is still kept can be looked up, and the timeline tells that
// the rest is gone.
func TestPipelineAfterReconnecting(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 10*time.Second)
	defer cancel()
	const capacity = 50
	p := newPipeline(ctx, t, capacity)
	send := func(queries ...query) {
		t.Helper()
		if code := p.send(ctx, otlpBody(t, queries...)); code != http.StatusOK {
			t.Fatalf("status = %d, want 200", code)
		}
	}

	send(query{trace: 1, span: 1, from: "orders", to: "orders-db"}, query{trace: 2, span: 2, from: "orders", to: "orders-db"})
	if _, drawn := p.readStats(ctx, t); drawn != 2 {
		t.Fatalf("%d calls were drawn, want 2", drawn)
	}
	if timeline, calls, _ := p.timeline(t); timeline.Dropped || calls != 2 {
		t.Errorf("timeline = %d calls, dropped %v; want 2 and nothing dropped", calls, timeline.Dropped)
	}

	_ = p.browser.CloseNow()
	var queries []query
	for i := range capacity - 1 {
		queries = append(queries, query{trace: 3, span: 10 + i, from: "users", to: "users-db"})
	}
	send(queries...)
	send(query{trace: 2, span: 3, from: "orders", to: "stock-db", failed: true})

	snapshot := p.connect(ctx, t)
	if got := len(snapshot.Topology.Edges); got != 3 {
		t.Errorf("the snapshot has %d routes, want also the 2 that appeared while disconnected", got)
	}
	timeline, calls, failed := p.timeline(t)
	if !timeline.Dropped || calls != capacity || failed != 1 {
		t.Errorf("timeline = %d calls, %d failures, dropped %v; want %d, 1 and true", calls, failed, timeline.Dropped, capacity)
	}
	// 52 calls came in: the oldest 2 are gone, one of them from trace 2.
	for id, want := range map[int]int{1: 0, 2: 1, 3: capacity - 1} {
		if got := p.trace(t, id); got != want {
			t.Errorf("trace %d has %d calls, want %d", id, got, want)
		}
	}
	send(query{trace: 2, span: 4, from: "orders", to: "orders-db"})
	if got := p.trace(t, 2); got != 2 {
		t.Errorf("trace 2 has %d calls after its last one arrived, want 2", got)
	}
	// The calls made while disconnected are counted, but not drawn late.
	if stats, drawn := p.readStats(ctx, t); drawn != 1 || stats.Calls != capacity+1 {
		t.Errorf("stats count %d calls and %d were drawn, want %d and 1", stats.Calls, drawn, capacity+1)
	}
}
