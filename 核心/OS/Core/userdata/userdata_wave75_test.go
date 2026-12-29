package userdata

import (
	"os"
	"path/filepath"
	"testing"
)

func TestWave75ValidateConfigRejectsInvalidUTF8AndRedirect(t *testing.T) {
	dir := t.TempDir()
	cfg := filepath.Join(dir, "config.json")
	if err := os.WriteFile(cfg, []byte("{\"a\":\"\xff\"}\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := validateConfig(cfg); err == nil {
		t.Fatal("accepted invalid UTF-8 config")
	}
	if err := os.WriteFile(cfg, []byte("{\"language\":\"zh-CN\"}\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := validateConfig(cfg); err != nil {
		t.Fatalf("rejected valid config: %v", err)
	}
	link := filepath.Join(dir, "link-config.json")
	if err := os.Symlink(cfg, link); err == nil {
		if err := validateConfig(link); err == nil {
			t.Fatal("accepted symlinked config")
		}
	}
}

func TestWave75InstalledProfileRejectsUnknownFieldsTrailingAndControlChars(t *testing.T) {
	base := t.TempDir()
	dataRoot := filepath.Join(base, "data")
	prof, err := Init(dataRoot)
	if err != nil {
		t.Fatal(err)
	}
	cases := []struct {
		name string
		raw  string
	}{
		{"unknown-field", `{"schema":1,"dataRoot":"` + filepath.ToSlash(dataRoot) + `","profileId":"` + prof.ID + `","extra":true}`},
		{"trailing-token", `{"schema":1,"dataRoot":"` + filepath.ToSlash(dataRoot) + `","profileId":"` + prof.ID + `"} {}`},
		{"control-id", `{"schema":1,"dataRoot":"` + filepath.ToSlash(dataRoot) + `","profileId":"abc\u0007def"}`},
		{"unc-root", `{"schema":1,"dataRoot":"\\\\server\\share\\data","profileId":"` + prof.ID + `"}`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			stage := t.TempDir()
			if err := os.WriteFile(filepath.Join(stage, installedProfileFile), []byte(tc.raw), 0600); err != nil {
				t.Fatal(err)
			}
			_, found, err := installedProfile(stage)
			if !found || err == nil {
				t.Fatalf("expected error for %s, got found=%v err=%v", tc.name, found, err)
			}
		})
	}
}

func TestWave75PrepareInstalledProfileRejectsBlankStageAndUnsafePaths(t *testing.T) {
	base := t.TempDir()
	wd := t.TempDir()
	origWD, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(wd); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(origWD) })

	finalRoot := filepath.Join(base, "final")
	dataRoot := filepath.Join(finalRoot, "Data")
	if err := PrepareInstalledProfile("   ", finalRoot, dataRoot); err == nil {
		t.Fatal("accepted blank stage")
	}
	if _, err := os.Stat(filepath.Join(wd, "Data")); !os.IsNotExist(err) {
		t.Fatal("blank stage created ./Data in cwd")
	}
	if err := PrepareInstalledProfile(filepath.Join(base, "stage\x07"), finalRoot, dataRoot); err == nil {
		t.Fatal("accepted control-char stage")
	}
	if err := PrepareInstalledProfile(filepath.Join(base, "stage"), finalRoot, `\\server\share\Data`); err == nil {
		t.Fatal("accepted UNC dataRoot")
	}
}

func TestWave75CancelMigrationRejectsBlankDestination(t *testing.T) {
	dir := t.TempDir()
	prof, err := Init(filepath.Join(dir, "src"))
	if err != nil {
		t.Fatal(err)
	}
	if err := CancelMigration(prof.Config, ""); err == nil {
		t.Fatal("CancelMigration accepted empty destination")
	}
	if err := CancelMigration(prof.Config, "   "); err == nil {
		t.Fatal("CancelMigration accepted whitespace destination")
	}
	if err := CancelMigration(prof.Config, `\\server\share\dest`); err == nil {
		t.Fatal("CancelMigration accepted UNC destination")
	}
}

func TestWave75PortableRejectsRelativeOrBlankUserDirAndControlInstall(t *testing.T) {
	base := t.TempDir()
	wd := t.TempDir()
	origWD, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Chdir(wd); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chdir(origWD) })

	denied := func(string) error { return os.ErrPermission }
	for _, badUserDir := range []string{"", "   ", "relative/config"} {
		if _, err := preparePortable(filepath.Join(base, "app"), func() (string, error) { return badUserDir, nil }, denied); err == nil {
			t.Fatalf("accepted bad userDir %q", badUserDir)
		}
	}
	if _, err := os.Stat(filepath.Join(wd, "AieyraOS")); !os.IsNotExist(err) {
		t.Fatal("invalid userDir created fallback inside cwd")
	}
	if _, err := preparePortable(filepath.Join(base, "app\x00bad"), func() (string, error) { return base, nil }, writablePortable); err == nil {
		t.Fatal("accepted control-char installation path")
	}
	if _, err := preparePortable(`\\server\share\app`, func() (string, error) { return base, nil }, writablePortable); err == nil {
		t.Fatal("accepted UNC installation path")
	}
}

func TestWave75VerifyDestinationRejectsSymlinkedDirectory(t *testing.T) {
	dest := t.TempDir()
	outside := t.TempDir()
	if err := os.Symlink(outside, filepath.Join(dest, "Config")); err != nil {
		t.Skip(err)
	}
	inv := inventory{
		Files: []transferFile{{Target: "Config", Directory: true}},
	}
	if err := verifyDestination(dest, inv); err == nil {
		t.Fatal("verifyDestination accepted symlinked directory")
	}
}
