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
	Services []serviceStats `json:"services"`
}

type placeStats struct {
	event.Place
	counts
}

type serviceStats struct {
	Service string `json:"service"`
	counts
	ErrorRate float64 `json:"errorRate" jsonschema:"from 0 to 1"`
	AverageMs float64 `json:"averageMs"`
	MaxMs     float64 `json:"maxMs"`
	// Callers is empty for a service that only makes calls.
	Callers []string     `json:"callers"`
	Places  []placeStats `json:"places,omitempty" jsonschema:"the pods or hosts it runs on, the most failures first, if reported"`
}

func (t *tools) listServices(_ context.Context, _ *mcp.CallToolRequest, in servicesInput) (*mcp.CallToolResult, servicesOutput, error) {
	if !t.history.Enabled() {
		return nil, servicesOutput{}, errNoHistory
	}
	tally := serviceTally{}
	t.history.Each(since(in.Minutes), tally.add)
	return nil, servicesOutput{Services: tally.stats()}, nil
}
