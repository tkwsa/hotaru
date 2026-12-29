package receiver

import (
	"net/http"
	"testing"
)

// callPairJSON is callPair as OTLP/JSON, with a field this version of OTLP
// does not have.
const callPairJSON = `{"resourceSpans":[
  {"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"orders"}}]},
   "scopeSpans":[{"spans":[{"traceId":"0102030405060708090a0b0c0d0e0f10","spanId":"C100000000000001","parentSpanId":"",
     "kind":3,"startTimeUnixNano":"1765789200000000000","endTimeUnixNano":"1765789200012000000","someNewField":1}]}]},
  {"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"payments"}}]},
   "scopeSpans":[{"spans":[{"traceId":"0102030405060708090a0b0c0d0e0f10","spanId":"5e00000000000001","parentSpanId":"c100000000000001",
     "kind":2,"status":{"code":2}}]}]}]}`

func TestReceiverAcceptsJSON(t *testing.T) {
	var rec recorder
	r := New(Options{Publish: rec.publish})
	res := postTraces(t, r.Handler(), "application/json; charset=utf-8", "", []byte(callPairJSON))
	if res.Code != http.StatusOK || res.Body.String() != "{}" || res.Header().Get("Content-Type") != "application/json" {
		t.Fatalf("response = %d %q %v", res.Code, res.Body.String(), res.Header())
	}
	if len(rec.events) != 1 {
		t.Fatalf("published %d events, want 1", len(rec.events))
	}
	e := rec.events[0]
	if e.TraceID != traceIDHex || e.SpanID != clientIDHex || e.CalleeSpanID != "5e00000000000001" ||
		e.Source != "orders" || e.Target != "payments" || e.DurationMs != 12 || e.Status != "error" {
		t.Errorf("event = %+v", e)
	}
}
