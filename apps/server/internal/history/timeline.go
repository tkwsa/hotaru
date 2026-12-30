package history

import (
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

const (
	// BucketCount is how many buckets a Timeline has.
	BucketCount = 120
	// minTimeline keeps the scale readable while the history is still short.
	minTimeline = time.Minute
	// settleTime is how long after a call starts its record can be missing:
	// SDKs export every 5 seconds by default, and a call whose other end
	// never reports is released 10 seconds after that.
	settleTime = 20 * time.Second
)

// Bucket counts the calls that started in one part of a Timeline.
type Bucket struct {
	Count  int `json:"count"`
	Errors int `json:"errors"`
}

// Timeline counts the recorded calls over the time the history covers, in
// buckets of equal length. Times are Unix milliseconds. Calls that started
// after SettledTo may still arrive.
type Timeline struct {
	From      int64 `json:"from"`
	To        int64 `json:"to"`
	SettledTo int64 `json:"settledTo"`
	// RecordedFrom is when the kept record starts: when the store was created
	// or, if Dropped, when the oldest call left arrived.
	RecordedFrom int64 `json:"recordedFrom"`
	// Dropped tells that older calls were replaced by newer ones.
	Dropped bool     `json:"dropped"`
	Buckets []Bucket `json:"buckets"`
}

// SettledTo returns the time, in Unix milliseconds, before which no more
// calls are expected at now.
func SettledTo(now time.Time) int64 { return now.Add(-settleTime).UnixMilli() }

// Timeline covers the time from when the oldest event arrived until now. A
// call that claims to have started outside it, such as one from a host whose
// clock is wrong, is left out rather than stretching the scale. A store that
// keeps nothing has no buckets.
func (s *Store) Timeline(now time.Time) Timeline {
	to := now.UnixMilli()
	from := to - minTimeline.Milliseconds()
	if s.capacity <= 0 {
		return Timeline{From: from, To: to, SettledTo: SettledTo(now), RecordedFrom: to, Buckets: []Bucket{}}
	}
	s.mu.RLock()
	defer s.mu.RUnlock()
	if len(s.entries) > 0 {
		from = min(from, s.entries[s.oldest].recordedAt)
	}
	buckets := make([]Bucket, BucketCount)
	for i := range s.entries {
		e := &s.entries[i].event
		if e.StartedAt < from || e.StartedAt >= to {
			continue
		}
		b := &buckets[(e.StartedAt-from)*BucketCount/(to-from)]
		b.Count++
		if e.Status == event.StatusError {
			b.Errors++
		}
	}
	recordedFrom := s.createdAt.UnixMilli()
	if s.dropped {
		recordedFrom = s.entries[s.oldest].recordedAt
	}
	return Timeline{
		From: from, To: to, SettledTo: SettledTo(now),
		RecordedFrom: recordedFrom, Dropped: s.dropped, Buckets: buckets,
	}
}
