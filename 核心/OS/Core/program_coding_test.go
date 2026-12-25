// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestCodingBindingUsesExistingContactsAndFollowsEyra; TestCodingScopeCannotBeCreatedThroughGenericGroupAPI
// Impact: python -B scripts/code-atlas.py show Core/program_coding_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"net/http"
	"slices"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestCodingBindingUsesExistingContactsAndFollowsEyra(t *testing.T) {
	useTestStage(t, ReleaseStage{Toolbox: true, TeamCollaboration: true})
	var calls atomic.Int32
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		fixtureAnswer(w, "coding", "coding reply", nil)
	})
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	open := func() map[string]any {
		t.Helper()
		v, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "program_open", "program": "coding"}))
		if err != nil {
			t.Fatal(err)
		}
		return v.(map[string]any)
	}
	first := open()
	if first["configured"] != true || first["session"] == nil {
		t.Fatal("Coding did not resolve the inherited model", first)
	}
	binding := first["binding"].(map[string]any)
	if binding["kind"] != "group" || binding["host_contact_id"] != builtinContactID("cota") {
		t.Fatal("wrong Coding host", binding)
	}
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.ExecutionProfile = "local-model"
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	ready := open()
	binding = ready["binding"].(map[string]any)
	host := binding["host_session_id"].(string)
	if ready["configured"] != true || host == "" {
		t.Fatal("configured Cota could not run without Vaya", ready)
	}
	rows := binding["members"].([]map[string]any)
	if len(rows) != 3 {
		t.Fatal("missing Coding member", rows)
	}
	sessions := map[string]string{}
	for i, role := range []string{"cota", "vaya", "aria"} {
		id, _ := rows[i]["session_id"].(string)
		if rows[i]["role"] != role || id == "" || rows[i]["configured"] != true || sessions[id] != "" {
			t.Fatalf("invalid %s binding: %+v", role, rows[i])
		}
		sessions[id] = role
	}
	if rows[2]["contact_id"] != programContactID("workspace") {
		t.Fatal("Coding created a second canvas identity")
	}
	for range 3 {
		reopened := open()["binding"].(map[string]any)
		for _, row := range reopened["members"].([]map[string]any) {
			if sessions[row["session_id"].(string)] != row["role"] {
				t.Fatal("opening replaced a member session", row)
			}
		}
	}
	s.VisionProfile = "local-model"
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	ready = open()
	rows = ready["binding"].(map[string]any)["members"].([]map[string]any)
	vayaSession := rows[1]["session_id"].(string)
	if vayaSession == "" || vayaSession == host {
		t.Fatal("Vaya did not receive an independent group context")
	}
	for id, role := range sessions {
		r, e := cm.Status(cm.owner, id)
		if e != nil || r.Spec.GroupID != codingScopeID() || r.Generation != 0 {
			t.Fatal("opening started a turn or borrowed a private session", r, e)
		}
		if role == "aria" {
			spec, err := cm.resolveConversationSpec(r)
			contact, ok := cm.programContact(r)
			if err != nil || !ok || contact.Program != "workspace" || !slices.Contains(spec.Tools, "group") {
				t.Fatal("canvas program lost its scoped group authority", spec.Tools, err)
			}
		}
	}
	// A pending group must remain idle when the UI reads its public snapshot.
	conversationGroupsMu.Lock()
	g, err := cm.readGroup(codingScopeID())
	if err == nil {
		g.Host.Pending = true
		err = cm.writeGroup(g)
	}
	conversationGroupsMu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	if _, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "group", "id": codingScopeID()})); err != nil {
		t.Fatal(err)
	}
	if calls.Load() != 0 {
		t.Fatal("opening or reading Coding invoked a provider")
	}
	for _, action := range []string{"group_update", "group_delete"} {
		if _, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": action, "id": codingScopeID(), "name": "replaced"})); err == nil {
			t.Fatal("generic group API changed the fixed Coding scope", action)
		}
	}
	// Reset follows Eyra; an explicit invalid choice stays invalid.
	s.ExecutionProfile = ""
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	r, err := cm.Status(cm.owner, host)
	if err != nil {
		t.Fatal(err)
	}
	resolved, err := cm.resolveConversationSpec(r)
	if err != nil || resolved.ModelID != s.defaultMotherModel() {
		t.Fatal("reset did not follow Eyra", err)
	}
	s.ExecutionProfile = "removed-model"
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	if _, err = cm.resolveConversationSpec(r); err == nil {
		t.Fatal("explicit invalid model silently fell back")
	}
	if err = cm.checkConversationAuthority(r); err == nil {
		t.Fatal("revoked role remained authorized")
	}

}

func TestCodingScopeCannotBeCreatedThroughGenericGroupAPI(t *testing.T) {
	m, _ := matrixTestManager(t, nil)
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	_, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "group_create", "name": "Coding", "members": []string{builtinContactID("cota")}, "host_contact": builtinContactID("cota"), "request_id": "program:coding"}))
	if err == nil {
		t.Fatal("generic creation reserved the managed Coding identity")
	}
	if _, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "group_create", "name": "other", "members": []string{programContactID("workspace")}, "request_id": "unrelated-group"})); err == nil {
		t.Fatal("generic group invited the canvas program")
	}
}

func TestCodingCanvasChecksCurrentAuthorityBeforeDesktop(t *testing.T) {
	useTestStage(t, ReleaseStage{Toolbox: true, TeamCollaboration: true})
	started, release := make(chan struct{}), make(chan struct{})
	var first sync.Once
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		first.Do(func() { close(started) })
		<-release
		fixtureAnswer(w, "held", "完成", nil)
	})
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	defer close(release)
	ctx := context.Background()
	open, err := h.conversationCall(ctx, rawJSON(map[string]string{"action": "program_open", "program": "coding"}))
	if err != nil {
		t.Fatal(err)
	}
	binding := open.(map[string]any)["binding"].(map[string]any)
	id := binding["host_session_id"].(string)
	_, err = h.conversationCall(ctx, rawJSON(map[string]string{"action": "group_post", "id": codingScopeID(), "text": "@Cota 检查画布", "request_id": "hold-canvas"}))
	if err != nil {
		t.Fatal(err)
	}
	select {
	case <-started:
	case <-time.After(10 * time.Second):
		t.Fatal("Cota did not start")
	}
	manager, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	current, err := manager.Status(manager.owner, id)
	if err != nil || !manager.currentConversationToolAllowed(current, "project") {
		t.Fatal("expected initial canvas grant", err)
	}
	call := ToolCall{ID: "canvas-check"}
	call.Function.Name = "group"
	call.Function.Arguments = `{"action":"canvas","canvas":{"action":"read"}}`
	denied := func(group, message string) {
		t.Helper()
		result := executeGroupTool(context.WithValue(ctx, groupToolKey{}, groupToolContext{manager: manager, group: group, session: id}), call)
		if result.OK || result.Error == nil || result.Error.Message != message {
			t.Fatalf("unexpected canvas reply: %+v", result)
		}
	}
	denied("ordinary-group", "当前群没有可用的项目画布")
	settings, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	settings.ExecutionTools = []string{"view_image"}
	if err := settings.Save(); err != nil {
		t.Fatal(err)
	}
	denied(codingScopeID(), "当前成员没有项目操作权限")
	off := false
	settings.ExecutionTools = nil
	settings.ExecutionEnabled = &off
	if err := settings.Save(); err != nil {
		t.Fatal(err)
	}
	denied(codingScopeID(), "当前成员没有项目操作权限")
}
