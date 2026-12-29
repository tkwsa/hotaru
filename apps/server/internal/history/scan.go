package history

import (
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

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
