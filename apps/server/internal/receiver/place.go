package receiver

import (
	"cmp"
	"strings"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// placeOf reads where a service runs from its resource attributes, or returns
// nil if they do not tell.
func placeOf(attrs map[string]string) *event.Place {
	place := event.Place{
		Instance: firstOf(attrs, "k8s.pod.name", "container.name", "service.instance.id"),
		// In a pod, host.name is usually the name of the pod.
		Host: firstOf(attrs, "k8s.node.name", "host.name"),
	}
	if place.Host == place.Instance {
		place.Host = ""
	}
	if place == (event.Place{}) {
		return nil
	}
	return &place
}

func firstOf(attrs map[string]string, keys ...string) string {
	var value string
	for _, key := range keys {
		value = cmp.Or(value, strings.TrimSpace(attrs[key]))
	}
	return value
}
