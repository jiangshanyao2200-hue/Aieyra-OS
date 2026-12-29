// AI-CHAIN: code.canvas -> core.rpc | Execute a real paired function call against a disposable local fixture. | partners | partners.navigation
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func TestCodeDocumentProposalAuthority(t *testing.T) {
	for _, tc := range []struct {
		role         string
		read, expect bool
	}{
		{"workspace", true, false}, {"executor", false, false}, {"executor", true, true}, {"browser", true, false},
	} {
		visible := strings.Contains(string(rawJSON(pairedNavigationDefinition(tc.role, tc.read))), `"proposal"`)
		if visible != tc.expect {
			t.Fatalf("invalid projection for %s: %v", tc.role, tc.read)
		}
	}
	f := makeCodeTestProject(t, map[string]string{"one.md": "same text\nsame text\n", "caller.ts": `import './one.md'`})
	f.grant()
	g, _ := navigationLoad(f.dir, "proj-a")
	s, e := navigationIndex(f.dir, g)
	if e != nil {
		t.Fatal(e)
	}
	in := codeTestArgs{"action": "proposal", "path": "one.md", "sha256": s.Files["one.md"].SHA, "old_text": "same", "new_text": "replacement"}
	// Model-supplied approval fields, ambiguous snippets and missing task
	// authority are all rejected, including after a previous valid read.
	reject := func(expected string) {
		_, err := s.proposeDocument(context.Background(), f.dir, programAgentContext{program: "executor"}, string(rawJSON(in)))
		if err == nil || !strings.Contains(err.Error(), expected) {
			t.Fatalf("want %s, got %v", expected, err)
		}
	}
	reject("出现一次")
	in["old_text"] = "text\nsame"
	in["approved"] = true
	reject("提案需指定")
	delete(in, "approved")
	reject("任务或授权已失效")
	if p := f.invoke("document_proposal", nil); p["proposal"] != nil {
		t.Fatal(p)
	}
}

func TestCodeDocumentAriaReviewFlow(t *testing.T) {
	const initial = "标题\n上一版\n"
	const next = "标题\n更新版\n"
	var calls atomic.Int32
	f := makeCodeAgentProject(t, map[string]string{"blue.md": initial, "active.json": `{"03":{"duplicate":"blue.md"}}`}, func(w http.ResponseWriter, r *http.Request) {
		i := calls.Add(1)
		var payload struct {
			Tools []ToolDefinition
			Input []struct{ Type, Output string }
		}
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			t.Error(err)
		}
		if i == 1 {
			if !strings.Contains(string(rawJSON(payload.Tools)), `"proposal"`) {
				t.Error("Aria proposal missing")
			}
			args := codeTestArgs{"action": "proposal", "path": "blue.md", "sha256": codeDocumentDigest([]byte(initial)), "old_text": "上一版", "new_text": "更新版"}
			fixtureAnswer(w, "proposal-one", "", []any{codeTestArgs{"type": "function_call", "id": "fc_propose", "call_id": "call_propose", "name": "project_map", "arguments": string(rawJSON(args))}})
			return
		}
		got := ""
		for _, item := range payload.Input {
			if item.Type == "function_call_output" {
				got = item.Output
			}
		}
		if !strings.Contains(got, "pending_review") || strings.Contains(got, "preview_id") || strings.Contains(got, "更新版") {
			t.Errorf("invalid proposal receipt: %.280s", got)
		}
		fixtureAnswer(w, "proposal-done", "待审阅", nil)
	})
	f.grant()
	ctx := context.Background()
	s, err := f.host.conversationCall(ctx, rawJSON(codeTestArgs{"action": "program_open", "program": "executor", "project_id": "proj-a"}))
	if err != nil {
		t.Fatal(err)
	}
	id := s.(codeTestArgs)["session"].(codeTestArgs)["id"].(string)
	_, err = programTaskFixture(t, f.host, "executor", codeTestArgs{"action": "send", "id": id, "message": "提交单文件提案，禁止写入", "request_id": "case-proposal", "project_id": "proj-a"})
	if err != nil {
		t.Fatal(err)
	}
	cm, _ := f.host.conversationManager()
	res, err := cm.Wait(ctx, cm.owner, id, 42000)
	if err != nil || activeAgent(res.State) || res.Error != "" || calls.Load() != 2 {
		t.Fatalf("proposal agent %v %v %s %d", err, res.State, res.Error, calls.Load())
	}
	f.expect("blue.md", initial)
	board := f.invoke("board", nil)
	if _, ok := board["steps"].([]any); !ok {
		t.Fatal("proposal did not reach the project board", board)
	}
	steps := board["steps"].([]any)
	if len(steps) == 0 {
		t.Fatal("missing proposal receipt")
	}
	row := steps[0].(codeTestArgs)
	if row["action"] != "proposal" || row["path"] != "blue.md" || row["line"] != float64(2) || row["role"] != "executor" {
		t.Fatal("wrong proposal location", row)
	}
	for _, private := range []string{"上一版", "更新版", "proposal_id", "old_text", "new_text", "preview_id", f.root} {
		if strings.Contains(string(rawJSON(board)), private) {
			t.Fatal("private content on board", private)
		}
	}
	pr, ok := f.invoke("document_proposal", nil)["proposal"].(codeTestArgs)
	if !ok || pr["text"] != next || len(pr["dependencies"].([]any)) != 1 || pr["approved"] != nil || pr["preview_id"] != nil {
		t.Fatal(pr)
	}
	f.reject("document_proposal_discard", codeTestArgs{"proposal_id": "other"})
	a := codeTestArgs{"path": "blue.md", "version": pr["version"], "dependencies": pr["dependencies"], "text": "unreviewed", "proposal_id": pr["proposal_id"], "buffer_revision": "draft"}
	f.reject("document_preview", a)
	a["text"] = pr["text"]
	preview := f.invoke("document_preview", a)
	approveCodeTest(a, preview, "user-accepted")
	a["buffer_revision"] = "other"
	f.reject("document_apply", a)
	f.expect("blue.md", initial)
	a["buffer_revision"] = "draft"
	f.invoke("document_apply", a)
	f.expect("blue.md", next)
	if pending := f.invoke("document_proposal", nil); pending["proposal"] != nil {
		t.Fatal(pending)
	}
}

func TestCodeDocumentProposalDiscardExpiryAndDrift(t *testing.T) {
	f := makeCodeTestProject(t, map[string]string{"target.txt": "text", "app.ts": `import './target.txt'`})
	f.grant()
	g, _ := navigationLoad(f.dir, "proj-a")
	s, err := navigationIndex(f.dir, g)
	if err != nil {
		t.Fatal(err)
	}
	d := f.invoke("document_read", codeTestArgs{"path": "target.txt"})
	deps, err := s.documentDependencies(codeDocumentRequest{Path: "target.txt"})
	if err != nil || len(deps) != 1 {
		t.Fatal(deps, err)
	}
	for i, condition := range []string{"discard", "expired", "drift", "revoked"} {
		a := f.proposed("target.txt", "replacement")
		p, err := queueDocumentProposal(f.dir, &codeProposal{binding: f.binding, path: "target.txt", version: d["version"].(string), old: "text", next: "replacement", origin: condition, deps: deps})
		if err != nil {
			t.Fatal(err)
		}
		if _, err := queueDocumentProposal(f.dir, &codeProposal{origin: "cannot-supersede"}); err == nil {
			t.Fatal("overwrote previous proposal")
		}
		a["proposal_id"] = p.id
		preview := f.invoke("document_preview", a)
		approveCodeTest(a, preview, fmt.Sprintf("check-%d", i))
		switch condition {
		case "discard":
			f.invoke("document_proposal_discard", codeTestArgs{"proposal_id": p.id})
		case "expired":
			codeProposals.Lock()
			p.until = time.Now().Add(-time.Minute)
			codeProposals.Unlock()
			if liveDocumentProposal(f.dir, f.binding) != nil {
				t.Fatal("expired proposal")
			}
		case "drift":
			f.write("app.ts", "changed")
			if got := f.invoke("document_proposal", nil); got["proposal"] != nil || got["stale"] != true {
				t.Fatal(got)
			}
			f.write("app.ts", `import './target.txt'`)
		case "revoked":
			f.binding = f.invoke("restrict_content", nil)["binding"].(string)
			if liveDocumentProposal(f.dir, navigationBinding(g)) != nil {
				t.Fatal("pending on revocation")
			}
		}
		f.reject("document_apply", a)
		f.expect("target.txt", "text")
	}
}
