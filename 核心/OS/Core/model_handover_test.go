package CORE

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
)

func TestPortableHistoryFacts(t *testing.T) {
	h := []Message{
		{Role: RoleUser, Content: "目标保留 A1 v1，不能重扣"},
		{Role: RoleAssistant, Provider: "deepseek", ReasoningContent: "private-reasoning", ResponseID: "old-shard", ToolCalls: []ToolCall{{ID: "secret_id", Function: FunctionCall{Name: "toolbox", Arguments: `{"arguments":{"request_id":"canvas-demo","coord":"A1"}}`}}}},
		{Role: RoleTool, ToolCallID: "secret_id", Name: "toolbox", Content: `{"data":{"request_id":"canvas-demo","state":"unknown","version_id":"v1"}}`},
		{Role: RoleAssistant, Provider: "gpt", Content: "查到待核对", ResponseID: "middle-shard", IncompleteTools: []ToolCall{{ID: "incomplete"}}},
		{Role: RoleUser, Content: "进度？"},
	}
	original := string(rawJSON(h))
	port, changed := switchHistory(h, "deepseek")
	if !changed || string(rawJSON(h)) != original || len(port) != len(h) {
		t.Fatal("changed archive")
	}
	for _, v := range [][]Message{port, switchMinimum(port)} {
		data := string(rawJSON(v))
		for _, k := range []string{"secret_id", "private-reasoning", "old-shard", "middle-shard", "incomplete", "tool_calls", "tool_call_id"} {
			if strings.Contains(data, k) {
				t.Fatal("foreign continuation", k)
			}
		}
		for _, k := range []string{"unknown", "canvas-demo", "A1", "v1", "进度", "不能重扣"} {
			if !strings.Contains(data, k) {
				t.Fatal(k, data)
			}
		}
	}
	if _, changed = switchHistory(h[:3], "deepseek"); changed {
		t.Fatal("same issuer must preserve paired calls")
	}
}

func TestPortableOldOrderKeepsIdentity(t *testing.T) {
	h := []Message{{Role: RoleUser, Content: "保留报价及 A1 参考图"}, {Role: RoleAssistant, Provider: "one"},
		{Role: RoleTool, Name: "toolbox", Content: `{"data":{"request_id":"canvas-w09","source_version_id":"v2","placement_id":"p1","coord":"C2","state":"unknown"}}`}}
	for i := 0; i < 32; i++ {
		h = append(h, Message{Role: RoleAssistant, Provider: "one"}, Message{Role: RoleTool, Name: "toolbox", Content: `{"ok":true}`})
	}
	h = append(h, Message{Role: RoleUser, Content: "查进度"})
	projected, _ := switchHistory(h, "two")
	out := string(rawJSON(switchMinimum(projected)))
	for _, k := range []string{"保留报价", "canvas-w09", "C2", "p1", "查进度", "unknown", "v2"} {
		if !strings.Contains(out, k) {
			t.Fatal(k, out)
		}
	}
}

func TestPortableModelReturn(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	var n atomic.Int32
	ready, release := make(chan struct{}), make(chan struct{})
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		data, _ := io.ReadAll(r.Body)
		body := string(data)
		var b struct {
			Model string
			Tools []struct {
				Name     string
				Function struct{ Name string }
			}
		}
		_ = json.Unmarshal(data, &b)
		i := n.Add(1)
		var names []string
		for _, d := range b.Tools {
			names = append(names, d.Name+d.Function.Name)
		}
		if !strings.Contains(body, "canvas 按坐标") || !strings.Contains(body, "Code 项目观察者") || !strings.Contains(body, "OS 首页公共工具") {
			t.Errorf("missing current tools or project role at request %d", i)
		}
		if !strings.Contains(strings.Join(names, ","), "toolbox") {
			t.Error("no toolbox", i, names)
		}
		if strings.Contains(body, "previous_response_id") {
			t.Error("stale response", i)
		}
		if i == 4 {
			if !strings.Contains(b.Model, "gpt") || !strings.Contains(body, "canvas-test") || strings.Contains(body, "call-open-x") || !strings.Contains(body, "unknown") {
				t.Errorf("incomplete handover %d %s %s", i, b.Model, body[max(0, len(body)-660):])
			}
			fixtureAnswer(w, "return-gpt", "GPT保留事实", nil)
			return
		}
		if !strings.Contains(b.Model, "deepseek") {
			t.Errorf("expected chat %d, got %s", i, b.Model)
		}
		msg := map[string]any{"role": "assistant", "content": "已查询"}
		finish := "stop"
		if i == 1 || i == 2 {
			if i == 1 {
				close(ready)
				select {
				case <-release:
				case <-r.Context().Done():
					return
				}
			}
			id, args := "call-open-x", `{"action":"open","name":"canvas"}`
			if i == 2 {
				id = "call-status-x"
				args = `{"action":"call","name":"canvas","arguments":{"action":"status","request_id":"canvas-test"}}`
			}
			msg["tool_calls"] = []any{map[string]any{"id": id, "type": "function", "function": map[string]any{"name": "toolbox", "arguments": args}}}
			msg["content"] = nil
			finish = "tool_calls"
		}
		if i == 3 && !strings.Contains(body, "unknown") {
			t.Errorf("missing receipt %s", body[max(0, len(body)-440):])
		}
		if i == 5 && (!strings.Contains(body, "GPT保留事实") || strings.Contains(body, "call-open-x") || !strings.Contains(body, "canvas-test")) {
			t.Error("lost middle facts")
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"id": fmt.Sprint("step", i), "model": b.Model, "choices": []any{map[string]any{"index": 0, "message": msg, "finish_reason": finish}}, "usage": map[string]int{"prompt_tokens": 98, "completion_tokens": 17}})
	})
	sessionExperienceModels(t, m)
	s, e := Load(m.config)
	if e != nil {
		t.Fatal(e)
	}
	s.APIProfiles[0].Model = "deepseek-v4-pro"
	s.APIProfiles[0].Protocol = ProtocolChat
	other := s.APIProfiles[0]
	other.ID = "second"
	other.Model = "gpt-5.4"
	other.Protocol = ProtocolResponses
	s.APIProfiles = append(s.APIProfiles, other)
	if e = s.Save(); e != nil {
		t.Fatal(e)
	}
	h, _ := openCoreLinkHome(t, m.config, dir)
	unblocked := false
	defer func() {
		if !unblocked {
			close(release)
		}
	}()
	project := "proj-test"
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	orders := filepath.Join(folder, "projects", project, "orders")
	if e = os.MkdirAll(orders, 0700); e != nil {
		t.Fatal(e)
	}
	if e = os.WriteFile(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-test"}]}`), 0600); e != nil {
		t.Fatal(e)
	}
	owner, _ := canvasOwner(project)
	fixture := rawJSON(map[string]any{"id": "canvas-test", "projectId": project, "state": "unknown", "model": canvasImageModel{ModelID: "image-live-sim"}, "coord": "A1", "owner": owner, "submitted": 1})
	path := filepath.Join(orders, "canvas-test.json")
	if e = os.WriteFile(path, fixture, 0600); e != nil {
		t.Fatal(e)
	}
	open := func() map[string]any {
		return sessionExperienceCall(t, h, map[string]any{"action": "program_open", "program": "workspace", "project_id": project})["session"].(map[string]any)
	}
	session := open()
	id := session["id"].(string)
	c, _ := h.conversationManager()
	model := func(target string) {
		t.Helper()
		r, e := c.Status(c.owner, id)
		if e != nil {
			t.Fatal(e)
		}
		sessionExperienceCall(t, h, map[string]any{"action": "session_model", "id": id, "revision": r.ConversationRevision, "project_id": project, "model_id": target})
		if v := open(); v["model_id"] != target {
			t.Fatal("choice", v)
		}
	}
	send := func(request string) {
		t.Helper()
		sessionExperienceCall(t, h, map[string]any{"action": "send", "id": id, "message": "查 A1，不重新提交", "project_id": project, "request_id": request})
	}
	wait := func() {
		t.Helper()
		r, e := c.Wait(context.Background(), c.owner, id, 17000)
		if e != nil || r.State != "completed" {
			t.Fatal(e, r.State, r.Error, n.Load())
		}
	}
	send("first")
	waitCoreLink(t, "old provider pending", func() bool {
		select {
		case <-ready:
			return true
		default:
			return false
		}
	})
	model("second")
	close(release)
	unblocked = true
	wait()
	send("middle")
	wait()
	model("local-model")
	send("last")
	wait()
	after, _ := os.ReadFile(path)
	if n.Load() != 5 || string(after) != string(fixture) {
		t.Fatal("request replay or extra traffic", n.Load())
	}
	last, _ := c.Status(c.owner, id)
	if len(last.ModelChanges) != 2 || last.switchLabel(3) == "" || last.switchLabel(2) == "" {
		t.Fatalf("model change history %#v", last.ModelChanges)
	}
	if len(last.Usage) != 5 {
		t.Fatalf("missing usage %+v", last.Usage)
	}
	for i, u := range last.Usage {
		if (i == 3) != strings.Contains(u.Model, "gpt") {
			t.Fatalf("wrong usage owner %d %s", i, u.Model)
		}
	}
	profile, _ := c.readContact(programContactID("workspace"))
	if profile.Defaults.ModelID != "" {
		t.Error("changed member model")
	}
}

func TestDisplayedSwitchUsesOnlyConfirmedCompletedGeneration(t *testing.T) {
	record := AgentRecord{ID: "eyra", Generation: 2, State: "completed", ModelChanges: []modelBoundary{{1, "old"}, {2, "gpt-5.4"}}}
	if got := workspaceRecordStatus(record, "next")["model_change"]; got != "gpt-5.4" {
		t.Fatalf("no confirmed boundary for settled body: %v", got)
	}
	for _, state := range []string{"running", "cancelled", "failed", "waiting_user"} {
		record.State = state
		if _, ok := workspaceRecordStatus(record, "next")["model_change"]; ok {
			t.Errorf("unexpected model claim for %s", state)
		}
	}
	record.State = "completed"
	record.Generation++
	if _, ok := workspaceRecordStatus(record, "another")["model_change"]; ok {
		t.Error("reused a previous boundary for the next turn")
	}
}
