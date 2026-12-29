package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/assembly/editions"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

func writeHomeFixture(t *testing.T, file string, data []byte) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, data, 0600); err != nil {
		t.Fatal(err)
	}
}

func homeFixture(t *testing.T) (string, string, editions.ProfileLayout) {
	t.Helper()
	resolved, err := editions.Resolve("research")
	if err != nil {
		t.Fatal(err)
	}
	layout := resolved.Recipe.Profile
	install, local := t.TempDir(), t.TempDir()
	locator, err := json.Marshal(map[string]any{"schema": 1, "installation": layout.Installation, "profile": layout.CoreData})
	if err != nil {
		t.Fatal(err)
	}
	writeHomeFixture(t, filepath.Join(install, "中枢", "Core", layout.Locator), locator)
	writeHomeFixture(t, filepath.Join(install, "核心", "OS", "Client", "Desktop", "host", "main.cjs"), []byte("// fixture"))
	return install, local, layout
}

func TestHomeInstallationOrigins(t *testing.T) {
	install, local, layout := homeFixture(t)
	module := filepath.Join(install, "中枢", "Core")
	for _, cwd := range []string{install, module, filepath.Join(module, "cmd", "aidebug-home")} {
		root, profile, err := locateHome(layout, cwd, local)
		if err != nil || root != filepath.Join(install, "核心", "OS") || profile != filepath.Join(local, layout.Installation, layout.CoreData) {
			t.Fatalf("valid launch directory %q: %q %q %v", cwd, root, profile, err)
		}
		if _, err := os.Lstat(profile); !os.IsNotExist(err) {
			t.Fatalf("inspection initialized a profile: %v", err)
		}
	}
}

func TestHomeInstallationRequiresMatchingProduct(t *testing.T) {
	install, local, layout := homeFixture(t)
	module := filepath.Join(install, "中枢", "Core")
	t.Setenv("AIEYRA_ROOT", filepath.Join(install, "核心", "OS"))
	reject := func(cwd string) {
		t.Helper()
		root, profile, err := locateHome(layout, cwd, local)
		if err == nil || root != "" || profile != "" {
			t.Fatalf("admitted an unconfirmed installation: %q %q", root, profile)
		}
	}
	reject(t.TempDir())
	reject(filepath.Join(module, "cmd", "unrelated"))
	reject(filepath.Join(install, "other-project"))
	file := filepath.Join(module, layout.Locator)
	writeHomeFixture(t, file, []byte(`{"schema":1,"installation":"OtherProduct","profile":"CoreData"}`))
	reject(module)
	install, local, layout = homeFixture(t)
	entry := filepath.Join(install, "核心", "OS", "Client", "Desktop", "host", "main.cjs")
	if err := os.Remove(entry); err != nil {
		t.Fatal(err)
	}
	reject(install)
	if err := os.Mkdir(entry, 0700); err != nil {
		t.Fatal(err)
	}
	reject(install)
}

// Give the two roots different message counts so a successful inspection of
// the wrong archive cannot pass. Never point this test at an installed profile.
func TestHomeInspectIgnoresInheritedWorkspace(t *testing.T) {
	install, local, layout := homeFixture(t)
	dir := filepath.Join(local, layout.Installation, layout.CoreData)
	const identity = "0123456789abcdef0123456789abcdef"
	marker := storage.Marker{Schema: storage.ProfileSchema, ID: identity, State: "ready", Config: "Config/config.json"}
	raw, err := json.Marshal(marker)
	if err != nil {
		t.Fatal(err)
	}
	writeHomeFixture(t, filepath.Join(dir, storage.ProfileMarker), raw)
	writeHomeFixture(t, filepath.Join(dir, marker.Config), []byte("{}"))
	original := map[string][]byte{}
	seed := func(work string, count int) {
		t.Helper()
		if runtime.GOOS == "windows" {
			work = strings.ToLower(work)
		}
		sum := sha256.Sum256([]byte(work))
		base := filepath.Join(dir, "Sessions", "context", "eyra", fmt.Sprintf("%x", sum[:12]))
		id, archive := strings.Repeat("a", 32), strings.Repeat("b", 32)
		book := fmt.Sprintf(`{"version":1,"revision":1,"active":%q,"sessions":[{"id":%q,"archive":%q}]}`, id, id, archive)
		original[filepath.Join(base, "sessions.json")] = []byte(book)
		original[filepath.Join(base, archive+".jsonl")] = []byte(strings.Repeat(`{"kind":"message","value":{"role":"user","content":"fixture"}}`+"\n", count))
	}
	seed(filepath.Join(install, "数据", identity, "工作区"), 2)
	seed(filepath.Join(dir, "数据", "工作区"), 4)
	for file, data := range original {
		writeHomeFixture(t, file, data)
	}
	t.Setenv("LOCALAPPDATA", local)
	t.Setenv("AIEYRA_ROOT", filepath.Join(t.TempDir(), "核心", "OS"))
	t.Setenv("AIEYRA_FOREGROUND_DEMO", "1")
	t.Setenv("AIEYRA_WORKDIR", t.TempDir())
	t.Chdir(t.TempDir())
	for _, apply := range []bool{false, true} {
		if _, err := inspect("research", apply, ""); err == nil {
			t.Fatalf("unknown installation admitted, apply=%t", apply)
		}
	}
	t.Chdir(filepath.Join(install, "中枢", "Core"))
	status, err := inspect("research", false, "")
	if err != nil || status.Messages != 2 {
		t.Fatalf("expected installed workspace with 2 messages, got %+v, %v", status, err)
	}
	for file, data := range original {
		if got, err := os.ReadFile(file); err != nil || !bytes.Equal(got, data) {
			t.Fatalf("input changed at %s (%v)", file, err)
		}
	}
}
