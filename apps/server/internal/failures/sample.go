package failures

import "hash/maphash"

// Limits on what is kept. They bound the memory and the work of a second.
const (
	maxFailures  = 50_000
	maxSucceeded = 100_000
)

// sample picks the traces to keep when there are too many calls: one in
// 2^level. A trace is kept or dropped as a whole, since a failure whose callee
// was dropped would look like the cause.
type sample struct {
	seed  maphash.Seed
	level int
}

func (s *sample) has(traceID string) bool {
	return maphash.String(s.seed, traceID)&(1<<s.level-1) == 0
}

func (s *sample) weight() int { return 1 << s.level }

// fit halves the sample until there is room. w.mu must be held.
func (w *Window) fit() {
	for len(w.failures) >= maxFailures || len(w.succeeded) >= maxSucceeded {
		w.sample.level++
		w.dropUnsampled()
	}
}

func (w *Window) dropUnsampled() {
	kept := w.failures[:0]
	for _, f := range w.failures {
		if w.sample.has(f.traceID) {
			f.weight = max(f.weight, w.sample.weight())
			kept = append(kept, f)
		}
	}
	clear(w.failures[len(kept):])
	w.failures = kept
	for key := range w.succeeded {
		if !w.sample.has(key.trace) {
			delete(w.succeeded, key)
		}
	}
}

// widen keeps more traces again once there is plenty of room. Those kept so far
// go on standing for as many as before. w.mu must be held.
func (w *Window) widen() {
	if w.sample.level > 0 && len(w.failures) < maxFailures/4 && len(w.succeeded) < maxSucceeded/4 {
		w.sample.level--
	}
}
