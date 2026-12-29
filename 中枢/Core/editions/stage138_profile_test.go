package editions

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"testing"
)

func TestStage138ProfileLayoutRejectsMixedUNCDeviceRelativeAndRedirectedLocal(t *testing.T) {
	installDir := t.TempDir()
	localDir := t.TempDir()
	coreDir := filepath.Join(installDir, "中枢", "Core")
	if err := os.MkdirAll(coreDir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(coreDir, "profile-layout.json"), []byte(`{"schema":1,"installation":"AieyraOS-PublicSource","profile":"CoreData"}`), 0600); err != nil {
		t.Fatal(err)
	}
	layout := ProfileLayout{Installation: "AieyraOS-PublicSource", CoreData: "CoreData", Locator: "profile-layout.json"}

	for _, bad := range []string{
		`\/server\share\dir`,
		`/\server\share\dir`,
		`\??\C:\temp`,
		`/??/C:/temp`,
		"relative/path",
		filepath.Join(localDir, "bad\tdir"),
	} {
		if _, err := layout.Locate(bad, localDir); err == nil {
			t.Fatalf("Locate accepted unsafe installDir %q", bad)
		}
		if _, err := layout.Locate(installDir, bad); err == nil {
			t.Fatalf("Locate accepted unsafe local %q", bad)
		}
	}

	// Symlink / junction in local dir must be rejected by storage.CheckProfilePath(out).
	realTarget := filepath.Join(localDir, "real-target")
	if err := os.MkdirAll(realTarget, 0700); err != nil {
		t.Fatal(err)
	}
	linkLocal := filepath.Join(localDir, "AieyraOS-PublicSource")
	if runtime.GOOS == "windows" {
		if out, err := exec.Command("cmd.exe", "/C", "mklink", "/J", linkLocal, realTarget).CombinedOutput(); err != nil {
			t.Fatalf("mklink /J failed: %v (%s)", err, out)
		}
	} else if err := os.Symlink(realTarget, linkLocal); err != nil {
		t.Skipf("symlink unavailable: %v", err)
	}
	if _, err := layout.Locate(installDir, localDir); err == nil {
		t.Fatal("Locate accepted redirected local installation directory")
	}
}
