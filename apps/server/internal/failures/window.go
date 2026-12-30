// Package failures finds the services where the recent failures began. The
// browser-only demo does the same in apps/web/src/model/failure-window.ts; both
// are tested with schemas/fixtures/failure-cases.json.
package failures

import (
	"sync"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

const (
	windowSeconds = 30
	// DefaultSettle is how long a failure waits before it is counted. A call
	// whose callee never reports arrives 10 seconds late
	// (receiver.DefaultPairTimeout), and without it its caller would be blamed.
	DefaultSettle = 15 * time.Second

	// Beyond these, failures are not counted, and callers that succeeded are
	// taken for affected. They bound the memory and the work of a second.
	maxFailures  = 100_000
	maxSucceeded = 200_000
)

// Window keeps the calls that arrived lately. It is safe for concurrent use.
type Window struct {
	settle int64

	mu       sync.Mutex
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
	switch {
	case e.Status == event.StatusError:
		if len(w.failures) < maxFailures {
			w.failures = append(w.failures, newFailure(e, second))
		}
	case len(w.succeeded) < maxSucceeded:
		handled := e.CalleeSpanID
		if handled == "" {
			handled = e.SpanID
		}
		w.succeeded[spanKey{e.TraceID, handled}] = second
	}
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
