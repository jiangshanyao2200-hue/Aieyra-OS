package viewimage

import (
	"context"
	"image/color"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/tool/base/official/view_image/contract"
)

func TestWave109PrepareRejectsUNCNTDeviceAndControlPaths(t *testing.T) {
	root := t.TempDir()
	writeImage(t, root, "clean.png", color.NRGBA{R: 20, G: 120, B: 220, A: 255})

	for _, bad := range []string{
		`\\attacker.test\share\pic.png`,
		`//attacker.test/share/pic.png`,
		`\??\C:\Windows\pic.png`,
		`/??/C:/Windows/pic.png`,
		"bad\x1b.png",
		"bad\x7f.png",
		filepath.Join(root, "CON.png"),
		filepath.Join(root, "NUL .png"),
	} {
		r, p := Prepare(context.Background(), root, contract.Request{Path: bad})
		if r.Error == nil || r.Error.Code != "invalid_path" || len(p.Data) > 0 {
			t.Fatalf("Prepare accepted unsafe path %q: result=%+v", bad, r)
		}
	}

	// Counterexample: clean local PNG succeeds
	r, p := Prepare(context.Background(), root, contract.Request{Path: "clean.png"})
	if r.Error != nil || len(p.Data) == 0 {
		t.Fatalf("Prepare rejected valid PNG: %+v", r)
	}
}

func TestWave109OCRExecutableIgnoresUNCSystemRootOnWindows(t *testing.T) {
	if runtime.GOOS != "windows" {
		t.Skip("Windows-only OCR executable check")
	}
	t.Setenv("SystemRoot", `\\attacker.test\share`)
	exe := ocrExecutable()
	if strings.HasPrefix(exe, `\\`) || strings.Contains(strings.ToLower(exe), "attacker.test") {
		t.Fatalf("ocrExecutable trusted UNC SystemRoot: %s", exe)
	}
}
