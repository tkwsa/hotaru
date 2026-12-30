// Package topology keeps the services and routes seen so far.
package topology

import (
	"cmp"
	"iter"
	"maps"
	"slices"
	"sync"
	"time"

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

// Manager builds the topology from communication events. It forgets services
// and routes without calls for keepFor, and the quietest services beyond
// maxNodes. It is safe for concurrent use.
type Manager struct {
	mu    sync.Mutex
	nodes map[string]seenNode
	// edges hold when each route was last seen.
	edges map[Edge]time.Time
}

// NewManager returns a Manager with no services.
func NewManager() *Manager {
	return &Manager{nodes: map[string]seenNode{}, edges: map[Edge]time.Time{}}
}

// Observe adds the services and the route of e, which arrived at now.
func (m *Manager) Observe(e event.CommunicationEvent, now time.Time) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.observe(e.Source, event.KindService, now)
	m.observe(e.Target, e.TargetKind, now)
	route := Edge{Source: e.Source, Target: e.Target}
	m.edges[route] = later(m.edges[route], now)
}

func (m *Manager) observe(id string, kind event.Kind, now time.Time) {
	known, ok := m.nodes[id]
	if !ok && len(m.nodes) >= maxNodes {
		m.forgetQuietest()
	}
	if !ok || kind.Outranks(known.Kind) {
		known.Node = Node{ID: id, Label: id, Kind: kind}
	}
	known.lastSeen = later(known.lastSeen, now)
	m.nodes[id] = known
}

// Snapshot returns a copy of what is known at now, sorted by ID, so equal
// topologies encode equally.
func (m *Manager) Snapshot(now time.Time) Topology {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.forgetBefore(now.Add(-keepFor))
	nodes := make(map[string]Node, len(m.nodes))
	for id, node := range m.nodes {
		nodes[id] = node.Node
	}
	return Topology{
		Nodes: sortedOrEmpty(maps.Values(nodes), compareNodes),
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
