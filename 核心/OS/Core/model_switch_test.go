package CORE

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/aieyra/aieyra-os/api/transport"
)

func TestModelSwitchConnectionIsolation(t *testing.T) {
	s := Defaults()
	s.ModelPoolVersion = 1
	s.ActiveProfile = "profile-a"
	s.APIProfiles = []APIProfile{{ID: s.ActiveProfile, ConnectionID: "conn-1", Provider: "deepseek", Model: ModelFlash, Protocol: ProtocolResponses, BaseURL: DefaultBaseURL, Adapter: "deepseek", ToolCalls: true, ContextWindow: 128000}}
	for _, id := range []string{"conn-1", "conn-2"} {
		s.ProviderConnections = append(s.ProviderConnections, ProviderConnection{ID: id, Provider: "deepseek", BaseURL: DefaultBaseURL, APIKey: "fake-same-key"})
	}
	s.applyPoolProfile()
	original := s.ProviderIdentity()
	if !strings.HasSuffix(original, "|scope:ec044e0af5bb4cb557d3cef20c00d18f") || strings.Contains(original, "fake-same-key") {
		t.Fatal("desktop/core identity mismatch")
	}
	client := New(s)
	if err := client.validateRequestSettings(s); err != nil {
		t.Fatal(err)
	}
	ctx := WithProviderSession(context.Background(), "same-session")
	var job agentJob
	a := job.bindProvider(ctx, s, "model")
	if id := transport.SessionID(a); !sessionIDPattern.MatchString(id) || id != transport.SessionID(job.bindProvider(ctx, s, "model")) {
		t.Fatal("provider identity must be a stable, worker-compatible session")
	}
	link := WithProviderSession(context.Background(), testMatrixOwner+"/"+WorkspaceMatrix)
	scoped := job.bindProvider(link, s, "model")
	if !sessionIDPattern.MatchString(transport.SessionID(scoped)) || transport.SessionID(scoped) == transport.SessionID(a) {
		t.Fatal("linked workspace did not get its own valid provider session")
	}
	transport.TurnStateFromContext(a).Observe("sticky-a")
	if transport.TurnStateFromContext(job.bindProvider(ctx, s, "image")).Get() != "" {
		t.Fatal("helper inherited shard")
	}
	if transport.TurnStateFromContext(job.bindProvider(ctx, s, "model")).Get() != "sticky-a" {
		t.Fatal("same connection lost shard")
	}
	s.APIProfiles[0].ConnectionID = "conn-2"
	s.applyPoolProfile()
	if s.ProviderIdentity() == original || client.validateRequestSettings(s) == nil {
		t.Fatal("reused stale connection")
	}
	b := job.bindProvider(ctx, s, "model")
	if transport.TurnStateFromContext(b).Get() != "" || transport.PromptCacheKey(a) == transport.PromptCacheKey(b) {
		t.Fatal("sticky cache data leaked")
	}
	first := Message{Provider: original, Role: RoleAssistant, Content: "public message", ResponseItems: []json.RawMessage{json.RawMessage(`{"type":"reasoning","encrypted_content":"private-body"}`)}}
	body, _ := json.Marshal(BuildResponsesRequest(s, []Message{first}, true, nil))
	if !strings.Contains(string(body), "public message") || strings.Contains(string(body), "private-body") {
		t.Fatal("cross-connection continuation")
	}
}
func TestModelSwitchHelperPrefersSelectedConnection(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected probe") })
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"other", "selected"} {
		s.ProviderConnections = append(s.ProviderConnections, ProviderConnection{ID: id, Provider: "deepseek", BaseURL: DefaultBaseURL, APIKey: "fixture-only", RequestTimeout: 10})
		s.APIProfiles = append(s.APIProfiles, APIProfile{ID: id + "-vision", ConnectionID: id, BaseURL: DefaultBaseURL, Adapter: "deepseek", Protocol: ProtocolResponses, Model: ModelFlash, ToolCalls: true, ContextWindow: 128000})
	}
	main := s.APIProfiles[len(s.APIProfiles)-1]
	main.ID, main.Model = "selected-text", ModelV4Pro
	s.APIProfiles = append(s.APIProfiles, main)
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	selected, err := m.settings(main.ID)
	if err != nil {
		t.Fatal(err)
	}
	helper := m.conversationImageSettings(selected)
	if helper == nil || helper.ActiveProfile != "selected-vision" || selected.ActiveProfile != main.ID || m.conversationImageSettings(helper) != helper {
		t.Fatal("vision did not stay on the selected connection")
	}
	disabled := false
	helper.activePoolProfile().Enabled = &disabled
	helper.applyPoolProfile()
	if SupportsToolImages(helper) || helper.modelRoute().DirectWeb {
		t.Fatal("disabled model kept native capabilities")
	}
}

func TestModelSwitchAdaptiveTools(t *testing.T) {
	t.Setenv("AIEYRA_DEEPSEEK_NATIVE_PATCH", "1")
	t.Setenv("AIEYRA_DEEPSEEK_TOOL_SEARCH", "1")
	tools := []ToolDefinition{{Type: "function", Name: "apply_patch"}, {Type: "function", Name: "glob_files"}}
	s := Defaults()
	s.APIKey = "fake"
	initial := WithWebSearch(context.Background(), s)
	for _, tc := range []struct {
		adapter, model, base                    string
		image, patch, discovery, direct, hosted bool
	}{
		{"deepseek", ModelFlash, DefaultBaseURL, true, true, true, true, true},
		{"deepseek", ModelV4Pro, DefaultBaseURL, false, true, false, true, false},
		{"openai", ModelFlash, "https://example.test/v1", false, false, false, false, false},
		{"deepseek", ModelFlash, "https://example.test/v1", false, false, false, false, false},
		{"deepseek", "new-model", DefaultBaseURL, false, false, false, false, false},
		{"openai", "new-compatible-model", "https://example.test/v1", false, false, false, false, false},
		{"deepseek", ModelFlash, DefaultBaseURL, true, true, true, true, true},
	} {
		s.Adapter, s.Model, s.BaseURL = tc.adapter, tc.model, tc.base
		req := BuildResponsesRequest(s, nil, true, tools)
		f := req.Features()
		if SupportsToolImages(s) != tc.image || f.NativePatch != tc.patch || f.ToolSearch != tc.discovery || extendedWeb(s) != tc.direct || s.modelRoute().HostedWeb != tc.hosted {
			t.Fatal("unexpected capability set", tc.model)
		}
		body, _ := json.Marshal(req)
		if !tc.patch && (!strings.Contains(string(body), "apply_patch") || !strings.Contains(string(body), "glob_files") || strings.Contains(string(body), `"type":"custom"`)) {
			t.Fatal("lost ordinary tools")
		}
		if !tc.direct {
			ctx := WithWebSearch(initial, s)
			if old, ok := ctx.Value(webSearchKey{}).(webSearcher); ok && old.key != "" {
				t.Fatal("reused stale search credentials")
			}
		}
	}
}
func TestModelSwitchHomeRoundTrip(t *testing.T) {
	var count atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		n := count.Add(1)
		data, err := io.ReadAll(r.Body)
		if err != nil {
			t.Error(err)
			return
		}
		b := string(data)
		if n == 2 {
			if !strings.HasSuffix(r.URL.Path, "/chat/completions") || !strings.Contains(b, "first-visible") || strings.Contains(b, "issuer-only") || !strings.Contains(b, "chat-fixture") {
				t.Error("bad switch to Chat")
			}
			w.Header().Set("Content-Type", "application/json")
			io.WriteString(w, `{"id":"fixture-chat","choices":[{"index":0,"message":{"role":"assistant","content":"second-visible"},"finish_reason":"stop"}],"usage":{"prompt_tokens":10,"completion_tokens":2,"total_tokens":12}}`)
			return
		}
		if !strings.HasSuffix(r.URL.Path, "/responses") {
			t.Error("expected Responses")
		}
		if n == 1 {
			fixtureAnswer(w, "initial", "", []any{map[string]any{"type": "reasoning", "id": "item-a", "encrypted_content": "issuer-only"}, map[string]any{"type": "message", "role": "assistant", "content": []any{map[string]any{"type": "output_text", "text": "first-visible"}}}})
			return
		}
		if n != 3 || !strings.Contains(b, "second-visible") || !strings.Contains(b, "first-visible") || !strings.Contains(b, "issuer-only") {
			t.Errorf("bad switch back, request %d", n)
		}
		fixtureAnswer(w, "third", "ok", nil)
	})
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	alt := s.APIProfiles[0]
	alt.ID, alt.Model, alt.Protocol = "chat-id", "chat-fixture", ProtocolChat
	s.APIProfiles = append(s.APIProfiles, alt)
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	w := modeWorkspace(t, m.config, dir, HostOS)
	contextTestTurn(t, w, "first question")
	homeTestChoose(t, w, alt.ID)
	contextTestTurn(t, w, "second question")
	w.Close()
	w = modeWorkspace(t, m.config, dir, HostOS)
	if homeTestSnapshot(t, w)["model_id"] != alt.ID {
		t.Fatal("reopened wrong profile")
	}
	homeTestChoose(t, w, "local-model")
	contextTestTurn(t, w, "third question")
	if count.Load() != 3 {
		t.Fatal("unexpected provider request count")
	}
}
