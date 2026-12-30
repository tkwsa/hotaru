package receiver

import (
	"net/http"
	"testing"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func terminalSpan() Span {
	s := callerSpan()
	s.Terminal, s.Peer = true, "postgresql"
	return s
}

func selfCallee() Span {
	s := calleeSpan()
	s.Service = callerSpan().Service
	return s
}

// Each batch arrives after the previous one has expired, as it does when an
// exporter retries because the response was lost.
func TestAssemblerDrawsResentSpansOnce(t *testing.T) {
	email, stock := consumerSpan("email", "s1"), consumerSpan("stock", "s2")
	cases := map[string]struct {
		batches [][]Span
		want    int
	}{
		"terminal":                   {[][]Span{{terminalSpan()}, {terminalSpan()}, {terminalSpan()}}, 1},
		"pair":                       {[][]Span{{callerSpan(), calleeSpan()}, {callerSpan(), calleeSpan()}}, 1},
		"pair, callee first":         {[][]Span{{calleeSpan(), callerSpan()}, {calleeSpan(), callerSpan()}}, 1},
		"caller of a pair":           {[][]Span{{callerSpan(), calleeSpan()}, {callerSpan()}}, 1},
		"callee of a pair":           {[][]Span{{callerSpan(), calleeSpan()}, {calleeSpan()}}, 1},
		"caller without callee":      {[][]Span{{callerSpan()}, {callerSpan(), calleeSpan()}}, 1},
		"caller of a self call":      {[][]Span{{callerSpan(), selfCallee()}, {callerSpan()}}, 0},
		"producer":                   {[][]Span{{producerSpan(), email}, {producerSpan()}}, 1},
		"producer and consumer":      {[][]Span{{producerSpan(), email}, {producerSpan(), email}}, 1},
		"producer without consumers": {[][]Span{{producerSpan()}, {producerSpan(), email}}, 1},
		"redelivery after a resend":  {[][]Span{{producerSpan(), email}, {producerSpan(), email, consumerSpan("email", "s3")}}, 1},
		"redelivery alone":           {[][]Span{{producerSpan(), email}, {producerSpan(), consumerSpan("email", "s3")}}, 1},
		"a consumer is new":          {[][]Span{{producerSpan(), email}, {producerSpan(), email, stock}}, 2},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
			var got []event.CommunicationEvent
			now := arrival
			for _, batch := range c.batches {
				got = append(got, a.Add(now, batch...)...)
				now = now.Add(DefaultPairTimeout)
				got = append(got, a.Expire(now)...)
			}
			if len(got) != c.want {
				t.Errorf("made %d events, want %d: %+v", len(got), c.want, got)
			}
		})
	}
}

func TestAssemblerDoesNotHoldResentSpans(t *testing.T) {
	cases := map[string][]Span{
		"caller first":            {callerSpan(), calleeSpan()},
		"callee first":            {calleeSpan(), callerSpan()},
		"self call":               {callerSpan(), selfCallee()},
		"self call, callee first": {selfCallee(), callerSpan()},
	}
	for name, spans := range cases {
		t.Run(name, func(t *testing.T) {
			a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
			addAll(a, spans...)
			addAll(a, spans...)
			if a.Pending() != 0 {
				t.Errorf("pending = %d, want 0", a.Pending())
			}
		})
	}
}

func TestAssemblerDoesNotHoldACalleeWhoseCallWasDrawn(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
	a.Add(arrival, callerSpan())
	a.Expire(arrival.Add(DefaultPairTimeout))
	if got := addAll(a, callerSpan(), calleeSpan()); len(got) != 0 || a.Pending() != 0 {
		t.Errorf("events = %+v with %d pending, want nothing", got, a.Pending())
	}
}

func TestAssemblerKeepsCallsOfAResentConsumer(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
	email := consumerSpan("email", "s1")
	got := addAll(a, producerSpan(), email, email, queryIn("s1"))
	if len(got) != 2 || got[1].ParentSpanID != "s1" {
		t.Errorf("events = %+v, want the query to belong to the consumer", got)
	}
}

func TestReceiverRecordsAResentRequestOnce(t *testing.T) {
	recorded := map[string]int{}
	r := New(Options{
		Record:  func(e event.CommunicationEvent) error { recorded[e.ID]++; return nil },
		Publish: func(event.CommunicationEvent) error { return nil },
	})
	body := callPair(t)
	for range 3 {
		if res := postTraces(t, r.Handler(), "application/x-protobuf", "", body); res.Code != http.StatusOK {
			t.Fatalf("status = %d", res.Code)
		}
	}
	if len(recorded) != 1 {
		t.Errorf("recorded %v, want one event", recorded)
	}
	for id, n := range recorded {
		if n != 1 {
			t.Errorf("recorded %s %d times, want once", id, n)
		}
	}
}
