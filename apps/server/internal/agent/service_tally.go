package agent

import (
	"cmp"
	"maps"
	"slices"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// maxPlaces bounds the places listed for one service.
const maxPlaces = 10

type serviceTally map[string]*serviceCounter

type serviceCounter struct {
	counts
	totalMs, maxMs float64
	callers        map[string]bool
	places         map[event.Place]*counts
}

func (t serviceTally) of(service string) *serviceCounter {
	c := t[service]
	if c == nil {
		c = &serviceCounter{callers: map[string]bool{}, places: map[event.Place]*counts{}}
		t[service] = c
	}
	return c
}

func (t serviceTally) add(e *event.CommunicationEvent) {
	t.of(e.Source)
	c := t.of(e.Target)
	c.add(e)
	c.totalMs += e.DurationMs
	c.maxMs = max(c.maxMs, e.DurationMs)
	c.callers[e.Source] = true
	if e.TargetPlace == nil {
		return
	}
	if c.places[*e.TargetPlace] == nil {
		c.places[*e.TargetPlace] = &counts{}
	}
	c.places[*e.TargetPlace].add(e)
}

func (t serviceTally) stats() []serviceStats {
	all := make([]serviceStats, 0, len(t))
	for service, c := range t {
		s := serviceStats{
			Service: service,
			counts:  c.counts,
			MaxMs:   c.maxMs,
			Callers: slices.AppendSeq([]string{}, maps.Keys(c.callers)),
			Places:  c.placeStats(),
		}
		if c.Calls > 0 {
			errorRate, averageMs := float64(c.Errors)/float64(c.Calls), c.totalMs/float64(c.Calls)
			s.ErrorRate, s.AverageMs = &errorRate, &averageMs
		}
		slices.Sort(s.Callers)
		all = append(all, s)
	}
	slices.SortFunc(all, compareServices)
	return all
}

func (c *serviceCounter) placeStats() []placeStats {
	places := make([]placeStats, 0, len(c.places))
	for place, n := range c.places {
		places = append(places, placeStats{Place: place, counts: *n})
	}
	slices.SortFunc(places, comparePlaces)
	return places[:min(len(places), maxPlaces)]
}

func compareServices(a, b serviceStats) int {
	return cmp.Or(cmp.Compare(b.Errors, a.Errors), cmp.Compare(a.Service, b.Service))
}

func comparePlaces(a, b placeStats) int {
	return cmp.Or(cmp.Compare(b.Errors, a.Errors), cmp.Compare(a.Instance, b.Instance), cmp.Compare(a.Host, b.Host))
}
