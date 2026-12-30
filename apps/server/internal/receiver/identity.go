package receiver

import (
	"cmp"
	"fmt"
	"strings"
)

// unknownService is the service.name the OpenTelemetry SDKs report when a
// service does not set one.
const unknownService = "unknown_service"

// Identity tells which resource attributes besides service.name make two
// services different. The zero value tells them apart by name only.
type Identity struct {
	Environment bool
	Namespace   bool
}

// ParseIdentity reads the names of the attributes to split services by. It
// ignores spaces around them and empty names.
func ParseIdentity(names []string) (Identity, error) {
	var identity Identity
	for _, name := range names {
		switch name = strings.TrimSpace(name); name {
		case "":
		case "environment":
			identity.Environment = true
		case "namespace":
			identity.Namespace = true
		default:
			return Identity{}, fmt.Errorf("%q is neither environment nor namespace", name)
		}
	}
	return identity, nil
}

// serviceID is the name of the service, after the attributes it is split by,
// such as "staging/orders". Attributes the service does not report are left out.
func (i Identity) serviceID(attrs map[string]string) string {
	var parts []string
	if i.Environment {
		parts = append(parts, firstOf(attrs, "deployment.environment.name", "deployment.environment"))
	}
	if i.Namespace {
		parts = append(parts, firstOf(attrs, "service.namespace", "k8s.namespace.name"))
	}
	var id strings.Builder
	for _, part := range parts {
		if part != "" {
			id.WriteString(part + "/")
		}
	}
	return id.String() + serviceName(attrs)
}

func serviceName(attrs map[string]string) string {
	return cmp.Or(attrs["service.name"], unknownService)
}
