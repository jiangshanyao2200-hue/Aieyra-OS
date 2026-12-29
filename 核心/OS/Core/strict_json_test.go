package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestStrictJSONBlocksCaseFoldedPolicyBypasses(t *testing.T) {
	// 1. SettingsService.Community must reject {"action":"_desktop","Action":"status"} and mixed-case "Action"
	var bridgeHit bool
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		bridgeHit = true
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()

	secretPath := "/" + strings.Repeat("a", 64)
	svc := &SettingsService{}
	if err := svc.SetCommunityBridge(srv.URL + secretPath); err != nil {
		t.Fatalf("SetCommunityBridge: %v", err)
	}

	bypassPayloads := []string{
		`{"action":"_desktop","Action":"status","session_id":"victim"}`,
		`{"action":"_updates","Action":"status"}`,
		`{"Action":"status"}`,
		`{"action":"status"}{"extra":1}`,
	}
	for _, payload := range bypassPayloads {
		if _, err := svc.Community(context.Background(), json.RawMessage(payload)); err == nil {
			t.Fatalf("Community unexpectedly accepted bypass payload: %s", payload)
		}
	}
	if bridgeHit {
		t.Fatalf("Community forwarded bypass payload to bridge")
	}

	// Legitimate call succeeds and forwards canonical JSON
	if _, err := svc.Community(context.Background(), json.RawMessage(`{"action":"status"}`)); err != nil {
		t.Fatalf("Community rejected legitimate payload: %v", err)
	}
	if !bridgeHit {
		t.Fatalf("Community did not forward legitimate call")
	}
}

func TestStrictJSONBlocksSoftwareAPICapabilityBypass(t *testing.T) {
	bound := programAgentContext{program: "coding"}
	ctx := context.WithValue(context.Background(), programAgentContextKey{}, bound)
	ctx = WithToolPermissions(ctx, []string{"software_api"})

	bypasses := []string{
		`{"action":"program","operation":"invoke","arguments":{"id":"aieyra.servers","ID":"safe","operation":"list"}}`,
		`{"action":"program","operation":"invoke","arguments":{"id":"aieyra.center","operation":"project_knowledge","Operation":"safe"}}`,
		`{"action":"program","Operation":"invoke","arguments":{"id":"aieyra.servers"}}`,
		`{"action":"program","Action":"describe","operation":"invoke","arguments":{"id":"aieyra.servers"}}`,
	}
	for _, payload := range bypasses {
		_, handled, _, err := softwareAPICall(ctx, json.RawMessage(payload), "call-1")
		if !handled || err == nil {
			t.Fatalf("softwareAPICall unexpectedly allowed bypass payload %s (handled=%v err=%v)", payload, handled, err)
		}
	}
}

func TestStrictJSONBlocksHostPluginConsentBypass(t *testing.T) {
	ctx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{program: "coding"})

	bypasses := []struct {
		payload string
		wantSub string
	}{
		{`{"action":"remove","Action":"list","id":"s1"}`, "arguments 必须为对象"},
		{`{"action":"remove","confirmed":false,"Confirmed":true,"id":"s1"}`, "arguments 必须为对象"},
		{`{"action":"add","Confirmed":true,"host":"1.2.3.4"}`, "arguments 必须为对象"},
		{`{"action":"remove","id":"s1"}`, "请先取得用户同意"},
	}
	for _, tc := range bypasses {
		_, err := hostPluginTool(ctx, "server", json.RawMessage(tc.payload))
		if err == nil {
			t.Fatalf("hostPluginTool(server) unexpectedly accepted bypass payload: %s", tc.payload)
		}
		if !strings.Contains(err.Error(), tc.wantSub) {
			t.Fatalf("hostPluginTool(server) payload %s got err %q, want substring %q", tc.payload, err.Error(), tc.wantSub)
		}
	}
}

func TestStrictJSONBlocksCoreLinkPermittedCallBypass(t *testing.T) {
	ctx := WithToolPermissions(context.Background(), []string{"core_link"})
	bypasses := []string{
		`{"action":"forbidden_action","Action":"program_send","program":"executor"}`,
		`{"action":"program_send","program":"forbidden_prog","Program":"executor"}`,
		`{"Action":"program_send","Program":"executor"}`,
	}
	for _, payload := range bypasses {
		call := ToolCall{ID: "c1", Type: "function", Function: FunctionCall{Name: "core_link", Arguments: payload}}
		if CurrentReleaseStage().ShellOnly {
			if err := permittedCall(ctx, call); err == nil {
				t.Fatalf("permittedCall unexpectedly accepted core_link bypass: %s", payload)
			}
		}
		// Regardless of release stage, decodeStrictJSONObject must reject duplicate folded keys and mixed-case canonical keys
		obj, err := decodeStrictJSONObject(json.RawMessage(payload))
		if err == nil {
			_, _, errA := strictCanonicalString(obj, "action")
			_, _, errP := strictCanonicalString(obj, "program")
			if errA == nil && errP == nil {
				t.Fatalf("strict helpers unexpectedly accepted bypass payload: %s", payload)
			}
		}
	}
}

func TestSensitiveSubprocessEnvStripsInternalBridgesAndOwnerSecrets(t *testing.T) {
	sensitive := []string{
		"AIEYRA_OS_OWNER_TOKEN",
		"AIEYRA_OS_OWNER_PORT",
		"AIEYRA_WORKSPACE_BRIDGE",
		"AIEYRA_MATRIX_WINDOW_BRIDGE",
		"AIEYRA_UPDATE_HEALTH",
		"AIEYRA_UPDATE_TOKEN",
		"AIEYRA_SETTINGS_HOST",
		"AIEYRA_CORE_EXECUTABLE",
		"AIEYRA_RUNTIME_API_KEY",
		"aieyra_os_owner_token",
	}
	for _, key := range sensitive {
		if !isSensitiveSubprocessEnvKey(key) {
			t.Fatalf("expected %s to be stripped from subprocess env", key)
		}
	}
	if isSensitiveSubprocessEnvKey("PATH") || isSensitiveSubprocessEnvKey("AIEYRA_SAFE_USER_VAR") {
		t.Fatalf("non-sensitive env var unexpectedly marked sensitive")
	}
}
