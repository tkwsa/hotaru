package protocol

import (
	"testing"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/history"
)

func TestEncodeTimelineMatchesFixtureAndSchema(t *testing.T) {
	got, err := EncodeTimeline(history.Timeline{
		From:         1765713600000,
		To:           1765713660000,
		SettledTo:    1765713640000,
		RecordedFrom: 1765713500000,
		Dropped:      true,
		Usage:        history.Usage{Count: 3, Capacity: 3, DroppedCount: 2, LastRecordedAt: 1765713650000},
		Buckets:      []history.Bucket{{Count: 3, Errors: 1}, {}},
	})
	if err != nil {
		t.Fatal(err)
	}
	assertSameJSON(t, got, readFixture(t, "timeline-response.json"))
	validate(t, compileSchema(t, "#/$defs/TimelineResponse"), got)
}

func TestEncodeEventsMatchesFixtureAndSchema(t *testing.T) {
	schema := compileSchema(t, "#/$defs/EventsResponse")
	got, err := EncodeEvents(history.Window{Events: []event.CommunicationEvent{failedOrder}, To: 1765713610000})
	if err != nil {
		t.Fatal(err)
	}
	assertSameJSON(t, got, readFixture(t, "events-response.json"))
	validate(t, schema, got)

	empty, err := EncodeEvents(history.NewStore(1).Window(0, 1))
	if err != nil {
		t.Fatal(err)
	}
	validate(t, schema, empty)
}
