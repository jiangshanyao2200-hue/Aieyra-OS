// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: Protocol; ResponseReasoning; ResponsesRequest; rawJSON; BuildResponsesRequest; responsesHTTP; CompleteResponses; responsesErrorWithHTTPStatus; pingResponses; StreamResponses
// Impact: python -B scripts/code-atlas.py show Core/responses.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/aieyra/aieyra-os/api/codec"
	"github.com/aieyra/aieyra-os/api/request"
	"github.com/aieyra/aieyra-os/api/transport"
	"net/http"
	"os"
	"strings"
)

const (
	ProtocolResponses = request.ProtocolResponses
	ProtocolChat      = request.ProtocolChat
	ProtocolMessages  = request.ProtocolMessages
	ProtocolGoogle    = request.ProtocolGoogle
)

func (s *Settings) Protocol() string {
	// AI-CHAIN: core.provider -> core.config | 按已验证网关、Sub2 GPT 路由与发布模型目录确定 Responses 协议
	if s.APIProtocol != ProtocolResponses && s.GenericAdapter() &&
		((verifiedCatalogGateway(s.BaseURL) && currentCatalog().GatewayGPTResponses(s.BaseURL, s.Model)) ||
			isSub2GPTRoute(s.BaseURL, s.APIKey, s.Model, true)) {
		p := s.activePoolProfile()
		if p == nil || p.AdapterPackage == nil && (p.Kind == "" || p.Kind == "chat") {
			return ProtocolResponses
		}
	}
	if s.APIProtocol == "" {
		return ProtocolResponses
	}
	return s.APIProtocol
}

type ResponseReasoning = request.ResponseReasoning
type ResponsesRequest = request.ResponsesRequest

func rawJSON(v any) json.RawMessage { b, _ := json.Marshal(v); return b }

// The route is authoritative. Flags can narrow availability, never turn
// an unknown relay, adapter package or a chat API into a discovery endpoint.
func searchEnabled(s *Settings, available bool) bool {
	if !available || s.ResponseFormat == "json_object" {
		return false
	}
	enabled := func(name string) bool {
		switch strings.ToLower(strings.TrimSpace(os.Getenv(name))) {
		case "", "1", "true", "on", "auto":
			return true
		default:
			return false
		}
	}
	if !enabled("AIEYRA_TOOL_SEARCH") {
		return false
	}
	return s.GenericAdapter() || enabled("AIEYRA_DEEPSEEK_TOOL_SEARCH")
}

func (s *Settings) declaredTools(messages []Message, definitions []ToolDefinition) ([]ToolDefinition, bool) {
	if s == nil || len(definitions) == 0 || !searchEnabled(s, s.modelRoute().ToolSearch) {
		return definitions, false
	}
	return request.DiscoveryDeclarations(s.ProviderIdentity(), s.GenericAdapter(), messages, definitions)
}

func BuildResponsesRequest(s *Settings, messages []Message, stream bool, tools []ToolDefinition) *ResponsesRequest {
	profile := requestProfile(s, stream)
	req := request.BuildResponses(profile, messages, stream, tools, requestImages(profile.SupportsImages, s.Path()))
	route := s.modelRoute()
	if route.NativePatch && os.Getenv("AIEYRA_DEEPSEEK_NATIVE_PATCH") == "1" {
		req.EnableNativePatch()
	}
	if searchEnabled(s, route.ToolSearch) {
		req.EnableDiscovery()
	}
	return req
}

func (c *Client) responsesHTTP(ctx context.Context, req *ResponsesRequest) (*http.Response, error) {
	if c.poolError != nil {
		return nil, c.poolError
	}
	if c.poolModel != "" && req.Model != c.poolModel {
		return nil, fmt.Errorf("请求模型不在当前启用的模型池配置中")
	}
	r, err := c.modelRequest(ctx, ProtocolResponses, req.Model, req, req.Stream)
	if err != nil {
		return nil, err
	}
	if key := req.PromptCacheKey(); key != "" && c.adapterSelection == nil && c.adapterSnapshot == nil {
		r.Header.Set("session-id", key)
		r.Header.Set("session_id", key)
	}
	if ts := transport.TurnStateFromContext(ctx); ts != nil {
		if token := ts.Get(); token != "" {
			r.Header.Set("x-codex-turn-state", token)
		}
	}
	client := *c.http
	if req.Stream {
		client.Timeout = 0
		r.Header.Set("Accept", "text/event-stream")
	}
	response, err := client.Do(r)
	if err != nil {
		return nil, err
	}
	if ts := transport.TurnStateFromContext(ctx); ts != nil {
		if token := response.Header.Get("x-codex-turn-state"); token != "" {
			ts.Observe(token)
		}
	}
	if response.StatusCode != http.StatusOK {
		defer response.Body.Close()
		return nil, parseAPIError(response)
	}
	return response, nil
}
func (c *Client) CompleteResponses(ctx context.Context, s *Settings, messages []Message) (Message, *Usage, error) {
	if err := c.validateRequestSettings(s); err != nil {
		return Message{}, nil, err
	}
	resp, err := c.responsesHTTP(ctx, withPromptCacheKey(ctx, s, BuildResponsesRequest(s, messages, false, nil)))
	if err != nil {
		return Message{}, nil, err
	}
	defer resp.Body.Close()
	var env codec.ResponseEnvelope
	if err = codec.DecodeCompletion(resp.Body, &env); err != nil {
		return Message{}, nil, err
	}
	m, err := env.Message()
	return *normalizeInlineThinking(&m), c.responsesUsage(s, env.UsageValue()), responsesErrorWithHTTPStatus(err, resp.StatusCode)
}

// New API omits the zero cache counter on these audited GPT routes.
func (c *Client) responsesUsage(s *Settings, u *Usage) *Usage {
	model := strings.TrimPrefix(s.Model, "openai/")
	if u != nil && u.PromptTokens > 0 && (model == "gpt-6.2-astra" || model == "gpt-6.2-sol") &&
		c.adapterSelection == nil && c.adapterSnapshot == nil && verifiedCatalogGateway(c.baseURL) {
		if _, known := u.CachedTokens(); !known {
			u.CacheHitKnown = true
		}
	}
	return u
}

// A Responses body can fail after HTTP 200. Keep the observed status instead
// of synthesizing a retryable HTTP failure from the provider's error message.
func responsesErrorWithHTTPStatus(err error, status int) error {
	var api *APIError
	if errors.As(err, &api) && api.StatusCode == 0 {
		api.StatusCode = status
	}
	return err
}

func (c *Client) pingResponses(ctx context.Context, s *Settings) (string, error) {
	s.MaxTokens = 1
	s.APIProtocol = ProtocolResponses
	_, _, err := c.CompleteResponses(ctx, s, []Message{{Role: RoleUser, Content: "hi"}})
	if err != nil {
		return "", err
	}
	return "连通正常", nil
}
func (c *Client) StreamResponses(ctx context.Context, s *Settings, messages []Message, tools []ToolDefinition) <-chan Event {
	if err := c.validateRequestSettings(s); err != nil {
		return rejectedModelStream(err)
	}
	req := withPromptCacheKey(ctx, s, BuildResponsesRequest(s, messages, s.StreamEnabled(), tools))
	features := req.Features()
	// DeepSeek Responses supports required even with reasoning enabled. Its
	// parallel setting is advisory, so consumers still check the whole batch.
	// Use the request's detached, sanitized schemas for both response paths.
	if !s.GenericAdapter() && c.baseURL == DefaultBaseURL || s.GenericAdapter() && request.IsGPTFamilyModel(s.Model) {
		for _, tool := range req.Tools {
			schema, _ := tool.Parameters.(map[string]any)
			if tool.Type == "function" && schema["type"] == "object" {
				if features.ObjectArguments == nil {
					features.ObjectArguments = make(map[string]bool)
				}
				features.ObjectArguments[tool.Name] = true
			}
		}
	}
	if requiresSingleFunction(ctx, tools) && len(req.Tools) == 1 {
		req.ToolChoice = "required"
		parallel := false
		req.ParallelToolCalls = &parallel
	}
	out := make(chan Event, 64)
	go func() {
		defer close(out)
		send := func(e Event) error {
			if e.Kind == EventUsage {
				e.Usage = c.responsesUsage(s, e.Usage)
			}
			select {
			case out <- e:
				return nil
			case <-ctx.Done():
				return ctx.Err()
			}
		}
		err := c.retryStream(ctx, send, func(ctx context.Context, send func(Event) error) error {
			resp, err := c.responsesHTTP(ctx, req)
			if err == nil {
				defer resp.Body.Close()
				if req.Stream {
					// AI-NODE: core.provider | 请求响应 | StreamResponses | eyra.chat
					// AI-CHAIN: core.provider -> core.codec | 转交 Responses 事件流
					err = codec.ReadResponseStreamWithFeatures(resp.Body, send, features)
					if err == nil {
						transport.FinishEventStream(resp)
					}
				} else {
					var env codec.ResponseEnvelope
					err = codec.DecodeCompletion(resp.Body, &env)
					if err == nil {
						var m Message
						m, err = env.MessageWithFeatures(features)
						if err != nil && env.Usage != nil && (env.Status == "completed" || env.Status == "incomplete" || env.Status == "failed") {
							// A rejected result still carries the supplier's actual cost.
							if usageErr := send(Event{Kind: EventUsage, Usage: env.UsageValue()}); usageErr != nil {
								err = usageErr
							}
						}
						if err == nil {
							for _, ev := range append(env.ReasoningEvents(), Event{Kind: EventDelta, Text: m.Content}, Event{Kind: EventUsage, Usage: env.UsageValue()}, Event{Kind: EventResponse, Message: &m}, Event{Kind: EventFinish, Finish: m.FinishReason}, Event{Kind: EventDone}) {
								if err = send(ev); err != nil {
									break
								}
							}
						}
					}
				}
				err = responsesErrorWithHTTPStatus(err, resp.StatusCode)
			}
			return err
		})
		if err != nil {
			_ = send(Event{Kind: EventError, Err: err})
		}
	}()
	return out
}
