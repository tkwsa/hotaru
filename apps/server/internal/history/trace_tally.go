package history

import (
	"cmp"
	"slices"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// tally counts the calls of every trace. The traces are in one slice, since a
// full store can have as many of them as calls.
type tally struct {
	index  map[string]int
	traces []tallied
}

// tallied is kept small: only the traces of the page get a TraceSummary.
type tallied struct {
	id                  string
	startedAt           int64
	endedAt             float64
	calls, errors, owns int32
	matched             bool
}

// tally reads the whole store. s.mu must be held.
func (s *Store) tally(q *TraceQuery) *tally {
	t := &tally{index: map[string]int{}}
	for _, part := range s.parts() {
		for i := range part {
			if e := &part[i].event; e.TraceID != "" {
				t.add(q, e)
			}
		}
	}
	return t
}

func (t *tally) add(q *TraceQuery, e *event.CommunicationEvent) {
	at, known := t.index[e.TraceID]
	if !known {
		at = len(t.traces)
		t.index[e.TraceID] = at
		t.traces = append(t.traces, tallied{id: e.TraceID, startedAt: e.StartedAt})
	}
	trace := &t.traces[at]
	trace.startedAt = min(trace.startedAt, e.StartedAt)
	trace.endedAt = max(trace.endedAt, float64(e.StartedAt)+e.DurationMs)
	trace.calls++
	matches := q.matches(e)
	trace.matched = trace.matched || matches
	if e.Status == event.StatusError {
		trace.errors++
		if matches && q.owns(e) {
			trace.owns++
		}
	}
}

// pick returns the traces that q asks for, sorted. It may return more than
// the limit. It reuses the slice of t.
func (t *tally) pick(q *TraceQuery) []tallied {
	found := t.traces[:0]
	for _, trace := range t.traces {
		if trace.matched && (!q.Failed || trace.errors > 0) && q.Before.precedes(&trace) {
			found = append(found, trace)
		}
	}
	slices.SortFunc(found, compareTraces)
	return found
}

func (t *tallied) summary() TraceSummary {
	return TraceSummary{
		TraceID: t.id, StartedAt: t.startedAt, DurationMs: t.endedAt - float64(t.startedAt),
		CallCount: int(t.calls), ErrorCount: int(t.errors), OwnErrorCount: int(t.owns),
		Services: []string{},
	}
}

// compareTraces puts those that started last first. The ID makes the order
// the same every time.
func compareTraces(a, b tallied) int {
	return cmp.Or(cmp.Compare(b.startedAt, a.startedAt), cmp.Compare(a.id, b.id))
}

// precedes reports whether t comes after c in the list.
func (c *TraceCursor) precedes(t *tallied) bool {
	return c == nil || compareTraces(tallied{startedAt: c.StartedAt, id: c.TraceID}, *t) < 0
}
