package receiver

import (
	"cmp"
	"encoding/hex"
	"time"

	commonpb "go.opentelemetry.io/proto/otlp/common/v1"
	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"
)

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
		FanOut:       span.GetKind() == tracepb.Span_SPAN_KIND_PRODUCER,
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
