// Package receiver accepts OpenTelemetry traces over OTLP/HTTP and turns
// pairs of spans into communication events.
package receiver

import (
	"time"

	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"
)

// Side tells which end of a call a span describes.
type Side int

// The two ends of a call. Spans of other kinds (internal, unspecified) do
// not cross a service boundary and are not converted.
const (
	// SideCaller is a CLIENT or PRODUCER span.
	SideCaller Side = iota + 1
	// SideCallee is a SERVER or CONSUMER span.
	SideCallee
)

// unknownService is the service.name the OpenTelemetry SDKs report when a
// service does not set one.
const unknownService = "unknown_service"

// Span is the part of an OTLP span that matters for drawing a call.
type Span struct {
	TraceID      string
	SpanID       string
	ParentSpanID string

	Side    Side
	Service string

	Protocol  string
	Operation string
	// Peer names the callee from the caller's attributes. It is used when no
	// callee span arrives, such as for a database that is not instrumented.
	Peer string
	// Terminal is true for calls whose callee never reports spans of its
	// own (database clients), so the event need not wait for one. Only
	// caller spans read it.
	Terminal bool

	// FanOut is true for a PRODUCER span, whose message several services can
	// consume. Only caller spans read it.
	FanOut bool

	Start    time.Time
	Duration time.Duration
	Error    bool
}

// SpansFromTraces returns the caller and callee spans in data, skipping
// spans of other kinds and spans without IDs.
func SpansFromTraces(data *tracepb.TracesData) []Span {
	var spans []Span
	for _, resourceSpans := range data.GetResourceSpans() {
		service := stringAttributes(resourceSpans.GetResource().GetAttributes())["service.name"]
		if service == "" {
			service = unknownService
		}
		for _, scopeSpans := range resourceSpans.GetScopeSpans() {
			for _, span := range scopeSpans.GetSpans() {
				if s, ok := convertSpan(span, service); ok {
					spans = append(spans, s)
				}
			}
		}
	}
	return spans
}
