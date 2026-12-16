package main

import (
	"time"
)

type config struct {
	services     []string
	otlpEndpoint string
	errorRates   map[string]float64
	interval     time.Duration
	addrs        map[string]*string
}

// addr is where service listens and is called.
func (c config) addr(service string) string {
	if a, ok := c.addrs[service]; ok {
		return *a
	}
	return ""
}
