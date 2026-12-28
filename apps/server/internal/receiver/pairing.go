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

// pair returns the event for a call to callee. A service that reports
// several spans for one message, such as on redelivery, is drawn once.
func (c *pendingCaller) pair(callee Span) []event.CommunicationEvent {
	if slices.Contains(c.services, callee.Service) {
		return nil
	}
	c.services = append(c.services, callee.Service)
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

	caller := &pendingCaller{span: s, arrived: now}
	if !s.FanOut && len(waiting) > 0 {
		return caller.pair(waiting[0].span)
	}
	if a.hasRoom() {
		a.callers[key] = caller
	}
	var events []event.CommunicationEvent
	for _, callee := range waiting {
		events = append(events, caller.pair(callee.span)...)
	}
	return events
}

func (a *Assembler) addCallee(s Span, now time.Time) []event.CommunicationEvent {
	key := spanKey{s.TraceID, s.ParentSpanID}
	if caller, ok := a.callers[key]; ok {
		if !caller.span.FanOut {
			delete(a.callers, key)
		}
		return caller.pair(s)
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
