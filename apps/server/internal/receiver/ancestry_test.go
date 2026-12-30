package receiver

import (
	"testing"
	"time"

	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"
)

func internalSpan(id, parentID string) Span {
	return Span{TraceID: "t1", SpanID: id, ParentSpanID: parentID, Side: SideInternal}
}

func queryIn(parentID string) Span {
	s := callerSpan()
	s.SpanID, s.ParentSpanID, s.Terminal = "q1", parentID, true
	return s
}

func TestAssemblerLinksCallsAcrossInternalSpans(t *testing.T) {
	tests := map[string]struct {
		spans []Span
		want  string
	}{
		"direct":                  {[]Span{queryIn("s1")}, "s1"},
		"through internal spans":  {[]Span{queryIn("i2"), internalSpan("i2", "i1"), internalSpan("i1", "s1")}, "s1"},
		"under an internal root":  {[]Span{queryIn("i1"), internalSpan("i1", "")}, ""},
		"parent not reported yet": {[]Span{queryIn("i2"), internalSpan("i2", "i1")}, "i1"},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
			got := a.Add(arrival, tt.spans...)
			if len(got) != 1 || got[0].ParentSpanID != tt.want {
				t.Errorf("events = %+v, want one with parent %q", got, tt.want)
			}
		})
	}
}

func TestAssemblerLinksCallWhoseCalleeArrivesLater(t *testing.T) {
	a := NewAssembler(10*time.Second, DefaultMaxPending)
	caller := callerSpan()
	caller.ParentSpanID = "i1"
	a.Add(arrival, caller, internalSpan("i1", "s0"))
	a.Expire(arrival.Add(9 * time.Second))
	if got := a.Add(arrival.Add(9*time.Second), calleeSpan()); len(got) != 1 || got[0].ParentSpanID != "s0" {
		t.Errorf("paired events = %+v, want one with parent s0", got)
	}

	// A caller without a callee is drawn by Expire, which also forgets the spans.
	caller.SpanID = "c2"
	a.Add(arrival, caller)
	if got := a.Expire(arrival.Add(10 * time.Second)); len(got) != 1 || got[0].ParentSpanID != "s0" {
		t.Errorf("expired events = %+v, want one with parent s0", got)
	}
	if n := len(a.undrawn.parents); n != 0 {
		t.Errorf("%d internal spans still held", n)
	}
}

func TestAssemblerBoundsInternalSpans(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, 2)
	a.Add(arrival, internalSpan("i1", "i2"), internalSpan("i2", "i1"), internalSpan("i3", "s1"))
	if n := len(a.undrawn.parents); n != 2 {
		t.Errorf("holds %d internal spans, want 2", n)
	}
	if first, again := a.TakeUnlinked(), a.TakeUnlinked(); first != 1 || again != 0 {
		t.Errorf("TakeUnlinked() = %d then %d, want 1 then 0", first, again)
	}
	// Spans that name each other as parents must not hang the server.
	if got := a.Add(arrival, queryIn("i1")); len(got) != 1 {
		t.Errorf("events = %+v, want one", got)
	}
}

func TestSpansFromTracesKeepsInternalSpans(t *testing.T) {
	spans := SpansFromTraces(&tracepb.TracesData{ResourceSpans: []*tracepb.ResourceSpans{
		resourceSpans("orders", &tracepb.Span{
			TraceId: traceID, SpanId: serverID, ParentSpanId: clientID, Kind: tracepb.Span_SPAN_KIND_INTERNAL,
		}),
	}}, Identity{})
	want := Span{TraceID: traceIDHex, SpanID: "5e00000000000001", ParentSpanID: clientIDHex, Side: SideInternal, ServiceName: "orders"}
	if len(spans) != 1 || spans[0] != want {
		t.Errorf("spans = %+v, want %+v", spans, want)
	}
}

func TestAssemblerLinksCallsAcrossUndrawnCallees(t *testing.T) {
	toItself := calleeSpan()
	toItself.Service = "orders"
	self := callerSpan()
	self.ParentSpanID = "s0"

	message := callerSpan()
	message.FanOut = true
	redelivered := calleeSpan()
	redelivered.SpanID = "s2"

	tests := map[string]struct {
		spans []Span
		want  string
	}{
		"a service calling itself": {[]Span{queryIn("s1"), toItself, self}, "s0"},
		"a redelivered message":    {[]Span{message, calleeSpan(), redelivered, queryIn("s2")}, "c1"},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			events := NewAssembler(DefaultPairTimeout, DefaultMaxPending).Add(arrival, tt.spans...)
			for _, e := range events {
				if e.SpanID == "q1" {
					if e.ParentSpanID != tt.want {
						t.Errorf("parent = %q, want %q", e.ParentSpanID, tt.want)
					}
					return
				}
			}
			t.Errorf("events = %+v, want the query", events)
		})
	}
}
