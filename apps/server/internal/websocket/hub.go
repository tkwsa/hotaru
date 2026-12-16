// Package websocket fans server messages out to browser connections.
package websocket

import "sync"

// DefaultBufferSize is how many messages a subscriber may fall behind before
// the hub drops it.
const DefaultBufferSize = 256

// Hub broadcasts encoded messages to every subscriber. Broadcast never
// blocks: a subscriber whose buffer is full is dropped, so one slow browser
// cannot stall the others or the event pipeline.
type Hub struct {
	mu          sync.Mutex
	subscribers map[*Subscription]struct{}
	bufferSize  int
}

// NewHub returns a Hub whose subscribers may fall bufferSize messages behind.
func NewHub(bufferSize int) *Hub {
	return &Hub{subscribers: map[*Subscription]struct{}{}, bufferSize: bufferSize}
}

// Subscription receives broadcast messages until it is closed or dropped.
type Subscription struct {
	hub      *Hub
	messages chan []byte
	dropped  chan struct{}
	once     sync.Once
}

// Messages delivers broadcast messages in order.
func (s *Subscription) Messages() <-chan []byte { return s.messages }

// Dropped is closed when the hub gives up on a subscriber that fell behind.
func (s *Subscription) Dropped() <-chan struct{} { return s.dropped }

func (s *Subscription) markDropped() { close(s.dropped) }

// Close unsubscribes. It is safe to call more than once and after a drop.
func (s *Subscription) Close() {
	s.hub.mu.Lock()
	defer s.hub.mu.Unlock()
	delete(s.hub.subscribers, s)
}

// Subscribe registers a new subscriber. Call Close when done.
func (h *Hub) Subscribe() *Subscription {
	s := &Subscription{
		hub:      h,
		messages: make(chan []byte, h.bufferSize),
		dropped:  make(chan struct{}),
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	h.subscribers[s] = struct{}{}
	return s
}

// Broadcast queues msg for every subscriber. msg must not be modified after
// the call because subscribers share it.
func (h *Hub) Broadcast(msg []byte) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for s := range h.subscribers {
		select {
		case s.messages <- msg:
		default:
			delete(h.subscribers, s)
			s.once.Do(s.markDropped)
		}
	}
}

func (h *Hub) len() int {
	h.mu.Lock()
	defer h.mu.Unlock()
	return len(h.subscribers)
}
