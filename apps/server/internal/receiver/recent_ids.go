package receiver

import "time"

// recentIDs remembers strings for a while, in bounded memory.
//
// It forgets in two generations rather than one by one: an ID is remembered
// for at least window, and for less than twice as long, or until capacity
// newer ones have been added.
type recentIDs struct {
	window   time.Duration
	capacity int

	current   map[string]struct{}
	previous  map[string]struct{}
	startedAt time.Time
}

func newRecentIDs(window time.Duration, capacity int) recentIDs {
	return recentIDs{window: window, capacity: capacity, current: map[string]struct{}{}}
}

func (r *recentIDs) has(id string) bool {
	if _, ok := r.current[id]; ok {
		return true
	}
	_, ok := r.previous[id]
	return ok
}

func (r *recentIDs) add(id string, now time.Time) {
	if len(r.current) >= r.capacity || now.Sub(r.startedAt) >= r.window {
		r.previous, r.current = r.current, map[string]struct{}{}
		if now.Sub(r.startedAt) >= 2*r.window {
			// Nothing was added for a whole window.
			r.previous = nil
		}
		r.startedAt = now
	}
	r.current[id] = struct{}{}
}
