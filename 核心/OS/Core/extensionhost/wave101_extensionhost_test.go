package extensionhost

import (
	"context"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/modules"
)

func TestWave101LegacyIsUNCSourceRejectsDeviceAndControlChars(t *testing.T) {
	for _, bad := range []string{
		`\\evil\share\pkg.aieyra`,
		`//evil/share/pkg.aieyra`,
		`\??\C:\Windows\pkg.aieyra`,
		`/??/C:/Windows/pkg.aieyra`,
		"C:\\safe\\bad\n.aieyra",
		"C:\\safe\\bad\x7f.aieyra",
	} {
		if !isUNCSource(bad) {
			t.Fatalf("isUNCSource failed to reject %q", bad)
		}
		if _, err := loadSource(context.Background(), bad); err == nil {
			t.Fatalf("loadSource accepted invalid source %q", bad)
		}
	}
	if isUNCSource(`C:\Users\demo\pkg.aieyra`) {
		t.Fatal("isUNCSource rejected ordinary local Windows path")
	}
}

func TestWave101ThemePackageRejectsCapabilities(t *testing.T) {
	mgr := New(t.TempDir(), Desktop())
	themeJSON := []byte(`{"schema":"aieyra.theme/1","elements":"1.0.0","tokens":{"--ui-bg":"#ffffff"}}`)
	pkg := &modules.Package{
		Manifest: modules.Manifest{
			Schema:       "aieyra.mod/1",
			ID:           "example.captheme",
			Kind:         "theme",
			Version:      "1.0.0",
			Contracts:    map[string]string{"core": "^1.0.0", "theme": "^1.4.0"},
			Capabilities: []string{"network.https"},
			Entrypoints:  map[string]string{"theme": "theme.json"},
		},
		Files: map[string][]byte{"theme.json": themeJSON},
	}
	if err := mgr.ValidatePackage(pkg); err == nil {
		t.Fatal("ValidatePackage accepted theme package requesting capabilities")
	}
	// Counterexample: theme without permissions or capabilities passes.
	pkg.Manifest.Capabilities = nil
	if err := mgr.ValidatePackage(pkg); err != nil {
		t.Fatalf("ValidatePackage rejected valid theme without capabilities: %v", err)
	}
}
