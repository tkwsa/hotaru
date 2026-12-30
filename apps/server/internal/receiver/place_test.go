package receiver

import (
	"testing"
	"time"

	commonpb "go.opentelemetry.io/proto/otlp/common/v1"
	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func TestPlaceOf(t *testing.T) {
	for name, tt := range map[string]struct {
		attrs map[string]string
		want  event.Place
	}{
		"nothing":        {map[string]string{"service.name": "orders"}, event.Place{}},
		"only blanks":    {map[string]string{"host.name": " "}, event.Place{}},
		"host":           {map[string]string{"host.name": "vm-1"}, event.Place{Host: "vm-1"}},
		"process":        {map[string]string{"host.name": "vm-1", "service.instance.id": "8080"}, event.Place{Instance: "8080", Host: "vm-1"}},
		"container":      {map[string]string{"container.name": "orders-1", "service.instance.id": "uuid"}, event.Place{Instance: "orders-1"}},
		"pod":            {map[string]string{"k8s.pod.name": "orders-abc", "k8s.node.name": "node-a", "host.name": "orders-abc", "service.instance.id": "uuid"}, event.Place{Instance: "orders-abc", Host: "node-a"}},
		"pod, node lost": {map[string]string{"k8s.pod.name": "orders-abc", "host.name": "orders-abc"}, event.Place{Instance: "orders-abc"}},
	} {
		t.Run(name, func(t *testing.T) {
			var got event.Place
			if place := placeOf(tt.attrs); place != nil {
				got = *place
			}
			if got != tt.want {
				t.Errorf("placeOf(%v) = %+v, want %+v", tt.attrs, got, tt.want)
			}
		})
	}
}

func TestEventTellsWhereBothEndsRun(t *testing.T) {
	caller := resourceSpans("orders", &tracepb.Span{TraceId: traceID, SpanId: clientID, Kind: tracepb.Span_SPAN_KIND_CLIENT})
	callee := resourceSpans("payments", &tracepb.Span{TraceId: traceID, SpanId: serverID, ParentSpanId: clientID, Kind: tracepb.Span_SPAN_KIND_SERVER})
	caller.Resource.Attributes = append(caller.Resource.Attributes, stringAttr("host.name", "vm-1"))
	callee.Resource.Attributes = append(callee.Resource.Attributes, []*commonpb.KeyValue{stringAttr("host.name", "vm-2")}...)

	a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
	events := a.Add(time.Now(), SpansFromTraces(&tracepb.TracesData{ResourceSpans: []*tracepb.ResourceSpans{caller, callee}}, Identity{})...)
	if len(events) != 1 || events[0].SourcePlace == nil || events[0].TargetPlace == nil {
		t.Fatalf("events = %+v, want one with both places", events)
	}
	if source, target := *events[0].SourcePlace, *events[0].TargetPlace; source.Host != "vm-1" || target.Host != "vm-2" {
		t.Errorf("made on %+v and handled on %+v, want vm-1 and vm-2", source, target)
	}
}
