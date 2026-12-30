package receiver

import (
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// pendingCaller is a caller span waiting for its callee, or a producer span
// waiting for more consumers.
type pendingCaller struct {
	span    Span
	arrived time.Time
	paired  bool
}

type pendingCallee struct {
	span    Span
	arrived time.Time
}

// pair returns the event for a call from c to callee. A service that reports
// several spans for one message, such as on redelivery, is drawn once. Calls
// made in a callee that is not drawn belong to the closest call that is.
func (a *Assembler) pair(c *pendingCaller, callee Span, now time.Time) []event.CommunicationEvent {
	id, consumer := pairID(c.span, callee), consumerID(c.span, callee)
	drawn, seen := a.answered.has(id), a.answered.has(consumer)
	c.paired = true
	a.answered.add(eventID(c.span), now)
	a.answered.add(consumer, now)
	switch {
	case callee.Service == c.span.Service:
		a.answered.add(id, now)
		a.undrawn.add(callee, c.span.ParentSpanID, now)
		return nil
	case drawn:
		// Remember it as long as its service, or it would look redelivered.
		a.answered.add(id, now)
		return nil
	case seen:
		a.undrawn.add(callee, c.span.SpanID, now)
		return nil
	}
	a.answered.add(id, now)
	return pairEvent(c.span, callee)
}

func (a *Assembler) addCaller(s Span, now time.Time) []event.CommunicationEvent {
	key := spanKey{s.TraceID, s.SpanID}
	if _, held := a.callers[key]; held {
		// An exporter retry: keep the span that knows its consumers.
		return nil
	}
	waiting := a.callees[key]
	delete(a.callees, key)
	a.calleeCount -= len(waiting)
	if a.isAnswered(s) {
		return nil
	}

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
	if !a.isAnsweredCallee(s) && a.hasRoom() {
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
