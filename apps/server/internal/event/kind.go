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

// kindRanks orders the kinds by how well they are proven. One span of its own
// proves a service, while a missing one may just be lost. The order of the
// others is arbitrary, but it must be one: the server and the browsers see the
// calls in different orders. NodeKind in apps/web has the same.
var kindRanks = map[Kind]int{
	KindUnreported: 0,
	KindMessaging:  1,
	KindDatabase:   2,
	KindCache:      3,
	KindService:    4,
}

// Outranks reports whether k is better evidence than other for the same node.
func (k Kind) Outranks(other Kind) bool { return kindRanks[k] > kindRanks[other] }
