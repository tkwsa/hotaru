package receiver

import (
	"net/http"
	"slices"
	"testing"
	"time"

	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"
	"google.golang.org/protobuf/proto"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func producerSpan() Span {
	s := callerSpan()
	s.FanOut = true
	s.Peer = "orders-topic"
	return s
}

func consumerSpan(service, spanID string) Span {
	s := calleeSpan()
	s.Service, s.SpanID = service, spanID
	return s
}

func addAll(a *Assembler, spans ...Span) []event.CommunicationEvent {
	var events []event.CommunicationEvent
	for _, s := range spans {
		events = append(events, a.Add(arrival, s)...)
	}
	return events
}

func targets(events []event.CommunicationEvent) []string {
	var names []string
	for _, e := range events {
		names = append(names, e.Target)
	}
	slices.Sort(names)
	return names
}

func TestAssemblerDrawsEveryConsumer(t *testing.T) {
	producer := producerSpan()
	email, stock := consumerSpan("email", "s1"), consumerSpan("stock", "s2")
	orders := map[string][]Span{
		"producer first":  {producer, email, stock},
		"producer middle": {email, producer, stock},
		"producer last":   {email, stock, producer},
	}
	for name, spans := range orders {
		t.Run(name, func(t *testing.T) {
			a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
			got := addAll(a, spans...)
			if want := []string{"email", "stock"}; !slices.Equal(targets(got), want) {
				t.Fatalf("targets = %v, want %v", targets(got), want)
			}
			if got[0].ID == got[1].ID {
				t.Errorf("both events have the ID %q", got[0].ID)
			}
			if a.Pending() != 1 {
				t.Errorf("pending = %d, want only the producer", a.Pending())
			}
			if expired := a.Expire(arrival.Add(DefaultPairTimeout)); len(expired) != 0 || a.Pending() != 0 {
				t.Errorf("Expire = %+v with %d pending, want nothing left", expired, a.Pending())
			}
		})
	}
}

func TestAssemblerDrawsAConsumingServiceOnce(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
	got := addAll(a, consumerSpan("email", "s1"), producerSpan(), consumerSpan("email", "s2"))
	if len(got) != 1 {
		t.Errorf("events = %+v, want one", got)
	}
}

func TestAssemblerIgnoresAResentProducer(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
	producer, email := producerSpan(), consumerSpan("email", "s1")
	if got := addAll(a, producer, email, producer, email); len(got) != 1 {
		t.Errorf("events = %+v, want one", got)
	}
	if got := a.Expire(arrival.Add(DefaultPairTimeout)); len(got) != 0 {
		t.Errorf("expired events = %+v, want none", got)
	}
}

func TestAssemblerHoldsAProducerInItsConsumersRoom(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, 2)
	got := addAll(a, consumerSpan("email", "s1"), consumerSpan("stock", "s2"), producerSpan(), consumerSpan("audit", "s3"))
	if want := []string{"audit", "email", "stock"}; !slices.Equal(targets(got), want) {
		t.Errorf("targets = %v, want %v", targets(got), want)
	}
}

func TestAssemblerExpiresProducerWithoutConsumers(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
	a.Add(arrival, producerSpan())
	got := a.Expire(arrival.Add(DefaultPairTimeout))
	if want := []string{"orders-topic"}; !slices.Equal(targets(got), want) {
		t.Errorf("targets = %v, want %v", targets(got), want)
	}
}

func TestAssemblerPairsAClientWithOneCallee(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
	got := addAll(a, consumerSpan("email", "s1"), consumerSpan("stock", "s2"), callerSpan())
	if want := []string{"email"}; !slices.Equal(targets(got), want) {
		t.Errorf("targets = %v, want %v", targets(got), want)
	}
	if a.Pending() != 0 {
		t.Errorf("pending = %d, want 0", a.Pending())
	}
}

func TestAssemblerCountsEachWaitingConsumer(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, 2)
	a.Add(arrival, consumerSpan("email", "s1"))
	a.Add(arrival.Add(time.Second), consumerSpan("stock", "s2"))
	a.Add(arrival.Add(time.Second), consumerSpan("audit", "s3"))
	if a.Pending() != 2 || a.TakeOverflow() != 1 {
		t.Errorf("pending = %d, want 2 and one overflow", a.Pending())
	}
	a.Expire(arrival.Add(DefaultPairTimeout))
	if a.Pending() != 1 {
		t.Errorf("pending = %d after the first expired, want 1", a.Pending())
	}
	if got := targets(a.Add(arrival.Add(DefaultPairTimeout), producerSpan())); !slices.Equal(got, []string{"stock"}) {
		t.Errorf("targets = %v, want the consumer still waiting", got)
	}
}

func TestReceiverPublishesEveryConsumer(t *testing.T) {
	consumer := func(spanID string) *tracepb.Span {
		return &tracepb.Span{
			TraceId: traceID, SpanId: []byte(spanID), ParentSpanId: clientID, Kind: tracepb.Span_SPAN_KIND_CONSUMER,
		}
	}
	body, err := proto.Marshal(&tracepb.TracesData{ResourceSpans: []*tracepb.ResourceSpans{
		resourceSpans("orders", &tracepb.Span{TraceId: traceID, SpanId: clientID, Kind: tracepb.Span_SPAN_KIND_PRODUCER}),
		resourceSpans("email", consumer("consume1")),
		resourceSpans("stock", consumer("consume2")),
	}})
	if err != nil {
		t.Fatal(err)
	}

	var rec recorder
	r := New(Options{Publish: rec.publish})
	if res := postTraces(t, r.Handler(), "application/x-protobuf", "", body); res.Code != http.StatusOK {
		t.Fatalf("status = %d, body %q", res.Code, res.Body.String())
	}
	if want := []string{"email", "stock"}; !slices.Equal(targets(rec.events), want) {
		t.Errorf("targets = %v, want %v", targets(rec.events), want)
	}
}
