// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: WithProviderSession; WithProviderTurnState; OpenCode; OpenRouter; ChatReasoningField; NativeOutputLimit; providerHeaders; providerSessionIdentity; withPromptCacheKey; withChatPromptCacheKey
// Impact: python -B scripts/code-atlas.py show Core/provider_http.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"net/http"
	"net/url"

	"github.com/aieyra/aieyra-os/api/request"
	"github.com/aieyra/aieyra-os/api/transport"
)

func WithProviderSession(ctx context.Context, id string) context.Context {
	return transport.WithSession(ctx, id)
}

// WithProviderTurnState binds an opaque sticky routing container
// (`x-codex-turn-state`) echoed back passively only when an upstream server
// returns one, surviving worker subprocess hops and multi-turn runs.
func WithProviderTurnState(ctx context.Context, existing ...*transport.TurnState) context.Context {
	if len(existing) > 0 && existing[0] != nil {
		return transport.WithTurnState(ctx, existing[0])
	}
	return transport.WithTurnState(ctx, transport.NewTurnState(""))
}
func (s *Settings) OpenCode() bool {
	u, err := url.Parse(s.BaseURL)
	return err == nil && u.Hostname() == "opencode.ai"
}
func (s *Settings) OpenRouter() bool {
	u, err := url.Parse(s.BaseURL)
	return err == nil && u.Hostname() == "openrouter.ai"
}
func (s *Settings) ChatReasoningField() string {
	for _, p := range s.APIProfiles {
		if p.ID == s.ActiveProfile {
			return p.ReasoningField
		}
	}
	return ""
}
func (s *Settings) NativeOutputLimit() int {
	if s.MaxTokens > 0 {
		return s.MaxTokens
	}
	for _, p := range s.APIProfiles {
		if p.ID == s.ActiveProfile && p.OutputLimit > 0 {
			return p.OutputLimit
		}
	}
	return 8192
}
func (c *Client) providerHeaders(r *http.Request) { transport.ProviderHeaders(r, c.apiKey) }

// A restored home session gets a new executor ID. Its provider cache identity
// still belongs to the durable conversation; unrelated workers retain theirs.
func providerSessionIdentity(record AgentRecord) string {
	if record.Spec.WorkspaceRole == WorkspaceMatrix && record.LinkSession != "" {
		return record.LinkSession + "/" + WorkspaceMatrix
	}
	return record.ID
}

// 每个角色一把缓存键（最终搬家 R16 §4.3）：同一角色同一会话的请求落到同一缓存分区，
// 角色之间互不挤掉。只给支持 prompt_cache_key 的 GPT/o-series/Codex/OpenCode 通道带上；
// 其他供应商按前缀自动缓存，避免未知字段被非 OpenAI 网关拒绝。
// 不再对任何网关伪造 Codex CLI 请求头或 client_metadata；prompt_cache_retention
// 仅在 OpenAI 官方端点且明确支持 24h 的代际上自动启用。
func withPromptCacheKey(ctx context.Context, s *Settings, r *ResponsesRequest) *ResponsesRequest {
	if s == nil || r == nil || !s.GenericAdapter() {
		return r
	}
	if transport.SessionID(ctx) == "" {
		return r
	}
	if !s.OpenCode() && !request.IsGPTFamilyModel(s.Model) {
		return r
	}
	r.SetPromptCacheKey(transport.PromptCacheKey(ctx))
	if gptSupportsCacheRetention24h(s.BaseURL, s.Model) {
		r.SetPromptCacheRetention("24h")
	}
	return r
}

// withChatPromptCacheKey attaches OpenAI `prompt_cache_key` (and official 24h
// retention where supported) to GPT/o-series/Codex Chat Completions requests
// while leaving DeepSeek, Gemini, Qwen, and non-GPT routes untouched.
func withChatPromptCacheKey(ctx context.Context, s *Settings, r *ChatRequest) *ChatRequest {
	if s == nil || r == nil || !s.GenericAdapter() || r.TextOnly() {
		return r
	}
	if transport.SessionID(ctx) == "" {
		return r
	}
	if !request.IsGPTFamilyModel(s.Model) {
		return r
	}
	r.SetPromptCacheKey(transport.PromptCacheKey(ctx))
	if gptSupportsCacheRetention24h(s.BaseURL, s.Model) {
		r.SetPromptCacheRetention("24h")
	}
	return r
}
