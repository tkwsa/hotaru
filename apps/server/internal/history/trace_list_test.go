package history

import (
	"context"
	"fmt"
	"slices"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func call(trace, source, target string, startedAt int64, status event.Status) event.CommunicationEvent {
	return event.CommunicationEvent{
		ID: fmt.Sprint(trace, source, target, startedAt), TraceID: trace, Source: source, Target: target,
		Operation: source + ">" + target, StartedAt: startedAt, DurationMs: 10, Status: status,
	}
}

func storeOf(capacity int, events ...event.CommunicationEvent) *Store {
	s := NewStore(capacity)
	for _, e := range events {
		s.Add(e, time.Now())
	}
	return s
}

func traceIDs(list TraceList) []string {
	ids := []string{}
	for _, t := range list.Traces {
		ids = append(ids, t.TraceID)
	}
	return ids
}

func TestTracesSummarizesEveryRecordedCall(t *testing.T) {
	s := storeOf(10,
		// The callee reports first.
		call("a", "order", "db", 1005, event.StatusError),
		call("a", "web", "order", 1000, event.StatusError),
		call("a", "web", "user", 1020, event.StatusOK),
		call("", "web", "user", 5000, event.StatusOK),
	)
	want := TraceSummary{
		TraceID: "a", Operation: "web>order", StartedAt: 1000, DurationMs: 30,
		CallCount: 3, ErrorCount: 2, OwnErrorCount: 1, Services: []string{"order", "db", "web", "user"},
	}
	got := s.Traces(t.Context(), TraceQuery{Service: "order"}).Traces
	if len(got) != 1 || fmt.Sprint(got[0]) != fmt.Sprint(want) {
		t.Errorf("Traces = %+v, want only %+v", got, want)
	}
}

func TestTracesFilters(t *testing.T) {
	onHost := call("host", "web", "cache", 400, event.StatusOK)
	onHost.TargetPlace = &event.Place{Host: "node-1"}
	s := storeOf(10,
		call("ok", "web", "order", 100, event.StatusOK),
		call("failed", "web", "order", 200, event.StatusOK),
		call("failed", "order", "db", 250, event.StatusError),
		call("reverse", "order", "web", 300, event.StatusOK),
		onHost,
	)
	for name, test := range map[string]struct {
		query TraceQuery
		want  []string
	}{
		"all, the latest first":   {TraceQuery{}, []string{"host", "reverse", "failed", "ok"}},
		"either end":              {TraceQuery{Service: "order"}, []string{"reverse", "failed", "ok"}},
		"caller":                  {TraceQuery{Source: "order"}, []string{"reverse", "failed"}},
		"route":                   {TraceQuery{Source: "web", Target: "order"}, []string{"failed", "ok"}},
		"route of no one call":    {TraceQuery{Source: "web", Target: "db"}, []string{}},
		"failed somewhere":        {TraceQuery{Source: "web", Failed: true}, []string{"failed"}},
		"host":                    {TraceQuery{Host: "node-1"}, []string{"host"}},
		"unknown host":            {TraceQuery{Host: UnknownHost, From: 300}, []string{"host", "reverse"}},
		"time, without its end":   {TraceQuery{From: 100, To: 200}, []string{"ok"}},
		"time of a later call":    {TraceQuery{From: 250, To: 251}, []string{"failed"}},
		"service at another time": {TraceQuery{Service: "db", To: 250}, []string{}},
	} {
		if got := traceIDs(s.Traces(t.Context(), test.query)); !slices.Equal(got, test.want) {
			t.Errorf("%s: Traces = %v, want %v", name, got, test.want)
		}
	}
}

func TestTracesPagesInAStableOrder(t *testing.T) {
	s := storeOf(5,
		call("e", "web", "api", 100, event.StatusOK),
		call("b", "web", "api", 200, event.StatusOK),
		call("a", "web", "api", 200, event.StatusOK),
		call("c", "web", "api", 200, event.StatusOK),
		call("d", "web", "api", 300, event.StatusOK),
	)
	first := s.Traces(t.Context(), TraceQuery{Limit: 2})
	if got, want := traceIDs(first), []string{"d", "a"}; !slices.Equal(got, want) || first.Next == nil {
		t.Fatalf("first page = %v (next %v), want %v and more", got, first.Next, want)
	}
	// Replaces the oldest, and is newer than the first page.
	s.Add(call("f", "web", "api", 400, event.StatusOK), time.Now())
	second := s.Traces(t.Context(), TraceQuery{Limit: 2, Before: first.Next})
	if got, want := traceIDs(second), []string{"b", "c"}; !slices.Equal(got, want) || second.Next != nil {
		t.Errorf("second page = %v (next %v), want %v and no more", got, second.Next, want)
	}
}

func TestTracesIsBounded(t *testing.T) {
	s := NewStore(1000)
	for i := range 1000 {
		s.Add(call(fmt.Sprint(i), "web", "api", int64(i), event.StatusOK), time.Now())
	}
	if got := len(s.Traces(t.Context(), TraceQuery{Limit: 5000}).Traces); got != MaxTraces {
		t.Errorf("Traces returned %d, want at most %d", got, MaxTraces)
	}
	if got := len(s.Traces(t.Context(), TraceQuery{}).Traces); got != DefaultTraces {
		t.Errorf("Traces returned %d, want %d by default", got, DefaultTraces)
	}
	wide := NewStore(100)
	for i := range 100 {
		wide.Add(call("a", "web", fmt.Sprint(i), 1, event.StatusOK), time.Now())
	}
	if got := len(wide.Traces(t.Context(), TraceQuery{}).Traces[0].Services); got != maxServices {
		t.Errorf("a trace lists %d services, want %d", got, maxServices)
	}
}

func TestTracesNamesTheCallerOfThoseThatStartTogether(t *testing.T) {
	outer := call("a", "web", "order", 1000, event.StatusOK)
	outer.DurationMs = 20
	for _, s := range []*Store{
		storeOf(2, call("a", "order", "db", 1000, event.StatusOK), outer),
		storeOf(2, outer, call("a", "order", "db", 1000, event.StatusOK)),
	} {
		if got := s.Traces(t.Context(), TraceQuery{}).Traces[0].Operation; got != "web>order" {
			t.Errorf("Operation = %q, want that of the outer call", got)
		}
	}
}

func TestTracesStopsForAReaderThatLeft(t *testing.T) {
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	s := storeOf(1, call("a", "web", "api", 1, event.StatusOK))
	if got := s.Traces(ctx, TraceQuery{}).Traces; len(got) != 0 {
		t.Errorf("Traces = %v, want none", got)
	}
}

// BenchmarkTraces reads a full store, of the default size and of the one that
// apps/cloudflare sets, with 5 calls to a trace and with 1.
func BenchmarkTraces(b *testing.B) {
	for _, size := range [][2]int{{DefaultCapacity, 5}, {DefaultCapacity, 1}, {20_000, 5}, {20_000, 1}} {
		capacity, perTrace := size[0], size[1]
		b.Run(fmt.Sprintf("%d calls, %d to a trace", capacity, perTrace), func(b *testing.B) {
			s := NewStore(capacity)
			for i := range capacity {
				s.Add(call(fmt.Sprintf("%032x", i/perTrace), "web", "api", int64(i), event.StatusOK), time.Now())
			}
			for b.Loop() {
				s.Traces(b.Context(), TraceQuery{Service: "api"})
			}
		})
	}
}
