// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: isSub2APIKeyFormat; isSub2GatewayTarget; isSub2GPTRoute; isOfficialOpenAIEndpoint; gptSupportsCacheRetention24h
// Impact: python -B scripts/code-atlas.py show Core/codex_sub2_fidelity.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"net/url"
	"regexp"
	"strings"

	"github.com/aieyra/aieyra-os/api/request"
)

var sub2APIKeyPattern = regexp.MustCompile(`^sk-(?:(?:hosted|exclusive)-)?[0-9a-fA-F]{64}$`)

func isSub2APIKeyFormat(apiKey string) bool {
	return sub2APIKeyPattern.MatchString(strings.TrimSpace(apiKey))
}

// isSub2GatewayTarget matches dedicated Sub2API entrypoints (canonical host,
// explicit /sub2/v1 prefix, or fast.aieyra.cn carrying a 64-hex Sub2 key)
// without altering third-party OpenAI, XinAI, DeepSeek, or generic relay URLs.
func isSub2GatewayTarget(baseURL, apiKey string) bool {
	u, err := url.Parse(strings.TrimSpace(baseURL))
	if err != nil || u == nil || u.Host == "" {
		return false
	}
	host := strings.ToLower(u.Hostname())
	path := strings.ToLower(strings.TrimRight(u.Path, "/"))
	if host == "sub2.example.invalid" {
		return true
	}
	if path == "/sub2/v1" || strings.HasPrefix(path, "/sub2/v1/") {
		return true
	}
	if host == "fast.aieyra.cn" && isSub2APIKeyFormat(apiKey) {
		return true
	}
	return false
}

// isSub2GPTRoute identifies GPT/o-series/Codex models targeting a Sub2API
// gateway so they automatically use the standard OpenAI Responses protocol
// (without any client fingerprint or header spoofing).
func isSub2GPTRoute(baseURL, apiKey, model string, generic bool) bool {
	return generic && request.IsGPTFamilyModel(model) && isSub2GatewayTarget(baseURL, apiKey)
}

// isOfficialOpenAIEndpoint reports whether baseURL targets OpenAI's official API
// host (`api.openai.com`). Relays and custom gateways return false so optional
// official-only parameters like `prompt_cache_retention` are never auto-injected
// onto gateways that reject them.
func isOfficialOpenAIEndpoint(baseURL string) bool {
	u, err := url.Parse(strings.TrimSpace(baseURL))
	if err != nil || u == nil || u.Host == "" {
		return false
	}
	return strings.ToLower(u.Hostname()) == "api.openai.com"
}

// gptSupportsCacheRetention24h reports whether an OpenAI GPT request may safely
// auto-set `prompt_cache_retention: "24h"`.
// Per official OpenAI documentation (2026-12), `prompt_cache_retention: "24h"`
// is supported on official `api.openai.com` for gpt-4.1, gpt-5..gpt-5.5, and
// codex-* models, while `gpt-5.6*`, `gpt-6*`, `gpt-daybreak-*`, legacy `gpt-4o`,
// `o1`/`o3`/`o4`, and third-party/Sub2 relays reject it with HTTP 400.
func gptSupportsCacheRetention24h(baseURL, model string) bool {
	if !isOfficialOpenAIEndpoint(baseURL) || !request.IsGPTFamilyModel(model) {
		return false
	}
	m := strings.ToLower(strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(model), "openai/")))
	if strings.HasPrefix(m, "gpt-5.6") || strings.HasPrefix(m, "gpt-5.7") ||
		strings.HasPrefix(m, "gpt-5.8") || strings.HasPrefix(m, "gpt-5.9") ||
		strings.HasPrefix(m, "gpt-6") || strings.HasPrefix(m, "gpt-daybreak") {
		return false
	}
	return strings.HasPrefix(m, "gpt-4.1") ||
		m == "gpt-5" || strings.HasPrefix(m, "gpt-5-") ||
		strings.HasPrefix(m, "gpt-5.1") || strings.HasPrefix(m, "gpt-5.2") ||
		strings.HasPrefix(m, "gpt-5.3") || strings.HasPrefix(m, "gpt-5.4") ||
		strings.HasPrefix(m, "gpt-5.5") || strings.HasPrefix(m, "codex-")
}
