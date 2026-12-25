package request

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestDiscoveryRecomputesAuthorizedToolsOnReplay(t *testing.T) {
	def := ToolDefinition{Type: "function", Name: "glob_files", Description: "current glob"}
	other := ToolDefinition{Type: "function", Name: "view_image"}
	profile := Profile{Provider: "official", Model: "deepseek-flash"}
	for _, tc := range []struct {
		name, query          string
		enable               bool
		defs                 []ToolDefinition
		wantOutput, wantGlob bool
	}{
		{"authorized", "glob_files", true, []ToolDefinition{def}, true, true},
		{"no substring lookup", "not_glob_files", true, []ToolDefinition{def}, true, false},
		{"permission revoked", "glob_files", true, []ToolDefinition{other}, true, false},
		{"all removed", "glob_files", true, nil, false, false},
		{"feature disabled", "glob_files", false, []ToolDefinition{def}, false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			call := rawJSON(map[string]any{"type": "tool_search_call", "execution": "client", "call_id": "id1", "arguments": map[string]string{"query": tc.query}})
			stale := rawJSON(map[string]any{"type": "tool_search_output", "call_id": "id1", "tools": []string{"untrusted"}})
			req := BuildResponses(profile, []Message{{Role: RoleAssistant, Provider: profile.Provider, ResponseItems: []json.RawMessage{call, stale}}, {Role: RoleUser, Content: "next"}}, true, tc.defs, nil)
			if tc.enable {
				req.EnableDiscovery()
			}
			b, err := json.Marshal(req)
			if err != nil {
				t.Fatal(err)
			}
			again, err := json.Marshal(req)
			if err != nil || string(b) != string(again) {
				t.Fatal("marshal changed replay")
			}
			var data struct{ Input []json.RawMessage }
			if json.Unmarshal(b, &data) != nil {
				t.Fatal("bad request")
			}
			wire, _ := json.Marshal(data.Input)
			s := string(wire)
			if strings.Contains(s, "untrusted") || !strings.Contains(s, "next") || strings.Contains(s, "current glob") != tc.wantGlob || strings.Contains(s, "tool_search_call") != tc.wantOutput || strings.Contains(s, "tool_search_output") != tc.wantOutput {
				t.Fatalf("unexpected replay %s", s)
			}
		})
	}
}

func TestNativePatchReplayAndFallback(t *testing.T) {
	profile := Profile{Provider: "official", Model: "deepseek-flash"}
	def := ToolDefinition{Type: "function", Name: "apply_patch"}
	raw := rawJSON(map[string]string{"type": "custom_tool_call", "name": "apply_patch", "call_id": "c1", "input": "opaque patch"})
	msgs := []Message{{Provider: "official", Role: RoleAssistant, ResponseItems: []json.RawMessage{raw}, ToolCalls: []ToolCall{{ID: "c1"}}}, {Role: RoleTool, ToolCallID: "c1", Content: "ok"}}
	req := BuildResponses(profile, msgs, true, []ToolDefinition{def}, nil)
	req.EnableNativePatch()
	if !req.Features().NativePatch || req.Tools[0].Type != "function" {
		t.Fatal("changed shared declaration")
	}
	b, err := json.Marshal(req)
	if err != nil || !strings.Contains(string(b), "custom_tool_call_output") || !strings.Contains(string(b), `"type":"custom"`) {
		t.Fatal("missing custom patch pairing")
	}
	profile.Provider = "relay"
	profile.Generic = true
	req = BuildResponses(profile, msgs, true, nil, nil)
	req.EnableNativePatch()
	b, err = json.Marshal(req)
	if err != nil || req.Features().NativePatch || strings.Contains(string(b), "custom_tool_call") || strings.Contains(string(b), "opaque patch") || !strings.Contains(string(b), "function_call_output") {
		t.Fatal("foreign provider replay")
	}
}
