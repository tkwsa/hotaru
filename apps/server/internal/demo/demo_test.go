package demo

import (
	"context"
	"encoding/json"
	"math/rand/v2"
	"os"
	"path/filepath"
	"reflect"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func TestNextProducesValidEventsOnKnownRoutes(t *testing.T) {
	now := time.UnixMilli(1765713600000)
	g := NewGenerator(GeneratorOptions{
		Rand:      rand.New(rand.NewPCG(1, 2)),
		Now:       func() time.Time { return now },
		ErrorRate: 0.5,
	})

	known := map[[2]string]bool{}
	for _, r := range Routes {
		known[[2]string{r.Source, r.Target}] = true
	}
	statuses := map[event.Status]int{}
	for i := range 200 {
		e := g.Next()
		if _, err := event.Normalize(e); err != nil {
			t.Fatalf("event %d is invalid: %v", i, err)
		}
		if !known[[2]string{e.Source, e.Target}] {
			t.Errorf("event %d uses unknown route %s -> %s", i, e.Source, e.Target)
		}
		if e.StartedAt != now.UnixMilli() {
			t.Errorf("StartedAt = %d, want %d", e.StartedAt, now.UnixMilli())
		}
		if e.DurationMs < minCommunicationMs || e.DurationMs > maxCommunicationMs {
			t.Errorf("DurationMs = %v out of range", e.DurationMs)
		}
		statuses[e.Status]++
	}
	if statuses[event.StatusOK] == 0 || statuses[event.StatusError] == 0 {
		t.Errorf("statuses = %v, want both ok and error", statuses)
	}
	if first, second := NewGenerator(GeneratorOptions{}).Next().ID, g.Next().ID; first == second {
		t.Errorf("IDs should advance per generator, got %q twice", first)
	}
}

func TestRunPublishesUntilCanceled(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	published := 0
	err := Run(ctx, NewGenerator(GeneratorOptions{}), time.Millisecond, func(event.CommunicationEvent) error {
		published++
		if published >= 5 {
			cancel()
		}
		return nil
	})
	if err != nil {
		t.Fatalf("Run() error = %v", err)
	}
	if published < 5 {
		t.Errorf("published %d events, want at least 5", published)
	}
}

func TestRoutesMatchSharedDemoRoutes(t *testing.T) {
	data, err := os.ReadFile(filepath.Join("..", "..", "..", "..", "schemas", "demo-routes.json"))
	if err != nil {
		t.Fatal(err)
	}
	var shared struct {
		InitialRoutes    []Route `json:"initialRoutes"`
		DiscoveredRoutes []Route `json:"discoveredRoutes"`
	}
	if err := json.Unmarshal(data, &shared); err != nil {
		t.Fatal(err)
	}
	if want := append(shared.InitialRoutes, shared.DiscoveredRoutes...); !reflect.DeepEqual(Routes, want) {
		t.Errorf("Routes differ from schemas/demo-routes.json\ngot:  %+v\nwant: %+v", Routes, want)
	}
}
