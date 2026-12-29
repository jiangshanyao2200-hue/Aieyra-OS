package CORE

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/jpeg"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
)

func TestIrisWorkspaceImageBrief(t *testing.T) {
	const prompt = "保留参考图的角色服装，横向构图"
	const brief = "我会按参考图画一张横屏壁纸。"
	args := func(text string) string {
		return string(rawJSON(map[string]string{"prompt": " " + prompt + " ", "brief": text}))
	}
	for _, tc := range []struct{ args, content, want string }{
		{args(" " + brief + " "), "另一段正文", brief},
		{args(strings.Repeat("图", 180)), "", strings.Repeat("图", 180)},
		{args(strings.Repeat("图", 181)), "", ""},
		{`{"prompt":"保留参考图的角色服装，横向构图"}`, " " + brief, brief},
		{`{"prompt":"保留参考图的角色服装，横向构图"}`, "", ""},
	} {
		msg := irisCall("iris_image", tc.args)
		msg.Content = tc.content
		result, err := irisDecision(msg, true, 0)
		tool, _ := result["tool"].(map[string]any)
		got, present := tool["brief"].(string)
		if err != nil || tool["name"] != "iris_image" || tool["prompt"] != prompt || got != tc.want || present != (tc.want != "") || result["text"] != nil {
			t.Fatalf("image preface and prompt were not kept separate: %#v, %v", result, err)
		}
	}
	for _, msg := range []Message{
		irisCall("iris_image", `{"brief":"准备绘制"}`),
		irisCall("iris_image", `{"prompt":"画图","brief":1}`),
		irisCall("iris_image", `{"prompt":"画图","brief":"准备绘制","model":"another"}`),
		irisCall("iris_canvas", `{"operation":"fit","targets":[],"brief":"开始绘制"}`),
	} {
		if _, err := irisDecision(msg, true, 1); err == nil {
			t.Fatalf("accepted invalid image fields: %+v", msg.ToolCalls)
		}
	}
	if _, err := irisDecision(irisCall("iris_image", args(brief)), false, 0); err == nil {
		t.Fatal("an assistant preface granted permission to draw")
	}
}

func TestIrisWorkspaceModelDecision(t *testing.T) {
	valid := irisCall("iris_model", `{"slot":2,"brief":" 选用支持参考图的模型。 "}`)
	result, err := irisModelDecision(valid, 2)
	tool, _ := result["tool"].(map[string]any)
	if err != nil || len(tool) != 3 || tool["name"] != "iris_model" || tool["slot"] != 2 || tool["brief"] != "选用支持参考图的模型。" {
		t.Fatal(result, err)
	}
	if _, err := irisDecision(valid, true, 2); err == nil {
		t.Fatal("an ordinary image turn switched models")
	}
	for _, tc := range []struct {
		slots int
		msg   Message
	}{
		{0, valid}, {1, valid}, {65, valid},
		{2, irisCall("iris_model", `{"slot":0,"brief":"选择"}`)},
		{2, irisCall("iris_model", `{"slot":1.5,"brief":"选择"}`)},
		{2, irisCall("iris_model", `{"slot":1,"brief":" "}`)},
		{2, irisCall("iris_model", `{"slot":1,"brief":"`+strings.Repeat("图", 181)+`"}`)},
		{2, irisCall("iris_model", `{"slot":1,"brief":"选择","profile_id":"unlisted"}`)},
		{2, irisCall("iris_model", `{"slot":1,"brief":"选择"} {}`)},
		{2, irisCall("iris_image", `{"slot":1,"brief":"选择"}`)},
		{2, Message{Content: "已经切换"}},
		{2, Message{ToolCalls: valid.ToolCalls, IncompleteTools: valid.ToolCalls}},
		{2, Message{ToolCalls: []ToolCall{valid.ToolCalls[0], valid.ToolCalls[0]}}},
	} {
		if _, err := irisModelDecision(tc.msg, tc.slots); err == nil {
			t.Fatalf("accepted selection outside this snapshot (%d): %+v", tc.slots, tc.msg)
		}
	}
}

// Use the desktop wire names so a silent field rename cannot bypass the test.
func irisWorkspaceRequest(t *testing.T, project string) map[string]any {
	t.Helper()
	owner, err := canvasOwner(project)
	if err != nil {
		t.Fatal(err)
	}
	return map[string]any{
		"project_id": owner.ProjectID, "actor_id": owner.ActorID, "session_id": owner.SessionID, "region_id": owner.RegionID,
		"action": "iris_turn", "request_id": "iris-01234567-1234-1234-1234-123456789abc", "chat_profile": "local-model",
		"message": "讨论本轮构图", "board": map[string]any{"workflow": "compose"},
	}
}

func TestIrisWorkspaceModelSelectionTurn(t *testing.T) {
	var requests atomic.Int32
	m, _ := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		var body struct{ Tools []struct{ Name string } }
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || len(body.Tools) != 1 || body.Tools[0].Name != "iris_model" {
			t.Errorf("model selection offered other tools: %+v, %v", body.Tools, err)
		}
		fixtureAnswer(w, "select", "", []any{map[string]any{
			"type": "function_call", "id": "fc_1", "call_id": "call_1", "name": "iris_model",
			"arguments": `{"slot":2,"brief":"选用支持参考图的模型。"}`,
		}})
	})
	h := openCanvasHost(t, m.config)
	q := irisWorkspaceRequest(t, "proj-iris-model")
	q["message"] = "换成第二个生图模型"
	q["board"] = map[string]any{"workflow": "compose", "read_only": true, "model_slots": 2}
	q["can_draw"] = true
	if _, err := h.programImages(context.Background(), rawJSON(q)); err == nil || requests.Load() != 0 {
		t.Fatal("a model switch and a drawing order shared a turn")
	}
	delete(q, "can_draw")
	out, err := h.programImages(context.Background(), rawJSON(q))
	result, _ := out.(map[string]any)
	tool, _ := result["tool"].(map[string]any)
	if err != nil || requests.Load() != 1 || tool["name"] != "iris_model" || tool["slot"] != 2 {
		t.Fatal(out, err, requests.Load())
	}
}

func TestIrisWorkspaceChatParameters(t *testing.T) {
	var requests atomic.Int32
	m, _ := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Model     string
			Input     json.RawMessage
			Reasoning struct{ Effort string }
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		n := requests.Add(1)
		input := string(body.Input)
		if body.Model != "fixture" || !strings.Contains(input, "讨论本轮构图") || !strings.Contains(input, "最近提问") || !strings.Contains(input, "最近回复") {
			t.Error("the selected model, current message or newest pair was lost")
		}
		// Only the narrow budget should remove the oldest complete pair.
		keepOld := n != 1
		if strings.Contains(input, "最早提问") != keepOld || strings.Contains(input, "最早回复") != keepOld {
			t.Errorf("request %d did not respect the working context", n)
		}
		if n == 1 && body.Reasoning.Effort != "high" || n == 2 && body.Reasoning.Effort != "low" {
			t.Errorf("request %d used effort %q", n, body.Reasoning.Effort)
		}
		fixtureAnswer(w, "parameters", "可以保留右侧留白。", nil)
	})
	// The generic fixture has no declared model options. Opt only this local
	// endpoint into the two effort values the mock provider accepts.
	settings, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	profile := settings.activePoolProfile()
	if profile == nil || profile.ID != "local-model" {
		t.Fatal("missing local fixture profile")
	}
	profile.Reasoning = true
	profile.ParameterSpecs = []ParameterSpec{{Key: "reasoning_effort", Type: "enum", Values: []string{"low", "high"}}}
	if err := settings.Save(); err != nil {
		t.Fatal(err)
	}
	h := openCanvasHost(t, m.config)
	before, err := m.settings("local-model")
	if err != nil {
		t.Fatal(err)
	}
	q := irisWorkspaceRequest(t, "proj-iris-parameters")
	q["history"] = []map[string]string{
		{"user": "最早提问" + strings.Repeat("甲", 4400), "assistant": "最早回复"},
		{"user": "中间提问" + strings.Repeat("乙", 4400), "assistant": "中间回复"},
		{"user": "最近提问", "assistant": "最近回复"},
	}
	call := func() error {
		_, err := h.programImages(context.Background(), rawJSON(q))
		return err
	}
	for _, patch := range []map[string]any{
		{"profileId": "other"},
		{"profileId": "local-model", "compactAtTokens": 9999},
		{"profileId": "local-model", "compactAtTokens": 1000001},
		{"profileId": "local-model", "thinkingPatch": map[string]any{"temperature": 1}},
		{"profileId": "local-model", "thinkingPatch": map[string]any{"model_options": map[string]string{"reasoning_effort": "medium"}}},
	} {
		q["chat_parameters"] = patch
		if err := call(); err == nil {
			t.Fatalf("accepted invalid override: %v", patch)
		}
	}
	q["chat_profile"] = ""
	q["chat_parameters"] = map[string]any{"profileId": "local-model", "compactAtTokens": 10000}
	if err := call(); err == nil || requests.Load() != 0 {
		t.Fatalf("an unbound override reached the model: %v, calls %d", err, requests.Load())
	}
	q["chat_profile"] = "local-model"
	for _, tc := range []struct {
		effort string
		tokens int
	}{{"high", 10000}, {"low", 0}} {
		q["chat_parameters"] = map[string]any{"profileId": "local-model", "compactAtTokens": tc.tokens,
			"thinkingPatch": map[string]any{"model_options": map[string]string{"reasoning_effort": tc.effort}}}
		if err := call(); err != nil {
			t.Fatal(err)
		}
	}
	pool, err := m.settings("local-model")
	if err != nil {
		t.Fatal(err)
	}
	if requests.Load() != 2 || !bytes.Equal(rawJSON(before.ModelOptions), rawJSON(pool.ModelOptions)) || !bytes.Equal(rawJSON(before.CompactAtTokens), rawJSON(pool.CompactAtTokens)) {
		t.Fatal("request parameters leaked into the shared pool or the request count changed", requests.Load())
	}
}

func TestIrisWorkspaceTextDelivery(t *testing.T) {
	var preview bytes.Buffer
	if err := jpeg.Encode(&preview, image.NewGray(image.Rect(0, 0, 16, 9)), nil); err != nil {
		t.Fatal(err)
	}
	const reply = "壁纸已放到画布 A-027，尺寸为 1536 × 1024。"
	const review = "请评价人物与参考图的相似度"
	var requests atomic.Int32
	m, _ := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		var body struct {
			Input json.RawMessage
			Tools []json.RawMessage
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		input := string(body.Input)
		if len(body.Tools) > 0 || strings.Contains(input, "input_image") || strings.Contains(input, "data:image") || strings.Contains(input, base64.StdEncoding.EncodeToString(preview.Bytes())) {
			t.Error("text delivery sent pixels or offered a tool")
		}
		if strings.Contains(input, review) || !strings.Contains(input, "A-027") || !strings.Contains(input, "1536") || !strings.Contains(input, "没有收到像素") {
			t.Error("expected a metadata-only handoff instead of a visual critique")
		}
		fixtureAnswer(w, "delivery", reply, nil)
	})
	h := openCanvasHost(t, m.config)
	q := irisWorkspaceRequest(t, "proj-iris-delivery")
	board := map[string]any{"workflow": "sheet", "delivery": true, "read_only": true,
		"pictures": []map[string]any{{"address": "A-027", "width": 1536, "height": 1024}}}
	q["message"], q["board"], q["has_reference"], q["preview"] = review, board, true, preview.Bytes()
	call := func() (any, error) { return h.programImages(context.Background(), rawJSON(q)) }
	for _, field := range []string{"can_draw", "require_image"} {
		q[field] = true
		if _, err := call(); err == nil {
			t.Fatalf("delivery accepted %s", field)
		}
		delete(q, field)
	}
	board["read_only"] = false
	if _, err := call(); err == nil {
		t.Fatal("delivery allowed a writable board")
	}
	board["read_only"] = true
	if requests.Load() != 0 {
		t.Fatal("invalid delivery contacted the provider")
	}
	out, err := call()
	result, _ := out.(map[string]any)
	if err != nil || requests.Load() != 1 || result["text"] != reply || result["delivery"] != true || result["tool"] != nil || result["status"] != nil {
		t.Fatalf("missing model-authored text delivery: %#v, %v, calls %d", out, err, requests.Load())
	}
}
