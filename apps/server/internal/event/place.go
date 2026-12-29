package event

// Place is one running copy of a service. At least one field is set.
type Place struct {
	// Instance is the pod, container or process.
	Instance string `json:"instance,omitempty"`
	// Host is the machine or cluster node.
	Host string `json:"host,omitempty"`
}
