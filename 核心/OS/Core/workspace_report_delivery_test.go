package CORE

import (
	"context"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWorkspaceReportDeliveryOrderingAndAccess(t *testing.T) {
	t.Run("stale-version-downgrade-rejected", func(t *testing.T) {
		w, _ := testWorkspace(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model call") })

		// Publish v2 directly (or after v1 -> v2)
		v2, err := w.report(rawJSON(map[string]any{
			"title": "巡检报告", "format": "md", "content": "# v2 最新版本",
			"delivery_key": "audit-mono-001", "delivery_version": 2,
		}))
		if err != nil {
			t.Fatal(err)
		}
		docV2 := v2.(map[string]any)["document"].(WorkspaceDocument)

		// Replay identical v2 -> idempotent replayed:true
		v2Replay, err := w.report(rawJSON(map[string]any{
			"title": "巡检报告", "format": "md", "content": "# v2 最新版本",
			"delivery_key": "audit-mono-001", "delivery_version": 2,
		}))
		if err != nil || v2Replay.(map[string]any)["replayed"] != true {
			t.Fatalf("identical latest replay failed: %#v err=%v", v2Replay, err)
		}

		// Stale downgrade v1 after v2 -> MUST BE REJECTED (prevents stale v1 from superseding v2 by newer At timestamp)
		if _, err := w.report(rawJSON(map[string]any{
			"title": "巡检报告", "format": "md", "content": "# v1 旧版本",
			"delivery_key": "audit-mono-001", "delivery_version": 1,
		})); err == nil {
			t.Fatal("COUNTEREXAMPLE: stale delivery_version=1 accepted after delivery_version=2")
		}

		// Omitted delivery_version (defaults to 1) after v2 -> MUST ALSO BE REJECTED
		if _, err := w.report(rawJSON(map[string]any{
			"title": "巡检报告", "format": "md", "content": "# 默认v1旧版本",
			"delivery_key": "audit-mono-001",
		})); err == nil {
			t.Fatal("COUNTEREXAMPLE: omitted delivery_version (default 1) accepted after delivery_version=2")
		}

		listing, err := w.documentState(rawJSON(map[string]any{"action": "reports"}))
		if err != nil {
			t.Fatal(err)
		}
		docs := listing.(map[string]any)["documents"].([]WorkspaceDocument)
		if len(docs) != 1 || docs[0].ID != docV2.ID {
			t.Fatalf("stale writes polluted document list: %+v", docs)
		}
	})

	t.Run("unavailable-redaction-context", func(t *testing.T) {
		dir := t.TempDir()
		w := &Workspace{
			privateAgentScope: true,
			dir:               dir,
			state:             workspaceState{ID: strings.Repeat("c", 32)},
		}
		_, err := w.report(rawJSON(map[string]any{"title": "核对", "format": "md", "content": "test-only", "delivery_key": "unavailable", "delivery_version": 1}))
		if err == nil {
			t.Fatal("report published without a redaction context")
		}
		if entries, _ := os.ReadDir(filepath.Join(w.reportDirectory(), "documents")); len(entries) > 0 {
			t.Fatal("report body written before checking redaction context")
		}
	})

	t.Run("workspace-report-honors-viewer-check-and-schema", func(t *testing.T) {
		var wsSchema map[string]any
		for _, def := range WorkspaceToolDefinitions() {
			if def.Name == "workspace" {
				wsSchema, _ = def.Parameters.(map[string]any)
			}
		}
		props, _ := wsSchema["properties"].(map[string]any)
		if props["delivery_key"] == nil || props["delivery_version"] == nil {
			t.Fatalf("workspace tool schema missing delivery_key/delivery_version: %v", props)
		}
		w := baseReportWorkspace(t, HostCLI, false)
		unrestricted := context.WithValue(context.Background(), workspaceContextKey{}, workspaceContext{workspace: w, role: WorkspaceMatrix})
		got := baseReportCall(unrestricted, "workspace", map[string]any{"action": "report", "title": "x", "format": "md", "content": "x"})
		if !strings.Contains(got, "OS desktop viewer") {
			t.Fatalf("workspace(action=report) bypassed reportViewerAvailable(): %s", got)
		}
	})

	t.Run("conversation-document-rejects-unknown-action", func(t *testing.T) {
		_, m := receiptConversationFixture(t)
		a := strings.Repeat("d", 32)
		receiptConversationSession(t, m, a, "conv-a")
		w, err := m.conversationReportScope(a)
		if err != nil {
			t.Fatal(err)
		}
		res, err := w.report(rawJSON(map[string]any{"title": "会话报告", "format": "md", "content": "内容"}))
		if err != nil {
			t.Fatal(err)
		}
		doc := res.(map[string]any)["document"].(WorkspaceDocument)
		if _, err := m.conversationDocument(a, rawJSON(map[string]any{
			"action": "unexpected_action", "document_id": doc.ID, "operation": "close", "expected_revision": 0,
		})); err == nil {
			t.Fatal("conversationDocument accepted unknown action and mutated state")
		}
	})
}

func TestConversationReportDeliverySurvivesReadAndReopen(t *testing.T) {
	_, m := receiptConversationFixture(t)
	id := strings.Repeat("b", 32)
	receiptConversationSession(t, m, id, "sample")
	scope := func() *Workspace {
		t.Helper()
		w, err := m.conversationReportScope(id)
		if err != nil {
			t.Fatal(err)
		}
		return w
	}
	payload := func(v int) []byte {
		return rawJSON(map[string]any{"delivery_key": "daily-sample", "delivery_version": v, "format": "md", "content": "一份合成报告", "title": "合成样例"})
	}
	r, err := scope().report(payload(2))
	if err != nil {
		t.Fatal(err)
	}
	doc := r.(map[string]any)["document"].(WorkspaceDocument)
	if doc.DeliveryKey != "daily-sample" || doc.DeliveryVersion != 2 {
		t.Fatal("receipt omitted delivery metadata", doc)
	}
	if _, err := m.conversationDocument(id, rawJSON(map[string]any{"action": "document_state", "operation": "read", "document_id": doc.ID, "expected_revision": doc.Revision})); err != nil {
		t.Fatal(err)
	}
	if _, err := scope().report(payload(1)); err == nil {
		t.Fatal("older revision accepted after reopening")
	}
	repeat, err := scope().report(payload(2))
	if err != nil || repeat.(map[string]any)["replayed"] != true {
		t.Fatal("idempotent reload", err)
	}
	list, err := m.conversationReports(id)
	if err != nil || len(list) != 1 || !list[0].Read || list[0].DeliveryKey != doc.DeliveryKey || list[0].DeliveryVersion != 2 || list[0].Revision <= doc.Revision {
		t.Fatal("reader state and delivery revision did not persist independently", list, err)
	}
}

func TestConversationReportResumesInterruptedDelivery(t *testing.T) {
	_, m := receiptConversationFixture(t)
	owner := strings.Repeat("a", 32)
	receiptConversationSession(t, m, owner, "sample")
	scope := func() *Workspace {
		t.Helper()
		w, err := m.conversationReportScope(owner)
		if err != nil {
			t.Fatal(err)
		}
		return w
	}
	const key, body = "handoff", "# Original\n"
	id := deliveryDigest(owner + "/" + key + "/v1")
	dir := scope().reportDirectory()
	file := filepath.Join(dir, "documents", id+".md")
	// The body was installed, but the writer exited before committing the
	// document record. No file should become visible just by listing it.
	if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
	before, err := os.Stat(file)
	if err != nil {
		t.Fatal(err)
	}
	publish := func(format, text string) (any, error) {
		return scope().report(rawJSON(map[string]any{"title": "Result", "format": format, "content": text, "delivery_key": key}))
	}
	if _, err = publish("md", "# Modified\n"); err == nil {
		t.Fatal("different bytes of the same size claimed an interrupted delivery")
	}
	if _, err = publish("html", body); err == nil {
		t.Fatal("format change created a second body for one delivery")
	}
	if _, err = os.Stat(filepath.Join(dir, "documents", id+".html")); !os.IsNotExist(err) {
		t.Fatal("conflicting format was written")
	}
	unlock, err := lockSession(filepath.Join(dir, id+".lock"))
	if err != nil {
		t.Fatal(err)
	}
	_, err = publish("md", body)
	unlock()
	if err == nil {
		t.Fatal("resumed during a competing document update")
	}
	if docs, err := m.conversationReports(owner); err != nil || len(docs) != 0 {
		t.Fatal("failed retry exposed an unfinished delivery", err)
	}
	for _, replay := range []bool{false, true} {
		got, err := publish("md", body)
		if err != nil {
			t.Fatal(err)
		}
		result := got.(map[string]any)
		doc := result["document"].(WorkspaceDocument)
		if doc.ID != id || doc.DeliveryVersion != 1 || doc.DeliveryKey != key || result["verified_readback"] != true || result["replayed"] != replay {
			t.Fatal("unexpected delivery receipt", result)
		}
	}
	docs, err := m.conversationReports(owner)
	if err != nil || len(docs) != 1 || docs[0].ID != id {
		t.Fatal("reopened session did not retain exactly one document", err)
	}
	read, err := m.conversationDocument(owner, rawJSON(map[string]any{"action": "document_read", "document_id": id}))
	if err != nil || read.(map[string]any)["content"] != body {
		t.Fatal("original body unavailable", err)
	}
	if after, err := os.Stat(file); err != nil || !os.SameFile(before, after) || !before.ModTime().Equal(after.ModTime()) {
		t.Fatal("recovery replaced or rewrote the original file", err)
	}
}

func TestInterruptedReportRespectsNewerDeliveryInSharedStore(t *testing.T) {
	w := baseReportWorkspace(t, HostOS, false)
	const key, body = "sample", "<p>original</p>"
	id := deliveryDigest(w.state.ID + "/" + key + "/v1")
	file := filepath.Join(w.reportDirectory(), "documents", id+".html")
	if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
	publish := func(owner string, version int) (WorkspaceDocument, error) {
		other := &Workspace{host: w.host, manager: w.manager, config: w.config, dir: w.dir, state: workspaceState{ID: owner}}
		value, err := other.report(rawJSON(map[string]any{"delivery_key": key, "delivery_version": version, "format": "html", "content": body}))
		if err != nil {
			return WorkspaceDocument{}, err
		}
		return value.(map[string]any)["document"].(WorkspaceDocument), nil
	}
	foreign, err := publish(workspaceID(), 1)
	if err != nil || foreign.ID == id {
		t.Fatal("another publisher adopted the unfinished report", err)
	}
	newer, err := publish(w.state.ID, 2)
	if err != nil || newer.ID == id {
		t.Fatal("independent revision could not publish", err)
	}
	if _, err := publish(w.state.ID, 1); err == nil {
		t.Fatal("late retry promoted a superseded body")
	}
	if _, err := w.readDocument(id); err == nil {
		t.Fatal("unfinished version became readable")
	}
	if data, err := os.ReadFile(file); err != nil || string(data) != body {
		t.Fatal("old body altered by another publication", err)
	}
}

// The main window and split tasks share a report directory. Their delivery
// keys are local to each publisher, even if two agents choose the same name.
func TestReportDeliveryKeysAreScopedInSharedOSStore(t *testing.T) {
	base := baseReportWorkspace(t, HostOS, false)
	publish := func(owner string, v int) WorkspaceDocument {
		t.Helper()
		w := &Workspace{host: base.host, manager: base.manager, config: base.config, dir: base.dir, state: workspaceState{ID: owner}}
		value, err := w.report(rawJSON(map[string]any{"title": "巡检记录", "format": "md", "content": "合成内容", "delivery_key": "daily", "delivery_version": v}))
		if err != nil {
			t.Fatalf("independent task cannot publish: %v", err)
		}
		return value.(map[string]any)["document"].(WorkspaceDocument)
	}
	first := publish(strings.Repeat("a", 32), 2)
	second := publish(strings.Repeat("b", 32), 1)
	if first.DeliveryScope == "" || second.DeliveryScope == "" || first.DeliveryScope == second.DeliveryScope {
		t.Fatal("missing or shared delivery scope")
	}
	if first.ID == second.ID {
		t.Fatal("two independent publishers share an ID")
	}
}

func TestWorkspaceReportRejectsUnreadableRedactionConfiguration(t *testing.T) {
	dir := t.TempDir()
	bad := filepath.Join(dir, "bad.json")
	if err := os.WriteFile(bad, []byte("{invalid"), 0600); err != nil {
		t.Fatal(err)
	}
	w := &Workspace{privateAgentScope: true, dir: dir, manager: &AgentManager{config: bad}}
	if _, err := w.report(rawJSON(map[string]any{"format": "md", "content": "synthetic"})); err == nil {
		t.Fatal("wrote an unredacted report")
	}
	if _, err := os.Stat(w.reportDirectory()); !os.IsNotExist(err) {
		t.Fatal("report directory created without validation")
	}
}
