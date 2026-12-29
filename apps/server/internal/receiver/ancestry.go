package receiver

import (
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// maxInternalDepth bounds the walk up the internal spans, in case malformed
// spans name each other as parents.
const maxInternalDepth = 100

// ancestry remembers the parents of internal spans, so that a call made in one
// can be traced to the call its service was handling.
type ancestry struct {
	capacity int
	parents  map[spanKey]internalParent
}

type internalParent struct {
	spanID  string
	arrived time.Time
}

// add remembers s. Over capacity it does not, and calls made in s are then
// shown without the call they came from.
func (a *ancestry) add(s Span, now time.Time) {
	if len(a.parents) < a.capacity {
		a.parents[spanKey{s.TraceID, s.SpanID}] = internalParent{s.ParentSpanID, now}
	}
}

func (a *ancestry) expire(deadline time.Time) {
	for key, p := range a.parents {
		if !p.arrived.After(deadline) {
			delete(a.parents, key)
		}
	}
}

// skipInternal replaces the parent of each event with the closest one that is
// not internal.
func (a *ancestry) skipInternal(events []event.CommunicationEvent) []event.CommunicationEvent {
	for i := range events {
		e := &events[i]
		for range maxInternalDepth {
			parent, ok := a.parents[spanKey{e.TraceID, e.ParentSpanID}]
			if !ok {
				break
			}
			e.ParentSpanID = parent.spanID
		}
	}
	return events
}
