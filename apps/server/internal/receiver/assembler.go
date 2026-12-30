package receiver

import (
	"sync"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// Assembler pairs each caller span with the callee span whose parent it is,
// and turns the pair into one communication event: the caller's service is
// the source and the callee's service is the target. It is safe for
// concurrent use.
//
// A call has one callee, but a message can have many consumers (fan-out). A
// producer span therefore stays until the pair timeout and makes one event
// for each service that consumes its message.
//
// A caller span whose callee does not report within the pair timeout is
// still drawn if its attributes name the callee (Span.Peer). A callee span
// whose caller never reports is dropped, since the source is unknown.
//
// Spans of a call that was already answered are ignored, since an exporter
// sends spans again when it misses the response (see answeredCalls).
type Assembler struct {
	pairTimeout time.Duration
	maxPending  int

	mu sync.Mutex
	// callers are keyed by their own span ID, callees by their parent's.
	callers map[spanKey]*pendingCaller
	callees map[spanKey][]pendingCallee
	// calleeCount is the number of spans in callees.
	calleeCount int
	// undrawn outlives a caller span that waits for its callee: a span ends,
	// and is exported, no earlier than the ones inside it.
	undrawn ancestry
	// answered outlives the spans of a call, which may be sent again.
	answered answeredCalls
	// reporters are the services that sent any span, even one without a caller,
	// by their ID and by their name alone.
	reporters map[string]struct{}
	// overflow counts spans dropped because maxPending was reached.
	overflow int
}

// NewAssembler returns an Assembler that waits up to pairTimeout for the
// other end of a call and holds at most maxPending spans.
func NewAssembler(pairTimeout time.Duration, maxPending int) *Assembler {
	return &Assembler{
		pairTimeout: pairTimeout,
		maxPending:  maxPending,
		callers:     map[spanKey]*pendingCaller{},
		callees:     map[spanKey][]pendingCallee{},
		undrawn:     ancestry{capacity: maxPending, parents: map[spanKey]undrawnParent{}},
		reporters:   map[string]struct{}{},
		answered:    newAnsweredCalls(answeredWindow, answeredCapacity),
	}
}

// Add takes spans that arrived together at now and returns the events they
// complete. The internal spans among them are read first: a service exports
// the span it made a call in after the call itself.
func (a *Assembler) Add(now time.Time, spans ...Span) []event.CommunicationEvent {
	a.mu.Lock()
	defer a.mu.Unlock()

	for i := range spans {
		a.reporters[spans[i].Service] = struct{}{}
		a.reporters[spans[i].ServiceName] = struct{}{}
		if spans[i].Side == SideInternal {
			a.undrawn.add(spans[i], spans[i].ParentSpanID, now)
		}
	}
	var events []event.CommunicationEvent
	for i := range spans {
		events = append(events, a.add(spans[i], now)...)
	}
	return a.undrawn.skipUndrawn(events)
}

// add returns the events s completes: several if it is a producer whose
// consumers reported first.
func (a *Assembler) add(s Span, now time.Time) []event.CommunicationEvent {
	switch s.Side {
	case SideCaller:
		if s.Terminal {
			return a.drawPeer(s, now)
		}
		return a.addCaller(s, now)
	case SideCallee:
		if s.ParentSpanID == "" {
			// A root span: the request came from outside the traced system.
			return nil
		}
		return a.addCallee(s, now)
	}
	return nil
}
