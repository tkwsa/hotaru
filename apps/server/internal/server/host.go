package server

import (
	"fmt"
	"net"
	"net/http"
	"net/netip"
	"path"
	"strings"
)

// hostGuard refuses requests for host names it does not know. Without it, any
// web page could read the data by pointing its own domain at this server (DNS
// rebinding): to the browser, the server would then be the page's own origin.
// An IP address or localhost cannot be pointed elsewhere like that.
type hostGuard struct {
	// allowed are the patterns of the other names to accept.
	allowed []string
	next    http.Handler
}

func (g hostGuard) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Health checks reveal nothing, and may use any name.
	if r.URL.Path != healthPath && !g.isAllowed(r.Host) {
		http.Error(w, fmt.Sprintf("hotaru was reached as %q, a name it does not know. To use it, add the name to -allowed-hosts, without a port.", r.Host), http.StatusForbidden)
		return
	}
	g.next.ServeHTTP(w, r)
}

// CheckAllowedHosts returns an error if a pattern could never match a name.
func CheckAllowedHosts(patterns []string) error {
	for _, pattern := range patterns {
		if _, err := path.Match(pattern, ""); err != nil || strings.ContainsAny(pattern, ":/") || strings.HasSuffix(pattern, ".") {
			return fmt.Errorf("%q is not a host name: leave out the scheme and the port, as in hotaru.example.com", pattern)
		}
	}
	return nil
}

// isAllowed checks the value of a Host header, which may have a port.
func (g hostGuard) isAllowed(hostport string) bool {
	host, _, err := net.SplitHostPort(hostport)
	if err != nil {
		host = strings.Trim(hostport, "[]") // no port
	}
	host = strings.ToLower(strings.TrimSuffix(host, "."))
	if _, err := netip.ParseAddr(host); err == nil || host == "localhost" || strings.HasSuffix(host, ".localhost") {
		return true
	}
	for _, pattern := range g.allowed {
		if ok, err := path.Match(strings.ToLower(pattern), host); err == nil && ok {
			return true
		}
	}
	return false
}
