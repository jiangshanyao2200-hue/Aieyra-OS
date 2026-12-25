// AI-CHAIN: os.matrix-library -> core.rpc | Host revocation, live projection and restart. | workspace | workspace.library
package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestPortableOuterCalls(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { t.Error("unexpected provider") })
	h, _ := openCoreLinkHome(t, m.config, dir)
	p := &portableRun{host: h, manager: m, scope: "home/test", program: "eyra", who: "Eyra", slot: "desk", open: map[string]bool{}}
	defer p.finish()
	ctx := context.WithValue(WithToolPermissions(context.Background(), []string{"read_file"}), portableKey{}, p)
	direct := ToolCall{ID: "r", Function: FunctionCall{Name: "read_file", Arguments: "{}"}}
	defs, _ := p.definitions(ctx, []ToolDefinition{{Name: "read_file"}})
	// Even after a manual was opened, only a call through the declared
	// toolbox may use the ticket. The model cannot invent read_file.
	if !p.issue("read_file") {
		t.Fatal("opening")
	}
	p.publish([]ToolDefinition{{Name: "use_toolbox"}})
	written := false
	if _, err := ExecuteToolTurn(ctx, nil, nil, Message{ToolCalls: []ToolCall{direct}}, "unlisted", func(string, any) error { written = true; return nil }); err == nil || !strings.Contains(err.Error(), "未在本轮直接声明") || written {
		t.Fatal(err, written)
	}
	inner := ToolCall{ID: "w", Function: FunctionCall{Name: "toolbox", Arguments: `{"action":"call","name":"read_file","arguments":{"path":"local.txt"}}`}}
	if err := p.declared(inner); err != nil {
		t.Fatal(err)
	}
	if r, err := p.unwrap(ctx, inner); err != nil || r.Function.Name != "read_file" {
		t.Fatal(err, r)
	}
	if _, err := p.unwrap(ctx, inner); err == nil {
		t.Fatal("reused ticket")
	}
	p.publish(defs)
	if err := p.declared(direct); err != nil {
		t.Fatal(err)
	}
	for i, on := range []bool{false, true} {
		if _, err := h.portableOffice(ctx, rawJSON(map[string]any{"action": "tool_switch", "revision": i, "name": "read_file", "enabled": on})); err != nil {
			t.Fatal(err)
		}
		if p.declared(direct) == nil {
			t.Fatal("stale direct", on)
		}
	}
	p.publish(defs)
	if err := p.declared(direct); err != nil {
		t.Fatal(err)
	}
	p.publish(nil)
	if p.declared(inner) == nil || p.declared(direct) == nil {
		t.Fatal("text-only turn")
	}
}

func TestPortableManualReceiptBoundary(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected provider") })
	h, _ := openCoreLinkHome(t, m.config, dir)
	p := &portableRun{host: h, manager: m, scope: "home/test", program: "eyra", who: "Eyra", slot: "manual-run"}
	defer p.finish()
	ctx := context.WithValue(WithToolPermissions(context.Background(), []string{"read_file"}), portableKey{}, p)
	def := ToolDefinition{Name: "read_file", Type: "function", Description: "v1"}
	publish := func() string {
		defs, cat := p.definitions(ctx, []ToolDefinition{def})
		p.publish(defs)
		return cat
	}
	cat := publish()
	call := ToolCall{ID: "read", Function: FunctionCall{Name: "toolbox", Arguments: `{"action":"call","name":"read_file","arguments":{"path":"demo"}}`}}
	ok := ToolReceipt{Output: `{"ok":true,"state":"completed"}`}
	consume := func() {
		t.Helper()
		if _, err := p.unwrap(ctx, call); err != nil || p.isOpen(def.Name) {
			t.Fatalf("ticket not consumed: %v", err)
		}
	}
	if !p.issue(def.Name) || publish() != cat {
		t.Fatal("opening a manual changed the catalogue")
	}
	consume()
	stale := call
	stale.ID = "wrong"
	p.received(stale, ok)
	if _, err := p.unwrap(ctx, call); err == nil {
		t.Fatal("missing or unmatched durable receipt renewed the ticket")
	}
	p.received(call, ok)
	if !p.isOpen(def.Name) || publish() != cat {
		t.Fatal("verified read should keep the manual and the same catalogue")
	}
	call.ID = "next"
	consume()
	p.received(call, ToolReceipt{Output: `{"error":{"code":"toolbox_denied"}}`})
	if p.isOpen(def.Name) {
		t.Fatal("permission denial renewed the ticket")
	}
	p.issue(def.Name)
	consume()
	p.closeManual(def.Name)
	p.received(call, ok)
	if p.isOpen(def.Name) {
		t.Fatal("a late receipt undid an explicit close")
	}
	p.issue(def.Name)
	consume()
	for rev, enabled := range []bool{false, true} {
		if _, err := h.portableOffice(ctx, rawJSON(map[string]any{"action": "tool_switch", "revision": rev, "name": "toolbox", "enabled": enabled})); err != nil {
			t.Fatal(err)
		}
	}
	publish()
	p.received(call, ok)
	if p.isOpen(def.Name) {
		t.Fatal("a late receipt revived a revoked generation")
	}
	p.issue(def.Name)
	def.Description = "v2"
	publish()
	if p.isOpen(def.Name) {
		t.Fatal("schema change kept a stale manual")
	}
	p.issue(def.Name)
	p.publish(nil)
	if p.isOpen(def.Name) {
		t.Fatal("a text-only declaration kept a manual")
	}
}

func TestPortableBatchedServiceReceipts(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected provider") })
	h, _ := openCoreLinkHome(t, m.config, dir)
	p := &portableRun{host: h, manager: m, scope: "home/test", program: "eyra", who: "Eyra", slot: "batch"}
	defer p.finish()
	ctx := WithToolbox(context.WithValue(context.Background(), portableKey{}, p), &ToolboxState{}, h.config)
	defs, _ := p.definitions(ctx, nil)
	p.publish(defs)
	open := ToolCall{ID: "o", Function: FunctionCall{Name: "toolbox", Arguments: `{"action":"open","name":"link"}`}}
	read := ToolCall{ID: "first", Function: FunctionCall{Name: "toolbox", Arguments: `{"action":"call","name":"link","arguments":{"action":"list"}}`}}
	next := read
	next.ID = "next"
	turn, err := ExecuteToolTurn(ctx, &PlanEngine{}, nil, Message{ToolCalls: []ToolCall{open, read, next}}, "batch", func(string, any) error { return nil })
	if err != nil || len(turn.Receipts) != 3 {
		t.Fatal(err, len(turn.Receipts))
	}
	for _, r := range turn.Receipts {
		var rec ToolboxResult
		if json.Unmarshal([]byte(r.Output), &rec) != nil || !rec.OK {
			t.Fatal(r.Output)
		}
	}
	_, err = ExecuteToolTurn(ctx, &PlanEngine{}, nil, Message{ToolCalls: []ToolCall{read, next}}, "fail-save", func(event string, _ any) error {
		if event == "tool_progress" {
			return context.Canceled
		}
		return nil
	})
	if err == nil || p.isOpen("link") {
		t.Fatal("a failed durable save resumed the manual")
	}
}

func TestPortableOldPersonalAssignments(t *testing.T) {
	for _, tt := range []struct {
		mode        string
		extra, want []string
	}{
		{"", nil, nil}, {"custom", nil, nil}, {"all", nil, []string{"link", "toolbox", "computer"}}, {"none", []string{"toolbox"}, nil}, {"custom", []string{"toolbox"}, []string{"toolbox"}},
	} {
		c := conversationContact{ToolsMode: tt.mode, ExtraTools: tt.extra}
		row := map[string]any{}
		projectPortableContact(row, c, []string{"read_file"})
		got := personalExtras(c)
		if !slices.Equal(got, tt.want) {
			t.Fatal(tt.mode, got)
		}
		expect := append([]string{"read_file"}, tt.want...)
		if tt.mode == "none" {
			expect = nil
		}
		if !slices.Equal(row["tool_grants"].([]string), expect) {
			t.Fatal(row)
		}
	}
}

func TestPortableLiveDirectory(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) { t.Error("unexpected provider") })
	h, _ := openCoreLinkHome(t, m.config, dir)
	p := &portableRun{host: h, manager: m, scope: "home/test", program: "eyra", who: "Eyra", slot: "desk", open: map[string]bool{}}
	ctx := context.WithValue(WithToolPermissions(context.Background(), []string{"read_file", "grep_search"}), portableKey{}, p)
	defer p.finish()
	get := func(name string) map[string]any {
		t.Helper()
		report, e := h.portableOffice(ctx, rawJSON(map[string]any{"action": "tool_directory"}))
		if e != nil {
			t.Fatal(e)
		}
		for _, row := range report.(map[string]any)["rows"].([]map[string]any) {
			if row["id"] == name {
				return row
			}
		}
		t.Fatal("missing", name)
		return nil
	}
	rev := 0
	change := func(id string, on bool) {
		t.Helper()
		v, e := h.portableOffice(ctx, rawJSON(map[string]any{"action": "tool_switch", "revision": rev, "name": id, "enabled": on}))
		if e != nil {
			t.Fatal(e)
		}
		rev++
		if v.(map[string]any)["revision"] != rev {
			t.Fatal("revision mismatch")
		}
	}
	definitions := []ToolDefinition{{Name: "read_file"}, {Name: "grep_search"}}
	publish := func() { defs, _ := p.definitions(ctx, definitions); p.publish(defs) }
	box := func(action, name string) ToolCall {
		return ToolCall{ID: "q", Function: FunctionCall{Name: "toolbox", Arguments: string(rawJSON(map[string]any{"action": action, "name": name, "arguments": map[string]string{"path": "file"}}))}}
	}
	open := func(id string) {
		t.Helper()
		if r := p.toolbox(ctx, box("open", id)); !r.OK {
			t.Fatal(r)
		}
	}
	publish()
	if get("read_file")["ready"].(bool) {
		t.Fatal("declaration is not admission")
	}
	open("read_file")
	open("link")
	publish()
	p.admitted("link")
	p.admitted("read_file")
	row := get("link")
	if !row["ready"].(bool) || !slices.Equal(row["allowed"].([]string), []string{"Eyra"}) {
		t.Fatal(row)
	}
	last := h.toolControl.currentEpoch()
	publish()
	p.admitted("link")
	if h.toolControl.currentEpoch() != last {
		t.Fatal("unchanged projection creates refresh loop")
	}
	change("toolbox", false)
	row = get("link")
	if !row["enabled"].(bool) || row["ready"].(bool) || len(row["active"].([]string)) != 0 || !slices.Equal(row["blockedBy"].([]string), []string{"toolbox"}) {
		t.Fatal(row)
	}
	if !get("read_file")["ready"].(bool) {
		t.Fatal("direct read lost")
	}
	change("toolbox", true)
	if result := p.toolbox(ctx, box("call", "link")); result.OK || !strings.Contains(result.Error.Message, "open") {
		t.Fatal(result)
	}
	if _, e := p.unwrap(ctx, box("call", "read_file")); e == nil || !strings.Contains(e.Error(), "open") {
		t.Fatal(e)
	}
	open("read_file")
	change("read_file", false)
	change("read_file", true)
	if _, e := p.unwrap(ctx, box("call", "read_file")); e == nil || !strings.Contains(e.Error(), "open") {
		t.Fatal(e)
	}
	publish()
	open("read_file")
	if a, e := p.unwrap(ctx, box("call", "read_file")); e != nil || a.Function.Name != "read_file" {
		t.Fatal(a, e)
	}
	if _, e := p.unwrap(ctx, box("call", "read_file")); e == nil {
		t.Fatal("manual remained after call")
	}
	p.admitted("read_file")
	p.publish([]ToolDefinition{{Name: "grep_search"}})
	publish()
	if get("read_file")["ready"].(bool) {
		t.Fatal("old admission survived removal and redeclaration")
	}
	open("read_file")
	if _, e := h.portableOffice(ctx, rawJSON(map[string]any{"action": "tool_switch", "revision": 1, "name": "read_file", "enabled": false})); e == nil {
		t.Fatal("stale update")
	}
	if !p.isOpen("read_file") {
		t.Fatal("a rejected change revoked a valid manual")
	}
	denied := ToolReceipt{Output: string(rawJSON(execFailure("tool_not_assigned", "denied")))}
	p.received(box("call", "read_file"), denied)
	p.finish()
	row = get("read_file")
	if row["last"].(portableStamp).State != "被拒绝" || row["ready"].(bool) || len(row["active"].([]string)) > 0 {
		t.Fatal(row)
	}
	var restarted toolControl
	if e := restarted.load(h.config); e != nil || restarted.last["read_file"].State != "被拒绝" || len(restarted.active) != 0 || restarted.state.Revision != rev {
		t.Fatal(e, restarted.state, restarted.last)
	}
}

func TestPortableCatalogueAttribution(t *testing.T) {
	for _, c := range []struct{ raw, want string }{
		{`{"ok":false,"error":{"code":"toolbox_denied"}}`, "被拒绝"},
		{`{"ok":true,"command_ok":false}`, "未成功"},
		{`{"ok":true,"state":"completed"}`, "已回执"},
		{`{"status":"failed"}`, "未成功"},
		{`{"state":"cancelled"}`, "已取消"},
		{`{"state":"running"}`, "待核对"},
		{"", "待核对"}, {"{", "待核对"},
	} {
		if got := portableOutcome(c.raw); got != c.want {
			t.Errorf("%s -> %q", c.raw, got)
		}
	}
	var s toolControl
	f := filepath.Join(t.TempDir(), "tool-receipts.json")
	if e := os.WriteFile(f, []byte("partial"), 0600); e != nil {
		t.Fatal(e)
	}
	s.file = filepath.Join(filepath.Dir(f), "tool-permissions.json")
	s.readReceipts(f)
	s.persistReceipts()
	if b, e := os.ReadFile(f); e != nil || string(b) != "partial" || s.warning == "" || !s.preserve {
		t.Fatal("damaged data overwritten", e)
	}
	if _, e := json.Marshal(s.directoryRow(portableCatalogue[0], nil)); e != nil {
		t.Fatal(e)
	}
}
