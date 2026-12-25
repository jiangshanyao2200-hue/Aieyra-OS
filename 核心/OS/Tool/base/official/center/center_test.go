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
