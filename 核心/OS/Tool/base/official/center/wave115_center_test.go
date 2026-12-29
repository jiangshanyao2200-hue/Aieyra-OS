package center

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestWave115ValidateArgumentsRejectsUnknownKeysDupKeysBoundsAndSceneFault(t *testing.T) {
	// Unknown key smuggling rejected
	if _, err := ValidateArguments("center_doctor", []byte(`{"view":"summary","evil":true}`)); err == nil || err.Code != "UNKNOWN_PARAMETER" {
		t.Fatalf("expected UNKNOWN_PARAMETER, got %+v", err)
	}
	// Duplicate JSON key rejected
	if _, err := ValidateArguments("center_doctor", []byte(`{"view":"summary","view":"alerts"}`)); err == nil || err.Code != "INVALID_JSON" {
		t.Fatalf("expected duplicate-key INVALID_JSON, got %+v", err)
	}
	// Out-of-range integer rejected
	if _, err := ValidateArguments("center_doctor", []byte(`{"recent_days":999}`)); err == nil || err.Code != "OUT_OF_RANGE" {
		t.Fatalf("expected OUT_OF_RANGE, got %+v", err)
	}
	// >32 targets rejected
	tooMany := make([]string, 33)
	for i := range tooMany {
		tooMany[i] = "hub.map"
	}
	rawMany, _ := json.Marshal(map[string]any{"targets": tooMany})
	if _, err := ValidateArguments("center_plan_verify", rawMany); err == nil || err.Code != "TOO_MANY_ITEMS" {
		t.Fatalf("expected TOO_MANY_ITEMS, got %+v", err)
	}
	// Malicious scene/fault in center_run_verify rejected
	if _, err := ValidateArguments("center_run_verify", []byte(`{"stage":"replay","scene":"../escape"}`)); err == nil || err.Code != "INVALID_SCENE" {
		t.Fatalf("expected INVALID_SCENE, got %+v", err)
	}
	if _, err := ValidateArguments("center_run_verify", []byte(`{"stage":"unit","fault":"a/b"}`)); err == nil || err.Code != "INVALID_FAULT" {
		t.Fatalf("expected INVALID_FAULT, got %+v", err)
	}
	// Oversized knowledge_propose content (>65536) rejected
	oversized, _ := json.Marshal(map[string]any{
		"doc_path":      "中枢/AIDEBUG/知识库/test.md",
		"patch_summary": "update",
		"content":       strings.Repeat("x", 70000),
	})
	if _, err := ValidateArguments("knowledge_propose", oversized); err == nil || err.Code != "PARAMETER_TOO_LONG" {
		t.Fatalf("expected PARAMETER_TOO_LONG, got %+v", err)
	}
	// Positive counterexample: clean replay and knowledge_propose pass
	if args, err := ValidateArguments("center_run_verify", []byte(`{"stage":"replay","scene":"center","fault":"fault-01"}`)); err != nil || args["scene"] != "center" || args["fault"] != "fault-01" {
		t.Fatalf("clean center_run_verify rejected: args=%v err=%+v", args, err)
	}
}
