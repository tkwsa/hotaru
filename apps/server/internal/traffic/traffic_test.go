package traffic

import (
	"reflect"
	"testing"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func TestCounterAddsUpEachRouteAndPlace(t *testing.T) {
	podA := &event.Place{Instance: "api-1", Host: "node-a"}
	call := event.CommunicationEvent{
		Source: "web", SourcePlace: &event.Place{Instance: "web-1", Host: "node-w"},
		Target: "api", TargetPlace: podA,
		Protocol: "http", Operation: "GET /", DurationMs: 10, Status: event.StatusOK,
	}
	failed := call
	failed.SourcePlace = &event.Place{Instance: "web-2", Host: "node-w"}
	failed.TargetPlace = &event.Place{Instance: "api-1", Host: "node-a"}
	failed.Operation, failed.DurationMs, failed.Status = "POST /", 30, event.StatusError
	query := event.CommunicationEvent{Source: "api", Target: "db", Protocol: "sql", DurationMs: 1, Status: event.StatusOK}

	c := NewCounter()
	c.Add(call)
	c.Add(failed)
	c.Add(query)
	c.HoldBack()
	want := Report{Calls: 3, HeldBack: 1, Routes: []Route{
		{Source: "api", Target: "db", Protocol: "sql", Count: 1, TotalDurationMs: 1, MaxDurationMs: 1},
		{
			Source: "web", SourcePlace: &event.Place{Host: "node-w"}, Target: "api", TargetPlace: podA,
			Protocol: "http", LastOperation: "POST /",
			Count: 2, ErrorCount: 1, TotalDurationMs: 40, MaxDurationMs: 30,
		},
	}}
	if got := c.Take(); !reflect.DeepEqual(got, want) {
		t.Errorf("Take() = %+v, want %+v", got, want)
	}
	if got := c.Take(); got.Calls != 0 || got.HeldBack != 0 || got.Routes == nil || len(got.Routes) != 0 {
		t.Errorf("second Take() = %+v, want an empty report", got)
	}
}
