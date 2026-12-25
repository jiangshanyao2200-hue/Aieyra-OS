package CORE

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/aieyra/aieyra-os/api/transport"
)

func TestIsSub2GPTRoute(t *testing.T) {
	validSub2Key := "sk-" + strings.Repeat("a1", 32)
	hostedSub2Key := "sk-hosted-" + strings.Repeat("b2", 32)
	nonSub2Key := "sk-short-relay-key"

	positives := []struct {
		name    string
		baseURL string
		apiKey  string
		model   string
	}{
		{"sub2 domain gpt-6.3", "https://sub2.example.invalid/v1", nonSub2Key, "gpt-6.3-astra"},
		{"sub2 domain gpt-6.2", "https://sub2.example.invalid/v1/", validSub2Key, "gpt-6.2-sol"},
		{"direct /sub2/v1 prefix", "https://192.0.2.15/sub2/v1", validSub2Key, "gpt-6.3-astra"},
		{"direct /sub2/v1 o3", "https://192.0.2.15:8443/sub2/v1", nonSub2Key, "o3"},
		{"direct /sub2/v1 codex", "https://192.0.2.15:8443/sub2/v1", nonSub2Key, "codex-mini"},
		{"fast gateway with 64-hex sub2 key", "https://fast.aieyra.cn/v1", validSub2Key, "gpt-6.3-astra"},
		{"fast gateway with hosted sub2 key", "https://fast.aieyra.cn/v1", hostedSub2Key, "openai/gpt-6.3-astra"},
	}
	for _, tc := range positives {
		if !isSub2GPTRoute(tc.baseURL, tc.apiKey, tc.model, true) {
			t.Errorf("%s: expected true", tc.name)
		}
	}

	negatives := []struct {
		name    string
		baseURL string
		apiKey  string
		model   string
		generic bool
	}{
		{"image model on sub2", "https://sub2.example.invalid/v1", validSub2Key, "gpt-image-2.6-sunburst", true},
		{"audio model on sub2", "https://sub2.example.invalid/v1", validSub2Key, "gpt-4o-audio-preview", true},
		{"realtime model on sub2", "https://sub2.example.invalid/v1", validSub2Key, "gpt-4o-realtime", true},
		{"deepseek on sub2", "https://sub2.example.invalid/v1", validSub2Key, "deepseek-v4-pro", true},
		{"gemini on sub2", "https://sub2.example.invalid/v1", validSub2Key, "gemini-4-pro", true},
		{"third-party relay", "https://relay.example.invalid/v1", validSub2Key, "gpt-6.3-astra", true},
		{"fast gateway with non-sub2 key", "https://fast.aieyra.cn/v1", nonSub2Key, "gpt-6.3-astra", true},
		{"non-generic adapter", "https://sub2.example.invalid/v1", validSub2Key, "gpt-6.3-astra", false},
	}
	for _, tc := range negatives {
		if isSub2GPTRoute(tc.baseURL, tc.apiKey, tc.model, tc.generic) {
			t.Errorf("%s: expected false", tc.name)
		}
	}
}

func TestSub2ProtocolAutoUpgradesToResponses(t *testing.T) {
	s := Defaults()
	s.BaseURL = "https://sub2.example.invalid/v1"
	s.Adapter = "openai"
	s.APIProtocol = ProtocolChat
	s.Model = "gpt-6.3-astra"
	if got := s.Protocol(); got != ProtocolResponses {
		t.Fatalf("expected auto-upgrade to %q, got %q", ProtocolResponses, got)
	}

	// Non-GPT model on Sub2 must keep configured protocol.
	s.Model = "deepseek-v4-pro"
	if got := s.Protocol(); got != ProtocolChat {
		t.Fatalf("expected non-GPT model to keep %q, got %q", ProtocolChat, got)
	}
}

func TestSub2GPTRouteZeroSpoofingRoundTripAndTurnState(t *testing.T) {
	type captured struct {
		headers http.Header
		body    map[string]any
	}
	var calls []captured
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/sub2/v1/responses" {
			t.Errorf("unexpected path: %s", r.URL.Path)
			w.WriteHeader(http.StatusNotFound)
			return
		}
		raw, err := io.ReadAll(r.Body)
		if err != nil {
			t.Errorf("read body: %v", err)
			w.WriteHeader(http.StatusInternalServerError)
			return
		}
		var body map[string]any
		if err := json.Unmarshal(raw, &body); err != nil {
			t.Errorf("unmarshal body: %v", err)
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		calls = append(calls, captured{headers: r.Header.Clone(), body: body})
		w.Header().Set("Content-Type", "text/event-stream")
		if len(calls) == 1 {
			w.Header().Set("x-codex-turn-state", "sticky-token-turn-1")
		}
		_, _ = io.WriteString(w, "data: {\"type\":\"response.output_text.delta\",\"delta\":\"OK\"}\n\n")
		_, _ = io.WriteString(w, "data: {\"type\":\"response.completed\",\"response\":{\"id\":\"resp_1\",\"status\":\"completed\",\"output\":[{\"type\":\"message\",\"role\":\"assistant\",\"content\":[{\"type\":\"output_text\",\"text\":\"OK\"}]}],\"usage\":{\"input_tokens\":120,\"output_tokens\":2,\"input_tokens_details\":{\"cached_tokens\":64}}}}\n\n")
	}))
	defer srv.Close()

	s := Defaults()
	s.BaseURL = srv.URL + "/sub2/v1"
	s.APIKey = "sk-" + strings.Repeat("ab", 32)
	s.Adapter = "openai"
	s.APIProtocol = ProtocolChat // verify auto-upgrade to responses
	s.Model = "gpt-6.3-astra"
	s.MaxTokens = 16000
	s.ModelOptions = map[string]any{"reasoning_effort": "high"}

	c := New(s)
	ctx := WithProviderTurnState(WithProviderSession(context.Background(), "eyra-session-test-01"))
	wantKey := transport.PromptCacheKey(ctx)
	messages := []Message{
		{Role: RoleSystem, Content: "You are Eyra."},
		{Role: RoleUser, Content: "Reply OK."},
	}
	tools := []ToolDefinition{{Type: "function", Name: "read_file", Parameters: map[string]any{"type": "object"}}}

	reply1, usage1, err := completeAgent(ctx, c, s, messages, tools)
	if err != nil {
		t.Fatalf("turn 1 failed: %v", err)
	}
	if reply1.Content != "OK" || usage1 == nil {
		t.Fatalf("unexpected turn 1 reply=%q usage=%+v", reply1.Content, usage1)
	}
	if cached, ok := usage1.CachedTokens(); !ok || cached != 64 {
		t.Fatalf("expected 64 cached tokens, got %d (known=%v)", cached, ok)
	}

	reply2, _, err := completeAgent(ctx, c, s, append(messages, reply1, Message{Role: RoleUser, Content: "Second turn."}), tools)
	if err != nil {
		t.Fatalf("turn 2 failed: %v", err)
	}
	if reply2.Content != "OK" {
		t.Fatalf("unexpected turn 2 reply=%q", reply2.Content)
	}
	if len(calls) != 2 {
		t.Fatalf("expected 2 HTTP calls, got %d", len(calls))
	}

	// Verify Turn 1 uses authentic AieyraOS identity with zero Codex spoofing.
	h1, b1 := calls[0].headers, calls[0].body
	if !strings.HasPrefix(h1.Get("User-Agent"), "AieyraOS/") {
		t.Errorf("expected authentic AieyraOS User-Agent, got %q", h1.Get("User-Agent"))
	}
	if strings.Contains(strings.ToLower(h1.Get("User-Agent")), "codex") {
		t.Errorf("User-Agent must never spoof Codex CLI: %q", h1.Get("User-Agent"))
	}
	for _, forbiddenHeader := range []string{
		"originator",
		"x-codex-beta-features",
		"x-codex-exclude",
		"x-codex-exclude-stream-fields",
		"x-codex-window-id",
		"x-codex-turn-metadata",
		"thread-id",
		"x-client-request-id",
		"x-codex-turn-state",
	} {
		if got := h1.Get(forbiddenHeader); got != "" {
			t.Errorf("turn 1 must not send spoofed/unexpected header %q, got %q", forbiddenHeader, got)
		}
	}
	if h1.Get("session-id") != wantKey {
		t.Errorf("session-id header %q != prompt_cache_key %q", h1.Get("session-id"), wantKey)
	}

	if store, ok := b1["store"].(bool); !ok || store {
		t.Errorf("expected store=false, got %v", b1["store"])
	}
	if b1["prompt_cache_key"] != wantKey {
		t.Errorf("prompt_cache_key %v != %q", b1["prompt_cache_key"], wantKey)
	}
	if b1["instructions"] != "You are Eyra." {
		t.Errorf("instructions not preserved: %v", b1["instructions"])
	}
	if parallel, ok := b1["parallel_tool_calls"].(bool); !ok || !parallel {
		t.Errorf("expected parallel_tool_calls=true for GPT tool turn, got %v", b1["parallel_tool_calls"])
	}
	for _, forbiddenField := range []string{"client_metadata", "prompt_cache_retention"} {
		if _, exists := b1[forbiddenField]; exists {
			t.Errorf("field %q must not be injected on Sub2/gpt-6.3 route, got %v", forbiddenField, b1[forbiddenField])
		}
	}
	reasoning, _ := b1["reasoning"].(map[string]any)
	if reasoning["effort"] != "high" {
		t.Errorf("expected configured reasoning effort 'high', got %+v", reasoning)
	}

	// Verify Turn 2 keeps deterministic prompt_cache_key/session-id and passively echoes server-supplied x-codex-turn-state.
	h2, b2 := calls[1].headers, calls[1].body
	if h2.Get("session-id") != wantKey || b2["prompt_cache_key"] != wantKey {
		t.Errorf("turn 2 lost deterministic cache key: header=%q body=%v", h2.Get("session-id"), b2["prompt_cache_key"])
	}
	if h2.Get("x-codex-turn-state") != "sticky-token-turn-1" {
		t.Errorf("expected passively echoed x-codex-turn-state, got %q", h2.Get("x-codex-turn-state"))
	}
}

func TestGPTPromptCacheRetentionMatrix(t *testing.T) {
	ctx := WithProviderSession(context.Background(), "retention-matrix-session")
	messages := []Message{{Role: RoleUser, Content: "hello"}}

	cases := []struct {
		name      string
		baseURL   string
		model     string
		wantRet24 bool
	}{
		{"official gpt-4.1", "https://api.openai.com/v1", "gpt-4.1", true},
		{"official gpt-5", "https://api.openai.com/v1", "gpt-5", true},
		{"official gpt-5.4", "https://api.openai.com/v1", "gpt-5.4", true},
		{"official gpt-5.5", "https://api.openai.com/v1", "gpt-5.5", true},
		{"official codex-mini", "https://api.openai.com/v1", "codex-mini-latest", true},
		{"official gpt-5.6 omits 24h", "https://api.openai.com/v1", "gpt-5.6-sol", false},
		{"official gpt-6.3 omits 24h", "https://api.openai.com/v1", "gpt-6.3-astra", false},
		{"official gpt-daybreak omits 24h", "https://api.openai.com/v1", "gpt-daybreak-pro", false},
		{"official gpt-4o omits 24h", "https://api.openai.com/v1", "gpt-4o", false},
		{"official o3-mini omits 24h", "https://api.openai.com/v1", "o3-mini", false},
		{"relay gpt-5.4 omits 24h", "https://relay.example/v1", "gpt-5.4", false},
		{"sub2 gpt-5.4 omits 24h", "https://sub2.example.invalid/v1", "gpt-5.4", false},
		{"fast gateway gpt-6.2 omits 24h", "https://fast.aieyra.cn/v1", "gpt-6.2-sol", false},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			s := Defaults()
			s.Adapter = "openai"
			s.BaseURL = tc.baseURL
			s.Model = tc.model
			s.APIProtocol = ProtocolResponses

			rResp := withPromptCacheKey(ctx, s, BuildResponsesRequest(s, messages, false, nil))
			if rResp.PromptCacheKey() == "" {
				t.Fatalf("expected prompt_cache_key for %s", tc.name)
			}
			gotResp := rResp.PromptCacheRetention()
			if tc.wantRet24 && gotResp != "24h" {
				t.Errorf("responses: expected prompt_cache_retention=24h, got %q", gotResp)
			}
			if !tc.wantRet24 && gotResp != "" {
				t.Errorf("responses: expected empty prompt_cache_retention, got %q", gotResp)
			}

			s.APIProtocol = ProtocolChat
			rChat := withChatPromptCacheKey(ctx, s, BuildRequest(s, messages, false))
			if rChat.PromptCacheKey() == "" {
				t.Fatalf("expected chat prompt_cache_key for %s", tc.name)
			}
			gotChat := rChat.PromptCacheRetention()
			if tc.wantRet24 && gotChat != "24h" {
				t.Errorf("chat: expected prompt_cache_retention=24h, got %q", gotChat)
			}
			if !tc.wantRet24 && gotChat != "" {
				t.Errorf("chat: expected empty prompt_cache_retention, got %q", gotChat)
			}
		})
	}
}

func TestNonSub2RouteKeepsDefaultAieyraUserAgent(t *testing.T) {
	var gotUA string
	var gotOriginator string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotUA = r.Header.Get("User-Agent")
		gotOriginator = r.Header.Get("originator")
		w.Header().Set("Content-Type", "application/json")
		_, _ = io.WriteString(w, `{"id":"resp_non_sub2","status":"completed","output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":"hi"}]}],"usage":{"input_tokens":10,"output_tokens":1}}`)
	}))
	defer srv.Close()

	s := Defaults()
	s.BaseURL = srv.URL + "/v1"
	s.APIKey = "sk-test-key"
	s.Adapter = "openai"
	s.APIProtocol = ProtocolResponses
	s.Model = "gpt-6.3-astra"

	c := New(s)
	ctx := WithProviderSession(context.Background(), "plain-session")
	if _, _, err := c.CompleteResponses(ctx, s, []Message{{Role: RoleUser, Content: "hi"}}); err != nil {
		t.Fatalf("non-sub2 call failed: %v", err)
	}
	if !strings.HasPrefix(gotUA, "AieyraOS/") {
		t.Errorf("expected default AieyraOS User-Agent, got %q", gotUA)
	}
	if gotOriginator != "" {
		t.Errorf("unexpected originator on non-sub2 route: %q", gotOriginator)
	}
}

func TestLiveSub2GPTResponses(t *testing.T) {
	apiKey := strings.TrimSpace(os.Getenv("AIEYRA_LIVE_SUB2_KEY"))
	if apiKey == "" {
		t.Skip("set AIEYRA_LIVE_SUB2_KEY to run live Sub2 GPT Responses verification")
	}
	baseURL := strings.TrimSpace(os.Getenv("AIEYRA_LIVE_SUB2_URL"))
	if baseURL == "" {
		baseURL = "https://sub2.example.invalid/v1"
	}
	model := strings.TrimSpace(os.Getenv("AIEYRA_LIVE_SUB2_MODEL"))
	if model == "" {
		model = "gpt-6.3-astra"
	}
	effort := strings.TrimSpace(os.Getenv("AIEYRA_LIVE_SUB2_EFFORT"))
	if effort == "" {
		effort = "high"
	}

	s := Defaults()
	s.BaseURL = baseURL
	s.APIKey = apiKey
	s.Adapter = "openai"
	s.APIProtocol = ProtocolResponses
	s.Model = model
	s.ModelOptions = map[string]any{"reasoning_effort": effort}

	var sb strings.Builder
	sb.WriteString("You are Eyra running inside Aieyra OS. Be concise, technically accurate, and structured.\n")
	for i := 1; i <= 40; i++ {
		sb.WriteString("Workspace guideline ")
		sb.WriteString(strings.Repeat("context ", 12))
		sb.WriteString("preserve exact invariants, verify edge cases, and keep responses crisp and grounded.\n")
	}
	sysPrompt := sb.String()

	c := New(s)
	sessionID := "aieyra-os-live-gpt-" + time.Now().UTC().Format("20060102-150405")
	ctx, cancel := context.WithTimeout(WithProviderTurnState(WithProviderSession(context.Background(), sessionID)), 180*time.Second)
	defer cancel()

	messages := []Message{
		{Role: RoleSystem, Content: sysPrompt},
		{Role: RoleUser, Content: "请用3行简洁说明：在Go语言中为什么关闭一个已关闭的channel会panic，以及推荐的并发安全关闭模式。最后一行附一个简短代码片段。"},
	}

	t1Start := time.Now()
	reply1, usage1, err := completeAgent(ctx, c, s, messages, nil)
	t1Dur := time.Since(t1Start)
	if err != nil {
		t.Fatalf("Turn 1 failed after %v: %v", t1Dur, err)
	}
	cached1 := 0
	if usage1 != nil {
		cached1, _ = usage1.CachedTokens()
	}
	t.Logf("TURN1 ok dur=%v reply_len=%d reasoning_len=%d usage=%+v cached=%d", t1Dur, len(reply1.Content), len(reply1.ReasoningContent), usage1, cached1)

	messages = append(messages, reply1, Message{Role: RoleUser, Content: "追问：如果多个sender并发发送，怎样避免往已关闭channel发送导致panic？两句话回答即可。"})
	t2Start := time.Now()
	reply2, usage2, err := completeAgent(ctx, c, s, messages, nil)
	t2Dur := time.Since(t2Start)
	if err != nil {
		t.Fatalf("Turn 2 failed after %v: %v", t2Dur, err)
	}
	cached2 := 0
	if usage2 != nil {
		cached2, _ = usage2.CachedTokens()
	}
	t.Logf("TURN2 ok dur=%v reply_len=%d reasoning_len=%d usage=%+v cached=%d", t2Dur, len(reply2.Content), len(reply2.ReasoningContent), usage2, cached2)
}
