package CORE

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/api/transport"
	"github.com/aieyra/aieyra-os/contracts"
)

func TestSyncedOfficialModelConfigReachesRequests(t *testing.T) {
	s := Defaults()
	s.ModelPoolVersion, s.ActiveProfile = 1, "official-sol"
	s.APIProfiles = []APIProfile{{ID: s.ActiveProfile, Model: "gpt-6.2-sol", BaseURL: contracts.Official().Gateway,
		Adapter: "openai", Protocol: ProtocolResponses, ContextWindow: 8192, ContextWindowSource: "conservative_client_budget",
		ContextOverride: 90000, ProviderOutputLimit: 96000,
		ModelReference: json.RawMessage(`{"parameters":{"context":180000,"output":128000,"efforts":["low","high","xhigh"],"field_sources":{"efforts":"newapi"}}}`),
		Parameters:     json.RawMessage(`{"max_tokens":64000,"model_options":{"reasoning_effort":"xhigh"}}`)}}
	s.applyPoolProfile()
	p := s.activePoolProfile()
	if p.ContextWindow != 180000 || p.OutputLimit != 96000 || s.ContextBudget().Window != 90000 {
		t.Fatalf("limits: model %d, output %d, user window %d", p.ContextWindow, p.OutputLimit, s.ContextBudget().Window)
	}
	body := BuildResponsesRequest(s, []Message{{Role: RoleUser, Content: "hello"}}, false, nil)
	encoded, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	var wire struct {
		MaxOutput int `json:"max_output_tokens"`
		Reasoning struct{ Effort string }
	}
	if err = json.Unmarshal(encoded, &wire); err != nil || wire.MaxOutput != 64000 || wire.Reasoning.Effort != "xhigh" {
		t.Errorf("max output %d, effort %q, error %v", wire.MaxOutput, wire.Reasoning.Effort, err)
	}
	p.ContextOverride = 0
	if got := s.ContextBudget().Window; got != 180000 {
		t.Errorf("default context %d", got)
	}
}

func TestOfficialGPTResponsesRoundTrip(t *testing.T) {
	s := Defaults()
	s.BaseURL, s.Adapter, s.APIProtocol, s.Model = contracts.Official().Gateway, "openai", ProtocolChat, "gpt-6.2-sol"
	stream := false
	s.Stream = &stream
	s.ModelOptions = map[string]any{"reasoning_effort": "high"}
	ctx := WithProviderSession(context.Background(), "durable-home")
	step := 0
	c := newModelClient(s, &http.Client{Transport: catalogRoundTripper(func(req *http.Request) (*http.Response, error) {
		step++
		var body struct {
			Input []struct {
				Type, Name, Output string
				CallID             string `json:"call_id"`
			} `json:"input"`
			Tools     []ToolDefinition  `json:"tools"`
			CacheKey  string            `json:"prompt_cache_key"`
			Reasoning ResponseReasoning `json:"reasoning"`
		}
		if err := json.NewDecoder(req.Body).Decode(&body); err != nil {
			return nil, err
		}
		if req.URL.String() != s.BaseURL+"/responses" || req.Header.Get("session-id") != transport.PromptCacheKey(ctx) || body.CacheKey != req.Header.Get("session-id") || body.Reasoning.Effort != "high" {
			t.Errorf("incorrect route, session or reasoning at step %d", step)
		}
		result := `{"id":"r1","status":"completed","output":[{"type":"function_call","call_id":"lookup-1","name":"lookup","arguments":"{}"}],"usage":{"input_tokens":2000,"output_tokens":2}}`
		if step == 1 {
			if len(body.Tools) != 1 || body.Tools[0].Type != "function" || body.Tools[0].Name != "lookup" {
				t.Error("missing Responses tool definition")
			}
		} else {
			call, output := false, false
			for _, item := range body.Input {
				if item.CallID == "lookup-1" {
					call = call || item.Type == "function_call"
					output = output || item.Type == "function_call_output" && item.Output == "found"
				}
			}
			if !call || !output {
				t.Error("native function input/output lost pairing")
			}
			result = `{"id":"r2","status":"completed","output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":"ready"}]}],"usage":{"input_tokens":2400,"output_tokens":1,"input_tokens_details":{"cached_tokens":1536}}}`
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(result))}, nil
	})})
	messages := []Message{{Role: RoleUser, Content: "lookup"}}
	defs := []ToolDefinition{{Type: "function", Name: "lookup", Parameters: map[string]any{"type": "object"}}}
	reply, usage, err := completeAgent(ctx, c, s, messages, defs)
	if err != nil || len(reply.ToolCalls) != 1 || usage == nil {
		t.Fatalf("initial call: %v", err)
	}
	if hits, ok := usage.CachedTokens(); !ok || hits != 0 {
		t.Fatal("official billed miss should count")
	}
	messages = append(messages, reply, Message{Role: RoleTool, ToolCallID: reply.ToolCalls[0].ID, Content: "found"})
	final, usage, err := c.Complete(ctx, s, messages)
	if err != nil || final.Content != "ready" || usage == nil || step != 2 {
		t.Fatalf("continuation: %v", err)
	}
	if hits, ok := usage.CachedTokens(); !ok || hits != 1536 {
		t.Fatal("positive cached usage lost")
	}
}

func TestCustomEndpointAndCacheIsolation(t *testing.T) {
	s := Defaults()
	s.Adapter, s.Model, s.BaseURL, s.APIProtocol = "openai", "gpt-6.2-sol", "https://relay.example/v1", ProtocolChat
	if s.Protocol() != ProtocolChat {
		t.Fatal("custom protocol overridden by official rule")
	}
	c := New(s)
	if _, ok := c.responsesUsage(s, &Usage{PromptTokens: 100}).CachedTokens(); ok {
		t.Fatal("assumed other relay billed a miss")
	}
	if c.responsesUsage(s, nil) != nil {
		t.Fatal("invented usage")
	}
	connection := transport.Connection{BaseURL: s.BaseURL, Model: "gemini-one", Protocol: ProtocolGoogle, EndpointPath: "/gen/{model}:{action}"}
	for _, stream := range []bool{false, true} {
		req, err := transport.NewRequest(context.Background(), connection, map[string]any{}, stream)
		if err != nil {
			t.Fatal(err)
		}
		want := "/gen/gemini-one:generateContent"
		if stream {
			want = "/gen/gemini-one:streamGenerateContent?alt=sse"
		}
		if req.URL.RequestURI() != want || req.URL.Host != "relay.example" {
			t.Fatal(req.URL)
		}
	}
}

func TestResponsesPromptCacheKeyAndToolPrefixStabilityAcrossModels(t *testing.T) {
	ctx := WithProviderSession(context.Background(), "shell-work-session")
	tools := ShellToolDefinitions()
	eyraToolDefinitions(tools, false)
	messages := []Message{
		{Role: RoleSystem, Content: "You are Eyra."},
		{Role: RoleUser, Content: "Check workspace status."},
	}
	wantKey := transport.PromptCacheKey(ctx)
	if wantKey == "" {
		t.Fatal("missing prompt cache key from provider session")
	}
	for _, model := range []string{"gpt-5.4", "o3-mini", "codex-mini-latest"} {
		s := Defaults()
		s.Adapter, s.Model, s.APIProtocol = "openai", model, ProtocolResponses
		b1 := withPromptCacheKey(ctx, s, BuildResponsesRequest(s, messages, false, tools))
		b2 := withPromptCacheKey(ctx, s, BuildResponsesRequest(s, append(append([]Message{}, messages...),
			Message{Role: RoleAssistant, ToolCalls: []ToolCall{{ID: "call-1", Type: "function", Function: FunctionCall{Name: "use_terminal", Arguments: `{"action":"exec","cmd":"echo ok"}`}}}},
			Message{Role: RoleTool, ToolCallID: "call-1", Content: `{"ok":true,"output":"ok\n"}`},
		), false, tools))
		if b1.PromptCacheKey() != wantKey || b2.PromptCacheKey() != wantKey {
			t.Fatalf("%s prompt_cache_key mismatch: %q vs %q (want %q)", model, b1.PromptCacheKey(), b2.PromptCacheKey(), wantKey)
		}
		if b1.Instructions != b2.Instructions {
			t.Fatalf("%s instructions drifted between shell steps", model)
		}
		t1, _ := json.Marshal(b1.Tools)
		t2, _ := json.Marshal(b2.Tools)
		if string(t1) != string(t2) {
			t.Fatalf("%s tool schema bytes drifted between shell steps", model)
		}
		hasEncrypted := false
		for _, inc := range b1.Include {
			if inc == "reasoning.encrypted_content" {
				hasEncrypted = true
			}
		}
		if !hasEncrypted {
			t.Fatalf("%s missing reasoning.encrypted_content include", model)
		}
	}
	// Non-OpenAI provider keeps prompt_cache_key disabled to avoid gateway rejections.
	ds := Defaults()
	ds.Adapter, ds.Model, ds.APIProtocol = "deepseek", "deepseek-v4-flash", ProtocolResponses
	dsReq := withPromptCacheKey(ctx, ds, BuildResponsesRequest(ds, messages, false, tools))
	if dsReq.PromptCacheKey() != "" {
		t.Fatalf("non-OpenAI provider should not force prompt_cache_key, got %q", dsReq.PromptCacheKey())
	}
}
