package agent

import (
	"context"
	"fmt"
	"strings"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const (
	defaultTraces = 10
	maxTraces     = 50
)

type failedTracesInput struct {
	Service string `json:"service,omitempty" jsonschema:"only failures of calls from or to this service"`
	Minutes int    `json:"minutes,omitempty" jsonschema:"how many minutes to look back, 5 if omitted"`
	Limit   int    `json:"limit,omitempty" jsonschema:"how many traces to return, 10 if omitted, at most 50"`
}

type failedTracesOutput struct {
	period
	Traces []failedTrace `json:"traces"`
}

type failedTrace struct {
	TraceID   string `json:"traceId"`
	StartedAt string `json:"startedAt"`
	counts
	FailedCalls []failedCall `json:"failedCalls" jsonschema:"at most 20, in the order they started"`

	startedMs int64
}

type failedCall struct {
	Source    string `json:"source"`
	Target    string `json:"target"`
	Operation string `json:"operation"`

	startedMs int64
}

func (t *tools) findFailedTraces(_ context.Context, _ *mcp.CallToolRequest, in failedTracesInput) (*mcp.CallToolResult, failedTracesOutput, error) {
	if !t.history.Enabled() {
		return nil, failedTracesOutput{}, errNoHistory
	}
	limit := in.Limit
	if limit <= 0 {
		limit = defaultTraces
	}
	looked := t.lastMinutes(in.Minutes)
	failures := failureTimes{service: strings.TrimSpace(in.Service), latest: map[string]int64{}}
	t.history.Each(looked.from, failures.add)
	if failures.service != "" && !failures.known {
		return nil, failedTracesOutput{}, fmt.Errorf("no calls from or to %q since %s: list_services shows the names", failures.service, looked.CoveredFrom)
	}
	found := traceTally{}
	for _, id := range failures.newest(min(limit, maxTraces)) {
		found[id] = &failedTrace{TraceID: id, FailedCalls: []failedCall{}}
	}
	// Again over the whole history, since a trace may have started earlier.
	t.history.Each(0, found.add)
	return nil, failedTracesOutput{period: looked, Traces: found.newestFirst()}, nil
}
