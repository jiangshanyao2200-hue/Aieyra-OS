package userdata

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestStage134PublishMigrationFileFallbackPreservesExclusivity(t *testing.T) {
	origLink := linkMigrationFile
	t.Cleanup(func() { linkMigrationFile = origLink })
	linkMigrationFile = func(string, string) error {
		return errors.New("hard links unsupported on simulated exFAT")
	}

	dir := t.TempDir()
	src := filepath.Join(dir, "staged.tmp")
	payload := []byte(`{"api_key":"private-secret"}`)
	if err := os.WriteFile(src, payload, 0600); err != nil {
		t.Fatal(err)
	}
	dst := filepath.Join(dir, "config.json")
	modTime := time.Date(2026, 12, 27, 6, 0, 0, 0, time.UTC)

	if err := publishMigrationFile(src, dst, 0600, modTime); err != nil {
		t.Fatalf("publishMigrationFile fallback: %v", err)
	}
	got, err := os.ReadFile(dst)
	if err != nil || string(got) != string(payload) {
		t.Fatalf("unexpected migrated content: %q err=%v", string(got), err)
	}

	// Must never clobber an existing target on fallback.
	if err := os.WriteFile(src, []byte("other"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := publishMigrationFile(src, dst, 0600, modTime); !os.IsExist(err) {
		t.Fatalf("expected os.ErrExist when fallback target already exists, got %v", err)
	}
	got2, err := os.ReadFile(dst)
	if err != nil || string(got2) != string(payload) {
		t.Fatalf("existing target was clobbered: %q err=%v", string(got2), err)
	}
}
