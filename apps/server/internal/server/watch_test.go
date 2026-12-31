package server

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func watchedEvent() event.CommunicationEvent {
	return event.CommunicationEvent{
		ID: "1", TraceID: "t", Source: "web", Target: "api", Protocol: "http",
		StartedAt: time.Now().UnixMilli(), Status: event.StatusOK,
	}
}

func TestWatcherGetsTheSnapshotThenEvents(t *testing.T) {
	srv := New(Options{})
	watcher, err := srv.Watch()
	if err != nil {
		t.Fatal(err)
	}
	if err := srv.Publish(watchedEvent()); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	var got []string
	err = watcher.Run(ctx, func(msg []byte) {
		got = append(got, string(msg))
		if len(got) == 2 {
			cancel()
		}
	})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(got[0], `"snapshot"`) || !strings.Contains(got[1], `"event"`) {
		t.Errorf("messages = %q", got)
	}
}

func TestWatcherEndsWhenItFallsBehind(t *testing.T) {
	srv := New(Options{})
	watcher, err := srv.Watch()
	if err != nil {
		t.Fatal(err)
	}
	for range 1000 {
		if err := srv.Publish(watchedEvent()); err != nil {
			t.Fatal(err)
		}
	}
	if err := watcher.Run(t.Context(), func([]byte) {}); !errors.Is(err, ErrFellBehind) {
		t.Errorf("err = %v, want ErrFellBehind", err)
	}
}
