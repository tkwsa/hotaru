// Package history keeps the latest communication events in memory, so that a
// browser can look up what happened before it connected.
package history

import (
	"sync"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// DefaultCapacity is how many events a server keeps unless told otherwise.
const DefaultCapacity = 100_000

// Store is a ring buffer of events: once full, each new event replaces the
// oldest. It is safe for concurrent use.
type Store struct {
	capacity  int
	createdAt time.Time

	// listing is held during Traces. It is taken before mu.
	listing sync.Mutex

	mu      sync.RWMutex
	entries []entry
	// oldest is the index of the oldest event once the store is full.
	oldest int
	// dropped is true once an event was replaced.
	dropped bool
}

type entry struct {
	event event.CommunicationEvent
	// recordedAt is Unix time in milliseconds by the server's clock, unlike
	// the event's StartedAt, which comes from the caller's.
	recordedAt int64
}

// NewStore returns a Store that keeps the latest capacity events. It keeps
// none if capacity is 0 or less.
func NewStore(capacity int) *Store {
	return &Store{capacity: capacity, createdAt: time.Now()}
}

// Enabled reports whether the store keeps anything.
func (s *Store) Enabled() bool { return s.capacity > 0 }

// Add records e, which arrived at now.
func (s *Store) Add(e event.CommunicationEvent, now time.Time) {
	if s.capacity <= 0 {
		return
	}
	added := entry{event: e, recordedAt: now.UnixMilli()}
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.entries) < s.capacity {
		s.entries = append(s.entries, added)
		return
	}
	s.dropped = true
	s.entries[s.oldest] = added
	s.oldest = (s.oldest + 1) % s.capacity
}

// Trace returns the recorded events of a trace in the order they were added.
// It scans the whole store: lookups are rare, and an index would cost memory
// and work on every event.
func (s *Store) Trace(traceID string) []event.CommunicationEvent {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var found []event.CommunicationEvent
	for _, part := range s.parts() {
		for i := range part {
			if part[i].event.TraceID == traceID {
				found = append(found, part[i].event)
			}
		}
	}
	return found
}

// parts returns the entries in the order they were added, in the two runs
// they form in the ring. The caller must hold mu.
func (s *Store) parts() [2][]entry {
	return [2][]entry{s.entries[s.oldest:], s.entries[:s.oldest]}
}
