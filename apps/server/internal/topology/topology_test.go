package topology

import (
	"reflect"
	"sync"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

var start = time.Date(2026, 12, 30, 9, 0, 0, 0, time.UTC)

func call(source, target string) event.CommunicationEvent {
	return event.CommunicationEvent{ID: "e", Source: source, Target: target, Status: event.StatusOK}
}

func TestSnapshotIsSortedAndDeduplicated(t *testing.T) {
	m := NewManager()
	m.Observe(call("web", "api"), start)
	m.Observe(call("api", "db"), start)
	m.Observe(call("api", "cache"), start)
	m.Observe(call("web", "api"), start)
	m.Observe(call("api", "web"), start)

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
	if got := m.Snapshot(start); !reflect.DeepEqual(got, want) {
		t.Errorf("Snapshot() = %+v, want %+v", got, want)
	}
}

func TestSnapshotKeepsTheBestEvidenceOfKind(t *testing.T) {
	m := NewManager()
	to := func(source, target string, kind event.Kind) {
		e := call(source, target)
		e.TargetKind = kind
		m.Observe(e, start)
	}
	to("api", "db", event.KindDatabase)
	to("api", "db", event.KindUnreported)
	// Its span was lost once, but it reports.
	to("api", "stock", event.KindUnreported)
	to("api", "stock", event.KindService)
	to("api", "stock", event.KindUnreported)
	// It makes calls of its own, so it reports.
	to("api", "mail", event.KindUnreported)
	to("mail", "smtp", event.KindUnreported)

	got := map[string]event.Kind{}
	for _, node := range m.Snapshot(start).Nodes {
		got[node.ID] = node.Kind
	}
	want := map[string]event.Kind{
		"api": event.KindService, "db": event.KindDatabase, "stock": event.KindService,
		"mail": event.KindService, "smtp": event.KindUnreported,
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("kinds = %v, want %v", got, want)
	}
}

func TestSnapshotOfEmptyManagerEncodesEmptyArrays(t *testing.T) {
	got := NewManager().Snapshot(start)
	if got.Nodes == nil || got.Edges == nil {
		t.Errorf("Snapshot() = %+v, want non-nil empty slices", got)
	}
}

func TestObserveIsSafeForConcurrentUse(t *testing.T) {
	m := NewManager()
	var wg sync.WaitGroup
	for range 50 {
		wg.Go(func() {
			m.Observe(call("web", "api"), start)
			_ = m.Snapshot(start)
		})
	}
	wg.Wait()
	if got := m.Snapshot(start); len(got.Edges) != 1 {
		t.Errorf("edges = %+v, want one route", got.Edges)
	}
}
