// AI-CHAIN: link.canvas -> core.rpc | Exercise the same program host as Sera with Lino's own session. | link | link.lino
package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// The model and the office are loopback fixtures. The program contact, session,
// tool admission, persisted turns and Responses encoder are production code.
type linoStep struct{ name, args, expect string }

func replayLino(t *testing.T, steps []linoStep, messages []string, names []string, prepare func(*WorkspaceHost)) {
	t.Helper()
	root, e := filepath.Abs("..")
	if e != nil {
		t.Fatal(e)
	}
	t.Setenv("AIEYRA_ROOT", root)
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	t.Setenv("AIEYRA_CONFIG_URL", "")
	var calls, queries atomic.Int32
	var session string
	bridge := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		var q struct {
			Action    string
			Session   string `json:"session_id"`
			Arguments struct {
				Action    string
				Arguments struct{ Action, Tool, ID, Phase string }
			}
		}
		if json.NewDecoder(req.Body).Decode(&q) != nil || q.Session == "" || q.Session != session || q.Action != "_desktop" || q.Arguments.Action != "lino_office" || !slices.Contains([]string{"progress", "pulse"}, q.Arguments.Arguments.Action) {
			t.Error("unexpected desktop operation")
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		if a := q.Arguments.Arguments; a.Action == "progress" {
			if !slices.Contains(linoDirect, a.Tool) || len(a.ID) != 12 || !slices.Contains([]string{"start", "done", "failed", "running"}, a.Phase) {
				t.Error("invalid step")
			}
			fmt.Fprint(w, `{"ok":true}`)
			return
		}
		n := queries.Add(1)
		fmt.Fprintf(w, `{"ok":true,"stations":3,"claims":2,"issues":%d,"pending":0}`, n)
	}))
	defer bridge.Close()
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, req *http.Request) {
		i := int(calls.Add(1))
		data, _ := io.ReadAll(req.Body)
		var request struct {
			Tools        []ToolDefinition
			Instructions string
			Input        json.RawMessage
		}
		if json.Unmarshal(data, &request) != nil {
			t.Error("bad wire request")
		}
		var got []string
		for _, d := range request.Tools {
			got = append(got, d.Name)
		}
		if i == 1 {
			t.Logf("first tools=%v, instructions=%d bytes, input=%d bytes", got, len(request.Instructions), len(request.Input))
		}
		if dump := os.Getenv("AIEYRA_LINO_WIRE"); dump != "" {
			// Only the synthetic model input. Never record headers, config or session files.
			sample := map[string]any{"instructions": request.Instructions, "input": request.Input}
			var raw map[string]json.RawMessage
			_ = json.Unmarshal(data, &raw)
			sample["tools"] = raw["tools"]
			if e := os.WriteFile(filepath.Join(dump, fmt.Sprintf("%s-%02d.json", t.Name(), i)), rawJSON(sample), 0600); e != nil {
				t.Error(e)
			}
		}
		id := fmt.Sprintf("lino%d", i)
		if !slices.Equal(got, names) || i > len(steps) {
			t.Errorf("request %d tools=%v, want %v", i, got, names)
			fixtureAnswer(w, id, "unexpected", nil)
			return
		}
		step := steps[i-1]
		if !strings.Contains(string(data), step.expect) {
			t.Errorf("request %d missing %q: %s", i, step.expect, data[max(0, len(data)-440):])
		}
		if step.name == "" {
			fixtureAnswer(w, id, step.args, nil)
			return
		}
		fixtureAnswer(w, id, "", []any{map[string]any{"type": "function_call", "id": "fc_" + id, "call_id": "call_" + id, "name": step.name, "arguments": step.args}})
	})
	sessionExperienceModels(t, m)
	h, _ := openCoreLinkHome(t, m.config, dir)
	if err := h.service.SetCommunityBridge(bridge.URL + "/" + strings.Repeat("b", 64)); err != nil {
		t.Fatal(err)
	}
	if prepare != nil {
		prepare(h)
	}
	ctx := context.Background()
	open := func() string {
		r, err := h.conversationCall(ctx, rawJSON(map[string]any{"action": "program_open", "program": "link"}))
		if err != nil {
			t.Fatal(err)
		}
		return r.(map[string]any)["session"].(map[string]any)["id"].(string)
	}
	session = open()
	cm, _ := h.conversationManager()
	for i, text := range messages {
		if open() != session {
			t.Fatal("program session replaced")
		}
		if _, e := h.conversationCall(ctx, rawJSON(map[string]any{"action": "send", "id": session, "message": text, "request_id": fmt.Sprintf("lino-test-%d", i)})); e != nil {
			t.Fatal(e)
		}
		// Wait caps each observation at 25 seconds. A cold Matrix engine can
		// require more than one observation. Never submit the turn again.
		wait, cancel := context.WithTimeout(ctx, 180*time.Second)
		r, e := cm.Wait(wait, cm.owner, session, 25000)
		for e == nil && activeAgent(r.State) && wait.Err() == nil {
			r, e = cm.Wait(wait, cm.owner, session, 25000)
		}
		cancel()
		if e != nil || activeAgent(r.State) || r.Error != "" || r.Spec.RequestID != "program/link" || r.Spec.ProfileID != programContactID("link") {
			t.Fatalf("turn %d: %v %s %s", i, e, r.State, r.Error)
		}
	}
	if int(calls.Load()) != len(steps) || int(queries.Load()) != min(2, len(messages)) {
		t.Fatalf("model=%d desktop=%d", calls.Load(), queries.Load())
	}
}

var linoExpected = []string{"apply_patch", "grep_search", "link_query", "read_file", "terminal", "toolbox", "verify", "view_image"}

func TestLinoWire(t *testing.T) {
	replayLino(t, []linoStep{
		{"link_query", `{"action":"pulse"}`, "Lino"},
		{"", "三个工位，一个问题", "stations"},
	}, []string{"看看现在有几个工位，有没有问题？"}, linoExpected, nil)
}

func TestLinoLegacyWire(t *testing.T) {
	replayLino(t, []linoStep{
		{"toolbox", `{"action":"open","name":"link"}`, "Lino"},
		{"toolbox", `{"action":"call","name":"link","arguments":{"action":"pulse"}}`, "roster"},
		{"", "三个工位，一个问题", "stations"},
	}, []string{"看看现在有几个工位，有没有问题？"}, linoExpected, nil)
}

// The current office view is read again on a follow-up. A historical exercise
// never supplies project facts. Both model requests and office data are synthetic.
func TestLinoReadCurrentProjectTwice(t *testing.T) {
	replayLino(t, []linoStep{
		{"link_query", `{"action":"pulse"}`, "当前 Link 已移除工位搜索"},
		{"", "目前有一项待核对", "issues\\\":1"},
		{"link_query", `{"action":"pulse"}`, "目前有一项待核对"},
		{"", "现在有两项待核对", "issues\\\":2"},
	}, []string{"项目现在有几个未决项？", "再看一下有变化吗？"}, linoExpected, nil)
}

func TestLinoMissingExercise(t *testing.T) {
	root := t.TempDir()
	for _, name := range linoFixtureFiles() {
		if linoFixturePresent(root) {
			t.Fatalf("incomplete exercise offered without %s", name)
		}
		path := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte("fixture"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	if !linoFixturePresent(root) {
		t.Fatal("complete exercise not detected")
	}
	if err := os.WriteFile(filepath.Join(root, linoProbe), nil, 0600); err != nil {
		t.Fatal(err)
	}
	if linoFixturePresent(root) {
		t.Fatal("empty exercise host offered")
	}
}

func TestLinoVerifySearch(t *testing.T) {
	if os.Getenv("AIEYRA_LINO_NATIVE") != "1" {
		t.Skip("run the isolated AIDEBUG Link probe")
	}
	replayLino(t, []linoStep{
		{"link_query", `{"action":"pulse"}`, "Lino"},
		{"", "三个工位，保留未决项线索", "stations"},
		{"grep_search", `{"query":"if(scroll)"}`, "未决项线索"},
		{"read_file", `{"path":"station-search.mjs","start_line":20,"end_line":36}`, "void 0"},
		{"apply_patch", string(rawJSON(map[string]string{"patch": "*** Begin Patch\n*** Update File: station-search.mjs\n@@\n-    if(scroll)void 0;\n+    if(scroll)target.scrollIntoView({block:'nearest'});\n*** End Patch"})), "if(scroll)void 0"},
		{"verify", `{"check":"link.search"}`, "applied"},
		{"", "独立回放通过，候选未启用", "verified_preview"},
		{"link_query", `{"action":"pulse"}`, "未决项线索"},
		{"", "当前两项", "issues\\\":2"},
	}, []string{"看工位状态", "在历史练习副本里修复并验证搜索问题", "刚才有哪些未决项"}, linoExpected, func(h *WorkspaceHost) {
		t.Setenv("AIEYRA_FOREGROUND_DEMO", h.config)
		t.Setenv("AIEYRA_LINO_SEARCH_REPLAY", "1")
	})
}

func TestLinoReadOnlyQuery(t *testing.T) {
	for _, a := range []string{`{"action":"retire"}`, `{"action":"review"}`, `{"action":"recall","summary":"x"}`, `{"action":"pulse","seat":"x"}`, `{"action":"inbox"}`, `{"action":"pulse","Action":"retire"}`} {
		if _, err := linoQuery(a); err == nil {
			t.Fatalf("accepted %s", a)
		}
	}
	for _, a := range []string{`{"action":"roster"}`, `{"action":"pulse"}`, `{"action":"review","seat":"ext-seat-one"}`, `{"action":"recall","query":"search"}`} {
		if _, err := linoQuery(a); err != nil {
			t.Fatal(err)
		}
	}
}

func TestLinoLeaseAndSwitches(t *testing.T) {
	root, err := filepath.Abs("..")
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("AIEYRA_ROOT", root)
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, nil)
	h, _ := openCoreLinkHome(t, m.config, dir)
	m.linkHome = h
	if err := m.ensureProgramContacts(); err != nil {
		t.Fatal(err)
	}
	id := programContactID("link")
	record := AgentRecord{ID: "lino", Generation: 2, Spec: AgentSpec{ProfileID: id, Kind: "conversation", RequestID: "program/link"}}
	ctx := m.portableContext(m.withProgramAgent(context.Background(), record), record)
	p := portable(ctx)
	if p == nil {
		t.Fatal("missing portable role")
	}
	defer p.finish()
	ctx, finish := withLinoTask(ctx)
	defer finish()
	defs, _ := p.definitions(ctx, nil)
	_, _, defs = p.linoRequest(ctx, nil, nil, defs)
	p.publish(defs)
	for _, name := range linoExpected {
		if name != "toolbox" && !toolAllowed(ctx, name) {
			t.Fatal("missing grant", name)
		}
	}
	for _, name := range []string{"write_stdin", "exec_command", "work_computer", "browser", "edit_file", "settings", "agents"} {
		if toolAllowed(ctx, name) {
			t.Fatal("unexpected authority", name)
		}
	}
	other := record
	other.Generation++
	if toolAllowed(m.withProgramAgent(ctx, other), "read_file") || toolAllowed(context.Background(), "link_query") {
		t.Fatal("stale or absent binding")
	}
	call := executionCall("read_file", map[string]any{"path": linoUnit})
	if err := p.declared(call); err != nil {
		t.Fatal(err)
	}
	if err := p.validate(ctx, "read_file"); err == nil {
		t.Fatal("inactive generation admitted")
	}
	s := &h.toolControl
	s.mu.Lock()
	s.changedLocked("browser")
	s.mu.Unlock()
	if !toolAllowed(ctx, "read_file") {
		t.Fatal("unrelated switch revoked the lease")
	}
	task := ctx.Value(linoRunKey{}).(*linoTask)
	if err := task.prepare(m.config); err != nil {
		t.Fatal(err)
	}
	path := task.root
	for _, on := range []bool{false, true} {
		if _, err := h.portableOffice(ctx, rawJSON(map[string]any{"action": "tool_switch", "name": "link", "enabled": on, "revision": s.state.Revision})); err != nil {
			t.Fatal(err)
		}
		if toolAllowed(ctx, "read_file") || p.declared(call) == nil {
			t.Fatal("stale lease restored", on)
		}
	}
	finish()
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("copy survived cancellation", err)
	}
}

func TestLinoCopyAndEvidence(t *testing.T) {
	root, err := filepath.Abs("..")
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("AIEYRA_ROOT", root)
	task := &linoTask{scope: matrixToken(), lease: context.Background()}
	defer task.close()
	if err := task.prepare(""); err != nil {
		t.Fatal(err)
	}
	work := filepath.Join(task.root, "work")
	for _, path := range []string{"../office.db", "/tmp/other", "..\\settings.json", "./station-search.mjs", "index.html", "link.css"} {
		for _, name := range []string{"read_file", "grep_search"} {
			if _, err := linoFile(task.lease, work, executionCall(name, map[string]any{"path": path})); err == nil {
				t.Fatal("read outside", path)
			}
		}
	}
	for _, body := range []string{"*** Add File: a.js\n+x", "*** Update File: ../other\n@@\n-x\n+y", "*** Update File: " + linoUnit + "\n*** Move to: other.js\n@@\n-a\n+b", "*** Update File: " + linoUnit + "\n@@\n-x\n+y\n*** Delete File: index.html"} {
		if _, err := linoPatch(string(rawJSON(map[string]string{"patch": "*** Begin Patch\n" + body + "\n*** End Patch"}))); err == nil {
			t.Fatal("unsafe patch", body)
		}
	}
	shell := shellTestManager(t)
	dir := filepath.Join(task.root, "checked")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	shot, err := os.ReadFile(imageFixture(t, shell))
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "candidate.png"), shot, 0600); err != nil {
		t.Fatal(err)
	}
	view := func(path string) (any, *ToolReceipt, error) {
		r := new(ToolReceipt)
		value, e := task.viewEvidence(WithToolImages(task.lease, true), shell, executionCall("view_image", ImageRequest{Path: path}), r)
		return value, r, e
	}
	if _, _, err := view("candidate.png"); err == nil {
		t.Fatal("unchecked image")
	}
	task.report = &linoReport{ID: "current", Candidate: task.candidate}
	if _, _, err := view("../fixture.png"); err == nil {
		t.Fatal("outside image")
	}
	got, r, err := view("candidate.png")
	if err != nil || !got.(ImageResult).OK || got.(ImageResult).Path != "candidate.png" || len(r.Images) != 1 {
		t.Fatal("image", got, err)
	}
	if _, err = task.verify(task.lease, nil, shell, `{"report_id":"stale"}`); err == nil {
		t.Fatal("stale proof")
	}
	if _, err = task.verify(task.lease, nil, shell, `{"report_id":"current"}`); err != nil {
		t.Fatal(err)
	}
	task.created = time.Now().Add(-16 * time.Minute)
	if task.prepare("") != errLinoConflict {
		t.Fatal("expired copy")
	}
	task.created = time.Now()
	if err = os.WriteFile(filepath.Join(work, linoUnit), []byte("concurrent edit"), 0600); err != nil {
		t.Fatal(err)
	}
	if task.prepare("") != errLinoConflict {
		t.Fatal("overwrote concurrent edit")
	}
}

func TestLinoTerminalWire(t *testing.T) {
	if os.Getenv("AIEYRA_LINO_MATRIX") != "1" {
		t.Skip("requires local Matrix engine")
	}
	root, err := filepath.Abs("..")
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("AIEYRA_RESOURCE_ROOT", root)
	base := matrixBaseFile()
	if err := verifyMatrixBase(base); err != nil {
		t.Fatal("matrix test base", err)
	}
	replayLino(t, []linoStep{
		{"link_query", `{"action":"pulse"}`, "Lino"},
		{"terminal", `{"action":"exec","cmd":"grep -q scrollIntoView station-search.mjs && echo snapshot-$(id -u)","yield_time_ms":8000}`, "stations"},
		{"", "读到搜索副本", "snapshot-65534"},
	}, []string{"查看工位和终端副本"}, linoExpected, func(h *WorkspaceHost) {
		for _, w := range h.workspaces {
			if !w.coreLinkRegistered.Load() {
				continue
			}
			pc, err := w.computer()
			if err != nil {
				t.Fatal(err)
			}
			pc.base = base
			if len(pc.state.Images) != 0 {
				t.Fatal("expected a fresh profile")
			}
			t.Cleanup(func() {
				pc.mu.Lock()
				defer pc.mu.Unlock()
				if id := pc.state.Images["local"]; id != "" {
					ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
					defer cancel()
					e, err := linoEngine(ctx, pc, "local")
					if err != nil {
						t.Error(err)
						return
					}
					if owned, err := matrixImageIdentity(ctx, e, id); err != nil || !owned {
						t.Error("temporary image ownership", err)
						return
					}
					if _, err = e.run(ctx, matrixShort, "image", "rm", id); err != nil {
						t.Error(err)
					}
				}
			})
			return
		}
		t.Fatal("no OS workspace")
	})
}

func TestLinoTerminal(t *testing.T) {
	if os.Getenv("AIEYRA_LINO_MATRIX") != "1" {
		t.Skip("requires local Matrix engine")
	}
	root, err := filepath.Abs("..")
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("AIEYRA_ROOT", root)
	t.Setenv("AIEYRA_RESOURCE_ROOT", root)
	t.Setenv("LINO_LOCAL_ONLY", "never-import-this-marker")
	_, dir := matrixTestManager(t, nil)
	pc, err := newMatrixComputer(filepath.Join(dir, "config.json"), filepath.Join(dir, "matrix"))
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 180*time.Second)
	defer cancel()
	defer pc.close()
	e, err := linoEngine(ctx, pc, "local")
	if err != nil {
		t.Fatal("local engine", err)
	}
	t.Cleanup(func() {
		if id := pc.state.Images["local"]; id != "" {
			ok, err := matrixImageIdentity(context.Background(), e, id)
			if !ok || err != nil {
				t.Error("temporary image ownership", err)
				return
			}
			if _, err = e.run(context.Background(), matrixShort, "image", "rm", id); err != nil {
				t.Error(err)
			}
		}
	})
	if _, err = pc.baseImage(ctx, e, "local"); err != nil {
		t.Fatal("base import", err)
	}
	task := &linoTask{scope: matrixToken()}
	defer task.close()
	if err := task.prepare(pc.config); err != nil {
		t.Fatal(err)
	}
	call := func(args map[string]any) ShellResult {
		out, err := task.terminal.invoke(ctx, pc, task.root, ToolCall{ID: matrixToken(), Function: FunctionCall{Name: "terminal", Arguments: string(rawJSON(args))}})
		if err != nil {
			t.Fatal(err)
		}
		if out.Error != nil {
			t.Log(out.Error.Code, out.Error.Message)
		}
		return out
	}
	r := call(map[string]any{"action": "exec", "cmd": `set -e
test -z "$LINO_LOCAL_ONLY"
test ! -e /var/run/docker.sock
test ! -e /mnt/c
test "$(id -u)" = 65534
test ! -w /etc
test ! -e /sys/class/net/eth0
grep -q 'scrollIntoView' station-search.mjs
echo isolated-copy
read line
echo "received-$line"`, "yield_time_ms": 1200})
	if !r.Pending() || r.SessionID <= 0 {
		t.Fatal("pending", r.State, r.Output)
	}
	id := r.SessionID
	r = call(map[string]any{"action": "input", "session_id": id, "chars": "verified\n", "yield_time_ms": 6000})
	if r.Pending() {
		r = call(map[string]any{"action": "wait", "session_id": id, "yield_time_ms": 6000})
	}
	if !r.OK || r.ExitCode == nil || *r.ExitCode != 0 {
		t.Fatal("input", r.State, r.Output)
	}
	r = call(map[string]any{"action": "read", "session_id": id, "offset": 0})
	if !strings.Contains(r.Output, "isolated-copy") || !strings.Contains(r.Output, "received-verified") {
		t.Fatal("read", r.State, r.Output)
	}
	if task.terminal.guest.Container != "" {
		t.Fatal("guest survived completion")
	}
	r = call(map[string]any{"action": "exec", "cmd": "sleep 60 & wait", "yield_time_ms": 0})
	if !r.Pending() {
		t.Fatal("second exec", r.State)
	}
	guest := task.terminal.guest
	r = call(map[string]any{"action": "stop", "session_id": r.SessionID})
	if task.terminal.guest.Container != "" {
		t.Fatal("stop did not release guest")
	}
	ids, err := e.run(ctx, matrixShort, "ps", "-aq", "--filter", "label="+matrixOwnerLabel+"="+guest.Owner)
	if err != nil || ids != "" {
		t.Fatal("unreaped child processes", err)
	}
	if r := call(map[string]any{"action": "exec", "cmd": "pwd", "workdir": ".."}); r.OK {
		t.Fatal("outside workdir")
	}
	if r := call(map[string]any{"action": "exec", "cmd": "pwd", "env": map[string]string{"HOME": "."}}); r.OK {
		t.Fatal("environment override")
	}
	if r := call(map[string]any{"action": "read", "session_id": 1}); r.OK {
		t.Fatal("foreign process")
	}
}
