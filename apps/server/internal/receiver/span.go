// Package receiver accepts OpenTelemetry traces over OTLP/HTTP and turns
// pairs of spans into communication events.
package receiver

import (
	"cmp"
	"encoding/hex"
	"time"

	commonpb "go.opentelemetry.io/proto/otlp/common/v1"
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

func convertSpan(span *tracepb.Span, service string) (Span, bool) {
	var side Side
	switch span.GetKind() {
	case tracepb.Span_SPAN_KIND_CLIENT, tracepb.Span_SPAN_KIND_PRODUCER:
		side = SideCaller
	case tracepb.Span_SPAN_KIND_SERVER, tracepb.Span_SPAN_KIND_CONSUMER:
		side = SideCallee
	default:
		return Span{}, false
	}
	if len(span.GetTraceId()) == 0 || len(span.GetSpanId()) == 0 {
		return Span{}, false
	}

	attrs := stringAttributes(span.GetAttributes())
	protocol, terminal := protocolOf(attrs)
	start := span.GetStartTimeUnixNano()
	var duration time.Duration
	if end := span.GetEndTimeUnixNano(); end > start {
		duration = time.Duration(end - start) //nolint:gosec // end > start, and a span shorter than 292 years fits
	}
	return Span{
		TraceID:      hex.EncodeToString(span.GetTraceId()),
		SpanID:       hex.EncodeToString(span.GetSpanId()),
		ParentSpanID: hex.EncodeToString(span.GetParentSpanId()),
		Side:         side,
		Service:      service,
		Protocol:     protocol,
		Operation:    operationOf(span.GetName(), attrs),
		Peer:         peerOf(attrs, protocol, terminal),
		Terminal:     terminal,
		Start:        time.Unix(0, int64(start)), //nolint:gosec // Unix nanoseconds fit in int64 until 2262
		Duration:     duration,
		Error:        span.GetStatus().GetCode() == tracepb.Status_STATUS_CODE_ERROR,
	}, true
}

// protocolOf names the protocol from the semantic-convention attributes.
// terminal reports a database call.
func protocolOf(attrs map[string]string) (protocol string, terminal bool) {
	if v := cmp.Or(attrs["db.system.name"], attrs["db.system"]); v != "" {
		return v, true
	}
	if v := cmp.Or(attrs["rpc.system"], attrs["messaging.system"]); v != "" {
		return v, false
	}
	if cmp.Or(attrs["http.request.method"], attrs["http.method"]) != "" {
		return "http", false
	}
	return "", false
}

// operationOf prefers "METHOD /route" for HTTP servers, whose span names do
// not always carry the route.
func operationOf(name string, attrs map[string]string) string {
	method := cmp.Or(attrs["http.request.method"], attrs["http.method"])
	if route := attrs["http.route"]; method != "" && route != "" {
		return method + " " + route
	}
	return name
}

// peerOf names the callee. A database is named after its system (the
// protocol), not its address, so that one database reached by host name and
// by IP stays one node.
func peerOf(attrs map[string]string, protocol string, terminal bool) string {
	if terminal {
		return cmp.Or(attrs["peer.service"], protocol)
	}
	return cmp.Or(
		attrs["peer.service"],
		attrs["messaging.destination.name"],
		attrs["server.address"],
		attrs["net.peer.name"],
	)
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
