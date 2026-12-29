// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: API/request/AGENTS.md | ring 0
// Chains: protocol.unified
// Regions: sameOrigin; normalizeToolCallID; sanitizeMessagesForWire
// Impact: python -B scripts/code-atlas.py show API/request/sanitizer.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package request

import (
	"crypto/sha256"
	"encoding/hex"
	"slices"
	"strconv"
	"strings"
)

// AI-NODE: core.sanitizer | 跨协议上下文净洗边界 | API/request/sanitizer.go | eyra.model
// AI-CHAIN: core.provider -> core.sanitizer | 同源严格透传与跨协议净洗 | eyra | eyra.model
// sameOrigin returns true only when a persisted assistant message was produced by the
// exact same provider identity (BaseURL + Protocol + Model [+ path/adapter]).
// When switching models, relays, or protocols mid-session, opaque provider fields
// (ResponseItems, NativeContent, ReasoningDetails, ExtraContent) must never cross the boundary.
func sameOrigin(msgProvider, targetProvider string, targetGeneric bool) bool {
	if msgProvider == "" {
		return targetProvider == "" && !targetGeneric
	}
	return targetProvider != "" && msgProvider == targetProvider
}

// normalizeToolCallID normalizes foreign tool_call_id values when a conversation crosses
// protocols or providers so every target wire protocol receives a valid, deterministic ID.
func normalizeToolCallID(id string, targetProtocol string) string {
	id = strings.TrimSpace(id)
	if id == "" {
		return ""
	}
	if targetProtocol == ProtocolGoogle {
		return id
	}
	// Anthropic Messages and strict OpenAI-compatible relays require [a-zA-Z0-9_-]
	// and cap call_id length at 64 chars. Keep already-clean IDs untouched so
	// within-session call/result pairing stays bit-for-bit identical.
	clean := true
	if len(id) > 64 {
		clean = false
	} else {
		for i := 0; i < len(id); i++ {
			c := id[i]
			if !((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '-') {
				clean = false
				break
			}
		}
	}
	if clean {
		return id
	}
	var b strings.Builder
	b.Grow(min(len(id), 48))
	for i := 0; i < len(id) && b.Len() < 40; i++ {
		c := id[i]
		if (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '-' {
			b.WriteByte(c)
		} else {
			b.WriteByte('_')
		}
	}
	sum := sha256.Sum256([]byte(id))
	prefix := b.String()
	if prefix == "" {
		prefix = "call"
	}
	return prefix + "_" + hex.EncodeToString(sum[:6])
}

// Normalize only foreign calls. A same-origin native item may carry an ID
// covered by a signature. Its matching tool result must keep the exact ID,
// even in a history that also contains calls from another connection.
func sanitizeCrossProtocolToolIDs(messages []Message, s Profile) []Message {
	foreign := false
	reserved := map[string]bool{}
	for _, m := range messages {
		if m.Role != RoleAssistant {
			continue
		}
		if !sameOrigin(m.Provider, s.Provider, s.Generic) {
			foreign = true
			continue
		}
		for _, c := range m.ToolCalls {
			reserved[c.ID] = true
		}
	}
	if !foreign {
		return messages
	}
	out := append([]Message(nil), messages...)
	// A hosted search, tool discovery, or thinking-only step from another provider
	// has no portable content once foreign private payloads are stripped.
	// Dropping just its metadata would leave an invalid empty assistant turn.
	out = slices.DeleteFunc(out, func(m Message) bool {
		return m.Role == RoleAssistant && !sameOrigin(m.Provider, s.Provider, s.Generic) &&
			(len(m.ResponseItems) > 0 || len(m.NativeContent) > 0 || len(m.ReasoningDetails) > 0 || len(m.ExtraContent) > 0 || m.ReasoningContent != "" || m.RouterReasoning != "" || len(m.IncompleteTools) > 0) &&
			m.Content == "" && len(m.ToolCalls) == 0 && len(m.Images) == 0
	})
	pending := map[string][]string{}
	for i := range out {
		m := &out[i]
		if m.Role == RoleTool {
			rawID := m.ToolCallID
			if queue := pending[rawID]; len(queue) > 0 {
				m.ToolCallID = queue[0]
				if len(queue) == 1 {
					delete(pending, rawID)
				} else {
					pending[rawID] = queue[1:]
				}
			}
			continue
		}
		if m.Role != RoleAssistant || sameOrigin(m.Provider, s.Provider, s.Generic) {
			clear(pending)
			continue
		}
		clear(pending)
		// The portable text and normalized function/result pair survive.
		// Neither a provider's private reconstruction nor its signatures do.
		m.ResponseItems, m.NativeContent, m.ReasoningDetails, m.ExtraContent, m.SignedToolNames, m.IncompleteTools = nil, nil, nil, nil, nil, nil
		m.ResponseID, m.ReasoningContent, m.RouterReasoning = "", "", ""
		if len(m.ToolCalls) == 0 {
			continue
		}
		m.ToolCalls = append([]ToolCall(nil), m.ToolCalls...)
		for j := range m.ToolCalls {
			call := &m.ToolCalls[j]
			call.ExtraContent = nil
			call.Index = nil
			raw := call.ID
			norm := normalizeToolCallID(raw, s.Protocol)
			for suffix := 0; reserved[norm] || norm == "" || s.Protocol == ProtocolGoogle && strings.HasPrefix(norm, "google_"); suffix++ {
				sum := sha256.Sum256([]byte(m.Provider + "\x00" + raw + "\x00" + strconv.Itoa(suffix)))
				norm = "call_" + hex.EncodeToString(sum[:12])
			}
			pending[raw] = append(pending[raw], norm)
			reserved[norm] = true
			call.ID = norm
		}
	}
	return out
}
