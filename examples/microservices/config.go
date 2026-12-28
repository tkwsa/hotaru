package main

import (
	"fmt"
	"slices"
	"strconv"
	"strings"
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

func parseRates(value string) (map[string]float64, error) {
	rates := map[string]float64{}
	for _, pair := range splitList(value) {
		name, rateText, ok := strings.Cut(pair, "=")
		rate, err := strconv.ParseFloat(rateText, 64)
		if !ok || err != nil || rate < 0 || rate > 1 {
			return nil, fmt.Errorf("error rate %q: want service=rate with rate from 0 to 1", pair)
		}
		name = strings.TrimSpace(name)
		if !slices.Contains(allServices, name) {
			return nil, fmt.Errorf("error rate %q: unknown service %q; want one of %v", pair, name, allServices)
		}
		rates[name] = rate
	}
	return rates, nil
}

func splitList(value string) []string {
	var items []string
	for item := range strings.SplitSeq(value, ",") {
		if item = strings.TrimSpace(item); item != "" {
			items = append(items, item)
		}
	}
	return items
}
