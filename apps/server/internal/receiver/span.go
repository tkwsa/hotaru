// Package receiver accepts OpenTelemetry data over OTLP and turns
// pairs of spans into communication events.
package receiver

import (
	"cmp"
	"time"

	commonpb "go.opentelemetry.io/proto/otlp/common/v1"
	resourcepb "go.opentelemetry.io/proto/otlp/resource/v1"
	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// Side tells which end of a call a span describes.
type Side int

// The two ends of a call, and the work between calls.
const (
	// SideCaller is a CLIENT or PRODUCER span.
	SideCaller Side = iota + 1
	// SideCallee is a SERVER or CONSUMER span.
	SideCallee
	// SideInternal is a span of any other kind. It does not cross a service
	// boundary, so it is not drawn, but it can sit between a call and the
	// calls made to serve it.
	SideInternal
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
	// Place is where the service runs, or nil if unknown. Spans exported
	// together share it.
	Place *event.Place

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

// SpansFromTraces returns the spans in data, skipping spans without IDs.
func SpansFromTraces(data *tracepb.TracesData) []Span {
	var spans []Span
	for _, resourceSpans := range data.GetResourceSpans() {
		service := serviceOf(resourceSpans.GetResource())
		place := placeOf(stringAttributes(resourceSpans.GetResource().GetAttributes()))
		for _, scopeSpans := range resourceSpans.GetScopeSpans() {
			for _, span := range scopeSpans.GetSpans() {
				if s, ok := convertSpan(span, service); ok {
					s.Place = place
					spans = append(spans, s)
				}
			}
		}
	}
	return spans
}

func serviceOf(resource *resourcepb.Resource) string {
	return cmp.Or(stringAttributes(resource.GetAttributes())["service.name"], unknownService)
}

// stringAttributes keeps the string-valued attributes; the conversion reads
// no others.
func stringAttributes(kvs []*commonpb.KeyValue) map[string]string {
	attrs := make(map[string]string, len(kvs))
	for _, kv := range kvs {
		if v, ok := kv.GetValue().GetValue().(*commonpb.AnyValue_StringValue); ok {
			attrs[kv.GetKey()] = v.StringValue
		}
	}
	return attrs
}
