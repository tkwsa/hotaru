// Package history keeps the latest communication events in memory, so that a
// browser can look up what happened before it connected.
package history

import (
	"sync"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// DefaultCapacity is how many events a server keeps unless told otherwise.
const DefaultCapacity = 100_000

// Store is a ring buffer of events: once full, each new event replaces the
// oldest. It is safe for concurrent use.
type Store struct {
	capacity int

	mu     sync.RWMutex
	events []event.CommunicationEvent
	// oldest is the index of the oldest event once the store is full.
	oldest int
}

// NewStore returns a Store that keeps the latest capacity events. It keeps
// none if capacity is 0 or less.
func NewStore(capacity int) *Store {
	return &Store{capacity: capacity}
}

// Add records e.
func (s *Store) Add(e event.CommunicationEvent) {
	if s.capacity <= 0 {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.events) < s.capacity {
		s.events = append(s.events, e)
		return
	}
	s.events[s.oldest] = e
	s.oldest = (s.oldest + 1) % s.capacity
}

// Trace returns the recorded events of a trace in the order they were added.
// It scans the whole store: lookups are rare, and an index would cost memory
// and work on every event.
func (s *Store) Trace(traceID string) []event.CommunicationEvent {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var found []event.CommunicationEvent
	for _, part := range [][]event.CommunicationEvent{s.events[s.oldest:], s.events[:s.oldest]} {
		for i := range part {
			if part[i].TraceID == traceID {
				found = append(found, part[i])
			}
		}
	}
	return found
}
