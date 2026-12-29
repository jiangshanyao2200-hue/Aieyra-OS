// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: irisVisionFixture; irisVisionPixelAnswer; TestIrisVisionProbe; TestIrisVisionDenials; TestIrisVisionFailure; TestIrisVisionConnectionChange; TestIrisVisionConcurrentCancellation
// Impact: python -B scripts/code-atlas.py show Core/iris_vision_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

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
	"strings"
	"sync/atomic"
	"testing"
)

func irisVisionFixture(t *testing.T, wire string, handler offlineSearchWire) (*WorkspaceHost, *AgentManager, *Settings, irisTurn) {
	t.Helper()
	m, _ := memoryTestManager(t, func(http.ResponseWriter, *http.Request) { t.Error("unexpected network request") })
	s, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	s.APIProfiles[0].Model, s.APIProfiles[0].Protocol = "gpt-6.3-astra", wire
	s.applyPoolProfile()
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}
	s, err = m.settings("local-model")
	if err != nil {
		t.Fatal(err)
	}
	if SupportsToolImages(s) || requestProfile(s, false).SupportsImages {
		t.Fatal("arbitrary relay inherited vision")
	}
	h := openCanvasHost(t, m.config)
	m.providerHTTP = &http.Client{Transport: handler}
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, image.NewRGBA(image.Rect(0, 0, 19, 27)), nil); err != nil {
		t.Fatal(err)
	}
	owner, _ := canvasOwner("proj-vision")
	q := irisTurn{canvasImageOwner: owner, Action: "iris_turn", Profile: s.ActiveProfile, Message: "PRIVATE_MESSAGE", Board: rawJSON("PRIVATE_BOARD"), Reference: true, Preview: buf.Bytes()}
	return h, m, s, q
}

// Decode the actual wire image independently. The expected sequence is never
// passed into the transport, including in the prompt or the attachment label.
func irisVisionPixelAnswer(t *testing.T, r *http.Request) string {
	t.Helper()
	var body map[string]any
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		t.Error(err)
		return ""
	}
	if body["prompt_cache_key"] != nil {
		t.Error("Iris probe must not send its session key")
	}
	return visionPixelAnswer(t, body)
}

func visionPixelAnswer(t *testing.T, body map[string]any) string {
	t.Helper()
	data := string(rawJSON(body))
	if body["model"] != "gpt-6.3-astra" || strings.Contains(data, "PRIVATE_") ||
		body["tools"] != nil || body["tool_choice"] != nil || strings.Count(data, "data:image/") != 1 {
		t.Error("probe leaked data, history, tools or a routing key")
	}
	_, payload, found := strings.Cut(data, "data:image/jpeg;base64,")
	value, _, _ := strings.Cut(payload, "\"")
	blob, err := base64.StdEncoding.DecodeString(value)
	if !found || err != nil {
		t.Error("missing synthetic image")
		return ""
	}
	img, err := jpeg.Decode(bytes.NewReader(blob))
	if err != nil || img.Bounds() != image.Rect(0, 0, 384, 192) {
		t.Error("probe must only transmit generated pixels")
		return ""
	}
	var letters strings.Builder
	for i := range 8 {
		r, g, b, _ := img.At(48+(i%4)*96, 48+(i/4)*96).RGBA()
		switch {
		case r > 50000 && g > 50000:
			letters.WriteByte('Y')
		case r > 50000:
			letters.WriteByte('R')
		case g > 35000:
			letters.WriteByte('G')
		case b > 50000:
			letters.WriteByte('B')
		default:
			t.Error("unknown tile")
		}
	}
	if strings.Contains(strings.Split(data, "data:image/")[0], letters.String()) {
		t.Error("answer found in plain text")
	}
	return letters.String()
}

func TestIrisVisionProbe(t *testing.T) {
	for _, wire := range []string{ProtocolResponses, ProtocolChat} {
		t.Run(wire, func(t *testing.T) {
			var calls atomic.Int32
			h, m, s, q := irisVisionFixture(t, wire, func(r *http.Request) (*http.Response, error) {
				calls.Add(1)
				answer := irisVisionPixelAnswer(t, r)
				w := httptest.NewRecorder()
				if wire == ProtocolResponses {
					fixtureAnswer(w, "probe", answer, nil)
				} else {
					w.Header().Set("Content-Type", "application/json")
					_ = json.NewEncoder(w).Encode(map[string]any{"id": "probe", "choices": []any{map[string]any{"index": 0, "message": map[string]any{"role": "assistant", "content": answer}, "finish_reason": "stop"}}, "usage": map[string]int{"prompt_tokens": 80, "completion_tokens": 20}})
				}
				return w.Result(), nil
			})
			ctx := WithProviderSession(context.Background(), "PRIVATE_SESSION")
			s.UserID = "PRIVATE_USER"
			for i := range 2 {
				ok, err := h.irisCanView(ctx, m, s, &q, true)
				if err != nil || !ok || !requestProfile(s, false).SupportsImages || calls.Load() != 1 {
					t.Fatalf("turn %d verified=%v calls=%d err=%v", i, ok, calls.Load(), err)
				}
				if SupportsToolImages(s) || requestProfile(s.Clone(), false).SupportsImages {
					t.Fatal("ephemeral permit escaped this request")
				}
				preview, release, err := irisPreview(q.Preview)
				if err != nil {
					t.Fatal(err)
				}
				msgs := []Message{{Role: RoleUser, Content: q.Message, Images: []ImageAttachment{preview}}}
				var req any
				if wire == ProtocolResponses {
					req = BuildResponsesRequest(s, msgs, false, nil)
				} else {
					req = BuildRequest(s, msgs, false)
				}
				encoded := string(rawJSON(req))
				release()
				if !strings.Contains(encoded, base64.StdEncoding.EncodeToString(q.Preview)) {
					t.Fatal("verified turn lost its preview")
				}
				s.APIKey = "rotated"
				if requestProfile(s, false).SupportsImages {
					t.Fatal("permit survived credential rotation")
				}
				s, err = m.settings(q.Profile)
				if err != nil {
					t.Fatal(err)
				}
			}
			rows := readAllUsageLedgerRows(t, m.dir)
			if len(rows) != 1 || rows[0]["kind"] != "iris_vision_probe" || rows[0]["input_tokens"] != float64(80) || rows[0]["output_tokens"] != float64(20) {
				t.Fatal("probe was not accounted once", rows)
			}
		})
	}
}

func TestIrisVisionDenials(t *testing.T) {
	h, m, s, q := irisVisionFixture(t, ProtocolResponses, func(*http.Request) (*http.Response, error) {
		t.Error("denied probe reached transport")
		return nil, context.Canceled
	})
	check := func(s *Settings, q irisTurn, requested bool) {
		t.Helper()
		if ok, err := h.irisCanView(context.Background(), m, s, &q, requested); ok || err != nil || requestProfile(s, false).SupportsImages {
			t.Fatal("unsupported probe admitted", err)
		}
	}
	check(s, q, false)
	for _, edit := range []func(*irisTurn){
		func(q *irisTurn) { q.Action = "iris_stop" },
		func(q *irisTurn) { q.Reference = false },
		func(q *irisTurn) { q.Preview = nil },
		func(q *irisTurn) { q.Preview = []byte{1} },
		func(q *irisTurn) { q.Profile = "other" },
	} {
		copy := q
		edit(&copy)
		check(s, copy, true)
	}
	for _, edit := range []func(*Settings){
		func(s *Settings) {
			s.Model = "gpt-6.3-astra-other"
			s.APIProfiles[0].Model = s.Model
			s.ModelVision = true
		},
		func(s *Settings) { s.APIProtocol = "unregistered"; s.APIProfiles[0].Protocol = s.APIProtocol },
		func(s *Settings) { s.APIProfiles[0].Kind = "image" },
		func(s *Settings) { off := false; s.ProviderConnections[0].Enabled = &off },
	} {
		copy := s.Clone()
		edit(copy)
		check(copy, q, true)
	}
	h.toolControl.mu.Lock()
	h.toolControl.state.Disabled[portableID("view_image")] = true
	h.toolControl.mu.Unlock()
	check(s, q, true)
}

func TestIrisVisionFailure(t *testing.T) {
	for _, status := range []int{200, 503} {
		t.Run(http.StatusText(status), func(t *testing.T) {
			var calls atomic.Int32
			h, m, s, q := irisVisionFixture(t, ProtocolResponses, func(r *http.Request) (*http.Response, error) {
				calls.Add(1)
				w := httptest.NewRecorder()
				if status == 200 {
					fixtureAnswer(w, "blind", "I accept images", nil)
				} else {
					http.Error(w, "busy", status)
				}
				return w.Result(), nil
			})
			for range 2 {
				if ok, err := h.irisCanView(context.Background(), m, s, &q, true); ok || err != nil || requestProfile(s, false).SupportsImages {
					t.Fatal("unverified route admitted", err)
				}
			}
			if calls.Load() != 1 {
				t.Fatal("unexpected retry", calls.Load())
			}
		})
	}
}

func TestIrisVisionConnectionChange(t *testing.T) {
	var config string
	h, m, s, q := irisVisionFixture(t, ProtocolResponses, func(r *http.Request) (*http.Response, error) {
		w := httptest.NewRecorder()
		answer := irisVisionPixelAnswer(t, r)
		live, err := Load(config)
		if err != nil {
			t.Error(err)
			return nil, err
		}
		live.APIProfiles[0].ConnectionID = "other"
		live.ProviderConnections[0].ID = "other"
		live.applyPoolProfile()
		if err = live.Save(); err != nil {
			t.Error(err)
			return nil, err
		}
		fixtureAnswer(w, "stale", answer, nil)
		return w.Result(), nil
	})
	config = m.config
	if ok, err := h.irisCanView(context.Background(), m, s, &q, true); ok || err == nil || requestProfile(s, false).SupportsImages {
		t.Fatal("expected pending probe to reject a changed connection", err)
	}
}

func TestIrisVisionConcurrentCancellation(t *testing.T) {
	m := &AgentManager{}
	key := visionRouteKey{1}
	started, finish := make(chan struct{}), make(chan struct{})
	done := make(chan bool, 1)
	owner, cancelOwner := context.WithCancel(context.Background())
	defer cancelOwner()
	go func() {
		done <- m.visionCheck(owner, key, func() bool {
			close(started)
			<-finish
			return true
		})
	}()
	<-started
	waiter, cancelWait := context.WithCancel(context.Background())
	cancelWait()
	duplicate := func() bool {
		t.Error("duplicated an in-flight or cached request")
		return false
	}
	if m.visionCheck(waiter, key, duplicate) {
		t.Error("stopped waiter inherited a result")
	}
	cancelOwner()
	close(finish)
	if <-done {
		t.Fatal("stopped owner retained a result")
	}
	ctx := context.Background()
	if !m.visionCheck(ctx, key, func() bool { return true }) || !m.visionCheck(ctx, key, duplicate) {
		t.Fatal("cancellation prevented a later explicit verification")
	}
	if m.visionCheck(ctx, visionRouteKey{2}, func() bool { return false }) {
		t.Fatal("another route inherited a positive result")
	}
}
