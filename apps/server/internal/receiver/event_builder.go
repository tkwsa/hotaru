package receiver

import (
	"cmp"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func pairEvent(caller, callee Span) []event.CommunicationEvent {
	events := newEvent(caller, pairID(caller, callee), callee.Service,
		cmp.Or(callee.Protocol, caller.Protocol),
		cmp.Or(callee.Operation, caller.Operation),
		caller.Error || callee.Error)
	for i := range events {
		events[i].CalleeSpanID = callee.SpanID
		events[i].TargetPlace = callee.Place
	}
	return events
}

func peerEvent(caller Span) []event.CommunicationEvent {
	return newEvent(caller, eventID(caller), caller.Peer, caller.Protocol, caller.Operation, caller.Error)
}

func eventID(caller Span) string { return caller.TraceID + "-" + caller.SpanID }

// pairID adds the callee's span to the event ID, since a producer span makes
// one event per consumer.
func pairID(caller, callee Span) string { return eventID(caller) + "-" + callee.SpanID }

// waitingID is the pairID of a callee whose caller is not known yet.
func waitingID(callee Span) string {
	return callee.TraceID + "-" + callee.ParentSpanID + "-" + callee.SpanID
}

// newEvent times the call by the caller's span, which includes the network.
// Calls within one service are skipped: they do not cross a boundary and
// cannot be drawn as an edge.
func newEvent(caller Span, id, target, protocol, operation string, failed bool) []event.CommunicationEvent {
	if target == "" || target == caller.Service {
		return nil
	}
	status := event.StatusOK
	if failed {
		status = event.StatusError
	}
	return []event.CommunicationEvent{{
		ID:           id,
		TraceID:      caller.TraceID,
		SpanID:       caller.SpanID,
		ParentSpanID: caller.ParentSpanID,
		Source:       caller.Service,
		SourcePlace:  caller.Place,
		Target:       target,
		Protocol:     protocol,
		Operation:    operation,
		StartedAt:    caller.Start.UnixMilli(),
		DurationMs:   float64(caller.Duration) / float64(time.Millisecond),
		Status:       status,
	}}
}
