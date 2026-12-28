package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	sdktrace "go.opentelemetry.io/otel/sdk/trace"
	"go.opentelemetry.io/otel/sdk/trace/tracetest"
	"go.opentelemetry.io/otel/trace"
)

func TestPublishReachesEverySubscriber(t *testing.T) {
	recorder := tracetest.NewSpanRecorder()
	provider := sdktrace.NewTracerProvider(sdktrace.WithSpanProcessor(recorder))
	tel := &telemetry{tracer: provider.Tracer("test"), client: &http.Client{Timeout: 5 * time.Second}}
	cfg := config{addrs: map[string]*string{}}
	for _, name := range subscribers {
		handler, err := newService(name, tel, cfg).handler()
		if err != nil {
			t.Fatal(err)
		}
		server := httptest.NewServer(handler)
		defer server.Close()
		addr := strings.TrimPrefix(server.URL, "http://")
		cfg.addrs[name] = &addr
	}

	if err := newService(orders, tel, cfg).publish(t.Context(), orderPlaced); err != nil {
		t.Fatal(err)
	}

	want := 1 + len(subscribers)
	for deadline := time.Now().Add(5 * time.Second); len(recorder.Ended()) < want && time.Now().Before(deadline); {
		time.Sleep(5 * time.Millisecond)
	}
	spans := recorder.Ended()
	if len(spans) != want {
		t.Fatalf("%d spans ended, want %d", len(spans), want)
	}
	producer := spans[0]
	if producer.SpanKind() != trace.SpanKindProducer {
		t.Fatalf("first span is %v, want the producer", producer.SpanKind())
	}
	for _, consumer := range spans[1:] {
		if consumer.SpanKind() != trace.SpanKindConsumer || consumer.Parent().SpanID() != producer.SpanContext().SpanID() {
			t.Errorf("span %q: kind %v, parent %v; want a consumer under the producer",
				consumer.Name(), consumer.SpanKind(), consumer.Parent().SpanID())
		}
	}
}
