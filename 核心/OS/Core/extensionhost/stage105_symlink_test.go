package extensionhost

import (
	"context"
	"os"
	"path/filepath"
	"testing"
)

func TestValidateOrdinaryLegacySourceRejectsDotSegmentsBeforeClean(t *testing.T) {
	dir := t.TempDir()
	sub := filepath.Join(dir, "sub")
	if err := os.MkdirAll(sub, 0o700); err != nil {
		t.Fatal(err)
	}
	pkg := filepath.Join(dir, "demo.aieyra")
	if err := os.WriteFile(pkg, []byte("plain"), 0o600); err != nil {
		t.Fatal(err)
	}
	// A path containing ".." (which could hide `<symlink>/..`) must be rejected
	// BEFORE filepath.Clean collapses it. Build the string directly because
	// filepath.Join cleans ".." eagerly.
	tricky := sub + string(filepath.Separator) + ".." + string(filepath.Separator) + "demo.aieyra"
	if _, _, err := validateOrdinaryLegacySource(tricky); err == nil {
		t.Fatalf("expected validateOrdinaryLegacySource to reject dot-segment path %q", tricky)
	}
	if _, err := loadSource(context.Background(), tricky); err == nil {
		t.Fatalf("expected loadSource to reject dot-segment path %q", tricky)
	}
	// Clean ordinary path succeeds validation.
	clean, info, err := validateOrdinaryLegacySource(pkg)
	if err != nil || clean != filepath.Clean(pkg) || info.IsDir() {
		t.Fatalf("expected clean ordinary path to pass, got clean=%q info=%v err=%v", clean, info, err)
	}
}
