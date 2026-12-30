// Package protocol encodes what the server sends to browsers. The format is
// schemas/server-message.schema.json.
package protocol

import (
	"encoding/json"
	"fmt"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/failures"
	"github.com/tkwsa/hotaru/apps/server/internal/topology"
	"github.com/tkwsa/hotaru/apps/server/internal/traffic"
)

// Message types, the "type" field of every message.
const (
	TypeSnapshot = "snapshot"
	TypeEvent    = "event"
	TypeStats    = "stats"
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

// StatsMessage carries the traffic since the one before.
type StatsMessage struct {
	Type string `json:"type"`
	traffic.Report
	// Failures has the services where the recent failures began.
	Failures []failures.Service `json:"failures"`
}

// EncodeSnapshot encodes the snapshot message for t.
func EncodeSnapshot(t topology.Topology) ([]byte, error) {
	return encode(TypeSnapshot, SnapshotMessage{Type: TypeSnapshot, Topology: t})
}

// EncodeEvent encodes the event message for e.
func EncodeEvent(e event.CommunicationEvent) ([]byte, error) {
	return encode(TypeEvent, EventMessage{Type: TypeEvent, Event: e})
}

// EncodeStats encodes the stats message for r and the recent failures.
func EncodeStats(r traffic.Report, failed []failures.Service) ([]byte, error) {
	return encode(TypeStats, StatsMessage{Type: TypeStats, Report: r, Failures: failed})
}

func encode(messageType string, message any) ([]byte, error) {
	data, err := json.Marshal(message)
	if err != nil {
		return nil, fmt.Errorf("encode %s message: %w", messageType, err)
	}
	return data, nil
}
