package protocol

import (
	"testing"

	"github.com/tkwsa/hotaru/apps/server/internal/logs"
)

func TestEncodeLogsMatchesFixtureAndSchema(t *testing.T) {
	schema := compileSchema(t, "#/$defs/LogsResponse")
	store := logs.NewStore(1)
	store.Add(logs.Record{
		Time:     1765713600000,
		Service:  "order-service",
		Severity: logs.SeverityError,
		Body:     "payment declined",
		TraceID:  "4bf92f3577b34da6a3ce929d0e0e4736",
	})
	got, err := EncodeLogs(store, logs.Query{Service: "order-service"})
	if err != nil {
		t.Fatal(err)
	}
	assertSameJSON(t, got, readFixture(t, "logs-response.json"))
	validate(t, schema, got)

	disabled, err := EncodeLogs(logs.NewStore(0), logs.Query{})
	if err != nil {
		t.Fatal(err)
	}
	assertSameJSON(t, disabled, []byte(`{"enabled":false,"logs":[],"truncated":false}`))
	validate(t, schema, disabled)
}
