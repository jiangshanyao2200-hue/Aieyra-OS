package CORE

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	agentcontract "github.com/aieyra/aieyra-os/agent/contract"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestStage140WorkspaceStreamPartsAndCorrectionBounded(t *testing.T) {
	// 1. Distinct (OutputIndex, ContentIndex) body parts are capped at workspaceMaxStreamParts
	// and oversized single event text is bounded to bodyPartCap.
	var parts []protocol.WorkspaceStreamPart
	big := strings.Repeat("a", workspaceStreamTextLimit+4096)
	for i := 0; i < workspaceMaxStreamParts+40; i++ {
		outIdx, contentIdx := i, 0
		parts, _ = appendWorkspaceBodyPart(parts, Event{
			OutputIndex:  &outIdx,
			ContentIndex: &contentIdx,
			Text:         big,
		})
	}
	if len(parts) != workspaceMaxStreamParts {
		t.Fatalf("expected body parts capped at %d, got %d", workspaceMaxStreamParts, len(parts))
	}
	if len(parts[0].Text) > workspaceStreamTextLimit+4 {
		t.Fatalf("expected single body part bounded, got %d", len(parts[0].Text))
	}

	// 2. EventTextCorrection must enforce limit instead of storing multi-megabyte overwrites.
	out0, cnt0 := 0, 0
	hugeCorrection := strings.Repeat("b", 2<<20)
	corrected, changed := correctWorkspacePart(parts, Event{
		OutputIndex:  &out0,
		ContentIndex: &cnt0,
		Text:         hugeCorrection,
	}, workspaceStreamTextLimit+4, false)
	if !changed {
		t.Fatal("expected correction to apply")
	}
	if len(corrected[0].Text) > workspaceStreamTextLimit+4 {
		t.Fatalf("correctWorkspacePart exceeded cap: %d", len(corrected[0].Text))
	}

	// 3. Thought parts are also capped at workspaceMaxStreamParts, keeping the newest trailing parts.
	var tparts []protocol.WorkspaceStreamPart
	for i := 0; i < workspaceMaxStreamParts+20; i++ {
		outIdx, contentIdx := i, 0
		tparts = appendWorkspaceThoughtPart(tparts, Event{
			OutputIndex:  &outIdx,
			ContentIndex: &contentIdx,
			Text:         "step",
		})
	}
	if len(tparts) != workspaceMaxStreamParts {
		t.Fatalf("expected thought parts capped at %d, got %d", workspaceMaxStreamParts, len(tparts))
	}
	if tparts[len(tparts)-1].OutputIndex != workspaceMaxStreamParts+19 {
		t.Fatalf("expected newest trailing thought part retained, got last OutputIndex=%d", tparts[len(tparts)-1].OutputIndex)
	}
}

func TestStage140ConversationHistoryRejectsFoldedKeys(t *testing.T) {
	m := &AgentManager{jobs: map[string]*agentJob{}}
	for _, payload := range []string{
		`{"action":"history_page","id":"sess1","ta\u017fk_id":"other"}`,
		`{"action":"history_page","id":"sess1","\u017fegment":"other"}`,
		`{"action":"history_page","id":"sess1","all_hi\u017ftory":false}`,
		`{"action":"history_receipt","id":"sess1","ID":"other"}`,
		`{"action":"history_page","id":"sess1","Task_ID":"other"}`,
	} {
		if _, err := m.conversationHistory(json.RawMessage(payload)); err == nil || !strings.Contains(err.Error(), "冲突字段名") {
			t.Fatalf("conversationHistory accepted folded/ambiguous payload %s: err=%v", payload, err)
		}
	}
}

func TestStage140ProgramAndWorkflowAuthRejectDeletedInactiveAndStaleGen(t *testing.T) {
	m := &AgentManager{
		jobs: map[string]*agentJob{},
		packageProgram: func(ctx context.Context, raw json.RawMessage) (json.RawMessage, error) {
			return json.RawMessage(`{"ok":true}`), nil
		},
	}
	inst := &agentcontract.Instance{
		Disabled: false,
		Current: agentcontract.InstanceDefinition{
			Dependencies: map[string]string{"demo.prog": "deadbeef"},
			Definition: agentcontract.Definition{
				Runtime: &agentcontract.PackageRuntime{Programs: []string{"demo.prog"}},
			},
		},
	}
	req := json.RawMessage(`{"action":"program","operation":"describe","arguments":{"id":"demo.prog"}}`)

	// 1. Deleted agent (absent from m.jobs) must be rejected even if stale r.record.Instance is set!
	deletedCtx := packageRuntimeContext{
		manager: m,
		record:  AgentRecord{ID: "deleted-agent", Generation: 1, Instance: inst},
	}
	if _, err := deletedCtx.program(context.Background(), req); err == nil || !strings.Contains(err.Error(), "no longer active") {
		t.Fatalf("deleted agent was admitted to Program access: err=%v", err)
	}

	// 2. Inactive (completed) agent must be rejected for Program access and mutating workflow operations.
	m.jobs["done-agent"] = &agentJob{record: AgentRecord{ID: "done-agent", State: "completed", Generation: 1, Instance: inst}}
	doneCtx := packageRuntimeContext{manager: m, record: AgentRecord{ID: "done-agent", Generation: 1, Instance: inst}}
	if _, err := doneCtx.program(context.Background(), req); err == nil || !strings.Contains(err.Error(), "no longer active") {
		t.Fatalf("completed agent was admitted to Program access: err=%v", err)
	}
	if _, err := doneCtx.workflow(context.Background(), "run", json.RawMessage(`{"request_id":"r1"}`)); err == nil || !strings.Contains(err.Error(), "no longer active") {
		t.Fatalf("completed agent was admitted to mutating workflow operation: err=%v", err)
	}

	// 3. Stale-generation agent must be rejected in both program() and workflow().
	m.jobs["stale-agent"] = &agentJob{record: AgentRecord{ID: "stale-agent", State: "running", Generation: 2, Instance: inst}}
	staleCtx := packageRuntimeContext{manager: m, record: AgentRecord{ID: "stale-agent", Generation: 1, Instance: inst}}
	if _, err := staleCtx.program(context.Background(), req); err == nil || !strings.Contains(err.Error(), "no longer active") {
		t.Fatalf("stale-generation agent was admitted to Program access: err=%v", err)
	}
	if _, err := staleCtx.workflow(context.Background(), "status", json.RawMessage(`{}`)); err == nil || !strings.Contains(err.Error(), "no longer active") {
		t.Fatalf("stale-generation agent was admitted to workflow access: err=%v", err)
	}
}

func TestStage140ConversationResultRedactsLocalPathAndBlocksOversize(t *testing.T) {
	dir := t.TempDir()
	m := &AgentManager{dir: dir}
	sessID := "0123456789abcdef0123456789abcdef"
	resDir := filepath.Join(dir, "results", sessID)
	if err := os.MkdirAll(resDir, 0700); err != nil {
		t.Fatal(err)
	}
	oversizeFile := filepath.Join(resDir, "1.txt")
	if err := os.WriteFile(oversizeFile, make([]byte, (8<<20)+16), 0600); err != nil {
		t.Fatal(err)
	}
	_, err := m.conversationResult(sessID, 1, "fallback")
	if err == nil {
		t.Fatal("expected oversize result error")
	}
	if strings.Contains(err.Error(), dir) || strings.Contains(err.Error(), "1.txt") {
		t.Fatalf("conversationResult error leaked local path: %v", err)
	}
}

func TestStage140SettingsServiceValidatesBrowserWithoutEmbeddedBridge(t *testing.T) {
	s := &SettingsService{config: filepath.Join(t.TempDir(), "config.json")}
	// Blocked browser action (e.g. passwords_list / credential exfil) must be rejected
	// even when s.browserURL is empty (no embedded desktop bridge).
	_, err := s.CallTool(context.Background(), "browser", "sess-1", json.RawMessage(`{"action":"passwords"}`))
	if err == nil {
		t.Fatal("expected CallTool(browser) without embedded bridge to validate browser args")
	}
}

func TestStage140DeleteContactSessionDoesNotHoldContactsMuAcrossWait(t *testing.T) {
	// Verify that a goroutine holding sessionDeleteMu and blocked on job.done does NOT hold conversationContactsMu.
	dir := t.TempDir()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	ownerID := "00000000000000000000000000000001"
	contactID := "22222222222222222222222222222222"
	sessID := "11111111111111111111111111111111"
	m := &AgentManager{
		dir:   dir,
		owner: ownerID,
		ctx:   ctx,
		jobs:  map[string]*agentJob{},
	}
	// Contact & session on disk
	c := conversationContact{ID: contactID, Name: "Tester", Defaults: &AgentSpec{ModelID: "m1"}}
	if err := m.writeContact(c); err != nil {
		t.Fatal(err)
	}
	done := make(chan struct{})
	job := &agentJob{
		record: AgentRecord{
			ID:         sessID,
			Parent:     ownerID,
			Depth:      1,
			State:      "running",
			Generation: 1,
			Spec:       AgentSpec{Kind: "conversation", ProfileID: contactID, Title: "Tester", ModelID: "m1"},
		},
		done: done,
	}
	m.jobs[sessID] = job
	if err := m.saveLocked(job); err != nil {
		t.Fatal(err)
	}

	h := &WorkspaceHost{}
	delCtx, delCancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer delCancel()
	delErr := make(chan error, 1)
	go func() {
		_, err := h.contactCall(delCtx, m, "session_delete", json.RawMessage(`{"id":"`+sessID+`"}`))
		delErr <- err
	}()

	// Wait until DeletionPending is persisted (meaning deleteContactSession is now waiting on <-done).
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		m.mu.Lock()
		pending := job.record.DeletionPending
		m.mu.Unlock()
		if pending {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}

	// Acquiring conversationContactsMu while deleteContactSession is waiting on <-done MUST succeed immediately!
	locked := make(chan struct{})
	go func() {
		conversationContactsMu.Lock()
		conversationContactsMu.Unlock()
		close(locked)
	}()
	select {
	case <-locked:
		close(done)
	case <-time.After(1 * time.Second):
		close(done)
		t.Fatal("DEADLOCK: conversationContactsMu remained held while session_delete waited on <-done")
	}
	<-delErr
}

func TestStage140GroupSettleClearsAwaitWhenDownstreamDispatchFails(t *testing.T) {
	dir := t.TempDir()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	ownerID := "00000000000000000000000000000002"
	hostSessID := "33333333333333333333333333333333"
	brokenContactID := "44444444444444444444444444444444"
	brokenSessID := "55555555555555555555555555555555"
	groupID := "66666666666666666666666666666666"
	m := &AgentManager{
		dir:   dir,
		owner: ownerID,
		ctx:   ctx,
		jobs:  map[string]*agentJob{},
	}
	if err := m.writeContact(conversationContact{ID: brokenContactID, Name: "BrokenPeer"}); err != nil {
		t.Fatal(err)
	}
	// Sender ("host") finished generation 1 and @mentions @BrokenPeer whose session does NOT exist (groupDeliver fails).
	senderJob := &agentJob{
		record: AgentRecord{
			ID:         hostSessID,
			Parent:     ownerID,
			Depth:      1,
			State:      "completed",
			Generation: 1,
			Result:     "@BrokenPeer please check this",
		},
	}
	m.jobs[hostSessID] = senderJob
	g := &conversationGroup{
		ID:   groupID,
		Name: "TestGroup",
		Host: groupMember{Contact: groupHost, Session: hostSessID, Await: 1, Chain: groupID + ":1", Depth: 0},
		Members: []groupMember{
			{Contact: brokenContactID, Session: brokenSessID},
		},
		Chains: map[string]int{},
	}
	if err := m.writeGroup(g); err != nil {
		t.Fatal(err)
	}
	if err := m.groupSettle(g, groupHost); err != nil {
		t.Fatalf("groupSettle failed on downstream broken peer: %v", err)
	}
	reloaded, err := m.readGroup(groupID)
	if err != nil {
		t.Fatal(err)
	}
	if reloaded.Host.Await != 0 {
		t.Fatalf("sender Host.Await remained wedged at %d after downstream delivery failure", reloaded.Host.Await)
	}
	msgs, err := m.groupMessages(reloaded, 0)
	if err != nil {
		t.Fatal(err)
	}
	if len(msgs) < 2 {
		t.Fatalf("expected committed reply + failure note, got %d messages", len(msgs))
	}
}
