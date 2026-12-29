package privatefile

import (
	"os"
	"path/filepath"
	"testing"
)

func TestStage134CreateRenameWriteExclusive(t *testing.T) {
	dir := t.TempDir()
	target := filepath.Join(dir, "secret.json")

	if err := WriteExclusive(target, []byte(`{"k":"v1"}`)); err != nil {
		t.Fatalf("WriteExclusive initial: %v", err)
	}
	// Second WriteExclusive must fail with os.ErrExist and preserve original content.
	if err := WriteExclusive(target, []byte(`{"k":"v2"}`)); !os.IsExist(err) {
		t.Fatalf("expected os.ErrExist on second WriteExclusive, got %v", err)
	}
	got, err := os.ReadFile(target)
	if err != nil || string(got) != `{"k":"v1"}` {
		t.Fatalf("unexpected content after rejected overwrite: %q err=%v", string(got), err)
	}

	// CreateExclusive must create new file and reject existing target.
	second := filepath.Join(dir, "exclusive.dat")
	f, err := CreateExclusive(second, 0600)
	if err != nil {
		t.Fatalf("CreateExclusive initial: %v", err)
	}
	if _, err := f.WriteString("ok"); err != nil {
		_ = f.Close()
		t.Fatal(err)
	}
	if err := f.Close(); err != nil {
		t.Fatal(err)
	}
	if f2, err := CreateExclusive(second, 0600); !os.IsExist(err) {
		if f2 != nil {
			_ = f2.Close()
		}
		t.Fatalf("expected os.ErrExist on duplicate CreateExclusive, got %v", err)
	}

	// RenameExclusive must refuse to overwrite an existing target.
	src, err := CreateTemporary(dir)
	if err != nil {
		t.Fatal(err)
	}
	srcName := src.Name()
	defer os.Remove(srcName)
	_, _ = src.WriteString("new")
	_ = src.Close()
	if err := RenameExclusive(srcName, second); !os.IsExist(err) {
		t.Fatalf("expected os.ErrExist from RenameExclusive onto existing target, got %v", err)
	}
}
