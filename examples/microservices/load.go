package main

import (
	"context"
	"math/rand/v2"
	"net/http"
	"time"
)

// runLoad runs generateLoad and reports its result on errs.
func (s *service) runLoad(ctx context.Context, interval time.Duration, errs chan<- error) {
	errs <- s.generateLoad(ctx, interval)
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
			go s.checkoutOnce(ctx)
		}
	}
}

// checkoutOnce sends one checkout. Failed checkouts are expected; hotaru draws
// them in red.
func (s *service) checkoutOnce(ctx context.Context) {
	_ = s.call(ctx, http.MethodGet, frontend, "/checkout")
}

// work sleeps for a random time between minMs and maxMs milliseconds.
func work(minMs, maxMs int) {
	time.Sleep(time.Duration(minMs+rand.IntN(maxMs-minMs+1)) * time.Millisecond) //nolint:gosec // simulated latency
}
