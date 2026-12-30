// Package event defines CommunicationEvent, the visualization-oriented form
// of a call between two services, and normalizes events from any producer.
package event

import (
	"errors"
	"fmt"
	"math"
	"strings"
)

// Status is the outcome of a communication.
type Status string

// Statuses a communication can end with.
const (
	StatusOK    Status = "ok"
	StatusError Status = "error"
)

// CommunicationEvent is one call between two services. Its JSON form is the
// CommunicationEvent in schemas/server-message.schema.json.
type CommunicationEvent struct {
	ID      string `json:"id"`
	TraceID string `json:"traceId"`
	SpanID  string `json:"spanId"`
	// ParentSpanID is the span the call was made in, and CalleeSpanID the one
	// that handled it. A call was made by another when its ParentSpanID is the
	// other's CalleeSpanID (or SpanID). Empty if unknown.
	ParentSpanID string `json:"parentSpanId,omitempty"`
	CalleeSpanID string `json:"calleeSpanId,omitempty"`

	Source string `json:"source"`
	Target string `json:"target"`
	// SourcePlace is where the source made the call, and TargetPlace where the
	// target handled it. Nil if unknown.
	SourcePlace *Place `json:"sourcePlace,omitempty"`
	TargetPlace *Place `json:"targetPlace,omitempty"`
	// TargetKind is what the target is. Empty for a service that reports.
	TargetKind Kind `json:"targetKind,omitempty"`

	Protocol  string `json:"protocol"`
	Operation string `json:"operation"`

	// StartedAt is Unix time in milliseconds.
	StartedAt  int64   `json:"startedAt"`
	DurationMs float64 `json:"durationMs"`

	Status Status `json:"status"`
}

// ErrInvalid is wrapped by every error Normalize returns.
var ErrInvalid = errors.New("invalid communication event")

// Normalize trims text fields and checks that the event can be drawn.
// Producers differ in how carefully they fill events, so the server
// normalizes every event before it reaches the topology or the browsers.
func Normalize(e CommunicationEvent) (CommunicationEvent, error) {
	e.ID = strings.TrimSpace(e.ID)
	e.Source = strings.TrimSpace(e.Source)
	e.Target = strings.TrimSpace(e.Target)
	e.Protocol = strings.TrimSpace(e.Protocol)
	e.Operation = strings.TrimSpace(e.Operation)

	switch {
	case e.ID == "":
		return CommunicationEvent{}, fmt.Errorf("%w: id is empty", ErrInvalid)
	case e.Source == "":
		return CommunicationEvent{}, fmt.Errorf("%w: source is empty", ErrInvalid)
	case e.Target == "":
		return CommunicationEvent{}, fmt.Errorf("%w: target is empty", ErrInvalid)
	case e.Status != StatusOK && e.Status != StatusError:
		return CommunicationEvent{}, fmt.Errorf("%w: unknown status %q", ErrInvalid, e.Status)
	case math.IsNaN(e.DurationMs) || math.IsInf(e.DurationMs, 0):
		return CommunicationEvent{}, fmt.Errorf("%w: durationMs is %v", ErrInvalid, e.DurationMs)
	}
	if e.DurationMs < 0 {
		e.DurationMs = 0
	}
	return e, nil
}
