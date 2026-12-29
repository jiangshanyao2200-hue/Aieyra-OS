// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestSendReceiptIsReadOnlyAndRetainsExactContentAcrossContextsAndReopen; TestHomeSendRejectsOtherSessionRequestAfterSwitchAndReopen; TestSendReceiptMatchesRetiredContentHashWithoutRevivingWork; TestCodingContactsRejectNewStandaloneSessionsAndKeepExistingRecords
// Impact: python -B scripts/code-atlas.py show Core/workspace_send_receipt_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"
	"strings"
	"sync/atomic"
	"testing"
)

func TestSendReceiptIsReadOnlyAndRetainsExactContentAcrossContextsAndReopen(t *testing.T) {
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("receipt query reached model") })
	w := modeWorkspace(t, m.config, dir, HostOS)
	a := composerAsset(t, w.config, "receipt.txt", []byte("owned receipt attachment"))
	attachments := []ComposerAttachment{a}
	if _, err := w.enqueueAttachments("user", WorkspaceMatrix, "original-request", "original\r\n原文", "context", "", attachments); err != nil {
		t.Fatal(err)
	}
	check := func(w *Workspace, text string, files []ComposerAttachment, accepted bool) {
		t.Helper()
		value, err := w.sendReceipt(rawJSON(map[string]any{"request_id": "original-request", "message": text, "attachments": files}))
		if err != nil {
			t.Fatal(err)
		}
		row := value.(map[string]any)
		if row["accepted"] != accepted || row["request_id"] != "original-request" {
			t.Fatal(row)
		}
	}
	check(w, "original\r\n原文", attachments, true)
	check(w, "changed", attachments, false)
	check(w, "original\r\n原文", nil, false)
	if err := os.Remove(a.Asset); err != nil {
		t.Fatal(err)
	}
	check(w, "original\r\n原文", attachments, true)
	w.mu.Lock()
	w.state.Messages[len(w.state.Messages)-1].State = "completed"
	w.mu.Unlock()
	contextTestAction(t, w, "new", map[string]any{"title": "another conversation"})
	check(w, "original\r\n原文", attachments, true)
	w.Close()
	reopened := modeWorkspace(t, m.config, dir, HostOS)
	check(reopened, "original\r\n原文", attachments, true)
	// A missing asset must not turn an already accepted input into an
	// editable attachment rejection in a different conversation.
	var rejection *composerSendRejection
	if _, err := reopened.controlSend("original-request", "original\r\n原文", attachments...); err == nil || errors.As(err, &rejection) {
		t.Fatal("old request reached attachment admission", err)
	}
	if _, err := reopened.sendReceipt(rawJSON(map[string]any{"request_id": "", "message": "body"})); err == nil {
		t.Fatal("invalid identity accepted")
	}
	if _, err := reopened.sendReceipt(rawJSON(map[string]any{"request_id": "valid", "message": strings.Repeat("x", 65537)})); err == nil {
		t.Fatal("oversized input accepted")
	}
}

func TestHomeSendRejectsOtherSessionRequestAfterSwitchAndReopen(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var calls atomic.Int32
	m, dir := matrixTestManager(t, func(rw http.ResponseWriter, _ *http.Request) {
		n := calls.Add(1)
		fixtureAnswer(rw, fmt.Sprintf("local-%d", n), fmt.Sprintf("answer-%d", n), nil)
	})
	w := modeWorkspace(t, m.config, dir, HostOS)
	original := contextTestAction(t, w, "new", nil)["session_id"]
	send := func(id, text string) (any, error) {
		return w.Call(context.Background(), "workspace.task_send", rawJSON(map[string]any{
			"task_id": w.state.ID, "request_id": id, "message": text,
		}))
	}
	if _, err := send("first", "same text"); err != nil {
		t.Fatal(err)
	}
	if r := waitSplitRecord(t, w); r.State != "completed" {
		t.Fatal(r.State)
	}
	contextTestAction(t, w, "new", nil)
	check := func() {
		t.Helper()
		for _, text := range []string{"same text", "changed"} {
			_, err := send("first", text)
			var rejection *composerSendRejection
			if err == nil || errors.As(err, &rejection) {
				t.Fatal("another conversation's input was accepted or marked editable", err)
			}
			receipt, err := w.sendReceipt(rawJSON(map[string]any{"request_id": "first", "message": text}))
			if err != nil || receipt.(map[string]any)["accepted"] != (text == "same text") {
				t.Fatal("historical receipt no longer distinguishes the original input", err)
			}
		}
		w.mu.Lock()
		defer w.mu.Unlock()
		if len(w.state.Messages) != 0 || w.state.Roles[WorkspaceMatrix] != "" || calls.Load() != 1 {
			t.Fatal("retry imported the previous agent, copied a reply or dispatched work")
		}
	}
	check()
	w.Close()
	w = modeWorkspace(t, m.config, dir, HostOS)
	check()
	if _, err := send("second", "same text"); err != nil {
		t.Fatal(err)
	}
	if r := waitSplitRecord(t, w); r.State != "completed" || calls.Load() != 2 {
		t.Fatal("a new request with the same text must execute once")
	}
	contextTestAction(t, w, "switch", map[string]any{"id": original})
	if got, err := send("first", "same text"); err != nil || got.(map[string]any)["reply"] != "answer-1" || calls.Load() != 2 {
		t.Fatal("retry in the original conversation lost its answer or started work", err)
	}
}

func TestSendReceiptMatchesRetiredContentHashWithoutRevivingWork(t *testing.T) {
	w := &Workspace{retiredMessages: map[string]workspaceRetiredMessage{"retired": {Message: workspaceMessage{ID: "retired", From: "user", To: WorkspaceMatrix}, TextHash: attachmentMessageHash("original", nil)}}}
	for _, test := range []struct {
		id, text string
		accepted bool
	}{{"retired", "original", true}, {"retired", "changed", false}, {"unknown", "original", false}} {
		value, err := w.sendReceipt(rawJSON(map[string]any{"request_id": test.id, "message": test.text}))
		if err != nil || value.(map[string]any)["accepted"] != test.accepted {
			t.Fatal(value, err)
		}
	}
	if len(w.state.Messages) != 0 {
		t.Fatal("query revived a message")
	}
}

func TestCodingContactsRejectNewStandaloneSessionsAndKeepExistingRecords(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("contact operation reached model") })
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	for _, role := range []string{"cota", "vaya"} {
		c, _, err := cm.liveContact(builtinContactID(role))
		if err != nil {
			t.Fatal(err)
		}
		old, err := cm.newBuiltinSession(context.Background(), c, "previous-"+role)
		if err != nil {
			t.Fatal(err)
		}
		payload := rawJSON(map[string]any{"action": "session_create", "contact_id": c.ID, "request_id": "new-" + role})
		fresh, err := h.conversationCall(context.Background(), payload)
		if err != nil {
			t.Fatal(err)
		}
		id := fresh.(map[string]any)["id"].(string)
		record, err := cm.Status(cm.owner, id)
		if err != nil || id == old["id"] || record.Spec.GroupID != "" {
			t.Fatal("new private session must be independent", err)
		}
		repeat, err := h.conversationCall(context.Background(), payload)
		if err != nil || repeat.(map[string]any)["id"] != id {
			t.Fatal("creation receipt changed", err)
		}
		_, err = h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "status", "id": old["id"]}))
		if err != nil {
			t.Fatal("previous record lost", err)
		}
	}
}
