// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/modules/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: toolScope; validScope
// Impact: python -B scripts/code-atlas.py show Core/modules/host.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package modules

import (
	"net/netip"
	"net/url"
	"regexp"
	"strconv"
	"strings"
)

var toolScope = regexp.MustCompile(`^[a-z][a-z0-9_]{0,63}$`)
var httpsOriginHost = regexp.MustCompile(`^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$`)
var cgnatPrefix = netip.MustParsePrefix("100.64.0.0/10")

func isRestrictedOriginAddr(addr netip.Addr) bool {
	ip := addr.Unmap()
	if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() || ip.IsMulticast() || ip.IsUnspecified() {
		return true
	}
	if ip.Is4() {
		if cgnatPrefix.Contains(ip) || ip == netip.AddrFrom4([4]byte{255, 255, 255, 255}) {
			return true
		}
	}
	return false
}

func validHTTPSOrigin(raw string) bool {
	if raw == "" || strings.ContainsAny(raw, ";,'\" \t\r\n") {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Opaque != "" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" || u.String() != raw {
		return false
	}
	host := u.Hostname()
	if host == "" || strings.Contains(u.Host, "*") {
		return false
	}
	lowerHost := strings.ToLower(strings.TrimSuffix(host, "."))
	if lowerHost == "localhost" || strings.HasSuffix(lowerHost, ".localhost") {
		return false
	}
	if addr, err := netip.ParseAddr(host); err == nil {
		if addr.Zone() != "" || isRestrictedOriginAddr(addr) {
			return false
		}
	} else if len(host) > 253 || !httpsOriginHost.MatchString(host) {
		return false
	}
	if portStr := u.Port(); portStr != "" {
		port, err := strconv.Atoi(portStr)
		if err != nil || port < 1 || port > 65535 || strconv.Itoa(port) != portStr {
			return false
		}
	}
	return true
}

func validScope(p Permission) bool {
	if p.Capability == "package.invoke" {
		return idPattern.MatchString(p.Scope)
	}
	if p.Capability == "tool.invoke" {
		return toolScope.MatchString(p.Scope)
	}
	if p.Capability != "network.https" {
		return false
	}
	return validHTTPSOrigin(p.Scope)
}
