package receiver

import (
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// Defaults for how long answered calls are remembered. The OpenTelemetry
// Collector retries an export for up to 5 minutes.
const (
	answeredWindow   = 5 * time.Minute
	answeredCapacity = 100_000
)

// answeredCalls remembers the calls that need no more events, so that spans
// an exporter sends again are not counted twice. The first report of a call
// wins: a later one is ignored even if it differs.
//
// It forgets in two generations rather than one by one: an ID is remembered
// for at least window, or until capacity newer ones have been added. An event
// takes up to three IDs. Spans sent again after that make a second event.
type answeredCalls struct {
	window   time.Duration
	capacity int

	current   map[string]struct{}
	previous  map[string]struct{}
	startedAt time.Time
}

func newAnsweredCalls(window time.Duration, capacity int) answeredCalls {
	return answeredCalls{window: window, capacity: capacity, current: map[string]struct{}{}}
}

func (c *answeredCalls) has(id string) bool {
	if _, ok := c.current[id]; ok {
		return true
	}
	_, ok := c.previous[id]
	return ok
}

func (c *answeredCalls) add(id string, now time.Time) {
	if len(c.current) >= c.capacity || now.Sub(c.startedAt) >= c.window {
		c.previous, c.current, c.startedAt = c.current, map[string]struct{}{}, now
	}
	c.current[id] = struct{}{}
}

// consumerID identifies a service that handled a call. Span IDs are
// hexadecimal, so it does not collide with an event ID.
func consumerID(caller, callee Span) string { return eventID(caller) + "@" + callee.Service }

// peerID marks a call that was drawn by the name its caller gave.
func peerID(caller Span) string { return eventID(caller) + "#" }

// isAnswered reports whether caller, sent again, can add nothing. A producer
// may still have consumers that did not report before, unless its message was
// already drawn as one to its topic.
func (a *Assembler) isAnswered(caller Span) bool {
	if caller.FanOut {
		return a.answered.has(peerID(caller))
	}
	return a.answered.has(eventID(caller))
}

// isAnsweredCallee reports whether callee was paired before, or its caller was
// drawn without it and will not be held again.
func (a *Assembler) isAnsweredCallee(callee Span) bool {
	caller := Span{TraceID: callee.TraceID, SpanID: callee.ParentSpanID}
	return a.answered.has(pairID(caller, callee)) || a.answered.has(peerID(caller))
}

// drawPeer returns the event for a call whose callee does not report.
func (a *Assembler) drawPeer(caller Span, now time.Time) []event.CommunicationEvent {
	id := eventID(caller)
	// A service that names itself would become a second node if it is split.
	if a.answered.has(id) || caller.Peer == caller.ServiceName {
		return nil
	}
	if _, ok := a.reporters[caller.Peer]; ok {
		// It reports, though not the span of this call.
		caller.PeerKind = event.KindService
	}
	events := peerEvent(caller)
	if len(events) > 0 {
		a.answered.add(id, now)
		a.answered.add(peerID(caller), now)
	}
	return events
}
