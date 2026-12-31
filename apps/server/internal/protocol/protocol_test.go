package protocol

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/santhosh-tekuri/jsonschema/v6"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/failures"
	"github.com/tkwsa/hotaru/apps/server/internal/topology"
	"github.com/tkwsa/hotaru/apps/server/internal/traffic"
)

// The fixtures are shared with the TypeScript tests in apps/web, so these
// tests pin the Go encoding to the same wire format.
var schemasDir = filepath.Join("..", "..", "..", "..", "schemas")

func compileSchema(t *testing.T, fragment string) *jsonschema.Schema {
	t.Helper()
	schema, err := jsonschema.NewCompiler().Compile(filepath.Join(schemasDir, "server-message.schema.json") + fragment)
	if err != nil {
		t.Fatalf("compile schema: %v", err)
	}
	return schema
}

func readFixture(t *testing.T, name string) []byte {
	t.Helper()
	data, err := os.ReadFile(filepath.Join(schemasDir, "fixtures", name))
	if err != nil {
		t.Fatalf("read fixture: %v", err)
	}
	return data
}

func assertSameJSON(t *testing.T, got, want []byte) {
	t.Helper()
	var gotValue, wantValue any
	if err := json.Unmarshal(got, &gotValue); err != nil {
		t.Fatalf("decode encoded message: %v", err)
	}
	if err := json.Unmarshal(want, &wantValue); err != nil {
		t.Fatalf("decode fixture: %v", err)
	}
	gotCanonical, _ := json.Marshal(gotValue)
	wantCanonical, _ := json.Marshal(wantValue)
	if !bytes.Equal(gotCanonical, wantCanonical) {
		t.Errorf("encoded = %s\nfixture = %s", gotCanonical, wantCanonical)
	}
}

func validate(t *testing.T, schema *jsonschema.Schema, data []byte) {
	t.Helper()
	value, err := jsonschema.UnmarshalJSON(bytes.NewReader(data))
	if err != nil {
		t.Fatalf("decode message: %v", err)
	}
	if err := schema.Validate(value); err != nil {
		t.Errorf("message does not match the schema: %v", err)
	}
}

func TestEncodeSnapshotMatchesFixtureAndSchema(t *testing.T) {
	got, err := EncodeSnapshot(topology.Topology{
		Nodes: []topology.Node{
			{ID: "api-gateway", Label: "api-gateway"},
			{ID: "order-service", Label: "order-service"},
			{ID: "postgresql", Label: "postgresql", Kind: event.KindDatabase},
		},
		Edges: []topology.Edge{
			{Source: "api-gateway", Target: "order-service"},
			{Source: "order-service", Target: "postgresql"},
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	assertSameJSON(t, got, readFixture(t, "snapshot-message.json"))
	validate(t, compileSchema(t, ""), got)
}

var failedOrder = event.CommunicationEvent{
	ID:           "event-1",
	TraceID:      "4bf92f3577b34da6a3ce929d0e0e4736",
	SpanID:       "00f067aa0ba902b7",
	ParentSpanID: "b7ad6b7169203331",
	CalleeSpanID: "53995c3f42cd8ad8",
	Source:       "api-gateway",
	Target:       "order-service",
	SourcePlace:  &event.Place{Instance: "gateway-5c4b-def34", Host: "node-b"},
	TargetPlace:  &event.Place{Instance: "order-7d9f-abc12", Host: "node-a"},
	Protocol:     "http",
	Operation:    "POST /orders",
	StartedAt:    1765713600000,
	DurationMs:   12.5,
	Status:       event.StatusError,
}

func TestEncodeEventMatchesFixtureAndSchema(t *testing.T) {
	got, err := EncodeEvent(failedOrder)
	if err != nil {
		t.Fatal(err)
	}
	assertSameJSON(t, got, readFixture(t, "event-message.json"))
	validate(t, compileSchema(t, ""), got)
}

func TestEncodeEventWithKindMatchesSchema(t *testing.T) {
	for _, kind := range []event.Kind{event.KindDatabase, event.KindCache, event.KindMessaging, event.KindUnreported} {
		call := failedOrder
		call.TargetKind = kind
		got, err := EncodeEvent(call)
		if err != nil {
			t.Fatal(err)
		}
		validate(t, compileSchema(t, ""), got)
	}
}

func TestEncodeStatsMatchesFixtureAndSchema(t *testing.T) {
	counter := traffic.NewCounter()
	ok := failedOrder
	ok.Status, ok.DurationMs = event.StatusOK, 30
	counter.Add(ok)
	counter.Add(failedOrder)
	counter.Add(event.CommunicationEvent{
		Source: "order-service", Target: "postgresql", TargetKind: event.KindDatabase, Protocol: "postgresql",
		Operation: "SELECT", DurationMs: 2, Status: event.StatusOK,
	})
	counter.HoldBack()
	got, err := EncodeStats(counter.Take(), []failures.Service{{
		Service: "order-service", FailureCount: 6, Estimated: true, CallCount: 20, Since: 1765713600000,
		TraceID: failedOrder.TraceID, Affected: []string{"api-gateway"},
		Routes: []topology.Edge{{Source: "api-gateway", Target: "order-service"}},
	}})
	if err != nil {
		t.Fatal(err)
	}
	assertSameJSON(t, got, readFixture(t, "stats-message.json"))
	validate(t, compileSchema(t, ""), got)

	empty, err := EncodeStats(counter.Take(), failures.NewWindow(0).Read(time.Now()))
	if err != nil {
		t.Fatal(err)
	}
	validate(t, compileSchema(t, ""), empty)
}

func TestEncodeTraceMatchesFixtureAndSchema(t *testing.T) {
	schema := compileSchema(t, "#/$defs/TraceResponse")
	got, err := EncodeTrace([]event.CommunicationEvent{failedOrder})
	if err != nil {
		t.Fatal(err)
	}
	assertSameJSON(t, got, readFixture(t, "trace-response.json"))
	validate(t, schema, got)

	empty, err := EncodeTrace(nil)
	if err != nil {
		t.Fatal(err)
	}
	validate(t, schema, empty)
}

func TestEmptySnapshotMatchesSchema(t *testing.T) {
	got, err := EncodeSnapshot(topology.NewManager().Snapshot(time.Now()))
	if err != nil {
		t.Fatal(err)
	}
	validate(t, compileSchema(t, ""), got)
}

func TestSchemaRejectsMalformedMessages(t *testing.T) {
	schema := compileSchema(t, "")
	for name, raw := range map[string]string{
		"unknown type":       `{"type":"hello"}`,
		"event w/o status":   `{"type":"event","event":{"id":"1","traceId":"","spanId":"","source":"a","target":"b","protocol":"","operation":"","startedAt":0,"durationMs":0}}`,
		"extra snapshot key": `{"type":"snapshot","topology":{"nodes":[],"edges":[]},"x":1}`,
	} {
		t.Run(name, func(t *testing.T) {
			value, err := jsonschema.UnmarshalJSON(bytes.NewReader([]byte(raw)))
			if err != nil {
				t.Fatal(err)
			}
			if schema.Validate(value) == nil {
				t.Error("Validate() = nil, want an error")
			}
		})
	}
}
