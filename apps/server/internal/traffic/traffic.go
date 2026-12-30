// Package traffic counts the calls between two reports to the browsers. It
// counts every call the server takes, including those held back from drawing.
package traffic

import (
	"cmp"
	"slices"
	"sync"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

type routeKey struct {
	source, target, sourceHost string
	targetPlace                event.Place
}

// Counter collects the traffic for the next report. It is safe for concurrent
// use.
type Counter struct {
	mu       sync.Mutex
	calls    int
	heldBack int
	routes   map[routeKey]*Route
}

// NewCounter returns a Counter with no traffic.
func NewCounter() *Counter { return &Counter{routes: map[routeKey]*Route{}} }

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
	route, ok := c.routes[key]
	if !ok {
		route = &Route{Source: e.Source, Target: e.Target, TargetPlace: e.TargetPlace}
		if key.sourceHost != "" {
			route.SourcePlace = &event.Place{Host: key.sourceHost}
		}
		c.routes[key] = route
	}
	c.calls++
	route.Protocol, route.LastOperation = e.Protocol, e.Operation
	route.Count++
	if e.Status == event.StatusError {
		route.ErrorCount++
	}
	route.TotalDurationMs += e.DurationMs
	route.MaxDurationMs = max(route.MaxDurationMs, e.DurationMs)
}

// HoldBack counts a call that is not sent to the browsers.
func (c *Counter) HoldBack() {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.heldBack++
}

// Take returns the traffic since the last Take, the routes sorted by name.
func (c *Counter) Take() Report {
	c.mu.Lock()
	report := Report{Calls: c.calls, HeldBack: c.heldBack}
	routes := c.routes
	c.calls, c.heldBack, c.routes = 0, 0, map[routeKey]*Route{}
	c.mu.Unlock()

	report.Routes = make([]Route, 0, len(routes))
	for _, route := range routes {
		report.Routes = append(report.Routes, *route)
	}
	slices.SortFunc(report.Routes, compareRoutes)
	return report
}

func compareRoutes(a, b Route) int {
	return cmp.Or(cmp.Compare(a.Source, b.Source), cmp.Compare(a.Target, b.Target))
}
