// Package protocol encodes what the server sends to browsers. The format is
// schemas/server-message.schema.json.
package protocol

import (
	"encoding/json"
	"fmt"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/topology"
)

// Message types, the "type" field of every message.
const (
	TypeSnapshot = "snapshot"
	TypeEvent    = "event"
)

// SnapshotMessage is the first message on every connection.
type SnapshotMessage struct {
	Type     string            `json:"type"`
	Topology topology.Topology `json:"topology"`
}

// EventMessage carries one communication.
type EventMessage struct {
	Type  string                   `json:"type"`
	Event event.CommunicationEvent `json:"event"`
}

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

// EncodeSnapshot encodes the snapshot message for t.
func EncodeSnapshot(t topology.Topology) ([]byte, error) {
	return encode(TypeSnapshot, SnapshotMessage{Type: TypeSnapshot, Topology: t})
}

// EncodeEvent encodes the event message for e.
func EncodeEvent(e event.CommunicationEvent) ([]byte, error) {
	return encode(TypeEvent, EventMessage{Type: TypeEvent, Event: e})
}

func encode(messageType string, message any) ([]byte, error) {
	data, err := json.Marshal(message)
	if err != nil {
		return nil, fmt.Errorf("encode %s message: %w", messageType, err)
	}
	return data, nil
}
