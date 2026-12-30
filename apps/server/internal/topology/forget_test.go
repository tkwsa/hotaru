package topology

import (
	"fmt"
	"reflect"
	"testing"
	"time"
)

func TestForgetsWhatHasNoCallsForADay(t *testing.T) {
	m := NewManager()
	m.Observe(call("web", "api"), start)
	m.Observe(call("web", "old"), start)
	m.Observe(call("web", "api"), start.Add(time.Hour))
	m.Observe(call("web", "api"), start.Add(time.Minute)) // took the lock late

	if got := m.Snapshot(start.Add(keepFor)); len(got.Nodes) != 3 || len(got.Edges) != 2 {
		t.Errorf("after a day: %+v, want everything", got)
	}
	want := Topology{
		Nodes: []Node{{ID: "api", Label: "api"}, {ID: "web", Label: "web"}},
		Edges: []Edge{{Source: "web", Target: "api"}},
	}
	if got := m.Snapshot(start.Add(keepFor + time.Minute)); !reflect.DeepEqual(got, want) {
		t.Errorf("later: %+v, want %+v", got, want)
	}
}

func TestForgetsTheQuietestServiceBeyondTheLimit(t *testing.T) {
	m := NewManager()
	at := start
	for i := range maxNodes * 2 {
		at = at.Add(time.Second)
		m.Observe(call("web", fmt.Sprintf("job-%04d", i)), at)
	}
	got := m.Snapshot(at)
	if len(got.Nodes) != maxNodes || len(got.Edges) != maxNodes-1 {
		t.Fatalf("%d nodes and %d edges, want %d and %d", len(got.Nodes), len(got.Edges), maxNodes, maxNodes-1)
	}
	if first := got.Nodes[0].ID; first != "job-1001" {
		t.Errorf("the oldest left is %s, want job-1001", first)
	}
	if last := got.Nodes[maxNodes-1].ID; last != "web" {
		t.Errorf("last = %s, want web, which is still calling", last)
	}
}
