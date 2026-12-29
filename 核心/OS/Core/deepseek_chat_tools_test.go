// AI-CHAIN: core.provider -> core.sanitizer | In-memory DeepSeek Chat request and tool lifecycle. | models | models.binding
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"
)

// Exercise the configured official route without opening a socket or reading
// a profile. Repeated calls and implicit retries are observable.
type deepSeekChatFixture struct {
	replies []string
	bodies  []map[string]any
}

func (f *deepSeekChatFixture) RoundTrip(req *http.Request) (*http.Response, error) {
	defer req.Body.Close()
	var body map[string]any
	if err := json.NewDecoder(req.Body).Decode(&body); err != nil {
		return nil, err
	}
	i := len(f.bodies)
	f.bodies = append(f.bodies, body)
	if i >= len(f.replies) {
		return nil, fmt.Errorf("unexpected extra model request")
	}
	contentType := "application/json"
	if body["stream"] == true {
		contentType = "text/event-stream"
	}
	return &http.Response{StatusCode: 200, Header: http.Header{"Content-Type": {contentType}},
		Body: io.NopCloser(strings.NewReader(f.replies[i])), Request: req}, nil
}

func deepSeekChatSettings(stream bool) *Settings {
	s := &Settings{Model: ModelFlash, APIProtocol: ProtocolChat, BaseURL: DefaultBaseURL + "/v1",
		Adapter: "deepseek", APIKey: "offline-fixture", ThinkingType: "enabled", ReasoningEffort: "high", IncludeUsage: true}
	s.SetStream(stream)
	return s
}

func TestDeepSeekChatToolChoice(t *testing.T) {
	for _, tc := range []struct {
		name, adapter, url, effort, choice string
		parallelFlag                       bool
	}{
		{"thinking", "deepseek", DefaultBaseURL, "max", "auto", false},
		{"off", "deepseek", DefaultBaseURL + "/v1", "none", "required", false},
		{"relay", "deepseek", "https://relay.invalid/v1", "high", "required", true},
		{"generic", "openai", "https://relay.invalid/v1", "high", "required", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s := deepSeekChatSettings(false)
			s.Adapter, s.BaseURL, s.ReasoningEffort = tc.adapter, tc.url, tc.effort
			f := &deepSeekChatFixture{replies: []string{`{"choices":[{"finish_reason":"tool_calls","message":{"role":"assistant","tool_calls":[{"type":"function","id":"c","function":{"name":"lookup","arguments":"{}"}}]}}]}`}}
			c := newModelClient(s, &http.Client{Transport: f})
			ctx := context.WithValue(context.Background(), singleFunctionKey{}, "lookup")
			answer, _, err := completeAgent(ctx, c, s, []Message{{Role: RoleUser, Content: "lookup"}}, []ToolDefinition{{Type: "function", Name: "lookup"}})
			if err != nil || len(answer.ToolCalls) != 1 || len(f.bodies) != 1 {
				t.Fatalf("calls %d, requests %d, err %v", len(answer.ToolCalls), len(f.bodies), err)
			}
			body := f.bodies[0]
			parallel, has := body["parallel_tool_calls"]
			if body["tool_choice"] != tc.choice || tc.parallelFlag != has || has && parallel != false || len(body["tools"].([]any)) != 1 {
				t.Fatalf("choice=%v parallel=%v", body["tool_choice"], parallel)
			}
			if tc.name == "thinking" && body["reasoning_effort"] != "max" {
				t.Fatal("single-tool selection disabled thinking")
			}
		})
	}
}

func TestDeepSeekChatTurnContinuity(t *testing.T) {
	for _, stream := range []bool{false, true} {
		t.Run(fmt.Sprintf("stream=%t", stream), func(t *testing.T) {
			s := deepSeekChatSettings(stream)
			first := `{"choices":[{"finish_reason":"tool_calls","message":{"role":"assistant","reasoning_content":"marker-a","tool_calls":[{"id":"a","type":"function","function":{"name":"lookup","arguments":"{\"n\":1}"}},{"id":"b","type":"function","function":{"name":"lookup","arguments":"{\"n\":2}"}}]}}],"usage":{"prompt_tokens":11}}`
			second := `{"choices":[{"finish_reason":"stop","message":{"role":"assistant","reasoning_content":"marker-b","content":"done"}}],"usage":{"prompt_tokens":13}}`
			if stream {
				// Slot 1 arrives first, then both calls finish in the same event.
				first = `data: {"choices":[{"index":0,"delta":{"reasoning_content":"mark"}}]}

data: {"choices":[{"index":0,"delta":{"reasoning_content":"er-a","tool_calls":[{"index":1,"id":"b","type":"function","function":{"name":"lookup","arguments":"{\"n\":"}},{"index":0,"id":"a","type":"function","function":{"name":"lookup","arguments":"{\"n\":"}}]}}]}

data: {"choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"function":{"arguments":"1}"}},{"index":1,"function":{"arguments":"2}"}}]}}]}

data: {"choices":[{"index":0,"delta":{},"finish_reason":"tool_calls"}],"usage":{"prompt_tokens":11}}

data: [DONE]

`
				second = `data: {"choices":[{"index":0,"delta":{"reasoning_content":"marker-b","content":"done"}}]}

data: {"choices":[{"index":0,"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":13}}

data: [DONE]

`
			}
			f := &deepSeekChatFixture{replies: []string{first, second, second}}
			c := newModelClient(s, &http.Client{Transport: f})
			history := []Message{{Role: RoleUser, Content: "inspect both"}}
			turn := func(tokens int) Message {
				t.Helper()
				m, usage, err := completeAgent(context.Background(), c, s, history, []ToolDefinition{{Type: "function", Name: "lookup"}})
				if err != nil || usage == nil || int(usage.PromptTokens) != tokens {
					t.Fatalf("unexpected turn: usage %#v, error %v", usage, err)
				}
				return m
			}
			batch := turn(11)
			if len(batch.ToolCalls) != 2 || batch.ToolCalls[0].ID != "a" || batch.ToolCalls[1].ID != "b" ||
				batch.ToolCalls[0].Function.Arguments != `{"n":1}` || batch.ToolCalls[1].Function.Arguments != `{"n":2}` {
				t.Fatal("parallel function identities or arguments changed")
			}
			history = append(history, batch, Message{Role: RoleTool, ToolCallID: "a", Content: "first"}, Message{Role: RoleTool, ToolCallID: "b", Content: "second"})
			reply := turn(13)
			history = append(history, reply, Message{Role: RoleUser, Content: "next turn"})
			turn(13)
			if len(f.bodies) != 3 {
				t.Fatalf("expected exactly three model calls, got %d", len(f.bodies))
			}
			for i, body := range f.bodies[1:] {
				rows := body["messages"].([]any)
				if body["model"] != ModelFlash || body["tool_choice"] != "auto" || body["reasoning_effort"] != "high" ||
					len(rows) != 4+i*2 || rows[1].(map[string]any)["reasoning_content"] != "marker-a" ||
					rows[2].(map[string]any)["tool_call_id"] != "a" || rows[3].(map[string]any)["tool_call_id"] != "b" ||
					i == 1 && rows[4].(map[string]any)["reasoning_content"] != "marker-b" {
					t.Fatalf("request %d lost a continuation field or tool result", i+2)
				}
			}
			s.Model = ModelV4Pro
			if strings.Contains(string(rawJSON(BuildRequest(s, history, stream))), "marker-") {
				t.Fatal("opaque reasoning crossed a provider identity change")
			}
		})
	}
}

func TestDeepSeekChatInterruptedWork(t *testing.T) {
	for _, stream := range []bool{false, true} {
		t.Run(fmt.Sprintf("stream=%t", stream), func(t *testing.T) {
			partial := `{"choices":[{"message":{"content":"partial"},"finish_reason":"aborted"}],"usage":{"prompt_tokens":8}}`
			full := `{"choices":[{"message":{"content":"recovered"},"finish_reason":"stop"}],"usage":{"prompt_tokens":9}}`
			if stream {
				asStream := func(s string) string {
					return "data: " + strings.Replace(s, "message", "delta", 1) + "\n\ndata: [DONE]\n\n"
				}
				partial, full = asStream(partial), asStream(full)
			}
			s := deepSeekChatSettings(stream)
			f := &deepSeekChatFixture{replies: []string{partial, full}}
			c := newModelClient(s, &http.Client{Transport: f})
			turn := func() (Message, *Usage, error) {
				return completeAgent(context.Background(), c, s, []Message{{Role: RoleUser, Content: "check"}}, []ToolDefinition{{Type: "function", Name: "lookup"}})
			}
			m, usage, err := turn()
			if err == nil || usage == nil || usage.PromptTokens != 8 || m.Content != "" || len(m.ToolCalls) != 0 || len(f.bodies) != 1 {
				t.Fatalf("interrupted reply leaked into delivery or retried: %v, usage %#v, count %d", err, usage, len(f.bodies))
			}
			m, usage, err = turn()
			if err != nil || usage == nil || usage.PromptTokens != 9 || m.Content != "recovered" || len(f.bodies) != 2 {
				t.Fatalf("next explicit turn failed: %v, usage %#v, count %d", err, usage, len(f.bodies))
			}
		})
	}
}
