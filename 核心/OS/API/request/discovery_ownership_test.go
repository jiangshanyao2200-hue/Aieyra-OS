// AI-CHAIN: core.provider -> core.sanitizer | Only live definitions are considered on replay. | models | models.binding
package request

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestDiscoveryVisibleDeclarations(t *testing.T) {
	const provider = "wire|scope:x"
	call := rawJSON(map[string]any{"type": "tool_search_call", "execution": "client", "call_id": "unique", "arguments": map[string]string{"query": "GLOB_FILES", "schema": "bad-argument"}, "tools": "untrusted"})
	stale := rawJSON(map[string]any{"type": "tool_search_output", "execution": "client", "call_id": "unique", "tools": "forged"})
	broken := rawJSON(map[string]any{"type": "tool_search_call", "execution": "client", "call_id": "blocked", "status": "incomplete", "arguments": map[string]string{"query": "view_image"}})
	defs := []ToolDefinition{{Type: "function", Name: "view_image"}, {Type: "function", Name: "toolbox"}, {Type: "function", Name: "glob_files", Description: "trusted file list"}}
	for _, tc := range []struct {
		name                                string
		generic, disabled, foreign, revoked bool
	}{
		{"openai", true, false, false, false}, {"deepseek", false, false, false, false}, {"generic without discovery", true, true, false, false}, {"deepseek without discovery", false, true, false, false}, {"other provider", true, false, true, false}, {"removed", true, false, false, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			history := []Message{{Role: RoleUser, Content: "goal"}, {Provider: provider, Role: RoleAssistant, ResponseItems: []json.RawMessage{call, stale, call, broken}}}
			if tc.foreign {
				history[1].Provider = "other"
			}
			selected := defs
			if tc.revoked {
				selected = defs[:2]
			}
			s := Profile{Model: "x", Provider: provider, Generic: tc.generic, ToolSearchStatus: tc.generic}
			req := BuildResponses(s, history, true, selected, nil)
			if !tc.disabled {
				req.EnableDiscovery()
			}
			b, err := json.Marshal(req)
			if err != nil {
				t.Fatal(err)
			}
			data := string(b)
			for _, secret := range []string{"untrusted", "forged", "bad-argument", "blocked"} {
				if strings.Contains(data, secret) {
					t.Fatal(data)
				}
			}
			if !strings.Contains(data, "goal") {
				t.Fatal("portable fact lost")
			}
			if tc.disabled || tc.foreign {
				if strings.Contains(data, "tool_search_call") || strings.Contains(data, "tool_search_output") {
					t.Fatal(data)
				}
			} else {
				if strings.Count(data, "tool_search_call") != 1 || strings.Count(data, "tool_search_output") != 1 || strings.Contains(data, "trusted file list") == tc.revoked || strings.Contains(data, `"status":"completed"`) != tc.generic {
					t.Fatal(data)
				}
			}
			if !tc.disabled {
				active, on := DiscoveryDeclarations(provider, tc.generic, history, selected)
				if !on || len(active) == 0 || active[0].Name != "toolbox" {
					t.Fatal(active)
				}
				if tc.revoked || tc.foreign {
					if len(active) != 1 {
						t.Fatal(active)
					}
				} else if len(active) != 2 || active[1].Name != "glob_files" {
					t.Fatal(active)
				}
			}
			if again, _ := json.Marshal(req); string(again) != data {
				t.Fatal("not deterministic")
			}
		})
	}
	for _, d := range []ToolDefinition{{Type: "web_search"}, {Type: "function", Name: "deepseek_web_search"}, {Type: "function", Name: "deepseek_read_url"}, {Type: "function", Name: "tool_search"}} {
		req := BuildResponses(Profile{}, nil, false, append(defs, d), nil)
		req.EnableDiscovery()
		if req.Features().ToolSearch {
			t.Fatal("incompatible declaration", d)
		}
	}
}
