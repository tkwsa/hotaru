package agent

import (
	"cmp"
	"context"
	"errors"
	"fmt"
	"slices"
	"strings"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/logs"
)

// maxCalls bounds the calls returned for one trace.
const maxCalls = 200

type traceInput struct {
	TraceID string `json:"traceId" jsonschema:"the trace ID, as in find_failed_traces or a log"`
}

type traceOutput struct {
	Calls   []event.CommunicationEvent `json:"calls" jsonschema:"startedAt is Unix time in milliseconds"`
	Omitted int                        `json:"omitted" jsonschema:"how many later calls were left out"`
}

func (t *tools) getTrace(_ context.Context, _ *mcp.CallToolRequest, in traceInput) (*mcp.CallToolResult, traceOutput, error) {
	if !t.history.Enabled() {
		return nil, traceOutput{}, errNoHistory
	}
	calls := t.history.Trace(strings.TrimSpace(in.TraceID))
	if len(calls) == 0 {
		return nil, traceOutput{}, fmt.Errorf("no calls recorded for trace %q: it may be too old, or not have arrived yet", in.TraceID)
	}
	slices.SortStableFunc(calls, compareStart)
	shown := calls[:min(len(calls), maxCalls)]
	return nil, traceOutput{Calls: shown, Omitted: len(calls) - len(shown)}, nil
}

func compareStart(a, b event.CommunicationEvent) int { return cmp.Compare(a.StartedAt, b.StartedAt) }

type logsInput struct {
	Service string `json:"service,omitempty" jsonschema:"the service that wrote them; this or traceId is required"`
	TraceID string `json:"traceId,omitempty" jsonschema:"the request they were written during"`
}

type logsOutput struct {
	Logs      []logs.Record `json:"logs" jsonschema:"time is Unix time in milliseconds"`
	Truncated bool          `json:"truncated" jsonschema:"whether older logs were left out"`
}

func (t *tools) getLogs(_ context.Context, _ *mcp.CallToolRequest, in logsInput) (*mcp.CallToolResult, logsOutput, error) {
	if !t.logs.Enabled() {
		return nil, logsOutput{}, errors.New("hotaru takes no logs: start it with -logs 20000 to keep them")
	}
	query := logs.Query{Service: strings.TrimSpace(in.Service), TraceID: strings.TrimSpace(in.TraceID)}
	if query == (logs.Query{}) {
		return nil, logsOutput{}, errors.New("service or traceId is required")
	}
	found, truncated := t.logs.Find(query)
	return nil, logsOutput{Logs: found, Truncated: truncated}, nil
}
