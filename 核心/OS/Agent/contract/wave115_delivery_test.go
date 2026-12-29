package contract

import "testing"

func TestWave115CloneContractRejectsControlCriteriaDotDotAndExtendedReservedNames(t *testing.T) {
	if _, err := CloneContract(&AgentContract{Acceptance: []string{"ok\x1bcriterion"}}); err == nil {
		t.Fatal("CloneContract must reject ESC control char in acceptance")
	}
	if _, err := CloneContract(&AgentContract{Acceptance: []string{"ok"}, Constraints: []string{"no\x7fdel"}}); err == nil {
		t.Fatal("CloneContract must reject DEL control char in constraints")
	}
	for _, badDeliv := range []string{"sub/../ok.txt", "CONIN$.txt", "CONOUT$.log", "COM0.txt", "LPT0.md"} {
		if _, err := CloneContract(&AgentContract{Acceptance: []string{"ok"}, Deliverables: []string{badDeliv}}); err == nil {
			t.Fatalf("CloneContract must reject deliverable %q", badDeliv)
		}
	}
	got, err := CloneContract(&AgentContract{Acceptance: []string{"line1\nline2"}, Deliverables: []string{"docs/report.md"}})
	if err != nil || len(got.Deliverables) != 1 || got.Deliverables[0] != "docs/report.md" {
		t.Fatalf("clean CloneContract failed: got=%+v err=%v", got, err)
	}
}
