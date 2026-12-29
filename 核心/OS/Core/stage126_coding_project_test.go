package CORE

import (
	"encoding/json"
	"fmt"
	"path/filepath"
	"strings"
	"testing"
)

func TestStage126ValidContactWorkdirRejectsUnsafeAndRelativePaths(t *testing.T) {
	for _, bad := range []string{
		`\\127.0.0.1\c$`,
		`//127.0.0.1/c$`,
		`\/127.0.0.1\c$`,
		`/\127.0.0.1\c$`,
		`\??\UNC\127.0.0.1\c$`,
		`/??/C:/Windows`,
		"relative/path",
		t.TempDir() + "\x00",
	} {
		if err := validContactWorkdir(bad); err == nil {
			t.Fatalf("expected validContactWorkdir(%q) to fail", bad)
		}
	}
	if err := validContactWorkdir(t.TempDir()); err != nil {
		t.Fatalf("expected validContactWorkdir(tempDir) to pass, got %v", err)
	}
}

func TestStage126CodingProjectBoundsPathLengthAndDraftsMap(t *testing.T) {
	cfgDir := t.TempDir()
	projectDir := t.TempDir()
	mgr := &AgentManager{
		config: filepath.Join(cfgDir, "config.json"),
		dir:    filepath.Join(cfgDir, "agents"),
		jobs:   map[string]*agentJob{},
	}

	openPayload, _ := json.Marshal(map[string]any{
		"operation":         "open",
		"root":              projectDir,
		"expected_revision": 0,
	})
	if _, err := mgr.codingProjectCall(openPayload); err != nil {
		t.Fatalf("open coding project failed: %v", err)
	}

	// Reject overlong path (> 512 bytes).
	longPath := strings.Repeat("a", 520) + ".go"
	badDraft, _ := json.Marshal(map[string]any{
		"operation": "draft",
		"root":      projectDir,
		"path":      longPath,
		"unsaved":   true,
	})
	if _, err := mgr.codingProjectCall(badDraft); err == nil {
		t.Fatalf("expected overlong draft path to be rejected")
	}

	// Cap Drafts map at 256 entries.
	for i := 0; i < 270; i++ {
		req, _ := json.Marshal(map[string]any{
			"operation": "draft",
			"root":      projectDir,
			"path":      fmt.Sprintf("dir/file_%04d.go", i),
			"unsaved":   true,
		})
		if _, err := mgr.codingProjectCall(req); err != nil {
			t.Fatalf("draft %d failed: %v", i, err)
		}
	}
	st, err := mgr.readCodingProject()
	if err != nil {
		t.Fatalf("readCodingProject: %v", err)
	}
	if len(st.Drafts) > 256 {
		t.Fatalf("expected state.Drafts capped at <= 256, got %d", len(st.Drafts))
	}
}
