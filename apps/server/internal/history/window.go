package history

import (
	"cmp"
	"slices"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// MaxWindowEvents bounds the events one Window returns.
const MaxWindowEvents = 5000

// Window holds the calls that started from the requested time until To,
// ordered by start.
type Window struct {
	Events []event.CommunicationEvent `json:"events"`
	// To is where the next window starts, in Unix milliseconds. It is
	// earlier than requested if there were too many events.
	To int64 `json:"to"`
}

// Window returns the calls that started in [from, to), in Unix milliseconds.
func (s *Store) Window(from, to int64) Window {
	return limitWindow(s.startedIn(from, to), to, MaxWindowEvents)
}

func (s *Store) startedIn(from, to int64) []event.CommunicationEvent {
	s.mu.RLock()
	defer s.mu.RUnlock()
	found := []event.CommunicationEvent{}
	for _, part := range s.parts() {
		for i := range part {
			if at := part[i].event.StartedAt; at >= from && at < to {
				found = append(found, part[i].event)
			}
		}
	}
	return found
}

// limitWindow sorts events and cuts them near limit. It never splits calls
// that started in the same millisecond, since the next window could not tell
// which of them were already returned.
func limitWindow(events []event.CommunicationEvent, to int64, limit int) Window {
	slices.SortStableFunc(events, compareStart)
	if len(events) <= limit {
		return Window{Events: events, To: to}
	}
	next := events[limit].StartedAt
	if next == events[0].StartedAt {
		next++
	}
	end, _ := slices.BinarySearchFunc(events, next, compareStartTo)
	return Window{Events: events[:end], To: next}
}

func compareStart(a, b event.CommunicationEvent) int { return cmp.Compare(a.StartedAt, b.StartedAt) }

func compareStartTo(e event.CommunicationEvent, at int64) int { return cmp.Compare(e.StartedAt, at) }
