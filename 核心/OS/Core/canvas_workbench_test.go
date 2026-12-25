package CORE

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/aieyra/aieyra-os/contracts"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestCanvasWorkbenchOrderViaDesktop(t *testing.T) {
	const project = "proj-workbench"
	var attempts, version atomic.Int32
	pic := imageGenTestPNG(t)
	proof := rawJSON(map[string]any{"data": []map[string]string{{"b64_json": base64.StdEncoding.EncodeToString(pic)}}})
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var q struct {
			Channel, Owner string
			Arguments      struct {
				Action, Ref, Model string
				Payload            map[string]any
			}
		}
		if err := json.NewDecoder(r.Body).Decode(&q); err != nil || q.Channel != "canvas-image" || q.Owner != project || r.Header.Get("X-Aieyra-Canvas") != "image" {
			t.Error("unexpected route")
			w.WriteHeader(400)
			return
		}
		if q.Arguments.Action == "catalog" {
			rev := strings.Repeat("a", 32)
			if version.Load() > 0 {
				rev = strings.Repeat("b", 32)
			}
			json.NewEncoder(w).Encode(map[string]any{"ok": true, "models": []canvasOffer{{Source: "Eyra Workbench", Model: "nano-banana-3", Group: "IMAGE图片", Ref: rev, Sizes: []string{"auto"}}}})
			return
		}
		attempts.Add(1)
		if q.Arguments.Action != "draw" || q.Arguments.Model != "nano-banana-3" || q.Arguments.Ref != strings.Repeat("a", 32) || len(q.Arguments.Payload) != 1 || q.Arguments.Payload["prompt"] != "night sky" {
			t.Error("unexpected image payload", q.Arguments)
		}
		json.NewEncoder(w).Encode(map[string]any{"paid": []byte(proof)})
	}))
	defer server.Close()
	h := openCanvasHost(t, imageGenTestConfig(t, "https://local.invalid/v1", true))
	if h.service == nil {
		t.Fatal("no desktop connection")
	}
	if err := h.service.SetBrowserBridge(server.URL + "/" + strings.Repeat("1", 64)); err != nil {
		t.Fatal(err)
	}
	res, err := h.programImages(context.Background(), rawJSON(map[string]string{"action": "models", "project_id": project}))
	if err != nil {
		t.Fatal(err)
	}
	rows := res.(map[string]any)["models"].([]canvasImageOption)
	m := rows[len(rows)-1]
	if !m.Managed || !m.Ready || m.Edit || m.Group != "IMAGE图片" || strings.Contains(string(rawJSON(res)), strings.Repeat("a", 32)) {
		t.Fatalf("offers %+v", m)
	}
	newOrder := func(id string) map[string]any {
		create := canvasTestCommand(t, h, project, "create", id)
		create["model_binding"] = m.canvasImageModel
		return create
	}
	if got := canvasTestCall(t, h, newOrder("canvas-wb1")); got.State != "prepared" || attempts.Load() != 0 {
		t.Fatal(got.State)
	}
	for range 2 {
		out := canvasTestCall(t, h, canvasTestCommand(t, h, project, "run", "canvas-wb1"))
		if out.Completed != 1 || attempts.Load() != 1 || out.Canvas.Model != m.canvasImageModel {
			t.Fatalf("result %+v, requests %d", out, attempts.Load())
		}
	}
	canvasTestCall(t, h, newOrder("canvas-wb2"))
	version.Store(1)
	out, err := h.programImages(context.Background(), rawJSON(canvasTestCommand(t, h, project, "run", "canvas-wb2")))
	if attempts.Load() != 1 || err == nil && out.(canvasImageReply).Completed != 0 {
		t.Fatal("stale workbench offer was billed")
	}
	if _, err = h.programImages(context.Background(), rawJSON(newOrder("canvas-wb3"))); err == nil {
		t.Fatal("stale offer admitted")
	}
}

func TestCanvasWorkbenchReferencesAndQuality(t *testing.T) {
	w := canvasWorkbench{offer: canvasOffer{Model: "gpt-image-2.6", Edit: true, Sizes: []string{"1024x1024", "3840x2160"}}}
	input := imageGenRequest{Operation: "edit", Prompt: "draw", Quality: "high", OutputFormat: "png", Model: w.offer.Model, Size: "3840x2160"}
	for range 4 {
		input.Images = append(input.Images, protocol.ImageEditInput{Data: imageGenTestPNG(t)})
	}
	p, err := w.payload(input)
	if err != nil || p["format"] != "png" || p["quality"] != "high" || !strings.HasPrefix(p["picture"].(string), "data:image/png;base64,") || len(p["morePictures"].([]string)) != 3 || p["size"] != input.Size {
		t.Fatal("reference conversion", err)
	}
	input.Images = append(input.Images, input.Images[0])
	if _, err = w.payload(input); err == nil {
		t.Fatal("dropped reference")
	}
	input.Images = input.Images[:1]
	input.Size = "2048x2048"
	if _, err = w.payload(input); err == nil {
		t.Fatal("silently changed size")
	}
}

func TestCanvasKeyOfferUsesEnabledConnectionOnly(t *testing.T) {
	c := ProviderConnection{ID: "user-aieyra-99", BaseURL: contracts.Official().Gateway, APIKey: "fixture"}
	s := &Settings{ProviderConnections: []ProviderConnection{c}}
	r := canvasOffer{Connection: c.ID, Model: "nano-banana-3", Source: "管理员"}
	cloud := &canvasCloud{Models: []canvasOffer{r, r}}
	rows := joinCanvasOffers(nil, s, cloud)
	if len(rows) != 1 || !rows[0].Media || !rows[0].Ready || len(rows[0].Sizes) != 1 || rows[0].Sizes[0] != "auto" || rows[0].Edit || rows[0].Managed || strings.Contains(string(rawJSON(rows)), "fixture") {
		t.Fatal(rows)
	}
	off := false
	s.APIProfiles = []APIProfile{{ConnectionID: c.ID, Model: r.Model, ID: "off", Enabled: &off}}
	if len(joinCanvasOffers(nil, s, cloud)) != 0 {
		t.Fatal("disabled profile re-added")
	}
	s.APIProfiles = nil
	s.ProviderConnections[0].Enabled = &off
	if len(joinCanvasOffers(nil, s, cloud)) != 0 {
		t.Fatal("disabled connection reused")
	}
}
