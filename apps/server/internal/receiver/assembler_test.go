package receiver

import (
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

var arrival = time.Date(2026, 12, 15, 9, 0, 0, 0, time.UTC)

func callerSpan() Span {
	return Span{
		TraceID:   "t1",
		SpanID:    "c1",
		Side:      SideCaller,
		Service:   "orders",
		Protocol:  "http",
		Operation: "POST",
		Peer:      "payments.internal",
		Start:     arrival.Add(-time.Second),
		Duration:  12500 * time.Microsecond,
	}
}

func calleeSpan() Span {
	return Span{
		TraceID:      "t1",
		SpanID:       "s1",
		ParentSpanID: "c1",
		Side:         SideCallee,
		Service:      "payments",
		Protocol:     "http",
		Operation:    "POST /charge",
		Start:        arrival.Add(-time.Second + time.Millisecond),
		Duration:     10 * time.Millisecond,
	}
}

func TestAssemblerPairsCallerAndCallee(t *testing.T) {
	want := event.CommunicationEvent{
		ID:           "t1-c1-s1",
		TraceID:      "t1",
		SpanID:       "c1",
		CalleeSpanID: "s1",
		Source:       "orders",
		Target:       "payments",
		Protocol:     "http",
		Operation:    "POST /charge",
		StartedAt:    arrival.Add(-time.Second).UnixMilli(),
		DurationMs:   12.5,
		Status:       event.StatusOK,
	}

	// Either end may arrive first.
	orders := map[string][2]Span{
		"caller first": {callerSpan(), calleeSpan()},
		"callee first": {calleeSpan(), callerSpan()},
	}
	for name, spans := range orders {
		t.Run(name, func(t *testing.T) {
			a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
			if got := a.Add(arrival, spans[0]); len(got) != 0 {
				t.Fatal("one end alone made an event")
			}
			got := a.Add(arrival, spans[1])
			if len(got) != 1 {
				t.Fatalf("the pair made %d events, want 1", len(got))
			}
			if got[0] != want {
				t.Errorf("event\n got %+v\nwant %+v", got[0], want)
			}
			if a.Pending() != 0 {
				t.Errorf("%d spans still pending after pairing", a.Pending())
			}
		})
	}
}

func TestAssemblerMarksErrorFromEitherEnd(t *testing.T) {
	for _, failCaller := range []bool{true, false} {
		a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
		caller, callee := callerSpan(), calleeSpan()
		caller.Error = failCaller
		callee.Error = !failCaller
		a.Add(arrival, caller)
		got := a.Add(arrival, callee)
		if len(got) != 1 || got[0].Status != event.StatusError {
			t.Errorf("failCaller=%v: events = %+v, want one error", failCaller, got)
		}
	}
}

func TestAssemblerDrawsTerminalCallerAtOnce(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
	caller := callerSpan()
	caller.Terminal = true
	caller.Peer = "postgresql"
	caller.Protocol = "postgresql"

	got := a.Add(arrival, caller)
	if len(got) != 1 || got[0].Target != "postgresql" || got[0].Protocol != "postgresql" {
		t.Errorf("Add = %+v, want one event to postgresql", got)
	}
	if a.Pending() != 0 {
		t.Error("a terminal caller was held for pairing")
	}
}

func TestAssemblerExpire(t *testing.T) {
	a := NewAssembler(10*time.Second, DefaultMaxPending)
	named := callerSpan()
	unnamed := callerSpan()
	unnamed.SpanID, unnamed.Peer = "c2", ""
	orphan := calleeSpan()
	orphan.ParentSpanID = "never-reported"
	for _, s := range []Span{named, unnamed, orphan} {
		a.Add(arrival, s)
	}

	if got := a.Expire(arrival.Add(9 * time.Second)); len(got) != 0 || a.Pending() != 3 {
		t.Fatalf("expired before the timeout: %+v, %d pending", got, a.Pending())
	}

	got := a.Expire(arrival.Add(10 * time.Second))
	if len(got) != 1 || got[0].Target != "payments.internal" || got[0].Source != "orders" {
		t.Errorf("expired events = %+v, want one from the caller that names its peer", got)
	}
	if a.Pending() != 0 {
		t.Errorf("%d spans pending after the timeout", a.Pending())
	}
}

func TestAssemblerSkipsRootCalleeAndSelfCalls(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
	root := calleeSpan()
	root.ParentSpanID = ""
	if got := a.Add(arrival, root); len(got) != 0 || a.Pending() != 0 {
		t.Error("a root callee span was used or held")
	}

	caller, callee := callerSpan(), calleeSpan()
	callee.Service = caller.Service
	a.Add(arrival, caller)
	if got := a.Add(arrival, callee); len(got) != 0 {
		t.Errorf("a call within one service made an event: %+v", got)
	}
}

func TestAssemblerHoldsAtMostMaxPending(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, 2)
	for _, id := range []string{"a", "b", "c"} {
		s := callerSpan()
		s.SpanID = id
		a.Add(arrival, s)
	}
	if a.Pending() != 2 {
		t.Errorf("pending = %d, want the limit 2", a.Pending())
	}
	if n := a.TakeOverflow(); n != 1 {
		t.Errorf("overflow = %d, want 1", n)
	}
	if n := a.TakeOverflow(); n != 0 {
		t.Errorf("overflow after taking = %d, want 0", n)
	}
}
