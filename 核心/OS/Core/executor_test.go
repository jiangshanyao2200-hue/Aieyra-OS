package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
)

func TestExecutorDispatchInShellStage(t *testing.T) { verifyExecutorDispatch(t, nil) }

// Optional probe supplies validated fixture arguments only. The executor's
// provider is always the in-process HTTP stub and can only return a fixed echo.
func verifyExecutorDispatch(t *testing.T, probe func(map[string]any) (ToolCall, error)) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true})
	const marker = "AIEYRA_EXECUTOR_TERMINAL_OK"
	var commands, dispatches atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Instructions string
			Tools        []ToolDefinition
			Input        []struct {
				CallID  string `json:"call_id"`
				Type    string
				Output  string
				Content json.RawMessage
			}
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		hasTool := func(name string) bool {
			for _, tool := range body.Tools {
				if tool.Name == name {
					return true
				}
			}
			return false
		}
		output := func(id string) string {
			for _, item := range body.Input {
				if item.CallID == id && item.Type == "function_call_output" {
					return item.Output
				}
			}
			return ""
		}
		call := func(id, name string, args map[string]any) {
			data := string(rawJSON(args))
			if probe != nil && name == "delegate_task" {
				c, err := probe(args)
				if err != nil {
					t.Errorf("dispatch fixture: %v", err)
					fixtureAnswer(w, "probe-failed", "执行者已完成", nil)
					return
				}
				data = c.Function.Arguments
			}
			fixtureAnswer(w, id, "", []any{map[string]any{
				"type": "function_call", "id": "fc_" + id, "call_id": id,
				"name": name, "arguments": data,
			}})
		}
		executor := strings.Contains(body.Instructions, "你是 Aieyra OS 的执行者")
		for _, item := range body.Input {
			executor = executor || strings.Contains(string(item.Content), "你是 Aieyra OS 的执行者")
		}
		if executor {
			if !hasTool("terminal") || !hasTool("edit_file") || hasTool("delegate_task") {
				t.Error("executor did not get its coding tools or inherited dispatch")
			}
			if text := output("executor-terminal"); text != "" {
				if !strings.Contains(text, marker) {
					t.Error("executor did not receive the terminal receipt")
				}
				fixtureAnswer(w, "executor-answer", marker, nil)
				return
			}
			commands.Add(1)
			call("executor-terminal", "terminal", map[string]any{"action": "exec", "cmd": "echo " + marker, "description": "Read executor fixture"})
			return
		}
		if result := output("executor-result"); result != "" {
			if !strings.Contains(result, marker) {
				t.Error("Matrix did not receive the executor's result")
			}
			fixtureAnswer(w, "matrix-answer", "执行者已完成", nil)
			return
		}
		if sent := output("executor-send"); sent != "" {
			var receipt struct{ Data struct{ Generation int } }
			if err := json.Unmarshal([]byte(sent), &receipt); err != nil || receipt.Data.Generation < 1 {
				t.Errorf("invalid executor assignment receipt: %.400s", sent)
				fixtureAnswer(w, "matrix-failed", "派单失败", nil)
				return
			}
			call("executor-result", "delegate_task", map[string]any{
				"action": "program_result", "program": "executor", "generation": receipt.Data.Generation, "timeout_ms": 8000,
			})
			return
		}
		if !hasTool("delegate_task") {
			fixtureAnswer(w, "probe-ready", "ready", nil)
			return
		}
		if hasTool("terminal") || hasTool("use_terminal") || hasTool("apply_patch") || hasTool("edit_file") || !hasTool("read_file") {
			t.Error("research home must inspect and delegate changes")
		}
		dispatches.Add(1)
		call("executor-send", "delegate_task", map[string]any{
			"action": "program_send", "program": "executor", "request_id": "test-executor-dispatch",
			"reason": "用户要求核对独立执行链路", "message": "Run the fixture command and report the real output.",
		})
	})
	h, home := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	callProgram := func(action string) (any, error) {
		return h.conversationCall(context.Background(), rawJSON(map[string]any{"action": action, "program": "executor"}))
	}
	initial, err := callProgram("program_open")
	if err != nil {
		t.Fatal(err)
	}
	program, ok := initial.(map[string]any)["session"].(map[string]any)
	if !ok {
		t.Fatalf("executor session was not created: %v", initial)
	}
	if _, err := home.Send("executor-task", "把这个编程核验交给执行者"); err != nil {
		t.Fatal(err)
	}
	waitCoreLink(t, "Matrix did not finish the executor assignment", func() bool {
		home.mu.Lock()
		defer home.mu.Unlock()
		for _, message := range home.state.Messages {
			if strings.Contains(message.Text, "执行者已完成") {
				return true
			}
		}
		return false
	})
	result, err := callProgram("program")
	if err != nil {
		t.Fatal(err)
	}
	finished := result.(map[string]any)["session"].(map[string]any)
	if finished["id"] != program["id"] || finished["state"] != "completed" || dispatches.Load() != 1 || commands.Load() != 1 {
		t.Fatalf("executor took the wrong path: state=%v dispatches=%d commands=%d", finished["state"], dispatches.Load(), commands.Load())
	}
}
