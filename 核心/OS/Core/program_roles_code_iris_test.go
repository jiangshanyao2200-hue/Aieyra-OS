package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// Both windows may reuse a client request ID. A project-only stop (current
// desktop protocol) still works, but a conflicting explicit owner is stale.
func TestCodeIrisStopStaysOnItsCanvas(t *testing.T) {
	ready, release := make(chan struct{}, 2), make(chan struct{}, 2)
	var turns atomic.Int32
	m, _ := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		turns.Add(1)
		text := string(rawJSON(body))
		if strings.Contains(text, "first-project") == strings.Contains(text, "second-project") {
			t.Error("mixed project input")
		}
		if strings.Contains(string(rawJSON(body["tools"])), "iris_image") {
			t.Error("drawing tool on read-only canvas")
		}
		ready <- struct{}{}
		select {
		case <-r.Context().Done():
			return
		case <-release:
		}
		fixtureAnswer(w, "iris-reply", "second-project-receipt", nil)
	})
	h := openCanvasHost(t, m.config)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	defer close(release)
	one, _ := canvasOwner("proj-first")
	two, _ := canvasOwner("proj-second")
	const rid = "iris-01234567-1234-1234-1234-123456789aaa"
	type answer struct {
		v   any
		err error
	}
	start := func(owner canvasImageOwner, text string) <-chan answer {
		done := make(chan answer, 1)
		in := irisTurn{canvasImageOwner: owner, Action: "iris_turn", Request: rid, Message: text, Profile: "local-model", Board: rawJSON(map[string]any{"read_only": true})}
		go func() { v, err := h.programImages(ctx, rawJSON(in)); done <- answer{v, err} }()
		select {
		case <-ready:
		case a := <-done:
			t.Fatalf("early completion %v", a.err)
		case <-ctx.Done():
			t.Fatal(ctx.Err())
		}
		return done
	}
	first := start(one, "first-project")
	second := start(two, "second-project")
	stop := func(extra map[string]any) bool {
		t.Helper()
		request := map[string]any{"action": "iris_stop", "project_id": one.ProjectID, "request_id": rid}
		for k, v := range extra {
			request[k] = v
		}
		v, e := h.programImages(ctx, rawJSON(request))
		if e != nil {
			t.Fatal(e)
		}
		return v.(map[string]bool)["stopped"]
	}
	for _, stale := range []map[string]any{{"session_id": two.SessionID}, {"actor_id": "another-actor"}, {"region_id": "another-region"}} {
		if stop(stale) {
			t.Error("conflicting owner cancelled the matching request", stale)
		}
	}
	if !stop(nil) {
		t.Error("desktop stop did not cancel its own request")
	}
	select {
	case a := <-first:
		if a.err == nil || a.v != nil {
			t.Fatal("cancelled canvas returned output")
		}
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	if stop(nil) {
		t.Fatal("cancelled canvas remained active")
	}
	release <- struct{}{}
	release <- struct{}{}
	select {
	case a := <-second:
		if a.err != nil || a.v.(map[string]any)["text"] != "second-project-receipt" {
			t.Fatalf("other canvas did not complete: %v", a.err)
		}
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	if turns.Load() != 2 {
		t.Fatal("unexpected model replay")
	}
	t.Logf("Iris local requests=%d; project-only stop matched its own request and the second canvas returned its reply", turns.Load())
}

func TestCodeIrisFailedReadOnlyTurnCanRecover(t *testing.T) {
	var turns atomic.Int32
	m, _ := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		if strings.Contains(string(rawJSON(body["tools"])), "iris_") {
			t.Error("read-only turn advertised writes")
		}
		if turns.Add(1) == 1 {
			fixtureAnswer(w, "bad", "", []any{map[string]any{"type": "function_call", "id": "fc_wrong", "call_id": "wrong", "name": "iris_image", "arguments": `{"prompt":"must not run"}`}})
			return
		}
		fixtureAnswer(w, "good", "read-only-recovered", nil)
	})
	h := openCanvasHost(t, m.config)
	owner, _ := canvasOwner("proj-recovery")
	in := irisTurn{canvasImageOwner: owner, Action: "iris_turn", Request: "iris-01234567-1234-1234-1234-123456789aab", Message: "inspect", Profile: "local-model",
		CanDraw: true, Board: rawJSON(map[string]any{"read_only": true, "cards": []any{map[string]string{"address": "A-001"}}})}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if _, err := h.programImages(ctx, rawJSON(in)); err == nil || turns.Load() != 1 {
		t.Fatalf("unexpected write or automatic retry %v", err)
	}
	v, err := h.programImages(ctx, rawJSON(in))
	if err != nil || turns.Load() != 2 || v.(map[string]any)["text"] != "read-only-recovered" {
		t.Fatalf("explicit retry remained blocked: %v", err)
	}
	t.Log("read-only Iris rejected a drawing tool, no automatic order, explicit retry completed")
}

// Seed the exact committed message used for crash recovery. No retry may
// acknowledge someone else's session, target or replacement text as its own.
func TestCodeIrisCodingRetryChecksOriginalReceipt(t *testing.T) {
	useTestStage(t, ReleaseStage{Toolbox: true, TeamCollaboration: true})
	m, _ := matrixTestManager(t, nil)
	h := NewWorkspaceHost(m.config, "", "")
	defer h.Close()
	ctx := context.Background()
	if _, err := h.conversationCall(ctx, rawJSON(map[string]string{"action": "program_open", "program": "coding"})); err != nil {
		t.Fatal(err)
	}
	cm, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	conversationGroupsMu.Lock()
	g, e := cm.readGroup(codingScopeID())
	if e != nil {
		conversationGroupsMu.Unlock()
		t.Fatal(e)
	}
	session := g.Host.Session
	msg, e := cm.appendGroupMessage(g, groupMessage{From: "user", Name: "你", Kind: "chat", Text: "original retry", Mentions: []string{groupHost}, Request: fmt.Sprintf("coding-retry:%s:1", session)})
	if e == nil {
		g.Host.Delivered = msg.Seq
		e = cm.writeGroup(g)
	}
	conversationGroupsMu.Unlock()
	if e != nil {
		t.Fatal(e)
	}
	retry := func(id, text string) (any, error) {
		return h.conversationCall(ctx, rawJSON(map[string]any{"action": "coding_member_retry", "id": g.ID, "member": groupHost, "generation": 1, "session_id": id, "text": text}))
	}
	for _, pair := range [][2]string{{"unrelated-session", msg.Text}, {session, "replacement retry"}} {
		if _, e := retry(pair[0], pair[1]); e == nil {
			t.Errorf("mismatched retry acknowledged: %q", pair)
		}
	}
	v, e := retry(session, msg.Text)
	if e != nil || v.(map[string]any)["seq"] != msg.Seq {
		t.Fatalf("original receipt lost %v", e)
	}
	if legacy, err := retry("", msg.Text); err != nil || legacy.(map[string]any)["seq"] != msg.Seq {
		t.Fatalf("legacy replay lost its own receipt: %v", err)
	}
	reloaded, e := cm.readGroup(g.ID)
	if e != nil || reloaded.Seq != msg.Seq {
		t.Fatalf("duplicate delivery %v", e)
	}
	t.Log("Coding replay returned the original sequence without a new turn")
}

// Public project entry, real toolbox admission, dispatch, executable patch,
// task_result and durable reopen, with only the model replaced by loopback.
func TestCodeIrisMiraDispatchAndAriaReceipt(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var observer, worker atomic.Int32
	var manual, dispatched, result string
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Tools []ToolDefinition
			Input []struct {
				Type, Output string
				Content      json.RawMessage
				CallID       string `json:"call_id"`
			}
		}
		if e := json.NewDecoder(r.Body).Decode(&body); e != nil {
			t.Error(e)
			return
		}
		var names []string
		for _, tool := range body.Tools {
			names = append(names, tool.Name)
		}
		output := func(id string) string {
			for _, item := range body.Input {
				if item.Type == "function_call_output" && item.CallID == id {
					return item.Output
				}
			}
			return ""
		}
		send := func(id, name string, params map[string]any) {
			fixtureAnswer(w, id, "", []any{map[string]any{"type": "function_call", "id": "fc_" + id, "call_id": id, "name": name, "arguments": string(rawJSON(params))}})
		}
		if slices.Contains(names, "apply_patch") {
			n := worker.Add(1)
			if n == 1 {
				send("aria-edit", "apply_patch", map[string]any{"patch": "*** Begin Patch\n*** Add File: code-proof.txt\n+aria-proof\n*** End Patch"})
				return
			}
			if n != 2 || !strings.Contains(output("aria-edit"), "code-proof.txt") {
				t.Errorf("missing patch receipt %.200s", output("aria-edit"))
			}
			fixtureAnswer(w, "aria-complete", "ARIA-VERIFIED-RECEIPT", nil)
			return
		}
		n := observer.Add(1)
		for _, id := range []string{"terminal", "exec_command", "edit_file", "apply_patch"} {
			if slices.Contains(names, id) {
				t.Errorf("observer received writer %s", id)
			}
		}
		if !slices.Contains(names, "toolbox") {
			t.Errorf("observer missing toolbox %v", names)
			fixtureAnswer(w, "unexpected", "bad", nil)
			return
		}
		switch n {
		case 1:
			send("open-link", "toolbox", map[string]any{"action": "open", "name": "link"})
		case 2:
			if !strings.Contains(output("open-link"), "dispatch") {
				t.Errorf("missing dispatch manual %.200s", output("open-link"))
			}
			send("dispatch", "toolbox", map[string]any{"action": "call", "name": "link", "arguments": map[string]any{"action": "dispatch", "request_id": "proof-01", "brief": "Create the fixture and return evidence."}})
		case 3:
			var receipt struct {
				OK   bool
				Data struct {
					Accepted   bool
					Generation int
					Project    string `json:"project_id"`
				}
			}
			if json.Unmarshal([]byte(output("dispatch")), &receipt) != nil || !receipt.OK || !receipt.Data.Accepted || receipt.Data.Generation < 1 || receipt.Data.Project != "proj-a" {
				t.Errorf("missing dispatch %.400s", output("dispatch"))
			}
			send("result", "toolbox", map[string]any{"action": "call", "name": "link", "arguments": map[string]any{"action": "task_result", "request_id": "proof-01", "generation": receipt.Data.Generation, "timeout_ms": 10000}})
		case 4:
			if !strings.Contains(output("result"), "ARIA-VERIFIED-RECEIPT") {
				t.Errorf("missing Aria receipt %.400s", output("result"))
			}
			manual, dispatched, result = output("open-link"), output("dispatch"), output("result")
			fixtureAnswer(w, "mira-complete", "MIRA-CHECKED-RECEIPT", nil)
		case 5:
			if manual == "" || manual != output("open-link") || dispatched != output("dispatch") || result != output("result") {
				t.Error("prior manual or task receipts changed in the next project request")
			}
			if !strings.Contains(string(rawJSON(body.Input)), "Confirm the project receipt") {
				t.Error("missing new project input")
			}
			fixtureAnswer(w, "mira-next", "MIRA-NEXT", nil)
		default:
			t.Error("unexpected observer replay")
			fixtureAnswer(w, "stop", "bad", nil)
		}
	})
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	if err := os.MkdirAll(folder, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-a"},{"id":"proj-b"}]}`), 0600); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	call := func(v map[string]any) (any, error) { return h.conversationCall(ctx, rawJSON(v)) }
	open := func(program, project string) string {
		t.Helper()
		v, e := call(map[string]any{"action": "program_open", "program": program, "project_id": project})
		if e != nil {
			t.Fatal(e)
		}
		return v.(map[string]any)["session"].(map[string]any)["id"].(string)
	}
	mira, aria, other := open("workspace", "proj-a"), open("executor", "proj-a"), open("executor", "proj-b")
	if mira == aria || aria == other {
		t.Fatal("shared binding")
	}
	send := func(id, project string) (any, error) {
		return call(map[string]any{"action": "send", "id": id, "message": "Verify fixture", "request_id": "test-observer", "project_id": project})
	}
	if _, e := send(aria, "proj-a"); e == nil {
		t.Fatal("worker accepted direct user input")
	}
	if _, e := send(mira, "proj-b"); e == nil {
		t.Fatal("observer accepted a different project")
	}
	if _, e := send(mira, "proj-a"); e != nil {
		t.Fatal(e)
	}
	cm := h.conversations
	finished, e := cm.Wait(ctx, cm.owner, mira, 20000)
	if e != nil || finished.Result != "MIRA-CHECKED-RECEIPT" {
		t.Fatalf("observer state=%s error=%s requests=%d/%d err=%v", finished.State, finished.Error, observer.Load(), worker.Load(), e)
	}
	w, e := cm.Status(cm.owner, aria)
	if e != nil || w.Result != "ARIA-VERIFIED-RECEIPT" {
		t.Fatalf("executor result %s %v", w.State, e)
	}
	f, e := os.ReadFile(filepath.Join(w.Spec.Workdir, "code-proof.txt"))
	if e != nil || string(f) != "aria-proof\n" {
		t.Fatalf("wrong patch file %q %v", f, e)
	}
	untouched, e := cm.Status(cm.owner, other)
	if e != nil || untouched.Generation != 0 || untouched.Spec.Workdir == w.Spec.Workdir {
		t.Fatalf("cross-project work %v", e)
	}
	if _, e := os.Stat(filepath.Join(untouched.Spec.Workdir, "code-proof.txt")); !os.IsNotExist(e) {
		t.Fatal("other project modified")
	}
	if open("workspace", "proj-a") != mira || open("executor", "proj-a") != aria || observer.Load() != 4 || worker.Load() != 2 {
		t.Fatalf("reopen repeated %d/%d", observer.Load(), worker.Load())
	}
	if _, e := call(map[string]any{"action": "send", "id": mira, "project_id": "proj-a", "request_id": "test-followup", "message": "Confirm the project receipt"}); e != nil {
		t.Fatal(e)
	}
	next, e := cm.Wait(ctx, cm.owner, mira, 20000)
	if e != nil || next.Result != "MIRA-NEXT" || observer.Load() != 5 || worker.Load() != 2 {
		t.Fatalf("follow-up %s requests %d/%d error %v", next.State, observer.Load(), worker.Load(), e)
	}
	t.Logf("Mira requests=%d -> link dispatch generation=%d -> Aria requests=%d -> apply_patch persisted -> task_result -> matching receipt; second project generation=%d", observer.Load(), w.Generation, worker.Load(), untouched.Generation)
}
