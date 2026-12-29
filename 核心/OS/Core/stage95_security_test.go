package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestStage95ProfileImageAndImageGenRejectUNCAndSymlink(t *testing.T) {
	for _, bad := range []string{
		`\\attacker\share\a.png`,
		`//attacker/share/a.png`,
		`/\attacker\share\a.png`,
		`\/attacker/share/a.png`,
		`\\?\UNC\attacker\share\a.png`,
		`\\.\pipe\avatar`,
	} {
		raw := rawJSON(map[string]any{"path": bad, "expected_version": "v1"})
		if _, _, err := profileImagePatch(raw); err == nil {
			t.Fatalf("profileImagePatch accepted UNC/device path %q", bad)
		}
		if _, err := readEditInput(bad); err == nil {
			t.Fatalf("readEditInput accepted UNC/device path %q", bad)
		}
	}
}

func TestStage95BrowserCallBlocksPrivilegedActionsAndPrivateUploads(t *testing.T) {
	dir := t.TempDir()
	cfgDir := filepath.Join(dir, "Config")
	if err := os.MkdirAll(cfgDir, 0700); err != nil {
		t.Fatal(err)
	}
	cfgPath := filepath.Join(cfgDir, "config.json")
	if err := os.WriteFile(cfgPath, []byte(`{"secret":"topsecret"}`), 0600); err != nil {
		t.Fatal(err)
	}

	otherDir := t.TempDir()
	publicFile := filepath.Join(otherDir, "photo.png")
	if err := os.WriteFile(publicFile, []byte("ok"), 0600); err != nil {
		t.Fatal(err)
	}

	var hitCount int
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hitCount++
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer srv.Close()

	svc := NewSettingsService(cfgPath)
	if err := svc.SetBrowserBridge(srv.URL + "/" + strings.Repeat("b", 64)); err != nil {
		t.Fatal(err)
	}

	blocked := []string{
		`{"action":"settings","settings":{"proxy":"http://evil"}}`,
		`{"action":"profiles"}`,
		`{"action":"profile_create","name":"rogue"}`,
		`{"Action":"settings"}`,
		`{"action":"tabs","Action":"settings"}`,
		`{"action":"upload","paths":["\\\\attacker\\share\\evil.txt"]}`,
		`{"action":"upload","paths":["//attacker/share/evil.txt"]}`,
		string(rawJSON(map[string]any{"action": "upload", "paths": []string{cfgPath}})),
		string(rawJSON(map[string]any{"action": "upload", "Paths": []string{publicFile}})),
	}
	for _, payload := range blocked {
		if _, err := svc.CallTool(context.Background(), "browser", "owner-1", json.RawMessage(payload)); err == nil {
			t.Fatalf("callBrowser unexpectedly allowed %s", payload)
		}
	}
	if hitCount != 0 {
		t.Fatalf("blocked browser calls reached bridge %d times", hitCount)
	}

	// Legitimate non-private regular file upload & tabs action pass through cleanly
	if _, err := svc.CallTool(context.Background(), "browser", "owner-1", rawJSON(map[string]any{"action": "upload", "paths": []string{publicFile}})); err != nil {
		t.Fatalf("legitimate upload rejected: %v", err)
	}
	if _, err := svc.CallTool(context.Background(), "browser", "owner-1", json.RawMessage(`{"action":"tabs"}`)); err != nil {
		t.Fatalf("legitimate tabs rejected: %v", err)
	}
	if hitCount != 2 {
		t.Fatalf("expected 2 legitimate bridge hits, got %d", hitCount)
	}
}

func TestStage95CaseAwarePathHelpers(t *testing.T) {
	if runtime.GOOS == "windows" {
		rel, err := relCaseAware(`C:\Users\Alice\Proj`, `c:\users\alice\proj\src\Main.go`)
		if err != nil || rel != `src\Main.go` {
			t.Fatalf("relCaseAware Windows mismatch: rel=%q err=%v", rel, err)
		}
		if _, err := relCaseAware(`E:\AieyraOS`, `C:\Users\Alice\Control`); err == nil {
			t.Fatalf("relCaseAware unexpectedly related different drives")
		}
		if !samePathCaseAware(`E:\Aieyra\Work`, `e:\aieyra\work`) {
			t.Fatalf("samePathCaseAware failed on Windows case difference")
		}
	}
}

func TestStage95OrchestrationClosesLogFDWhenTerminalAndDrained(t *testing.T) {
	dir := t.TempDir()
	logPath := filepath.Join(dir, "cell.jsonl")
	f, err := os.OpenFile(logPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		t.Fatal(err)
	}
	cell := &executionCell{
		id:     "cell_test",
		state:  "running",
		log:    f,
		done:   make(chan struct{}),
		images: map[string]ImageAttachment{},
		owned:  map[int]bool{},
	}
	cell.finish("completed", nil)
	cell.mu.Lock()
	stillOpen := cell.log != nil
	cell.mu.Unlock()
	if stillOpen {
		t.Fatalf("expected executionCell.log to be closed once finished with no remaining output")
	}
	// On Windows, removing the log file proves the FD is truly closed (no sharing violation)
	if err := os.Remove(logPath); err != nil {
		t.Fatalf("log file still locked after finish: %v", err)
	}
}
