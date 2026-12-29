package updateplan

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWave112SyncPlanDocumentRejectsUNCNTReservedAndControlChars(t *testing.T) {
	base := t.TempDir()
	for _, badDoc := range []string{
		`\\evil.invalid\share\plan.md`,
		`\??\C:\Temp\plan.md`,
		"plan\x1b.md",
		"plan\x7f.md",
		`CON`,
		`sub/NUL .md`,
		`COM0.md`,
		`LPT0.md`,
		`CONIN$.md`,
		`plan.md:ads`,
		`C:relative.md`,
	} {
		st := &PlanState{Objective: "test", Mode: "todo", Status: "active", PlanDoc: badDoc}
		if err := SyncPlanDocument(base, st); err == nil {
			t.Fatalf("SyncPlanDocument must reject PlanDoc=%q", badDoc)
		}
	}
	st := &PlanState{Objective: "test", Mode: "todo", Status: "active", PlanDoc: "docs/plan.md"}
	if err := SyncPlanDocument(`\\evil.invalid\share`, st); err == nil {
		t.Fatal("SyncPlanDocument must reject UNC baseDir")
	}
	if err := SyncPlanDocument(`\??\C:\Temp`, st); err == nil {
		t.Fatal("SyncPlanDocument must reject NT \\??\\ baseDir")
	}

	// Positive counterexample: clean relative plan_doc writes and syncs durably
	if err := SyncPlanDocument(base, st); err != nil {
		t.Fatalf("clean SyncPlanDocument failed: %v", err)
	}
	got, err := os.ReadFile(filepath.Join(base, "docs", "plan.md"))
	if err != nil || !strings.Contains(string(got), "# test") {
		t.Fatalf("unexpected synced markdown: err=%v body=%q", err, string(got))
	}
}
