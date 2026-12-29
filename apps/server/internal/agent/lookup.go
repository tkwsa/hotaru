package agent

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/logs"
)

// Agents can take in only so much at once.
const (
	maxCalls = 100
	maxLogs  = 30
)

type traceInput struct {
	TraceID string `json:"traceId" jsonschema:"the trace ID, as in find_failed_traces or a log"`
}

type traceOutput struct {
	Calls   []event.CommunicationEvent `json:"calls" jsonschema:"startedAt is Unix time in milliseconds"`
	Omitted int                        `json:"omitted" jsonschema:"how many calls were left out, successful ones first"`
}

func (t *tools) getTrace(_ context.Context, _ *mcp.CallToolRequest, in traceInput) (*mcp.CallToolResult, traceOutput, error) {
	if !t.history.Enabled() {
		return nil, traceOutput{}, errNoHistory
	}
	calls := t.history.Trace(traceIDOf(in.TraceID))
	if len(calls) == 0 {
		return nil, traceOutput{}, fmt.Errorf("no calls recorded for trace %q: it may be too old, or not have arrived yet", in.TraceID)
	}
	shown := keepFirst(calls, maxCalls, failedFirst, compareStart)
	return nil, traceOutput{Calls: shown, Omitted: len(calls) - len(shown)}, nil
}

// traceIDOf accepts an ID as people paste it. Recorded ones are in lower case.
func traceIDOf(id string) string { return strings.ToLower(strings.TrimSpace(id)) }

func compareStart(a, b event.CommunicationEvent) int { return cmp.Compare(a.StartedAt, b.StartedAt) }

func failedFirst(a, b event.CommunicationEvent) int {
	return cmp.Or(cmp.Compare(statusRank(a.Status), statusRank(b.Status)), compareStart(a, b))
}

func statusRank(s event.Status) int {
	if s == event.StatusError {
		return 0
	}
	return 1
}

type logsInput struct {
	Service string `json:"service,omitempty" jsonschema:"the service that wrote them; this or traceId is required"`
	TraceID string `json:"traceId,omitempty" jsonschema:"the request they were written during"`
}

type logsOutput struct {
	Logs      []logs.Record `json:"logs" jsonschema:"at most 30; time is Unix time in milliseconds"`
	Truncated bool          `json:"truncated" jsonschema:"whether some logs were left out"`
}

func (t *tools) getLogs(_ context.Context, _ *mcp.CallToolRequest, in logsInput) (*mcp.CallToolResult, logsOutput, error) {
	if !t.logs.Enabled() {
		return nil, logsOutput{}, errors.New("hotaru takes no logs: start it with -logs 20000 to keep them")
	}
	query := logs.Query{Service: strings.TrimSpace(in.Service), TraceID: traceIDOf(in.TraceID)}
	if query == (logs.Query{}) {
		return nil, logsOutput{}, errors.New("service or traceId is required")
	}
	found, truncated := t.logs.Find(query)
	shown := keepFirst(found, maxLogs, severestFirst, newestFirst)
	return nil, logsOutput{Logs: shown, Truncated: truncated || len(shown) < len(found)}, nil
}
