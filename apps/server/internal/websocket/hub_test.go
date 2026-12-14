package websocket

import (
	"testing"
)

func receive(t *testing.T, s *Subscription) string {
	t.Helper()
	select {
	case msg := <-s.Messages():
		return string(msg)
	default:
		t.Fatal("no message queued")
		return ""
	}
}

func TestBroadcastReachesEverySubscriber(t *testing.T) {
	hub := NewHub(4)
	a := hub.Subscribe()
	b := hub.Subscribe()

	hub.Broadcast([]byte("one"))
	hub.Broadcast([]byte("two"))

	for _, s := range []*Subscription{a, b} {
		if got := receive(t, s); got != "one" {
			t.Errorf("first message = %q, want one", got)
		}
		if got := receive(t, s); got != "two" {
			t.Errorf("second message = %q, want two", got)
		}
	}
}

func TestSlowSubscriberIsDroppedWithoutBlockingOthers(t *testing.T) {
	hub := NewHub(1)
	slow := hub.Subscribe()
	fast := hub.Subscribe()

	hub.Broadcast([]byte("one"))
	receive(t, fast)
	hub.Broadcast([]byte("two")) // slow still holds "one"

	select {
	case <-slow.Dropped():
	default:
		t.Fatal("slow subscriber was not dropped")
	}
	if got := receive(t, fast); got != "two" {
		t.Errorf("fast subscriber got %q, want two", got)
	}
	if hub.len() != 1 {
		t.Errorf("len() = %d, want 1", hub.len())
	}
}

func TestCloseUnsubscribes(t *testing.T) {
	hub := NewHub(1)
	s := hub.Subscribe()
	s.Close()
	s.Close()

	hub.Broadcast([]byte("one"))
	if hub.len() != 0 {
		t.Errorf("len() = %d, want 0", hub.len())
	}
	select {
	case <-s.Messages():
		t.Error("closed subscription received a message")
	default:
	}
}
