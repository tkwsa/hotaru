package server

import (
	"context"
	"errors"

	"github.com/tkwsa/hotaru/apps/server/internal/websocket"
)

// ErrFellBehind means that a watcher took its messages too slowly.
var ErrFellBehind = errors.New("client fell behind")

// Watcher receives what a browser on /ws would, for hosts that hold the
// WebSocket themselves.
type Watcher struct {
	subscription *websocket.Subscription
	first        []byte
}

// Watch starts to collect messages. The caller must call Run.
func (s *Server) Watch() (*Watcher, error) {
	// Subscribe before taking the snapshot, so that no broadcast falls in between.
	subscription := s.hub.Subscribe()
	first, err := s.snapshot()
	if err != nil {
		subscription.Close()
		return nil, err
	}
	return &Watcher{subscription: subscription, first: first}, nil
}

// Run passes each message to send until ctx ends.
func (w *Watcher) Run(ctx context.Context, send func([]byte)) error {
	defer w.subscription.Close()
	send(w.first)
	for {
		select {
		case <-ctx.Done():
			return nil
		case <-w.subscription.Dropped():
			return ErrFellBehind
		case msg := <-w.subscription.Messages():
			send(msg)
		}
	}
}
