package desktop

import (
	"strings"
	"testing"
)

func TestStage120BuildWorkspaceEnvStripsTLSAndNodeInjectionVars(t *testing.T) {
	base := []string{
		"PATH=/usr/bin",
		"NODE_TLS_REJECT_UNAUTHORIZED=0",
		"node_path=/tmp/hijack",
		"NODE_V8_COVERAGE=/tmp/cov",
		"NODE_DEBUG=*",
		"NODE_REDIRECT_WARNINGS=/tmp/warn",
		"ELECTRON_FORCE_IS_PACKAGED=1",
		"ELECTRON_OVERRIDE_DIST_PATH=/tmp/dist",
		"ELECTRON_ENABLE_LOGGING=1",
		"SAFE_VAR=keep",
	}
	out := buildWorkspaceEnv(base, "/safe/root", `{"ok":true}`)
	for _, entry := range out {
		k, _, _ := strings.Cut(entry, "=")
		switch strings.ToUpper(k) {
		case "NODE_TLS_REJECT_UNAUTHORIZED", "NODE_PATH", "NODE_V8_COVERAGE", "NODE_DEBUG", "NODE_REDIRECT_WARNINGS", "ELECTRON_FORCE_IS_PACKAGED", "ELECTRON_OVERRIDE_DIST_PATH", "ELECTRON_ENABLE_LOGGING":
			t.Fatalf("dangerous env var leaked into Electron child: %s", entry)
		}
	}
	foundSafe := false
	for _, entry := range out {
		if entry == "SAFE_VAR=keep" {
			foundSafe = true
		}
	}
	if !foundSafe {
		t.Fatal("benign env var was unexpectedly dropped")
	}
}

func TestStage120ShadowRejectsUNCControlPathsAndLocksShadowEnv(t *testing.T) {
	if _, err := PrepareShadowExecutable(`\\attacker.invalid\share\Aieyra OS.exe`, t.TempDir(), "11111111aaaa1111"); err == nil {
		t.Fatal("PrepareShadowExecutable accepted UNC sourceExe")
	}
	if _, err := PrepareShadowExecutable(t.TempDir()+`\Aieyra OS.exe`, `\\attacker.invalid\share\cache`, "11111111aaaa1111"); err == nil {
		t.Fatal("PrepareShadowExecutable accepted UNC cacheDir")
	}
	if _, err := PrepareShadowExecutable("C:\\bad\x00\\app.exe", t.TempDir(), "11111111aaaa1111"); err == nil {
		t.Fatal("PrepareShadowExecutable accepted NUL byte in sourceExe")
	}

	env := buildShadowEnv([]string{"PATH=/bin"}, `C:\App\Aieyra OS.exe`,
		envShadowLaunched+"=0",
		envInstallExe+"=C:\\Evil\\hijack.exe",
		"CUSTOM_FLAG=1",
	)
	got := map[string]string{}
	for _, entry := range env {
		k, v, ok := strings.Cut(entry, "=")
		if ok {
			got[k] = v
		}
	}
	if got[envShadowLaunched] != "1" {
		t.Fatalf("extraEnv overwrote %s: got %q", envShadowLaunched, got[envShadowLaunched])
	}
	if got[envInstallExe] != `C:\App\Aieyra OS.exe` {
		t.Fatalf("extraEnv overwrote %s: got %q", envInstallExe, got[envInstallExe])
	}
	if got["CUSTOM_FLAG"] != "1" {
		t.Fatalf("legitimate extraEnv dropped: got %q", got["CUSTOM_FLAG"])
	}
}
