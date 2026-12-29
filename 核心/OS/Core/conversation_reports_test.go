// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestBuiltinCotaReportDefaultAndExplicitRestriction; TestConversationReportsKeepSessionOwnershipAndCloseRevision; TestConversationSnapshotSurvivesCorruptReportMetadata
// Impact: python -B scripts/code-atlas.py show Core/conversation_reports_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bytes"
	"context"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
)

func TestBuiltinCotaReportDefaultAndExplicitRestriction(t *testing.T) {
	m, _ := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model call") })
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	c, _, err := cm.liveContact(builtinContactID("cota"))
	if err != nil {
		t.Fatal(err)
	}
	selected := cm.builtinTools(c)
	if !slices.Contains(selected, "report") {
		t.Fatal("Cota lacks report default", selected)
	}
	defs := conversationToolDefinitions(context.Background(), Defaults(), selected)
	count := 0
	for _, d := range defs {
		if d.Name == "report" {
			count++
		}
	}
	if count != 1 {
		t.Fatal("report schema missing or duplicated", count)
	}
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.ExecutionTools = []string{"terminal"}
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	selected = cm.builtinTools(c)
	if slices.Contains(selected, "report") {
		t.Fatal("explicit tool restriction overwritten", selected)
	}
	if toolAllowed(WithToolPermissions(context.Background(), selected), "report") {
		t.Fatal("restricted report remained callable")
	}
}

func TestConversationReportsKeepSessionOwnershipAndCloseRevision(t *testing.T) {
	h, m := receiptConversationFixture(t)
	a, b := strings.Repeat("a", 32), strings.Repeat("b", 32)
	receiptConversationSession(t, m, a, "first")
	receiptConversationSession(t, m, b, "second")
	w, err := m.conversationReportScope(a)
	if err != nil {
		t.Fatal(err)
	}
	result, err := w.report(rawJSON(map[string]any{"title": "Report", "format": "md", "content": "original content"}))
	if err != nil {
		t.Fatal(err)
	}
	doc := result.(map[string]any)["document"].(WorkspaceDocument)
	call := func(id, action string, revision int) (any, error) {
		return h.conversationCall(context.Background(), rawJSON(map[string]any{"action": action, "id": id, "document_id": doc.ID, "operation": "close", "expected_revision": revision}))
	}
	if _, err = call(b, "document_read", 0); err == nil {
		t.Fatal("foreign document was readable")
	}
	if _, err = call(a, "document_state", 0); err != nil {
		t.Fatal(err)
	}
	if _, err = call(a, "document_state", 0); err == nil {
		t.Fatal("stale close revision was accepted")
	}
	read, err := call(a, "document_read", 0)
	if err != nil || read.(map[string]any)["content"] != "original content" {
		t.Fatal("closing changed original", read, err)
	}
	docs, err := m.conversationReports(a)
	if err != nil || len(docs) != 1 || !docs[0].Dismissed {
		t.Fatal("close state was not durable", docs, err)
	}
}

func TestConversationSnapshotSurvivesCorruptReportMetadata(t *testing.T) {
	var calls atomic.Int32
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		fixtureAnswer(w, "local", "original reply", nil)
	})
	h := NewWorkspaceHost(m.config, "", "")
	defer func() { h.Close() }()
	id := sessionExperienceCall(t, h, map[string]any{
		"action": "contact_create", "request_id": "owner", "name": "Owner", "model_id": "local-model",
	})["id"].(string)
	sessionExperienceCall(t, h, map[string]any{"action": "send", "id": id, "request_id": "first", "message": "input"})
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	if result, err := cm.Wait(context.Background(), cm.owner, id, 5000); err != nil || result.State != "completed" {
		t.Fatal(result.State, err)
	}
	scope, err := cm.conversationReportScope(id)
	if err != nil {
		t.Fatal(err)
	}
	var latest WorkspaceDocument
	for version, content := range []string{"old", "current"} {
		response, err := scope.report(rawJSON(map[string]any{
			"format": "md", "content": content, "delivery_key": "sample", "delivery_version": version + 1,
		}))
		if err != nil {
			t.Fatal(err)
		}
		latest = response.(map[string]any)["document"].(WorkspaceDocument)
	}
	h.Close()
	meta := filepath.Join(scope.reportDirectory(), latest.ID+".json")
	original, err := os.ReadFile(meta)
	if err != nil {
		t.Fatal(err)
	}
	broken := []byte(`{"title":"untrusted fragment"`)
	if err := privatefile.WriteSnapshot(meta, broken); err != nil {
		t.Fatal(err)
	}

	// A current contact can own deliveries saved before the first-ring stage.
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	h = NewWorkspaceHost(m.config, "", "")
	request := map[string]any{"action": "snapshot", "id": id}
	snap := sessionExperienceCall(t, h, request)
	rows := snap["messages"].([]any)
	if len(rows) != 2 || rows[0].(map[string]any)["id"] != "first" || rows[1].(map[string]any)["text"] != "original reply" || snap["error"] != "" {
		t.Fatal("report error changed the original conversation")
	}
	if len(snap["documents"].([]any)) != 0 || snap["documents_error"] != errCorruptReportMetadata.Error() || bytes.Contains(rawJSON(snap), []byte("untrusted fragment")) {
		t.Fatal("incomplete list exposed an old delivery or lost the report warning")
	}
	doc := map[string]any{"action": "document_read", "id": id, "document_id": latest.ID}
	if _, err := h.conversationCall(context.Background(), rawJSON(doc)); err == nil {
		t.Fatal("read a document with damaged metadata")
	}
	if data, err := os.ReadFile(meta); err != nil || !bytes.Equal(data, broken) {
		t.Fatal("snapshot modified the damaged metadata", err)
	}
	if err := privatefile.WriteSnapshot(meta, original); err != nil {
		t.Fatal(err)
	}
	restored := sessionExperienceCall(t, h, request)
	if _, warned := restored["documents_error"]; warned || len(restored["documents"].([]any)) != 2 ||
		sessionExperienceCall(t, h, doc)["content"] != "current" || calls.Load() != 1 {
		t.Fatal("restoring the record did not recover the delivery without resending")
	}

	cm, err = h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	cm.mu.Lock()
	cm.jobs[id].record.DeletionPending = true
	cm.mu.Unlock()
	if _, err := h.conversationCall(context.Background(), rawJSON(request)); err == nil {
		t.Fatal("pending deletion was mistaken for a damaged report")
	}
}
