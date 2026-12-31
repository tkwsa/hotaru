package protocol

import (
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/history"
)

func TestEncodeTracesMatchesFixtureAndSchema(t *testing.T) {
	schema := compileSchema(t, "#/$defs/TracesResponse")
	store := history.NewStore(2)
	older := failedOrder
	older.TraceID = "0af7651916cd43dd8448eb211c80319c"
	older.StartedAt--
	// The first call is replaced, so that the record starts at the second.
	recordedAt := time.UnixMilli(1765713500000)
	store.Add(older, recordedAt.Add(-time.Second))
	store.Add(older, recordedAt)
	store.Add(failedOrder, recordedAt.Add(time.Second))

	got, err := EncodeTraces(t.Context(), store, history.TraceQuery{Limit: 1})
	if err != nil {
		t.Fatal(err)
	}
	assertSameJSON(t, got, readFixture(t, "traces-response.json"))
	validate(t, schema, got)

	disabled, err := EncodeTraces(t.Context(), history.NewStore(0), history.TraceQuery{})
	if err != nil {
		t.Fatal(err)
	}
	validate(t, schema, disabled)
}

func TestParseTraceCursorReadsNext(t *testing.T) {
	got, err := ParseTraceCursor("1765713600000.4bf92f3577b34da6a3ce929d0e0e4736")
	want := history.TraceCursor{StartedAt: 1765713600000, TraceID: "4bf92f3577b34da6a3ce929d0e0e4736"}
	if err != nil || *got != want {
		t.Errorf("ParseTraceCursor = %+v, %v, want %+v", got, err, want)
	}
}
