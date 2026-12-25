package adapter

import (
	"github.com/aieyra/aieyra-os/contracts/protocol"
	"strings"
	"testing"
)

func TestBuiltinRoutes(t *testing.T) {
	const base = "https://api.deepseek.com"
	for protocolName, id := range map[string]string{protocol.ProtocolChat: "chat", protocol.ProtocolResponses: "responses", protocol.ProtocolMessages: "messages", protocol.ProtocolGoogle: "google"} {
		for model, slug := range map[string]string{"deepseek-flash": "flash", "deepseek-v4-pro": "pro", "unknown": ""} {
			for _, address := range []string{base, base + "/v1", base + "/anthropic", "https://example.test", base + "/proxy", "https://api.deepseek.com.example.com", "http://api.deepseek.com"} {
				got := ResolveBuiltins(protocolName, address, model, "deepseek", "", nil)
				want := ""
				if slug != "" && ((id == "responses" || id == "chat") && (address == base || address == base+"/v1") || id == "messages" && (address == base+"/anthropic" || address == base || address == base+"/v1")) {
					want = "deepseek." + slug + "." + id + "@1.1.0"
					if slug == "flash" && id == "responses" {
						want = "deepseek.flash.responses@1.2.0"
					}
				}
				if got.Base != "base."+id+"@1.0.1" || got.Enhancement != want {
					t.Fatalf("%s %s %s: %+v", protocolName, address, model, got)
				}
			}
		}
	}
	p := &Selection{ID: "example.gateway", Digest: strings.Repeat("f", 64)}
	check := func(kind, path string, external *Selection) protocol.AdapterStamp {
		return ResolveBuiltins(protocol.ProtocolResponses, base, "deepseek-flash", kind, path, external)
	}
	for _, s := range []protocol.AdapterStamp{check("openai", "", nil), check("deepseek", "/custom", nil), check("deepseek", "", p)} {
		if s.Enhancement != "" {
			t.Fatal("enhancement leaked", s)
		}
	}
	if check("deepseek", "", p).Package != p.ID+"@"+p.Digest {
		t.Fatal("adapter digest not recorded")
	}
}
