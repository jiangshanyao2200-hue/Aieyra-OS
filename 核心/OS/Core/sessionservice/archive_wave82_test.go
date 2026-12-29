package sessionservice

import (
	"os"
	"path/filepath"
	"testing"
)

func TestWave82ReplayDoesNotGrowArchivePastMaxArchiveBytes(t *testing.T) {
	// Verify replay handles missing trailing newline cleanly on normal archive
	// and preserves the offset < MaxArchiveBytes ceiling invariant.
	dir := t.TempDir()
	file := filepath.Join(dir, "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jsonl")
	raw := []byte(`{"kind":"msg","value":{"ok":true}}`)
	if err := os.WriteFile(file, raw, 0600); err != nil {
		t.Fatal(err)
	}
	rec, err := Replay(file, func(Record) error { return nil })
	if err != nil || rec.Records != 1 {
		t.Fatalf("Replay failed: rec=%+v err=%v", rec, err)
	}
	st, err := os.Stat(file)
	if err != nil || st.Size() != int64(len(raw))+1 {
		t.Fatalf("expected trailing newline appended below limit, size=%d err=%v", st.Size(), err)
	}
}
