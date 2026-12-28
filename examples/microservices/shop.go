package main

import (
	"fmt"
	"math/rand/v2"
	"net/http"
)

const (
	frontend  = "frontend"
	orders    = "orders"
	inventory = "inventory"
	payments  = "payments"
	email     = "email"
	shipping  = "shipping"
	loadgen   = "loadgen"
)

var (
	// httpServices listen for requests, on ports 9001 onwards by default.
	httpServices = []string{frontend, orders, inventory, payments, email, shipping}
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
	case email, shipping:
		// Not wrapped in the middleware: consume makes its own consumer span.
		mux.HandleFunc("POST "+eventsPath, s.consume)
		return mux, nil
	default:
		return nil, fmt.Errorf("unknown service %q; want one of %v", s.name, allServices)
	}
	return s.tel.middleware(mux), nil
}

func (s *service) checkout(w http.ResponseWriter, r *http.Request) {
	s.respond(w, r, callStep(http.MethodGet, inventory, "/stock"), callStep(http.MethodPost, orders, "/orders"))
}

func (s *service) createOrder(w http.ResponseWriter, r *http.Request) {
	s.respond(w, r,
		callStep(http.MethodPost, inventory, "/reserve"),
		callStep(http.MethodPost, payments, "/charge"),
		queryStep("postgresql", "INSERT orders"),
		publishStep(orderPlaced),
	)
}

func (s *service) stock(w http.ResponseWriter, r *http.Request) {
	s.respond(w, r, queryStep("redis", "GET stock"))
}

func (s *service) reserve(w http.ResponseWriter, r *http.Request) {
	s.respond(w, r, queryStep("redis", "DECR stock"))
}

func (s *service) charge(w http.ResponseWriter, r *http.Request) {
	s.respond(w, r)
}

// respond works for a moment, fails at the service's error rate, and
// otherwise runs the downstream steps in order. A failed step fails the
// request, so an error travels back up the call chain.
func (s *service) respond(w http.ResponseWriter, r *http.Request, steps ...step) {
	work(5, 30)
	if rand.Float64() < s.cfg.errorRates[s.name] { //nolint:gosec // simulated failures, not security sensitive
		http.Error(w, s.name+" failed (simulated)", http.StatusInternalServerError)
		return
	}
	for _, step := range steps {
		if err := s.do(r.Context(), step); err != nil {
			http.Error(w, err.Error(), http.StatusBadGateway)
			return
		}
	}
	w.WriteHeader(http.StatusNoContent)
}
