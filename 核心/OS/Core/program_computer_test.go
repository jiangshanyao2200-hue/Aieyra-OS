// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestComputerSpecialistDirectSessionsAndReopen
// Impact: python -B scripts/code-atlas.py show Core/program_computer_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"net/http"
	"slices"
	"sync/atomic"
	"testing"

	programagent "github.com/aieyra/aieyra-os/agent/program"
)

func TestComputerSpecialistDirectSessionsAndReopen(t *testing.T) {
	var requests atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		fixtureAnswer(w, "computer", "COMPUTER_USER_RESULT", nil)
	})
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	call := func(args map[string]any) any {
		t.Helper()
		out, err := h.conversationCall(context.Background(), rawJSON(args))
		if err != nil {
			t.Fatal(args["action"], err)
		}
		return out
	}
	id := programContactID("computer")
	// The old standalone program is not shipped. Exercise a profile from the
	// previous catalogue, including its original session IDs and tool grants.
	if _, available := programagent.Find("computer"); !available {
		if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "contact", "id": id})); err == nil {
			t.Fatal("retired computer was registered on a fresh profile")
		}
		cm, err := h.conversationManager()
		if err != nil {
			t.Fatal(err)
		}
		old := conversationContact{ID: id, Program: "computer", Name: "Computer", CreatedBy: "system", Defaults: &AgentSpec{ModelID: "local-model", Workdir: dir, Tools: []string{"computer"}}}
		if err := cm.writeContact(old); err != nil {
			t.Fatal(err)
		}
		var ids []string
		for _, request := range []string{"computer-first", "computer-second"} {
			spec := *old.Defaults
			spec.Kind, spec.ProfileID, spec.RequestID = "conversation", id, request
			record, err := cm.Create(context.WithValue(context.Background(), programAgentCreateKey{}, old.Program), cm.owner, spec)
			if err != nil {
				t.Fatal(err)
			}
			if cm.checkConversationAuthority(record) == nil || slices.Contains(ids, record.ID) {
				t.Fatal("retired grant remained live or histories merged")
			}
			ids = append(ids, record.ID)
		}
		call(map[string]any{"action": "session_delete", "id": ids[1], "request_id": "delete-computer-second"})
		h.Close()
		h = NewWorkspaceHost(m.config, "", "")
		defer h.Close()
		cm, err = h.conversationManager()
		if err != nil {
			t.Fatal(err)
		}
		restored, err := cm.Status(cm.owner, ids[0])
		if err != nil || restored.Spec.ProfileID != id || cm.checkConversationAuthority(restored) == nil || requests.Load() != 0 {
			t.Fatal("reopen lost, rebound or reactivated a retired session", err)
		}
		if _, err := cm.Status(cm.owner, ids[1]); err == nil {
			t.Fatal("deleted computer history returned")
		}
		return
	}
	detail := call(map[string]any{"action": "contact", "id": id}).(map[string]any)
	if detail["embedded"] != false || detail["model_inherited"] != true || len(detail["sessions"].([]map[string]any)) != 0 {
		t.Fatal("computer has no direct empty-state entry", detail)
	}
	first := call(map[string]any{"action": "session_create", "contact_id": id, "request_id": "computer-first"}).(map[string]any)["id"].(string)
	second := call(map[string]any{"action": "session_create", "contact_id": id, "request_id": "computer-second"}).(map[string]any)["id"].(string)
	if first == second || requests.Load() != 0 {
		t.Fatal("opening started work or reused an independent context")
	}
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	r, err := cm.Send(cm.owner, first, "computer-user", "Handle this explicit desktop task")
	if err != nil {
		t.Fatal(err)
	}
	r, err = cm.Wait(context.Background(), cm.owner, r.ID, 10000)
	if err != nil || r.Result != "COMPUTER_USER_RESULT" || !slices.Contains(r.Spec.Tools, "computer") || requests.Load() != 1 {
		t.Fatal(r.State, r.Error, err)
	}
	call(map[string]any{"action": "session_delete", "id": second, "request_id": "delete-computer-second"})
	// Program and OS chats are distinct. The OS may never claim the reserved native request.
	if _, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "session_create", "contact_id": programContactID("browser"), "request_id": "program/browser"})); err == nil {
		t.Fatal("OS session stole the native browser binding")
	}
	h.Close()
	h = NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	detail = call(map[string]any{"action": "contact", "id": id}).(map[string]any)
	sessions := detail["sessions"].([]map[string]any)
	if len(sessions) != 1 || sessions[0]["id"] != first || requests.Load() != 1 {
		t.Fatal("reopen replayed or lost a computer conversation", detail)
	}
}
