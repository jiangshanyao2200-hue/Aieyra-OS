// AI-CHAIN: core.provider -> core.sanitizer | No network. Request, decoder, application state and account scopes share a single route. | studio | studio.orders
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"slices"
	"strings"
	"testing"
	"time"
)

type offlineSearchWire func(*http.Request) (*http.Response, error)

func (f offlineSearchWire) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestToolSearchExplicitFallbacks(t *testing.T) {
	s := Defaults()
	s.APIProtocol = ProtocolResponses
	s.APIKey = "fixture"
	defs := []ToolDefinition{{Type: "function", Name: "glob_files"}, {Type: "function", Name: "toolbox"}}
	for _, tc := range []struct {
		kind, url, model, global, legacy, format string
		on                                       bool
	}{
		{"deepseek", DefaultBaseURL, ModelFlash, "", "", "", true},
		{"deepseek", DefaultBaseURL, ModelFlash, "1", "0", "", false},
		{"deepseek", DefaultBaseURL, ModelFlash, "0", "1", "", false},
		{"deepseek", DefaultBaseURL, ModelV4Pro, "1", "1", "", false},
		{"openai", "https://api.openai.com/v1", "gpt-5.4", "auto", "0", "", true},
		{"openai", "https://api.openai.com/v1", "gpt-5.4-mini", "1", "", "", true},
		{"openai", "https://api.openai.com/v1", "gpt-5.4-nano", "1", "", "", false},
		{"openai", "https://api.openai.com/v1", "gpt-5.5", "1", "", "json_object", false},
		{"openai", "https://api.openai.com/v1", "gpt-6.3-astra", "off", "1", "", false},
		{"openai", "https://relay.invalid/v1", "gpt-5.5", "1", "1", "", false},
	} {
		s.Adapter, s.BaseURL, s.Model, s.ResponseFormat = tc.kind, tc.url, tc.model, tc.format
		t.Setenv("AIEYRA_TOOL_SEARCH", tc.global)
		t.Setenv("AIEYRA_DEEPSEEK_TOOL_SEARCH", tc.legacy)
		req := BuildResponsesRequest(s, nil, false, defs)
		visible, on := s.declaredTools(nil, defs)
		if req.Features().ToolSearch != tc.on || on != tc.on || slices.ContainsFunc(visible, func(d ToolDefinition) bool { return d.Name == "glob_files" }) == on {
			t.Fatal(tc, visible)
		}
		if !slices.ContainsFunc(visible, func(d ToolDefinition) bool { return d.Name == "toolbox" }) {
			t.Fatal("missing toolbox")
		}
	}
}

func TestToolSearchRoundTrip(t *testing.T) {
	t.Setenv("AIEYRA_TOOL_SEARCH", "")
	t.Setenv("AIEYRA_DEEPSEEK_TOOL_SEARCH", "")
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	defs := []ToolDefinition{{Type: "function", Name: "glob_files", Description: "visible after lookup", Parameters: schemaObject(map[string]any{"pattern": schemaString()}, "pattern")}, ToolboxDefinition()}
	ds := Defaults()
	ds.Adapter, ds.Model, ds.APIProtocol, ds.BaseURL, ds.APIKey, ds.Stream = "deepseek", ModelFlash, ProtocolResponses, DefaultBaseURL, "dummy", boolRef(false)
	g := *ds
	g.Adapter, g.Model, g.BaseURL = "openai", "gpt-5.5", "https://api.openai.com/v1"
	for _, v := range []struct {
		name  string
		s     *Settings
		other *Settings
	}{{"deepseek", ds, &g}, {"openai", &g, ds}} {
		t.Run(v.name, func(t *testing.T) {
			s := v.s
			count := 0
			var observed []string
			transport := offlineSearchWire(func(r *http.Request) (*http.Response, error) {
				count++
				data, e := io.ReadAll(r.Body)
				if e != nil {
					return nil, e
				}
				observed = append(observed, string(data))
				if r.URL.String() != s.BaseURL+"/responses" || count > 3 {
					return nil, fmt.Errorf("unexpected request %s", r.URL)
				}
				result := map[string]any{"id": fmt.Sprintf("resp_%d", count), "status": "completed", "model": s.Model}
				usage := map[string]any{"input_tokens": 66, "output_tokens": 4, "total_tokens": 70}
				row := map[string]any{}
				switch count {
				case 1:
					row = map[string]any{"type": "tool_search_call", "execution": "client", "id": "tsc_local", "call_id": "find_1", "status": "completed", "arguments": map[string]string{"query": "glob_files"}}
				case 2:
					row = map[string]any{"type": "function_call", "id": "fc_local", "call_id": "locate_1", "name": "glob_files", "arguments": `{"pattern":"*.txt"}`}
					usage["input_tokens_details"] = map[string]int{"cached_tokens": 0}
				case 3:
					row = map[string]any{"type": "message", "role": "assistant", "content": []any{map[string]string{"type": "output_text", "text": "receipt confirmed"}}}
					usage["input_tokens_details"] = map[string]int{"cached_tokens": 47}
				}
				result["output"] = []any{row}
				result["usage"] = usage
				return &http.Response{StatusCode: 200, Status: "200 OK", Header: http.Header{"Content-Type": []string{"application/json"}}, Body: io.NopCloser(strings.NewReader(string(rawJSON(result)))), Request: r}, nil
			})
			history := []Message{{Role: RoleUser, Content: "goal: check receipt canvas-q17, A1#2 v2"}}
			client := newModelClient(s, &http.Client{Transport: transport})
			for turn := 0; turn < 3; turn++ {
				now, active := s.declaredTools(history, defs)
				if !active || slices.ContainsFunc(now, func(d ToolDefinition) bool { return d.Name == "glob_files" }) != (turn > 0) {
					t.Fatal("declarations", turn, now)
				}
				msg, u, err := completeAgent(ctx, client, s, history, defs)
				if err != nil || u == nil || msg.Provider != s.ProviderIdentity() {
					t.Fatal(turn, msg, err)
				}
				n, known := u.CachedTokens()
				if known != (turn != 0) || n != []int{0, 0, 47}[turn] {
					t.Fatal(n, known, u)
				}
				history = append(history, msg)
				if turn == 0 && (msg.FinishReason != "tool_search" || len(msg.ToolCalls) != 0) {
					t.Fatal("discovery ran a tool")
				}
				if turn == 1 {
					if len(msg.ToolCalls) != 1 || msg.ToolCalls[0].Function.Name != "glob_files" {
						t.Fatal(msg)
					}
					history = append(history, Message{Role: RoleTool, ToolCallID: msg.ToolCalls[0].ID, Name: "glob_files", Content: "evidence.txt"})
				}
				if turn == 2 && msg.Content != "receipt confirmed" {
					t.Fatal(msg)
				}
			}
			if count != 3 || len(observed) != 3 {
				t.Fatal("not exactly three requests", count)
			}
			for i, b := range observed {
				if !strings.Contains(b, `"type":"tool_search"`) || strings.Contains(b, "previous_response_id") || strings.Contains(b, "visible after lookup") != (i > 0) || strings.Contains(b, "evidence.txt") != (i == 2) {
					t.Fatal("bad request", i)
				}
				if i > 0 {
					var wire struct {
						Input []struct {
							Type, Status string
							CallID       string `json:"call_id"`
							Tools        []ToolDefinition
						}
					}
					if e := json.Unmarshal([]byte(b), &wire); e != nil {
						t.Fatal(e)
					}
					results := 0
					for _, item := range wire.Input {
						if item.Type == "tool_search_output" {
							results++
							if item.CallID != "find_1" || len(item.Tools) != 1 || item.Tools[0].Name != "glob_files" || (item.Status == "completed") != s.GenericAdapter() {
								t.Fatal(item)
							}
						}
					}
					if results != 1 {
						t.Fatal("incomplete pair")
					}
				}
			}
			next := v.other
			now, on := next.declaredTools(history, defs)
			if len(now) != 1 || now[0].Name != "toolbox" || !on {
				t.Fatal("old tool in new scope")
			}
			switched := string(rawJSON(BuildResponsesRequest(next, history, false, defs)))
			for _, hidden := range []string{"tsc_local", "find_1", "fc_local", "visible after lookup", "previous_response_id", "tool_search_output"} {
				if strings.Contains(switched, hidden) {
					t.Fatal("cross-provider leak", hidden)
				}
			}
			for _, fact := range []string{"canvas-q17", "A1#2 v2", "evidence.txt", "receipt confirmed"} {
				if !strings.Contains(switched, fact) {
					t.Fatal("lost work fact", fact)
				}
			}
			t.Setenv("AIEYRA_TOOL_SEARCH", "0")
			plain := string(rawJSON(BuildResponsesRequest(s, history, false, defs)))
			if strings.Contains(plain, "tool_search") || !strings.Contains(plain, "visible after lookup") || !strings.Contains(plain, "evidence.txt") {
				t.Fatal("lost normal declarations")
			}
		})
	}
}
