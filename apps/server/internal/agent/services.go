package agent

import (
	"context"
	"errors"

	"github.com/modelcontextprotocol/go-sdk/mcp"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

var errNoHistory = errors.New("hotaru keeps no history: start it without -history 0")

type servicesInput struct {
	Minutes int `json:"minutes,omitempty" jsonschema:"how many minutes to look back, 5 if omitted"`
}

type servicesOutput struct {
	period
	Services []serviceStats `json:"services"`
}

type placeStats struct {
	event.Place
	counts
}

type serviceStats struct {
	Service string `json:"service"`
	counts
	// Nil if there were no calls, since 0 would look healthy.
	ErrorRate *float64 `json:"errorRate,omitempty" jsonschema:"from 0 to 1, absent if there were no calls"`
	AverageMs *float64 `json:"averageMs,omitempty"`
	MaxMs     float64  `json:"maxMs"`
	// Callers is empty for a service that only makes calls.
	Callers []string     `json:"callers"`
	Places  []placeStats `json:"places,omitempty" jsonschema:"the pods or hosts it runs on, if reported: at most 10, the most failures first"`
}

func (t *tools) listServices(_ context.Context, _ *mcp.CallToolRequest, in servicesInput) (*mcp.CallToolResult, servicesOutput, error) {
	if !t.history.Enabled() {
		return nil, servicesOutput{}, errNoHistory
	}
	tally := serviceTally{}
	looked := t.lastMinutes(in.Minutes)
	t.history.Each(looked.from, tally.add)
	return nil, servicesOutput{period: looked, Services: tally.stats()}, nil
}
