package event

// Kind tells what a node of the graph is, as far as the telemetry shows. It is
// never guessed from a name.
type Kind string

// Kinds of nodes.
const (
	// KindService reports spans of its own.
	KindService Kind = ""
	// KindDatabase and KindCache are called with database attributes.
	KindDatabase Kind = "database"
	KindCache    Kind = "cache"
	// KindMessaging is where messages go when no consumer reports.
	KindMessaging Kind = "messaging"
	// KindUnreported is any other callee that sent no span: a third party, or a
	// service without instrumentation. The telemetry cannot tell them apart.
	KindUnreported Kind = "unreported"
)

// Outranks reports whether k is better evidence than other for the same node.
// One span of its own proves a service, while a missing one may just be lost.
// NodeKind in apps/web follows the same order.
func (k Kind) Outranks(other Kind) bool { return k.rank() > other.rank() }

func (k Kind) rank() int {
	switch k {
	case KindService:
		return 2
	case KindUnreported:
		return 0
	default:
		return 1
	}
}
