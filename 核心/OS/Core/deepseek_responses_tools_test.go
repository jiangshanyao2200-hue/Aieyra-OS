// AI-CHAIN: core.provider -> core.codec | Official Responses tool selection and stateless continuation. | models | models.binding
package CORE

import (
	"context"
	"fmt"
	"net/http"
	"strings"
	"testing"
)

func deepSeekResponsesFixture(stream bool, output string) string {
	body := `{"id":"resp_1","status":"completed","usage":{"input_tokens":29,"output_tokens":7},"output":[` + output + `]}`
	if stream {
		// DeepSeek ends at response.completed without a [DONE] sentinel.
		return "event: response.completed\ndata: " + `{"type":"response.completed","sequence_number":0,"response":` + strings.ReplaceAll(body, "\n", "") + "}\n\n"
	}
	return body
}

func TestDeepSeekResponsesToolLifecycle(t *testing.T) {
	for _, stream := range []bool{false, true} {
		t.Run(fmt.Sprintf("stream=%t", stream), func(t *testing.T) {
			s := deepSeekChatSettings(stream)
			s.APIProtocol = ProtocolResponses
			const calls = `{"type":"reasoning","content":[{"type":"reasoning_text","text":"turn-marker"}]},
				{"type":"function_call","call_id":"first","name":"lookup","arguments":"{\"key\":1}"},
				{"type":"function_call","call_id":"second","name":"lookup","arguments":"{\"key\":2}"}`
			const done = `{"type":"message","role":"assistant","content":[{"type":"output_text","text":"completed"}]}`
			f := &deepSeekChatFixture{replies: []string{
				deepSeekResponsesFixture(stream, calls), deepSeekResponsesFixture(stream, done), deepSeekResponsesFixture(stream, calls),
			}}
			c := newModelClient(s, &http.Client{Transport: f})
			history := []Message{{Role: RoleUser, Content: "first turn"}}
			run := func(ctx context.Context) Message {
				t.Helper()
				m, usage, err := completeAgent(ctx, c, s, history, []ToolDefinition{{Type: "function", Name: "lookup"}})
				if err != nil || usage == nil || usage.PromptTokens != 29 {
					t.Fatalf("model request failed: %v, usage %#v", err, usage)
				}
				return m
			}
			// Required selects a function, not a call count. The caller must
			// still see both calls before deciding whether to accept the batch.
			first := run(context.WithValue(context.Background(), singleFunctionKey{}, "lookup"))
			if len(first.ToolCalls) != 2 || first.ToolCalls[0].ID != "first" || first.ToolCalls[1].ID != "second" || len(first.ResponseItems) != 3 {
				t.Fatal("lost a parallel function or native reasoning item")
			}
			history = append(history, first, Message{Role: RoleTool, ToolCallID: "second", Content: "ok"}, Message{Role: RoleTool, ToolCallID: "first"})
			second := run(context.Background())
			history = append(history, second, Message{Role: RoleUser, Content: "new turn"})
			again := run(context.Background())
			if len(again.ToolCalls) != 2 || again.ToolCalls[0].ID != "first" {
				t.Fatal("a new turn's call ID was rewritten")
			}
			for i, body := range f.bodies {
				if body["model"] != ModelFlash || body["reasoning"].(map[string]any)["effort"] != "high" ||
					body["tool_choice"] != []string{"required", "auto", "auto"}[i] {
					t.Fatalf("request %d lost its effort or tool choice", i)
				}
				for _, field := range []string{"previous_response_id", "include", "stream_options", "prompt_cache_key"} {
					if _, exists := body[field]; exists {
						t.Fatalf("stateless request unexpectedly contained %s", field)
					}
				}
				if i == 0 {
					continue
				}
				rows := body["input"].([]any)
				if len(rows) != 4+i*2 || rows[1].(map[string]any)["type"] != "reasoning" ||
					rows[2].(map[string]any)["call_id"] != "first" || rows[3].(map[string]any)["call_id"] != "second" ||
					rows[4].(map[string]any)["type"] != "function_call_output" || rows[4].(map[string]any)["call_id"] != "second" ||
					rows[4].(map[string]any)["output"] != "ok" || rows[5].(map[string]any)["call_id"] != "first" ||
					rows[5].(map[string]any)["output"] != "" {
					t.Fatalf("request %d lost a reasoning item or paired receipt", i)
				}
			}
		})
	}
}

func TestDeepSeekResponsesInvalidTools(t *testing.T) {
	for _, stream := range []bool{false, true} {
		for _, tc := range []struct {
			name, model, adapter, url, schema string
			reject                            bool
		}{
			{"official", ModelFlash, "deepseek", DefaultBaseURL, "object", true},
			{"gpt", "gpt-6.3-astra", "openai", "https://relay.invalid/v1", "object", true},
			{"alias", ModelFlash, "deepseek", "https://relay.invalid/v1", "object", false},
			{"freeform", ModelFlash, "deepseek", DefaultBaseURL, "array", false},
		} {
			t.Run(fmt.Sprintf("%s/stream=%t", tc.name, stream), func(t *testing.T) {
				s := deepSeekChatSettings(stream)
				s.APIProtocol, s.Model, s.Adapter, s.BaseURL = ProtocolResponses, tc.model, tc.adapter, tc.url
				const output = `{"type":"function_call","call_id":"first","name":"lookup","arguments":"[]"}`
				f := &deepSeekChatFixture{replies: []string{deepSeekResponsesFixture(stream, output)}}
				c := newModelClient(s, &http.Client{Transport: f})
				tools := []ToolDefinition{{Type: "function", Name: "lookup", Parameters: map[string]any{"type": tc.schema}}}
				m, u, err := completeAgent(context.Background(), c, s, []Message{{Role: RoleUser, Content: "test"}}, tools)
				if (err != nil) != tc.reject || u == nil || u.PromptTokens != 29 || (len(m.ToolCalls) == 0) != tc.reject || len(f.bodies) != 1 {
					t.Fatalf("expected rejection %t, got %v, calls %d, usage %#v", tc.reject, err, len(m.ToolCalls), u)
				}
			})
		}
	}
}
