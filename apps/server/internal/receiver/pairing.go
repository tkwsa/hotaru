package receiver

import (
	"slices"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// pendingCaller is a caller span waiting for its callee, or a producer span
// waiting for more consumers.
type pendingCaller struct {
	span    Span
	arrived time.Time
	// services are the callee services paired so far.
	services []string
}

type pendingCallee struct {
	span    Span
	arrived time.Time
}

// pair returns the event for a call from c to callee. A service that reports
// several spans for one message, such as on redelivery, is drawn once. Calls
// made in a callee that is not drawn belong to the closest call that is.
func (a *Assembler) pair(c *pendingCaller, callee Span, now time.Time) []event.CommunicationEvent {
	id := pairID(c.span, callee)
	if a.answered.has(id) {
		return nil
	}
	a.answered.add(id, now)
	a.answered.add(eventID(c.span), now)
	seen := slices.Contains(c.services, callee.Service)
	if !seen {
		c.services = append(c.services, callee.Service)
	}
	switch {
	case callee.Service == c.span.Service:
		a.undrawn.add(callee, c.span.ParentSpanID, now)
		return nil
	case seen:
		a.undrawn.add(callee, c.span.SpanID, now)
		return nil
	}
	return pairEvent(c.span, callee)
}

func (a *Assembler) addCaller(s Span, now time.Time) []event.CommunicationEvent {
	key := spanKey{s.TraceID, s.SpanID}
	if _, held := a.callers[key]; held {
		// An exporter retry: keep the span that knows its consumers.
		return nil
	}
	// A producer may still have consumers that did not report before.
	if !s.FanOut && a.answered.has(eventID(s)) {
		return nil
	}
	waiting := a.callees[key]
	delete(a.callees, key)
	a.calleeCount -= len(waiting)

	caller := &pendingCaller{span: s, arrived: now}
	if !s.FanOut && len(waiting) > 0 {
		return a.pair(caller, waiting[0].span, now)
	}
	if a.hasRoom() {
		a.callers[key] = caller
	}
	var events []event.CommunicationEvent
	for _, callee := range waiting {
		events = append(events, a.pair(caller, callee.span, now)...)
	}
	return events
}

func (a *Assembler) addCallee(s Span, now time.Time) []event.CommunicationEvent {
	key := spanKey{s.TraceID, s.ParentSpanID}
	if caller, ok := a.callers[key]; ok {
		if !caller.span.FanOut {
			delete(a.callers, key)
		}
		return a.pair(caller, s, now)
	}
	if a.hasRoom() {
		a.callees[key] = append(a.callees[key], pendingCallee{span: s, arrived: now})
		a.calleeCount++
	}
	return nil
}

// hasRoom reports whether one more span can be held, and counts an overflow
// if not.
func (a *Assembler) hasRoom() bool {
	if a.pending() >= a.maxPending {
		a.overflow++
		return false
	}
	return true
}
