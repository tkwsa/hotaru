package history

import (
	"context"
	"slices"
)

// maxServices bounds the services listed for one trace.
const maxServices = 20

// TraceSummary describes the recorded calls of one trace. Calls that were
// never reported, or already replaced, are not in it.
type TraceSummary struct {
	TraceID string `json:"traceId"`
	// Operation is that of the first call.
	Operation string `json:"operation"`
	StartedAt int64  `json:"startedAt"`
	// DurationMs is from the start of the first call to the end of the last.
	DurationMs float64 `json:"durationMs"`
	CallCount  int     `json:"callCount"`
	ErrorCount int     `json:"errorCount"`
	// OwnErrorCount is how many of the errors happened at what was asked for.
	OwnErrorCount int `json:"ownErrorCount"`
	// Services has at most 20, in the order their calls were recorded.
	Services []string `json:"services"`
}

// TraceList is one page of traces, those that started last first.
type TraceList struct {
	Traces []TraceSummary
	// Next is where the next page starts, or nil if there is none.
	Next *TraceCursor
}

// Traces returns the traces that q picks. Like Trace, it scans the whole
// store. Only one such scan runs at a time, so that many readers cannot take
// all the CPU from the receiver. It returns nothing if ctx ends while it waits.
func (s *Store) Traces(ctx context.Context, q TraceQuery) TraceList {
	s.listing.Lock()
	defer s.listing.Unlock()
	if ctx.Err() != nil {
		return TraceList{Traces: []TraceSummary{}}
	}
	s.mu.RLock()
	defer s.mu.RUnlock()

	found := s.tally(&q).pick(&q)
	list := TraceList{Traces: []TraceSummary{}}
	if limit := q.limit(); len(found) > limit {
		found = found[:limit]
		list.Next = &TraceCursor{StartedAt: found[limit-1].startedAt, TraceID: found[limit-1].id}
	}
	for i := range found {
		list.Traces = append(list.Traces, found[i].summary())
	}
	s.describe(list.Traces)
	return list
}

// describe fills in what only the traces of the page need. s.mu must be held.
func (s *Store) describe(traces []TraceSummary) {
	byID := make(map[string]*TraceSummary, len(traces))
	longest := make(map[string]float64, len(traces))
	for i := range traces {
		byID[traces[i].TraceID] = &traces[i]
	}
	for _, part := range s.parts() {
		for i := range part {
			e := &part[i].event
			t := byID[e.TraceID]
			if t == nil {
				continue
			}
			// Of those that started in the same millisecond, the caller is the
			// longest. It is often recorded after what it called.
			if e.StartedAt == t.StartedAt && (t.Operation == "" || e.DurationMs > longest[e.TraceID]) {
				t.Operation, longest[e.TraceID] = e.Operation, e.DurationMs
			}
			t.addService(e.Source)
			t.addService(e.Target)
		}
	}
}

func (t *TraceSummary) addService(name string) {
	if len(t.Services) < maxServices && !slices.Contains(t.Services, name) {
		t.Services = append(t.Services, name)
	}
}
