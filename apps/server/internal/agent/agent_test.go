package agent

import (
	"encoding/json"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/history"
	"github.com/tkwsa/hotaru/apps/server/internal/logs"
)

func connect(t *testing.T, opts Options) *mcp.ClientSession {
	t.Helper()
	srv := httptest.NewServer(Handler(opts))
	t.Cleanup(srv.Close)
	client := mcp.NewClient(&mcp.Implementation{Name: "test", Version: "1"}, nil)
	session, err := client.Connect(t.Context(), &mcp.StreamableClientTransport{Endpoint: srv.URL}, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = session.Close() })
	return session
}

// use calls a tool and returns its output, or the text of its error.
func use[Out any](t *testing.T, session *mcp.ClientSession, name string, args map[string]any) (Out, string) {
	t.Helper()
	var out Out
	result, err := session.CallTool(t.Context(), &mcp.CallToolParams{Name: name, Arguments: args})
	if err != nil {
		t.Fatalf("%s: %v", name, err)
	}
	text := result.Content[0].(*mcp.TextContent).Text
	if result.IsError {
		return out, text
	}
	if err := json.Unmarshal([]byte(text), &out); err != nil {
		t.Fatalf("%s returned %s: %v", name, text, err)
	}
	return out, ""
}

func recorded() Options {
	store := history.NewStore(100)
	now := time.Now()
	add := func(trace, source, target string, ago time.Duration, status event.Status, place *event.Place) {
		store.Add(event.CommunicationEvent{
			ID: fmt.Sprint(trace, source, target), TraceID: trace, Source: source, Target: target, Operation: "GET /",
			StartedAt: now.Add(-ago).UnixMilli(), DurationMs: 10, Status: status, TargetPlace: place,
		}, now)
	}
	// The inner call of "bad" is recorded first, as it is by the receiver.
	add("bad", "api", "pay", 59*time.Second, event.StatusError, &event.Place{Instance: "pay-2"})
	add("bad", "web", "api", time.Minute, event.StatusError, nil)
	add("good", "api", "pay", 30*time.Second, event.StatusOK, &event.Place{Instance: "pay-1"})
	add("good", "api", "cache", 30*time.Second, event.StatusOK, nil)
	add("old", "web", "api", time.Hour, event.StatusError, nil)
	records := logs.NewStore(10)
	records.Add(logs.Record{Service: "pay", Body: "card declined", TraceID: "bad"})
	return Options{History: store, Logs: records}
}

func TestToolsAreReadOnly(t *testing.T) {
	list, err := connect(t, recorded()).ListTools(t.Context(), nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(list.Tools) != 4 {
		t.Errorf("%d tools, want 4", len(list.Tools))
	}
	for _, tool := range list.Tools {
		if tool.Annotations == nil || !tool.Annotations.ReadOnlyHint {
			t.Errorf("%s is not marked read-only", tool.Name)
		}
	}
}

func TestListServices(t *testing.T) {
	session := connect(t, recorded())
	got, _ := use[servicesOutput](t, session, "list_services", nil)
	if len(got.Services) != 4 {
		t.Fatalf("services = %+v, want api, pay, cache and web", got.Services)
	}
	api, pay, web := got.Services[0], got.Services[1], got.Services[3]
	if api.Service != "api" || api.Calls != 1 || *api.ErrorRate != 1 {
		t.Errorf("api = %+v, want only the recent call", api)
	}
	if pay.Calls != 2 || *pay.ErrorRate != 0.5 || *pay.AverageMs != 10 || len(pay.Places) != 2 || pay.Places[0].Instance != "pay-2" {
		t.Errorf("pay = %+v, want half failed, the bad pod first", pay)
	}
	if web.Service != "web" || web.Calls != 0 || web.ErrorRate != nil || web.Callers == nil {
		t.Errorf("web = %+v, want no error rate for a service that only calls", web)
	}
	if longer, _ := use[servicesOutput](t, session, "list_services", map[string]any{"minutes": 120}); longer.Services[0].Calls != 2 {
		t.Errorf("over two hours api = %+v, want 2 calls", longer.Services[0])
	}
}

func TestFindFailedTraces(t *testing.T) {
	session := connect(t, recorded())
	got, _ := use[failedTracesOutput](t, session, "find_failed_traces", nil)
	if len(got.Traces) != 1 || got.Traces[0].TraceID != "bad" || got.Traces[0].Errors != 2 {
		t.Fatalf("traces = %+v, want bad", got.Traces)
	}
	if calls := got.Traces[0].FailedCalls; calls[0].Target != "api" || calls[1].Target != "pay" {
		t.Errorf("failed calls = %+v, want them in the order they started", calls)
	}
	for want, args := range map[int]map[string]any{
		0: {"service": "cache"},
		1: {"minutes": 120, "limit": 1},
		2: {"minutes": 200_000_000_000_000, "service": " web "},
	} {
		if got, _ := use[failedTracesOutput](t, session, "find_failed_traces", args); len(got.Traces) != want {
			t.Errorf("%v found %+v, want %d", args, got.Traces, want)
		}
	}
}

func TestLookups(t *testing.T) {
	session := connect(t, recorded())
	trace, _ := use[traceOutput](t, session, "get_trace", map[string]any{"traceId": " BAD "})
	if len(trace.Calls) != 2 || trace.Calls[0].Source != "web" || trace.Omitted != 0 {
		t.Errorf("trace = %+v, want web -> api first", trace)
	}
	for _, args := range []map[string]any{{"service": "pay"}, {"traceId": "bad"}} {
		if got, _ := use[logsOutput](t, session, "get_logs", args); len(got.Logs) != 1 || got.Logs[0].Body != "card declined" {
			t.Errorf("logs of %v = %+v", args, got)
		}
	}
}

func TestSaysWhenTheDataStarts(t *testing.T) {
	opts := recorded()
	got, _ := use[servicesOutput](t, connect(t, opts), "list_services", map[string]any{"minutes": 60})
	from, err := time.Parse(time.RFC3339Nano, got.CoveredFrom)
	if err != nil || time.Since(from) > time.Minute {
		t.Errorf("coveredFrom = %q (%v), want when the first call was recorded", got.CoveredFrom, err)
	}
}

func TestLongAnswersKeepTheFailures(t *testing.T) {
	store, records := history.NewStore(1000), logs.NewStore(1000)
	for i := range 150 {
		status, severity := event.StatusOK, logs.SeverityInfo
		if i == 0 || i == 149 {
			status, severity = event.StatusError, logs.SeverityError
		}
		store.Add(event.CommunicationEvent{ID: fmt.Sprint(i), TraceID: "t", StartedAt: int64(i), Status: status}, time.Now())
		records.Add(logs.Record{Service: "pay", TraceID: "t", Time: int64(i), Severity: severity})
	}
	session := connect(t, Options{History: store, Logs: records})
	args := map[string]any{"traceId": "t"}
	trace, _ := use[traceOutput](t, session, "get_trace", args)
	if n := len(trace.Calls); n != maxCalls || trace.Omitted != 50 || trace.Calls[0].ID != "0" || trace.Calls[n-1].ID != "149" {
		t.Errorf("%d calls, %d omitted, want the failures at both ends", n, trace.Omitted)
	}
	found, _ := use[logsOutput](t, session, "get_logs", args)
	if n := len(found.Logs); n != maxLogs || !found.Truncated || found.Logs[0].Time != 149 || found.Logs[n-1].Time != 0 {
		t.Errorf("%d logs, truncated %v, want the errors at both ends", n, found.Truncated)
	}
}

func TestToolsExplainWhatIsMissing(t *testing.T) {
	on := connect(t, recorded())
	off := connect(t, Options{History: history.NewStore(0), Logs: logs.NewStore(0)})
	for _, tc := range []struct {
		session *mcp.ClientSession
		tool    string
		args    map[string]any
		want    string
	}{
		{on, "get_trace", map[string]any{"traceId": "none"}, "no calls recorded"},
		{on, "get_logs", nil, "required"},
		{on, "find_failed_traces", map[string]any{"service": "payy"}, "list_services"},
		{off, "list_services", nil, "-history"},
		{off, "find_failed_traces", nil, "-history"},
		{off, "get_trace", map[string]any{"traceId": "bad"}, "-history"},
		{off, "get_logs", map[string]any{"service": "pay"}, "-logs"},
	} {
		if _, message := use[any](t, tc.session, tc.tool, tc.args); !strings.Contains(message, tc.want) {
			t.Errorf("%s error = %q, want it to mention %q", tc.tool, message, tc.want)
		}
	}
}
