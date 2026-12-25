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

// Real Core session lifecycle and both HTTP codecs, using temporary data and
// a loopback model. Each run has one existing paid order. No image endpoint.
func TestPortableTightWindowReopensOriginal(t *testing.T) {
	for _, other := range []bool{false, true} {
		target := "same-issuer"
		if other {
			target = "new-issuer"
		}
		t.Run(target, func(t *testing.T) { portableTightWindow(t, other) })
	}
}
func portableTightWindow(t *testing.T, other bool) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	const project = "proj-ah"
	const window = 32768
	const large = "LONG_TEXT_CANARY_"
	var seen atomic.Int32
	var requestLength atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		body := string(raw)
		i := seen.Add(1)
		if i > 6 {
			t.Error("unexpected extra request", i)
			w.WriteHeader(400)
			return
		}
		if !strings.Contains(body, "canvas 按坐标") || !strings.Contains(body, "Code 项目观察者") || !strings.Contains(body, "OS 首页公共工具") {
			t.Errorf("missing current tools or project role at request %d", i)
		}
		inResponses := strings.Contains(body, `"model":"gpt-5.4"`)
		if inResponses != ((i == 4 || i == 5) && other) {
			t.Errorf("issuer at request %d, gpt=%v", i, inResponses)
		}
		if strings.Contains(body, "previous_response_id") {
			t.Error("stale continuation")
		}
		text := "任务已核对"
		if i == 3 {
			if !strings.Contains(body, "canvas-wait") || !strings.Contains(body, "unknown") {
				t.Error("no order on first leg")
			}
			text = large + strings.Repeat("这是较长的已完成历史。", 4200)
		}
		if i == 4 || i == 5 {
			requestLength.Store(int32(len(raw)))
			for _, token := range []string{"AD_HALFTONE_17", "务必保留海报原版", "canvas-wait", "unknown", "proj-ah", "art-4", "pl-9", "v23", "-B-2", "继续查看进度", "过往用户目标摘录"} {
				if !strings.Contains(body, token) {
					t.Errorf("missing on wire %q", token)
				}
			}
			for _, old := range []string{"call-open-by-id", "call-lookup-by-id", large, "PRIVATE_FIELD"} {
				if strings.Contains(body, old) {
					t.Error("leaked old continuation or unbounded content", old)
				}
			}
			text = "NARROW_CONFIRMED"
			if other {
				fixtureAnswer(w, "narrow-reply", text, nil)
				return
			}
		}
		if i == 6 {
			if !strings.Contains(body, large) || !strings.Contains(body, "NARROW_CONFIRMED") || !strings.Contains(body, "canvas-wait") {
				t.Error("wider model did not recover complete original")
			}
		}
		finish := "stop"
		msg := map[string]any{"role": "assistant", "content": text}
		if i <= 2 {
			id, args := "call-open-by-id", `{"action":"open","name":"canvas"}`
			if i == 2 {
				id, args = "call-lookup-by-id", `{"action":"call","name":"canvas","arguments":{"action":"status","request_id":"canvas-wait"}}`
			}
			msg["content"] = nil
			msg["tool_calls"] = []any{map[string]any{"id": id, "type": "function", "function": map[string]any{"name": "toolbox", "arguments": args}}}
			finish = "tool_calls"
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"id": fmt.Sprintf("synthetic-%d", i), "model": "deepseek-v4-pro", "choices": []any{map[string]any{"index": 0, "message": msg, "finish_reason": finish}}, "usage": map[string]int{"prompt_tokens": len(raw) / 4, "completion_tokens": 10}})
	})
	sessionExperienceModels(t, m)
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.APIProfiles[0].Model = "deepseek-v4-pro"
	s.APIProfiles[0].Protocol = ProtocolChat
	s.APIProfiles[0].CompactPreset = "window"
	s.APIProfiles[0].ContextOverride = 128000
	narrow := s.APIProfiles[0]
	narrow.ID = "small"
	narrow.Model = "gpt-5.4"
	narrow.Protocol = ProtocolResponses
	narrow.ContextOverride = window
	s.APIProfiles = append(s.APIProfiles, narrow)
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	base := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	orderDir := filepath.Join(base, "projects", project, "orders")
	if err = os.MkdirAll(orderDir, 0700); err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(filepath.Join(base, "projects.json"), []byte(`{"version":1,"projects":[{"id":"proj-ah"}]}`), 0600); err != nil {
		t.Fatal(err)
	}
	owner, _ := canvasOwner(project)
	record := rawJSON(map[string]any{"id": "canvas-wait", "projectId": project, "state": "unknown", "coord": "-B-2", "model": canvasImageModel{ModelID: "simulated-draw"}, "owner": owner, "submitted": 1})
	orderPath := filepath.Join(orderDir, "canvas-wait.json")
	if err = os.WriteFile(orderPath, record, 0600); err != nil {
		t.Fatal(err)
	}
	h, _ := openCoreLinkHome(t, m.config, dir)
	c, _ := h.conversationManager()
	session := sessionExperienceCall(t, h, map[string]any{"action": "program_open", "program": "workspace", "project_id": project})["session"].(map[string]any)
	id := session["id"].(string)
	use := func(profile string) {
		t.Helper()
		row, e := c.Status(c.owner, id)
		if e != nil {
			t.Fatal(e)
		}
		sessionExperienceCall(t, h, map[string]any{"action": "session_model", "id": id, "revision": row.ConversationRevision, "project_id": project, "model_id": profile})
	}
	send := func(key, text string) {
		t.Helper()
		sessionExperienceCall(t, h, map[string]any{"action": "send", "id": id, "message": text, "project_id": project, "request_id": key})
		r, e := c.Wait(context.Background(), c.owner, id, 24000)
		if e != nil || r.State != "completed" {
			t.Fatalf("turn %s, requests=%d state=%s err=%s %v", key, seen.Load(), r.State, r.Error, e)
		}
		if key == "wide" && (r.Context == nil || r.Context.LocalProjection) {
			t.Fatal("did not return to full history")
		}
		if key == "middle" || key == "narrow-again" {
			if r.Context == nil || !r.Context.LocalProjection || r.Context.ModelWindow != window || r.Context.Tokens > r.Context.InputLimit {
				t.Fatalf("narrow budget %+v", r.Context)
			}
			t.Logf("wire bytes %d projected tokens %d hard input limit %d", requestLength.Load(), r.Context.Tokens, r.Context.InputLimit)
		}
	}
	setWindow := func(limit int) {
		t.Helper()
		current, e := Load(m.config)
		if e != nil {
			t.Fatal(e)
		}
		current.APIProfiles[0].ContextOverride = limit
		if e = current.Save(); e != nil {
			t.Fatal(e)
		}
	}
	send("original", "AD_HALFTONE_17。"+strings.Repeat("场景说明", 360)+"务必保留海报原版。"+strings.ReplaceAll(minimumReference(), "proj-test", project))
	if other {
		use("small")
	} else {
		setWindow(window)
	}
	send("middle", "继续查看进度")
	send("narrow-again", "继续查看进度，再核对一次")
	if other {
		use("local-model")
	} else {
		setWindow(128000)
	}
	send("wide", "回到完整上下文")
	after, err := os.ReadFile(orderPath)
	if err != nil || string(after) != string(record) || seen.Load() != 6 {
		t.Fatal("changed order or replayed work", err, seen.Load())
	}
	path, err := SessionPath(filepath.Join(c.dir, "config.json"), id)
	if err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	trace := string(data)
	if strings.Count(trace, `"model_handover":{`) != 2 || strings.Contains(trace, `"kind":"model_handover"`) || !strings.Contains(trace, fmt.Sprintf(`"model_changed":%t`, other)) || !strings.Contains(trace, large) || strings.Contains(trace, "过往用户目标摘录") {
		t.Error("missing handover trace, lost data or archived the lossy projection")
	}
}
