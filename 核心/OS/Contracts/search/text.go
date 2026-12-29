// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/search/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: SafeURL; PrefixBytes
// Impact: python -B scripts/code-atlas.py show Contracts/search/text.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package search

import (
	"net/netip"
	"net/url"
	"strings"
	"unicode"
	"unicode/utf8"
)

var blockedSearchPrefixes = []netip.Prefix{
	netip.MustParsePrefix("0.0.0.0/8"),
	netip.MustParsePrefix("100.64.0.0/10"),
	netip.MustParsePrefix("192.0.0.0/24"),
	netip.MustParsePrefix("192.0.2.0/24"),
	netip.MustParsePrefix("198.18.0.0/15"),
	netip.MustParsePrefix("198.51.100.0/24"),
	netip.MustParsePrefix("203.0.113.0/24"),
	netip.MustParsePrefix("240.0.0.0/4"),
	netip.MustParsePrefix("255.255.255.255/32"),
	netip.MustParsePrefix("::/96"),
	netip.MustParsePrefix("64:ff9b::/96"),
	netip.MustParsePrefix("64:ff9b:1::/48"),
	netip.MustParsePrefix("2001::/32"),
	netip.MustParsePrefix("2001:db8::/32"),
	netip.MustParsePrefix("2002::/16"),
	netip.MustParsePrefix("fc00::/7"),
}

func isNumericOrHexLabel(label string) bool {
	if label == "" {
		return false
	}
	if strings.HasPrefix(label, "0x") && len(label) > 2 {
		for _, r := range label[2:] {
			if !((r >= '0' && r <= '9') || (r >= 'a' && r <= 'f')) {
				return false
			}
		}
		return true
	}
	for _, r := range label {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

func isBlockedSearchHost(host string) bool {
	raw := strings.ToLower(host)
	if raw == "" || strings.HasPrefix(raw, ".") || strings.Contains(raw, "..") {
		return true
	}
	h := strings.TrimSuffix(raw, ".")
	if h == "" || h == "localhost" || strings.HasSuffix(h, ".localhost") || strings.HasSuffix(h, ".local") || strings.HasSuffix(h, ".internal") {
		return true
	}
	if addr, err := netip.ParseAddr(h); err == nil {
		// Reject IPv6 zone identifiers (e.g. fe80::1%eth0) and unmap IPv4-mapped IPv6.
		if addr.Zone() != "" {
			return true
		}
		addr = addr.Unmap()
		if addr.IsLoopback() || addr.IsPrivate() || addr.IsLinkLocalUnicast() || addr.IsLinkLocalMulticast() || addr.IsMulticast() || addr.IsUnspecified() {
			return true
		}
		for _, prefix := range blockedSearchPrefixes {
			if prefix.Contains(addr) {
				return true
			}
		}
		return false
	}
	// Reject non-canonical IPv4 literals (decimal 2130706433, hex 0x7f000001,
	// octal 0177.0.0.1, shorthand 127.1): valid DNS TLDs are never purely numeric or 0x-hex.
	labels := strings.Split(h, ".")
	last := labels[len(labels)-1]
	if isNumericOrHexLabel(last) {
		return true
	}
	return false
}

func SafeURL(raw string) bool {
	if raw == "" || len(raw) > 2000 || !utf8.ValidString(raw) || strings.TrimSpace(raw) != raw {
		return false
	}
	for _, r := range raw {
		if r == '\\' || unicode.IsSpace(r) || unicode.IsControl(r) || unicode.Is(unicode.Cf, r) {
			return false
		}
	}
	u, err := url.Parse(raw)
	if err != nil || u.Opaque != "" || (u.Scheme != "https" && u.Scheme != "http") || u.User != nil {
		return false
	}
	host := u.Hostname()
	if host == "" || isBlockedSearchHost(host) {
		return false
	}
	return true
}
func PrefixBytes(s string, n int) string {
	if n <= 0 {
		return ""
	}
	if n >= len(s) {
		return s
	}
	for n > 0 && !utf8.RuneStart(s[n]) {
		n--
	}
	return s[:n]
}
