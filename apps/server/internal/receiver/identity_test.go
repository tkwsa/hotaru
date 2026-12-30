package receiver

import (
	"testing"
	"time"

	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func TestServiceID(t *testing.T) {
	full := map[string]string{"service.name": "orders", "service.namespace": "shop", "deployment.environment.name": "staging"}
	old := map[string]string{"service.name": "orders", "k8s.namespace.name": "shop", "deployment.environment": "staging"}
	for name, test := range map[string]struct {
		by    []string
		attrs map[string]string
		want  string
	}{
		"name only":      {nil, full, "orders"},
		"environment":    {[]string{"environment"}, full, "staging/orders"},
		"both":           {[]string{"namespace", "environment"}, full, "staging/shop/orders"},
		"other names":    {[]string{"namespace", "environment"}, old, "staging/shop/orders"},
		"not reported":   {[]string{"namespace", "environment"}, map[string]string{"service.name": "orders"}, "orders"},
		"no name at all": {[]string{"environment"}, map[string]string{"deployment.environment": "staging"}, "staging/unknown_service"},
	} {
		t.Run(name, func(t *testing.T) {
			identity, err := ParseIdentity(test.by)
			if err != nil {
				t.Fatal(err)
			}
			if got := identity.serviceID(test.attrs); got != test.want {
				t.Errorf("serviceID() = %q, want %q", got, test.want)
			}
		})
	}
	if _, err := ParseIdentity([]string{"env"}); err == nil {
		t.Error("ParseIdentity accepts an unknown name")
	}
}

func inEnvironment(rs *tracepb.ResourceSpans, environment string) *tracepb.ResourceSpans {
	rs.Resource.Attributes = append(rs.Resource.Attributes, stringAttr("deployment.environment.name", environment))
	return rs
}

func TestSplitServicesPairWithinATrace(t *testing.T) {
	data := &tracepb.TracesData{ResourceSpans: []*tracepb.ResourceSpans{
		inEnvironment(resourceSpans("web", &tracepb.Span{TraceId: traceID, SpanId: clientID, Kind: tracepb.Span_SPAN_KIND_CLIENT}), "staging"),
		inEnvironment(resourceSpans("orders", &tracepb.Span{TraceId: traceID, SpanId: serverID, ParentSpanId: clientID, Kind: tracepb.Span_SPAN_KIND_SERVER}), "staging"),
	}}
	a := NewAssembler(time.Minute, 10)
	events := a.Add(time.Now(), SpansFromTraces(data, Identity{Environment: true})...)
	if len(events) != 1 || events[0].Source != "staging/web" || events[0].Target != "staging/orders" {
		t.Errorf("events = %+v, want one from staging/web to staging/orders", events)
	}
}

func TestPeerOfASplitService(t *testing.T) {
	a := NewAssembler(time.Minute, 10)
	now := time.Now()
	caller := Span{TraceID: "t", SpanID: "1", Side: SideCaller, Terminal: true, Service: "staging/web", ServiceName: "web", PeerKind: event.KindUnreported}
	a.Add(now, Span{TraceID: "t", SpanID: "0", Side: SideInternal, Service: "staging/orders", ServiceName: "orders"})

	caller.Peer = "orders"
	if got := a.Add(now, caller); len(got) != 1 || got[0].Target != "orders" || got[0].TargetKind != event.KindService {
		t.Errorf("events = %+v, want a call to orders, which reports", got)
	}
	caller.SpanID, caller.Peer = "2", "web"
	if got := a.Add(now, caller); len(got) != 0 {
		t.Errorf("events = %+v, want none for a call to itself", got)
	}
}
