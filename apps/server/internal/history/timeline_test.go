package history

import (
	"slices"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

var start = time.UnixMilli(1_765_713_600_000)

func addAt(s *Store, id string, at time.Time, status event.Status) {
	s.Add(event.CommunicationEvent{ID: id, StartedAt: at.UnixMilli(), Status: status}, at)
}

func TestTimelineCountsCallsAndErrors(t *testing.T) {
	s := NewStore(10)
	now := start.Add(2 * time.Minute) // each bucket is a second
	addAt(s, "1", start, event.StatusOK)
	addAt(s, "2", start.Add(500*time.Millisecond), event.StatusError)
	addAt(s, "3", now.Add(-time.Millisecond), event.StatusOK)
	// Clocks that are far off must not stretch the scale.
	s.Add(event.CommunicationEvent{ID: "4", StartedAt: 0}, start.Add(time.Second))
	s.Add(event.CommunicationEvent{ID: "5", StartedAt: now.Add(time.Hour).UnixMilli()}, start.Add(time.Second))

	got := s.Timeline(now)
	if got.From != start.UnixMilli() || got.To != now.UnixMilli() || len(got.Buckets) != BucketCount {
		t.Fatalf("Timeline() = %d..%d with %d buckets", got.From, got.To, len(got.Buckets))
	}
	want := make([]Bucket, BucketCount)
	want[0] = Bucket{Count: 2, Errors: 1}
	want[BucketCount-1] = Bucket{Count: 1}
	if !slices.Equal(got.Buckets, want) {
		t.Errorf("buckets = %v, want %v", got.Buckets, want)
	}
}

func TestTimelineStartsAtTheOldestKeptEvent(t *testing.T) {
	s := NewStore(2)
	for i := range 4 {
		addAt(s, "x", start.Add(time.Duration(i)*time.Hour), event.StatusOK)
	}
	got, want := s.Timeline(start.Add(4*time.Hour)), start.Add(2*time.Hour).UnixMilli()
	if got.From != want || got.RecordedFrom != want || !got.Dropped {
		t.Errorf("from %d, recorded from %d, dropped %t, want %d for both and dropped", got.From, got.RecordedFrom, got.Dropped, want)
	}
	last := start.Add(3 * time.Hour).UnixMilli()
	if want := (Usage{Count: 2, Capacity: 2, DroppedCount: 2, LastRecordedAt: last}); got.Usage != want {
		t.Errorf("usage = %+v, want %+v", got.Usage, want)
	}
}

func TestTimelineTellsHowFullTheStoreIs(t *testing.T) {
	s := NewStore(3)
	for i := range 5 {
		if i > 0 {
			addAt(s, "x", start.Add(time.Duration(i)*time.Second), event.StatusOK)
		}
		want := Usage{Count: min(i, 3), Capacity: 3, DroppedCount: int64(max(0, i-3))}
		if i > 0 {
			want.LastRecordedAt = start.Add(time.Duration(i) * time.Second).UnixMilli()
		}
		if got := s.Timeline(start.Add(time.Minute)).Usage; got != want {
			t.Errorf("after %d calls: usage = %+v, want %+v", i, got, want)
		}
	}
}

func TestTimelineTellsThatNothingWasDropped(t *testing.T) {
	s := NewStore(2)
	s.createdAt = start
	addAt(s, "1", start.Add(time.Hour), event.StatusOK)
	addAt(s, "2", start.Add(2*time.Hour), event.StatusOK)
	if got := s.Timeline(start.Add(3 * time.Hour)); got.Dropped || got.RecordedFrom != start.UnixMilli() {
		t.Errorf("dropped %t, recorded from %d, want everything since %d", got.Dropped, got.RecordedFrom, start.UnixMilli())
	}
}

func TestTimelineOfAnEmptyStore(t *testing.T) {
	got := NewStore(5).Timeline(start)
	if got.To-got.From != minTimeline.Milliseconds() || len(got.Buckets) != BucketCount {
		t.Errorf("empty store: %d ms in %d buckets", got.To-got.From, len(got.Buckets))
	}
	if disabled := NewStore(0).Timeline(start); len(disabled.Buckets) != 0 {
		t.Errorf("a store that keeps nothing has %d buckets, want 0", len(disabled.Buckets))
	}
}

func eventsAt(times ...int64) []event.CommunicationEvent {
	events := []event.CommunicationEvent{}
	for _, at := range times {
		events = append(events, event.CommunicationEvent{StartedAt: at})
	}
	return events
}

func TestWindowIsHalfOpenAndSorted(t *testing.T) {
	s := NewStore(10)
	for _, e := range eventsAt(30, 10, 20, 40, 5) {
		s.Add(e, start)
	}
	got := s.Window(10, 40)
	if !slices.Equal(got.Events, eventsAt(10, 20, 30)) || got.To != 40 {
		t.Errorf("Window(10, 40) = %+v", got)
	}
}

func TestLimitedWindowsNeitherSkipNorRepeat(t *testing.T) {
	for name, tc := range map[string]struct {
		times []int64
		count int
		to    int64
	}{
		"fits":                       {[]int64{1, 2}, 2, 100},
		"cut between times":          {[]int64{1, 2, 3}, 2, 3},
		"cut inside a millisecond":   {[]int64{1, 2, 2, 2}, 1, 2},
		"one millisecond over limit": {[]int64{1, 1, 1, 2}, 3, 2},
	} {
		t.Run(name, func(t *testing.T) {
			got := limitWindow(eventsAt(tc.times...), 100, 2)
			if len(got.Events) != tc.count || got.To != tc.to {
				t.Errorf("got %d events to %d, want %d to %d", len(got.Events), got.To, tc.count, tc.to)
			}
		})
	}
}
