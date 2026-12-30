// Package topology keeps the services and routes seen so far.
package topology

import (
	"cmp"
	"iter"
	"maps"
	"slices"
	"sync"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// Node is a service.
type Node struct {
	ID    string     `json:"id"`
	Label string     `json:"label"`
	Kind  event.Kind `json:"kind,omitempty"`
}

// Edge is a directed route from the caller to the callee.
type Edge struct {
	Source string `json:"source"`
	Target string `json:"target"`
}

// Topology is a point-in-time copy of the known services and routes.
type Topology struct {
	Nodes []Node `json:"nodes"`
	Edges []Edge `json:"edges"`
}

// Manager builds the topology from communication events. It is safe for
// concurrent use.
type Manager struct {
	mu    sync.Mutex
	nodes map[string]Node
	edges map[Edge]struct{}
}

// NewManager returns a Manager with no services.
func NewManager() *Manager {
	return &Manager{nodes: map[string]Node{}, edges: map[Edge]struct{}{}}
}

// Observe adds the services and the route of e.
func (m *Manager) Observe(e event.CommunicationEvent) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.observe(e.Source, event.KindService)
	m.observe(e.Target, e.TargetKind)
	m.edges[Edge{Source: e.Source, Target: e.Target}] = struct{}{}
}

func (m *Manager) observe(id string, kind event.Kind) {
	if known, ok := m.nodes[id]; !ok || kind.Outranks(known.Kind) {
		m.nodes[id] = Node{ID: id, Label: id, Kind: kind}
	}
}

// Snapshot returns a copy sorted by ID, so equal topologies encode equally.
func (m *Manager) Snapshot() Topology {
	m.mu.Lock()
	defer m.mu.Unlock()
	return Topology{
		Nodes: sortedOrEmpty(maps.Values(m.nodes), compareNodes),
		Edges: sortedOrEmpty(maps.Keys(m.edges), compareEdges),
	}
}

func compareNodes(a, b Node) int { return cmp.Compare(a.ID, b.ID) }

func compareEdges(a, b Edge) int {
	return cmp.Or(cmp.Compare(a.Source, b.Source), cmp.Compare(a.Target, b.Target))
}

// sortedOrEmpty never returns nil, so an empty topology encodes as [] rather
// than null.
func sortedOrEmpty[T any](values iter.Seq[T], compare func(a, b T) int) []T {
	if sorted := slices.SortedFunc(values, compare); sorted != nil {
		return sorted
	}
	return []T{}
}
