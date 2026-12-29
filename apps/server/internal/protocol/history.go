package protocol

import (
	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/history"
)

// TraceResponse is the body of GET /api/traces/{id}.
type TraceResponse struct {
	Events []event.CommunicationEvent `json:"events"`
}

// EncodeTrace encodes the calls of one trace.
func EncodeTrace(events []event.CommunicationEvent) ([]byte, error) {
	if events == nil {
		events = []event.CommunicationEvent{} // [] rather than null
	}
	return encode("trace", TraceResponse{Events: events})
}

// EncodeTimeline encodes the body of GET /api/timeline.
func EncodeTimeline(t history.Timeline) ([]byte, error) { return encode("timeline", t) }

// EncodeEvents encodes the body of GET /api/events.
func EncodeEvents(w history.Window) ([]byte, error) { return encode("events", w) }
