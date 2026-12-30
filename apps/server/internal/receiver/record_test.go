package receiver

import (
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func TestReceiverRecordsEventsOverTheRateLimit(t *testing.T) {
	const sent = 500
	var recorded, published, heldBack int
	r := New(Options{
		Record:   func(event.CommunicationEvent) error { recorded++; return nil },
		Publish:  func(event.CommunicationEvent) error { published++; return nil },
		HoldBack: func(event.CommunicationEvent) { heldBack++ },
	})
	now := time.Now()
	for range sent {
		r.send(event.CommunicationEvent{}, now)
	}
	if recorded != sent || published != DefaultEventBurst || heldBack != sent-DefaultEventBurst {
		t.Errorf("recorded %d, published %d and held back %d, want %d, %d and %d",
			recorded, published, heldBack, sent, DefaultEventBurst, sent-DefaultEventBurst)
	}
}
