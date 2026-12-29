// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: astraFixtureReply; assertVisionToolReceipt; TestAstraVisionAgentRequest; TestAstraVisionWorkerScope; TestAstraVisionTurnScope; TestAstraVisionRetryOriginalAttachment; TestAstraVisionRepeatedAttachment; TestNativeToolImageTurnScope
// Impact: python -B scripts/code-atlas.py show Core/agent_vision_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
)

func astraFixtureReply(w http.ResponseWriter, wire, answer, path string) {
	args := string(rawJSON(ImageRequest{Path: path}))
	if wire == ProtocolResponses {
		var calls []any
		if path != "" {
			calls = []any{map[string]any{"id": "fc_image", "type": "function_call", "call_id": "call_image", "name": "view_image", "arguments": args}}
		}
		fixtureAnswer(w, "response", answer, calls)
		return
	}
	msg := map[string]any{"role": "assistant", "content": answer}
	finish := "stop"
	if path != "" {
		msg["tool_calls"] = []any{map[string]any{"id": "call_image", "type": "function", "function": map[string]any{"name": "view_image", "arguments": args}}}
		finish = "tool_calls"
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"id": "response", "choices": []any{map[string]any{"index": 0, "message": msg, "finish_reason": finish}}, "usage": map[string]int{"prompt_tokens": 80, "completion_tokens": 20}})
}

func assertVisionToolReceipt(t *testing.T, wire string, body map[string]any) {
	t.Helper()
	if strings.Count(string(rawJSON(body)), "data:image/png;base64,") != 1 {
		t.Error("missing or duplicated image in tool continuation")
	}
	if wire == ProtocolResponses {
		items, _ := body["input"].([]any)
		for _, item := range items {
			output, _ := item.(map[string]any)
			if output["type"] == "function_call_output" && output["call_id"] == "call_image" && strings.Contains(string(rawJSON(output["output"])), `"type":"input_image"`) {
				return
			}
		}
		t.Error("Responses must pair input_image with the original function call")
		return
	}
	items, _ := body["messages"].([]any)
	receipt := false
	for _, item := range items {
		msg, _ := item.(map[string]any)
		if msg["role"] == "tool" && msg["tool_call_id"] == "call_image" {
			_, receipt = msg["content"].(string)
		}
		if receipt && msg["role"] == "user" && strings.Contains(string(rawJSON(msg["content"])), `"type":"image_url"`) {
			return
		}
	}
	t.Error("Chat must send text tool receipt followed by user image_url")
}

// Exercise the actual agent loop and both wire formats. No request reaches
// the network. The fixture solves the synthetic check only from its pixels.
func TestAstraVisionAgentRequest(t *testing.T) {
	for _, tc := range []struct {
		name, wire        string
		attachment, wrong bool
	}{
		{"responses_tool", ProtocolResponses, false, false},
		{"chat_tool", ProtocolChat, false, false},
		{"attachment", ProtocolResponses, true, false},
		{"rejected", ProtocolResponses, false, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var probes, ordinary atomic.Int32
			path := imageFixture(t, shellTestManager(t))
			var expected string
			var originalSession string
			_, m, s, q := irisVisionFixture(t, tc.wire, func(r *http.Request) (*http.Response, error) {
				var body map[string]any
				if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
					t.Error(err)
					return nil, err
				}
				w := httptest.NewRecorder()
				raw := string(rawJSON(body))
				if body["model"] != "gpt-6.3-astra" {
					t.Error("changed model")
				}
				if strings.Contains(raw, "2 rows of 4 solid color squares") {
					probes.Add(1)
					answer := visionPixelAnswer(t, body)
					if originalSession != "" && body["prompt_cache_key"] == originalSession {
						t.Error("probe reused agent session")
					}
					if tc.wrong {
						answer = "incorrect"
					}
					astraFixtureReply(w, tc.wire, answer, "")
				} else if ordinary.Add(1) == 1 && !tc.attachment {
					if probes.Load() != 0 || strings.Contains(raw, "data:image/") {
						t.Error("plain first request must not inspect pixels")
					}
					originalSession, _ = body["prompt_cache_key"].(string)
					astraFixtureReply(w, tc.wire, "", path)
				} else {
					if tc.wrong {
						if strings.Contains(raw, "data:image/") || !strings.Contains(raw, "image_unsupported") {
							t.Error("failed probe did not reject tool pixels")
						}
					} else if tc.attachment {
						if !strings.Contains(raw, expected) {
							t.Error("user attachment lost after successful check")
						}
					} else {
						assertVisionToolReceipt(t, tc.wire, body)
					}
					astraFixtureReply(w, tc.wire, "RECEIVED", "")
				}
				return w.Result(), nil
			})
			spec := AgentSpec{RequestID: "astra-vision", ModelID: s.ActiveProfile, Task: "PRIVATE_MESSAGE inspect the picture", Prompt: "PRIVATE_PROMPT", Workdir: filepath.Dir(m.config), Tools: []string{"view_image"}}
			want := int32(2)
			if tc.attachment {
				want = 1
				a := composerAsset(t, m.config, "user.jpg", q.Preview)
				a.Kind, a.MIME = "image", "image/jpeg"
				spec.Attachments = []ComposerAttachment{a}
				expected = base64.StdEncoding.EncodeToString(q.Preview)
			}
			ctx := context.Background()
			r, err := m.Create(ctx, m.owner, spec)
			if err != nil {
				t.Fatal(err)
			}
			r, err = m.Wait(ctx, m.owner, r.ID, 25000)
			if err != nil || r.State != "completed" || r.Result != "RECEIVED" || ordinary.Load() != want || probes.Load() != 1 || len(r.Usage) != int(want+1) {
				t.Fatalf("state=%s error=%s requests=%d probes=%d usage=%d: %v", r.State, r.Error, ordinary.Load(), probes.Load(), len(r.Usage), err)
			}
			if r.Usage[want-1].Kind != "vision_probe" {
				t.Fatal("probe not billed separately")
			}
		})
	}
}

func TestAstraVisionWorkerScope(t *testing.T) {
	_, _, s, q := irisVisionFixture(t, ProtocolResponses, func(*http.Request) (*http.Response, error) {
		t.Error("unexpected request")
		return nil, context.Canceled
	})
	image, release, err := irisPreview(q.Preview)
	if err != nil {
		t.Fatal(err)
	}
	defer release()
	req := modelWorkerRequest{Settings: modelWorkerSettings(s), ProfileConfig: s.Path(), Session: strings.Repeat("a", 32), Messages: []Message{{Role: RoleTool, Name: "view_image", ToolCallID: "receipt", Images: []ImageAttachment{image}}}}
	req.VisionBinding = workerVisionBinding(&req, s.probeVisionRoute())
	if req.VisionBinding == "" {
		t.Fatal("missing worker binding")
	}
	copyRequest := func() *modelWorkerRequest {
		var w modelWorkerRequest
		if err := json.Unmarshal(rawJSON(req), &w); err != nil {
			t.Fatal(err)
		}
		if w.Settings.visionAuthorized() {
			t.Fatal("settings JSON granted permission")
		}
		return &w
	}
	w := copyRequest()
	if err := w.restoreWorkerVision(); err != nil || !w.Settings.visionAuthorized() {
		t.Fatal("authorized follow-up lost", err)
	}
	for _, edit := range []func(*modelWorkerRequest){
		func(w *modelWorkerRequest) { w.Session = strings.Repeat("f", 32) },
		func(w *modelWorkerRequest) { w.ProfileConfig += "changed" },
		func(w *modelWorkerRequest) { w.Settings.APIKey += "changed" },
		func(w *modelWorkerRequest) { w.Settings.APIProfiles[0].EndpointPath = "/alternate" },
		func(w *modelWorkerRequest) { w.Messages[0].Images[0].SHA256 = "changed" },
		func(w *modelWorkerRequest) { w.Messages[0].ToolCallID = "changed" },
		func(w *modelWorkerRequest) {
			w.Settings.Adapter = "deepseek"
			w.Settings.APIProfiles[0].Adapter = "deepseek"
			w.Settings.ModelVision = true
		},
		func(w *modelWorkerRequest) {
			w.Settings.Model = "deepseek-chat"
			w.Settings.APIProfiles[0].Model = "deepseek-chat"
			w.Settings.ModelVision = true
		},
		func(w *modelWorkerRequest) { w.VisionBinding = "true" },
	} {
		w := copyRequest()
		edit(w)
		if err := w.restoreWorkerVision(); err == nil || w.Settings.visionAuthorized() {
			t.Fatal("worker accepted a changed request")
		}
	}
}

func TestAstraVisionTurnScope(t *testing.T) {
	var probes atomic.Int32
	h, m, s, q := irisVisionFixture(t, ProtocolResponses, func(r *http.Request) (*http.Response, error) {
		probes.Add(1)
		w := httptest.NewRecorder()
		astraFixtureReply(w, ProtocolResponses, irisVisionPixelAnswer(t, r), "")
		return w.Result(), nil
	})
	img, release, err := irisPreview(q.Preview)
	if err != nil {
		t.Fatal(err)
	}
	defer release()
	images := []ImageAttachment{img}
	ctx := WithToolPermissions(context.Background(), []string{"view_image"})
	off := WithToolPermissions(context.Background(), []string{})
	var v agentVisionTurn
	job := &agentJob{}
	if ok, err := v.admit(off, m, job, s, images, false); ok || err != nil || probes.Load() != 0 {
		t.Fatal("disabled tool probed", err)
	}
	canvas := context.WithValue(off, portableKey{}, &portableRun{host: h, program: "workspace"})
	if !portable(canvas).canvasViewAllowed(canvas) || visionToolAllowed(canvas, false) {
		t.Fatal("scoped canvas permission granted arbitrary user attachments")
	}
	if ok, err := v.admit(ctx, m, job, s, nil, false); ok || err != nil || probes.Load() != 0 {
		t.Fatal("empty turn probed", err)
	}
	for _, model := range []string{"deepseek-chat", "deepseek-v4-pro", "not-gpt-6.3-astra", "gpt-6.3-astra-other"} {
		other := s.Clone()
		other.Model, other.APIProfiles[0].Model = model, model
		other.ModelVision = true
		if other.probeVisionRoute() != (visionRouteKey{}) {
			t.Fatalf("%s gained access to Astra route", model)
		}
	}
	if ok, err := h.irisCanView(ctx, m, s, &q, true); err != nil || !ok {
		t.Fatal("Iris probe failed", err)
	}
	s = s.Clone()
	if ok, err := v.admit(ctx, m, job, s, images, false); err != nil || !ok || probes.Load() != 1 {
		t.Fatal("failed to reuse verified route", err)
	}
	if err := v.bind(ctx, m, s); err != nil || !s.visionAuthorized() {
		t.Fatal("binding failed", err)
	}
	previous := img
	previous.Asset += ".previous"
	msgs := []Message{
		{Role: RoleUser, Images: []ImageAttachment{previous}},
		{Role: RoleUser, Images: images},
		{Role: RoleUser, Images: images},
		{Role: RoleTool, Images: images},
	}
	for range 2 {
		projected := v.project(s, msgs)
		for i, msg := range projected {
			if (len(msg.Images) != 0) != (i == 2) || len(msgs[i].Images) != 1 || msgs[i].Content != "" {
				t.Fatalf("cross-turn or wrong source image at %d, or archive changed", i)
			}
		}
	}
	var tool agentVisionTurn
	if ok, err := tool.admit(canvas, m, job, s, images, true); err != nil || !ok {
		t.Fatal("canvas tool admission failed", err)
	}
	if err := tool.bind(canvas, m, s); err != nil || !s.visionAuthorized() {
		t.Fatal("canvas tool binding failed", err)
	}
	toolOnly := tool.project(s, []Message{{Role: RoleTool, Images: images}, {Role: RoleUser, Images: images}})
	if len(toolOnly[0].Images) != 1 || len(toolOnly[1].Images) != 0 {
		t.Fatal("canvas tool authorization leaked into user images")
	}
	if err := v.bind(canvas, m, s); err != nil || s.visionAuthorized() {
		t.Fatal("revocation failed", err)
	}
	var next agentVisionTurn
	if err := next.bind(ctx, m, s); err != nil || s.visionAuthorized() {
		t.Fatal("another turn inherited permission", err)
	}
	if probes.Load() != 1 {
		t.Fatal("unexpected additional check")
	}
}

// A retry uses the original generation. No saved message may silently lose
// its verified user image or be appended again to make it visible.
func TestAstraVisionRetryOriginalAttachment(t *testing.T) {
	for _, wire := range []string{ProtocolResponses, ProtocolChat} {
		t.Run(wire, func(t *testing.T) {
			const prompt = "MATRIX_RETRY_ORIGINAL_IMAGE"
			var probes, calls atomic.Int32
			var expected string
			_, m, s, q := irisVisionFixture(t, wire, func(r *http.Request) (*http.Response, error) {
				var data map[string]any
				if err := json.NewDecoder(r.Body).Decode(&data); err != nil {
					return nil, err
				}
				body := string(rawJSON(data))
				w := httptest.NewRecorder()
				if strings.Contains(body, "2 rows of 4 solid color squares") {
					probes.Add(1)
					astraFixtureReply(w, wire, visionPixelAnswer(t, data), "")
				} else {
					i := calls.Add(1)
					if n := strings.Count(body, prompt); n != 1 {
						t.Errorf("request %d has %d copies of user message", i, n)
					}
					if n := strings.Count(body, expected); n != 1 {
						t.Errorf("request %d contains %d copies of the original image, want one", i, n)
					}
					if i == 1 {
						w.Header().Set("Retry-After", "90")
						http.Error(w, "fixture unavailable", http.StatusServiceUnavailable)
					} else {
						astraFixtureReply(w, wire, "RECEIVED", "")
					}
				}
				return w.Result(), nil
			})
			att := composerAsset(t, m.config, "original.jpg", q.Preview)
			att.Kind, att.MIME = "image", "image/jpeg"
			expected = base64.StdEncoding.EncodeToString(q.Preview)
			ctx := context.Background()
			rec, err := m.Create(ctx, m.owner, AgentSpec{RequestID: "image-retry", Task: prompt, ModelID: s.ActiveProfile,
				Workdir: filepath.Dir(m.config), Tools: []string{"view_image"}, Attachments: []ComposerAttachment{att}, MaxRequests: 6})
			if err != nil {
				t.Fatal(err)
			}
			rec, err = m.Wait(ctx, m.owner, rec.ID, 15000)
			if err != nil || rec.State != "failed" || rec.Failure == nil || !rec.Failure.Retryable {
				t.Fatalf("first delivery: %s %s %v", rec.State, rec.Error, err)
			}
			retry := chatRetryRequest{Generation: rec.Generation}
			// Mutating a single byte leaves the size and path unchanged.
			changed := append([]byte(nil), q.Preview...)
			changed[len(changed)/2] ^= 1
			if err = os.WriteFile(att.Asset, changed, 0600); err != nil {
				t.Fatal(err)
			}
			if _, err = m.retryChat(m.owner, rec.ID, retry, nil); err == nil || calls.Load() != 1 {
				t.Fatal("retry accepted a changed image")
			}
			if err = os.WriteFile(att.Asset, q.Preview, 0600); err != nil {
				t.Fatal(err)
			}
			for range 2 {
				if _, err = m.retryChat(m.owner, rec.ID, retry, nil); err != nil {
					t.Fatal(err)
				}
			}
			done, err := m.Wait(ctx, m.owner, rec.ID, 15000)
			if err != nil || done.State != "completed" || done.Generation != rec.Generation || done.ChatRetryAttempt != 1 || len(done.Turns) != 1 || calls.Load() != 2 || probes.Load() != 1 {
				t.Fatalf("retry: state=%s err=%v requests=%d probes=%d", done.State, err, calls.Load(), probes.Load())
			}
		})
	}
}

// The same immutable file may be attached to several user turns. The second
// request should reference the first message as text, not resubmit its pixels.
func TestAstraVisionRepeatedAttachment(t *testing.T) {
	for _, wire := range []string{ProtocolResponses, ProtocolChat} {
		t.Run(wire, func(t *testing.T) {
			var calls, probes atomic.Int32
			var expected string
			_, m, s, q := irisVisionFixture(t, wire, func(r *http.Request) (*http.Response, error) {
				var data map[string]any
				if err := json.NewDecoder(r.Body).Decode(&data); err != nil {
					return nil, err
				}
				body := string(rawJSON(data))
				w := httptest.NewRecorder()
				if strings.Contains(body, "2 rows of 4 solid color squares") {
					probes.Add(1)
					astraFixtureReply(w, wire, visionPixelAnswer(t, data), "")
				} else {
					i := calls.Add(1)
					want := 1
					if i == 3 {
						want = 0
					}
					if n := strings.Count(body, expected); n != want {
						t.Errorf("turn %d: got %d copies of same image, want %d", i, n, want)
					}
					if i == 2 {
						if strings.Contains(body, "does not support image tools") || !strings.Contains(body, "omitted_image_inputs_in_this_message") {
							t.Error("history omission should describe only the old message")
						}
						items, _ := data["input"].([]any)
						if wire == ProtocolChat {
							items, _ = data["messages"].([]any)
						}
						seen := false
						for _, item := range items {
							raw := string(rawJSON(item))
							if strings.Contains(raw, "SECOND_IMAGE_TURN") && strings.Contains(raw, expected) {
								seen = true
							}
						}
						if !seen || !strings.Contains(body, "FIRST_IMAGE_TURN") {
							t.Error("missing second turn image or first turn text")
						}
					}
					astraFixtureReply(w, wire, "RECEIVED", "")
				}
				return w.Result(), nil
			})
			expected = base64.StdEncoding.EncodeToString(q.Preview)
			att := composerAsset(t, m.config, "same.jpg", q.Preview)
			att.Kind, att.MIME = "image", "image/jpeg"
			assets := []ComposerAttachment{att}
			ctx := context.Background()
			rec, err := m.Create(ctx, m.owner, AgentSpec{RequestID: "same-first", Task: "FIRST_IMAGE_TURN", ModelID: s.ActiveProfile, Workdir: filepath.Dir(m.config), Tools: []string{"view_image"}, Attachments: assets, MaxRequests: 10})
			if err != nil {
				t.Fatal(err)
			}
			for i := 1; i <= 3; i++ {
				rec, err = m.Wait(ctx, m.owner, rec.ID, 15000)
				if err != nil || rec.State != "completed" {
					t.Fatalf("turn %d: %s %s %v", i, rec.State, rec.Error, err)
				}
				switch i {
				case 1:
					const text = "SECOND_IMAGE_TURN"
					rec, err = m.sendGenerationAttachments(m.owner, rec.ID, "same-second", text, attachmentMessageHash(text, assets), rec.Generation, assets)
				case 2:
					rec, err = m.SendGeneration(m.owner, rec.ID, "plain-third", "TEXT_ONLY_TURN", rec.Generation)
				}
				if err != nil {
					t.Fatal(err)
				}
			}
			if calls.Load() != 3 || probes.Load() != 1 {
				t.Fatalf("requests=%d probes=%d", calls.Load(), probes.Load())
			}
		})
	}
}

func TestNativeToolImageTurnScope(t *testing.T) {
	for _, wire := range []string{ProtocolResponses, ProtocolChat} {
		t.Run(wire, func(t *testing.T) {
			s := &Settings{Model: ModelFlash, Adapter: "deepseek", APIProtocol: wire, BaseURL: DefaultBaseURL}
			if !SupportsToolImages(s) {
				t.Fatal("fixture needs a native image route")
			}
			img := ImageAttachment{Asset: "test-icon", SHA256: "test", MIME: "image/png"}
			old := Message{Role: RoleTool, ToolCallID: "old", Content: "prior", Images: []ImageAttachment{img}}
			fresh := Message{Role: RoleTool, ToolCallID: "current", Content: "recent", Images: []ImageAttachment{img}}
			upload := Message{Role: RoleUser, Content: "user attachment", Images: []ImageAttachment{img}}
			messages := []Message{old, upload, fresh}
			var v agentVisionTurn
			v.recordNativeToolImages([]Message{fresh})
			for i := 0; i < 2; i++ {
				got := v.project(s, messages)
				if len(got[0].Images) != 0 || !strings.Contains(got[0].Content, "prior") || !strings.Contains(got[0].Content, "omitted_image_inputs_in_this_message") ||
					len(got[1].Images) != 1 || len(got[2].Images) != 1 || len(messages[0].Images) != 1 {
					t.Fatal("projection lost a current image, changed history or replayed an old tool image")
				}
				if len(v.project(s, []Message{old})[0].Images) != 0 {
					t.Fatal("same image does not authorize a different tool call")
				}
			}
			var next agentVisionTurn
			got := next.project(s, messages)
			if len(got[0].Images)+len(got[2].Images) != 0 || len(got[1].Images) != 1 {
				t.Fatal("tool grants survived into the next turn")
			}
		})
	}
}
