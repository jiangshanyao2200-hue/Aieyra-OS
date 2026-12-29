package CORE

import (
	"os"
	"path/filepath"
	"testing"
)

func TestWave77ValidateBrowserUploadPathBlocksHardlinkControlCharsAndPrivateRoots(t *testing.T) {
	base := t.TempDir()
	profileRoot := filepath.Join(base, "AieyraOS-PublicSource", "CoreData")
	cfgDir := filepath.Join(profileRoot, "Config")
	if err := os.MkdirAll(cfgDir, 0700); err != nil {
		t.Fatal(err)
	}
	cfgFile := filepath.Join(cfgDir, "config.json")
	if err := os.WriteFile(cfgFile, []byte(`{"api_key":"secret"}`), 0600); err != nil {
		t.Fatal(err)
	}

	// Normal file outside profile must be accepted
	outside := filepath.Join(base, "public-doc.txt")
	if err := os.WriteFile(outside, []byte("hello"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := validateBrowserUploadPath(cfgFile, outside); err != nil {
		t.Fatalf("rejected safe outside file: %v", err)
	}

	// Direct config.json must be rejected
	if err := validateBrowserUploadPath(cfgFile, cfgFile); err == nil {
		t.Fatal("accepted config.json directly")
	}

	// Hardlink outside profile pointing to config.json must be rejected via os.SameFile
	hardlink := filepath.Join(base, "innocent-link.txt")
	if err := os.Link(cfgFile, hardlink); err == nil {
		if err := validateBrowserUploadPath(cfgFile, hardlink); err == nil {
			t.Fatal("accepted hardlink to config.json outside CoreData")
		}
	}

	// Control characters and UNC must be rejected
	if err := validateBrowserUploadPath(cfgFile, outside+"\x00"); err == nil {
		t.Fatal("accepted NUL byte in upload path")
	}
	if err := validateBrowserUploadPath(cfgFile, `\\127.0.0.1\share\secret.txt`); err == nil {
		t.Fatal("accepted UNC upload path")
	}

	// File inside nested CoreData private dir must be rejected
	nested := filepath.Join(profileRoot, "Memory", "notes.db")
	if err := os.MkdirAll(filepath.Dir(nested), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(nested, []byte("private"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := validateBrowserUploadPath(cfgFile, nested); err == nil {
		t.Fatal("accepted private Memory file inside CoreData")
	}
}
