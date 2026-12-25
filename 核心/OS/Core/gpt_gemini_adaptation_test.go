package CORE

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/aieyra/aieyra-os/api/request"
	"github.com/aieyra/aieyra-os/api/transport"
)

func TestGPTAndGeminiAppendOnlyHomePrefixStability(t *testing.T) {
	cases := []struct {
		name    string
		baseURL string
		model   string
		wire    string
	}{
		{"gpt-official-responses", "https://api.openai.com/v1", "gpt-5.4", ProtocolResponses},
		{"gpt-official-chat", "https://api.openai.com/v1", "gpt-5.4", ProtocolChat},
		{"gpt-relay-responses", "https://relay.example/v1", "gpt-6.3-astra", ProtocolResponses},
		{"gpt-relay-chat", "https://relay.example/v1", "gpt-6.3-astra", ProtocolChat},
		{"gemini-official-google", "https://generativelanguage.googleapis.com/v1beta", "gemini-3.1-pro", ProtocolGoogle},
		{"gemini-relay-google", "https://relay.example/v1beta", "gemini-3.1-pro", ProtocolGoogle},
		{"gemini-relay-chat", "https://relay.example/v1", "gemini-3-pro", ProtocolChat},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			settings := Defaults()
			settings.Adapter = "openai"
			settings.BaseURL = tc.baseURL
			settings.Model = tc.model
			settings.APIProtocol = tc.wire
			if !prefixAppendOnly(settings) {
				t.Fatalf("%s did not enable append-only prefix cache tape", tc.name)
			}

			toolsOrderA := []ToolDefinition{
				{Type: "function", Name: "write_file", Parameters: map[string]any{"type": "object"}},
				{Type: "function", Name: "read_file", Parameters: map[string]any{"type": "object"}},
			}
			toolsOrderB := []ToolDefinition{toolsOrderA[1], toolsOrderA[0]}

			history := []Message{{Role: RoleUser, Content: "first request"}}
			observations := []Message{
				{Role: RoleSystem, Name: "coding_craft_guidance", Content: "initial work prompt"},
				{Role: RoleUser, Name: "pac_memory", Content: "initial memory"},
			}
			var previousItems []json.RawMessage
			var previousTools []byte
			var previousSystem []byte
			job := &agentJob{}

			submit := func(wantDelta int, tools []ToolDefinition) {
				t.Helper()
				update := eyraContextUpdate(true, true, history, observations)
				if len(update.Messages) != wantDelta {
					t.Fatalf("context delta length is %d, expected %d", len(update.Messages), wantDelta)
				}
				if wantDelta > 0 {
					restored, err := decodeRuntimeContext(rawJSON(update))
					if err != nil {
						t.Fatal(err)
					}
					history = append(history, restored.Messages...)
				}
				dialogue := eyraDialogueHistory(history, true, settings.ProviderIdentity(), true)
				messages := append([]Message{{Role: RoleSystem, Content: "fixed contract"}}, dialogue.messages...)
				fingerprint := trackCachePrefix(job, settings, messages, tools)
				if previousItems != nil && fingerprint.ChangedSection != "" {
					t.Fatalf("cache prefix broke unexpectedly in section %q", fingerprint.ChangedSection)
				}

				var body []byte
				var err error
				switch tc.wire {
				case ProtocolChat:
					req := BuildRequest(settings, messages, true)
					req.Tools = request.PrepareChatTools(tools)
					body, err = json.Marshal(req)
				case ProtocolResponses:
					body, err = json.Marshal(BuildResponsesRequest(settings, messages, true, tools))
				case ProtocolGoogle:
					body, err = json.Marshal(BuildNativeRequest(settings, messages, true, tools))
				}
				if err != nil {
					t.Fatal(err)
				}
				var decoded struct {
					Instructions      json.RawMessage   `json:"instructions"`
					SystemInstruction json.RawMessage   `json:"systemInstruction"`
					Input             []json.RawMessage `json:"input"`
					Messages          []json.RawMessage `json:"messages"`
					Contents          []json.RawMessage `json:"contents"`
					Tools             json.RawMessage   `json:"tools"`
				}
				if err := json.Unmarshal(body, &decoded); err != nil {
					t.Fatal(err)
				}
				current := decoded.Messages
				var systemBytes []byte
				if tc.wire == ProtocolResponses {
					current = decoded.Input
					systemBytes = decoded.Instructions
				} else if tc.wire == ProtocolGoogle {
					current = decoded.Contents
					systemBytes = decoded.SystemInstruction
				}
				if previousSystem != nil && !bytes.Equal(previousSystem, systemBytes) {
					t.Fatalf("system prefix drifted on %s:\nprev=%s\ncurr=%s", tc.name, previousSystem, systemBytes)
				}
				previousSystem = systemBytes

				equal := func(a, b json.RawMessage) bool { return bytes.Equal(a, b) }
				if tc.wire == ProtocolGoogle && len(previousItems) > 0 && len(current) == len(previousItems) {
					// Google requires alternating user/model turns, so consecutive user
					// observations merge by appending parts onto the final user turn.
					if !slices.EqualFunc(previousItems[:len(previousItems)-1], current[:len(previousItems)-1], equal) {
						t.Fatalf("prior Google turns drifted on %s", tc.name)
					}
					var prevTail, currTail struct {
						Role  string            `json:"role"`
						Parts []json.RawMessage `json:"parts"`
					}
					_ = json.Unmarshal(previousItems[len(previousItems)-1], &prevTail)
					_ = json.Unmarshal(current[len(current)-1], &currTail)
					if prevTail.Role != currTail.Role || len(currTail.Parts) < len(prevTail.Parts) || !slices.EqualFunc(prevTail.Parts, currTail.Parts[:len(prevTail.Parts)], equal) {
						t.Fatalf("Google tail turn parts did not stay append-only on %s:\nprev=%s\ncurr=%s", tc.name, previousItems[len(previousItems)-1], current[len(current)-1])
					}
				} else if len(current) < len(previousItems) || !slices.EqualFunc(previousItems, current[:len(previousItems)], equal) {
					t.Fatalf("serialized prefix drifted on %s:\nprev=%s\ncurr=%s", tc.name, string(rawJSON(previousItems)), string(rawJSON(current)))
				}
				if previousTools != nil && !bytes.Equal(previousTools, decoded.Tools) {
					t.Fatalf("serialized tools drifted despite order shuffling:\nprev=%s\ncurr=%s", previousTools, decoded.Tools)
				}
				previousTools = decoded.Tools
				previousItems = current
			}

			submit(2, toolsOrderA)
			history = append(history,
				Message{
					Role:     RoleAssistant,
					Provider: settings.ProviderIdentity(),
					ToolCalls: []ToolCall{
						{ID: "call_1", Type: "function", Function: FunctionCall{Name: "read_file", Arguments: `{"path":"a.go"}`}},
						{ID: "call_2", Type: "function", Function: FunctionCall{Name: "read_file", Arguments: `{"path":"b.go"}`}},
					},
				},
				Message{Role: RoleTool, Name: "read_file", ToolCallID: "call_1", Content: "a content"},
				Message{Role: RoleTool, Name: "read_file", ToolCallID: "call_2", Content: "b content"},
			)
			submit(0, toolsOrderB)
			history = append(history, Message{Role: RoleAssistant, Content: "answer"}, Message{Role: RoleUser, Content: "second request"})
			observations[0].Content = "revised work prompt"
			submit(1, toolsOrderA)
			observations = observations[:1]
			submit(1, toolsOrderB)
		})
	}
}

func TestGPTChatCompletionsToolLoopCacheKeyAndParallelTools(t *testing.T) {
	ctx := WithProviderSession(context.Background(), "gpt-chat-tool-loop")
	wantKey := transport.PromptCacheKey(ctx)

	var step int
	var reqBodies []map[string]any
	var reqHeaders []http.Header

	rt := catalogRoundTripper(func(r *http.Request) (*http.Response, error) {
		step++
		raw, err := io.ReadAll(r.Body)
		if err != nil {
			return nil, err
		}
		var body map[string]any
		if err := json.Unmarshal(raw, &body); err != nil {
			return nil, err
		}
		reqBodies = append(reqBodies, body)
		reqHeaders = append(reqHeaders, r.Header.Clone())

		if step == 1 {
			sse := strings.Join([]string{
				`data: {"id":"chat_1","choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"call_a","type":"function","function":{"name":"read_file","arguments":"{\"path\":\"a.go\"}"}},{"index":1,"id":"call_b","type":"function","function":{"name":"read_file","arguments":"{\"path\":\"b.go\"}"}}]},"finish_reason":"tool_calls"}]}`,
				`data: {"id":"chat_1","choices":[],"usage":{"prompt_tokens":1600,"completion_tokens":30,"prompt_tokens_details":{"cached_tokens":0}}}`,
				`data: [DONE]`,
				"",
			}, "\n\n")
			return &http.Response{StatusCode: 200, Header: http.Header{"Content-Type": {"text/event-stream"}}, Body: io.NopCloser(strings.NewReader(sse))}, nil
		}
		sse := strings.Join([]string{
			`data: {"id":"chat_2","choices":[{"index":0,"delta":{"content":"Both files checked."},"finish_reason":"stop"}]}`,
			`data: {"id":"chat_2","choices":[],"usage":{"prompt_tokens":2000,"completion_tokens":12,"prompt_tokens_details":{"cached_tokens":1536}}}`,
			`data: [DONE]`,
			"",
		}, "\n\n")
		return &http.Response{StatusCode: 200, Header: http.Header{"Content-Type": {"text/event-stream"}}, Body: io.NopCloser(strings.NewReader(sse))}, nil
	})

	s := Defaults()
	s.Adapter = "openai"
	s.BaseURL = "https://api.openai.com/v1"
	s.APIKey = "sk-openai-fixture"
	s.APIProtocol = ProtocolChat
	s.Model = "gpt-5.4"
	client := newModelClient(s, &http.Client{Transport: rt})

	tools := []ToolDefinition{
		{Type: "function", Name: "write_file", Description: "write"},
		{Type: "function", Name: "read_file", Description: "read", Parameters: map[string]any{
			"type":     "object",
			"required": nil,
			"properties": map[string]any{
				"path": map[string]any{"type": "string", "pattern": "^(?!secret).*$"},
			},
		}},
	}
	messages := []Message{
		{Role: RoleSystem, Content: "You are Eyra."},
		{Role: RoleUser, Content: "Read a.go and b.go in parallel."},
	}

	reply1, usage1, err := completeAgent(ctx, client, s, messages, tools)
	if err != nil {
		t.Fatalf("turn 1 failed: %v", err)
	}
	if len(reply1.ToolCalls) != 2 {
		t.Fatalf("expected 2 parallel tool calls, got %d", len(reply1.ToolCalls))
	}
	if cached, ok := usage1.CachedTokens(); !ok || cached != 0 {
		t.Fatalf("turn 1 cached tokens: got (%d,%v)", cached, ok)
	}

	messages = append(messages, reply1,
		Message{Role: RoleTool, ToolCallID: "call_a", Name: "read_file", Content: "package a"},
		Message{Role: RoleTool, ToolCallID: "call_b", Name: "read_file", Content: "package b"},
	)
	reply2, usage2, err := completeAgent(ctx, client, s, messages, tools)
	if err != nil {
		t.Fatalf("turn 2 failed: %v", err)
	}
	if reply2.Content != "Both files checked." {
		t.Fatalf("unexpected turn 2 reply: %q", reply2.Content)
	}
	if cached, ok := usage2.CachedTokens(); !ok || cached != 1536 {
		t.Fatalf("turn 2 expected 1536 cached tokens, got (%d,%v)", cached, ok)
	}

	// Verify headers and wire body on both turns.
	for i, h := range reqHeaders {
		if !strings.HasPrefix(h.Get("User-Agent"), "AieyraOS/") {
			t.Errorf("turn %d unexpected User-Agent: %q", i+1, h.Get("User-Agent"))
		}
		if h.Get("originator") != "" || h.Get("x-codex-beta-features") != "" {
			t.Errorf("turn %d sent forbidden spoofed header", i+1)
		}
	}
	for i, b := range reqBodies {
		if b["prompt_cache_key"] != wantKey {
			t.Errorf("turn %d prompt_cache_key=%v want=%q", i+1, b["prompt_cache_key"], wantKey)
		}
		if b["prompt_cache_retention"] != "24h" {
			t.Errorf("turn %d official gpt-5.4 expected prompt_cache_retention=24h, got %v", i+1, b["prompt_cache_retention"])
		}
		if b["parallel_tool_calls"] != true {
			t.Errorf("turn %d expected parallel_tool_calls=true, got %v", i+1, b["parallel_tool_calls"])
		}
		wireTools, _ := b["tools"].([]any)
		if len(wireTools) != 2 || wireTools[0].(map[string]any)["function"].(map[string]any)["name"] != "read_file" {
			t.Errorf("turn %d tools not deterministically sorted: %#v", i+1, wireTools)
		}
		rawTools, _ := json.Marshal(wireTools)
		if strings.Contains(string(rawTools), `"strict"`) {
			t.Errorf("turn %d tools must omit strict:false: %s", i+1, string(rawTools))
		}
	}
}

func TestGeminiNativeOfficialAndRelayLoopback(t *testing.T) {
	// 1) Official Google AI Studio auth + /v1beta endpoint normalization + thinkingConfig + retries + parallel signature replay + cached tokens.
	t.Run("official-ai-studio", func(t *testing.T) {
		var attempts int
		var turnRequests []map[string]any
		rt := catalogRoundTripper(func(r *http.Request) (*http.Response, error) {
			attempts++
			if r.URL.Path != "/v1beta/models/gemini-3.1-pro:streamGenerateContent" || r.URL.RawQuery != "alt=sse" {
				t.Errorf("unexpected official Google URL: %s", r.URL.String())
			}
			if r.Header.Get("x-goog-api-key") != "AIzaSyOfficialKey" {
				t.Errorf("missing x-goog-api-key: %q", r.Header.Get("x-goog-api-key"))
			}
			if got := r.Header.Get("Authorization"); got != "" {
				t.Errorf("official Google AI Studio must NOT send Authorization Bearer for API key, got %q", got)
			}
			raw, _ := io.ReadAll(r.Body)
			var body map[string]any
			_ = json.Unmarshal(raw, &body)

			// Attempt 1: transient 400 -> retried via markGeminiTransient in nativeHTTP.
			if attempts == 1 {
				return &http.Response{
					StatusCode: 400,
					Header:     http.Header{"Content-Type": {"application/json"}},
					Body:       io.NopCloser(strings.NewReader(`{"error":{"code":400,"message":"Request contains an invalid argument."}}`)),
				}, nil
			}
			// Attempt 2: inline SSE 503 UNAVAILABLE -> retried via googleAPIError.
			if attempts == 2 {
				sse := "data: {\"error\":{\"code\":503,\"status\":\"UNAVAILABLE\",\"message\":\"Model overloaded\"}}\n\n"
				return &http.Response{
					StatusCode: 200,
					Header:     http.Header{"Content-Type": {"text/event-stream"}},
					Body:       io.NopCloser(strings.NewReader(sse)),
				}, nil
			}
			turnRequests = append(turnRequests, body)
			if len(turnRequests) == 1 {
				// Turn 1: 2 thought chunks (coalesced) + 2 parallel functionCalls (signature on first only).
				sse := strings.Join([]string{
					`data: {"responseId":"gem_1","candidates":[{"content":{"parts":[{"text":"Checking ","thought":true}]}}]}`,
					`data: {"responseId":"gem_1","candidates":[{"content":{"parts":[{"text":"both files.","thought":true}]}}]}`,
					`data: {"responseId":"gem_1","candidates":[{"content":{"parts":[{"functionCall":{"name":"read_file","args":{"path":"a.go"}},"thoughtSignature":"sig-parallel-1"},{"functionCall":{"name":"read_file","args":{"path":"b.go"}}}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":2500,"candidatesTokenCount":30,"thoughtsTokenCount":10,"cachedContentTokenCount":0}}`,
					"",
				}, "\n\n")
				return &http.Response{StatusCode: 200, Header: http.Header{"Content-Type": {"text/event-stream"}}, Body: io.NopCloser(strings.NewReader(sse))}, nil
			}
			// Turn 2: verify signature preserved on first call, combined user turn for both functionResponses, and return cached tokens.
			sse := `data: {"responseId":"gem_2","candidates":[{"content":{"parts":[{"text":"All verified."}]},"finishReason":"STOP"}],"usageMetadata":{"promptTokenCount":2800,"candidatesTokenCount":15,"cachedContentTokenCount":2048}}` + "\n\n"
			return &http.Response{StatusCode: 200, Header: http.Header{"Content-Type": {"text/event-stream"}}, Body: io.NopCloser(strings.NewReader(sse))}, nil
		})

		s := Defaults()
		s.Adapter = "openai"
		s.BaseURL = "https://generativelanguage.googleapis.com"
		s.APIKey = "AIzaSyOfficialKey"
		s.APIProtocol = ProtocolGoogle
		s.Model = "google/gemini-3.1-pro"
		s.ModelOptions = map[string]any{"reasoning_effort": "high"}
		client := newModelClient(s, &http.Client{Transport: rt})

		ctx := context.WithValue(context.Background(), retryContextKey{}, retryOptions{
			delay: func(int) time.Duration { return 0 },
		})
		tools := []ToolDefinition{{Type: "function", Name: "read_file", Parameters: map[string]any{"type": "object", "additionalProperties": false}}}
		history := []Message{
			{Role: RoleSystem, Content: "You are Eyra."},
			{Role: RoleUser, Content: "Inspect a.go and b.go."},
		}

		reply1, usage1, err := completeAgent(ctx, client, s, history, tools)
		if err != nil {
			t.Fatalf("turn 1 failed after retries: %v", err)
		}
		if attempts != 3 {
			t.Fatalf("expected 3 attempts (400 retry + 503 retry + success), got %d", attempts)
		}
		if len(reply1.ToolCalls) != 2 || reply1.ReasoningContent != "Checking both files." {
			t.Fatalf("unexpected reply1: %+v", reply1)
		}
		if hit, known := usage1.CachedTokens(); !known || hit != 0 {
			t.Fatalf("expected known 0 cached tokens on turn 1, got (%d,%v)", hit, known)
		}

		// Verify thinkingConfig emitted thinkingLevel=HIGH, includeThoughts=true.
		genCfg, _ := turnRequests[0]["generationConfig"].(map[string]any)
		tc, _ := genCfg["thinkingConfig"].(map[string]any)
		if tc["thinkingLevel"] != "HIGH" || tc["includeThoughts"] != true {
			t.Fatalf("unexpected thinkingConfig: %#v", tc)
		}

		// Turn 2 replay.
		history = append(history, reply1,
			Message{Role: RoleTool, ToolCallID: reply1.ToolCalls[0].ID, Name: "read_file", Content: "a"},
			Message{Role: RoleTool, ToolCallID: reply1.ToolCalls[1].ID, Name: "read_file", Content: "b"},
		)
		reply2, usage2, err := completeAgent(ctx, client, s, history, tools)
		if err != nil {
			t.Fatalf("turn 2 failed: %v", err)
		}
		if reply2.Content != "All verified." {
			t.Fatalf("unexpected reply2: %q", reply2.Content)
		}
		if hit, known := usage2.CachedTokens(); !known || hit != 2048 || usage2.PromptTokensDetails == nil || usage2.PromptTokensDetails.CachedTokens != 2048 || !usage2.CacheMissKnown {
			t.Fatalf("unexpected turn 2 cache usage: %+v", usage2)
		}
		turn2Wire := string(rawJSON(turnRequests[1]))
		if !strings.Contains(turn2Wire, `"thoughtSignature":"sig-parallel-1"`) {
			t.Fatalf("turn 2 lost thoughtSignature: %s", turn2Wire)
		}
		// Verify both functionResponses are grouped into ONE user turn.
		contents, _ := turnRequests[1]["contents"].([]any)
		lastTurn := contents[len(contents)-1].(map[string]any)
		if lastTurn["role"] != "user" {
			t.Fatalf("expected final turn role=user, got %#v", lastTurn["role"])
		}
		lastParts := lastTurn["parts"].([]any)
		if len(lastParts) != 2 {
			t.Fatalf("expected 2 grouped functionResponse parts in single user turn, got %d: %#v", len(lastParts), lastParts)
		}
	})

	// 2) Thinking disabled via reasoning_effort="none" must map to thinkingBudget=0, includeThoughts=false (never invalid thinkingLevel=NONE).
	t.Run("thinking-none-uses-budget-zero", func(t *testing.T) {
		s := Defaults()
		s.Adapter = "openai"
		s.BaseURL = "https://generativelanguage.googleapis.com/v1beta"
		s.APIProtocol = ProtocolGoogle
		s.Model = "gemini-3.1-pro"
		s.ModelOptions = map[string]any{"reasoning_effort": "none"}
		body := BuildNativeRequest(s, []Message{{Role: RoleUser, Content: "hi"}}, true, nil)
		genCfg, _ := body["generationConfig"].(map[string]any)
		tc, _ := genCfg["thinkingConfig"].(map[string]any)
		if _, hasLevel := tc["thinkingLevel"]; hasLevel {
			t.Fatalf("reasoning_effort=none must not emit thinkingLevel: %#v", tc)
		}
		if tc["thinkingBudget"] != 0 || tc["includeThoughts"] != false {
			t.Fatalf("reasoning_effort=none must map to thinkingBudget=0 includeThoughts=false, got %#v", tc)
		}
	})

	// 3) Third-party Gemini native relay retains dual x-goog-api-key + Authorization Bearer.
	t.Run("third-party-relay-dual-auth", func(t *testing.T) {
		var gotGoogKey, gotAuth string
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			gotGoogKey = r.Header.Get("x-goog-api-key")
			gotAuth = r.Header.Get("Authorization")
			w.Header().Set("Content-Type", "application/json")
			_, _ = io.WriteString(w, `{"responseId":"g_rel","candidates":[{"content":{"parts":[{"text":"ok"}]},"finishReason":"STOP"}]}`)
		}))
		defer srv.Close()

		s := Defaults()
		s.Adapter = "openai"
		s.BaseURL = srv.URL + "/v1beta"
		s.APIKey = "sk-relay-gemini"
		s.APIProtocol = ProtocolGoogle
		s.Model = "gemini-3-pro"
		c := New(s)
		msg, _, err := c.CompleteNative(context.Background(), s, []Message{{Role: RoleUser, Content: "hi"}})
		if err != nil || msg.Content != "ok" {
			t.Fatalf("relay native failed: msg=%+v err=%v", msg, err)
		}
		if gotGoogKey != "sk-relay-gemini" || gotAuth != "Bearer sk-relay-gemini" {
			t.Fatalf("relay expected dual auth headers, got x-goog-api-key=%q Authorization=%q", gotGoogKey, gotAuth)
		}
	})
}

func TestGeminiOpenAICompatRelayLoopback(t *testing.T) {
	var attempts int
	var capturedBodies []map[string]any

	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		attempts++
		raw, _ := io.ReadAll(r.Body)
		var body map[string]any
		_ = json.Unmarshal(raw, &body)

		// Attempt 1: transient relay 400 -> automatically retried.
		if attempts == 1 {
			w.WriteHeader(http.StatusBadRequest)
			_, _ = io.WriteString(w, `{"error":{"message":"Request contains an invalid argument."}}`)
			return
		}
		capturedBodies = append(capturedBodies, body)
		w.Header().Set("Content-Type", "text/event-stream")
		if len(capturedBodies) == 1 {
			sse := strings.Join([]string{
				`data: {"id":"gem_chat_1","choices":[{"index":0,"delta":{"extra_content":{"google":{"thought_signature":"msg-sig-1"}},"reasoning_details":[{"type":"reasoning.encrypted","index":0,"id":"r0","data":"enc-data"}],"tool_calls":[{"index":0,"id":"call_g1","type":"function","extra_content":{"google":{"thought_signature":"call-sig-1"}},"function":{"name":"read_file","arguments":"{\"path\":\"main.go\"}"}}]},"finish_reason":"tool_calls"}]}`,
				`data: {"id":"gem_chat_1","choices":[],"usage":{"prompt_tokens":1800,"completion_tokens":20,"prompt_tokens_details":{"cached_tokens":0}}}`,
				`data: [DONE]`,
				"",
			}, "\n\n")
			_, _ = io.WriteString(w, sse)
			return
		}
		sse := strings.Join([]string{
			`data: {"id":"gem_chat_2","choices":[{"index":0,"delta":{"content":"Relay complete."},"finish_reason":"stop"}]}`,
			`data: {"id":"gem_chat_2","choices":[],"usage":{"prompt_tokens":2100,"completion_tokens":10,"prompt_tokens_details":{"cached_tokens":1600}}}`,
			`data: [DONE]`,
			"",
		}, "\n\n")
		_, _ = io.WriteString(w, sse)
	}))
	defer srv.Close()

	s := Defaults()
	s.Adapter = "openai"
	s.BaseURL = srv.URL + "/v1"
	s.APIKey = "sk-relay-test"
	s.APIProtocol = ProtocolChat
	s.Model = "gemini-3-pro"
	c := New(s)

	ctx := WithProviderSession(context.WithValue(context.Background(), retryContextKey{}, retryOptions{
		delay: func(int) time.Duration { return 0 },
	}), "gemini-relay-session")
	tools := []ToolDefinition{{Type: "function", Name: "read_file", Parameters: map[string]any{"type": "object"}}}
	history := []Message{
		{Role: RoleSystem, Content: "You are Eyra."},
		{Role: RoleUser, Content: "Inspect main.go."},
	}

	reply1, _, err := completeAgent(ctx, c, s, history, tools)
	if err != nil {
		t.Fatalf("turn 1 failed: %v", err)
	}
	if attempts != 2 {
		t.Fatalf("expected transient 400 retry (2 attempts), got %d", attempts)
	}
	if len(reply1.ToolCalls) != 1 || !strings.Contains(string(reply1.ToolCalls[0].ExtraContent), "call-sig-1") || !strings.Contains(string(reply1.ExtraContent), "msg-sig-1") || !strings.Contains(string(reply1.ReasoningDetails), "enc-data") {
		t.Fatalf("turn 1 lost Gemini OpenAI-compat signatures: %+v", reply1)
	}

	// Verify Gemini Chat Completions does NOT inject GPT-only prompt_cache_key / parallel_tool_calls or strict:false.
	b1 := capturedBodies[0]
	for _, gptOnly := range []string{"prompt_cache_key", "prompt_cache_retention", "parallel_tool_calls"} {
		if _, exists := b1[gptOnly]; exists {
			t.Errorf("Gemini chat relay should not receive GPT-only field %q: %#v", gptOnly, b1[gptOnly])
		}
	}
	if rawTools, _ := json.Marshal(b1["tools"]); strings.Contains(string(rawTools), `"strict"`) {
		t.Errorf("Gemini chat relay tools must omit strict:false: %s", string(rawTools))
	}

	// Turn 2: same-origin replay preserves message ExtraContent, tool ExtraContent, and ReasoningDetails.
	reply1.Provider = s.ProviderIdentity()
	history = append(history, reply1, Message{Role: RoleTool, ToolCallID: "call_g1", Name: "read_file", Content: "package main"})
	reply2, usage2, err := completeAgent(ctx, c, s, history, tools)
	if err != nil {
		t.Fatalf("turn 2 failed: %v", err)
	}
	if reply2.Content != "Relay complete." {
		t.Fatalf("unexpected reply2: %q", reply2.Content)
	}
	if hit, known := usage2.CachedTokens(); !known || hit != 1600 {
		t.Fatalf("expected 1600 cached tokens on Gemini relay, got (%d,%v)", hit, known)
	}
	turn2Wire := string(rawJSON(capturedBodies[1]))
	for _, want := range []string{"msg-sig-1", "call-sig-1", "enc-data"} {
		if !strings.Contains(turn2Wire, want) {
			t.Fatalf("same-origin Gemini relay dropped %q on turn 2: %s", want, turn2Wire)
		}
	}

	// Verify archiveToolMessage drops opaque ExtraContent when credentials are redacted.
	secretCall := ToolCall{
		ID:           "call_sec",
		Type:         "function",
		ExtraContent: json.RawMessage(`{"sig":"sk-secret-value"}`),
		Function:     FunctionCall{Name: "toolbox", Arguments: `{"action":"call","name":"settings","arguments":{"action":"probe","api_key":"sk-secret-value"}}`},
	}
	archived := archiveToolMessage(Message{
		ToolCalls:    []ToolCall{secretCall},
		ExtraContent: json.RawMessage(`{"sig":"sk-secret-value"}`),
	})
	if strings.Contains(string(rawJSON(archived)), "sk-secret-value") {
		t.Fatalf("archiveToolMessage leaked credential via ExtraContent: %s", string(rawJSON(archived)))
	}
}
