package modules

import "testing"

func TestValidScopeRejectsCSPInjectionNetworkOrigins(t *testing.T) {
	for _, bad := range []string{
		"https://a.com;script-src-elem",
		"https://a.com;frame-src",
		"https://a.com,'unsafe-eval'",
		"https://a.com \"unsafe-inline\"",
		"https://*.example.com",
		"http://example.com",
		"https://user:pass@example.com",
		"https://example.com/path",
		"https://example.com:0",
		"https://example.com:70000",
		"https://[fe80::1%25eth0]",
	} {
		if validScope(Permission{Capability: "network.https", Scope: bad}) {
			t.Fatalf("validScope accepted unsafe network.https origin: %q", bad)
		}
	}
	for _, good := range []string{
		"https://api.example.com",
		"https://api.example.com:8443",
		"https://[2606:4700:4700::1111]",
		"https://[2606:4700:4700::1111]:443",
	} {
		if !validScope(Permission{Capability: "network.https", Scope: good}) {
			t.Fatalf("validScope rejected valid network.https origin: %q", good)
		}
	}
}
