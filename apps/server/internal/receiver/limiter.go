package receiver

import (
	"sync"
	"time"
)

// Defaults for the rate at which the receiver hands events to browsers.
// Each browser connection buffers 256 messages and is dropped when the
// buffer fills, so a burst stays well under that; and a few hundred
// particles a second is already more than the eye can follow.
const (
	DefaultEventsPerSecond = 500
	DefaultEventBurst      = 128
)

// limiter is a token bucket: it allows up to burst events at once and
// refills at rate events per second. It is safe for concurrent use.
type limiter struct {
	rate  float64
	burst float64

	mu     sync.Mutex
	tokens float64
	last   time.Time
}

func newLimiter(rate, burst int) *limiter {
	return &limiter{rate: float64(rate), burst: float64(burst), tokens: float64(burst)}
}

func (l *limiter) allow(now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	// Concurrent requests bring times out of order. Going back to an earlier
	// one would refill the same period again.
	if now.After(l.last) {
		l.tokens = min(l.burst, l.tokens+now.Sub(l.last).Seconds()*l.rate)
		l.last = now
	}
	if l.tokens < 1 {
		return false
	}
	l.tokens--
	return true
}
