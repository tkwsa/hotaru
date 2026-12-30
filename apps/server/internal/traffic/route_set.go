package traffic

import (
	"cmp"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// maxPlacedRoutes bounds the size of a report: with many hosts and pods, every
// pair of them is a route. Calls beyond it are counted without their places.
const maxPlacedRoutes = 1000

type routeKey struct {
	source, target, sourceHost string
	targetPlace                event.Place
}

type countedRoute struct {
	Route
	// lastCall is the number of the latest call in the report.
	lastCall int
}

// routeSet is the traffic of each route.
type routeSet map[routeKey]*countedRoute

// get returns the route of key, or the one without places if there are too many.
func (s routeSet) get(key routeKey) *countedRoute {
	if route, ok := s[key]; ok {
		return route
	}
	if len(s) >= maxPlacedRoutes {
		key = routeKey{source: key.source, target: key.target}
		if route, ok := s[key]; ok {
			return route
		}
	}
	route := &countedRoute{Route: Route{Source: key.source, Target: key.target}}
	if key.sourceHost != "" {
		route.SourcePlace = &event.Place{Host: key.sourceHost}
	}
	if key.targetPlace != (event.Place{}) {
		route.TargetPlace = &key.targetPlace
	}
	s[key] = route
	return route
}

func compareRoutes(a, b *countedRoute) int {
	return cmp.Or(
		cmp.Compare(a.Source, b.Source),
		cmp.Compare(a.Target, b.Target),
		cmp.Compare(a.lastCall, b.lastCall),
	)
}
