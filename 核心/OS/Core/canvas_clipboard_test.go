package CORE

import (
	"encoding/binary"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"unicode/utf16"
)

func TestCanvasDropFilesPreservesNames(t *testing.T) {
	names := []string{`C:\导出 图片\晴天🌙.png`, `C:\导出 图片\封面_v2.jpg`}
	raw := canvasDropFiles(names)
	if binary.LittleEndian.Uint32(raw) != 20 || binary.LittleEndian.Uint32(raw[16:]) != 1 {
		t.Fatal("invalid DROPFILES")
	}
	var words []uint16
	for i := 20; i < len(raw); i += 2 {
		words = append(words, binary.LittleEndian.Uint16(raw[i:]))
	}
	if string(utf16.Decode(words)) != strings.Join(names, "\x00")+"\x00\x00" {
		t.Fatal("lost file names")
	}
}
func TestCanvasClipboardRejectsForeignBeforeAccess(t *testing.T) {
	h := openCanvasHost(t, filepath.Join(t.TempDir(), "config.json"))

	f := filepath.Join(t.TempDir(), "source.png")
	if e := os.WriteFile(f, []byte("fixture"), 0600); e != nil {
		t.Fatal(e)
	}
	if _, e := h.canvasClipboard(rawJSON(canvasClipboardRequest{Action: "copy", ProjectID: "proj-1", Paths: []string{f}})); e == nil || !strings.Contains(e.Error(), "导出副本") {
		t.Fatal(e)
	}
	// Reject ADS colon in parent directory segment as well as leaf filename.
	clipParent := filepath.Join(PrivatePaths(h.config).Programs, "workspace", "projects", "proj-1", "clipboard", "batch:ads")
	if _, e := h.canvasClipboard(rawJSON(canvasClipboardRequest{Action: "copy", ProjectID: "proj-1", Paths: []string{filepath.Join(clipParent, "a.png")}})); e == nil || !strings.Contains(e.Error(), "导出副本") {
		t.Fatalf("ADS parent segment accepted: %v", e)
	}
	// Verify capabilityReference rejects oversized or directory capabilities.json safely.
	capPath := filepath.Join(PrivatePaths(h.config).Runtime, "capabilities.json")
	_ = os.MkdirAll(filepath.Dir(capPath), 0700)
	if err := os.WriteFile(capPath, make([]byte, (1<<18)+64), 0600); err != nil {
		t.Fatal(err)
	}
	w := &Workspace{host: h}
	if got := w.capabilityReference(); got != "" {
		t.Fatalf("oversized capabilities.json leaked: %q", got)
	}
}
