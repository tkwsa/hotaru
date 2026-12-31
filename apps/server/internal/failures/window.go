// Package failures finds the services where the recent failures began. The
// browser-only demo does the same in apps/web/src/model/failure-window.ts; both
// are tested with schemas/fixtures/failure-cases.json.
package failures

import (
	"cmp"
	"hash/maphash"
	"sync"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

const (
	windowSeconds = 30
	// DefaultSettle is how long a failure waits before it is counted. A call
	// whose callee never reports arrives 10 seconds late
	// (receiver.DefaultPairTimeout), and without it its caller would be blamed.
	// SETTLE_SECONDS in apps/web/src/stores/incidents.ts must have the same value.
	DefaultSettle = 15 * time.Second
)

// Window keeps the calls that arrived lately. It is safe for concurrent use.
type Window struct {
	settle int64

	mu       sync.Mutex
	sample   sample
	failures []*failure
	// succeeded has the second each successful span arrived in.
	succeeded map[spanKey]int64
	// calls counts the calls each service took in each second.
	calls map[int64]map[string]int
}

// NewWindow returns an empty Window. settle is how late the failure of a callee
// may arrive after that of its caller.
func NewWindow(settle time.Duration) *Window {
	return &Window{
		settle:    int64(settle / time.Second),
		sample:    sample{seed: maphash.MakeSeed()},
		succeeded: map[spanKey]int64{},
		calls:     map[int64]map[string]int{},
	}
}

// Add records e, which arrived at now. The clocks of the callers may be off, so
// its StartedAt does not matter.
func (w *Window) Add(e event.CommunicationEvent, now time.Time) {
	second := now.Unix()
	w.mu.Lock()
	defer w.mu.Unlock()
	counts, ok := w.calls[second]
	if !ok {
		counts = map[string]int{}
		w.calls[second] = counts
	}
	counts[e.Target]++
	w.sample.advance(second, w.settle)
	if !w.sample.has(e.TraceID) {
		return
	}
	if e.Status == event.StatusError {
		w.failures = append(w.failures, newFailure(e, second, w.sample.weightOf(e.TraceID)))
	} else {
		w.succeeded[spanKey{e.TraceID, cmp.Or(e.CalleeSpanID, e.SpanID)}] = second
	}
	w.fit()
	w.sample.advance(second, w.settle)
}

// expire forgets what arrived before oldest. w.mu must be held.
func (w *Window) expire(oldest int64) {
	kept := make([]*failure, 0, len(w.failures))
	for _, f := range w.failures {
		if f.second >= oldest {
			kept = append(kept, f)
		}
	}
	w.failures = kept
	for key, second := range w.succeeded {
		if second < oldest {
			delete(w.succeeded, key)
		}
	}
	for second := range w.calls {
		if second < oldest {
			delete(w.calls, second)
		}
	}
}
