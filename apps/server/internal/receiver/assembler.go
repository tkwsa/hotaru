package receiver

import (
	"sync"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// Defaults for an Assembler. The OpenTelemetry SDKs export spans every 5
// seconds by default, so the two ends of a call can arrive that far apart.
const (
	DefaultPairTimeout = 10 * time.Second
	DefaultMaxPending  = 100_000
)

// Assembler pairs each caller span with the callee span whose parent it is,
// and turns the pair into one communication event: the caller's service is
// the source and the callee's service is the target. It is safe for
// concurrent use.
//
// Each caller pairs with one callee: when several consumers handle one
// message (fan-out), only the first is drawn and the rest expire.
//
// A caller span whose callee does not report within the pair timeout is
// still drawn if its attributes name the callee (Span.Peer). A callee span
// whose caller never reports is dropped, since the source is unknown.
type Assembler struct {
	pairTimeout time.Duration
	maxPending  int

	mu sync.Mutex
	// callers are keyed by their own span ID, callees by their parent's.
	callers map[spanKey]pendingSpan
	callees map[spanKey]pendingSpan
	// overflow counts spans dropped because maxPending was reached.
	overflow int
}

// NewAssembler returns an Assembler that waits up to pairTimeout for the
// other end of a call and holds at most maxPending unpaired spans.
func NewAssembler(pairTimeout time.Duration, maxPending int) *Assembler {
	return &Assembler{
		pairTimeout: pairTimeout,
		maxPending:  maxPending,
		callers:     map[spanKey]pendingSpan{},
		callees:     map[spanKey]pendingSpan{},
	}
}

// Add takes one span that arrived at now and returns the event it
// completes, if any.
func (a *Assembler) Add(s Span, now time.Time) (event.CommunicationEvent, bool) {
	a.mu.Lock()
	defer a.mu.Unlock()

	switch s.Side {
	case SideCaller:
		if s.Terminal {
			return peerEvent(s)
		}
		key := spanKey{s.TraceID, s.SpanID}
		if callee, ok := a.callees[key]; ok {
			delete(a.callees, key)
			return pairEvent(s, callee.span)
		}
		a.hold(a.callers, key, s, now)
	case SideCallee:
		if s.ParentSpanID == "" {
			// A root span: the request came from outside the traced system.
			return event.CommunicationEvent{}, false
		}
		key := spanKey{s.TraceID, s.ParentSpanID}
		if caller, ok := a.callers[key]; ok {
			delete(a.callers, key)
			return pairEvent(caller.span, s)
		}
		a.hold(a.callees, key, s, now)
	}
	return event.CommunicationEvent{}, false
}

func (a *Assembler) hold(pending map[spanKey]pendingSpan, key spanKey, s Span, now time.Time) {
	if a.pending() >= a.maxPending {
		a.overflow++
		return
	}
	pending[key] = pendingSpan{span: s, arrived: now}
}
