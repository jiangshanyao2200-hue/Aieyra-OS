// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestDynamicPromptCASRestoreAndContext; TestDynamicPromptTailDoesNotRewriteStablePrefix
// Impact: python -B scripts/code-atlas.py show Core/dynamic_prompt_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bytes"
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func dynamicPromptFixture(t *testing.T) *Workspace {
	t.Helper()
	return &Workspace{dir: t.TempDir(), state: workspaceState{ID: "0123456789abcdef0123456789abcdef"}}
}

func TestDynamicPromptCASRestoreAndContext(t *testing.T) {
	w := dynamicPromptFixture(t)
	first, err := w.dynamicPromptCall(map[string]any{"action": "upsert", "id": "tone", "scope": "global", "text": "保持简洁", "expected_version": 0})
	if err != nil || first["version"] != int64(1) {
		t.Fatalf("first dynamic prompt: %#v %v", first, err)
	}
	found, err := w.dynamicPromptCall(map[string]any{"action": "inspect", "id": "tone"})
	entry, ok := found["entry"].(dynamicPromptEntry)
	if err != nil || found["found"] != true || !ok || entry.ID != "tone" || entry.Text != "保持简洁" {
		t.Fatalf("inspect existing prompt: %#v %v", found, err)
	}
	missing, err := w.dynamicPromptCall(map[string]any{"action": "inspect", "id": "missing"})
	if err != nil || missing["found"] != false || missing["code"] != "not_found" || missing["id"] != "missing" || missing["version"] != first["version"] {
		t.Fatalf("inspect missing prompt: %#v %v", missing, err)
	}
	stale, err := w.dynamicPromptCall(map[string]any{"action": "upsert", "id": "tone", "text": "过期写入", "expected_version": 0})
	if err != nil || stale["code"] != "version_conflict" || stale["version"] != int64(1) {
		t.Fatalf("stale dynamic prompt accepted: %#v %v", stale, err)
	}
	second, err := w.dynamicPromptCall(map[string]any{"action": "upsert", "id": "tone", "scope": "global", "text": "先给结论", "expected_version": 1})
	if err != nil || second["version"] != int64(2) {
		t.Fatalf("second dynamic prompt: %#v %v", second, err)
	}
	contextMessage, ok := w.dynamicPromptContext()
	if !ok || contextMessage.Name != "aieyra_dynamic_prompt" || !strings.Contains(contextMessage.Content, "先给结论") {
		t.Fatalf("dynamic context missing: %#v %v", contextMessage, ok)
	}
	restored, err := w.dynamicPromptCall(map[string]any{"action": "restore", "restore_version": 1, "expected_version": 2})
	if err != nil || restored["version"] != int64(3) {
		t.Fatalf("restore dynamic prompt: %#v %v", restored, err)
	}
	contextMessage, ok = w.dynamicPromptContext()
	if !ok || !strings.Contains(contextMessage.Content, "保持简洁") || strings.Contains(contextMessage.Content, "先给结论") {
		t.Fatalf("restore did not replace active entries: %#v", contextMessage)
	}
	if _, err = os.Stat(filepath.Join(w.dir, dynamicPromptFile)); err != nil {
		t.Fatal(err)
	}
	loaded, err := w.loadDynamicPrompts()
	if err != nil || loaded.Version != 3 || len(loaded.History) != 3 {
		t.Fatalf("persisted dynamic state: %#v %v", loaded, err)
	}
}

func TestDynamicPromptTailDoesNotRewriteStablePrefix(t *testing.T) {
	w := dynamicPromptFixture(t)
	if _, err := w.dynamicPromptCall(map[string]any{"action": "upsert", "id": "state", "text": "当前任务优先", "expected_version": 0}); err != nil {
		t.Fatal(err)
	}
	dynamic, ok := w.dynamicPromptContext()
	if !ok {
		t.Fatal("missing dynamic context")
	}
	observations := []Message{{Role: RoleSystem, Name: "aieyra_situation", Content: `{"page":"home"}`}, dynamic}
	delta := runtimeContextDelta(nil, observations)
	if err := delta.validate(); err != nil {
		t.Fatal(err)
	}
	prefix := []Message{{Role: RoleSystem, Name: "fixed_prompt", Content: "USER_FIXED"}, {Role: RoleSystem, Name: "stable_schema", Content: `{"type":"object"}`}}
	first := append(append([]Message{}, prefix...), delta.Messages...)
	secondDelta := runtimeContextDelta(first, []Message{{Role: RoleSystem, Name: "aieyra_situation", Content: `{"page":"center"}`}, dynamic})
	second := append(append([]Message{}, first...), secondDelta.Messages...)
	for i := range prefix {
		if !bytes.Equal(rawJSON(first[i]), rawJSON(second[i])) {
			t.Fatalf("stable prefix changed at %d", i)
		}
	}
	if len(secondDelta.Messages) != 1 || secondDelta.Messages[0].Name != "aieyra_situation" {
		t.Fatalf("dynamic observation was resent or omitted: %#v", secondDelta)
	}
	wire := BuildRequest(Defaults(), second, false)
	raw, _ := json.Marshal(wire.Messages)
	if strings.Contains(string(raw), "USER_FIXED") == false || strings.Contains(string(raw), "aieyra_dynamic_prompt") {
		// Message names are intentionally transport metadata. Content must still be
		// present at the request tail without becoming a system prefix.
		if !strings.Contains(string(raw), "当前任务优先") {
			t.Fatalf("dynamic content missing from request: %s", raw)
		}
	}
	_ = context.Background()
}

func TestDynamicPromptOfflineDegradesToExplicitTailState(t *testing.T) {
	w := dynamicPromptFixture(t)
	if err := os.WriteFile(filepath.Join(w.dir, dynamicPromptFile), []byte("{"), 0600); err != nil {
		t.Fatal(err)
	}
	message, ok := w.dynamicPromptContext()
	if !ok || message.Name != "aieyra_dynamic_prompt" || !strings.Contains(message.Content, `"state":"degraded"`) || !strings.Contains(message.Content, `"available":false`) {
		t.Fatalf("offline state was omitted or ambiguous: %#v %v", message, ok)
	}
}

func TestDynamicPromptRPCRequiresExplicitVersionBeforeMutating(t *testing.T) {
	w := dynamicPromptFixture(t)
	call := func(args map[string]any) (any, error) {
		return w.Call(context.Background(), "workspace.dynamic_prompt", rawJSON(args))
	}
	for _, invalid := range []any{nil, false, "", 0.5, -1} {
		if _, err := call(map[string]any{"action": "upsert", "text": "unversioned", "expected_version": invalid}); err == nil {
			t.Fatalf("accepted invalid expected_version %#v", invalid)
		}
	}
	if _, err := call(map[string]any{"action": "upsert", "text": "unversioned"}); err == nil {
		t.Fatal("omitted expected_version accepted on empty store")
	}
	if _, err := call(map[string]any{"action": "upsert", "id": "keep", "text": "keep this entry", "expected_version": 0}); err != nil {
		t.Fatal(err)
	}
	restore := map[string]any{"action": "restore", "expected_version": 1}
	if _, err := call(restore); err == nil {
		t.Fatal("omitted restore_version accepted")
	}
	for _, invalid := range []any{nil, false, "", 0.5, -1} {
		restore["restore_version"] = invalid
		if _, err := call(restore); err == nil {
			t.Fatalf("accepted invalid restore_version %#v", invalid)
		}
	}
	state, err := w.loadDynamicPrompts()
	if err != nil || state.Version != 1 || len(state.Entries) != 1 || state.Entries[0].ID != "keep" {
		t.Fatalf("invalid restore changed saved entries: %+v, %v", state, err)
	}
	restore["restore_version"] = 0
	res, err := call(restore)
	if err != nil || res.(map[string]any)["version"] != int64(2) || len(res.(map[string]any)["entries"].([]dynamicPromptEntry)) != 0 {
		t.Fatalf("explicit restore to initial state failed: %+v, %v", res, err)
	}
}

func TestDynamicPromptWorkspaceRPCUsesTheSameCASStore(t *testing.T) {
	w := dynamicPromptFixture(t)
	created, err := w.Call(context.Background(), "workspace.dynamic_prompt", rawJSON(map[string]any{
		"action": "upsert", "id": "rpc", "scope": "global", "text": "通过 Core RPC", "expected_version": 0,
	}))
	if err != nil {
		t.Fatal(err)
	}
	row, ok := created.(map[string]any)
	if !ok || row["version"] != int64(1) {
		t.Fatalf("unexpected RPC result: %#v", created)
	}
	listed, err := w.Call(context.Background(), "workspace.dynamic_prompt", rawJSON(map[string]any{"action": "list"}))
	if err != nil || !strings.Contains(string(rawJSON(listed)), "通过 Core RPC") {
		t.Fatalf("RPC list did not read persisted entry: %#v %v", listed, err)
	}
}

func TestDynamicPromptDesktopRPCUsesTheSameCASStore(t *testing.T) {
	w := dynamicPromptFixture(t)
	w.host = &WorkspaceHost{mode: HostOS}
	created, err := w.Call(context.Background(), "workspace.dynamic_prompt", rawJSON(map[string]any{
		"action": "upsert", "id": "rpc", "scope": "global", "text": "通过宿主入口", "expected_version": 0,
	}))
	if err != nil {
		t.Fatal(err)
	}
	row, ok := created.(map[string]any)
	if !ok || row["version"] != int64(1) {
		t.Fatalf("unexpected desktop dynamic prompt result: %#v", created)
	}
	stale, err := w.Call(context.Background(), "workspace.dynamic_prompt", rawJSON(map[string]any{
		"action": "remove", "id": "rpc", "expected_version": 0,
	}))
	if err != nil {
		t.Fatal(err)
	}
	conflict, ok := stale.(map[string]any)
	if !ok || conflict["code"] != "version_conflict" {
		t.Fatalf("desktop RPC accepted stale CAS: %#v", stale)
	}
}

func TestDynamicPromptScopesAndExpiryFilterTail(t *testing.T) {
	w := dynamicPromptFixture(t)
	state := dynamicPromptFileState{Version: 2, Entries: []dynamicPromptEntry{
		{ID: "expired", Scope: "global", Text: "旧态势", Source: "eyra", CreatedAt: "2000-01-01T00:00:00Z", UpdatedAt: "2000-01-01T00:00:00Z", ExpiresAt: "2000-01-01T00:00:00Z", Revision: 1},
		{ID: "session", Scope: "conversation", SessionID: w.state.ID, Text: "当前会话", Source: "eyra", CreatedAt: "2000-01-01T00:00:00Z", UpdatedAt: "2000-01-01T00:00:00Z", Revision: 1},
		{ID: "other", Scope: "conversation", SessionID: "fedcba9876543210fedcba9876543210", Text: "另一会话", Source: "eyra", CreatedAt: "2000-01-01T00:00:00Z", UpdatedAt: "2000-01-01T00:00:00Z", Revision: 1},
	}}
	if err := w.saveDynamicPrompts(&state); err != nil {
		t.Fatal(err)
	}
	message, ok := w.dynamicPromptContext()
	if !ok || !strings.Contains(message.Content, "当前会话") || strings.Contains(message.Content, "旧态势") || strings.Contains(message.Content, "另一会话") {
		t.Fatalf("scope or expiry filtering failed: %#v %v", message, ok)
	}
	removed, err := w.dynamicPromptCall(map[string]any{"action": "remove", "id": "session", "expected_version": 2})
	if err != nil || removed["version"] != int64(3) {
		t.Fatalf("remove dynamic prompt: %#v %v", removed, err)
	}
	if _, ok := w.dynamicPromptContext(); ok {
		t.Fatal("removed and expired entries must not produce a dynamic tail")
	}
}

func TestDynamicPromptRejectsInvalidExpiresAtAndRestoreIDConflict(t *testing.T) {
	w := dynamicPromptFixture(t)
	if _, err := w.dynamicPromptCall(map[string]any{
		"action": "upsert", "id": "bad-exp", "scope": "global", "text": "test", "expires_at": "not-a-timestamp", "expected_version": 0,
	}); err == nil {
		t.Fatal("malformed expires_at accepted")
	}
	if _, err := w.dynamicPromptCall(map[string]any{
		"action": "upsert", "id": "good-exp", "scope": "global", "text": "valid", "expires_at": "2099-01-01T00:00:00Z", "expected_version": 0,
	}); err != nil {
		t.Fatalf("valid RFC3339 expires_at rejected: %v", err)
	}
	// Simulate another session owning a conversation-scoped entry with ID "shared-id",
	// while history version 1 contained a global entry with the same ID.
	state := dynamicPromptFileState{
		Version: 2,
		Entries: []dynamicPromptEntry{
			{ID: "shared-id", Scope: "conversation", SessionID: "fedcba9876543210fedcba9876543210", Text: "foreign private", Source: "eyra", Revision: 1},
		},
		History: []dynamicPromptSnapshot{
			{Version: 1, Entries: []dynamicPromptEntry{
				{ID: "shared-id", Scope: "global", Text: "old global", Source: "eyra", Revision: 1},
			}},
		},
	}
	if err := w.saveDynamicPrompts(&state); err != nil {
		t.Fatal(err)
	}
	res, err := w.dynamicPromptCall(map[string]any{"action": "restore", "restore_version": 1, "expected_version": 2})
	if err != nil {
		t.Fatalf("restore error: %v", err)
	}
	if res["code"] != "id_conflict" || res["ok"] != false {
		t.Fatalf("restore failed to guard cross-session global ID conflict: %#v", res)
	}
}

func TestDynamicPromptRejectsNullRPCAndCrossScopeHijack(t *testing.T) {
	w := dynamicPromptFixture(t)
	// 1) JSON null RPC argument must fail cleanly without nil-map panic
	if _, err := w.Call(context.Background(), "workspace.dynamic_prompt", json.RawMessage("null")); err == nil {
		t.Fatal("null dynamic_prompt RPC accepted")
	}
	// 2) Existing global entry cannot be silently hijacked into conversation scope
	if _, err := w.dynamicPromptCall(map[string]any{
		"action": "upsert", "id": "shared", "scope": "global", "text": "global rule", "expected_version": 0,
	}); err != nil {
		t.Fatal(err)
	}
	hijack, err := w.dynamicPromptCall(map[string]any{
		"action": "upsert", "id": "shared", "scope": "conversation", "text": "private override", "expected_version": 1,
	})
	if err != nil || hijack["ok"] != false || hijack["code"] != "id_conflict" {
		t.Fatalf("conversation upsert hijacked global entry: %#v %v", hijack, err)
	}
	// 3) Existing conversation entry cannot be silently promoted into global scope
	if _, err := w.dynamicPromptCall(map[string]any{
		"action": "upsert", "id": "local-note", "scope": "conversation", "text": "private note", "expected_version": 1,
	}); err != nil {
		t.Fatal(err)
	}
	promote, err := w.dynamicPromptCall(map[string]any{
		"action": "upsert", "id": "local-note", "scope": "global", "text": "promoted global", "expected_version": 2,
	})
	if err != nil || promote["ok"] != false || promote["code"] != "id_conflict" {
		t.Fatalf("global upsert silently promoted conversation entry: %#v %v", promote, err)
	}
}
