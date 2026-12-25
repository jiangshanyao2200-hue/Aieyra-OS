package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestAgentBootRequiresOwnReadyFile(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(t.TempDir(), ".agent-bound"), nil, 0600); err != nil {
		t.Fatal(err)
	}
	if awaitAgentBinding(dir, time.Millisecond) == nil {
		t.Fatal("accepted an unrelated sandbox")
	}
	if _, err := os.Stat(filepath.Join(dir, ".agent-ready")); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, ".agent-bound"), nil, 0600); err != nil {
		t.Fatal(err)
	}
	if err := awaitAgentBinding(dir, time.Second); err != nil {
		t.Fatal(err)
	}
}
