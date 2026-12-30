package receiver

import (
	"testing"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func TestPeerKindOf(t *testing.T) {
	tests := []struct {
		name  string
		attrs map[string]string
		want  event.Kind
	}{
		{"database", map[string]string{"db.system.name": "postgresql"}, event.KindDatabase},
		{"cache", map[string]string{"db.system": "redis"}, event.KindCache},
		{"messaging", map[string]string{"messaging.system": "kafka"}, event.KindMessaging},
		{"http", map[string]string{"http.request.method": "GET"}, event.KindUnreported},
		{"named like a database", map[string]string{"peer.service": "postgres"}, event.KindUnreported},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			protocol, terminal := protocolOf(tt.attrs)
			if got := peerKindOf(tt.attrs, protocol, terminal); got != tt.want {
				t.Errorf("peerKindOf() = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestOnlyACalleeWithoutSpansHasAKind(t *testing.T) {
	caller := Span{Service: "api", Peer: "payments", PeerKind: event.KindUnreported}
	if got := peerEvent(caller); len(got) != 1 || got[0].TargetKind != event.KindUnreported {
		t.Errorf("peerEvent() = %+v, want one unreported target", got)
	}
	if got := pairEvent(caller, Span{Service: "payments"}); len(got) != 1 || got[0].TargetKind != event.KindService {
		t.Errorf("pairEvent() = %+v, want one service", got)
	}
}

func TestAServiceThatReportsIsNeverUnreported(t *testing.T) {
	a := NewAssembler(DefaultPairTimeout, DefaultMaxPending)
	caller := callerSpan()
	caller.Peer, caller.PeerKind = "payments", event.KindUnreported
	a.Add(arrival, caller)
	// Its span lost the parent on the way, so it cannot be paired.
	a.Add(arrival, Span{TraceID: "t2", SpanID: "s2", Side: SideCallee, Service: "payments"})
	got := a.Expire(arrival.Add(DefaultPairTimeout))
	if len(got) != 1 || got[0].Target != "payments" || got[0].TargetKind != event.KindService {
		t.Errorf("Expire() = %+v, want one call to a service", got)
	}
}
