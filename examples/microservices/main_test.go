package main

import (
	"maps"
	"testing"
)

func TestParseRates(t *testing.T) {
	got, err := parseRates(" payments=0.2, inventory=1 ,")
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]float64{"payments": 0.2, "inventory": 1}
	if !maps.Equal(got, want) {
		t.Errorf("parseRates = %v, want %v", got, want)
	}

	for _, bad := range []string{"payments", "payments=x", "payments=1.5", "payments=-0.1", "payment=0.5", "=0.5"} {
		if _, err := parseRates(bad); err == nil {
			t.Errorf("parseRates(%q) succeeded", bad)
		}
	}
}

func TestConfigAddr(t *testing.T) {
	addr := "orders:8080"
	cfg := config{addrs: map[string]*string{orders: &addr}}
	if got := cfg.addr(orders); got != addr {
		t.Errorf("addr(orders) = %q, want %q", got, addr)
	}
	if got := cfg.addr(loadgen); got != "" {
		t.Errorf("addr(loadgen) = %q, want empty: loadgen does not listen", got)
	}
}
