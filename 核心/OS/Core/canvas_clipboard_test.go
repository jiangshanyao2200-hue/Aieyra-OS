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
}
