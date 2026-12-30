package failures

import (
	"slices"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/topology"
)

// spanKey names a span. Span IDs are only unique within a trace.
type spanKey struct{ trace, span string }

// failure is what is kept of a failed call.
type failure struct {
	traceID, spanID, parentSpanID, calleeSpanID string

	route     topology.Edge
	startedAt int64
	// second is when it arrived.
	second int64
	// weight is how many failures it stands for, more than 1 if only a sample is kept.
	weight int
}

func newFailure(e event.CommunicationEvent, second int64, weight int) *failure {
	return &failure{
		traceID: e.TraceID, spanID: e.SpanID, parentSpanID: e.ParentSpanID, calleeSpanID: e.CalleeSpanID,
		route: topology.Edge{Source: e.Source, Target: e.Target}, startedAt: e.StartedAt,
		second: second, weight: weight,
	}
}

// graph tells how failures led to each other.
type graph struct {
	// callers leads from a failure to the failed call it was made in.
	callers map[*failure]*failure
	// absorbed has the failures whose caller succeeded: it handled the failure,
	// or did not wait for the result.
	absorbed map[*failure]bool
}

func link(failed []*failure, succeeded map[spanKey]int64) graph {
	bySpan := make(map[spanKey]*failure, len(failed))
	for _, f := range failed {
		// The calls of a fan-out share the span of the producer; the first stands for them.
		key := spanKey{f.traceID, f.spanID}
		if _, ok := bySpan[key]; !ok {
			bySpan[key] = f
		}
	}
	for _, f := range failed {
		if f.calleeSpanID != "" {
			bySpan[spanKey{f.traceID, f.calleeSpanID}] = f
		}
	}
	g := graph{callers: map[*failure]*failure{}, absorbed: map[*failure]bool{}}
	for _, f := range failed {
		if f.parentSpanID == "" {
			continue
		}
		parent := spanKey{f.traceID, f.parentSpanID}
		if caller, ok := bySpan[parent]; ok && caller != f {
			g.callers[f] = caller
		} else if _, ok := succeeded[parent]; ok {
			g.absorbed[f] = true
		}
	}
	return g
}

// spread follows the failures of cause to their callers, one step at a time. It
// returns the services they reached, the nearest first, and the routes they took.
func (g graph) spread(cause string, origins []*failure) (affected []string, routes []topology.Edge) {
	affected, routes = []string{}, []topology.Edge{}
	queued := make(map[*failure]bool, len(origins))
	seenRoutes := map[topology.Edge]bool{}
	seenServices := map[string]bool{cause: true}
	queue := slices.Clone(origins)
	for _, f := range origins {
		queued[f] = true
	}
	for i := 0; i < len(queue); i++ {
		f := queue[i]
		if !seenRoutes[f.route] {
			seenRoutes[f.route] = true
			routes = append(routes, f.route)
		}
		// A failure without a known caller is taken for the entry, which got the failure as it is.
		if source := f.route.Source; !g.absorbed[f] && !seenServices[source] {
			seenServices[source] = true
			affected = append(affected, source)
		}
		// queued also stops broken records that name each other as the caller.
		if caller := g.callers[f]; caller != nil && !queued[caller] {
			queued[caller] = true
			queue = append(queue, caller)
		}
	}
	return affected, routes
}
