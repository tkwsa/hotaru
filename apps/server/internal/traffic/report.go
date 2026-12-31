package traffic

import "github.com/tkwsa/hotaru/apps/server/internal/event"

// Route is the traffic from one service to another, from one host to one place.
type Route struct {
	Source string `json:"source"`
	Target string `json:"target"`
	// SourcePlace has only the host: browsers do not tell the callers' pods
	// apart, and every pair of pods would be a route of its own.
	SourcePlace *event.Place `json:"sourcePlace,omitempty"`
	TargetPlace *event.Place `json:"targetPlace,omitempty"`
	// TargetKind is what the target is. Empty for a service that reports.
	TargetKind event.Kind `json:"targetKind,omitempty"`
	// Protocol and LastOperation are those of the latest call.
	Protocol        string    `json:"protocol"`
	LastOperation   string    `json:"lastOperation"`
	Count           int       `json:"count"`
	ErrorCount      int       `json:"errorCount"`
	TotalDurationMs float64   `json:"totalDurationMs"`
	MaxDurationMs   float64   `json:"maxDurationMs"`
	Durations       Durations `json:"durations"`
}

// Report is the traffic since the report before.
type Report struct {
	// Calls is the number of calls in Routes.
	Calls int `json:"calls"`
	// HeldBack is how many calls were not sent to the browsers one by one.
	HeldBack int     `json:"heldBack"`
	Routes   []Route `json:"routes"`
}
