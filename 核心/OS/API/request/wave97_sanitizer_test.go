package request

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestWave97UntaggedLegacyDoesNotCrossIntoNamedProviderAndDiscoveryRequiresAssistantRole(t *testing.T) {
	// 1) Untagged message (Provider == "") MUST NOT be treated as same-origin for a named non-generic provider.
	if sameOrigin("", "https://api.anthropic.com|anthropic_messages|claude-4", false) {
		t.Fatal("untagged message must not match named non-generic targetProvider")
	}
	// Legacy untagged-to-untagged non-generic remains compatible.
	if !sameOrigin("", "", false) {
		t.Fatal("legacy untagged-to-untagged non-generic should remain compatible")
	}

	// 2) DiscoveryDeclarations MUST ignore ResponseItems on non-assistant (user/tool) messages.
	const provider = "wire|scope:w97"
	call := rawJSON(map[string]any{
		"type":      "tool_search_call",
		"execution": "client",
		"call_id":   "c1",
		"arguments": map[string]string{"query": "glob_files"},
	})
	defs := []ToolDefinition{
		{Type: "function", Name: "toolbox"},
		{Type: "function", Name: "glob_files"},
	}
	spoofHistory := []Message{
		{Role: RoleUser, Provider: provider, Content: "hi", ResponseItems: []json.RawMessage{call}},
	}
	active, on := DiscoveryDeclarations(provider, true, spoofHistory, defs)
	if !on || len(active) != 1 || active[0].Name != "toolbox" {
		t.Fatalf("non-assistant ResponseItems must not unlock deferred tool, got %+v", active)
	}

	// 3) Untagged assistant NativeContent is stripped when targeting a named non-generic provider.
	history := []Message{
		{Role: RoleUser, Content: "hi"},
		{
			Role:             RoleAssistant,
			Provider:         "",
			Content:          "ok",
			ReasoningContent: "LEAKED_LEGACY_THOUGHT",
			NativeContent:    json.RawMessage(`[{"type":"thinking","thinking":"LEAKED_LEGACY_BLOB","signature":"sig"}]`),
		},
	}
	sanitized := sanitizeCrossProtocolToolIDs(history, Profile{
		Model:    "claude-4",
		Protocol: ProtocolMessages,
		Provider: "https://api.anthropic.com|anthropic_messages|claude-4",
		Generic:  false,
	})
	b, _ := json.Marshal(sanitized)
	if strings.Contains(string(b), "LEAKED_LEGACY_") {
		t.Fatalf("untagged legacy opaque blobs leaked into named provider: %s", string(b))
	}
}
