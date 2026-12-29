package workbox

import (
	"strings"
	"testing"
)

func TestWave115WorkboxRejectsControlCharsInManualOwnerAndTimestamp(t *testing.T) {
	def := Definition{
		Schema:      Schema,
		Name:        "demo_flow",
		Description: "valid workflow",
		Input:       map[string]any{"type": "object", "properties": map[string]any{"q": map[string]any{"type": "string"}}, "additionalProperties": false},
		Tools:       map[string]Tool{"img": {Builtin: "image_gen"}},
		Steps: []Step{{
			ID:        "s1",
			Title:     "Generate",
			Kind:      "call",
			Tool:      "img",
			Effect:    "external",
			Arguments: map[string]any{"prompt": map[string]any{"$input": "/q"}},
		}},
		Outputs: map[string]any{},
	}
	pkg := Package{Definition: def, Manual: "clean manual", Title: "Demo"}
	pkgID := "mod:official.demo@" + strings.Repeat("a", 64)

	if _, err := New("wf_1", "owner\x1b", pkgID, pkg, map[string]any{"q": "hi"}, "2026-12-27T00:00:00Z"); err == nil {
		t.Fatal("New must reject control char in owner")
	}
	if _, err := New("wf_1", "owner", pkgID, pkg, map[string]any{"q": "hi"}, "2026-12-27\x7f"); err == nil {
		t.Fatal("New must reject DEL in timestamp")
	}

	inst, err := New("wf_1", "owner", pkgID, pkg, map[string]any{"q": "hi"}, "2026-12-27T00:00:00Z")
	if err != nil {
		t.Fatalf("clean New failed: %v", err)
	}
	inst.State = "running"
	inst.Steps[0].State = "completed"
	if err := inst.Finish("2026-12-27\x1b"); err == nil {
		t.Fatal("Finish must reject control char in timestamp")
	}
	if err := inst.Finish("2026-12-27T00:01:00Z"); err != nil {
		t.Fatalf("clean Finish failed: %v", err)
	}
}
