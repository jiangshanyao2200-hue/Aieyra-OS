// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/request/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: ResponseReasoning; ResponsesRequest; rawJSON; BuildResponses; SetPromptCacheKey
// Impact: python -B scripts/code-atlas.py show API/request/responses.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package request

import (
	"encoding/json"
	"strings"
)

type ResponseReasoning struct {
	Effort  string `json:"effort,omitempty"`
	Summary string `json:"summary,omitempty"`
	Context string `json:"context,omitempty"`
}

type ResponsesRequest struct {
	extra             map[string]any
	nativePatch       bool
	deferred          map[string]bool
	hasDiscoveryInput bool
	toolSearchStatus  bool
	Include           []string           `json:"include,omitempty"`
	Model             string             `json:"model"`
	Instructions      string             `json:"instructions,omitempty"`
	Input             []json.RawMessage  `json:"input"`
	Stream            bool               `json:"stream"`
	Reasoning         *ResponseReasoning `json:"reasoning,omitempty"`
	Store             bool               `json:"store"`
	MaxOutputTokens   int                `json:"max_output_tokens,omitempty"`
	Temperature       *float64           `json:"temperature,omitempty"`
	TopP              *float64           `json:"top_p,omitempty"`
	User              string             `json:"user,omitempty"`
	Text              *struct {
		Format ResponseFormat `json:"format"`
	} `json:"text,omitempty"`
	Tools             []ToolDefinition `json:"tools,omitempty"`
	ToolChoice        string           `json:"tool_choice,omitempty"`
	ParallelToolCalls *bool            `json:"parallel_tool_calls,omitempty"`
}

// EnableNativePatch only changes an existing authorized function. Keep
// the shared tool declaration intact for other requests and providers.
func (r *ResponsesRequest) EnableNativePatch() {
	if r.Text != nil {
		return
	}
	found := false
	for _, d := range r.Tools {
		if d.Type != "function" {
			return
		}
		if d.Name == "apply_patch" {
			found = true
		}
	}
	r.nativePatch = found
}
func (r *ResponsesRequest) NativePatch() bool { return r.nativePatch }

func rawJSON(v any) json.RawMessage { b, _ := json.Marshal(v); return b }
func BuildResponses(s Profile, messages []Message, stream bool, tools []ToolDefinition, resolveImages ResolveImages) *ResponsesRequest {
	messages = sanitizeCrossProtocolToolIDs(labelRuntimeObservations(messages), s)
	// Construct Responses directly. Building a transient Chat request would
	// copy extra options twice and tie its defaults to an unrelated protocol.
	defs := orderedTools(tools)
	for i := range defs {
		defs[i].Parameters = SanitizeOpenAIToolSchema(defs[i].Parameters)
	}
	r := &ResponsesRequest{Model: s.Model, Stream: stream, MaxOutputTokens: s.MaxTokens, User: s.requestUser(), Tools: defs, Input: []json.RawMessage{}}
	r.extra = cloneOptions(s.Extra)
	r.toolSearchStatus = s.ToolSearchStatus
	if s.Generic && (s.OpenCode || IsGPTReasoningModel(s.Model)) {
		r.Include = []string{"reasoning.encrypted_content"}
	}
	if !s.Generic {
		r.Reasoning = &ResponseReasoning{Effort: "none"}
		if s.ThinkingEnabled {
			r.Reasoning.Effort = s.ReasoningEffort
		}
	}
	if s.ResponseFormat == "json_object" {
		r.Text = &struct {
			Format ResponseFormat `json:"format"`
		}{ResponseFormat{Type: "json_object"}}
	}
	if len(defs) > 0 {
		r.ToolChoice = "auto"
		if s.Generic && IsGPTFamilyModel(s.Model) && s.ResponseFormat != "json_object" {
			if _, explicit := r.extra["parallel_tool_calls"]; !explicit {
				allowParallel := true
				r.ParallelToolCalls = &allowParallel
			}
		}
	}
	// Relays may collect every system item into instructions, including GPT
	// Responses. Keep transient runtime context after history so a clock or
	// tool notice cannot rewrite the otherwise reusable instruction prefix.
	// On generic Responses endpoints (excluding json_object mode where relays
	// check input for JSON instructions), promote leading text-only system
	// prompts to top-level instructions so Codex-OAuth relays do not inject a
	// multi-thousand-token default coding prompt ahead of Eyra's identity.
	if s.Generic {
		messages = runtimeSystemAsUser(messages)
		if s.ResponseFormat != "json_object" {
			var parts []string
			lead := 0
			for lead < len(messages) && messages[lead].Role == RoleSystem && len(messages[lead].Images) == 0 && len(messages[lead].ResponseItems) == 0 {
				if text := strings.TrimSpace(messages[lead].Content); text != "" {
					parts = append(parts, text)
				}
				lead++
			}
			if len(parts) > 0 {
				r.Instructions = strings.Join(parts, "\n\n")
				messages = messages[lead:]
			}
		}
	}
	customIDs := map[string]bool{}
	for _, m := range messages {
		if len(m.ResponseItems) > 0 && sameOrigin(m.Provider, s.Provider, s.Generic) {
			for _, item := range m.ResponseItems {
				var header struct {
					Type, Name string
					CallID     string `json:"call_id"`
				}
				if json.Unmarshal(item, &header) == nil {
					if header.Type == "tool_search_call" || header.Type == "tool_search_output" {
						r.hasDiscoveryInput = true
					}
					if len(m.ToolCalls) > 0 && header.Type == "custom_tool_call" && header.Name == "apply_patch" && header.CallID != "" {
						customIDs[header.CallID] = true
					}
				}
				r.Input = append(r.Input, append(json.RawMessage(nil), item...))
			}
			continue
		}
		if m.Role == RoleTool {
			var output any = m.Content
			if len(m.Images) > 0 {
				if s.SupportsImages && !s.TextOnly && resolveImages != nil {
					output = responseImageContent(m, resolveImages, s.ImageDetail)
				} else if !s.SupportsImages || s.TextOnly {
					output = appendUnsupportedImageText(m.Content, s)
				}
			}
			kind := "function_call_output"
			if customIDs[m.ToolCallID] {
				kind = "custom_tool_call_output"
				delete(customIDs, m.ToolCallID)
			}
			r.Input = append(r.Input, rawJSON(map[string]any{"type": kind, "call_id": m.ToolCallID, "output": output}))
			continue
		}
		if m.Role == RoleAssistant && m.ReasoningContent != "" && !s.Generic && (m.Provider == "" || m.Provider == s.Provider) {
			r.Input = append(r.Input, rawJSON(map[string]any{"type": "reasoning", "content": []any{map[string]any{"type": "reasoning_text", "text": m.ReasoningContent}}}))
		}
		if m.Content != "" || m.Role != RoleAssistant {
			var content any = m.Content
			if m.Role == RoleUser && len(m.Images) > 0 {
				if s.SupportsImages && !s.TextOnly && resolveImages != nil {
					content = responseImageContent(m, resolveImages, s.ImageDetail)
				} else if !s.SupportsImages || s.TextOnly {
					content = appendUnsupportedImageText(m.Content, s)
				}
			}
			r.Input = append(r.Input, rawJSON(map[string]any{"type": "message", "role": m.Role, "content": content}))
		}
		for _, call := range m.ToolCalls {
			args := call.Function.Arguments
			if strings.TrimSpace(args) == "" {
				args = "{}"
			}
			r.Input = append(r.Input, rawJSON(map[string]any{"type": "function_call", "call_id": call.ID, "name": call.Function.Name, "arguments": args}))
		}
	}
	return r
}

func appendUnsupportedImageText(content string, s Profile) string {
	notice := s.UnsupportedImageText
	if notice == "" {
		notice = "\nStored image unavailable on this channel."
	}
	return content + notice
}

// SetPromptCacheKey only fills a missing key and never overwrites an explicit option.
func (r *ResponsesRequest) SetPromptCacheKey(key string) {
	if key == "" {
		return
	}
	if r.extra == nil {
		r.extra = map[string]any{}
	}
	if _, ok := r.extra["prompt_cache_key"]; !ok {
		r.extra["prompt_cache_key"] = key
	}
}

func (r *ResponsesRequest) PromptCacheKey() string {
	key, _ := r.extra["prompt_cache_key"].(string)
	return key
}

// SetPromptCacheRetention sets extended cache retention (e.g. "24h") when the
// caller has not explicitly configured it in profile options.
func (r *ResponsesRequest) SetPromptCacheRetention(retention string) {
	if retention == "" {
		return
	}
	if r.extra == nil {
		r.extra = map[string]any{}
	}
	if _, ok := r.extra["prompt_cache_retention"]; !ok {
		r.extra["prompt_cache_retention"] = retention
	}
}

func (r *ResponsesRequest) PromptCacheRetention() string {
	val, _ := r.extra["prompt_cache_retention"].(string)
	return val
}
