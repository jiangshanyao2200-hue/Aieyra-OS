//go:build windows

package viewimage

import (
	"strings"
	"testing"
)

func TestWave112OCRCommandEnvStripsSecretsAndPSModulePath(t *testing.T) {
	t.Setenv("OPENAI_API_KEY", "sk-secret-must-not-leak")
	t.Setenv("AIEYRA_SECRET_TOKEN", "top-secret-token")
	t.Setenv("PSModulePath", `C:\evil\modules`)
	t.Setenv("HTTPS_PROXY", "http://user:pass@evil.proxy:8080")

	env := ocrCommandEnv(`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`)
	hasSystemRoot := false
	for _, entry := range env {
		key, _, _ := strings.Cut(entry, "=")
		upper := strings.ToUpper(key)
		switch upper {
		case "OPENAI_API_KEY", "AIEYRA_SECRET_TOKEN", "PSMODULEPATH", "HTTPS_PROXY":
			t.Fatalf("ocrCommandEnv leaked forbidden env var: %q", entry)
		case "SYSTEMROOT":
			hasSystemRoot = true
		}
	}
	if !hasSystemRoot {
		t.Fatal("ocrCommandEnv must preserve or derive SystemRoot")
	}
}
