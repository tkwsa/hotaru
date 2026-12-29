package receiver

import (
	"bytes"
	"compress/gzip"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"

	commonpb "go.opentelemetry.io/proto/otlp/common/v1"
	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"
	"google.golang.org/protobuf/proto"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

type recorder struct {
	mu     sync.Mutex
	events []event.CommunicationEvent
}

func (r *recorder) publish(e event.CommunicationEvent) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.events = append(r.events, e)
	return nil
}

// callPair is one HTTP call from orders to payments as two services would
// export it.
func callPair(t *testing.T) []byte {
	t.Helper()
	data := &tracepb.TracesData{ResourceSpans: []*tracepb.ResourceSpans{
		resourceSpans("orders", &tracepb.Span{
			TraceId: traceID, SpanId: clientID, Kind: tracepb.Span_SPAN_KIND_CLIENT,
			Attributes: []*commonpb.KeyValue{stringAttr("http.request.method", "POST")},
		}),
		resourceSpans("payments", &tracepb.Span{
			TraceId: traceID, SpanId: serverID, ParentSpanId: clientID, Kind: tracepb.Span_SPAN_KIND_SERVER,
			Attributes: []*commonpb.KeyValue{stringAttr("http.request.method", "POST"), stringAttr("http.route", "/charge")},
			Status:     &tracepb.Status{Code: tracepb.Status_STATUS_CODE_ERROR},
		}),
	}}
	body, err := proto.Marshal(data)
	if err != nil {
		t.Fatal(err)
	}
	return body
}

func gzipped(t *testing.T, body []byte) []byte {
	t.Helper()
	var buf bytes.Buffer
	gz := gzip.NewWriter(&buf)
	if _, err := gz.Write(body); err != nil {
		t.Fatal(err)
	}
	if err := gz.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func postTraces(t *testing.T, handler http.Handler, contentType, encoding string, body []byte, path ...string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequestWithContext(t.Context(), http.MethodPost, append(path, TracesPath)[0], bytes.NewReader(body))
	req.Header.Set("Content-Type", contentType)
	if encoding != "" {
		req.Header.Set("Content-Encoding", encoding)
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func TestReceiverPublishesPairedSpans(t *testing.T) {
	tests := []struct {
		name     string
		encoding string
		body     func(t *testing.T) []byte
	}{
		{"plain", "", callPair},
		{"gzip", "gzip", func(t *testing.T) []byte { return gzipped(t, callPair(t)) }},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var rec recorder
			r := New(Options{Publish: rec.publish})
			res := postTraces(t, r.Handler(), "application/x-protobuf", tt.encoding, tt.body(t))

			if res.Code != http.StatusOK {
				t.Fatalf("status = %d, body %q", res.Code, res.Body.String())
			}
			if got := res.Header().Get("Content-Type"); got != "application/x-protobuf" {
				t.Errorf("response Content-Type = %q", got)
			}
			if len(rec.events) != 1 {
				t.Fatalf("published %d events, want 1", len(rec.events))
			}
			e := rec.events[0]
			if e.Source != "orders" || e.Target != "payments" || e.Operation != "POST /charge" || e.Status != event.StatusError {
				t.Errorf("event = %+v", e)
			}
		})
	}
}

func TestReceiverRejectsBadRequests(t *testing.T) {
	tests := []struct {
		name        string
		contentType string
		encoding    string
		body        []byte
		want        int
	}{
		{"text", "text/plain", "", []byte("{}"), http.StatusUnsupportedMediaType},
		{"broken json", "application/json", "", []byte("{"), http.StatusBadRequest},
		{"json with an ID that is not hex", "application/json", "", []byte(`{"resourceSpans":[{"scopeSpans":[{"spans":[{"traceId":"zzzz"}]}]}]}`), http.StatusBadRequest},
		{"unknown encoding", "application/x-protobuf", "br", []byte{}, http.StatusUnsupportedMediaType},
		{"broken gzip", "application/x-protobuf", "gzip", []byte("not gzip"), http.StatusBadRequest},
		{"broken protobuf", "application/x-protobuf", "", []byte{0xff, 0xff, 0xff}, http.StatusBadRequest},
		{"too large", "application/x-protobuf", "gzip", gzipped(t, make([]byte, maxBodyBytes+1)), http.StatusRequestEntityTooLarge},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var rec recorder
			r := New(Options{Publish: rec.publish})
			res := postTraces(t, r.Handler(), tt.contentType, tt.encoding, tt.body)
			if res.Code != tt.want {
				t.Errorf("status = %d, want %d (body %q)", res.Code, tt.want, res.Body.String())
			}
			if len(rec.events) != 0 {
				t.Errorf("published %d events from a rejected request", len(rec.events))
			}
		})
	}
}
