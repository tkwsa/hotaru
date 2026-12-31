package server

import (
	"encoding/json"
	"net/http"
	"net/url"
	"testing"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
)

func getTraces(t *testing.T, s *Server, query string) protocol.TracesResponse {
	t.Helper()
	var got protocol.TracesResponse
	if err := json.Unmarshal(getOK(t, s, "/api/traces"+query, "").Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	return got
}

func TestListsTracesThatWereNeverPublished(t *testing.T) {
	s := New(Options{HistorySize: 10})
	for i, id := range []string{"first", "second", "third"} {
		recorded := call(id, "web", "api")
		recorded.TraceID = id
		recorded.StartedAt = int64(1000 + i)
		if err := s.Record(recorded); err != nil { // and no Publish
			t.Fatal(err)
		}
	}
	page := getTraces(t, s, "?service=api&limit=2")
	if !page.Enabled || len(page.Traces) != 2 || page.Traces[0].TraceID != "third" || page.Next == "" {
		t.Fatalf("first page = %+v, want the last 2 traces and a next page", page)
	}
	rest := getTraces(t, s, "?service=api&limit=2&before="+url.QueryEscape(page.Next))
	if len(rest.Traces) != 1 || rest.Traces[0].TraceID != "first" || rest.Next != "" {
		t.Errorf("second page = %+v, want the first trace and no next page", rest)
	}
	if none := getTraces(t, s, "?service=db"); none.Traces == nil || len(none.Traces) != 0 {
		t.Errorf("traces of an unknown service = %+v, want []", none.Traces)
	}
}

func TestListsTracesOfTheLastMilliseconds(t *testing.T) {
	s := New(Options{HistorySize: 10})
	for id, age := range map[string]time.Duration{"recent": time.Second, "old": time.Hour} {
		recorded := call(id, "web", "api")
		recorded.TraceID = id
		recorded.StartedAt = time.Now().Add(-age).UnixMilli()
		if err := s.Record(recorded); err != nil {
			t.Fatal(err)
		}
	}
	if got := getTraces(t, s, "?last=60000").Traces; len(got) != 1 || got[0].TraceID != "recent" {
		t.Errorf("traces of the last minute = %+v, want only the recent one", got)
	}
}

func TestTellsThatThereIsNoHistory(t *testing.T) {
	if got := getTraces(t, New(Options{}), ""); got.Enabled {
		t.Errorf("response = %+v, want enabled to be false", got)
	}
}

func TestRejectsInvalidTraceQueries(t *testing.T) {
	s := New(Options{HistorySize: 1})
	for _, query := range []string{
		"from=a", "to=a", "from=2&to=1", "from=1&to=1", "from=-1", "to=0", "failed=maybe",
		"last=0", "last=a", "last=1&from=1", "limit=0", "limit=-1", "limit=a", "before=1", "before=a.b", "before=1.",
	} {
		if code := get(t, s, "/api/traces?"+query, "").Code; code != http.StatusBadRequest {
			t.Errorf("GET /api/traces?%s = %d, want 400", query, code)
		}
	}
}
