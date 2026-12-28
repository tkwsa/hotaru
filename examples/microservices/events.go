package main

import (
	"context"
	"math/rand/v2"
	"net/http"

	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/codes"
	"go.opentelemetry.io/otel/propagation"
	"go.opentelemetry.io/otel/trace"
)

const (
	eventsPath  = "/events"
	orderPlaced = "order.placed"
)

// subscribers each receive every published message.
var subscribers = []string{email, shipping}

// publish records a producer span for a message broker the example does not
// run, and hands the message to every subscriber without waiting for them.
func (s *service) publish(ctx context.Context, topic string) error {
	ctx, span := s.tel.tracer.Start(ctx, "send "+topic,
		trace.WithSpanKind(trace.SpanKindProducer),
		trace.WithAttributes(messagingAttributes(topic)...),
	)
	work(1, 5)
	span.End()
	for _, name := range subscribers {
		// The message outlives the request that published it.
		go s.deliver(context.WithoutCancel(ctx), name, topic)
	}
	return nil
}

// deliver stands in for the broker. It posts the message with an untraced
// client, so the only spans are the producer's and the consumers'. A
// subscriber that is not running misses the message; if all of them do, hotaru
// draws the topic itself as the callee after 10 seconds.
func (s *service) deliver(ctx context.Context, subscriber, topic string) {
	ctx, cancel := context.WithTimeout(ctx, s.tel.client.Timeout)
	defer cancel()
	url := "http://" + s.cfg.addr(subscriber) + eventsPath + "?topic=" + topic
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, nil)
	if err != nil {
		return
	}
	propagation.TraceContext{}.Inject(ctx, propagation.HeaderCarrier(req.Header))
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return
	}
	_ = res.Body.Close()
}

// consume handles one message in a consumer span whose parent is the
// producer span, and fails at the service's error rate.
func (s *service) consume(w http.ResponseWriter, r *http.Request) {
	topic := r.URL.Query().Get("topic")
	ctx := propagation.TraceContext{}.Extract(r.Context(), propagation.HeaderCarrier(r.Header))
	_, span := s.tel.tracer.Start(ctx, "process "+topic,
		trace.WithSpanKind(trace.SpanKindConsumer),
		trace.WithAttributes(messagingAttributes(topic)...),
	)
	defer span.End()
	work(5, 30)
	if rand.Float64() < s.cfg.errorRates[s.name] { //nolint:gosec // simulated failures, not security sensitive
		span.SetStatus(codes.Error, s.name+" failed (simulated)")
	}
	w.WriteHeader(http.StatusNoContent)
}

func messagingAttributes(topic string) []attribute.KeyValue {
	return []attribute.KeyValue{
		attribute.String("messaging.system", "kafka"),
		attribute.String("messaging.destination.name", topic),
	}
}
