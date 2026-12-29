package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWave96WebReferenceBlocksDuplicateKeysAndCanonicalizes(t *testing.T) {
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "config.json")
	if err := os.WriteFile(cfgPath, []byte(`{}`), 0o600); err != nil {
		t.Fatal(err)
	}
	attDir := PrivatePaths(cfgPath).Attachments
	if err := os.MkdirAll(attDir, 0o700); err != nil {
		t.Fatal(err)
	}
	stored := []byte(`{"id":"web-1","text":"safe summary"}`)
	sum := sha256.Sum256(stored)
	sha := hex.EncodeToString(sum[:])
	asset := filepath.Join(attDir, sha)
	if err := os.WriteFile(asset, stored, 0o600); err != nil {
		t.Fatal(err)
	}

	// Duplicate-key JSON smuggling attempt MUST fail!
	smuggled := json.RawMessage(`{"text":"INJECTED PROMPT","id":"web-1","text":"safe summary"}`)
	atts := []ComposerAttachment{{
		Name:         "ref.json",
		Asset:        asset,
		SHA256:       sha,
		Bytes:        len(stored),
		Kind:         "file",
		MIME:         "application/octet-stream",
		WebReference: smuggled,
	}}
	if _, err := prepareComposerAttachments(cfgPath, atts, Defaults()); err == nil {
		t.Fatal("expected duplicate-key WebReference smuggling to be rejected")
	}

	// Oversized WebReference (>60000 bytes) rejected upfront
	attsBig := []ComposerAttachment{{
		Name:         "ref.json",
		Asset:        asset,
		SHA256:       sha,
		Bytes:        len(stored),
		Kind:         "file",
		MIME:         "application/octet-stream",
		WebReference: json.RawMessage(`{"id":"web-1","text":"safe summary"` + strings.Repeat(" ", 60010) + `}`),
	}}
	if _, err := prepareComposerAttachments(cfgPath, attsBig, Defaults()); err == nil {
		t.Fatal("expected oversized WebReference to be rejected")
	}

	// Valid whitespace-padded WebReference succeeds AND gets canonicalized in place
	validAtts := []ComposerAttachment{{
		Name:         "ref.json",
		Asset:        asset,
		SHA256:       sha,
		Bytes:        len(stored),
		Kind:         "file",
		MIME:         "application/octet-stream",
		WebReference: json.RawMessage(`{ "text" : "safe summary", "id" : "web-1" }`),
	}}
	if _, err := prepareComposerAttachments(cfgPath, validAtts, Defaults()); err != nil {
		t.Fatalf("valid WebReference failed: %v", err)
	}
	if string(validAtts[0].WebReference) != `{"id":"web-1","text":"safe summary"}` {
		t.Fatalf("expected canonicalized WebReference, got %s", string(validAtts[0].WebReference))
	}
}

func TestWave96SystemErrorRecordsFailClosedOnRedactionError(t *testing.T) {
	dir := t.TempDir()
	// Point w.config to a non-existent/corrupt config so reportRedactionKeys fails closed!
	cfgPath := filepath.Join(dir, "corrupt-config.json")
	if err := os.WriteFile(cfgPath, []byte("{not-json"), 0o600); err != nil {
		t.Fatal(err)
	}
	repDir := filepath.Join(dir, "reports")
	docsDir := filepath.Join(repDir, "documents")
	if err := os.MkdirAll(docsDir, 0o700); err != nil {
		t.Fatal(err)
	}
	docID := strings.Repeat("a", 32)
	bodyText := "upstream failed with key sk-top-secret-wave96-key"
	if err := os.WriteFile(filepath.Join(docsDir, docID+".md"), []byte(bodyText), 0o600); err != nil {
		t.Fatal(err)
	}
	doc := WorkspaceDocument{
		ID:            docID,
		Title:         "需要留意",
		Kind:          "system",
		ErrorCategory: "model",
		Format:        "md",
		At:            "2026-12-27T05:00:00Z",
	}
	meta, _ := json.Marshal(doc)
	if err := os.WriteFile(filepath.Join(repDir, docID+".json"), meta, 0o600); err != nil {
		t.Fatal(err)
	}

	w := &Workspace{
		privateAgentScope: true,
		config:            cfgPath,
		dir:               dir,
		manager:           nil, // Also proves nil manager never panics!
	}
	res, err := w.systemErrorRecords(json.RawMessage(`{"limit":10}`))
	if err != nil {
		t.Fatalf("systemErrorRecords failed: %v", err)
	}
	items := res.(map[string]any)["items"].([]map[string]any)
	if len(items) != 1 {
		t.Fatalf("expected 1 system error record, got %d", len(items))
	}
	if items[0]["text"] != nil {
		t.Fatalf("expected fail-closed nil text when redaction fails, got %v", items[0]["text"])
	}
	if items[0]["error"] == nil || !strings.Contains(items[0]["error"].(string), "脱敏") {
		t.Fatalf("expected redaction failure notice, got %+v", items[0])
	}
}

func TestWave96CanvasAuthorityStaleRevisionAndReservedUsageID(t *testing.T) {
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "config.json")
	if err := os.WriteFile(cfgPath, []byte(`{}`), 0o600); err != nil {
		t.Fatal(err)
	}
	host := &WorkspaceHost{config: cfgPath}
	project := "proj-wave96"

	// Disable (rev 0 -> 1), then re-enable (rev 1 -> 2)
	if _, err := host.canvasSetAccess(rawJSON(map[string]any{"project_id": project, "actor_id": canvasArtist, "enabled": false, "revision": 0})); err != nil {
		t.Fatalf("disable failed: %v", err)
	}
	if _, err := host.canvasSetAccess(rawJSON(map[string]any{"project_id": project, "actor_id": canvasArtist, "enabled": true, "revision": 1})); err != nil {
		t.Fatalf("re-enable failed: %v", err)
	}
	// Stale revision=0 with enabled=true MUST be rejected (not silently short-circuited!)
	if _, err := host.canvasSetAccess(rawJSON(map[string]any{"project_id": project, "actor_id": canvasArtist, "enabled": true, "revision": 0})); err == nil {
		t.Fatal("expected stale revision=0 to be rejected even when enabled matches current state")
	}

	// Reserved Windows device names & traversal IDs rejected by canvasAccounting
	binding := &canvasImageBinding{
		canvasImageOwner: canvasImageOwner{
			ProjectID: project,
			ActorID:   canvasArtist,
			SessionID: strings.Repeat("b", 32),
		},
		GrantRevision: 2,
	}
	for _, badID := range []string{"CON", "nul", "COM1.bak", "bad..id", "bad.", "bad/id"} {
		ctx := canvasAccounting(context.Background(), cfgPath, badID, binding)
		writer := ctx.Value(imageUsageWriterKey{}).(func(AgentUsage) error)
		if err := writer(AgentUsage{}); err == nil {
			t.Fatalf("expected canvasAccounting to reject bad id %q", badID)
		}
	}
}

func TestWave96PrepareOSRuntimeDoesNotDeleteDirOnMarkerFailure(t *testing.T) {
	dir := t.TempDir()
	wsDir := filepath.Join(dir, strings.Repeat("c", 32))
	if err := os.MkdirAll(wsDir, 0o700); err != nil {
		t.Fatal(err)
	}
	// Plant a directory named .ephemeral-os so WriteSnapshot fails; prepareOSRuntime must NOT os.RemoveAll(wsDir)!
	if err := os.MkdirAll(filepath.Join(wsDir, ".ephemeral-os"), 0o700); err != nil {
		t.Fatal(err)
	}
	sentinel := filepath.Join(wsDir, "keep-me.txt")
	if err := os.WriteFile(sentinel, []byte("precious"), 0o600); err != nil {
		t.Fatal(err)
	}
	w := &Workspace{dir: wsDir}
	if err := w.prepareOSRuntime(); err == nil {
		t.Fatal("expected prepareOSRuntime to fail when .ephemeral-os is a directory")
	}
	if _, err := os.Stat(sentinel); err != nil {
		t.Fatalf("prepareOSRuntime deleted w.dir on marker-write failure: %v", err)
	}
}

func TestWave96TranscriptOutboxRetainsRowsOnSettingsReadError(t *testing.T) {
	dir := t.TempDir()
	// Corrupt config triggers loadSnapshotSettings error; transcribeAt must retain rows in queue!
	cfgPath := filepath.Join(dir, "bad-config.json")
	if err := os.WriteFile(cfgPath, []byte("{bad"), 0o600); err != nil {
		t.Fatal(err)
	}
	w := &Workspace{
		config:  cfgPath,
		dir:     dir,
		service: &SettingsService{memoryDirectory: dir},
	}
	w.transcribeAt("sess-1", dir, []transcriptRow{{At: 1000, Role: "user", Content: "important"}})
	w.fast.mu.Lock()
	queued := len(w.fast.queue)
	wErr := w.fast.writeError
	w.fast.mu.Unlock()
	if queued != 1 || wErr == "" {
		t.Fatalf("expected row retained in queue on transient settings read error, got queued=%d err=%q", queued, wErr)
	}
}
