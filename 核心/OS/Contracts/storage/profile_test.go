// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/storage/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: profileFixture; TestProfileBindingAndScopeStayIsolated; TestProfileDamageCannotFallBackToLegacy
// Impact: python -B scripts/code-atlas.py show Contracts/storage/profile_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package storage

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"testing"
)

func profileFixture(t *testing.T) string {
	t.Helper()
	root := t.TempDir()
	config := filepath.Join(root, "Config", "config.json")
	if err := os.MkdirAll(filepath.Dir(config), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(config, []byte("{}"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, ProfileMarker), []byte(`{"schema":"aieyra.user-data/1","id":"0123456789abcdef0123456789abcdef","state":"ready","config":"Config/config.json"}`), 0600); err != nil {
		t.Fatal(err)
	}
	return config
}

func TestProfileBindingAndScopeStayIsolated(t *testing.T) {
	a, b := profileFixture(t), profileFixture(t)
	p, err := Bind(a)
	if err != nil {
		t.Fatal(err)
	}
	if !p.Unified || Bound(a) != p {
		t.Fatal(p)
	}
	if _, err = Bind(filepath.Join(p.Root, "Config", "wrong.json")); err == nil {
		t.Fatal("accepted different configuration")
	}
	release, err := Use(a)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = Use(b); err == nil {
		t.Fatal("concurrent prompt scope switched profiles")
	}
	if err = os.WriteFile(filepath.Join(p.Root, ProfileMarker), []byte("damaged after admission"), 0600); err != nil {
		t.Fatal(err)
	}
	if again, err := Bind(a); err != nil || again != p {
		t.Fatal("active binding moved", again, err)
	}
	release()
	release()
	if _, ok := Active(); ok {
		t.Fatal("scope leaked")
	}
	release, err = Use(b)
	if err != nil {
		t.Fatal(err)
	}
	release()
}

func TestProfileDamageCannotFallBackToLegacy(t *testing.T) {
	for _, raw := range []string{`{}`, `{"schema":"aieyra.user-data/1","id":"0123456789abcdef0123456789abcdef","state":"initializing","config":"Config/config.json"}`, string([]byte{255}), `{"schema":"future"}`} {
		root := t.TempDir()
		if err := os.WriteFile(filepath.Join(root, ProfileMarker), []byte(raw), 0600); err != nil {
			t.Fatal(err)
		}
		if _, err := Bind(filepath.Join(root, "Config", "config.json")); err == nil {
			t.Fatal("invalid declaration admitted")
		}
		if entries, _ := os.ReadDir(root); len(entries) != 1 {
			t.Fatal("failure wrote files", entries)
		}
	}
}

func makeRedirectedDir(t *testing.T, link, target string) {
	t.Helper()
	if runtime.GOOS == "windows" {
		out, err := exec.Command("cmd", "/c", "mklink", "/J", link, target).CombinedOutput()
		if err != nil {
			t.Fatalf("mklink /J failed: %v (%s)", err, string(out))
		}
		return
	}
	if err := os.Symlink(target, link); err != nil {
		t.Fatalf("symlink failed: %v", err)
	}
}

func TestRedirectedRootRejectedEvenWhenMetadataAbsent(t *testing.T) {
	base := t.TempDir()
	target := filepath.Join(base, "real-empty")
	if err := os.MkdirAll(target, 0700); err != nil {
		t.Fatal(err)
	}
	link := filepath.Join(base, "redirected-root")
	makeRedirectedDir(t, link, target)

	// Counterexample: a normal non-existent fresh root and normal empty dir still return (nil, nil) / nil.
	freshMissing := filepath.Join(base, "fresh-not-yet-created")
	if m, err := ReadMarker(freshMissing); err != nil || m != nil {
		t.Fatalf("fresh missing root ReadMarker = (%v, %v), want (nil, nil)", m, err)
	}
	if m, err := ReadMigration(freshMissing, MigrationBarrier); err != nil || m != nil {
		t.Fatalf("fresh missing root ReadMigration = (%v, %v), want (nil, nil)", m, err)
	}
	if err := CheckAvailable(freshMissing); err != nil {
		t.Fatalf("fresh missing root CheckAvailable = %v, want nil", err)
	}
	if m, err := ReadMarker(target); err != nil || m != nil {
		t.Fatalf("normal empty dir ReadMarker = (%v, %v), want (nil, nil)", m, err)
	}
	if err := CheckAvailable(target); err != nil {
		t.Fatalf("normal empty dir CheckAvailable = %v, want nil", err)
	}

	// Redirected root pointing to an empty directory MUST be rejected before Lstat can return ENOENT.
	if m, err := ReadMarker(link); err == nil {
		t.Fatalf("ReadMarker accepted redirected empty root: marker=%v", m)
	}
	if m, err := ReadMigration(link, MigrationBarrier); err == nil {
		t.Fatalf("ReadMigration(barrier) accepted redirected empty root: migration=%v", m)
	}
	if m, err := ReadMigration(link, MigrationReceiptFile); err == nil {
		t.Fatalf("ReadMigration(receipt) accepted redirected empty root: migration=%v", m)
	}
	if err := CheckAvailable(link); err == nil {
		t.Fatalf("CheckAvailable accepted redirected empty root")
	}
	if o, err := readOrigins(link, "0123456789abcdef0123456789abcdef"); err == nil {
		t.Fatalf("readOrigins accepted redirected empty root: origins=%v", o)
	}

	// Nested path under a redirected ancestor must also be rejected even when nonexistent.
	nested := filepath.Join(link, "nested-child")
	if _, err := ReadMarker(nested); err == nil {
		t.Fatalf("ReadMarker accepted nested path under redirected ancestor")
	}
	if _, err := ReadMigration(nested, MigrationBarrier); err == nil {
		t.Fatalf("ReadMigration accepted nested path under redirected ancestor")
	}
	if err := CheckAvailable(nested); err == nil {
		t.Fatalf("CheckAvailable accepted nested path under redirected ancestor")
	}
}

func TestResolveConfigRejectsEmptyAndReadMigrationValidatesHexSHA(t *testing.T) {
	for _, blank := range []string{"", "   ", "\t\n"} {
		if got, err := ResolveConfig(blank); err == nil {
			t.Fatalf("ResolveConfig(%q) succeeded with %q, want error", blank, got)
		}
	}
	root := t.TempDir()
	dest := t.TempDir()
	bad := `{"schema":1,"id":"0123456789abcdef0123456789abcdef","state":"complete","source_config":"` +
		filepath.ToSlash(filepath.Join(root, "Config", "config.json")) + `","source_root":"` +
		filepath.ToSlash(root) + `","destination":"` + filepath.ToSlash(dest) +
		`","profile_id":"0123456789abcdef0123456789abcdef","inventory_sha":"` +
		"ZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ" + `"}`
	if err := os.WriteFile(filepath.Join(root, MigrationBarrier), []byte(bad), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := ReadMigration(root, MigrationBarrier); err == nil {
		t.Fatal("ReadMigration accepted non-hex inventory_sha")
	}
}
