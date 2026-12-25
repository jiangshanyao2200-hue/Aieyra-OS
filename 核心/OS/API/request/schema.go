// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/request/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: IsGPTFamilyModel; IsGPTReasoningModel; IsGeminiFamilyModel; decodeSchemaNode; hasRegexLookaround; orderedTools; schemaFormat; root; value; named; unionType; nullRequired; object; SanitizeOpenAIToolSchema; sanitizeGoogleSchema; PrepareChatTools
// Impact: python -B scripts/code-atlas.py show API/request/schema.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package request

import (
	"bytes"
	"encoding/json"
	"io"
	"slices"
	"strings"
)

// IsGPTFamilyModel identifies OpenAI GPT / o-series / Codex text and reasoning
// models (excluding dedicated image, audio, TTS, whisper, embedding, and realtime models).
func IsGPTFamilyModel(model string) bool {
	m := strings.ToLower(strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(model), "openai/")))
	if m == "" {
		return false
	}
	for _, excluded := range []string{"image", "-tts", "-audio", "whisper", "embedding", "realtime"} {
		if strings.Contains(m, excluded) {
			return false
		}
	}
	return strings.HasPrefix(m, "gpt-") ||
		strings.HasPrefix(m, "codex-") ||
		m == "o1" || strings.HasPrefix(m, "o1-") ||
		m == "o3" || strings.HasPrefix(m, "o3-") ||
		strings.HasPrefix(m, "o4-")
}

// IsGPTReasoningModel identifies OpenAI reasoning-capable GPT / o-series / Codex
// models that support `include: ["reasoning.encrypted_content"]`. Non-reasoning
// legacy GPT models (gpt-4o, gpt-4.1, gpt-3.5) should not request encrypted reasoning.
func IsGPTReasoningModel(model string) bool {
	if !IsGPTFamilyModel(model) {
		return false
	}
	m := strings.ToLower(strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(model), "openai/")))
	return strings.HasPrefix(m, "gpt-5") ||
		strings.HasPrefix(m, "gpt-6") ||
		strings.HasPrefix(m, "gpt-daybreak") ||
		strings.HasPrefix(m, "codex-") ||
		m == "o1" || strings.HasPrefix(m, "o1-") ||
		m == "o3" || strings.HasPrefix(m, "o3-") ||
		strings.HasPrefix(m, "o4-")
}

// IsGeminiFamilyModel identifies Google Gemini / Gemma text and multimodal models
// (excluding dedicated embedding, TTS, and pure image-generation models).
func IsGeminiFamilyModel(model string) bool {
	m := strings.ToLower(strings.TrimSpace(model))
	m = strings.TrimPrefix(m, "models/")
	m = strings.TrimPrefix(m, "google/")
	if m == "" {
		return false
	}
	for _, excluded := range []string{"embedding", "-tts", "-image"} {
		if strings.Contains(m, excluded) {
			return false
		}
	}
	return strings.HasPrefix(m, "gemini-") || strings.HasPrefix(m, "gemma-")
}

func decodeSchemaNode(v any) any {
	var data []byte
	switch raw := v.(type) {
	case json.RawMessage:
		data = raw
	case []byte:
		data = raw
	default:
		return v
	}
	// Schema bounds can exceed float64's exact integer range.
	dec := json.NewDecoder(bytes.NewReader(data))
	dec.UseNumber()
	var node map[string]any
	if dec.Decode(&node) != nil || dec.Decode(new(any)) != io.EOF {
		return nil
	}
	return node
}

func hasRegexLookaround(pattern string) bool {
	return strings.Contains(pattern, "(?=") ||
		strings.Contains(pattern, "(?!") ||
		strings.Contains(pattern, "(?<=") ||
		strings.Contains(pattern, "(?<!")
}

// Tool definitions are ordered on a copy. Preserve duplicate-name order and
// the provider-specific cache marker on the final definition.
func orderedTools(tools []ToolDefinition) []ToolDefinition {
	if len(tools) == 0 {
		return nil
	}
	ordered := slices.Clone(tools)
	slices.SortStableFunc(ordered, func(a, b ToolDefinition) int { return strings.Compare(a.Name, b.Name) })
	return ordered
}

type schemaFormat uint8

const (
	openAISchema schemaFormat = iota
	googleSchema
)

// SanitizeOpenAIToolSchema normalizes tool parameters without changing the
// original definition. Chat and Responses use the same wire schema.
func SanitizeOpenAIToolSchema(v any) any { return openAISchema.root(v) }
func sanitizeGoogleSchema(v any) any     { return googleSchema.root(v) }

func (format schemaFormat) root(v any) map[string]any {
	node, _ := decodeSchemaNode(v).(map[string]any)
	root := format.object(node)
	if t := root["type"]; t == nil || t == "" {
		root["type"] = "object"
	}
	if root["type"] == "object" && root["properties"] == nil {
		root["properties"] = map[string]any{}
	}
	return root
}

func (format schemaFormat) value(v any) any {
	switch n := v.(type) {
	case map[string]any:
		return format.object(n)
	case []any:
		if n == nil {
			return []any(nil)
		}
		items := make([]any, len(n))
		for i, item := range n {
			items[i] = format.value(item)
		}
		return items
	default:
		return cloneValue(v)
	}
}

// Map keys here are application-defined names, even when spelled "const",
// "strict" or "type". Only their values are schemas.
func (format schemaFormat) named(v any) any {
	fields, ok := v.(map[string]any)
	if !ok {
		return format.value(v)
	}
	out := make(map[string]any, len(fields))
	for name, field := range fields {
		out[name] = format.value(field)
	}
	return out
}

func unionType(v any) (primary string, nullable bool) {
	add := func(s string) {
		if s == "null" {
			nullable = true
		} else if primary == "" {
			primary = s
		}
	}
	switch types := v.(type) {
	case []any:
		for _, item := range types {
			if s, ok := item.(string); ok {
				add(s)
			}
		}
	case []string:
		for _, s := range types {
			add(s)
		}
	}
	return
}

func nullRequired(v any) bool {
	switch list := v.(type) {
	case []string:
		return list == nil
	case []any:
		return list == nil
	default:
		return v == nil
	}
}

func (format schemaFormat) object(node map[string]any) map[string]any {
	out := make(map[string]any, len(node))
	nullable := false
	for k, v := range node {
		switch k {
		case "properties", "$defs", "definitions", "dependentSchemas":
			out[k] = format.named(v)
			continue
		case "patternProperties":
			if format != googleSchema {
				out[k] = format.named(v)
			}
			continue
		case "additionalProperties", "$schema", "$id", "strict", "deprecated", "$comment":
			if format == googleSchema {
				continue
			}
		case "required":
			if nullRequired(v) {
				continue
			}
		case "pattern":
			if pat, ok := v.(string); ok && hasRegexLookaround(pat) {
				continue
			}
		case "type":
			if format == googleSchema {
				if primary, allowsNull := unionType(v); primary != "" {
					out[k] = primary
					nullable = allowsNull
					continue
				}
			}
		case "const":
			if format == googleSchema {
				if _, explicit := node["enum"]; !explicit {
					out["enum"] = []any{cloneValue(v)}
				}
			} else {
				out[k] = cloneValue(v)
			}
			continue
		case "examples", "default", "enum":
			// Data literals may themselves contain keys named after schema keywords.
			if k != "examples" || format != googleSchema {
				out[k] = cloneValue(v)
			}
			continue
		}
		out[k] = format.value(v)
	}
	// The union is authoritative regardless of Go map iteration order.
	if nullable {
		out["nullable"] = true
	}
	return out
}

// PrepareChatTools sorts tool definitions deterministically by Name and
// sanitizes each parameter schema for OpenAI and OpenAI-compatible relays.
func PrepareChatTools(tools []ToolDefinition) []ChatToolDefinition {
	if len(tools) == 0 {
		return nil
	}
	ordered := orderedTools(tools)
	out := make([]ChatToolDefinition, 0, len(ordered))
	for _, t := range ordered {
		t.Parameters = SanitizeOpenAIToolSchema(t.Parameters)
		out = append(out, ChatToolDefinition{Type: "function", Function: t})
	}
	return out
}
