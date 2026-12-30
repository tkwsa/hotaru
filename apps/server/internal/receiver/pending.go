package receiver

import (
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// Defaults for an Assembler. The OpenTelemetry SDKs export spans every 5
// seconds by default, so the two ends of a call can arrive that far apart.
const (
	DefaultPairTimeout = 10 * time.Second
	DefaultMaxPending  = 100_000
)

// How long a service that sent a span counts as one that reports. The window
// is as long as the topology keeps a service without calls.
const (
	reporterWindow   = 24 * time.Hour
	reporterCapacity = 10_000
)

type spanKey struct {
	traceID string
	spanID  string
}

// Expire drops spans that have waited longer than the pair timeout at now,
// and returns events for the dropped caller spans that found no callee but
// name it.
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
		if !p.paired {
			events = append(events, a.drawPeer(p.span, now)...)
		}
	}
	for key, waiting := range a.callees {
		// Spans wait roughly in arrival order. One that is out of order
		// expires on a later call.
		expired := 0
		for expired < len(waiting) && !waiting[expired].arrived.After(deadline) {
			expired++
		}
		a.calleeCount -= expired
		if expired == len(waiting) {
			delete(a.callees, key)
		} else {
			a.callees[key] = waiting[expired:]
		}
	}
	events = a.undrawn.skipUndrawn(events)
	a.undrawn.expire(deadline)
	return events
}

// Pending returns the number of spans waiting for the other end of their call.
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

// TakeUnlinked returns the number of undrawn spans that were not remembered
// because there were too many, and resets it.
func (a *Assembler) TakeUnlinked() int {
	a.mu.Lock()
	defer a.mu.Unlock()
	n := a.undrawn.dropped
	a.undrawn.dropped = 0
	return n
}

func (a *Assembler) pending() int { return len(a.callers) + a.calleeCount }
