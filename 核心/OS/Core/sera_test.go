package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/platform"
)

// Use a local model transcript and real OS settings RPC. The last turn must
// contain a service receipt, not just a declaration that Sera saw a toolbox.
func TestSeraPortableSettingsHost(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	root, err := filepath.Abs("..")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = os.Stat(platform.ElectronPath(root)); err != nil {
		t.Skip("Electron runtime missing")
	}
	t.Setenv("AIEYRA_CONFIG_URL", "")
	var turns atomic.Int32
	command := "cat sample.txt"
	if runtime.GOOS == "windows" {
		command = "Get-Content -LiteralPath sample.txt"
	}
	steps := []struct{ tool, args string }{
		{"toolbox", `{"action":"open","name":"settings"}`},
		{"toolbox", `{"action":"call","name":"settings","arguments":{"action":"overview"}}`},
		{"toolbox", `{"action":"open","name":"settings"}`},
		{"toolbox", `{"action":"call","name":"settings","arguments":{"action":"inspect","scope":"interface"}}`},
		{"glob_files", `{"pattern":"*.txt"}`},
		{"grep_search", `{"query":"sera-before"}`},
		{"read_file", `{"path":"sample.txt"}`},
		{"edit_file", `{"path":"sample.txt","old_string":"sera-before","new_string":"sera-after"}`},
		{"terminal", string(rawJSON(map[string]any{"action": "exec", "cmd": command, "yield_time_ms": 8000}))},
	}
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, req *http.Request) {
		i := int(turns.Add(1))
		data, _ := io.ReadAll(req.Body)
		id := fmt.Sprintf("sera%d", i)
		var request struct{ Tools []ToolDefinition }
		_ = json.Unmarshal(data, &request)
		var names []string
		for _, d := range request.Tools {
			names = append(names, d.Name)
		}
		if strings.Contains(string(data), "纯聊天模式回应") || strings.Contains(string(data), "不具备工具") {
			t.Error("obsolete chat prompt sent with settings")
		}
		if i <= len(steps) {
			for _, unwanted := range []string{"agents", "core_link", "center_delegate", "members"} {
				if slices.Contains(names, unwanted) {
					t.Error("unexpected delegation", unwanted)
				}
			}
			if !slices.Contains(names, steps[i-1].tool) || !slices.Contains(names, "apply_patch") || !slices.Contains(names, "update_plan") || !slices.Contains(names, "work_computer") {
				t.Error("missing Sera tools", names)
				fixtureAnswer(w, id, "missing", nil)
				return
			}
			fixtureAnswer(w, id, "", []any{map[string]any{"type": "function_call", "id": "fc_" + id, "call_id": "call_" + id, "name": steps[i-1].tool, "arguments": steps[i-1].args}})
			return
		}
		if !strings.Contains(string(data), "sera-after:proof") {
			t.Errorf("terminal did not read back edited file: %s", data[max(0, len(data)-660):])
		}
		if !strings.Contains(string(data), "zoom") || !strings.Contains(string(data), "pending_observation") {
			t.Errorf("no settings readback: %s", data[max(0, len(data)-620):])
		}
		fixtureAnswer(w, id, "ok", nil)
	})
	sessionExperienceModels(t, m)
	h, _ := openCoreLinkHome(t, m.config, dir)
	h.service.mu.Lock()
	h.service.root = root
	h.service.endpoint = ""
	h.service.mu.Unlock()
	ctx := context.Background()
	open, e := h.conversationCall(ctx, rawJSON(map[string]any{"action": "program_open", "program": "settings"}))
	if e != nil {
		t.Fatal(e)
	}
	record, ok := open.(map[string]any)["session"].(map[string]any)
	if !ok {
		t.Fatal("missing Sera session")
	}
	id := record["id"].(string)
	cm, _ := h.conversationManager()
	opened, e := cm.Status(cm.owner, id)
	if e != nil {
		t.Fatal(e)
	}
	rel, e := filepath.Rel(dir, opened.Spec.Workdir)
	if e != nil || !filepath.IsLocal(rel) || opened.Spec.RequestID != "program/settings" {
		t.Fatal("unexpected Sera binding", e, rel)
	}
	file := filepath.Join(opened.Spec.Workdir, "sample.txt")
	if err := os.WriteFile(file, []byte("sera-before:proof\n"), 0600); err != nil {
		t.Fatal(err)
	}
	_, e = h.conversationCall(ctx, rawJSON(map[string]any{"action": "send", "id": id, "message": "inspect zoom", "request_id": "sera-settings-test"}))
	if e != nil {
		t.Fatal(e)
	}
	r, e := cm.Wait(ctx, cm.owner, id, 45000)
	if e != nil || activeAgent(r.State) || r.Error != "" || int(turns.Load()) != len(steps)+1 {
		t.Fatalf("%v %s %s turns=%d", e, r.State, r.Error, turns.Load())
	}
	if data, e := os.ReadFile(file); e != nil || strings.TrimSpace(string(data)) != "sera-after:proof" {
		t.Fatal("edit not committed", e, string(data))
	}
	second, err := h.conversationCall(ctx, rawJSON(map[string]any{"action": "program_open", "program": "settings"}))
	if err != nil || second.(map[string]any)["session"].(map[string]any)["id"] != id {
		t.Fatal("duplicate settings agent", err)
	}
}
func TestSeraReplacesOnlyStockPrompts(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	id := programContactID("settings")
	old := "你是 Sera，负责设置。以纯聊天模式回应；不具备工具，不声称已经查看、修改或执行操作。"
	if text := currentProgramPrompt(id, old); !strings.Contains(text, "settings") {
		t.Error("missing current settings manual")
	}
	if text := currentProgramPrompt(id, old+"（自定义）"); text != old+"（自定义）" {
		t.Fatal("replaced a personal prompt")
	}
}
func TestSeraGrantIsScoped(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	for _, v := range []struct {
		program, mode string
		want          bool
	}{{"settings", "", true}, {"settings", "none", false}, {"link", "", false}, {"executor", "", false}, {"", "all", false}} {
		row := map[string]any{}
		projectPortableContact(row, conversationContact{Program: v.program, ToolsMode: v.mode}, nil)
		if got := slices.Contains(row["tool_grants"].([]string), "settings"); got != v.want {
			t.Fatal(v, row)
		}
	}
	if _, e := (&portableRun{program: "settings"}).sera(context.Background(), rawJSON(map[string]any{"action": "overview"})); e == nil {
		t.Fatal("unbound caller")
	}
}
