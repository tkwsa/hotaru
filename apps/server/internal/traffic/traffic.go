// Package traffic counts the calls between two reports to the browsers. It
// counts every call the server takes, including those held back from drawing.
package traffic

import (
	"maps"
	"slices"
	"sync"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// Counter collects the traffic for the next report. It is safe for concurrent
// use.
type Counter struct {
	mu       sync.Mutex
	calls    int
	heldBack int
	routes   routeSet
}

// NewCounter returns a Counter with no traffic.
func NewCounter() *Counter { return &Counter{routes: routeSet{}} }

// Add counts e.
func (c *Counter) Add(e event.CommunicationEvent) {
	key := routeKey{source: e.Source, target: e.Target}
	if e.SourcePlace != nil {
		key.sourceHost = e.SourcePlace.Host
	}
	if e.TargetPlace != nil {
		key.targetPlace = *e.TargetPlace
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	c.calls++
	route := c.routes.get(key)
	route.lastCall = c.calls
	route.Protocol, route.LastOperation = e.Protocol, e.Operation
	if route.Count == 0 || e.TargetKind.Outranks(route.TargetKind) {
		route.TargetKind = e.TargetKind
	}
	route.Count++
	if e.Status == event.StatusError {
		route.ErrorCount++
	}
	route.TotalDurationMs += e.DurationMs
	route.MaxDurationMs = max(route.MaxDurationMs, e.DurationMs)
	route.Durations.add(e.DurationMs)
}

// HoldBack counts a call that is not sent to the browsers.
func (c *Counter) HoldBack() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.heldBack++
}

// Take returns the traffic since the last Take. Routes between the same services
// are in the order of their latest calls, so the last one has the latest operation.
func (c *Counter) Take() Report {
	c.mu.Lock()
	report := Report{Calls: c.calls, HeldBack: c.heldBack}
	routes := c.routes
	c.calls, c.heldBack, c.routes = 0, 0, routeSet{}
	c.mu.Unlock()

	report.Routes = make([]Route, 0, len(routes))
	for _, route := range slices.SortedFunc(maps.Values(routes), compareRoutes) {
		report.Routes = append(report.Routes, route.Route)
	}
	return report
}
