package CORE

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"github.com/aieyra/aieyra-os/api/adapter"
)

func TestWave91ModelDiagnosticRejectsGoogleMapMergeAndChatDualLimits(t *testing.T) {
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "config.json")
	sel := &adapter.Selection{ID: "acme.adapter", Digest: strings.Repeat("a", 64)}

	// Helper writing a config with a single enabled profile bound to sel.
	writeCfg := func(proto string) Settings {
		s := *Defaults()
		s.path = cfgPath
		s.ModelPoolVersion = 1
		enabled := true
		p := APIProfile{
			ID:             "p1",
			ConnectionID:   "c1",
			Provider:       "custom",
			Model:          "test-model",
			BaseURL:        "https://api.example.invalid/v1",
			Protocol:       proto,
			Adapter:        "openai",
			AdapterPackage: sel,
			Enabled:        &enabled,
			ContextWindow:  128000,
			ToolCalls:      true,
		}
		s.ProviderConnections = []ProviderConnection{{
			ID:       "c1",
			Provider: "custom",
			BaseURL:  "https://api.example.invalid/v1",
			APIKey:   "sk-wave91-test-key",
		}}
		s.APIProfiles = []APIProfile{p}
		s.ActiveProfile = "p1"
		s.applyPoolProfile()
		b, err := json.Marshal(s)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(cfgPath, b, 0o600); err != nil {
			t.Fatal(err)
		}
		loaded, err := Load(cfgPath)
		if err != nil {
			t.Fatal(err)
		}
		loaded.ActiveProfile = "p1"
		loaded.applyPoolProfile()
		return *loaded
	}

	// Google map-merge bypass: top-level maxOutputTokens:64 with empty generationConfig:{} MUST fail!
	sGoogle := writeCfg(ProtocolGoogle)
	reply := modelDiagnostic(context.Background(), modelDiagnosticRequest{
		Config:    cfgPath,
		Profile:   "p1",
		Identity:  sGoogle.ProviderIdentity(),
		Selection: sel,
		TimeoutMS: 5000,
		Body:      json.RawMessage(`{"maxOutputTokens":64,"generationConfig":{},"contents":[]}`),
	})
	if reply.OK || !strings.Contains(reply.Error, "输出上限") {
		t.Fatalf("Google map-merge bypass must be rejected, got %+v", reply)
	}

	// Chat dual-limit bypass: max_completion_tokens:64 + max_tokens:100000 MUST fail!
	sChat := writeCfg(ProtocolChat)
	reply2 := modelDiagnostic(context.Background(), modelDiagnosticRequest{
		Config:    cfgPath,
		Profile:   "p1",
		Identity:  sChat.ProviderIdentity(),
		Selection: sel,
		TimeoutMS: 5000,
		Body:      json.RawMessage(`{"model":"test-model","max_completion_tokens":64,"max_tokens":100000,"messages":[]}`),
	})
	if reply2.OK || !strings.Contains(reply2.Error, "输出上限") {
		t.Fatalf("Chat dual-limit bypass must be rejected, got %+v", reply2)
	}

	// UNC config path rejected upfront
	reply3 := modelDiagnostic(context.Background(), modelDiagnosticRequest{
		Config:    `\\evil.invalid\share\config.json`,
		Profile:   "p1",
		Selection: sel,
		TimeoutMS: 5000,
		Body:      json.RawMessage(`{}`),
	})
	if reply3.OK || reply3.Error == "" {
		t.Fatalf("UNC config path must be rejected, got %+v", reply3)
	}
}

func TestWave91OpsPublishConcurrentAndPersistNoPreCommitMutation(t *testing.T) {
	root := t.TempDir()
	mod := &opsModule{
		Columns: []string{"a"},
		HTML:    "<div>ok</div>",
		Rows:    [][]string{{"1"}},
	}
	targetDir := filepath.Join(root, "mod-same-hash")

	// 4 concurrent publishers of identical content-addressed hash must ALL succeed!
	var wg sync.WaitGroup
	errs := make(chan error, 4)
	for i := 0; i < 4; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			errs <- opsPublishModule(targetDir, mod)
		}()
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		if err != nil {
			t.Fatalf("concurrent opsPublishModule failed: %v", err)
		}
	}

	// Failed check() in opsPersist must NOT mutate caller's in-memory board Ref/Previous!
	boardRoot := t.TempDir()
	b := &opsBoard{
		Version:  1,
		Revision: 1,
		Projects: []opsProject{{
			ID: "proj1",
			Widgets: []opsWidget{{
				ID:       "w1",
				Kind:     "module",
				Ref:      "old-ref",
				Previous: "older-ref",
				Module:   mod,
			}},
		}},
	}
	if err := opsPersist(boardRoot, "", b, func() error { return errors.New("revision_conflict") }); err == nil {
		t.Fatal("expected check() error")
	}
	if b.Projects[0].Widgets[0].Ref != "old-ref" || b.Projects[0].Widgets[0].Previous != "older-ref" {
		t.Fatalf("opsPersist mutated in-memory board despite check() failure: Ref=%q Previous=%q",
			b.Projects[0].Widgets[0].Ref, b.Projects[0].Widgets[0].Previous)
	}
}

func TestWave91WorkspaceProjectMemoryAndGlobChars(t *testing.T) {
	base := t.TempDir()
	// Profile dir containing glob metacharacters [1] must list valid workspaces!
	globDir := filepath.Join(base, "user[1]", "workspaces")
	wsDir := filepath.Join(globDir, "ws-a")
	if err := os.MkdirAll(wsDir, 0o700); err != nil {
		t.Fatal(err)
	}
	stateBytes, _ := json.Marshal(workspaceState{ID: "ws-a", Workdir: base})
	if err := os.WriteFile(filepath.Join(wsDir, "workspace.json"), stateBytes, 0o600); err != nil {
		t.Fatal(err)
	}
	listed, err := listWorkspaceDirectory(globDir)
	if err != nil {
		t.Fatalf("listWorkspaceDirectory failed on [1] glob metachar path: %v", err)
	}
	rows, ok := listed.([]any)
	if !ok || len(rows) != 1 {
		t.Fatalf("expected 1 workspace from globDir, got %+v", listed)
	}

	// project-memory.md oversized (>256 KiB) must be rejected cleanly by memory_read
	w := &Workspace{dir: wsDir}
	if err := os.WriteFile(filepath.Join(wsDir, "project-memory.md"), bytes.Repeat([]byte("a"), 256*1024+64), 0o600); err != nil {
		t.Fatal(err)
	}
	rawArgs, _ := json.Marshal(map[string]any{"action": "memory_read"})
	if _, err := w.project(context.Background(), WorkspaceMatrix, rawArgs); err == nil {
		t.Fatal("oversized project-memory.md must be rejected")
	}
	// Clean small memory_read + memory_write succeeds
	if err := os.WriteFile(filepath.Join(wsDir, "project-memory.md"), []byte("v1"), 0o600); err != nil {
		t.Fatal(err)
	}
	readRes, err := w.project(context.Background(), WorkspaceMatrix, rawArgs)
	if err != nil {
		t.Fatalf("valid memory_read failed: %v", err)
	}
	ver := readRes.(map[string]any)["version"].(string)
	writeArgs, _ := json.Marshal(map[string]any{"action": "memory_write", "expected_version": ver, "text": "v2"})
	if _, err := w.project(context.Background(), WorkspaceMatrix, writeArgs); err != nil {
		t.Fatalf("valid memory_write failed: %v", err)
	}
}

func TestWave91MatrixControlRejectsSameSiteContentEncodingAndRedactsJSONEscapedSecrets(t *testing.T) {
	c := &MatrixControl{
		token:   "secret-token-value",
		address: "http://127.0.0.1:19999",
	}

	// Sec-Fetch-Site: same-site must be rejected with 403
	req1 := httptest.NewRequest(http.MethodPost, "http://127.0.0.1:19999/v1/rpc", strings.NewReader(`{}`))
	req1.Host = "127.0.0.1:19999"
	req1.Header.Set("Authorization", "Bearer "+c.token)
	req1.Header.Set("Content-Type", "application/json")
	req1.Header.Set("Sec-Fetch-Site", "same-site")
	rec1 := httptest.NewRecorder()
	c.serve(rec1, req1)
	if rec1.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for Sec-Fetch-Site: same-site, got %d", rec1.Code)
	}

	// Content-Encoding: gzip must be rejected with 415
	req2 := httptest.NewRequest(http.MethodPost, "http://127.0.0.1:19999/v1/rpc", strings.NewReader(`{}`))
	req2.Host = "127.0.0.1:19999"
	req2.Header.Set("Authorization", "Bearer "+c.token)
	req2.Header.Set("Content-Type", "application/json")
	req2.Header.Set("Content-Encoding", "gzip")
	rec2 := httptest.NewRecorder()
	c.serve(rec2, req2)
	if rec2.Code != http.StatusUnsupportedMediaType {
		t.Fatalf("expected 415 for Content-Encoding: gzip, got %d", rec2.Code)
	}

	// JSON-aware redaction must catch HTML-escaped secrets containing <, >, &
	secret := `sk-<secret&"key">`
	payload, _ := json.Marshal(map[string]any{"ok": true, "data": map[string]any{"note": "leaked " + secret}})
	// Verify json.Marshal actually HTML-escaped < and &
	if !strings.Contains(string(payload), `\u003c`) {
		t.Fatalf("expected HTML-escaped secret in marshaled JSON: %s", string(payload))
	}
	redacted := redactMatrixResponseJSON(payload, func(s string) string {
		return strings.ReplaceAll(s, secret, "[REDACTED]")
	})
	if strings.Contains(string(redacted), "secret") || strings.Contains(string(redacted), `\u003c`) {
		t.Fatalf("HTML-escaped secret survived redaction: %s", string(redacted))
	}
	if !strings.Contains(string(redacted), "[REDACTED]") {
		t.Fatalf("expected [REDACTED] placeholder, got %s", string(redacted))
	}
}

func TestWave91ImageBatchesRejectsUNCAndSymlinkDest(t *testing.T) {
	// UNC config path rejected upfront
	if _, err := runImageGen(context.Background(), `\\evil.invalid\share\config.json`, json.RawMessage(`{"prompt":"test","count":1}`)); err == nil {
		t.Fatal("expected runImageGen to reject UNC profile path")
	}

	// Non-ordinary ImageBatches file (regular file instead of directory) rejected by ordinaryRuntimeDirectory
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "config.json")
	if err := os.WriteFile(cfgPath, []byte(`{}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "ImageBatches"), []byte("not-a-dir"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := runImageGen(context.Background(), cfgPath, json.RawMessage(`{"action":"status","batch_id":"batch-1"}`)); err == nil {
		t.Fatal("expected runImageGen status to reject non-directory ImageBatches")
	}
}
