package history

import "github.com/tkwsa/hotaru/apps/server/internal/event"

// DefaultTraces and MaxTraces bound the traces one Traces returns.
const (
	DefaultTraces = 50
	MaxTraces     = 200
)

// UnknownHost stands for the ends of calls whose host is not known. The graph
// of hosts in apps/web has a node of the same name.
const UnknownHost = "unknown"

// TraceQuery picks traces: those with a call that meets every condition set.
type TraceQuery struct {
	// Service made or received the call.
	Service string
	Source  string
	Target  string
	// Host ran either end of the call.
	Host string
	// From and To are when the call started, in Unix milliseconds: from From
	// and before To. No limit if 0.
	From, To int64
	// Failed asks for traces with a failed call, whether or not that call
	// meets the other conditions.
	Failed bool
	// Before returns only what comes after it in the list. Nil for the start.
	Before *TraceCursor
	// Limit is DefaultTraces if 0, and at most MaxTraces.
	Limit int
}

// TraceCursor is a place in the list of traces. It is a value rather than a
// position in the store, so it can be used after old calls were replaced. A
// trace whose first call arrives or is replaced between two pages moves in the
// list, so it can be on both pages or on neither.
type TraceCursor struct {
	StartedAt int64
	TraceID   string
}

func (q *TraceQuery) limit() int {
	if q.Limit <= 0 {
		return DefaultTraces
	}
	return min(q.Limit, MaxTraces)
}

func (q *TraceQuery) matches(e *event.CommunicationEvent) bool {
	return (q.Service == "" || q.Service == e.Source || q.Service == e.Target) &&
		(q.Source == "" || q.Source == e.Source) &&
		(q.Target == "" || q.Target == e.Target) &&
		(q.Host == "" || q.Host == hostOf(e.SourcePlace) || q.Host == hostOf(e.TargetPlace)) &&
		e.StartedAt >= q.From && (q.To == 0 || e.StartedAt < q.To)
}

// owns reports whether a failure of e, which matches, happened at what was
// asked for rather than at something it called.
func (q *TraceQuery) owns(e *event.CommunicationEvent) bool {
	return (q.Service == "" || q.Service == e.Target) &&
		(q.Host == "" || q.Host == hostOf(e.TargetPlace))
}

func hostOf(p *event.Place) string {
	if p == nil || p.Host == "" {
		return UnknownHost
	}
	return p.Host
}
