package history

import (
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// Usage tells how much of the store is in use.
type Usage struct {
	Count int `json:"count"`
	// Capacity is 0 if the store keeps nothing.
	Capacity int `json:"capacity"`
	// DroppedCount is how many calls were replaced by newer ones.
	DroppedCount int64 `json:"droppedCount"`
	// LastRecordedAt is when the latest call arrived, in Unix milliseconds. 0
	// if there is none.
	LastRecordedAt int64 `json:"lastRecordedAt"`
}

// Start returns when the oldest recorded event arrived, or now if there is
// none, in Unix milliseconds. Earlier events are not known.
func (s *Store) Start(now time.Time) int64 {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if len(s.entries) == 0 {
		return now.UnixMilli()
	}
	return s.entries[s.oldest].recordedAt
}

// Each calls visit with every recorded event that started at from or later, in
// Unix milliseconds, in the order they were added. visit must not keep the
// pointer or call the store.
func (s *Store) Each(from int64, visit func(*event.CommunicationEvent)) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, part := range s.parts() {
		for i := range part {
			if part[i].event.StartedAt >= from {
				visit(&part[i].event)
			}
		}
	}
}

// Coverage returns when the kept record starts, in Unix milliseconds, and
// whether older calls were replaced by newer ones.
func (s *Store) Coverage() (recordedFrom int64, dropped bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.recordedFrom(), s.dropped > 0
}

// usage tells how full the store is. s.mu must be held.
func (s *Store) usage() Usage {
	u := Usage{Count: len(s.entries), Capacity: max(0, s.capacity), DroppedCount: s.dropped}
	if u.Count > 0 {
		newest := (s.oldest + u.Count - 1) % u.Count
		u.LastRecordedAt = s.entries[newest].recordedAt
	}
	return u
}

// recordedFrom is when the store was created or, if calls were dropped, when
// the oldest one left arrived. s.mu must be held.
func (s *Store) recordedFrom() int64 {
	if s.dropped > 0 {
		return s.entries[s.oldest].recordedAt
	}
	return s.createdAt.UnixMilli()
}
