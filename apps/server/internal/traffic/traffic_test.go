package traffic

import (
	"fmt"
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
		{Source: "api", Target: "db", Protocol: "sql", Count: 1, TotalDurationMs: 1, MaxDurationMs: 1, Durations: Durations{{25, 1}}},
		{
			Source: "web", SourcePlace: &event.Place{Host: "node-w"}, Target: "api", TargetPlace: podA,
			Protocol: "http", LastOperation: "POST /",
			Count: 2, ErrorCount: 1, TotalDurationMs: 40, MaxDurationMs: 30,
			Durations: Durations{{49, 1}, {60, 1}},
		},
	}}
	if got := c.Take(); !reflect.DeepEqual(got, want) {
		t.Errorf("Take() = %+v, want %+v", got, want)
	}
	if got := c.Take(); got.Calls != 0 || got.HeldBack != 0 || got.Routes == nil || len(got.Routes) != 0 {
		t.Errorf("second Take() = %+v, want an empty report", got)
	}
}

func callTo(instance, operation string) event.CommunicationEvent {
	return event.CommunicationEvent{
		Source: "web", Target: "api", TargetPlace: &event.Place{Instance: instance},
		Operation: operation, Status: event.StatusOK,
	}
}

func TestTakePutsTheLatestCallOfARouteLast(t *testing.T) {
	c := NewCounter()
	for i := range 20 {
		c.Add(callTo(fmt.Sprintf("api-%d", i), "GET /"))
	}
	c.Add(callTo("api-3", "POST /"))
	routes := c.Take().Routes
	if last := routes[len(routes)-1]; len(routes) != 20 || last.LastOperation != "POST /" || last.Count != 2 {
		t.Errorf("last of %d routes = %+v, want the one with the latest call", len(routes), last)
	}
}

func TestCounterDropsPlacesRatherThanCallsWhenThereAreTooMany(t *testing.T) {
	c := NewCounter()
	const extra = 50
	for i := range maxPlacedRoutes + extra {
		c.Add(callTo(fmt.Sprintf("api-%d", i), "GET /"))
	}
	report := c.Take()
	last := report.Routes[len(report.Routes)-1]
	if len(report.Routes) != maxPlacedRoutes+1 || last.TargetPlace != nil || last.Count != extra {
		t.Errorf("%d routes, the last %+v, want %d calls without a place", len(report.Routes), last, extra)
	}
	total := 0
	for _, route := range report.Routes {
		total += route.Count
	}
	if total != report.Calls || total != maxPlacedRoutes+extra {
		t.Errorf("routes add up to %d of %d calls", total, report.Calls)
	}
}

func TestTakeReportsTheBestEvidenceOfKind(t *testing.T) {
	lost := event.CommunicationEvent{Source: "web", Target: "api", TargetKind: event.KindUnreported, Status: event.StatusOK}
	paired := lost
	paired.TargetKind = event.KindService
	for _, calls := range [][]event.CommunicationEvent{{lost, paired}, {paired, lost}} {
		c := NewCounter()
		for _, call := range calls {
			c.Add(call)
		}
		if got := c.Take().Routes; len(got) != 1 || got[0].TargetKind != event.KindService {
			t.Errorf("Routes = %+v, want one to a service", got)
		}
	}
}
