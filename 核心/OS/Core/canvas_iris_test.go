package CORE

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/jpeg"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"
	"testing"
)

func irisCall(name, arguments string) Message {
	return Message{ToolCalls: []ToolCall{{ID: "call-1", Type: "function", Function: FunctionCall{Name: name, Arguments: arguments}}}}
}

func TestIrisInspectionAndBatchPermissions(t *testing.T) {
	for _, mode := range []string{"compose", "batch", "sheet", "layout"} {
		draw, count := irisPermissions(mode, true, true, 9)
		if draw || count != 0 || len(irisTools(draw, count)) != 0 {
			t.Fatalf("%s inspection should have no tools", mode)
		}
		if _, err := irisDecision(irisCall("iris_canvas", `{"operation":"remove","targets":["A-001"]}`), draw, count); err == nil {
			t.Fatal("unexpected removal accepted")
		}
	}
	if draw, count := irisPermissions("batch", false, true, 2); !draw || count != 0 {
		t.Fatal("explicit batch should keep only the image tool")
	}
}

func TestIrisToolContract(t *testing.T) {
	for _, tc := range []struct {
		m     Message
		draw  bool
		cards int
		ok    bool
	}{
		{irisCall("iris_canvas", `{"operation":"restore","targets":["C-003"]}`), false, 1, true},
		{irisCall("iris_canvas", `{"operation":"group","targets":["A-001","A-027"]}`), false, 2, true},
		{irisCall("iris_canvas", `{"operation":"resize","targets":["C-001"],"width":670,"height":530}`), false, 1, true},
		{irisCall("iris_canvas", `{"operation":"resize","targets":["C-001"],"scale":20}`), false, 1, false},
		{irisCall("iris_canvas", `{"operation":"move","targets":["A-001"],"destination":"C-005","side":"left"}`), false, 2, true},
		{irisCall("iris_canvas", `{"operation":"focus","targets":["B2#1"]}`), false, 1, false},
		{irisCall("iris_canvas", `{"operation":"focus","targets":["A-003"],"x":42}`), false, 1, false},
		{irisCall("iris_canvas", `{"operation":"link","targets":["A-003","A-003"]}`), false, 2, false},
		{irisCall("iris_organize", `{"operation":"delete","cards":[1]}`), true, 2, false},
		{irisCall("iris_organize", `{"operation":"grid","cards":[1,1]}`), true, 2, false},
		{irisCall("iris_organize", `{"operation":"group","cards":[1,3]}`), true, 2, false},
		{Message{Content: "先聊构图。"}, false, 0, true},
		{Message{Content: "{\"name\":\"iris_image\"}"}, true, 2, true},
		{irisCall("iris_image", `{"prompt":"青色背景"}`), true, 0, true},
		{irisCall("iris_image", `{"prompt":" "}`), true, 1, false},
		{irisCall("iris_image", `{"prompt":"a","path":"C:/"}`), true, 2, false},
		{irisCall("iris_image", `{"prompt":"a"}`), false, 2, false},
		{irisCall("iris_move", `{"card":1,"x":0,"y":-300}`), false, 1, false},
		{irisCall("iris_move", `{"card":1,"x":0}`), true, 1, false},
		{irisCall("iris_move", `{"card":2,"x":-1000001,"y":3}`), true, 2, false},
		{irisCall("iris_locate", `{"card":2}`), true, 1, false},
		{irisCall("iris_locate", `{"card":2}`), true, 2, false},
		{irisCall("trash", `{"card":1}`), true, 1, false},
		{Message{ToolCalls: make([]ToolCall, 2)}, true, 2, false},
	} {
		got, e := irisDecision(tc.m, tc.draw, tc.cards)
		if tc.ok != (e == nil) {
			t.Fatalf("%+v: %#v %v", tc, got, e)
		}
		if len(tc.m.ToolCalls) == 0 && got["tool"] != nil {
			t.Fatal("plain text executed")
		}
	}
	if len(irisTools(false, 0)) != 0 || len(irisTools(false, 2)) != 1 || len(irisTools(true, 5)) != 2 {
		t.Fatal("capability leaked")
	}
}

func TestIrisModelIsolation(t *testing.T) {
	disabled := false
	s := &Settings{ActiveProfile: "other", APIProfiles: []APIProfile{{ID: "chat", Kind: "chat"}, {ID: "art", Kind: "image"}, {ID: "movie", Kind: "video"}, {ID: "off", Enabled: &disabled}}}
	choices := conversationModelChoices(s)
	if len(choices) != 1 || choices[0]["id"] != "chat" || s.ActiveProfile != "other" {
		t.Fatal(choices)
	}
	owner, _ := canvasOwner("proj-first")
	wrong, _ := canvasOwner("proj-second")
	q := irisTurn{canvasImageOwner: owner, Action: "iris_turn", Request: "iris-01234567-1234-1234-1234-123456789abc", Message: "讨论下", Board: rawJSON(map[string]any{})}
	q.SessionID = wrong.SessionID
	h := &WorkspaceHost{mode: HostOS}
	if _, err := h.programImages(context.Background(), rawJSON(q)); err == nil || h.conversations != nil {
		t.Fatal("a foreign owner reached a conversation")
	}
	q.Action = "iris_stop"
	if _, err := h.programImages(context.Background(), rawJSON(q)); err != nil {
		t.Fatal(err)
	}
}
func TestIrisEphemeralPreview(t *testing.T) {
	if _, _, err := irisPreview([]byte("junk")); err == nil {
		t.Fatal("invalid image")
	}
	var data bytes.Buffer
	if err := jpeg.Encode(&data, image.NewRGBA(image.Rect(0, 0, 3, 5)), nil); err != nil {
		t.Fatal(err)
	}
	a, release, err := irisPreview(data.Bytes())
	if err != nil {
		t.Fatal(err)
	}
	defer release()
	if a.Width != 3 || a.Height != 5 || a.Bytes != data.Len() {
		t.Fatal(a)
	}
	release()
	if _, err := os.Stat(a.Asset); !os.IsNotExist(err) {
		t.Fatal("preview not released")
	}
}

// Exercise the actual OS RPC, model pool and Responses decoder on a loopback
// provider. Text mentioning a drawing must never instantiate an image order.
func TestIrisNativeDialogueAndFunctionCalling(t *testing.T) {
	var requests atomic.Int32
	m, _ := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		if json.NewDecoder(r.Body).Decode(&body) != nil {
			t.Error("bad request")
		}
		data := string(rawJSON(body))
		if !strings.Contains(data, "Iris") || !strings.Contains(data, "上一轮色彩") || !strings.Contains(data, "B2") || strings.Contains(data, "file.png") {
			t.Error("missing history or board context")
		}
		number := requests.Add(1)
		tools := string(rawJSON(body["tools"]))
		if strings.Contains(tools, "terminal") || strings.Contains(tools, "trash") {
			t.Error("unexpected tools")
		}
		if number == 1 {
			if strings.Contains(tools, "iris_image") {
				t.Error("drawing enabled despite missing grant")
			}
			fixtureAnswer(w, "r1", "这张图适合留白。", nil)
			return
		}
		if !strings.Contains(tools, "iris_image") {
			t.Error("missing drawing tool")
		}
		fixtureAnswer(w, "r2", "", []any{map[string]any{"type": "function_call", "id": "fc_1", "call_id": "call_1", "name": "iris_image", "arguments": `{"prompt":"细雨中的山，保留左侧留白"}`}})
	})
	h := openCanvasHost(t, m.config)
	owner, _ := canvasOwner("proj-rpc")
	q := map[string]any{"project_id": owner.ProjectID, "actor_id": owner.ActorID, "session_id": owner.SessionID, "region_id": owner.RegionID,
		"action": "iris_turn", "request_id": "iris-01234567-1234-1234-1234-123456789abc", "message": "说说画面", "chat_profile": "local-model",
		"board":   map[string]any{"cards": []any{map[string]any{"card": 1, "address": "B2"}}},
		"history": []any{map[string]any{"user": "上一轮色彩", "assistant": "冷色调"}}}
	options, optionErr := h.programImages(context.Background(), rawJSON(map[string]any{"action": "models", "project_id": owner.ProjectID}))
	if optionErr != nil || !strings.Contains(string(rawJSON(options)), "iris_models") {
		t.Fatalf("missing Iris handshake: %v", optionErr)
	}
	for _, tc := range []struct{ action, want string }{
		{"iris_turn_v0", "不支持此画布操作"},
		{"create", "canvas-"},
		{"status", "canvas-"},
	} {
		if _, err := h.programImages(context.Background(), rawJSON(map[string]any{"action": tc.action, "request_id": q["request_id"]})); err == nil || !strings.Contains(err.Error(), tc.want) {
			t.Fatalf("%s: wrong route: %v", tc.action, err)
		}
	}
	// A stray legacy batch property is not part of the chat protocol.
	q["batch_id"] = 1234
	first, err := h.programImages(context.Background(), rawJSON(q))
	if err != nil {
		t.Fatal(err)
	}
	if first.(map[string]any)["text"] != "这张图适合留白。" {
		t.Fatal(first)
	}
	q["can_draw"], q["message"], q["request_id"] = true, "画一张细雨中的山", "iris-01234567-1234-1234-1234-123456789abd"
	second, err := h.programImages(context.Background(), rawJSON(q))
	if err != nil {
		t.Fatal(err)
	}
	if requests.Load() != 2 || !strings.Contains(string(rawJSON(second)), "细雨中的山，保留左侧留白") || len(h.programImageRuns) > 0 {
		t.Fatal(second, requests.Load())
	}
}

func TestIrisContactSheetPreservesInputOrder(t *testing.T) {
	var a, b bytes.Buffer
	src := image.NewGray(image.Rect(0, 0, 7, 4))
	if err := jpeg.Encode(&a, src, nil); err != nil {
		t.Fatal(err)
	}
	for i := range src.Pix {
		src.Pix[i] = 255
	}
	if err := jpeg.Encode(&b, src, nil); err != nil {
		t.Fatal(err)
	}
	parts := [][]byte{a.Bytes(), b.Bytes()}
	pics := []irisPicture{{X: 210, Y: 35, DisplayWidth: 186, DisplayHeight: 106}, {X: 0, Y: 35, DisplayWidth: 186, DisplayHeight: 106}}
	if _, err := irisSheet(parts, pics[:1], false); err == nil {
		t.Fatal("missing source accepted")
	}
	for _, layout := range []bool{false, true} {
		raw, err := irisSheet(parts, pics, layout)
		if err != nil {
			t.Fatal(err)
		}
		im, err := jpeg.Decode(bytes.NewReader(raw))
		if err != nil {
			t.Fatal(err)
		}
		left, _, _, _ := im.At(200, 150).RGBA()
		right, _, _, _ := im.At(675, 150).RGBA()
		if (left > right) != layout || left == right {
			t.Fatalf("wrong placement for layout=%t: %d %d", layout, left, right)
		}
	}
}

// The provider is loopback only. Exercise both actual serializers and
// decoders, then pass the returned prompt through the production order
// journal. A repeated run must observe the existing image.
func TestIrisRequiredToolToCanvasOrder(t *testing.T) {
	for _, protocol := range []string{ProtocolResponses, ProtocolChat} {
		t.Run(protocol, func(t *testing.T) {
			png := imageGenTestPNG(t)
			var chats, orders atomic.Int32
			const prompt = "蓝绿色海面，晨雾"
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				var body map[string]any
				if json.NewDecoder(r.Body).Decode(&body) != nil {
					t.Error("unreadable request")
				}
				w.Header().Set("Content-Type", "application/json")
				if r.URL.Path == "/images/generations" {
					orders.Add(1)
					if body["prompt"] != prompt || body["model"] != "img-model" || body["size"] != "1024x1024" {
						t.Error("wrong prompt, model or output format")
					}
					_ = json.NewEncoder(w).Encode(map[string]any{"data": []any{map[string]string{"b64_json": base64.StdEncoding.EncodeToString(png)}}})
					return
				}
				n := chats.Add(1)
				tools := string(rawJSON(body["tools"]))
				if body["tool_choice"] != "required" || body["parallel_tool_calls"] != false ||
					!strings.Contains(tools, "iris_image") || strings.Contains(tools, "iris_canvas") {
					t.Errorf("unexpected tool routing %s %v %v", tools, body["tool_choice"], body["parallel_tool_calls"])
				}
				args := string(rawJSON(map[string]string{"prompt": prompt}))
				if protocol == ProtocolResponses {
					if r.URL.Path != "/responses" || body["input"] == nil || body["messages"] != nil {
						t.Error("wrong Responses request", r.URL.Path)
					}
					if n == 1 {
						fixtureAnswer(w, "text", "已完成了。", nil)
					} else {
						fixtureAnswer(w, "draw", "", []any{map[string]any{"type": "function_call", "name": "iris_image", "id": "fc_1", "call_id": "call_1", "arguments": args}})
					}
					return
				}
				if r.URL.Path != "/chat/completions" || body["messages"] == nil || body["input"] != nil {
					t.Error("wrong Chat request", r.URL.Path)
				}
				msg := map[string]any{"role": "assistant", "content": "已完成了。"}
				finish := "stop"
				if n > 1 {
					msg["content"], finish = nil, "tool_calls"
					msg["tool_calls"] = []any{map[string]any{"id": "call_1", "type": "function", "function": map[string]any{"name": "iris_image", "arguments": args}}}
				}
				_ = json.NewEncoder(w).Encode(map[string]any{"id": "chatcmpl-1", "choices": []any{map[string]any{"index": 0, "message": msg, "finish_reason": finish}}})
			}))
			defer server.Close()
			config := imageGenTestConfig(t, server.URL, true)
			s, err := Load(config)
			if err != nil {
				t.Fatal(err)
			}
			s.APIProfiles[0].Kind = "image"
			s.APIProfiles = append(s.APIProfiles, APIProfile{ID: "iris-test", ConnectionID: "local", Model: "fixture", Adapter: "openai", Protocol: protocol, BaseURL: server.URL, ToolCalls: true, ContextWindow: 128000, Parameters: rawJSON(map[string]any{"stream": false})})
			s.ActiveProfile = "iris-test"
			s.applyPoolProfile()
			if err = s.Save(); err != nil {
				t.Fatal(err)
			}
			h := openCanvasHost(t, config)
			const project = "proj-iris-order"
			owner, _ := canvasOwner(project)
			q := irisTurn{canvasImageOwner: owner, Action: "iris_turn", Request: "iris-01234567-1234-1234-1234-123456789ac1", Profile: "iris-test", Message: "帮我画一张海面", Board: rawJSON(map[string]any{"cards": []any{map[string]string{"address": "A-001"}}}), CanDraw: true, RequireImage: true}
			if _, err := h.programImages(context.Background(), rawJSON(q)); err == nil || !strings.Contains(err.Error(), "没有提交订单") || orders.Load() != 0 {
				t.Fatalf("plain text accepted or transport failed: %v", err)
			}
			q.Request = "iris-01234567-1234-1234-1234-123456789ac2"
			out, err := h.programImages(context.Background(), rawJSON(q))
			if err != nil {
				t.Fatal(err)
			}
			tool := out.(map[string]any)["tool"].(map[string]any)
			if tool["name"] != "iris_image" || orders.Load() != 0 {
				t.Fatal("premature order")
			}
			id := "canvas-" + strings.TrimPrefix(q.Request, "iris-")
			create := canvasTestCommand(t, h, project, "create", id)
			create["prompt"], create["size"] = tool["prompt"], "1024x1024"
			if v := canvasTestCall(t, h, create); v.State != "prepared" || orders.Load() != 0 {
				t.Fatal("no reservation")
			}
			create["size"] = "1536x1024"
			if _, err := h.programImages(context.Background(), rawJSON(create)); err == nil {
				t.Fatal("replayed with different dimensions")
			}
			run := canvasTestCommand(t, h, project, "run", id)
			first, replay := canvasTestCall(t, h, run), canvasTestCall(t, h, run)
			if chats.Load() != 2 || orders.Load() != 1 || first.Completed != 1 || len(first.Images) != 1 || len(replay.Images) != 1 || replay.Images[0].ID != first.Images[0].ID {
				t.Fatal("missing or duplicate order", chats.Load(), orders.Load())
			}
			t.Logf("%s: text rejected, 1 tool, %d image POST, %d completed, repeated run returned the same image", protocol, orders.Load(), first.Completed)
		})
	}
}

func TestIrisZoomScope(t *testing.T) {
	q := irisTurn{Previews: [][]byte{{1}, {2}}, PreviewLayout: []irisPicture{{Address: "A-001"}, {Address: "A-009"}}}
	codes, err := irisZoomSources(&q, q.PreviewLayout)
	if err != nil {
		t.Fatal(err)
	}
	valid := irisCall("iris_view_image", `{"address":"A-009"}`)
	if i, err := irisZoomIndex(valid, codes); err != nil || i != 1 {
		t.Fatal(i, err)
	}
	for _, a := range []string{`{"address":"A-002"}`, `{"address":"A-009","file":"x"}`, `{}`, `{"address":"C-001"}`} {
		if _, err := irisZoomIndex(irisCall("iris_view_image", a), codes); err == nil {
			t.Fatal(a)
		}
	}
	if _, err := irisZoomIndex(valid, nil); err == nil {
		t.Fatal("repeated zoom")
	}
	if _, err := irisZoomSources(&q, []irisPicture{q.PreviewLayout[1], q.PreviewLayout[0]}); err == nil {
		t.Fatal("swapped preview")
	}
}

// Send the actual Responses wire to a memory-only provider. Model capabilities
// are resolved normally; the transport never opens a network connection.
func TestIrisScopedViewReplacesSheet(t *testing.T) {
	m, _ := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) { t.Error("unexpected HTTP request") })
	s, e := Load(m.config)
	if e != nil {
		t.Fatal(e)
	}
	const base = "https://api.deepseek.com"
	s.ProviderConnections[0].BaseURL = base
	p := &s.APIProfiles[0]
	p.BaseURL, p.Model, p.Adapter = base, "deepseek-flash", "deepseek"
	s.applyPoolProfile()
	if !SupportsToolImages(s) {
		t.Fatal("need visual protocol")
	}
	if e = s.Save(); e != nil {
		t.Fatal(e)
	}
	h := openCanvasHost(t, m.config)
	manager, e := h.conversationManager()
	if e != nil {
		t.Fatal(e)
	}
	var imgs [][]byte
	for _, w := range []int{17, 37} {
		var buf bytes.Buffer
		if err := jpeg.Encode(&buf, image.NewRGBA(image.Rect(0, 0, w, 12)), nil); err != nil {
			t.Fatal(err)
		}
		imgs = append(imgs, buf.Bytes())
	}
	var n atomic.Int32
	manager.providerHTTP = &http.Client{Transport: offlineSearchWire(func(r *http.Request) (*http.Response, error) {
		var body map[string]any
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		w := httptest.NewRecorder()
		input, tools := string(rawJSON(body["input"])), string(rawJSON(body["tools"]))
		if strings.Count(input, "data:image/") != 1 || strings.Contains(tools, "iris_image") || strings.Contains(tools, "iris_canvas") {
			t.Errorf("bad visual input: images=%d, tools=%s", strings.Count(input, "data:image/"), tools)
		}
		take := n.Add(1)
		if take == 1 {
			if !strings.Contains(tools, "iris_view_image") || !strings.Contains(tools, "A-009") || strings.Contains(input, base64.StdEncoding.EncodeToString(imgs[1])) {
				t.Error("missing sheet or scope")
			}
			fixtureAnswer(w, "inspect", "", []any{map[string]any{"type": "function_call", "id": "fc_zoom", "call_id": "call_zoom", "name": "iris_view_image", "arguments": `{"address":"A-009"}`}})
		} else {
			if strings.Contains(tools, "iris_view_image") || !strings.Contains(input, "function_call_output") || strings.Count(input, "call_zoom") != 2 || !strings.Contains(input, base64.StdEncoding.EncodeToString(imgs[1])) {
				t.Error("missing scoped tool result or repeated image tool")
			}
			fixtureAnswer(w, "seen", "右边有一只小船", nil)
		}
		t.Logf("request %d: image inputs %d; serialized input %d bytes", take, strings.Count(input, "data:image/"), len(input))
		return w.Result(), nil
	})}
	owner, _ := canvasOwner("proj-iris-zoom")
	pictures := []irisPicture{{Address: "A-001"}, {Address: "A-009"}}
	q := irisTurn{canvasImageOwner: owner, Action: "iris_turn", Request: "iris-01234567-1234-1234-1234-123456789a11", Profile: "local-model", Message: "只分析细节", Reference: true, PreviewLayout: pictures, Previews: imgs, Board: rawJSON(map[string]any{"cards": pictures, "pictures": pictures, "read_only": true})}
	out, err := h.programImages(context.Background(), rawJSON(q))
	if err != nil || n.Load() != 2 || out.(map[string]any)["text"] != "右边有一只小船" {
		t.Fatal(n.Load(), err)
	}
}

func TestIrisMissingVisionStopsBeforeRequest(t *testing.T) {
	var requests atomic.Int32
	m, _ := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		fixtureAnswer(w, "metadata", "A-001 是第一版", nil)
	})
	h := openCanvasHost(t, m.config)
	owner, _ := canvasOwner("proj-no-vision")
	q := irisTurn{canvasImageOwner: owner, Action: "iris_turn", Request: "iris-01234567-1234-1234-1234-123456789a12", Profile: "local-model", Message: "分析这张图的构图", Reference: true, Preview: []byte{1}, Board: rawJSON(map[string]any{"cards": []any{map[string]string{"address": "A-001"}}, "read_only": true})}
	out, err := h.programImages(context.Background(), rawJSON(q))
	if err != nil || requests.Load() != 0 || !strings.Contains(string(rawJSON(out)), "看不到图片") {
		t.Fatal(out, err, requests.Load())
	}
	q.Message, q.Preview = "查询版本号", nil
	out, err = h.programImages(context.Background(), rawJSON(q))
	if err != nil || requests.Load() != 1 || !strings.Contains(string(rawJSON(out)), "第一版") {
		t.Fatal(out, err, requests.Load())
	}
}

func TestIrisCharacterChoiceIsLimitedToThisCatalogue(t *testing.T) {
	options := []irisCharacterOption{{Index: 1, Samples: 2}}
	if len(irisCharacterTools(options, true)) != 0 || len(irisCharacterTools(options, false)) != 1 {
		t.Fatal("catalogue inspection offered a tool or selection lost its tool")
	}
	for _, row := range []struct {
		args string
		ok   bool
	}{
		{`{"index":1}`, true}, {`{"index":1,"sample":2}`, true},
		{`{"index":2}`, false}, {`{"index":1,"sample":3}`, false},
		{`{"index":1,"sample":-1}`, false}, {`{"index":1,"file":"sample"}`, false},
	} {
		m := irisCall("iris_character", row.args)
		if _, err := irisCharacterDecision(m, options, false); (err == nil) != row.ok {
			t.Fatalf("%s: %v", row.args, err)
		}
		if _, err := irisCharacterDecision(m, options, true); err == nil {
			t.Fatal("inspection allowed a copy")
		}
		if _, err := irisDecision(m, true, 3); err == nil {
			t.Fatal("ordinary turn allowed a library copy")
		}
	}
	if _, err := irisCharacterDecision(irisCall("iris_image", `{"prompt":"x"}`), options, false); err == nil {
		t.Fatal("selection accepted a drawing order")
	}
}

func TestIrisCapabilityCountsWithoutTools(t *testing.T) {
	var hits atomic.Int32
	m, _ := memoryTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		var body map[string]any
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		prompt := string(rawJSON(body))
		if !strings.Contains(prompt, "绘图已开启") || !strings.Contains(prompt, "可用于执行") ||
			!strings.Contains(prompt, "\"count\":5") && !strings.Contains(prompt, "\\\"count\\\":5") ||
			strings.Contains(prompt, "本轮可生图=false") || strings.Contains(prompt, "private.txt") ||
			strings.Contains(string(rawJSON(body["tools"])), "iris_") {
			t.Error("capability query leaked tool scope, omitted actual state, or offered an action")
		}
		fixtureAnswer(w, "check", "可以，画布上有五张图。", nil)
	})
	h := openCanvasHost(t, m.config)
	owner, _ := canvasOwner("proj-check")
	grant, err := canvasGrantFor(h.config, owner.ProjectID)
	if err != nil || !grant.Enabled {
		t.Fatal("missing test grant", err)
	}
	q := map[string]any{"project_id": owner.ProjectID, "actor_id": owner.ActorID, "region_id": owner.RegionID, "session_id": owner.SessionID,
		"request_id": "iris-01234567-1234-1234-1234-123456789abc", "action": "iris_turn", "message": "能执行任务吗？画布上有几张图？", "grant_revision": grant.Revision,
		"board": map[string]any{"read_only": true, "capability_query": true, "workflow": "compose", "count": 5, "folders": 1,
			"generation_ready": true, "reference_ready": true, "ignored": "private.txt"}}
	q["can_draw"] = true
	if _, err := h.programImages(context.Background(), rawJSON(q)); err == nil {
		t.Fatal("action admitted as capability query")
	}
	q["can_draw"] = false
	if _, err := h.programImages(context.Background(), rawJSON(q)); err != nil {
		t.Fatal(err)
	}
	if hits.Load() != 1 {
		t.Fatal("unexpected provider request count", hits.Load())
	}
}

func TestIrisActionScopeMatchesFinalTools(t *testing.T) {
	for _, tc := range []struct {
		defs    []ToolDefinition
		want    string
		exclude string
	}{
		{irisTools(false, 1), "iris_canvas", "iris_image"},
		{irisTools(true, 0), "iris_image", "iris_canvas"},
		{[]ToolDefinition{{Name: "iris_model"}}, "iris_model", "仅需答复"},
		{[]ToolDefinition{{Name: "iris_view_image"}}, "iris_view_image", "仅需答复"},
		{nil, "仅需答复", "iris_canvas"},
	} {
		got := irisTurnScope(tc.defs)
		if !strings.Contains(got, tc.want) || strings.Contains(got, tc.exclude) {
			t.Fatal(got)
		}
	}
}
