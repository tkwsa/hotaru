// Package demo produces fake communication events so the whole pipeline can
// run before real telemetry is wired in.
package demo

import (
	"context"
	"fmt"
	"math/rand/v2"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// Route is a call path between two services.
type Route struct {
	Source     string   `json:"source"`
	Target     string   `json:"target"`
	Protocol   string   `json:"protocol"`
	Operations []string `json:"operations"`
}

// Routes are the initial routes followed by the discovered ones in
// schemas/demo-routes.json, which the browser-only demo in apps/web also
// reads. A test keeps the two in agreement.
var Routes = []Route{
	{"web", "api-gateway", "http", []string{"GET /api/users", "POST /api/orders"}},
	{"api-gateway", "user-service", "http", []string{"GET /users", "GET /users/:id"}},
	{"api-gateway", "order-service", "http", []string{"POST /orders", "GET /orders/:id"}},
	{"order-service", "payment-service", "grpc", []string{"payment.v1.Charge"}},
	{"order-service", "inventory-service", "grpc", []string{"inventory.v1.Reserve"}},
	{"user-service", "postgres", "postgresql", []string{"SELECT users"}},
	{"order-service", "postgres", "postgresql", []string{"INSERT orders"}},
	{"user-service", "redis", "redis", []string{"GET session"}},
	{"inventory-service", "redis", "redis", []string{"DECR stock"}},
	{"order-service", "notification-service", "kafka", []string{"publish order.created"}},
	{"notification-service", "mail-provider", "http", []string{"POST /v1/messages"}},
}

// Defaults for the -demo mode, matching the browser-only demo.
const (
	DefaultInterval  = 200 * time.Millisecond
	DefaultErrorRate = 0.05
	maxBurst         = 3

	minCommunicationMs = 2
	maxCommunicationMs = 400
)

// GeneratorOptions configures a Generator.
type GeneratorOptions struct {
	ErrorRate float64
	// Rand and Now are replaceable for tests.
	Rand *rand.Rand
	Now  func() time.Time
}

// Generator makes one fake event at a time.
type Generator struct {
	rand      *rand.Rand
	now       func() time.Time
	errorRate float64
	sequence  int
}

// NewGenerator returns a Generator configured by opts.
func NewGenerator(opts GeneratorOptions) *Generator {
	g := &Generator{rand: opts.Rand, now: opts.Now, errorRate: opts.ErrorRate}
	if g.rand == nil {
		g.rand = rand.New(rand.NewPCG(rand.Uint64(), rand.Uint64())) //nolint:gosec // demo data, not security sensitive
	}
	if g.now == nil {
		g.now = time.Now
	}
	return g
}

// Next returns a fake event on a random route.
func (g *Generator) Next() event.CommunicationEvent {
	g.sequence++
	route := Routes[g.rand.IntN(len(Routes))]
	status := event.StatusOK
	if g.rand.Float64() < g.errorRate {
		status = event.StatusError
	}
	return event.CommunicationEvent{
		ID:         fmt.Sprintf("demo-%d", g.sequence),
		TraceID:    fmt.Sprintf("%032x", g.rand.Uint64()),
		SpanID:     fmt.Sprintf("%016x", g.rand.Uint64()),
		Source:     route.Source,
		Target:     route.Target,
		Protocol:   route.Protocol,
		Operation:  route.Operations[g.rand.IntN(len(route.Operations))],
		StartedAt:  g.now().UnixMilli(),
		DurationMs: float64(minCommunicationMs + g.rand.IntN(maxCommunicationMs-minCommunicationMs+1)),
		Status:     status,
	}
}

// Run publishes bursts of 1 to 3 events from g every interval until ctx ends.
func Run(ctx context.Context, g *Generator, interval time.Duration, publish func(event.CommunicationEvent) error) error {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
			for range 1 + g.rand.IntN(maxBurst) {
				if err := publish(g.Next()); err != nil {
					return fmt.Errorf("publish demo event: %w", err)
				}
			}
		}
	}
}
