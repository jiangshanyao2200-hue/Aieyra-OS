package center

import (
	"slices"
	"testing"
)

func TestToolListsSortedAndIsolated(t *testing.T) {
	if !slices.IsSorted(NovaTools) {
		t.Fatalf("NovaTools must stay alphabetically sorted for Prompt Caching: %v", NovaTools)
	}
	if !slices.IsSorted(VexTools) {
		t.Fatalf("VexTools must stay alphabetically sorted for Prompt Caching: %v", VexTools)
	}
	if len(NovaTools) != 8 {
		t.Fatalf("expected 8 Nova tools, got %d", len(NovaTools))
	}
	if len(VexTools) != 6 {
		t.Fatalf("expected 6 Vex domain tools (+human=7), got %d", len(VexTools))
	}
	for _, name := range NovaTools {
		if !AllowedForProgram("center", name) {
			t.Fatalf("center should allow %s", name)
		}
		if AllowedForProgram("center_lab", name) {
			t.Fatalf("center_lab must not receive Nova tool %s", name)
		}
		if AllowedForProgram("home", name) || AllowedForProgram("executor", name) || AllowedForProgram("", name) {
			t.Fatalf("non-center program must not receive %s", name)
		}
	}
	for _, name := range VexTools {
		if !AllowedForProgram("center_lab", name) {
			t.Fatalf("center_lab should allow %s", name)
		}
		if AllowedForProgram("center", name) {
			t.Fatalf("Nova (center) must not receive sandbox tool %s", name)
		}
	}
}

func TestNovaHealPlanReadOnly(t *testing.T) {
	const tool = "center_map_query"
	granted := []string{tool}
	specs := SpecsForProgram("center", granted)
	if len(specs) != 1 || specs[0].Name != tool || !IsReadOnly(tool) || !specs[0].ReadOnly ||
		!specs[0].Idempotent || specs[0].Destructive || specs[0].OpenWorld {
		t.Fatal("heal_plan must use Nova's existing read-only map query")
	}
	for _, program := range []string{"center_lab", "home", "executor"} {
		if AllowedForProgram(program, tool) || len(SpecsForProgram(program, granted)) != 0 {
			t.Errorf("%s must not receive %s", program, tool)
		}
	}
	props := specs[0].Parameters["properties"].(map[string]any)
	actions := props["action"].(map[string]any)["enum"].([]string)
	if !slices.Contains(actions, "heal_plan") {
		t.Fatal("Nova schema lacks heal_plan")
	}
	for _, tc := range []struct {
		raw   string
		limit float64
		view  string
	}{
		{`{"action":"heal_plan"}`, 3, ""},
		{`{"action":"heal_plan","limit":1}`, 1, ""},
		{`{"action":"heal_plan","limit":50}`, 50, ""},
		{`{"action":"heal_plan","view":"summary"}`, 3, "summary"},
		{`{"action":"heal_plan","view":"summary","limit":2}`, 2, "summary"},
	} {
		args, err := ValidateArguments(tool, []byte(tc.raw))
		view, hasView := args["view"].(string)
		if err != nil || args["action"] != "heal_plan" || args["limit"] != tc.limit ||
			hasView != (tc.view != "") || view != tc.view {
			t.Errorf("%s: args=%v err=%v", tc.raw, args, err)
		}
	}
	for _, raw := range []string{
		`{"action":"heal_plan","view":""}`, `{"action":"heal_plan","view":"full"}`,
		`{"action":"heal_plan","view":null}`, `{"action":"heal_plan","view":"summary","line":1}`,
		`{"action":"subsystems","view":"summary"}`, `{"action":"find","query":"hub","view":"summary"}`,
		`{"action":"heal_plan","limit":0}`, `{"action":"heal_plan","limit":51}`,
		`{"action":"heal_plan","limit":1.5}`, `{"action":"heal_plan","limit":"3"}`,
		`{"action":"heal_plan","path":"file.go"}`, `{"action":"find","query":"hub","limit":1}`,
		`{"action":"heal_plan","execute":true}`, `{"action":"heal_plan","confirmed":true}`,
		`{"action":"relay"}`, `{"action":"draft_issue"}`,
	} {
		if _, err := ValidateArguments(tool, []byte(raw)); err == nil {
			t.Errorf("accepted %s", raw)
		}
	}
	if _, err := ValidateArguments("center_link_report", []byte(`{"action":"draft_issue","brief":"check","detail":"verify","evidence_nodes":["hub.map"]}`)); err != nil {
		t.Errorf("draft rejected: %v", err)
	}
}

func TestValidateArgumentsActionableErrorsAndTraversalProtection(t *testing.T) {
	// Default doctor view -> summary
	args, err := ValidateArguments("center_doctor", []byte(`{}`))
	if err != nil || args["view"] != "summary" {
		t.Fatalf("expected default summary view, got %v err=%v", args, err)
	}
	// Invalid enum produces actionable error with valid_values
	_, err = ValidateArguments("center_doctor", []byte(`{"view":"raw_dump"}`))
	if err == nil || err.Code != "INVALID_ENUM" || len(err.ValidValues) == 0 || err.NextAction == "" {
		t.Fatalf("expected actionable INVALID_ENUM, got %+v", err)
	}
	// Path traversal blocked
	_, err = ValidateArguments("center_map_query", []byte(`{"action":"source_preview","path":"../../secret.txt"}`))
	if err == nil || err.Code != "PATH_TRAVERSAL_BLOCKED" {
		t.Fatalf("expected PATH_TRAVERSAL_BLOCKED, got %+v", err)
	}
	// Extended traversal / control-byte / bare-segment protection across all path-accepting tools
	traversalCases := []struct {
		name string
		tool string
		raw  string
	}{
		{"map_context_traversal", "center_map_query", `{"action":"context","targets":["../../secret.txt"]}`},
		{"map_preview_nul", "center_map_query", "{\"action\":\"source_preview\",\"path\":\"a/b\\u0000c\"}"},
		{"map_preview_crlf", "center_map_query", `{"action":"source_preview","path":"a/b\nc"}`},
		{"run_verify_traversal", "center_run_verify", `{"stage":"go","targets":["../../outside"]}`},
		{"run_verify_bare_dotdot", "center_run_verify", `{"stage":"go","targets":[".."]}`},
		{"plan_verify_bare_dotdot", "center_plan_verify", `{"targets":[".."]}`},
		{"plan_verify_drive", "center_plan_verify", `{"targets":["C:"]}`},
		{"diff_evidence_current_traversal", "center_diff_evidence", `{"current_run":"../../secret"}`},
		{"diff_evidence_baseline_traversal", "center_diff_evidence", `{"current_run":"latest","baseline_run":"../escape"}`},
		{"diff_evidence_backslash", "center_diff_evidence", `{"current_run":"a\\b"}`},
	}
	for _, tc := range traversalCases {
		if _, err := ValidateArguments(tc.tool, []byte(tc.raw)); err == nil || err.Code != "PATH_TRAVERSAL_BLOCKED" {
			t.Fatalf("%s: expected PATH_TRAVERSAL_BLOCKED, got %+v", tc.name, err)
		}
	}
	// Counterexamples: valid targets and run names remain accepted
	if args, err := ValidateArguments("center_map_query", []byte(`{"action":"context","targets":["hub.map","核心/OS/Core/main.go"]}`)); err != nil || len(args["targets"].([]string)) != 2 {
		t.Fatalf("valid center_map_query context rejected: args=%v err=%v", args, err)
	}
	if _, err := ValidateArguments("center_run_verify", []byte(`{"stage":"go","targets":["核心/OS/Core"]}`)); err != nil {
		t.Fatalf("valid center_run_verify rejected: %+v", err)
	}
	if _, err := ValidateArguments("center_diff_evidence", []byte(`{"current_run":"latest","baseline_run":"run-20261226-01"}`)); err != nil {
		t.Fatalf("valid center_diff_evidence rejected: %+v", err)
	}
	// Relay without confirmed=true blocked
	_, err = ValidateArguments("center_link_report", []byte(`{"action":"relay","to_seat":"Aieyra OS开发","brief":"bug","request_id":"r1"}`))
	if err == nil || err.Code != "CONFIRMATION_REQUIRED" {
		t.Fatalf("expected CONFIRMATION_REQUIRED, got %+v", err)
	}
	// Knowledge propose outside knowledge base blocked
	_, err = ValidateArguments("knowledge_propose", []byte(`{"doc_path":"核心/OS/Core/main.go","patch_summary":"x","content":"y"}`))
	if err == nil || err.Code != "INVALID_DOC_PATH" {
		t.Fatalf("expected INVALID_DOC_PATH, got %+v", err)
	}
}

func TestCenterPlanarNavigation(t *testing.T) {
	for _, raw := range []string{`{"action":"focus"}`, `{"action":"pulse","node_ids":[" "]}`, `{"action":"open_node","node_ids":["a","b","c","d","e","f","g"]}`, `{"action":"rotate"}`} {
		if _, err := ValidateArguments("center_board_view", []byte(raw)); err == nil {
			t.Errorf("accepted %s", raw)
		}
	}
	for _, raw := range []string{`{"action":"reset"}`, `{"action":"pulse","node_ids":["hub.map"]}`, `{"action":"focus","node_ids":["hub.map"]}`} {
		if _, err := ValidateArguments("center_board_view", []byte(raw)); err != nil {
			t.Errorf("refused %s", raw)
		}
	}
}
