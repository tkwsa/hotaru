package failures

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strconv"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

type failureCases struct {
	SettleSeconds int   `json:"settleSeconds"`
	ReadAt        int64 `json:"readAt"`
	Cases         []struct {
		Name  string `json:"name"`
		Calls []struct {
			At int64 `json:"at"`
			event.CommunicationEvent
		} `json:"calls"`
		Expected []Service `json:"expected"`
	} `json:"cases"`
}

// The TypeScript tests read the same cases, so that the demo and the server agree.
func TestReadMatchesSharedCases(t *testing.T) {
	data, err := os.ReadFile(filepath.Join("..", "..", "..", "..", "schemas", "fixtures", "failure-cases.json"))
	if err != nil {
		t.Fatal(err)
	}
	var shared failureCases
	if err := json.Unmarshal(data, &shared); err != nil {
		t.Fatal(err)
	}
	for _, tc := range shared.Cases {
		t.Run(tc.Name, func(t *testing.T) {
			w := NewWindow(time.Duration(shared.SettleSeconds) * time.Second)
			for _, call := range tc.Calls {
				w.Add(call.CommunicationEvent, time.Unix(call.At, 0))
			}
			if got := w.Read(time.Unix(shared.ReadAt, 0)); !reflect.DeepEqual(got, tc.Expected) {
				t.Errorf("Read() = %+v, want %+v", got, tc.Expected)
			}
		})
	}
}

func failedCall(id int) event.CommunicationEvent {
	span := strconv.Itoa(id)
	return event.CommunicationEvent{TraceID: span, SpanID: span, Source: "web", Target: "api", Status: event.StatusError}
}

func TestWindowForgetsOldCalls(t *testing.T) {
	w := NewWindow(5 * time.Second)
	ok := failedCall(0)
	ok.Status = event.StatusOK
	w.Add(ok, time.Unix(100, 0))
	w.Add(failedCall(1), time.Unix(100, 0))
	if got := w.Read(time.Unix(135, 0)); len(got) != 1 || got[0].CallCount != 2 {
		t.Errorf("Read() at the end of the window = %+v, want 1 failure in 2 calls", got)
	}
	if got := w.Read(time.Unix(136, 0)); len(got) != 0 {
		t.Errorf("Read() after the window = %+v, want none", got)
	}
	w.Read(time.Unix(141, 0))
	if len(w.failures) != 0 || len(w.succeeded) != 0 || len(w.calls) != 0 {
		t.Errorf("kept %d failures, %d successes and %d seconds", len(w.failures), len(w.succeeded), len(w.calls))
	}
}

func TestWindowSurvivesCallsThatNameEachOtherAsCaller(t *testing.T) {
	w := NewWindow(0)
	x, y, z := failedCall(1), failedCall(1), failedCall(1)
	x.SpanID, x.ParentSpanID = "x", "y"
	y.SpanID, y.ParentSpanID = "y", "x"
	z.SpanID, z.ParentSpanID, z.Target = "z", "x", "db"
	for _, e := range []event.CommunicationEvent{x, y, z} {
		w.Add(e, time.Unix(100, 0))
	}
	if got := w.Read(time.Unix(101, 0)); len(got) != 1 || got[0].Service != "db" {
		t.Errorf("Read() = %+v, want db", got)
	}
}

// A failure of db, passed on by api to web.
func addOutage(w *Window, second int64, traces int) {
	for i := range traces {
		trace := strconv.FormatInt(second, 10) + "-" + strconv.Itoa(i)
		entry := event.CommunicationEvent{
			TraceID: trace, SpanID: "s1", CalleeSpanID: "c1", Source: "web", Target: "api", Status: event.StatusError,
		}
		query := event.CommunicationEvent{
			TraceID: trace, SpanID: "s2", ParentSpanID: "c1", Source: "api", Target: "db", Status: event.StatusError,
		}
		ok := query
		ok.SpanID, ok.Status = "s3", event.StatusOK
		for _, e := range []event.CommunicationEvent{entry, query, ok, ok} {
			w.Add(e, time.Unix(second, 0))
		}
	}
}

func TestWindowKeepsWholeTracesOfALargeOutage(t *testing.T) {
	w := NewWindow(5 * time.Second)
	const perSecond, seconds = 3000, 90
	for second := range int64(seconds) {
		addOutage(w, second, perSecond)
		if len(w.failures) > maxFailures || len(w.succeeded) > maxSucceeded {
			t.Fatalf("kept %d failures and %d successes", len(w.failures), len(w.succeeded))
		}
		got := w.Read(time.Unix(second+1, 0))
		if second < 40 {
			continue
		}
		if len(got) != 1 || got[0].Service != "db" {
			t.Fatalf("Read() at %d = %+v, want only db", second, got)
		}
		const failed = perSecond * windowSeconds
		if n := got[0].FailureCount; n < failed*9/10 || n > failed*11/10 || got[0].CallCount != failed*3 {
			t.Fatalf("Read() at %d counted %d failures in %d calls, want about %d in %d",
				second, n, got[0].CallCount, failed, failed*3)
		}
	}
	if w.sample.level == 0 {
		t.Error("the outage fitted without a sample")
	}
	for second := range int64(20) {
		w.Read(time.Unix(seconds+100+second, 0))
	}
	if w.sample.level != 0 {
		t.Errorf("still keeps one in %d traces after the outage", w.sample.weight())
	}
}

func BenchmarkReadFullWindow(b *testing.B) {
	w := NewWindow(DefaultSettle)
	for second := range int64(30) {
		addOutage(w, 100+second, 800)
	}
	b.ReportMetric(float64(len(w.failures)), "failures")
	for b.Loop() {
		w.Read(time.Unix(145, 0))
	}
}
