package sessionservice

import (
	"os"
	"path/filepath"
	"testing"
)

func TestStage126SessionServiceRejectsMixedUNCAndNTDevicePaths(t *testing.T) {
	badDirs := []string{
		`\\127.0.0.1\c$\sessions`,
		`//127.0.0.1/c$/sessions`,
		`\/127.0.0.1\c$\sessions`,
		`/\127.0.0.1\c$\sessions`,
		`\??\UNC\127.0.0.1\c$`,
		`/??/C:/Windows`,
	}
	validID := "0123456789abcdef0123456789abcdef"
	for _, dir := range badDirs {
		if _, err := Path(dir, validID); err == nil {
			t.Fatalf("Path(%q) unexpectedly succeeded", dir)
		}
		if _, err := NewPath(dir); err == nil {
			t.Fatalf("NewPath(%q) unexpectedly succeeded", dir)
		}
		if err := Append(filepath.Join(dir, validID+".jsonl"), []byte(`{"kind":"k","value":1}`)); err == nil {
			t.Fatalf("Append(%q) unexpectedly succeeded", dir)
		}
		if _, err := Replay(filepath.Join(dir, validID+".jsonl"), func(Record) error { return nil }); err == nil {
			t.Fatalf("Replay(%q) unexpectedly succeeded", dir)
		}
		rf := RecordFile{Directory: dir, Name: "a.json", MaxBytes: 1024}
		if _, err := rf.Read(); err == nil {
			t.Fatalf("RecordFile.Read(%q) unexpectedly succeeded", dir)
		}
		if _, err := LoadRecordDirectory[map[string]any](dir, 1024, func(string) bool { return true }, func(string, map[string]any) error { return nil }); err == nil {
			t.Fatalf("LoadRecordDirectory(%q) unexpectedly succeeded", dir)
		}
	}
}

func TestStage126SessionServiceArchiveAndRecordsRoundTrip(t *testing.T) {
	dir := t.TempDir()
	archivePath, err := NewPath(dir)
	if err != nil {
		t.Fatalf("NewPath: %v", err)
	}
	enc, err := Encode("note", map[string]string{"msg": "hello"})
	if err != nil {
		t.Fatalf("Encode: %v", err)
	}
	if err := Append(archivePath, enc); err != nil {
		t.Fatalf("Append: %v", err)
	}
	count := 0
	rec, err := Replay(archivePath, func(r Record) error {
		if r.Kind != "note" {
			t.Fatalf("unexpected kind %q", r.Kind)
		}
		count++
		return nil
	})
	if err != nil || rec.Records != 1 || count != 1 {
		t.Fatalf("Replay failed: rec=%+v count=%d err=%v", rec, count, err)
	}

	// RecordFile & LoadRecordDirectory round-trip via pinned os.Root.
	rf := RecordFile{Directory: dir, Name: "item.json", MaxBytes: 4096}
	if err := WriteRecord(rf, map[string]string{"id": "1"}, func(v map[string]string) error { return nil }); err != nil {
		t.Fatalf("WriteRecord: %v", err)
	}
	rows, err := LoadRecordDirectory[map[string]string](
		dir, 4096,
		func(name string) bool { return name == "item.json" },
		func(name string, v map[string]string) error { return nil },
	)
	if err != nil || len(rows) != 1 || rows[0]["id"] != "1" {
		t.Fatalf("LoadRecordDirectory: rows=%+v err=%v", rows, err)
	}

	// Non-regular directory entry at archive path must be rejected.
	badArchive := filepath.Join(dir, "bad.jsonl")
	if err := os.Mkdir(badArchive, 0700); err != nil {
		t.Fatal(err)
	}
	if err := Append(badArchive, enc); err == nil {
		t.Fatalf("Append accepted directory path")
	}
}
