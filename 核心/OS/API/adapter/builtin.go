package adapter

import (
	_ "embed"
	"encoding/json"
	"slices"
	"strings"

	"github.com/aieyra/aieyra-os/api/catalog"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

// Features are verified wire capabilities, not user permissions. The same
// catalog supplies Desktop's preflight and the immutable Core request snapshot.
type Features struct {
	MessagesThinking bool `json:"messages_thinking"`
	Vision           bool `json:"vision"`
	ImageDetail      bool `json:"image_detail"`
	AppendOnly       bool `json:"append_only"`
	NativePatch      bool `json:"native_patch"`
	ToolSearch       bool `json:"tool_search"`
	ToolSearchStatus bool `json:"tool_search_status"`
	DirectWeb        bool `json:"direct_web"`
	HostedWeb        bool `json:"hosted_web"`
}

type Route struct {
	Stamp protocol.AdapterStamp
	Features
}

type builtinRule struct {
	Adapter, Model, Wire, Enhancement string
	Models                            []string
	Origins                           []string
	EndpointGroup                     string `json:"endpoint_group"`
	Features                          Features
}

//go:embed model-routes.json
var builtinData []byte
var builtinRules struct {
	Schema int
	Routes []builtinRule
}

func init() {
	if err := json.Unmarshal(builtinData, &builtinRules); err != nil || builtinRules.Schema != 2 || !validateRoutes(builtinRules.Routes) {
		panic("invalid compiled model routes")
	}
}

func validateRoutes(rules []builtinRule) bool {
	seen := map[[4]string]bool{}
	for _, r := range rules {
		if r.Adapter == "" || r.Wire == "" || (r.Model == "") == (len(r.Models) == 0) || (r.EndpointGroup == "") == (len(r.Origins) == 0) || r.Features.ToolSearchStatus && !r.Features.ToolSearch {
			return false
		}
		models, origins := r.Models, r.Origins
		if r.Model != "" {
			models = []string{r.Model}
		}
		if r.EndpointGroup != "" {
			if r.EndpointGroup != "bailian" {
				return false
			}
			origins = []string{"@" + r.EndpointGroup}
		}
		for _, name := range models {
			if name == "" || strings.TrimSpace(name) != name || strings.ContainsAny(name, "*?") {
				return false
			}
			for _, origin := range origins {
				key := [4]string{r.Adapter, r.Wire, name, origin}
				if origin == "" || seen[key] {
					return false
				}
				seen[key] = true
			}
		}
	}
	return len(seen) > 0
}

// A new model works with its configured base protocol without a catalog row.
// Apply optional behavior only for one exact match. A bound package or custom
// endpoint owns its own contract and must not inherit built-in extensions.
func ResolveRoute(wire, base, model, kind, path string, external *Selection) Route {
	var r Route
	switch wire {
	case protocol.ProtocolResponses:
		r.Stamp.Base = "base.responses@1.0.1"
	case protocol.ProtocolChat:
		r.Stamp.Base = "base.chat@1.0.1"
	case protocol.ProtocolMessages:
		r.Stamp.Base = "base.messages@1.0.1"
	case protocol.ProtocolGoogle:
		r.Stamp.Base = "base.google@1.0.1"
	default:
		return r
	}
	if external != nil {
		if external.Validate() == nil {
			r.Stamp.Package = external.ID + "@" + external.Digest
		}
		return r
	}
	if path != "" {
		return r
	}
	if kind == "" {
		kind = "deepseek"
	} // legacy settings used this default
	base = strings.TrimRight(strings.TrimSpace(base), "/")
	var match *builtinRule
	for i := range builtinRules.Routes {
		rule := &builtinRules.Routes[i]
		if model == "" || rule.Adapter != kind || rule.Wire != wire || (rule.Model != model && !slices.Contains(rule.Models, model)) {
			continue
		}
		ok := slices.Contains(rule.Origins, base)
		if rule.EndpointGroup != "" {
			ok = rule.EndpointGroup == "bailian" && catalog.VerifiedBailianEndpoint(base)
		}
		if !ok {
			continue
		}
		if match != nil {
			return r
		}
		match = rule
	}
	if match != nil {
		r.Stamp.Enhancement = match.Enhancement
		r.Features = match.Features
	}
	return r
}

func ResolveBuiltins(wire, base, model, kind, path string, external *Selection) protocol.AdapterStamp {
	return ResolveRoute(wire, base, model, kind, path, external).Stamp
}
