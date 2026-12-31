package receiver

import (
	"testing"
	"time"
)

func TestLimiter(t *testing.T) {
	l := newLimiter(10, 3)
	start := time.Date(2026, 12, 15, 9, 0, 0, 0, time.UTC)

	allowed := 0
	for range 5 {
		if l.allow(start) {
			allowed++
		}
	}
	if allowed != 3 {
		t.Errorf("a burst allowed %d events, want the burst size 3", allowed)
	}

	// 10 events a second refill one token every 100ms.
	if !l.allow(start.Add(100 * time.Millisecond)) {
		t.Error("no event allowed after a token refilled")
	}
	if l.allow(start.Add(100 * time.Millisecond)) {
		t.Error("more events allowed than tokens refilled")
	}

	// A long pause refills only up to the burst size.
	allowed = 0
	for range 5 {
		if l.allow(start.Add(time.Hour)) {
			allowed++
		}
	}
	if allowed != 3 {
		t.Errorf("after a pause %d events allowed, want the burst size 3", allowed)
	}
}

// Requests that arrive together each keep the time they were decoded at, so
// their events ask in no order.
func TestLimiterRefillsOnceForTimesOutOfOrder(t *testing.T) {
	l := newLimiter(500, 128)
	early := time.Unix(100, 0)
	late := early.Add(10 * time.Millisecond)
	allowed := 0
	for range 1000 {
		for _, now := range []time.Time{early, late} {
			if l.allow(now) {
				allowed++
			}
		}
	}
	// The burst, and 10 ms of refill.
	if allowed > 128+5 {
		t.Errorf("allowed %d events in 10 ms, want at most 133", allowed)
	}
}
