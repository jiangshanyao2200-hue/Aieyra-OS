// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestWorkspaceReportReadPinRecallPreservesOriginal; TestWorkspaceReportIdempotentDeliveryAndConflict
// Impact: python -B scripts/code-atlas.py show Core/workspace_reports_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
)

func TestWorkspaceReportReadPinRecallPreservesOriginal(t *testing.T) {
	w, _ := testWorkspace(t, func(http.ResponseWriter, *http.Request) { t.Error("metadata made model request") })
	result, err := w.report(rawJSON(map[string]any{"title": "完整报告", "format": "md", "content": "# 报告\n\n原始内容不会重新生成。"}))
	if err != nil {
		t.Fatal(err)
	}
	doc := result.(map[string]any)["document"].(WorkspaceDocument)
	file := filepath.Join(w.dir, "documents", doc.ID+".md")
	before, _ := os.ReadFile(file)
	call := func(action string, pinned bool, revision uint64) WorkspaceDocument {
		t.Helper()
		r, e := w.documentState(rawJSON(map[string]any{"action": action, "id": doc.ID, "pinned": pinned, "expected_revision": revision}))
		if e != nil {
			t.Fatal(e)
		}
		return r.(map[string]any)["document"].(WorkspaceDocument)
	}
	doc = call("dismiss", false, 0)
	if !doc.Dismissed {
		t.Fatal("report stayed visible")
	}
	doc = call("recall_report", false, doc.Revision)
	if doc.Dismissed {
		t.Fatal("recall hidden")
	}
	doc = call("pin", true, doc.Revision)
	doc = call("dismiss", false, doc.Revision)
	if !doc.Pinned || doc.Dismissed {
		t.Fatal("pinned report dismissed")
	}
	doc = call("close", false, doc.Revision)
	if doc.Pinned || !doc.Dismissed {
		t.Fatal("explicit close did not unpin and dismiss")
	}
	if _, e := w.documentState(rawJSON(map[string]any{"action": "pin", "id": doc.ID, "pinned": false, "expected_revision": 0})); e == nil {
		t.Fatal("stale metadata write accepted")
	}
	if _, e := w.documentState(rawJSON(map[string]any{"action": "recall_report", "id": "../../config"})); e == nil {
		t.Fatal("foreign path accepted")
	}
	listing, e := w.documentState(rawJSON(map[string]any{"action": "reports"}))
	if e != nil || len(listing.(map[string]any)["documents"].([]WorkspaceDocument)) != 1 {
		t.Fatal("listing lost original")
	}
	after, _ := os.ReadFile(file)
	if string(after) != string(before) {
		t.Fatal("original report rewritten")
	}
	saved, _ := os.ReadFile(filepath.Join(w.dir, "workspace.json"))
	if len(saved) == 0 {
		t.Fatal("state not persisted")
	}
}

func TestWorkspaceReportIdempotentDeliveryAndConflict(t *testing.T) {
	w, _ := testWorkspace(t, func(http.ResponseWriter, *http.Request) { t.Error("report made unexpected model request") })

	// 1. Initial keyed delivery writes once and passes read-back verification.
	first, err := w.report(rawJSON(map[string]any{
		"title": "运营核对报告", "format": "md", "content": "# 核对结果\n\n北店与南店账目一致。",
		"delivery_key": "ops-reconcile-001", "delivery_version": 1,
	}))
	if err != nil {
		t.Fatal(err)
	}
	r1 := first.(map[string]any)
	doc1 := r1["document"].(WorkspaceDocument)
	if r1["replayed"] != false || r1["verified_readback"] != true {
		t.Fatalf("unexpected initial delivery flags: %#v", r1)
	}

	// 2. Identical retry returns the exact same document without duplicating files.
	retry, err := w.report(rawJSON(map[string]any{
		"title": "运营核对报告", "format": "md", "content": "# 核对结果\n\n北店与南店账目一致。",
		"delivery_key": "ops-reconcile-001", "delivery_version": 1,
	}))
	if err != nil {
		t.Fatal(err)
	}
	r2 := retry.(map[string]any)
	doc2 := r2["document"].(WorkspaceDocument)
	if r2["replayed"] != true || doc2.ID != doc1.ID {
		t.Fatalf("idempotent retry failed: doc1=%s doc2=%s replayed=%v", doc1.ID, doc2.ID, r2["replayed"])
	}
	listing, _ := w.documentState(rawJSON(map[string]any{"action": "reports"}))
	if got := len(listing.(map[string]any)["documents"].([]WorkspaceDocument)); got != 1 {
		t.Fatalf("expected 1 document after retry, got %d", got)
	}

	// 3. Same delivery_key + same delivery_version with different content must return conflict.
	if _, err := w.report(rawJSON(map[string]any{
		"title": "运营核对报告", "format": "md", "content": "# 核对结果\n\n发现一笔跨天退款差额。",
		"delivery_key": "ops-reconcile-001", "delivery_version": 1,
	})); err == nil {
		t.Fatal("same version different content should fail with conflict")
	}

	// 4. Genuine revision with incremented delivery_version succeeds while preserving v1 original.
	rev2, err := w.report(rawJSON(map[string]any{
		"title": "运营核对报告", "format": "md", "content": "# 核对结果\n\n发现一笔跨天退款差额。",
		"delivery_key": "ops-reconcile-001", "delivery_version": 2,
	}))
	if err != nil {
		t.Fatal(err)
	}
	docRev2 := rev2.(map[string]any)["document"].(WorkspaceDocument)
	if docRev2.ID == doc1.ID {
		t.Fatal("revision v2 must have distinct document ID from v1")
	}
	v1Bytes, err := os.ReadFile(filepath.Join(w.dir, "documents", doc1.ID+".md"))
	if err != nil || string(v1Bytes) != "# 核对结果\n\n北店与南店账目一致。" {
		t.Fatalf("v1 content was altered: %q err=%v", string(v1Bytes), err)
	}

	// 5. Path traversal delivery_key is rejected.
	if _, err := w.report(rawJSON(map[string]any{
		"title": "非法", "format": "md", "content": "x", "delivery_key": "../escape", "delivery_version": 1,
	})); err == nil {
		t.Fatal("invalid delivery_key accepted")
	}
}

func TestOSReportsSnapshotConcurrentWriteAndVanishedEntry(t *testing.T) {
	w, _ := testWorkspace(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model call") })
	w.privateAgentScope = true
	doc := WorkspaceDocument{ID: workspaceID(), Title: "V1", Format: "md", At: "2026-12-26T00:00:00Z", Revision: 1}
	if err := w.saveReportLocked(doc); err != nil {
		t.Fatalf("initial saveReportLocked failed: %v", err)
	}
	reportPath := filepath.Join(w.reportDirectory(), doc.ID+".json")
	reader, err := privatefile.OpenSnapshot(reportPath)
	if err != nil {
		t.Fatalf("OpenSnapshot failed: %v", err)
	}
	defer reader.Close()

	// Concurrent snapshot write while reader holds handle open must succeed (Windows FILE_SHARE_DELETE).
	doc.Title = "V2"
	doc.Revision = 2
	if err := w.saveReportLocked(doc); err != nil {
		t.Fatalf("saveReportLocked failed while OpenSnapshot reader held handle: %v", err)
	}
	if err := w.refreshReportsLocked(); err != nil {
		t.Fatalf("refreshReportsLocked failed: %v", err)
	}
	if len(w.state.Documents) != 1 || w.state.Documents[0].Title != "V2" {
		t.Fatalf("expected refreshed V2 document, got %+v", w.state.Documents)
	}
	if _, ok := w.reportFileCache[doc.ID]; !ok {
		t.Fatal("expected reportFileCache stamp from handle Stat")
	}
}

func TestPublishRedactedSystemEvictionRespectsLockAndPinnedDiskState(t *testing.T) {
	w, _ := testWorkspace(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected model call") })
	w.privateAgentScope = true
	w.mu.Lock()
	defer w.mu.Unlock()

	docs := make([]WorkspaceDocument, 0, 60)
	for i := 0; i < 60; i++ {
		d, err := w.publishRedactedLocked(workspaceID(), "system", fmt.Sprintf("notice-%d", i), "md", fmt.Sprintf("body-%d", i), "", 0)
		if err != nil {
			t.Fatalf("publish %d failed: %v", i, err)
		}
		docs = append(docs, d)
	}
	// Hold lock on docs[0] (simulating concurrent window edit) and mark docs[1] Pinned on disk.
	reportDir := w.reportDirectory()
	unlock0, err := lockSession(filepath.Join(reportDir, docs[0].ID+".lock"))
	if err != nil {
		t.Fatalf("lock docs[0]: %v", err)
	}
	defer unlock0()

	pinned1 := docs[1]
	pinned1.Pinned = true
	pinned1.Revision++
	raw1, _ := json.Marshal(pinned1)
	if err := os.WriteFile(filepath.Join(reportDir, docs[1].ID+".json"), raw1, 0600); err != nil {
		t.Fatal(err)
	}

	// Publish notice #61 — must skip locked docs[0] and disk-pinned docs[1], evicting docs[2] instead.
	if _, err := w.publishRedactedLocked(workspaceID(), "system", "notice-60", "md", "body-60", "", 0); err != nil {
		t.Fatalf("publish 60 failed: %v", err)
	}
	if _, err := os.Stat(filepath.Join(reportDir, docs[0].ID+".json")); err != nil {
		t.Fatalf("locked notice docs[0] was evicted: %v", err)
	}
	if _, err := os.Stat(filepath.Join(reportDir, docs[1].ID+".json")); err != nil {
		t.Fatalf("disk-pinned notice docs[1] was evicted: %v", err)
	}
	if _, err := os.Stat(filepath.Join(reportDir, docs[2].ID+".json")); !os.IsNotExist(err) {
		t.Fatalf("eligible unpinned notice docs[2] should have been evicted, err=%v", err)
	}
}
