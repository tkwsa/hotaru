package receiver

import (
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func TestReceiverRecordsEventsOverTheRateLimit(t *testing.T) {
	var recorded, published int
	r := New(Options{
		Record:  func(event.CommunicationEvent) error { recorded++; return nil },
		Publish: func(event.CommunicationEvent) error { published++; return nil },
	})
	now := time.Now()
	for range DefaultEventBurst + 10 {
		r.send(event.CommunicationEvent{}, now)
	}
	if recorded != DefaultEventBurst+10 || published != DefaultEventBurst {
		t.Errorf("recorded %d and published %d, want %d and %d",
			recorded, published, DefaultEventBurst+10, DefaultEventBurst)
	}
}
