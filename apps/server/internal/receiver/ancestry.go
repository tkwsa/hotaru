package receiver

import (
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// maxUndrawnDepth bounds the walk up the undrawn spans, in case malformed
// spans name each other as parents.
const maxUndrawnDepth = 100

// ancestry remembers the parents of spans that are not drawn, so that a call
// made in one can be traced to the drawn call it was made for.
type ancestry struct {
	capacity int
	parents  map[spanKey]undrawnParent
	// dropped counts spans not remembered because capacity was reached.
	dropped int
}

type undrawnParent struct {
	spanID  string
	arrived time.Time
}

// add remembers that calls made in s belong to parentID. Over capacity it does
// not, and those calls are then shown without the call they came from.
func (a *ancestry) add(s Span, parentID string, now time.Time) {
	if len(a.parents) >= a.capacity {
		a.dropped++
		return
	}
	a.parents[spanKey{s.TraceID, s.SpanID}] = undrawnParent{parentID, now}
}

func (a *ancestry) expire(deadline time.Time) {
	for key, p := range a.parents {
		if !p.arrived.After(deadline) {
			delete(a.parents, key)
		}
	}
}

// skipUndrawn replaces the parent of each event with the closest one that is
// not known to be undrawn.
func (a *ancestry) skipUndrawn(events []event.CommunicationEvent) []event.CommunicationEvent {
	for i := range events {
		e := &events[i]
		for range maxUndrawnDepth {
			parent, ok := a.parents[spanKey{e.TraceID, e.ParentSpanID}]
			if !ok {
				break
			}
			e.ParentSpanID = parent.spanID
		}
	}
	return events
}
