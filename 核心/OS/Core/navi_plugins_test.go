package CORE

import (
	"context"
	"encoding/json"
	"os"
	"strings"
	"testing"
)

func TestNaviBrowserActivity(t *testing.T) {
	for _, tc := range []struct{ action, output, want string }{
		{"fill", `{"ok":true,"data":{"text":"private-fixture"}}`, "completed"},
		{"close", `{"ok":false,"error":{"message":"private-fixture"}}`, "failed"},
		{"wait_for", `{"ok":true,"data":{"condition_met":false,"wait_timed_out":true}}`, "timed_out"},
		{"private-fixture", `{"ok":false}`, "failed"},
	} {
		call := ToolCall{Function: FunctionCall{Name: "browser", Arguments: `{"action":"` + tc.action + `","description":"private-fixture","value":"private-fixture"}`}}
		cache := newAgentActivityCache()
		cache.put(activityPreview(call, "x", ""))
		cache.result("x", call, tc.output)
		v := cache.items["x"]
		raw, _ := json.Marshal(v)
		if strings.Contains(string(raw), "private-fixture") || v.State != tc.want || tc.action != "private-fixture" && v.Action != tc.action {
			t.Fatalf("unexpected activity %s", raw)
		}
	}
}

func TestNaviObservableArguments(t *testing.T) {
	if data, _, err := browserArguments(`{"action":"network_status","tab_id":"t","revision":"old"}`); err != nil || strings.Contains(string(data), "revision") {
		t.Fatalf("network status belongs to the tab: %s %v", data, err)
	}
	for _, args := range []string{
		`{"action":"open","url":"https://example.org","disposition":"new_tab"}`,
		`{"action":"open","url":"https://example.org","disposition":"reuse"}`,
		`{"action":"handoff","tab_id":"t","reason":"verification"}`,
		`{"action":"inspect","tab_id":"t","revision":"r"}`,
		`{"action":"drag","tab_id":"t","revision":"r","element_id":"a","target_id":"b","x":1,"y":2,"result":"compact"}`,
		`{"action":"type","tab_id":"t","revision":"r","element_id":"a","value":"南","start":0,"end":1}`,
		`{"action":"network_status","tab_id":"t","filter":"errors","offset":1}`,
	} {
		if _, _, err := browserArguments(args); err != nil {
			t.Errorf("%s: %v", args, err)
		}
	}
	for _, args := range []string{
		`{"action":"handoff","tab_id":"t","reason":"auto"}`,
		`{"action":"open","url":"https://example.org","disposition":"new_window"}`,
		`{"action":"close","tab_id":"t"}`,
		`{"action":"handoff","tab_id":"t","reason":"login","user":"secret"}`,
		`{"action":"release","tab_id":"t"}`,
		`{"action":"network_start","tab_id":"t","revision":"r","body":true}`,
		`{"action":"network_status","tab_id":"t","filter":"headers"}`,
		`{"action":"point","tab_id":"t","revision":"r","element_id":"a","x":7}`,
		`{"action":"drag","tab_id":"t","revision":"r","element_id":"a"}`,
		`{"action":"type","tab_id":"t","revision":"r","element_id":"a","value":"abc","end":4}`,
	} {
		if _, _, err := browserArguments(args); err == nil {
			t.Errorf("accepted %s", args)
		}
	}
}

func TestNaviBrowserCandidateArguments(t *testing.T) {
	digest := strings.Repeat("1", 64)
	raw, err := os.ReadFile("../Program/official/browser/service/browser-runtime.cjs")
	if err != nil {
		t.Fatal(err)
	}
	definition := naviToolDefinition()
	encoded, _ := json.Marshal(definition.Parameters)
	for name, fields := range browserFields {
		if !strings.HasPrefix(name, "source_") && !strings.HasPrefix(name, "plugin_") {
			continue
		}
		if !strings.Contains(string(raw), "'"+name+"'") || !strings.Contains(string(encoded), "\""+name+"\"") {
			t.Fatal("missing action", name)
		}
		args := map[string]string{"action": name, "tab_id": "a", "revision": "r"}
		if strings.Contains(fields, "value") {
			args["value"] = digest
			if name == "source_patch" || name == "plugin_create" {
				args["value"] = "{\"id\":\"navi.monthly\"}"
			}
		}
		data, _ := json.Marshal(args)
		if _, _, e := browserArguments(string(data)); e != nil {
			t.Errorf("%s: %v", name, e)
		}
		for _, key := range []string{"owner", "browser_task", "file", "script", "approved", "source_approve"} {
			args[key] = "bad"
			bad, _ := json.Marshal(args)
			if _, _, e := browserArguments(string(bad)); e == nil {
				t.Error("accepted field", name, key)
			}
			delete(args, key)
		}
		for k := range args {
			badArgs := map[string]string{}
			for id, v := range args {
				if id != k {
					badArgs[id] = v
				}
			}
			bad, _ := json.Marshal(badArgs)
			if _, _, e := browserArguments(string(bad)); e == nil {
				t.Error("accepted missing field", name, k)
			}
		}
	}
	for _, action := range []string{"source_approve", "plugin_approve", "source_install", "plugin_install", "terminal", "evaluate"} {
		if strings.Contains(string(encoded), "\""+action+"\"") {
			t.Errorf("unsafe operation exposed %q", action)
		}
	}
	if validateNaviCandidate("plugin_create", strings.Repeat("a", 8200)) == nil || validateNaviCandidate("plugin_trial", "not a digest") == nil {
		t.Fatal("unbounded or invalid input")
	}
}
func TestNaviDevelopmentPromptUpgrade(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	current := NormalizePrompt(runtimePrompt("Program/browser.txt"))
	begin := strings.Index(current, "\n\n定位单个控件时优先 find")
	end := strings.Index(current, "\n\n## 安全与边界")
	if begin < 0 || end <= begin || !strings.Contains(current, "plugin_wait") || !strings.Contains(current, "source_wait") {
		t.Fatal("Navi development instructions missing")
	}
	old := current[:begin] + current[end:]
	start := strings.Index(old, "当 browser 声明 source_read ")
	if start < 0 || !strings.Contains(old[start:], "\n") {
		t.Fatal("Navi sizing instructions missing")
	}
	old = old[:start] + old[start+strings.Index(old[start:], "\n")+1:]
	id := programContactID("browser")
	if currentProgramPrompt(id, old) != current || currentProgramPrompt(id, current) != current {
		t.Fatal("stock Navi prompt did not upgrade idempotently")
	}
	custom := old + "\n我的额外要求"
	if currentProgramPrompt(id, custom) != custom || currentProgramPrompt(programContactID("settings"), old) != old {
		t.Fatal("custom or unrelated prompt replaced")
	}
}

func TestNaviDevelopmentDoesNotRestoreRevokedBrowser(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	ctx := context.WithValue(context.Background(), programAgentContextKey{}, programAgentContext{program: "browser"})
	// Even a requested browser grant needs a live program binding. The
	// positive case exercises a real bound conversation in TestNaviShellOnlyBridge.
	for _, tools := range [][]string{{"browser"}, {"work_computer", "update_plan"}, nil, {"apply_patch", "terminal"}} {
		for _, d := range conversationToolDefinitions(ctx, &Settings{}, tools) {
			if d.Name == "browser" || d.Name == "terminal" || d.Name == "apply_patch" || d.Name == "agents" {
				t.Fatal("grant leaked to unbound session", d.Name)
			}
		}
	}
}
