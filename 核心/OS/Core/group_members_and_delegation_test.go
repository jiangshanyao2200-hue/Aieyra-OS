package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestGroupSetMembersDeduplicatesContactsAndPreservesState(t *testing.T) {
	m, _ := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		fixtureAnswer(w, "ok", groupPass, nil)
	})
	h := NewWorkspaceHost(m.config, "", " ")
	t.Cleanup(h.Close)
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	call := func(p map[string]any) any {
		t.Helper()
		v, err := h.conversationCall(context.Background(), rawJSON(p))
		if err != nil {
			t.Fatal(p["action"], err)
		}
		return v
	}

	jia := call(map[string]any{"action": "contact_create", "request_id": "dup-jia", "model_id": "local-model", "name": "甲", "prompt_text": "p-jia"}).(map[string]any)["id"].(string)
	yi := call(map[string]any{"action": "contact_create", "request_id": "dup-yi", "model_id": "local-model", "name": "乙", "prompt_text": "p-yi"}).(map[string]any)["id"].(string)

	// Locate jia's private session ID so we can test [contactID, sessionID] aliasing as well.
	_, jiaSessions, err := cm.liveContact(jia)
	if err != nil || len(jiaSessions) == 0 {
		t.Fatalf("expected live session for jia: %v %+v", err, jiaSessions)
	}
	jiaSessionID := jiaSessions[0].ID

	// Create a group with jia only.
	created := call(map[string]any{"action": "group_create", "request_id": "dup-g1", "name": "去重测试群", "members": []string{jia}}).(map[string]any)
	gid := created["id"].(string)

	// Mark jia as actively awaiting a generation before group_update runs,
	// reproducing the real-world mid-turn member-edit race.
	g, err := cm.readGroup(gid)
	if err != nil {
		t.Fatal(err)
	}
	g.member(jia).Await = 1
	g.member(jia).Pending = true
	if err := cm.writeGroup(g); err != nil {
		t.Fatal(err)
	}

	// Update group with duplicate existing member (both contact ID and session ID)
	// and duplicate newly added member.
	call(map[string]any{
		"action":  "group_update",
		"id":      gid,
		"members": []string{jia, jia, jiaSessionID, yi, yi},
	})

	persisted, err := cm.readGroup(gid)
	if err != nil {
		t.Fatal(err)
	}
	if len(persisted.Members) != 2 {
		t.Fatalf("expected 2 unique members in persisted group JSON, got %d: %+v", len(persisted.Members), persisted.Members)
	}
	if persisted.Members[0].Contact != jia || persisted.Members[1].Contact != yi {
		t.Fatalf("unexpected member order/identities: %+v", persisted.Members)
	}

	// Check join system log did not duplicate yi's name ("乙、乙 加入了群聊。").
	view := call(map[string]any{"action": "group", "id": gid}).(map[string]any)
	msgs := view["messages"].([]groupMessage)
	joinCount := 0
	for _, msg := range msgs {
		if msg.Kind == "system" && strings.Contains(msg.Text, "加入了群聊") {
			joinCount++
			if msg.Text != "乙 加入了群聊。" {
				t.Fatalf("duplicate join log entry: got %q, want %q", msg.Text, "乙 加入了群聊。")
			}
		}
	}
	if joinCount != 1 {
		t.Fatalf("expected 1 join system message, got %d: %+v", joinCount, msgs)
	}

	// Settling jia via g.member(jia) must leave zero stranded Await/Pending entries.
	persisted.member(jia).Await = 0
	persisted.member(jia).Pending = false
	for i, member := range persisted.Members {
		if member.Await != 0 || member.Pending {
			t.Fatalf("member[%d] still has stranded Await/Pending after settle: %+v", i, member)
		}
	}

	// Counterexample 1: custom-host group rejects removing host, but accepts host + deduplicated members.
	hosted := call(map[string]any{"action": "group_create", "request_id": "dup-g2", "name": "自选主持群", "host_contact": jia, "members": []string{jia, yi}}).(map[string]any)
	hgid := hosted["id"].(string)
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "group_update", "id": hgid, "members": []string{yi}})); err == nil {
		t.Fatal("expected removing initial host to fail")
	}
	call(map[string]any{"action": "group_update", "id": hgid, "members": []string{jiaSessionID, yi, yi}})
	persistedHosted, err := cm.readGroup(hgid)
	if err != nil {
		t.Fatal(err)
	}
	if len(persistedHosted.Members) != 1 || persistedHosted.Members[0].Contact != yi {
		t.Fatalf("expected 1 non-host unique member yi, got %+v", persistedHosted.Members)
	}

	// Counterexample 2: invalid member rejects cleanly without duplicating or corrupting persisted members.
	if _, err := h.conversationCall(context.Background(), rawJSON(map[string]any{"action": "group_update", "id": gid, "members": []string{jia, "nonexistent-contact-id"}})); err == nil {
		t.Fatal("expected unknown contact to fail")
	}
	afterBad, err := cm.readGroup(gid)
	if err != nil {
		t.Fatal(err)
	}
	if len(afterBad.Members) != 2 {
		t.Fatalf("failed group_update mutated persisted members: %+v", afterBad.Members)
	}
}

func TestPartnerDelegateResultCancelCascadesToVex(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	var vexStarted atomic.Int32
	vexReqSeen := make(chan struct{}, 2)
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		_ = json.NewDecoder(r.Body).Decode(&body)
		raw, _ := json.Marshal(body)
		if strings.Contains(string(raw), "复现级联取消漏洞") {
			if vexStarted.Add(1) == 1 {
				vexReqSeen <- struct{}{}
			}
		}
		// Hold both Nova and Vex turns open until canceled.
		<-r.Context().Done()
	})
	h, _ := openCoreLinkHome(t, m.config, dir)
	t.Cleanup(h.Close)
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	for _, prog := range []string{"center", "center_lab"} {
		c, err := cm.readContact(programContactID(prog))
		if err != nil {
			t.Fatal(err)
		}
		c.Defaults.ModelID = s.ActiveProfile
		if err := cm.writeContact(c); err != nil {
			t.Fatal(err)
		}
	}
	novaBindingRaw, err := h.programAgentCall(context.Background(), cm, rawJSON(map[string]any{"action": "program_open", "program": "center"}))
	if err != nil {
		t.Fatal(err)
	}
	novaID := novaBindingRaw.(map[string]any)["session"].(map[string]any)["id"].(string)
	novaRunning, err := cm.Send(cm.owner, novaID, "nova-cascade-turn", "请派 Vex 验证")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = cm.CancelGeneration(cm.owner, novaRunning.ID, novaRunning.Generation) })

	novaCtx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{
		manager: cm,
		record:  novaRunning,
		program: "center",
	})
	sendRes := executeCenterTool(novaCtx, ToolCall{
		ID: "cascade-send",
		Function: FunctionCall{
			Name:      "center_delegate",
			Arguments: `{"action":"send","request_id":"req-cascade-1","goal":"复现级联取消漏洞","budget_sec":120}`,
		},
	})
	if !sendRes.OK {
		t.Fatalf("center_delegate send failed: %+v", sendRes)
	}
	var sendData map[string]any
	if err := json.Unmarshal(sendRes.Data, &sendData); err != nil {
		t.Fatal(err)
	}
	vexID := sendData["id"].(string)
	gen := int(sendData["generation"].(float64))
	t.Cleanup(func() { _ = cm.CancelGeneration(cm.owner, vexID, gen) })

	select {
	case <-vexReqSeen:
	case <-time.After(5 * time.Second):
		t.Fatal("timed out waiting for Vex request to start")
	}

	// Counterexample: short poll timeout_ms WITHOUT ctx cancel must NOT cancel Vex.
	pollArgs, _ := json.Marshal(map[string]any{"action": "result", "generation": gen, "timeout_ms": 60})
	pollRes := executeCenterTool(novaCtx, ToolCall{
		ID:       "cascade-poll",
		Function: FunctionCall{Name: "center_delegate", Arguments: string(pollArgs)},
	})
	if !pollRes.OK {
		t.Fatalf("short poll result should succeed without cancelling Vex: %+v", pollRes)
	}
	vexAfterPoll, err := cm.Status(cm.owner, vexID)
	if err != nil || !activeAgent(vexAfterPoll.State) {
		t.Fatalf("Vex should still be running after non-cancelled poll timeout, got state=%q err=%v", vexAfterPoll.State, err)
	}

	// Main reproduction: cancel ctx while center_delegate(action=result, timeout_ms=5000) is waiting.
	waitCtx, cancel := context.WithCancel(novaCtx)
	waitArgs, _ := json.Marshal(map[string]any{"action": "result", "generation": gen, "timeout_ms": 5000})
	done := make(chan bool, 1)
	go func() {
		r := executeCenterTool(waitCtx, ToolCall{
			ID:       "cascade-wait",
			Function: FunctionCall{Name: "center_delegate", Arguments: string(waitArgs)},
		})
		done <- r.OK
	}()
	time.Sleep(80 * time.Millisecond)
	cancel()

	if <-done {
		t.Fatal("expected cancelled center_delegate(result) to return error")
	}

	// Vex must be cascaded to cancelled instead of remaining an orphaned running agent.
	deadline := time.Now().Add(3 * time.Second)
	for {
		rec, err := cm.Status(cm.owner, vexID)
		if err != nil {
			t.Fatal(err)
		}
		if rec.State == "cancelled" {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("delegated Vex agent was NOT cancelled on Nova ctx cancellation; state=%q", rec.State)
		}
		time.Sleep(30 * time.Millisecond)
	}
}
