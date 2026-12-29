package server

import (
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
		http.Error(w, "hotaru does not know this host name. To use it, add it to -allowed-hosts.", http.StatusForbidden)
		return
	}
	g.next.ServeHTTP(w, r)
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
