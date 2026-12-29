package agent

import (
	"cmp"
	"slices"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// maxFailedCalls bounds the failed calls listed for one trace.
const maxFailedCalls = 20

// failureTimes finds when each trace last failed, for calls from or to service
// unless it is empty.
type failureTimes struct {
	service string
	// known is whether service made or received any call.
	known  bool
	latest map[string]int64
}

func (f *failureTimes) add(e *event.CommunicationEvent) {
	if f.service != "" && f.service != e.Source && f.service != e.Target {
		return
	}
	f.known = true
	if e.Status == event.StatusError && e.TraceID != "" {
		f.latest[e.TraceID] = max(f.latest[e.TraceID], e.StartedAt)
	}
}

func (f *failureTimes) newest(limit int) []string {
	ids := make([]string, 0, len(f.latest))
	for id := range f.latest {
		ids = append(ids, id)
	}
	slices.SortFunc(ids, f.compare)
	return ids[:min(len(ids), limit)]
}

func (f *failureTimes) compare(a, b string) int {
	return cmp.Or(cmp.Compare(f.latest[b], f.latest[a]), cmp.Compare(a, b))
}

type traceTally map[string]*failedTrace

func (t traceTally) add(e *event.CommunicationEvent) {
	trace := t[e.TraceID]
	if trace == nil {
		return
	}
	if trace.Calls == 0 || e.StartedAt < trace.startedMs {
		trace.startedMs = e.StartedAt
	}
	trace.add(e)
	if e.Status == event.StatusError {
		trace.FailedCalls = append(trace.FailedCalls,
			failedCall{Source: e.Source, Target: e.Target, Operation: e.Operation, startedMs: e.StartedAt})
	}
}

func (t traceTally) newestFirst() []failedTrace {
	traces := make([]failedTrace, 0, len(t))
	for _, trace := range t {
		if trace.Calls == 0 {
			continue // dropped from the history in the meantime
		}
		trace.StartedAt = formatTime(trace.startedMs)
		slices.SortStableFunc(trace.FailedCalls, compareFailedCalls)
		trace.FailedCalls = trace.FailedCalls[:min(len(trace.FailedCalls), maxFailedCalls)]
		traces = append(traces, *trace)
	}
	slices.SortFunc(traces, compareTraces)
	return traces
}

func compareFailedCalls(a, b failedCall) int { return cmp.Compare(a.startedMs, b.startedMs) }

func compareTraces(a, b failedTrace) int {
	return cmp.Or(cmp.Compare(b.startedMs, a.startedMs), cmp.Compare(a.TraceID, b.TraceID))
}
