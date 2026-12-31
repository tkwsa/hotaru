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
	// settled is the level at which every trace is whole. It is above level just
	// after the sample widened: the first calls of the traces it took in may
	// have been dropped.
	settled int
	// widenedAt is the second level was last lowered.
	widenedAt int64
	// thinnedAt is the last second in which the counts stood for more than was kept.
	thinnedAt int64
}

func (s *sample) has(traceID string) bool { return s.hasAt(s.level, traceID) }

func (s *sample) hasAt(level int, traceID string) bool {
	return maphash.String(s.seed, traceID)&(1<<level-1) == 0
}

func (s *sample) weight() int { return 1 << s.settled }

// weightOf returns how many failures one of the trace stands for. It is 0 if the
// trace may not be whole: its failures only tell what led to later ones.
func (s *sample) weightOf(traceID string) int {
	if !s.hasAt(s.settled, traceID) {
		return 0
	}
	return s.weight()
}

// advance notes that it is now second. The traces taken in are seen as whole
// once settle has passed since the sample widened. A caller that fails even
// later than that after its callee can still look like the cause.
func (s *sample) advance(second, settle int64) {
	if second > s.widenedAt+settle {
		s.settled = s.level
	}
	if s.settled > 0 {
		s.thinnedAt = max(s.thinnedAt, second)
	}
}

// fit halves the sample until there is room. w.mu must be held.
func (w *Window) fit() {
	for len(w.failures) >= maxFailures || len(w.succeeded) >= maxSucceeded {
		w.sample.level++
		w.sample.settled = max(w.sample.settled, w.sample.level)
		w.dropUnsampled()
	}
}

func (w *Window) dropUnsampled() {
	kept := w.failures[:0]
	for _, f := range w.failures {
		if w.sample.has(f.traceID) {
			if f.weight > 0 {
				f.weight = max(f.weight, w.sample.weight())
			}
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

// widen keeps more traces again once there is plenty of room, one level at a
// time. Those kept so far go on standing for as many as before. w.mu must be held.
func (w *Window) widen(second int64) {
	s := &w.sample
	if s.level > 0 && s.settled == s.level && len(w.failures) < maxFailures/4 && len(w.succeeded) < maxSucceeded/4 {
		s.level--
		s.widenedAt = second
		s.thinnedAt = second + w.settle
	}
}
