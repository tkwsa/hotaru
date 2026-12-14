package topology

import (
	"reflect"
	"sync"
	"testing"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func call(source, target string) event.CommunicationEvent {
	return event.CommunicationEvent{ID: "e", Source: source, Target: target, Status: event.StatusOK}
}

func TestSnapshotIsSortedAndDeduplicated(t *testing.T) {
	m := NewManager()
	m.Observe(call("web", "api"))
	m.Observe(call("api", "db"))
	m.Observe(call("api", "cache"))
	m.Observe(call("web", "api"))
	m.Observe(call("api", "web"))

	want := Topology{
		Nodes: []Node{
			{ID: "api", Label: "api"},
			{ID: "cache", Label: "cache"},
			{ID: "db", Label: "db"},
			{ID: "web", Label: "web"},
		},
		Edges: []Edge{
			{Source: "api", Target: "cache"},
			{Source: "api", Target: "db"},
			{Source: "api", Target: "web"},
			{Source: "web", Target: "api"},
		},
	}
	if got := m.Snapshot(); !reflect.DeepEqual(got, want) {
		t.Errorf("Snapshot() = %+v, want %+v", got, want)
	}
}

func TestSnapshotOfEmptyManagerEncodesEmptyArrays(t *testing.T) {
	got := NewManager().Snapshot()
	if got.Nodes == nil || got.Edges == nil {
		t.Errorf("Snapshot() = %+v, want non-nil empty slices", got)
	}
}

func TestObserveIsSafeForConcurrentUse(t *testing.T) {
	m := NewManager()
	var wg sync.WaitGroup
	for range 50 {
		wg.Go(func() {
			m.Observe(call("web", "api"))
			_ = m.Snapshot()
		})
	}
	wg.Wait()
	if got := m.Snapshot(); len(got.Edges) != 1 {
		t.Errorf("edges = %+v, want one route", got.Edges)
	}
}
