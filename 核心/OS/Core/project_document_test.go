// AI-CHAIN: code.canvas -> core.rpc | Exercise the real document RPC against disposable projects only. | partners | partners.navigation
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type codeTestArgs = map[string]any

type codeTestProject struct {
	t                  *testing.T
	host               *WorkspaceHost
	dir, root, binding string
}

func makeCodeTestProject(t *testing.T, files map[string]string) *codeTestProject {
	t.Helper()
	return makeCodeAgentProject(t, files, nil)
}

func makeCodeAgentProject(t *testing.T, files map[string]string, handler http.HandlerFunc) *codeTestProject {
	t.Helper()
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, handler)
	h, _ := openCoreLinkHome(t, m.config, dir)
	t.Cleanup(func() { h.Close() })
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	if err := os.MkdirAll(folder, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-a"}]}`), 0600); err != nil {
		t.Fatal(err)
	}
	f := &codeTestProject{t: t, host: h, dir: navigationDir(m.config, "proj-a"), root: t.TempDir()}
	t.Cleanup(func() { clearDocumentProposals(f.dir) })
	for name, text := range files {
		f.write(name, text)
	}
	f.binding = f.invoke("attach", codeTestArgs{"root": f.root})["binding"].(string)
	return f
}

func (f *codeTestProject) write(name, text string) {
	f.t.Helper()
	full := filepath.Join(f.root, name)
	if err := os.MkdirAll(filepath.Dir(full), 0700); err != nil {
		f.t.Fatal(err)
	}
	if err := os.WriteFile(full, []byte(text), 0600); err != nil {
		f.t.Fatal(err)
	}
}

func (f *codeTestProject) expect(name, text string) {
	f.t.Helper()
	b, err := os.ReadFile(filepath.Join(f.root, name))
	if err != nil || string(b) != text {
		f.t.Fatalf("%s got %q: %v", name, b, err)
	}
}

func (f *codeTestProject) grant() {
	f.t.Helper()
	f.binding = f.invoke("allow_content", nil)["binding"].(string)
}

func (f *codeTestProject) call(ctx context.Context, action string, args codeTestArgs) (codeTestArgs, error) {
	payload := codeTestArgs{"action": action, "project_id": "proj-a", "binding": f.binding}
	for name, v := range args {
		payload[name] = v
	}
	out, e := f.host.projectNavigation(ctx, rawJSON(payload))
	if e != nil {
		return nil, e
	}
	var result codeTestArgs
	e = json.Unmarshal(rawJSON(out), &result)
	return result, e
}

func (f *codeTestProject) invoke(action string, args codeTestArgs) codeTestArgs {
	f.t.Helper()
	out, e := f.call(context.Background(), action, args)
	if e != nil {
		f.t.Fatalf("%s: %v", action, e)
	}
	return out
}
func (f *codeTestProject) reject(action string, args codeTestArgs) {
	f.t.Helper()
	if got, e := f.call(context.Background(), action, args); e == nil {
		f.t.Fatalf("unexpected %s success: %v", action, got)
	}
}

func (f *codeTestProject) proposed(name, text string) codeTestArgs {
	f.t.Helper()
	doc := f.invoke("document_read", codeTestArgs{"path": name})
	return codeTestArgs{"path": name, "version": doc["version"], "buffer_revision": "draft-1", "text": text}
}

func approveCodeTest(a, preview codeTestArgs, id string) {
	a["approved"], a["preview_id"], a["request_id"] = true, preview["preview_id"], id
}

func TestCodeDocumentReadGrantAndScope(t *testing.T) {
	f := makeCodeTestProject(t, map[string]string{"src/main.go": "package main\n", "bad.json": "\x00", "secret.txt": "do-not-read", "mixed.txt": "abc\r\nok\n"})
	p := codeTestArgs{"path": "src/main.go"}
	for _, op := range []string{"document_read", "document_list", "document_search", "document_preview", "document_apply"} {
		f.reject(op, p)
	}
	original := f.binding
	f.grant()
	if f.binding == original {
		t.Fatal("grant epoch did not change")
	}
	d := f.invoke("document_read", p)
	if d["text"] != "package main\n" || d["editable"] != true || d["binding"] != f.binding {
		t.Fatal(d)
	}
	f.invoke("document_read", codeTestArgs{"path": "src/main.go", "expected_sha": d["sha256"], "reference": d["reference"]})
	for _, path := range []string{"../src/main.go", "src/../src/main.go", "C:/main.go", "src\\main.go", "src/main.go:ads", "bad.json", "secret.txt", "src", "out.js"} {
		f.reject("document_read", codeTestArgs{"path": path})
	}
	f.reject("document_read", codeTestArgs{"path": "src/main.go", "binding": original})
	f.reject("document_read", codeTestArgs{"path": "src/main.go", "root": f.root})
	f.reject("document_read", codeTestArgs{"path": "src/main.go", "expected_sha": "wrong"})
	f.reject("document_read", codeTestArgs{"path": "src/main.go", "reference": "wrong"})
	mixed := f.invoke("document_read", codeTestArgs{"path": "mixed.txt"})
	if mixed["editable"] != false || mixed["eol"] != "mixed" {
		t.Fatal(mixed)
	}
	f.reject("document_preview", f.proposed("mixed.txt", "edited\n"))
	if _, err := f.call(context.WithValue(context.Background(), conversationCallerKey{}, "model"), "document_read", p); err == nil {
		t.Fatal("model read via desktop")
	}
	c, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := f.call(c, "document_read", p); err == nil {
		t.Fatal("cancelled")
	}
	prior := f.binding
	f.binding = f.invoke("restrict_content", nil)["binding"].(string)
	f.grant()
	f.reject("document_read", codeTestArgs{"path": "src/main.go", "binding": prior})
	f.invoke("detach", nil)
	f.reject("document_read", p)
}

func TestCodeDocumentPreviewApplyAndReplay(t *testing.T) {
	source := "\uFEFF标题😀\r\n原文\r\n\r\n"
	f := makeCodeTestProject(t, map[string]string{"blue.md": source, "active.json": `{"03":{"duplicate":"blue.md"}}`, "boot.ts": `import './active.json'`, "other.md": "not selected"})
	f.grant()
	a := f.proposed("blue.md", "标题😀\n改文\n\n")
	p := f.invoke("document_preview", a)
	f.expect("blue.md", source)
	if got := f.invoke("document_preview", a); got["preview_id"] != p["preview_id"] || got["expires_at"] != p["expires_at"] {
		t.Fatal("unstable preview", got, p)
	}
	diff := p["change"].(codeTestArgs)
	if diff["line"] != float64(2) || diff["before"] != "原文\n" || diff["after"] != "改文\n" {
		t.Fatal(diff)
	}
	if len(p["dependencies"].([]any)) != 2 {
		t.Fatal("expected caller + entry", p)
	}
	approveCodeTest(a, p, "request-1")
	for key, bad := range (codeTestArgs{"text": "other", "version": "old", "buffer_revision": "draft-2", "approved": false, "request_id": "../bad*", "preview_id": "absent"}) {
		old := a[key]
		a[key] = bad
		f.reject("document_apply", a)
		a[key] = old
	}
	if _, err := f.call(context.WithValue(context.Background(), conversationCallerKey{}, "model"), "document_apply", a); err == nil {
		t.Fatal("model commit via desktop")
	}
	f.expect("blue.md", source)
	r := f.invoke("document_apply", a)
	if r["verified"] != true || r["saved"] != true || r["replayed"] != false || r["sha256"] != p["sha256"] {
		t.Fatal(r)
	}
	f.expect("blue.md", "\uFEFF标题😀\r\n改文\r\n\r\n")
	f.expect("other.md", "not selected")
	reread := f.invoke("document_read", codeTestArgs{"path": "blue.md", "expected_sha": r["sha256"]})
	if reread["text"] != a["text"] || reread["version"] != r["version"] || reread["bom"] != true || reread["eol"] != "CRLF" {
		t.Fatal(reread)
	}
	replay := f.invoke("document_apply", a)
	if replay["replayed"] != true || replay["version"] != r["version"] {
		t.Fatal(replay)
	}
	a["text"] = "mismatch"
	f.reject("document_apply", a)
	raw, err := os.ReadFile(filepath.Join(f.dir, "code-save-"+portableHash("request-1")+".json"))
	if err != nil || strings.Contains(string(raw), "改文") || strings.Contains(string(raw), f.root) {
		t.Fatal("receipt contains private data", err)
	}
}

func TestCodeDocumentLostAcknowledgement(t *testing.T) {
	f := makeCodeTestProject(t, map[string]string{"target.ts": "before\n", "other.ts": "other\n"})
	f.grant()
	a := f.proposed("target.ts", "after\n")
	p := f.invoke("document_preview", a)
	approveCodeTest(a, p, "req-lost-reply")
	q := codeTestArgs{"request_id": a["request_id"], "path": a["path"], "expected_sha": p["sha256"]}
	check := func(state string) {
		t.Helper()
		got := f.invoke("document_receipt", q)
		if got["state"] != state || got["verified"] != (state == "current") || got["saved"] != (state == "current") || got["text"] != nil {
			t.Fatal(got)
		}
	}
	check("missing")
	f.expect("target.ts", "before\n")
	r := f.invoke("document_apply", a)
	check("current")
	if v := f.invoke("document_receipt", q); v["version"] != r["version"] || v["request_id"] != a["request_id"] {
		t.Fatal(v)
	}
	f.reject("document_receipt", codeTestArgs{"request_id": a["request_id"], "path": "other.ts", "expected_sha": p["sha256"]})
	f.reject("document_receipt", codeTestArgs{"request_id": a["request_id"], "path": "target.ts", "expected_sha": strings.Repeat("0", 64)})
	f.reject("document_receipt", a)
	file := filepath.Join(f.dir, "code-save-"+portableHash("req-lost-reply")+".json")
	data, err := os.ReadFile(file)
	if err != nil || strings.Contains(string(data), "target.ts") {
		t.Fatal("unsafe or unreadable receipt", err)
	}
	var pending codeDocumentReceipt
	if json.Unmarshal(data, &pending) != nil {
		t.Fatal("invalid receipt")
	}
	pending.Verified = false
	if err = os.WriteFile(file, rawJSON(pending), 0600); err != nil {
		t.Fatal(err)
	}
	check("unconfirmed")
	f.reject("document_apply", a)
	if err = os.WriteFile(file, data, 0600); err != nil {
		t.Fatal(err)
	}
	f.write("target.ts", "later external change\n")
	check("changed")
	f.reject("document_apply", a)
	f.expect("target.ts", "later external change\n")
	f.binding = f.invoke("restrict_content", nil)["binding"].(string)
	f.reject("document_receipt", q)
	f.grant()
	f.reject("document_receipt", q)
}

func TestCodeDocumentRejectsDriftAndRevocation(t *testing.T) {
	f := makeCodeTestProject(t, map[string]string{"target.ts": "target\n", "a.ts": `import './target'`, "entry.ts": `import './a'`, "independent.md": "old"})
	f.grant()
	dep := f.invoke("document_read", codeTestArgs{"path": "independent.md"})
	a := f.proposed("target.ts", "change\n")
	a["dependencies"] = []codeTestArgs{{"path": "independent.md", "sha256": dep["sha256"]}}
	preview := f.invoke("document_preview", a)
	if len(preview["dependencies"].([]any)) != 3 {
		t.Fatal(preview)
	}
	approveCodeTest(a, preview, "request-2")
	for _, path := range []string{"entry.ts", "a.ts", "independent.md", "target.ts"} {
		file := filepath.Join(f.root, path)
		original, err := os.ReadFile(file)
		if err != nil {
			t.Fatal(err)
		}
		f.write(path, "changed")
		f.reject("document_apply", a)
		f.write(path, string(original))
	}
	f.expect("target.ts", "target\n")
	a = f.proposed("target.ts", "change\n")
	preview = f.invoke("document_preview", a)
	approveCodeTest(a, preview, "request-3")
	prior := f.binding
	f.binding = f.invoke("restrict_content", nil)["binding"].(string)
	f.grant()
	a["binding"] = prior
	f.reject("document_apply", a)
	delete(a, "binding")
	f.reject("document_apply", a)
	f.expect("target.ts", "target\n")
}

func TestCodeDocumentSearchAndPagination(t *testing.T) {
	files := map[string]string{}
	for i := 0; i < 65; i++ {
		files[fmt.Sprintf("src/unit%02d.ts", i)] = fmt.Sprintf("export const reader%d = 1\n// 收银台\n", i)
	}
	f := makeCodeTestProject(t, files)
	f.grant()
	for i := 0; i < 10; i++ {
		if f.invoke("status", nil)["pending"] == float64(0) {
			break
		}
		f.invoke("scan", nil)
	}
	page := f.invoke("document_list", codeTestArgs{"query": "UNIT"})
	if page["total"] != float64(65) || len(page["files"].([]any)) != 60 || page["cursor"] == "" {
		t.Fatal("list", page["coverage"])
	}
	last := f.invoke("document_list", codeTestArgs{"query": "unit", "cursor": page["cursor"]})
	if len(last["files"].([]any)) != 5 || last["cursor"] != "" {
		t.Fatal("second page", last)
	}
	f.reject("document_list", codeTestArgs{"query": "src", "cursor": page["cursor"]})
	for _, ranked := range []bool{false, true} {
		p := f.invoke("document_search", codeTestArgs{"query": "收银台", "ranked": ranked})
		if len(p["matches"].([]any)) != 8 || p["cursor"] == "" || len(rawJSON(p)) > 12<<10 {
			t.Fatal("search", p["coverage"])
		}
		m := p["matches"].([]any)[0].(codeTestArgs)
		if m["line"] != float64(2) || !strings.Contains(m["snippet"].(string), "收银台") {
			t.Fatal(m)
		}
		f.invoke("document_read", codeTestArgs{"path": m["path"], "expected_sha": m["sha256"], "reference": m["reference"]})
		f.invoke("document_search", codeTestArgs{"query": "收银台", "ranked": ranked, "cursor": p["cursor"]})
		f.reject("document_search", codeTestArgs{"query": "reader", "ranked": ranked, "cursor": p["cursor"]})
	}
	f.invoke("scan", nil)
	f.reject("document_list", codeTestArgs{"query": "unit", "cursor": page["cursor"]})
}

func TestCodeDocumentCompareDiskDoesNotRebaseAnOldDraft(t *testing.T) {
	f := makeCodeTestProject(t, map[string]string{"file.md": "first\n"})
	f.grant()
	read := codeTestArgs{"path": "file.md"}
	original := f.invoke("document_read", read)
	a := f.proposed("file.md", "user draft\n")
	preview := f.invoke("document_preview", a)
	approveCodeTest(a, preview, "before-external")
	f.write("file.md", "second\n")
	f.reject("document_read", codeTestArgs{"path": "file.md", "expected_sha": original["sha256"]})
	f.reject("document_read", codeTestArgs{"path": "file.md", "reference": original["reference"]})
	newer := f.invoke("document_read", read)
	if newer["text"] != "second\n" || newer["version"] == original["version"] {
		t.Fatal(newer)
	}
	f.reject("document_apply", a)
	f.expect("file.md", "second\n")
	a = f.proposed("file.md", "second\nuser draft\n")
	preview = f.invoke("document_preview", a)
	approveCodeTest(a, preview, "reviewed-merge")
	f.invoke("document_apply", a)
	f.expect("file.md", "second\nuser draft\n")
}

func TestCodeDocumentHardlinkAndExpiry(t *testing.T) {
	f := makeCodeTestProject(t, map[string]string{"a.txt": "private marker", "b.txt": "draft"})
	f.grant()
	if err := os.Link(filepath.Join(f.root, "a.txt"), filepath.Join(f.root, "alias.txt")); err == nil {
		f.reject("document_read", codeTestArgs{"path": "a.txt"})
		p := f.invoke("document_search", codeTestArgs{"query": "marker"})
		if len(p["matches"].([]any)) != 0 {
			t.Fatal("hardlink leaked", p)
		}
	}
	a := f.proposed("b.txt", "replaced")
	p := f.invoke("document_preview", a)
	approveCodeTest(a, p, "expired")
	codeDocumentTickets.Lock()
	for k, ticket := range codeDocumentTickets.byProof {
		if ticket.id == p["preview_id"] {
			ticket.until = time.Now().Add(-time.Second)
			codeDocumentTickets.byProof[k] = ticket
		}
	}
	codeDocumentTickets.Unlock()
	f.reject("document_apply", a)
	f.expect("b.txt", "draft")
}
