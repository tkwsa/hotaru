package receiver

import (
	"cmp"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// peerOf names the callee. A database is named after its system (the
// protocol), not its address, so that one database reached by host name and
// by IP stays one node.
func peerOf(attrs map[string]string, protocol string, terminal bool) string {
	if terminal {
		return cmp.Or(attrs["peer.service"], protocol)
	}
	return cmp.Or(
		attrs["peer.service"],
		attrs["messaging.destination.name"],
		attrs["server.address"],
		attrs["net.peer.name"],
	)
}

// peerKindOf tells what the callee is from the attributes of the call. It
// matters only when no callee span arrives.
func peerKindOf(attrs map[string]string, protocol string, terminal bool) event.Kind {
	switch {
	case terminal && isCache(protocol):
		return event.KindCache
	case terminal:
		return event.KindDatabase
	case attrs["messaging.system"] != "":
		return event.KindMessaging
	default:
		return event.KindUnreported
	}
}

func isCache(dbSystem string) bool {
	switch dbSystem {
	case "redis", "valkey", "memcached":
		return true
	default:
		return false
	}
}
