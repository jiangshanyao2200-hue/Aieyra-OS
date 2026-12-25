package storage

import (
	"path/filepath"
	"testing"
)

func TestGeneratedRootIsolatesProfilesAndInstallations(t *testing.T) {
	cfg := profileFixture(t)
	p, e := Bind(cfg)
	if e != nil {
		t.Fatal(e)
	}
	install := t.TempDir()
	check := func(want string) {
		t.Helper()
		actual, e := GeneratedRoot(cfg)
		if e != nil || actual != want {
			t.Fatalf("want %q, got %q %v", want, actual, e)
		}
	}
	t.Setenv("AIEYRA_FOREGROUND_DEMO", "")
	t.Setenv("AIEYRA_ROOT", filepath.Join(install, "核心", "OS"))
	check(filepath.Join(install, "数据", p.ID))
	t.Setenv("AIEYRA_FOREGROUND_DEMO", "1")
	check(filepath.Join(p.Root, "数据"))
	t.Setenv("AIEYRA_FOREGROUND_DEMO", "")
	t.Setenv("AIEYRA_ROOT", install)
	if _, e := GeneratedRoot(cfg); e == nil {
		t.Fatal("unrecognized layout accepted")
	}
	t.Setenv("AIEYRA_ROOT", "")
	check(filepath.Join(p.Root, "数据"))
}
