package workbox

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestWave122ConditionalSkipPropagatesThroughPrepareAndFinish(t *testing.T) {
	def := Definition{
		Schema:      Schema,
		Name:        "conditional_dag",
		Description: "Test conditional branch skip propagation",
		Input: map[string]any{
			"type":                 "object",
			"additionalProperties": false,
			"properties": map[string]any{
				"run_branch": map[string]any{"type": "boolean"},
			},
			"required": []any{"run_branch"},
		},
		Tools: map[string]Tool{
			"inspect": {Builtin: "image_gen"},
			"run_a":   {Builtin: "image_gen"},
			"run_b":   {Builtin: "image_gen"},
			"run_c":   {Builtin: "image_gen"},
		},
		Steps: []Step{
			{
				ID:        "check",
				Title:     "Check",
				Kind:      "call",
				Tool:      "inspect",
				Effect:    "external",
				Arguments: map[string]any{"flag": map[string]any{"$input": "/run_branch"}},
			},
			{
				ID:        "branch_a",
				Title:     "Branch A",
				Kind:      "call",
				Tool:      "run_a",
				Effect:    "external",
				Needs:     []string{"check"},
				When:      &Condition{Step: "check", Path: "/should_run", Equals: true},
				Arguments: map[string]any{"val": map[string]any{"$step": "check", "path": "/token"}},
			},
			{
				ID:        "branch_b_when",
				Title:     "Branch B",
				Kind:      "call",
				Tool:      "run_b",
				Effect:    "external",
				Needs:     []string{"branch_a"},
				When:      &Condition{Step: "branch_a", Path: "/ok", Equals: true},
				Arguments: map[string]any{},
			},
			{
				ID:        "branch_c_arg",
				Title:     "Branch C",
				Kind:      "call",
				Tool:      "run_c",
				Effect:    "external",
				Needs:     []string{"branch_a"},
				Arguments: map[string]any{"from_a": map[string]any{"$step": "branch_a", "path": "/artifact"}},
			},
		},
		Outputs: map[string]any{
			"checked": map[string]any{"$step": "check", "path": "/token"},
			"branch":  map[string]any{"$step": "branch_c_arg", "path": "/out"},
		},
	}

	pkg := Package{Definition: def, Manual: "conditional workflow manual", Title: "Conditional"}
	pkgID := "mod:official.conditional@" + strings.Repeat("b", 64)
	inst, err := New("wf_w122", "owner-1", pkgID, pkg, map[string]any{"run_branch": false}, "2026-12-27T00:00:00Z")
	if err != nil {
		t.Fatalf("New failed: %v", err)
	}
	inst.State = "running"

	// Step 0 completes with should_run=false.
	inst.Steps[0].State = "completed"
	inst.Steps[0].Result = json.RawMessage(`{"should_run":false,"token":"tok-1"}`)

	// Step 1 (branch_a) condition evaluates false -> skipped.
	_, skipped, err := inst.Prepare(1)
	if err != nil || !skipped {
		t.Fatalf("expected branch_a to skip cleanly, skipped=%v err=%v", skipped, err)
	}
	inst.Steps[1].State = "skipped"

	// Step 2 (branch_b_when) has When referencing skipped branch_a -> MUST skip instead of erroring.
	_, skipped, err = inst.Prepare(2)
	if err != nil || !skipped {
		t.Fatalf("expected branch_b_when to propagate skip, skipped=%v err=%v", skipped, err)
	}
	inst.Steps[2].State = "skipped"

	// Step 3 (branch_c_arg) binds $step.branch_a in Arguments -> MUST skip instead of erroring.
	_, skipped, err = inst.Prepare(3)
	if err != nil || !skipped {
		t.Fatalf("expected branch_c_arg to propagate skip, skipped=%v err=%v", skipped, err)
	}
	inst.Steps[3].State = "skipped"

	// Finish MUST succeed, resolving completed output and setting skipped step output to nil.
	if err := inst.Finish("2026-12-27T00:01:00Z"); err != nil {
		t.Fatalf("Finish failed when optional branch skipped: %v", err)
	}
	if inst.State != "completed" || inst.Outputs["checked"] != "tok-1" || inst.Outputs["branch"] != nil {
		t.Fatalf("unexpected outputs after Finish: state=%s outputs=%#v", inst.State, inst.Outputs)
	}
}
