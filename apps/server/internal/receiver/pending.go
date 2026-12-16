package receiver

import (
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

type spanKey struct {
	traceID string
	spanID  string
}

type pendingSpan struct {
	span    Span
	arrived time.Time
}

// Expire drops spans that have waited longer than the pair timeout at now,
// and returns events for the dropped caller spans that name their callee.
func (a *Assembler) Expire(now time.Time) []event.CommunicationEvent {
	a.mu.Lock()
	defer a.mu.Unlock()

	deadline := now.Add(-a.pairTimeout)
	var events []event.CommunicationEvent
	for key, p := range a.callers {
		if p.arrived.After(deadline) {
			continue
		}
		delete(a.callers, key)
		if e, ok := peerEvent(p.span); ok {
			events = append(events, e)
		}
	}
	for key, p := range a.callees {
		if !p.arrived.After(deadline) {
			delete(a.callees, key)
		}
	}
	return events
}

// Pending returns the number of unpaired spans.
func (a *Assembler) Pending() int {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.pending()
}

// TakeOverflow returns the number of spans dropped because too many were
// pending, and resets it.
func (a *Assembler) TakeOverflow() int {
	a.mu.Lock()
	defer a.mu.Unlock()
	n := a.overflow
	a.overflow = 0
	return n
}

func (a *Assembler) pending() int { return len(a.callers) + len(a.callees) }
