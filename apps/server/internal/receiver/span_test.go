package receiver

import (
	"testing"
	"time"

	commonpb "go.opentelemetry.io/proto/otlp/common/v1"
	resourcepb "go.opentelemetry.io/proto/otlp/resource/v1"
	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"
)

var (
	traceID     = []byte{0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f, 0x10}
	traceIDHex  = "0102030405060708090a0b0c0d0e0f10"
	clientID    = []byte{0xc1, 0, 0, 0, 0, 0, 0, 0x01}
	clientIDHex = "c100000000000001"
	serverID    = []byte{0x5e, 0, 0, 0, 0, 0, 0, 0x01}
	startNano   = uint64(time.Date(2026, 12, 15, 9, 0, 0, 0, time.UTC).UnixNano())
)

func stringAttr(key, value string) *commonpb.KeyValue {
	return &commonpb.KeyValue{Key: key, Value: &commonpb.AnyValue{Value: &commonpb.AnyValue_StringValue{StringValue: value}}}
}

func resourceSpans(service string, spans ...*tracepb.Span) *tracepb.ResourceSpans {
	var attrs []*commonpb.KeyValue
	if service != "" {
		attrs = append(attrs, stringAttr("service.name", service))
	}
	return &tracepb.ResourceSpans{
		Resource:   &resourcepb.Resource{Attributes: attrs},
		ScopeSpans: []*tracepb.ScopeSpans{{Spans: spans}},
	}
}

func TestSpansFromTraces(t *testing.T) {
	data := &tracepb.TracesData{ResourceSpans: []*tracepb.ResourceSpans{
		resourceSpans("orders",
			&tracepb.Span{
				TraceId:           traceID,
				SpanId:            clientID,
				ParentSpanId:      []byte{0xaa, 0, 0, 0, 0, 0, 0, 0},
				Name:              "POST",
				Kind:              tracepb.Span_SPAN_KIND_CLIENT,
				StartTimeUnixNano: startNano,
				EndTimeUnixNano:   startNano + uint64(12*time.Millisecond),
				Attributes: []*commonpb.KeyValue{
					stringAttr("http.request.method", "POST"),
					stringAttr("server.address", "payments.internal"),
				},
				Status: &tracepb.Status{Code: tracepb.Status_STATUS_CODE_ERROR},
			},
			// Internal spans stay inside a service and are skipped.
			&tracepb.Span{TraceId: traceID, SpanId: []byte{1}, Kind: tracepb.Span_SPAN_KIND_INTERNAL},
			// Spans without IDs cannot be paired and are skipped.
			&tracepb.Span{Kind: tracepb.Span_SPAN_KIND_CLIENT},
		),
		resourceSpans("",
			&tracepb.Span{
				TraceId:      traceID,
				SpanId:       serverID,
				ParentSpanId: clientID,
				Name:         "handle",
				Kind:         tracepb.Span_SPAN_KIND_SERVER,
				Attributes: []*commonpb.KeyValue{
					stringAttr("http.request.method", "POST"),
					stringAttr("http.route", "/charge"),
				},
			},
		),
	}}

	spans := SpansFromTraces(data)
	if len(spans) != 2 {
		t.Fatalf("got %d spans, want 2: %+v", len(spans), spans)
	}

	client := spans[0]
	wantClient := Span{
		TraceID:      traceIDHex,
		SpanID:       clientIDHex,
		ParentSpanID: "aa00000000000000",
		Side:         SideCaller,
		Service:      "orders",
		Protocol:     "http",
		Operation:    "POST",
		Peer:         "payments.internal",
		Start:        time.Unix(0, int64(startNano)),
		Duration:     12 * time.Millisecond,
		Error:        true,
	}
	if !client.Start.Equal(wantClient.Start) {
		t.Errorf("client start = %v, want %v", client.Start, wantClient.Start)
	}
	client.Start = wantClient.Start
	if client != wantClient {
		t.Errorf("client span\n got %+v\nwant %+v", client, wantClient)
	}

	server := spans[1]
	if server.Side != SideCallee || server.Service != unknownService || server.ParentSpanID != clientIDHex {
		t.Errorf("server span = %+v", server)
	}
	if server.Operation != "POST /charge" {
		t.Errorf("server operation = %q, want the method and route", server.Operation)
	}
	if server.Error {
		t.Error("server span without an error status is marked failed")
	}
}

func TestProtocolOf(t *testing.T) {
	tests := []struct {
		name         string
		attrs        map[string]string
		wantProtocol string
		wantTerminal bool
	}{
		{"database", map[string]string{"db.system.name": "postgresql", "server.address": "db"}, "postgresql", true},
		{"old database convention", map[string]string{"db.system": "redis"}, "redis", true},
		{"grpc over http2", map[string]string{"rpc.system": "grpc", "http.request.method": "POST"}, "grpc", false},
		{"messaging", map[string]string{"messaging.system": "kafka"}, "kafka", false},
		{"http", map[string]string{"http.request.method": "GET"}, "http", false},
		{"old http convention", map[string]string{"http.method": "GET"}, "http", false},
		{"unknown", map[string]string{}, "", false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			protocol, terminal := protocolOf(tt.attrs)
			if protocol != tt.wantProtocol || terminal != tt.wantTerminal {
				t.Errorf("protocolOf = (%q, %v), want (%q, %v)", protocol, terminal, tt.wantProtocol, tt.wantTerminal)
			}
		})
	}
}

func TestPeerOf(t *testing.T) {
	tests := []struct {
		name     string
		attrs    map[string]string
		protocol string
		terminal bool
		want     string
	}{
		{"peer.service first", map[string]string{"server.address": "10.0.0.5", "peer.service": "payments"}, "http", false, "payments"},
		{"address", map[string]string{"server.address": "api.example.com"}, "http", false, "api.example.com"},
		{"database by system, not address", map[string]string{"server.address": "10.0.0.5"}, "postgresql", true, "postgresql"},
		{"database with peer.service", map[string]string{"peer.service": "orders-db"}, "postgresql", true, "orders-db"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := peerOf(tt.attrs, tt.protocol, tt.terminal); got != tt.want {
				t.Errorf("peerOf = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestDatabaseCallerIsTerminal(t *testing.T) {
	data := &tracepb.TracesData{ResourceSpans: []*tracepb.ResourceSpans{resourceSpans("orders",
		&tracepb.Span{
			TraceId: traceID,
			SpanId:  clientID,
			Kind:    tracepb.Span_SPAN_KIND_CLIENT,
			Attributes: []*commonpb.KeyValue{
				stringAttr("db.system.name", "postgresql"),
				stringAttr("server.address", "10.0.0.5"),
			},
		},
	)}}
	spans := SpansFromTraces(data)
	if len(spans) != 1 || !spans[0].Terminal || spans[0].Peer != "postgresql" {
		t.Errorf("spans = %+v, want one terminal span with peer postgresql", spans)
	}
}
