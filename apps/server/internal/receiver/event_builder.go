package receiver

import (
	"cmp"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func pairEvent(caller, callee Span) (event.CommunicationEvent, bool) {
	return newEvent(caller, callee.Service,
		cmp.Or(callee.Protocol, caller.Protocol),
		cmp.Or(callee.Operation, caller.Operation),
		caller.Error || callee.Error)
}

func peerEvent(caller Span) (event.CommunicationEvent, bool) {
	return newEvent(caller, caller.Peer, caller.Protocol, caller.Operation, caller.Error)
}

// newEvent times the call by the caller's span, which includes the network.
// Calls within one service are skipped: they do not cross a boundary and
// cannot be drawn as an edge.
func newEvent(caller Span, target, protocol, operation string, failed bool) (event.CommunicationEvent, bool) {
	if target == "" || target == caller.Service {
		return event.CommunicationEvent{}, false
	}
	status := event.StatusOK
	if failed {
		status = event.StatusError
	}
	return event.CommunicationEvent{
		ID:         caller.TraceID + "-" + caller.SpanID,
		TraceID:    caller.TraceID,
		SpanID:     caller.SpanID,
		Source:     caller.Service,
		Target:     target,
		Protocol:   protocol,
		Operation:  operation,
		StartedAt:  caller.Start.UnixMilli(),
		DurationMs: float64(caller.Duration) / float64(time.Millisecond),
		Status:     status,
	}, true
}
