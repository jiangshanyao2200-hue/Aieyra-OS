// AI-CHAIN: core.provider -> core.sanitizer | Official roster parity and graceful fallback. | models | models.binding
package adapter

import (
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestGPTWireRoster(t *testing.T) {
	const endpoint = "https://api.openai.com/v1"
	n, discovery := 0, 0
	for _, r := range builtinRules.Routes {
		if r.Adapter != "openai" || len(r.Models) == 0 || !strings.HasPrefix(r.Enhancement, "openai.gpt.") {
			continue
		}
		for _, id := range r.Models {
			got := ResolveRoute(r.Wire, endpoint+"/", id, "openai", "", nil)
			if got.Features != r.Features || got.Stamp.Enhancement != r.Enhancement || !got.AppendOnly || got.DirectWeb || got.HostedWeb || got.NativePatch || got.MessagesThinking {
				t.Fatal(id, r.Wire, got)
			}
			if strings.Contains(r.Enhancement, ".text.") {
				if got.Vision || got.ImageDetail {
					t.Fatal("text-only model marked with vision", id, got)
				}
			} else if !got.Vision || !got.ImageDetail {
				t.Fatal("vision GPT route missing image capabilities", id, got)
			}
			for _, base := range []string{"https://api.openai.com", "https://api.openai.com.example/v1", "https://relay.example/v1", "https://api.openai.com/v1/demo", "http://api.openai.com/v1", "https://api.deepseek.com/v1"} {
				plain := ResolveRoute(r.Wire, base, id, "openai", "", nil)
				if plain.Features != (Features{}) || plain.Stamp.Enhancement != "" || plain.Stamp.Base == "" {
					t.Fatal(id, base, plain)
				}
			}
			if got.ToolSearch {
				discovery++
				if r.Wire != protocol.ProtocolResponses || !got.ToolSearchStatus || strings.Contains(id, "nano") {
					t.Fatal(id)
				}
			}
			if r.Wire == protocol.ProtocolResponses {
				n++
			}
		}
	}
	if n < 55 || discovery < 20 {
		t.Fatal(n, discovery)
	}
	for _, r := range []Route{
		ResolveRoute(protocol.ProtocolResponses, endpoint, "gpt-5.4", "deepseek", "", nil),
		ResolveRoute(protocol.ProtocolResponses, endpoint, "gpt-5.4", "openai", "override", nil),
		ResolveRoute(protocol.ProtocolResponses, endpoint, "gpt-5.4", "openai", "", &Selection{ID: "owner.service", Digest: strings.Repeat("0", 64)}),
		ResolveRoute(protocol.ProtocolResponses, endpoint, "gpt-5.4-custom", "openai", "", nil),
		ResolveRoute(protocol.ProtocolResponses, endpoint, "gpt-5.4-2999-01-01", "openai", "", nil),
		ResolveRoute(protocol.ProtocolResponses, endpoint, "", "openai", "", nil),
		ResolveRoute(protocol.ProtocolMessages, endpoint, "gpt-5.4", "openai", "", nil),
	} {
		if r.Features != (Features{}) || r.Stamp.Enhancement != "" {
			t.Fatal(r)
		}
	}
}

func TestGeminiWireRoster(t *testing.T) {
	nativeCount, chatCount := 0, 0
	for _, r := range builtinRules.Routes {
		if !strings.HasPrefix(r.Enhancement, "google.gemini.") {
			continue
		}
		for _, origin := range r.Origins {
			for _, id := range r.Models {
				got := ResolveRoute(r.Wire, origin+"/", id, "openai", "", nil)
				if got.Features != r.Features || got.Stamp.Enhancement != r.Enhancement || !got.Vision || !got.AppendOnly || got.DirectWeb || got.HostedWeb || got.NativePatch || got.ToolSearch || got.MessagesThinking {
					t.Fatal(id, origin, r.Wire, got)
				}
				for _, foreign := range []string{"https://relay.example/v1beta", "http://generativelanguage.googleapis.com/v1beta", "https://generativelanguage.googleapis.com.example/v1beta"} {
					plain := ResolveRoute(r.Wire, foreign, id, "openai", "", nil)
					if plain.Features != (Features{}) || plain.Stamp.Enhancement != "" || plain.Stamp.Base == "" {
						t.Fatal(id, foreign, plain)
					}
				}
			}
		}
		if r.Wire == protocol.ProtocolGoogle {
			nativeCount += len(r.Models)
		} else if r.Wire == protocol.ProtocolChat {
			chatCount += len(r.Models)
		}
	}
	if nativeCount < 20 || nativeCount != chatCount {
		t.Fatal(nativeCount, chatCount)
	}
}

func TestAmbiguousRoutes(t *testing.T) {
	r := builtinRule{Adapter: "openai", Model: "model", Wire: "responses", Origins: []string{"https://example.test"}}
	if !validateRoutes([]builtinRule{r}) || validateRoutes([]builtinRule{r, r}) {
		t.Fatal("origins")
	}
	clone := r
	clone.Models = []string{r.Model}
	if validateRoutes([]builtinRule{clone}) {
		t.Fatal("single and list")
	}
	clone.Model = ""
	if validateRoutes([]builtinRule{clone, r}) {
		t.Fatal("two definitions")
	}
	clone.Models = []string{"model-*"}
	if validateRoutes([]builtinRule{clone}) {
		t.Fatal("pattern")
	}
	clone.Models = []string{}
	if validateRoutes([]builtinRule{clone}) {
		t.Fatal("empty")
	}
}
