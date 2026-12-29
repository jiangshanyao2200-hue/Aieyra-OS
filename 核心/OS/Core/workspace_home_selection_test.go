package CORE

import (
	"bytes"
	"context"
	"crypto/sha256"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/userdata"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

// Use a real bound test profile, never the installed desktop or its worktree.
func homeSelectionFixture(t *testing.T) (string, string) {
	t.Helper()
	m, _ := matrixTestManager(t, func(rw http.ResponseWriter, _ *http.Request) {
		fixtureAnswer(rw, "home-selection", "local fixture answer", nil)
	})
	m.Close()
	profile, err := userdata.Migrate(context.Background(), m.config, filepath.Join(t.TempDir(), "TestProfile"))
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("AIEYRA_ROOT", filepath.Join(t.TempDir(), "TestInstall", "核心", "OS"))
	t.Setenv("AIEYRA_FOREGROUND_DEMO", "")
	t.Setenv("AIEYRA_WORKDIR", "")
	work := filepath.Join(filepath.Dir(filepath.Dir(os.Getenv("AIEYRA_ROOT"))), "数据", profile.ID, "工作区")
	if err := os.MkdirAll(work, 0700); err != nil {
		t.Fatal(err)
	}
	return profile.Config, work
}

func seedHomeSelection(t *testing.T, config, work string) (string, string) {
	t.Helper()
	w := modeWorkspace(t, config, work, HostOS)
	defer w.host.Close()
	defer w.Close()
	contextTestAction(t, w, "new", nil)
	contextTestTurn(t, w, "only this fixture "+filepath.Base(work))
	return filepath.Join(w.contextDirectory(), "sessions.json"), w.contextArchivePath(w.contextSessionLocked().Archive)
}

func unchangedHomeFiles(t *testing.T, files ...string) func() {
	t.Helper()
	saved := map[string][]byte{}
	for _, file := range files {
		data, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		saved[file] = data
	}
	return func() {
		t.Helper()
		for file, data := range saved {
			if got, err := os.ReadFile(file); err != nil || !bytes.Equal(got, data) {
				t.Fatalf("unexpected change to %s (%v)", file, err)
			}
		}
	}
}

func TestHomeResetChoosesOnlyInstalledWorkdir(t *testing.T) {
	config, work := homeSelectionFixture(t)
	other, otherArchive := seedHomeSelection(t, config, t.TempDir())
	checkOther := unchangedHomeFiles(t, other, otherArchive)
	defer checkOther()
	catalog, archive := seedHomeSelection(t, config, work)
	checkInitial := unchangedHomeFiles(t, catalog, archive)
	keepHistory := unchangedHomeFiles(t, archive)
	before, err := PrepareHomeTest(config, false, nil)
	if err != nil || before.Messages == 0 {
		t.Fatalf("current workdir inspection: %+v %v", before, err)
	}
	checkInitial()
	after, err := PrepareHomeTest(config, true, nil)
	if err != nil || after.Messages != 0 || after.HasUsage || after.Archives != before.Archives+1 {
		t.Fatalf("only current workdir should be reset: %+v %v", after, err)
	}
	keepHistory()
	reopened := modeWorkspace(t, config, work, HostOS)
	defer reopened.host.Close()
	defer reopened.Close()
	if contextTestView(t, reopened)["message_count"] != 0 {
		t.Fatal("desktop and offline operation selected different archives")
	}
	if _, err := PrepareHomeTest(config, true, nil); err == nil || !strings.Contains(err.Error(), "会话锁") {
		t.Fatalf("active desktop should retain ownership: %v", err)
	}
}

func TestHomeResetNeverBorrowsOnlyUnrelatedCatalog(t *testing.T) {
	config, work := homeSelectionFixture(t)
	other, archive := seedHomeSelection(t, config, t.TempDir())
	check := unchangedHomeFiles(t, other, archive)
	target := (&Workspace{config: config, state: workspaceState{Workdir: work}}).contextDirectory()
	for _, apply := range []bool{false, true} {
		if _, err := PrepareHomeTest(config, apply, nil); err == nil {
			t.Errorf("unrelated catalog selected, apply=%v", apply)
		}
		check()
		if _, err := os.Lstat(target); !os.IsNotExist(err) {
			t.Fatalf("missing target created: %v", err)
		}
	}
}

func TestHomeResetRespectsMigrationAndRefusesAmbiguity(t *testing.T) {
	config, _ := homeSelectionFixture(t)
	// A unified profile with a portable worktree records the former root on move.
	t.Setenv("AIEYRA_ROOT", "")
	work := filepath.Join(storage.Bound(config).Root, "数据", "工作区")
	if err := os.MkdirAll(work, 0700); err != nil {
		t.Fatal(err)
	}
	catalog, archive := seedHomeSelection(t, config, work)
	p, err := userdata.Migrate(context.Background(), config, filepath.Join(t.TempDir(), "MovedProfile"))
	if err != nil {
		t.Fatal(err)
	}
	current := filepath.Join(p.Root, "数据", "工作区")
	if !sameContextWorkdir(p.Relocate(work), current) {
		t.Fatalf("fixture workdir did not move to expected location: %s", p.Relocate(work))
	}
	catalog, archive = p.Relocate(catalog), p.Relocate(archive)
	other, otherArchive := seedHomeSelection(t, p.Config, t.TempDir())
	check := unchangedHomeFiles(t, catalog, archive, other, otherArchive)
	defer check()
	if before, err := PrepareHomeTest(p.Config, false, nil); err != nil || before.Messages == 0 {
		t.Fatalf("old identity in current profile lost: %+v %v", before, err)
	}
	conflict := (&Workspace{config: p.Config, state: workspaceState{Workdir: current}}).contextDirectory()
	addHomeConflict(t, p.Config, catalog, conflict)
}

func addHomeConflict(t *testing.T, config, original, dir string) {
	t.Helper()
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(original)
	if err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(dir, "sessions.json")
	if err := os.WriteFile(file, data, 0600); err != nil {
		t.Fatal(err)
	}
	check := unchangedHomeFiles(t, original, file)
	for _, apply := range []bool{false, true} {
		if _, err := PrepareHomeTest(config, apply, nil); err == nil || !strings.Contains(err.Error(), "多个会话目录") {
			t.Fatalf("ambiguous ownership, apply=%v: %v", apply, err)
		}
		check()
	}
}

func TestHomeResetRejectsConflictingWindowsCaseCatalogs(t *testing.T) {
	if runtime.GOOS != "windows" {
		t.Skip("legacy case-specific directory hashes are Windows-only")
	}
	config, work := homeSelectionFixture(t)
	catalog, archive := seedHomeSelection(t, config, work)
	check := unchangedHomeFiles(t, catalog, archive)
	defer check()
	sum := sha256.Sum256([]byte(filepath.Clean(work)))
	legacy := filepath.Join(PrivatePaths(config).Context, "eyra", fmt.Sprintf("%x", sum[:12]))
	addHomeConflict(t, config, catalog, legacy)
}
