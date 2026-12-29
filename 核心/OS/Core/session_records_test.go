// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestWorkboxSessionSnapshotBindsRecordToDirectory; TestSessionDirectoryRejectsInvalidTreeBeforeRecoveryWrites
// Impact: python -B scripts/code-atlas.py show Core/session_records_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWorkboxSessionSnapshotBindsRecordToDirectory(t *testing.T) {
	m, dir := matrixTestManager(t, nil)
	t.Setenv("AIEYRA_ROOT", mustProjectRoot(t))
	identity := installWorkflowSample(t, m, "workbox-images")
	i := workflowTestCall(t, m, context.Background(), identity, map[string]any{"action": "create", "request_id": "bound-directory", "workdir": dir, "input": map[string]any{"prompt": "fixture", "edit_prompt": "edit", "profile_id": "", "size": "1536x1024"}})
	source, err := m.workflowStore(m.owner, i.ID)
	if err != nil {
		t.Fatal(err)
	}
	doc, err := source.read()
	if err != nil {
		t.Fatal(err)
	}
	for _, target := range []struct{ owner, id string }{{m.owner, "w-" + strings.Repeat("f", 32)}, {"other-owner", i.ID}} {
		store, err := m.workflowStore(target.owner, target.id)
		if err != nil {
			t.Fatal(err)
		}
		if err = os.MkdirAll(store.dir, 0700); err != nil {
			t.Fatal(err)
		}
		file := filepath.Join(store.dir, "state.json")
		original := rawJSON(doc)
		if err = os.WriteFile(file, original, 0600); err != nil {
			t.Fatal(err)
		}
		if _, err = store.read(); err == nil {
			t.Fatal("foreign workflow read")
		}
		if _, err = store.summary(); err == nil {
			t.Fatal("foreign workflow listed")
		}
		if err = store.write(doc); err == nil {
			t.Fatal("foreign workflow written")
		}
		if got, _ := os.ReadFile(file); !bytes.Equal(got, original) {
			t.Fatal("foreign record changed")
		}
	}
}

func TestSessionDirectoryRejectsInvalidTreeBeforeRecoveryWrites(t *testing.T) {
	for _, broken := range []string{"parent", "json"} {
		t.Run(broken, func(t *testing.T) {
			m, _ := matrixTestManager(t, nil)
			config, owner, dir := m.config, m.owner, m.dir
			m.Close()
			first, last := strings.Repeat("1", 32), strings.Repeat("f", 32)
			original := rawJSON(AgentRecord{ID: first, Parent: owner, Depth: 1, State: "running", Generation: 1})
			other := rawJSON(AgentRecord{ID: last, Parent: strings.Repeat("e", 32), Depth: 2, State: "waiting_user"})
			if broken == "json" {
				other = []byte(`{"id":`)
			}
			for id, data := range map[string][]byte{first: original, last: other} {
				if err := os.WriteFile(filepath.Join(dir, id+".json"), data, 0600); err != nil {
					t.Fatal(err)
				}
			}
			next, err := newAgentManager(config, owner, nil, dir)
			if err == nil {
				next.Close()
				t.Fatal("invalid directory was recovered")
			}
			for id, want := range map[string][]byte{first: original, last: other} {
				got, err := os.ReadFile(filepath.Join(dir, id+".json"))
				if err != nil || !bytes.Equal(got, want) {
					t.Errorf("failed recovery rewrote %s: %v", id, err)
				}
			}
		})
	}
}

func TestApplyToolTurnDuplicateAndPartialReceiptsNoPanicAndPreservesMutationFence(t *testing.T) {
	hashArgs := func(name, args string) string {
		sum := sha256.Sum256([]byte(name + "\x00" + args))
		return hex.EncodeToString(sum[:])
	}
	readCall := ToolCall{ID: "c1", Type: "function", Function: FunctionCall{Name: "read_file", Arguments: `{"path":"a.txt"}`}}
	patchCall := ToolCall{ID: "c2", Type: "function", Function: FunctionCall{Name: "apply_patch", Arguments: `{"patch":"*** Begin Patch\n*** End Patch"}`}}
	uncertainOut := `{"ok":false,"state":"interrupted_unknown","error":{"code":"interrupted_unknown"}}`
	readOut := `{"ok":true}`

	// Duplicate receipt keys must be rejected by ValidateToolTurn instead of panicking applyToolTurn.
	dupRec := ToolReceipt{Key: "inv1:c1", ArgumentHash: hashArgs("read_file", readCall.Function.Arguments), Output: readOut}
	dupTurn := ToolTurn{
		InvocationID: "inv1",
		Messages: []Message{
			{Role: RoleAssistant, ToolCalls: []ToolCall{readCall}},
			{Role: RoleTool, ToolCallID: "c1", Content: readOut},
		},
		Receipts: []ToolReceipt{dupRec, dupRec},
	}
	var rs RestoredSession
	if err := rs.applyToolTurn(dupTurn); err == nil {
		t.Fatal("duplicate receipts were accepted")
	}

	// Partial / out-of-order receipt for [read_file, apply_patch] must still mark mutation + uncertainty.
	patchRec := ToolReceipt{Key: "inv2:c2", ArgumentHash: hashArgs("apply_patch", patchCall.Function.Arguments), Output: uncertainOut}
	partialTurn := ToolTurn{
		InvocationID: "inv2",
		Messages: []Message{
			{Role: RoleAssistant, ToolCalls: []ToolCall{readCall, patchCall}},
			{Role: RoleTool, ToolCallID: "c1", Content: readOut},
			{Role: RoleTool, ToolCallID: "c2", Content: uncertainOut},
		},
		Receipts: []ToolReceipt{patchRec},
	}
	rs = RestoredSession{}
	if err := rs.applyToolTurn(partialTurn); err != nil {
		t.Fatalf("partial receipt turn failed: %v", err)
	}
	if !rs.GenerationMutation || !rs.GenerationUncertain {
		t.Fatalf("partial receipt bypassed mutation/uncertainty fence: mut=%v unc=%v", rs.GenerationMutation, rs.GenerationUncertain)
	}

	// Nil receipts for a mutating tool turn must also mark mutation + uncertainty from tool output.
	nilRecTurn := partialTurn
	nilRecTurn.InvocationID = "inv3"
	nilRecTurn.Receipts = nil
	rs = RestoredSession{}
	if err := rs.applyToolTurn(nilRecTurn); err != nil {
		t.Fatalf("nil receipt turn failed: %v", err)
	}
	if !rs.GenerationMutation || !rs.GenerationUncertain {
		t.Fatalf("nil receipts bypassed mutation/uncertainty fence: mut=%v unc=%v", rs.GenerationMutation, rs.GenerationUncertain)
	}

	// Counterexample: read-only tool turn keeps mutation and uncertainty false.
	roTurn := ToolTurn{
		InvocationID: "inv4",
		Messages: []Message{
			{Role: RoleAssistant, ToolCalls: []ToolCall{readCall}},
			{Role: RoleTool, ToolCallID: "c1", Content: readOut},
		},
		Receipts: []ToolReceipt{{Key: "inv4:c1", ArgumentHash: hashArgs("read_file", readCall.Function.Arguments), Output: readOut}},
	}
	rs = RestoredSession{}
	if err := rs.applyToolTurn(roTurn); err != nil {
		t.Fatalf("read-only turn failed: %v", err)
	}
	if rs.GenerationMutation || rs.GenerationUncertain {
		t.Fatalf("read-only turn falsely tripped fence: mut=%v unc=%v", rs.GenerationMutation, rs.GenerationUncertain)
	}
}

func TestSessionArchiveStartClosesLockAndGCLeaseOnAppendFailure(t *testing.T) {
	dir := t.TempDir()
	config := filepath.Join(dir, "Config", "config.json")
	if err := os.MkdirAll(filepath.Dir(config), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(config, []byte(`{}`), 0600); err != nil {
		t.Fatal(err)
	}
	a, err := NewSessionArchive(config)
	if err != nil {
		t.Fatal(err)
	}
	// Pre-create a directory at a.Path so a.Append("meta", ...) fails after a.Lock() succeeds.
	if err := os.MkdirAll(a.Path, 0700); err != nil {
		t.Fatal(err)
	}
	if err := a.Start("local-model"); err == nil {
		a.Close()
		t.Fatal("expected Start to fail when archive path is a directory")
	}
	// Both session lock and attachment GC lease must have been released on error.
	if err := a.Lock(); err != nil {
		t.Fatalf("session lock leaked after failed Start: %v", err)
	}
	a.Close()
	assets := filepath.Join(PrivatePaths(config).Attachments, "v2")
	if err := os.MkdirAll(assets, 0700); err != nil {
		t.Fatal(err)
	}
	if gc := collectAttachments(config); gc.Skipped == "active_context" {
		t.Fatalf("attachment GC lease leaked after failed Start: %+v", gc)
	}
}
