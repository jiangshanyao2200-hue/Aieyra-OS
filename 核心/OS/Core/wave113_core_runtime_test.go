package CORE

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWave113ControlRegistrationRejectsUNCNTAndOversizedLocator(t *testing.T) {
	root := t.TempDir()
	appMain := filepath.Join(root, "Control", "app", "service", "main.py")
	if err := os.MkdirAll(filepath.Dir(appMain), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(appMain, []byte("# ok\n"), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("AIEYRA_ROOT", root)
	exe := filepath.Join(root, "aieyra.exe")

	for _, bad := range []string{
		`\\evil.invalid\share\ctrl`,
		`\??\C:\Windows\Temp\ctrl`,
		filepath.Join(root, "sub") + string(filepath.Separator) + ".." + string(filepath.Separator) + "ctrl",
		filepath.Join(root, "bad\x1bdir"),
	} {
		t.Setenv("AIEYRA_CONTROL_DATA_DIR", bad)
		t.Setenv("AIEYRA_CONTROL_DATA", "")
		t.Setenv("AIEYRA_CONTROL_STORAGE", "")
		if _, err := controlRegistrationDirectory(exe); err == nil {
			t.Fatalf("controlRegistrationDirectory must reject AIEYRA_CONTROL_DATA_DIR=%q", bad)
		}
	}

	// Poisoned storage.json containing UNC data_root must be rejected
	t.Setenv("AIEYRA_CONTROL_DATA_DIR", "")
	t.Setenv("AIEYRA_CONTROL_DATA", "")
	locDir := t.TempDir()
	locFile := filepath.Join(locDir, "storage.json")
	if err := os.WriteFile(locFile, []byte(`{"schema_version":1,"data_root":"\\\\evil.invalid\\share"}`), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("AIEYRA_CONTROL_STORAGE", locFile)
	if _, err := controlRegistrationDirectory(exe); err == nil {
		t.Fatal("controlRegistrationDirectory must reject UNC data_root in storage.json")
	}

	// Oversized storage.json (>64 KiB) must be rejected
	if err := os.WriteFile(locFile, []byte(`{"schema_version":1,"data_root":"`+strings.Repeat("a", 70000)+`"}`), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := controlRegistrationDirectory(exe); err == nil {
		t.Fatal("controlRegistrationDirectory must reject oversized storage.json")
	}

	// Positive counterexample: clean external data directory succeeds
	extRoot := t.TempDir()
	sharedDir := filepath.Join(extRoot, "shared")
	if err := os.MkdirAll(sharedDir, 0700); err != nil {
		t.Fatal(err)
	}
	rawLoc, _ := json.Marshal(map[string]any{"schema_version": 1, "data_root": extRoot})
	if err := os.WriteFile(locFile, rawLoc, 0600); err != nil {
		t.Fatal(err)
	}
	got, err := controlRegistrationDirectory(exe)
	if err != nil || got != sharedDir {
		t.Fatalf("expected clean controlRegistrationDirectory=%q, got %q err=%v", sharedDir, got, err)
	}
}

func TestWave113BuiltinProfileIgnoresNonRegularAndLoadsCleanSnapshot(t *testing.T) {
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "config.json")
	m := &AgentManager{config: cfgPath}
	c := conversationContact{Builtin: "eyra"}

	// Directory named companion-profile.json must be ignored cleanly without error
	compPath := filepath.Join(dir, "companion-profile.json")
	if err := os.MkdirAll(compPath, 0700); err != nil {
		t.Fatal(err)
	}
	p := m.builtinProfile(c)
	if p.Avatar != "" {
		t.Fatalf("expected default profile when companion-profile.json is a dir, got %+v", p)
	}
	_ = os.RemoveAll(compPath)

	// Valid regular companion-profile.json loads cleanly via OpenSnapshot
	if err := os.WriteFile(compPath, []byte(`{"eyraName":"EyraCustom","eyraAvatar":"avatar-1"}`), 0600); err != nil {
		t.Fatal(err)
	}
	p2 := m.builtinProfile(c)
	if p2.Name != "EyraCustom" || p2.Avatar != "avatar-1" {
		t.Fatalf("expected custom builtinProfile, got %+v", p2)
	}
}

func TestWave113LoadConversationPromptRejectsNonRegularAndPersistsCleanly(t *testing.T) {
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "config.json")
	if err := os.WriteFile(cfgPath, []byte(`{}`), 0600); err != nil {
		t.Fatal(err)
	}
	id := strings.Repeat("a", 32)
	file, err := childPromptFile(cfgPath, id)
	if err != nil {
		t.Fatal(err)
	}
	// Directory at prompt path must fail closed instead of proceeding
	if err := os.MkdirAll(file, 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := loadConversationPrompt(cfgPath, id, "hello prompt"); err == nil {
		t.Fatal("loadConversationPrompt must reject directory at prompt file path")
	}
	_ = os.RemoveAll(file)

	// Clean prompt creation & read succeeds
	got, err := loadConversationPrompt(cfgPath, id, "wave 113 clean prompt")
	if err != nil || !strings.Contains(got, "wave 113 clean prompt") {
		t.Fatalf("loadConversationPrompt clean path failed: err=%v got=%q", err, got)
	}
}

func TestWave113CanvasClipboardRejectsUnsafePathBeforeOS(t *testing.T) {
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "config.json")
	h := &WorkspaceHost{mode: HostOS, config: cfgPath}
	payload, _ := json.Marshal(canvasClipboardRequest{
		Action:    "copy",
		ProjectID: "proj-123456",
		Paths:     []string{`\\evil.invalid\share\clip\img.png`},
	})
	if _, err := h.canvasClipboard(payload); err == nil {
		t.Fatal("canvasClipboard must reject UNC path")
	}
}
