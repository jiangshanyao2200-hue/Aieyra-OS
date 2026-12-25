package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"path/filepath"
	"strings"
	"testing"
)

func TestOperationsSetupServer(t *testing.T) {
	cfg := filepath.Join(t.TempDir(), "config.json")
	rev := 0
	invoke := func(action string, extra map[string]any, desktop, pass bool) map[string]any {
		t.Helper()
		req := map[string]any{"action": action, "project_id": "new-api", "revision": rev}
		for k, v := range extra {
			req[k] = v
		}
		out, e := operationsCanvas(context.Background(), cfg, rawJSON(req), desktop, func() error { return nil })
		if (e == nil) != pass {
			t.Fatalf("%s got %v", action, e)
		}
		if !pass {
			return nil
		}
		r := out.(map[string]any)
		if action != "read" {
			rev++
		}
		if r["board"].(*opsBoard).Revision != rev {
			t.Fatal("revision mismatch")
		}
		if !desktop && strings.Contains(string(rawJSON(r)), "opaque-host") {
			t.Fatal("exposed host identity")
		}
		return r
	}
	read := func() opsProject {
		return invoke("read", map[string]any{"revision": -1}, true, true)["board"].(*opsBoard).Projects[0]
	}
	invoke("bind_server", map[string]any{"server": "opaque-host"}, false, false)
	for i := 0; i < 2; i++ {
		r := invoke("setup_server", nil, false, true)
		if r["pending"] != "attach" || r["requires_user"] != true || r["widget_id"] != "host" {
			t.Fatal(r)
		}
		p := read()
		if len(p.Widgets) != 7 || p.Bound || p.Sample != nil {
			t.Fatal(p)
		}
	}
	invoke("resolve_action", map[string]any{"action_id": "attach", "widget_id": "host"}, false, false)
	invoke("resolve_action", map[string]any{"action_id": "attach", "widget_id": "host"}, true, true)
	r := invoke("run_action", map[string]any{"action_id": "sample", "widget_id": "host"}, false, true)
	if r["pending"] != "attach" {
		t.Fatal(r)
	}
	invoke("bind_server", map[string]any{"server": "opaque-host"}, true, true)
	if read().Widgets[1].Pending != nil {
		t.Fatal("orphan pending request")
	}
	if invoke("setup_server", nil, false, true)["pending"] != "sample" {
		t.Fatal("no pending sample")
	}
	sample := map[string]any{"server": "opaque-host", "sample": opsSample{At: 123}}
	invoke("sample", sample, true, false)
	cpu := 0.0
	sample["sample"] = opsSample{At: 125, CPU: &cpu}
	invoke("sample", sample, false, false)
	invoke("sample", sample, true, true)
	invoke("sample", sample, true, false)
	p := read()
	if p.Widgets[1].Pending != nil || len(p.History) != 1 || *p.History[0].CPU != 0 {
		t.Fatal("missing zero or stale pending")
	}
	for i := 126; i < 180; i++ {
		if e := p.recordSample(&opsSample{At: int64(i), CPU: &cpu}); e != nil {
			t.Fatal(e)
		}
	}
	if e := p.checkSamples(); e != nil || len(p.History) != 48 {
		t.Fatal(e)
	}
	invoke("bind_server", map[string]any{"server": "other"}, true, true)
	if p := read(); p.Sample != nil || len(p.History) > 0 {
		t.Fatal("cross-server leakage")
	}
}
func TestOperationsReceiptKeepsOnlyVerbAndStatus(t *testing.T) {
	c := newAgentActivityCache()
	var call ToolCall
	call.ID = "test"
	call.Function.Name = "operations_canvas"
	call.Function.Arguments = `{"action":"setup_server","name":"private-value","project_id":"private-value"}`
	c.result("test", call, `{"ok":true,"state":"completed","data":{"pending":"attach","private":"private-value"}}`)
	got := c.items["test"]
	b, _ := json.Marshal(got)
	if strings.Contains(string(b), "private-value") || got.Action != "setup_server" || !strings.Contains(string(got.Preview), "attach") {
		t.Fatalf("bad activity %+v", got)
	}
	c.result("fault", call, `{"ok":false,"error":{"message":"private-value"}}`)
	if v := c.items["fault"]; v.State != "failed" || strings.Contains(fmt.Sprint(v), "private-value") {
		t.Fatal(v)
	}
}
