package CORE

import (
	"bytes"
	"encoding/json"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func makeTestPNG(t *testing.T, w, h int) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.SetRGBA(x, y, color.RGBA{R: 40, G: 120, B: 200, A: 255})
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestProfileImagePatchDownscalesAndNestsRoleAvatar(t *testing.T) {
	dir := t.TempDir()
	imgPath := filepath.Join(dir, "avatar.png")
	if err := os.WriteFile(imgPath, makeTestPNG(t, 320, 160), 0600); err != nil {
		t.Fatal(err)
	}

	args, _ := json.Marshal(map[string]any{"path": imgPath, "expected_version": "v1"})
	patch, expected, err := profileImagePatch(args)
	if err != nil || expected != "v1" {
		t.Fatalf("unexpected error: %v expected=%q", err, expected)
	}
	uri, ok := patch["eyraAvatar"].(string)
	if !ok || !strings.HasPrefix(uri, "data:image/png;base64,") {
		t.Fatalf("expected PNG data URI on eyraAvatar, got %#v", patch)
	}

	roleArgs, _ := json.Marshal(map[string]any{"path": imgPath, "field": "roles.matrix.avatar", "expected_version": "v2"})
	rolePatch, roleExpected, err := profileImagePatch(roleArgs)
	if err != nil || roleExpected != "v2" {
		t.Fatalf("role avatar patch failed: %v", err)
	}
	rolesMap, ok := rolePatch["roles"].(map[string]any)
	if !ok {
		t.Fatalf("expected nested roles map, got %#v", rolePatch)
	}
	matrixMap, ok := rolesMap["matrix"].(map[string]any)
	if !ok || !strings.HasPrefix(matrixMap["avatar"].(string), "data:image/png;base64,") {
		t.Fatalf("expected nested matrix avatar data URI, got %#v", rolePatch)
	}
}

func TestProfileImagePatchRejectsInvalidArgsOversizedAndExtremeDimensions(t *testing.T) {
	dir := t.TempDir()
	goodPath := filepath.Join(dir, "ok.png")
	if err := os.WriteFile(goodPath, makeTestPNG(t, 32, 32), 0600); err != nil {
		t.Fatal(err)
	}

	// Trailing JSON token rejected.
	trailing, _ := json.Marshal(map[string]any{"path": goodPath, "expected_version": "v1"})
	if _, _, err := profileImagePatch(append(trailing, []byte(` {"extra":1}`)...)); err == nil {
		t.Fatal("trailing JSON payload must be rejected")
	}
	// Unknown field rejected.
	if _, _, err := profileImagePatch(json.RawMessage(`{"path":"` + filepath.ToSlash(goodPath) + `","expected_version":"v1","evil":true}`)); err == nil {
		t.Fatal("unknown field must be rejected")
	}
	// Invalid field name rejected.
	badField, _ := json.Marshal(map[string]any{"path": goodPath, "field": "roles.admin.avatar", "expected_version": "v1"})
	if _, _, err := profileImagePatch(badField); err == nil {
		t.Fatal("disallowed field must be rejected")
	}
	// Relative path rejected.
	if _, _, err := profileImagePatch(json.RawMessage(`{"path":"relative.png","expected_version":"v1"}`)); err == nil {
		t.Fatal("relative path must be rejected")
	}
	// Corrupt non-image file rejected.
	badImg := filepath.Join(dir, "corrupt.png")
	if err := os.WriteFile(badImg, []byte("not a png"), 0600); err != nil {
		t.Fatal(err)
	}
	badImgArgs, _ := json.Marshal(map[string]any{"path": badImg, "expected_version": "v1"})
	if _, _, err := profileImagePatch(badImgArgs); err == nil {
		t.Fatal("corrupt image must be rejected")
	}
	// Extreme single-axis dimension (> 16384px wide even though width*height < 40M) rejected.
	widePath := filepath.Join(dir, "wide.png")
	if err := os.WriteFile(widePath, makeTestPNG(t, 16385, 1), 0600); err != nil {
		t.Fatal(err)
	}
	wideArgs, _ := json.Marshal(map[string]any{"path": widePath, "expected_version": "v1"})
	if _, _, err := profileImagePatch(wideArgs); err == nil {
		t.Fatal("extreme >16384px single-axis image must be rejected")
	}
	// File > 20 MiB rejected cleanly.
	bigPath := filepath.Join(dir, "big.png")
	bigFile, err := os.Create(bigPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := bigFile.Truncate((20 << 20) + 16); err != nil {
		_ = bigFile.Close()
		t.Fatal(err)
	}
	_ = bigFile.Close()
	bigArgs, _ := json.Marshal(map[string]any{"path": bigPath, "expected_version": "v1"})
	if _, _, err := profileImagePatch(bigArgs); err == nil {
		t.Fatal(">20MiB file must be rejected")
	}
}
