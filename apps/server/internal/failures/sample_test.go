package failures

import (
	"strconv"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// thinned returns a window that keeps one in two traces, and a trace that it drops.
func thinned(settle time.Duration) (*Window, string) {
	w := NewWindow(settle)
	w.sample.level, w.sample.settled = 1, 1
	for i := 0; ; i++ {
		if trace := strconv.Itoa(i); !w.sample.has(trace) {
			return w, trace
		}
	}
}

// outage returns the failed query of db, and the failed call to api it was made in.
func outage(trace string) (query, entry event.CommunicationEvent) {
	entry = event.CommunicationEvent{
		TraceID: trace, SpanID: "s1", CalleeSpanID: "c1", Source: "web", Target: "api", Status: event.StatusError,
	}
	query = event.CommunicationEvent{
		TraceID: trace, SpanID: "s2", ParentSpanID: "c1", Source: "api", Target: "db", Status: event.StatusError,
	}
	return query, entry
}

// The callee of a trace may have been dropped just before the sample widened.
func TestWideningDoesNotBlameTheCallerOfADroppedFailure(t *testing.T) {
	w, trace := thinned(5 * time.Second)
	query, entry := outage(trace)
	w.Add(query, time.Unix(100, 0))
	w.Read(time.Unix(101, 0))
	w.Add(entry, time.Unix(102, 0))
	for second := int64(103); second < 140; second++ {
		for _, found := range w.Read(time.Unix(second, 0)) {
			t.Fatalf("Read() at %d blames %s, whose callee failed first", second, found.Service)
		}
	}
}

func TestWideningCountsTracesThatBeganLater(t *testing.T) {
	w, trace := thinned(5 * time.Second)
	w.Read(time.Unix(100, 0)) // widens
	query, entry := outage(trace)
	w.Add(query, time.Unix(106, 0))
	w.Add(entry, time.Unix(106, 0))
	got := w.Read(time.Unix(112, 0))
	if len(got) != 1 || got[0].Service != "db" || got[0].FailureCount != 1 || !got[0].Estimated {
		t.Errorf("Read() = %+v, want an estimate of 1 failure of db", got)
	}
	// The last second with a sample was 105.
	if got := w.Read(time.Unix(140, 0)); len(got) != 1 || !got[0].Estimated {
		t.Errorf("Read() = %+v while the window has seconds with a sample, want an estimate", got)
	}
	if got := w.Read(time.Unix(141, 0)); len(got) != 1 || got[0].Estimated {
		t.Errorf("Read() = %+v after the window left the sample behind, want an exact count", got)
	}
}

func TestWideningKeepsTheEstimate(t *testing.T) {
	const perSecond = 400
	w := NewWindow(5 * time.Second)
	w.sample.level, w.sample.settled = 2, 2
	for second := int64(100); second < 160; second++ {
		addOutage(w, second, perSecond)
		got := w.Read(time.Unix(second+1, 0))
		if second < 135 {
			continue
		}
		const failed = perSecond * windowSeconds
		if len(got) != 1 || got[0].Service != "db" || got[0].FailureCount < failed*9/10 || got[0].FailureCount > failed*11/10 {
			t.Fatalf("Read() at %d = %+v, want about %d failures of db", second, got, failed)
		}
	}
	if w.sample.level != 0 {
		t.Errorf("level = %d, want 0", w.sample.level)
	}
}

// The caller succeeded, so the failure of db did not reach web.
func TestWideningKeepsHandledFailuresApart(t *testing.T) {
	w, trace := thinned(5 * time.Second)
	query, entry := outage(trace)
	entry.Status = event.StatusOK
	w.Add(entry, time.Unix(100, 0))
	w.Read(time.Unix(101, 0))
	w.Add(query, time.Unix(102, 0))
	for second := int64(103); second < 140; second++ {
		if got := w.Read(time.Unix(second, 0)); len(got) != 0 {
			t.Fatalf("Read() at %d = %+v, want none: the call to api may have been dropped", second, got)
		}
	}
}

func TestNarrowingAgainDoesNotCountTracesThatWereNotWhole(t *testing.T) {
	w := NewWindow(5 * time.Second)
	w.sample.level, w.sample.settled = 2, 2
	trace := ""
	for i := 0; trace == ""; i++ {
		if id := strconv.Itoa(i); w.sample.hasAt(1, id) && !w.sample.hasAt(2, id) {
			trace = id
		}
	}
	w.Read(time.Unix(100, 0)) // widens to 1
	_, entry := outage(trace)
	w.Add(entry, time.Unix(101, 0))
	w.Read(time.Unix(106, 0)) // widens to 0
	w.sample.level, w.sample.settled = 1, 1
	w.dropUnsampled()
	if len(w.failures) != 1 {
		t.Fatalf("kept %d failures, want 1", len(w.failures))
	}
	if got := w.Read(time.Unix(107, 0)); len(got) != 0 {
		t.Errorf("Read() = %+v, want none", got)
	}
}
