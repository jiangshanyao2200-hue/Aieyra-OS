package CORE

import (
	"os"
	"path/filepath"
	"testing"
)

func TestWave82GroupViewBoundsAfterPageAndAppendRejectsNonRegularLog(t *testing.T) {
	dir := t.TempDir()
	cfg := filepath.Join(dir, "Config", "config.json")
	if err := os.MkdirAll(filepath.Dir(cfg), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(cfg, []byte(`{}`), 0600); err != nil {
		t.Fatal(err)
	}
	m, err := newAgentManager(cfg, "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", nil, filepath.Join(dir, "agents"))
	if err != nil {
		t.Fatal(err)
	}
	defer m.Close()

	// Create a group and replace its log path with a directory to verify appendGroupMessage rejects non-regular targets
	g := &conversationGroup{ID: "g-wave82-dirtest", Name: "Test"}
	if err := os.MkdirAll(m.groupLogPath(g.ID), 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := m.appendGroupMessage(g, groupMessage{From: "user", Text: "hi"}); err == nil {
		t.Fatal("appendGroupMessage accepted directory at groupLogPath")
	}

	// Verify groupView(after > 0, before == 0) caps returned page to groupViewPage (200)
	g2 := &conversationGroup{ID: "g-wave82-page", Name: "Paged"}
	for i := 0; i < groupViewPage+15; i++ {
		if _, err := m.appendGroupMessage(g2, groupMessage{From: "user", Text: "msg"}); err != nil {
			t.Fatalf("append %d failed: %v", i, err)
		}
	}
	view, err := m.groupView(g2, 1, 0)
	if err != nil {
		t.Fatalf("groupView failed: %v", err)
	}
	msgs, ok := view["messages"].([]groupMessage)
	if !ok {
		t.Fatalf("unexpected messages type: %T", view["messages"])
	}
	if len(msgs) != groupViewPage {
		t.Fatalf("expected groupView(after=1) capped at %d, got %d", groupViewPage, len(msgs))
	}
	if view["has_newer"] != true {
		t.Fatalf("expected has_newer=true, got %v", view["has_newer"])
	}
}
