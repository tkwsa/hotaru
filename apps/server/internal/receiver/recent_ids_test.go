package receiver

import (
	"testing"
	"time"
)

func TestRecentIDsRememberForTheWindow(t *testing.T) {
	c := newRecentIDs(time.Minute, 10)
	c.add("a", arrival)
	c.add("b", arrival.Add(59*time.Second))
	c.add("c", arrival.Add(time.Minute))
	if !c.has("a") || !c.has("b") || !c.has("c") {
		t.Error("forgot a call within the window")
	}
	c.add("d", arrival.Add(2*time.Minute))
	if c.has("a") || c.has("b") || !c.has("c") {
		t.Error("want only the calls of the last two windows")
	}
}

func TestRecentIDsForgetAfterASilence(t *testing.T) {
	c := newRecentIDs(time.Minute, 10)
	c.add("a", arrival)
	c.add("b", arrival.Add(time.Hour))
	if c.has("a") || !c.has("b") {
		t.Error("want only the ID added after the silence")
	}
}

func TestRecentIDsAreBounded(t *testing.T) {
	c := newRecentIDs(time.Minute, 2)
	for _, id := range []string{"a", "b", "c", "d", "e"} {
		c.add(id, arrival)
	}
	if len(c.current)+len(c.previous) > 4 {
		t.Errorf("holds %d calls, want at most 4", len(c.current)+len(c.previous))
	}
	if c.has("a") || !c.has("d") || !c.has("e") {
		t.Error("want the newest calls")
	}
}
