package history

import (
	"slices"
	"strconv"
	"sync"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func add(s *Store, traceID string, ids ...string) {
	for _, id := range ids {
		s.Add(event.CommunicationEvent{ID: id, TraceID: traceID}, time.Now())
	}
}

func idsOf(events []event.CommunicationEvent) []string {
	var ids []string
	for _, e := range events {
		ids = append(ids, e.ID)
	}
	return ids
}

func TestTraceReturnsOnlyItsEvents(t *testing.T) {
	s := NewStore(10)
	add(s, "a", "1")
	add(s, "b", "2")
	add(s, "a", "3")
	if got, want := idsOf(s.Trace("a")), []string{"1", "3"}; !slices.Equal(got, want) {
		t.Errorf("Trace(a) = %v, want %v", got, want)
	}
	if got := s.Trace("c"); len(got) != 0 {
		t.Errorf("Trace(c) = %v, want none", got)
	}
}

func TestFullStoreDropsTheOldest(t *testing.T) {
	s := NewStore(3)
	add(s, "a", "1", "2", "3", "4", "5", "6", "7")
	if got, want := idsOf(s.Trace("a")), []string{"5", "6", "7"}; !slices.Equal(got, want) {
		t.Errorf("Trace(a) = %v, want %v", got, want)
	}
}

func TestZeroCapacityKeepsNothing(t *testing.T) {
	s := NewStore(0)
	add(s, "a", "1")
	if got := s.Trace("a"); len(got) != 0 {
		t.Errorf("Trace(a) = %v, want none", got)
	}
}

func TestConcurrentUse(t *testing.T) {
	s := NewStore(50)
	var wg sync.WaitGroup
	for range 4 {
		wg.Go(func() {
			for i := range 100 {
				add(s, "a", strconv.Itoa(i))
				s.Trace("a")
			}
		})
	}
	wg.Wait()
	if got := len(s.Trace("a")); got != 50 {
		t.Errorf("kept %d events, want 50", got)
	}
}
