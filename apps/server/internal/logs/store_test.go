package logs

import (
	"strings"
	"testing"
	"unicode/utf8"
)

func bodies(records []Record) string {
	var all []string
	for _, r := range records {
		all = append(all, r.Body)
	}
	return strings.Join(all, " ")
}

func TestStoreFindsNewestFirst(t *testing.T) {
	s := NewStore(3)
	s.Add(Record{Body: "dropped", Service: "a", Time: 9})
	s.Add(Record{Body: "late", Service: " a ", Time: 1, TraceID: "t1"})
	s.Add(Record{Body: "other", Service: "b", Time: 2, TraceID: "t1"})
	s.Add(Record{Body: "new", Service: "a", Time: 3})
	for want, q := range map[string]Query{
		"new late":   {Service: "a"},
		"other late": {TraceID: "t1"},
		"late":       {Service: "a", TraceID: "t1"},
		"":           {Service: "c"},
	} {
		if got := bodies(s.Find(q)); got != want {
			t.Errorf("Find(%+v) = %q, want %q", q, got, want)
		}
	}
}

func TestStoreLimitsWhatItReturnsAndKeeps(t *testing.T) {
	s := NewStore(500)
	for range 300 {
		s.Add(Record{Body: strings.Repeat("あ", MaxBodyBytes)})
	}
	found := s.Find(Query{})
	if len(found) != maxFound || found[0].ID == found[1].ID {
		t.Errorf("found %d records with IDs %q, %q", len(found), found[0].ID, found[1].ID)
	}
	if body := found[0].Body; !utf8.ValidString(body) || len(body) > MaxBodyBytes+len("…") || !strings.HasSuffix(body, "あ…") {
		t.Errorf("body has %d bytes and ends in %q", len(body), body[len(body)-6:])
	}
}

func TestStoreOfNoCapacityKeepsNothing(t *testing.T) {
	s := NewStore(0)
	s.Add(Record{Body: "x"})
	if s.Enabled() || len(s.Find(Query{})) != 0 {
		t.Error("a store of capacity 0 kept a record")
	}
}
