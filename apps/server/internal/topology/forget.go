package topology

import "time"

const (
	// keepFor is long enough for a job that runs once a day.
	keepFor = 24 * time.Hour
	// maxNodes bounds the memory when names keep changing, such as when they
	// contain an ID. A graph this large cannot be read anyway.
	maxNodes = 1000
)

type seenNode struct {
	Node
	lastSeen time.Time
}

// forgetBefore drops what was last seen before deadline. A service is seen
// whenever one of its routes is, so no route outlives its ends.
func (m *Manager) forgetBefore(deadline time.Time) {
	for id, node := range m.nodes {
		if node.lastSeen.Before(deadline) {
			delete(m.nodes, id)
		}
	}
	for edge, lastSeen := range m.edges {
		if lastSeen.Before(deadline) {
			delete(m.edges, edge)
		}
	}
}

// forgetQuietest drops the service that has been without calls the longest,
// and its routes.
func (m *Manager) forgetQuietest() {
	var quietest seenNode
	for _, node := range m.nodes {
		if quietest.ID == "" || node.lastSeen.Before(quietest.lastSeen) {
			quietest = node
		}
	}
	delete(m.nodes, quietest.ID)
	for edge := range m.edges {
		if edge.Source == quietest.ID || edge.Target == quietest.ID {
			delete(m.edges, edge)
		}
	}
}

// later is needed because events recorded at the same time can come in the
// other order.
func later(a, b time.Time) time.Time {
	if a.After(b) {
		return a
	}
	return b
}
