package main

import (
	"context"
	"fmt"
	"io"
	"math/rand/v2"
	"net/http"
	"time"

	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/trace"
)

const (
	frontend  = "frontend"
	orders    = "orders"
	inventory = "inventory"
	payments  = "payments"
	loadgen   = "loadgen"
)

var (
	// httpServices listen for requests, on ports 9001 onwards by default.
	httpServices = []string{frontend, orders, inventory, payments}
	allServices  = append([]string{loadgen}, httpServices...)
)

type service struct {
	name string
	tel  *telemetry
	cfg  config
}

func newService(name string, tel *telemetry, cfg config) *service {
	return &service{name: name, tel: tel, cfg: cfg}
}

func (s *service) handler() (http.Handler, error) {
	mux := http.NewServeMux()
	switch s.name {
	case frontend:
		mux.HandleFunc("GET /checkout", s.checkout)
	case orders:
		mux.HandleFunc("POST /orders", s.createOrder)
	case inventory:
		mux.HandleFunc("GET /stock", s.stock)
		mux.HandleFunc("POST /reserve", s.reserve)
	case payments:
		mux.HandleFunc("POST /charge", s.charge)
	default:
		return nil, fmt.Errorf("unknown service %q; want one of %v", s.name, allServices)
	}
	return s.tel.middleware(mux), nil
}

func (s *service) checkout(w http.ResponseWriter, r *http.Request) {
	s.respond(w, r,
		func(ctx context.Context) error { return s.call(ctx, http.MethodGet, inventory, "/stock") },
		func(ctx context.Context) error { return s.call(ctx, http.MethodPost, orders, "/orders") },
	)
}

func (s *service) createOrder(w http.ResponseWriter, r *http.Request) {
	s.respond(w, r,
		func(ctx context.Context) error { return s.call(ctx, http.MethodPost, inventory, "/reserve") },
		func(ctx context.Context) error { return s.call(ctx, http.MethodPost, payments, "/charge") },
		func(ctx context.Context) error { return s.query(ctx, "postgresql", "INSERT orders") },
	)
}

func (s *service) stock(w http.ResponseWriter, r *http.Request) {
	s.respond(w, r, func(ctx context.Context) error { return s.query(ctx, "redis", "GET stock") })
}

func (s *service) reserve(w http.ResponseWriter, r *http.Request) {
	s.respond(w, r, func(ctx context.Context) error { return s.query(ctx, "redis", "DECR stock") })
}

func (s *service) charge(w http.ResponseWriter, r *http.Request) {
	s.respond(w, r)
}

// respond works for a moment, fails at the service's error rate, and
// otherwise runs the downstream steps in order. A failed step fails the
// request, so an error travels back up the call chain.
func (s *service) respond(w http.ResponseWriter, r *http.Request, steps ...func(context.Context) error) {
	work(5, 30)
	if rand.Float64() < s.cfg.errorRates[s.name] { //nolint:gosec // simulated failures, not security sensitive
		http.Error(w, s.name+" failed (simulated)", http.StatusInternalServerError)
		return
	}
	for _, step := range steps {
		if err := step(r.Context()); err != nil {
			http.Error(w, err.Error(), http.StatusBadGateway)
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *service) call(ctx context.Context, method, target, path string) error {
	req, err := http.NewRequestWithContext(ctx, method, "http://"+s.cfg.addr(target)+path, nil)
	if err != nil {
		return err
	}
	res, err := s.tel.client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()               //nolint:errcheck // the body is drained below; a close error changes nothing
	_, _ = io.Copy(io.Discard, res.Body) // drain so the connection is reused
	if res.StatusCode >= http.StatusBadRequest {
		return fmt.Errorf("%s %s%s: %s", method, target, path, res.Status)
	}
	return nil
}

// query records a client span for a database the example does not run.
// hotaru names the callee after db.system.name.
func (s *service) query(ctx context.Context, system, statement string) error {
	_, span := s.tel.tracer.Start(ctx, statement,
		trace.WithSpanKind(trace.SpanKindClient),
		trace.WithAttributes(
			attribute.String("db.system.name", system),
			attribute.String("db.query.summary", statement),
		),
	)
	defer span.End()
	work(1, 8)
	return nil
}

// generateLoad sends a checkout to the frontend every interval, each in its
// own trace, until ctx ends.
func (s *service) generateLoad(ctx context.Context, interval time.Duration) error {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return nil
		case <-ticker.C:
			go func() {
				// Failed checkouts are expected; hotaru draws them in red.
				_ = s.call(ctx, http.MethodGet, frontend, "/checkout")
			}()
		}
	}
}

// work sleeps for a random time between minMs and maxMs milliseconds.
func work(minMs, maxMs int) {
	time.Sleep(time.Duration(minMs+rand.IntN(maxMs-minMs+1)) * time.Millisecond) //nolint:gosec // simulated latency
}
