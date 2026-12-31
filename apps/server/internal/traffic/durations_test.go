package traffic

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"testing"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func TestBucketOfMatchesTheBrowser(t *testing.T) {
	data, err := os.ReadFile(filepath.Join("..", "..", "..", "..", "schemas", "fixtures", "duration-buckets.json"))
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		DurationMs float64 `json:"durationMs"`
		Bucket     int     `json:"bucket"`
	}
	if err := json.Unmarshal(data, &cases); err != nil {
		t.Fatal(err)
	}
	if len(cases) == 0 {
		t.Fatal("no cases")
	}
	for _, c := range cases {
		if got := bucketOf(c.DurationMs); got != c.Bucket {
			t.Errorf("bucketOf(%v) = %d, want %d", c.DurationMs, got, c.Bucket)
		}
	}
}

func TestCounterCountsDurationsInOrder(t *testing.T) {
	c := NewCounter()
	for _, ms := range []float64{30, 0, 10, 30} {
		c.Add(event.CommunicationEvent{Source: "web", Target: "api", DurationMs: ms, Status: event.StatusOK})
	}
	want := Durations{{0, 1}, {49, 1}, {60, 2}}
	if got := c.Take().Routes[0].Durations; !reflect.DeepEqual(got, want) {
		t.Errorf("Durations = %v, want %v", got, want)
	}
}

func BenchmarkCounterAdd(b *testing.B) {
	c := NewCounter()
	b.ReportAllocs()
	for i := range b.N {
		c.Add(event.CommunicationEvent{Source: "web", Target: "api", DurationMs: float64(i%5000) / 3, Status: event.StatusOK})
	}
}
