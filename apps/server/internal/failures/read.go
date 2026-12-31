package failures

import (
	"cmp"
	"slices"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/topology"
)

// maxServices bounds the result. It is far more than fail at once in practice,
// so that an incident does not end because others have more failures.
const maxServices = 200

// Service has the recent failures that began at one service.
type Service struct {
	Service      string `json:"service"`
	FailureCount int    `json:"failureCount"`
	// Estimated is true if FailureCount is worked out from a sample of the
	// traces, because there were too many to keep.
	Estimated bool `json:"estimated"`
	// CallCount is every call the service took in the same time.
	CallCount int `json:"callCount"`
	// Since is when the first of the failures started, in Unix milliseconds.
	Since int64 `json:"since"`
	// TraceID is the trace of the latest failure.
	TraceID string `json:"traceId"`
	// Affected has the services the failures reached, the nearest first.
	Affected []string `json:"affected"`
	// Routes has the routes the failures took.
	Routes []topology.Edge `json:"routes"`
}

// Read returns the services where the recent failures began, those with the
// most failures first.
func (w *Window) Read(now time.Time) []Service {
	w.mu.Lock()
	defer w.mu.Unlock()
	second := now.Unix()
	// Kept for longer than the window on both ends, so that a failure and its
	// caller do not leave one after the other.
	w.expire(second - windowSeconds - w.settle*2)
	w.sample.advance(second, w.settle)
	w.widen(second)
	services := []Service{}
	if len(w.failures) == 0 {
		return services
	}
	to := second - w.settle
	from := to - windowSeconds
	g := link(w.failures, w.succeeded)
	for service, origins := range w.origins(g, from, to) {
		found := Service{
			Service: service, CallCount: w.count(service, from, to), Estimated: w.sample.thinnedAt >= from,
			Since: origins[0].startedAt, TraceID: origins[len(origins)-1].traceID,
		}
		for _, f := range origins {
			found.Since = min(found.Since, f.startedAt)
			found.FailureCount += f.weight
		}
		found.FailureCount = min(found.FailureCount, found.CallCount)
		found.Affected, found.Routes = g.spread(service, origins)
		services = append(services, found)
	}
	slices.SortFunc(services, compareServices)
	return services[:min(len(services), maxServices)]
}

// origins groups the failures that arrived in [from, to) and were not caused by
// another by the service that failed. w.mu must be held.
func (w *Window) origins(g graph, from, to int64) map[string][]*failure {
	passedOn := make(map[*failure]bool, len(g.callers))
	for _, caller := range g.callers {
		passedOn[caller] = true
	}
	origins := map[string][]*failure{}
	for _, f := range w.failures {
		if f.second >= from && f.second < to && f.weight > 0 && !passedOn[f] {
			origins[f.route.Target] = append(origins[f.route.Target], f)
		}
	}
	return origins
}

// count returns how many calls service took in [from, to). w.mu must be held.
func (w *Window) count(service string, from, to int64) int {
	total := 0
	for second := from; second < to; second++ {
		total += w.calls[second][service]
	}
	return total
}

func compareServices(a, b Service) int {
	return cmp.Or(cmp.Compare(b.FailureCount, a.FailureCount), cmp.Compare(a.Service, b.Service))
}
