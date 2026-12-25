// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: webSearchMaxUses; webSearcher; searchConfig; nativeSearchKind; newWebSearcher; adapter; search; searchBody
// Impact: python -B scripts/code-atlas.py show Core/web_search_native.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	searchapi "github.com/aieyra/aieyra-os/api/search"
	"net/http"
)

const webSearchMaxUses = searchapi.MaxUses

// Host connection snapshot. Protocol implementation belongs to API/search.
type webSearcher struct {
	extended, hosted                      bool
	multimodal                            bool
	kind, model, endpoint, responses, key string
	fallback                              func(context.Context, string) (WebSearchResult, error)
	client                                *http.Client
}

func searchConfig(s *Settings) searchapi.Config {
	if s == nil {
		return searchapi.Config{}
	}
	if p := s.activePoolProfile(); p != nil && (p.AdapterPackage != nil || p.EndpointPath != "") {
		return searchapi.Config{}
	}
	route := s.modelRoute()
	base := s.BaseURL
	if route.DirectWeb && s.Protocol() == ProtocolMessages {
		base = DefaultBaseURL
	}
	return searchapi.Config{BaseURL: base, APIKey: s.APIKey, Model: s.Model, Protocol: s.Protocol(), Native: route.DirectWeb || (s.ModelPoolVersion == 0 && s.Model == "" && !s.GenericAdapter()), Vision: route.Vision, System: webSearchSystem()}
}
func nativeSearchKind(s *Settings) string { return searchapi.Kind(searchConfig(s)) }
func extendedWeb(s *Settings) bool {
	return s.modelRoute().DirectWeb && nativeSearchKind(s) == "deepseek"
}
func newWebSearcher(s *Settings) webSearcher {
	c := searchapi.New(searchConfig(s))
	w := webSearcher{extended: extendedWeb(s), hosted: s.modelRoute().HostedWeb, multimodal: c.Multimodal, kind: c.Kind, model: c.Model, endpoint: c.Endpoint, responses: c.Responses, key: c.Key, client: c.Client}
	if localSearchAvailable() {
		w.fallback = localWebSearch
	}
	return w
}
func (w webSearcher) adapter() searchapi.Client {
	return searchapi.Client{Multimodal: w.multimodal, Kind: w.kind, Model: w.model, Endpoint: w.endpoint, Responses: w.responses, Key: w.key, Client: w.client, Fallback: w.fallback, System: webSearchSystem()}
}
func (w webSearcher) search(ctx context.Context, q string) (WebSearchResult, error) {
	return w.adapter().Search(ctx, q)
}
func (w webSearcher) searchBody(q string) map[string]any { return w.adapter().Body(q) }
