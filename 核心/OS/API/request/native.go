// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/request/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: BuildNative
// Impact: python -B scripts/code-atlas.py show API/request/native.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package request

import (
	"encoding/json"
	"github.com/aieyra/aieyra-os/api/codec"
	"strings"
)

// 原生协议复用同一工具事务：流式只更新显示，完整结束后才发布可执行消息。
func BuildNative(s Profile, messages []Message, stream bool, tools []ToolDefinition) map[string]any {
	return BuildNativeWithImages(s, messages, stream, tools, nil)
}

func nativePartsMatchProtocol(parts []any, google bool) bool {
	if len(parts) == 0 {
		return false
	}
	for _, raw := range parts {
		p, ok := raw.(map[string]any)
		if !ok {
			return false
		}
		_, hasType := p["type"].(string)
		if google {
			// Anthropic blocks carry top-level "type" ("text"/"thinking"/"tool_use");
			// Google parts never have top-level "type".
			if hasType {
				return false
			}
		} else {
			if !hasType {
				return false
			}
		}
	}
	return true
}

func unmarshalUseNumber(data []byte, dst any) error {
	dec := json.NewDecoder(strings.NewReader(string(data)))
	dec.UseNumber()
	return dec.Decode(dst)
}

func BuildNativeWithImages(s Profile, messages []Message, stream bool, tools []ToolDefinition, resolve ResolveImages) map[string]any {
	messages = sanitizeCrossProtocolToolIDs(labelRuntimeObservations(messages), s)
	google := s.Protocol == ProtocolGoogle
	var system []string
	turns := []any{}
	for _, m := range messages {
		if m.Role == RoleSystem {
			if len(turns) == 0 {
				if strings.TrimSpace(m.Content) != "" {
					system = append(system, m.Content)
				}
				continue
			}
			m.Role = RoleUser
			if !m.ContextObservation || m.Name == "" {
				m.Content = "[Aieyra runtime context]\n" + m.Content
			}
		}
		role := m.Role
		var parts []any
		if m.Role == RoleAssistant && sameOrigin(m.Provider, s.Provider, s.Generic) && len(m.NativeContent) > 0 {
			_ = unmarshalUseNumber(m.NativeContent, &parts)
			if !nativePartsMatchProtocol(parts, google) {
				parts = nil
			} else if !google && len(m.ToolCalls) > 0 {
				callIdx := 0
				for _, part := range parts {
					if p, ok := part.(map[string]any); ok && p["type"] == "tool_use" && callIdx < len(m.ToolCalls) {
						if codec.StringValue(p["id"]) == "" && m.ToolCalls[callIdx].ID != "" {
							p["id"] = m.ToolCalls[callIdx].ID
						}
						callIdx++
					}
				}
			}
		}
		if google && len(parts) > 0 {
			replay := make([]any, 0, len(parts))
			for _, part := range parts {
				if p, ok := part.(map[string]any); ok && codec.EmptyGoogleTextPart(p) {
					continue
				}
				replay = append(replay, part)
			}
			parts = replay
		}
		if len(parts) == 0 {
			if m.Role == RoleTool {
				role = RoleUser
				if google {
					name := m.Name
					if name == "" {
						for _, old := range messages {
							for _, call := range old.ToolCalls {
								if call.ID == m.ToolCallID {
									name = call.Function.Name
								}
							}
						}
					}
					response := map[string]any{"name": name, "response": map[string]any{"output": m.Content}}
					if !strings.HasPrefix(m.ToolCallID, "google_") {
						response["id"] = m.ToolCallID
					}
					parts = append(parts, map[string]any{"functionResponse": response})
				} else {
					parts = append(parts, map[string]any{"type": "tool_result", "tool_use_id": m.ToolCallID, "content": m.Content})
				}
			} else {
				if m.Content != "" {
					if google {
						parts = append(parts, map[string]any{"text": m.Content})
					} else {
						parts = append(parts, map[string]any{"type": "text", "text": m.Content})
					}
				}
				for _, call := range m.ToolCalls {
					var args map[string]any
					if unmarshalUseNumber([]byte(call.Function.Arguments), &args) != nil || args == nil {
						args = map[string]any{}
					}
					if google {
						fn := map[string]any{"name": call.Function.Name, "args": args}
						if !strings.HasPrefix(call.ID, "google_") {
							fn["id"] = call.ID
						}
						parts = append(parts, map[string]any{"functionCall": fn})
					} else {
						parts = append(parts, map[string]any{"type": "tool_use", "id": call.ID, "name": call.Function.Name, "input": args})
					}
				}
			}
		}
		if len(m.Images) > 0 {
			if google {
				var blocks []any
				if s.SupportsImages && !s.TextOnly && resolve != nil && (m.Role == RoleTool || m.Role == RoleUser) {
					blocks = googleImageParts(m, resolve)
				}
				if len(blocks) == 0 {
					blocks = []any{map[string]any{"text": "Stored image unavailable on this channel."}}
				}
				parts = append(parts, blocks...)
			} else {
				var blocks []any
				if s.SupportsImages && !s.TextOnly && resolve != nil && (m.Role == RoleTool || m.Role == RoleUser) {
					blocks = messagesImageBlocks(m, resolve)
				}
				if len(blocks) == 0 {
					blocks = []any{map[string]any{"type": "text", "text": "Stored image unavailable on this channel."}}
				}
				if m.Role == RoleTool {
					// Attach pixels inside the matching result so every tool_result
					// remains ahead of later user text and images.
					item := parts[0].(map[string]any)
					if m.Content != "" {
						blocks = append([]any{map[string]any{"type": "text", "text": m.Content}}, blocks...)
					}
					item["content"] = blocks
				} else {
					parts = append(parts, blocks...)
				}
			}
		}
		if len(parts) == 0 {
			continue
		}
		key := "content"
		if google {
			key = "parts"
			if role == RoleAssistant {
				role = "model"
			}
		}
		// Anthropic 不接受相邻多条 user；多工具结果必须在一个用户回合内。
		if len(turns) > 0 {
			last := turns[len(turns)-1].(map[string]any)
			if last["role"] == role {
				last[key] = append(last[key].([]any), parts...)
				continue
			}
		}
		turns = append(turns, map[string]any{"role": role, key: parts})
	}
	if google {
		body := map[string]any{"contents": turns}
		if len(system) > 0 {
			body["systemInstruction"] = map[string]any{"parts": []any{map[string]any{"text": strings.Join(system, "\n\n")}}}
		}
		if s.MaxTokens > 0 {
			body["generationConfig"] = map[string]any{"maxOutputTokens": s.MaxTokens}
		}
		if len(tools) > 0 {
			ordered := orderedTools(tools)
			defs := make([]any, 0, len(ordered))
			for _, t := range ordered {
				defs = append(defs, map[string]any{"name": t.Name, "description": t.Description, "parametersJsonSchema": sanitizeGoogleSchema(t.Parameters)})
			}
			body["tools"] = []any{map[string]any{"functionDeclarations": defs}}
		}
		MergeParameterMaps(body, cloneOptions(s.Extra))
		return body
	}
	// Anthropic Messages prompt caching (Claude Code 3-breakpoint strategy):
	// 1) Last tool definition freezes the sorted tool schema block.
	// 2) Static system prompt block freezes identity/rules.
	// 3) Last cacheable history block caches accumulated multi-turn tool context.
	// Anthropic rejects cache_control on thinking, redacted_thinking, and empty
	// text blocks with HTTP 400; walk backward to the latest eligible block.
	ephemeralCache := func() map[string]any { return map[string]any{"type": "ephemeral"} }
	cacheableBlock := func(block map[string]any) bool {
		kind, _ := block["type"].(string)
		switch kind {
		case "", "thinking", "redacted_thinking":
			return false
		case "text":
			txt, _ := block["text"].(string)
			return txt != ""
		case "tool_result":
			switch c := block["content"].(type) {
			case string:
				return c != ""
			case []any:
				return len(c) > 0
			default:
				return c != nil
			}
		default:
			return true
		}
	}
	if len(turns) >= 2 {
		placed := false
		for ti := len(turns) - 2; ti >= 0 && !placed; ti-- {
			anchor, ok := turns[ti].(map[string]any)
			if !ok {
				continue
			}
			blocks, ok := anchor["content"].([]any)
			if !ok {
				continue
			}
			for bi := len(blocks) - 1; bi >= 0; bi-- {
				block, ok := blocks[bi].(map[string]any)
				if !ok || !cacheableBlock(block) {
					continue
				}
				if _, has := block["cache_control"]; !has {
					block["cache_control"] = ephemeralCache()
				}
				placed = true
				break
			}
		}
	}
	body := map[string]any{"model": s.Model, "messages": turns, "max_tokens": s.OutputLimit, "stream": stream}
	if sysText := strings.Join(system, "\n\n"); sysText != "" {
		body["system"] = []any{map[string]any{
			"type":          "text",
			"text":          sysText,
			"cache_control": ephemeralCache(),
		}}
	}
	if len(tools) > 0 {
		ordered := orderedTools(tools)
		defs := make([]any, 0, len(ordered))
		for i, t := range ordered {
			def := map[string]any{"name": t.Name, "description": t.Description, "input_schema": SanitizeOpenAIToolSchema(t.Parameters)}
			if i == len(ordered)-1 {
				def["cache_control"] = ephemeralCache()
			}
			defs = append(defs, def)
		}
		body["tools"] = defs
	}
	MergeParameterMaps(body, cloneOptions(s.Extra))
	return body
}
