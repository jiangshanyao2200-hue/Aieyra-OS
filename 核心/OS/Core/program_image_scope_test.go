// AI-CHAIN: workspace.canvas -> core.rpc | Synthetic orders exercise the real local HTTP transport.
package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func openCanvasHost(t *testing.T, config string) *WorkspaceHost {
	t.Helper()
	h := NewWorkspaceHost(config, "", "")
	if err := h.SetMode(HostOS); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(h.Close)
	return h
}

func canvasTestCommand(t *testing.T, h *WorkspaceHost, project, action, id string) map[string]any {
	t.Helper()
	owner, e := canvasOwner(project)
	if e != nil {
		t.Fatal(e)
	}
	a := map[string]any{"project_id": project, "session_id": owner.SessionID, "actor_id": owner.ActorID, "region_id": owner.RegionID, "action": action}
	if action == "create" || action == "generate" {
		a["request_id"] = id
		a["prompt"] = "night sky"
		a["target_artifact_id"] = "art-blue"
		a["coord_ref"] = "A1"
		a["model_binding"] = canvasModel(resolveImageGenChoice(h.config))
	} else {
		a["batch_id"] = id
	}
	return a
}

func canvasTestCall(t *testing.T, h *WorkspaceHost, a map[string]any) canvasImageReply {
	t.Helper()
	result, err := h.programImages(context.Background(), rawJSON(a))
	if err != nil {
		t.Fatalf("action %s: %v", a["action"], err)
	}
	return result.(canvasImageReply)
}

func TestCanvasOrderOwnerSwitchAndRecovery(t *testing.T) {
	picture := imageGenTestPNG(t)
	var hits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		if r.Method != "POST" || r.URL.Path != "/images/generations" {
			t.Error(r.Method, r.URL.Path)
		}
		json.NewEncoder(w).Encode(map[string]any{"data": []map[string]string{{"b64_json": base64.StdEncoding.EncodeToString(picture)}}})
	}))
	defer server.Close()
	config := imageGenTestConfig(t, server.URL, true)
	h := openCanvasHost(t, config)
	const project, id = "proj-night-cover", "canvas-01"
	models, err := h.programImages(context.Background(), rawJSON(map[string]string{"action": "models", "project_id": project}))
	if err != nil || strings.Contains(string(rawJSON(models)), "fake-key") || !strings.Contains(string(rawJSON(models)), "image-model") {
		t.Fatalf("model listing: %v", err)
	}
	create := canvasTestCommand(t, h, project, "create", id)
	got := canvasTestCall(t, h, create)
	if got.State != "prepared" || got.Canvas.SessionID != create["session_id"] || hits.Load() != 0 {
		t.Fatal("not an unsubmitted order", got.State)
	}
	for _, act := range []string{"status", "run", "recover", "cancel", "create"} {
		if _, err = h.programImages(context.Background(), rawJSON(canvasTestCommand(t, h, "proj-other", act, id))); err == nil {
			t.Error("other project", act)
		}
	}
	if _, err = runImageGen(context.Background(), h.config, rawJSON(map[string]string{"batch_id": id, "action": "run"})); err == nil {
		t.Fatal("generic tools must not execute a project order")
	}
	create["prompt"] = "different request"
	if _, err = h.programImages(context.Background(), rawJSON(create)); err == nil {
		t.Fatal("accepted changed prompt")
	}
	create["prompt"] = "night sky"
	run := canvasTestCommand(t, h, project, "run", id)
	out := canvasTestCall(t, h, run)
	if hits.Load() != 1 || out.Completed != 1 || len(out.Images) != 1 || out.Images[0].TaskID != got.Canvas.SessionID {
		t.Fatal(out.State, hits.Load())
	}
	h.Close()
	h = openCanvasHost(t, config)
	for _, a := range []map[string]any{run, create, canvasTestCommand(t, h, project, "recover", id)} {
		replay := canvasTestCall(t, h, a)
		if hits.Load() != 1 || replay.Completed != 1 || len(replay.Usage) != 1 || replay.Images[0].ID != out.Images[0].ID {
			t.Fatal("replay", replay.State, hits.Load())
		}
	}
	// Reject a stale profile before submitting a second order.
	second := canvasTestCommand(t, h, project, "create", "canvas-02")
	canvasTestCall(t, h, second)
	settings, err := os.ReadFile(config)
	if err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(config, []byte(strings.ReplaceAll(string(settings), "fake-key-only", "fake-key-updated")), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err = h.programImages(context.Background(), rawJSON(canvasTestCommand(t, h, project, "run", "canvas-02"))); err == nil || hits.Load() != 1 {
		t.Fatal("stale connection charged")
	}
	if original := canvasTestCall(t, h, create); original.State != "completed" {
		t.Fatal("lost original after change")
	}
}

func TestCanvasOrderCancelBeforeAndAfterSubmit(t *testing.T) {
	started := make(chan struct{}, 2)
	end := make(chan struct{})
	var hits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		started <- struct{}{}
		<-end
	}))
	defer server.Close()
	defer close(end)
	config := imageGenTestConfig(t, server.URL, true)
	h := openCanvasHost(t, config)
	a := func(action, id string) map[string]any { return canvasTestCommand(t, h, "proj-one", action, id) }
	const early = "canvas-early"
	canvasTestCall(t, h, a("create", early))
	stopped := canvasTestCall(t, h, a("cancel", early))
	if !stopped.CancelRequested || stopped.State != "cancelled" {
		t.Fatal(stopped.State)
	}
	h.Close()
	h = openCanvasHost(t, config)
	if _, err := h.programImages(context.Background(), rawJSON(a("run", early))); hits.Load() != 0 {
		t.Fatal(err, hits.Load())
	}
	const late = "canvas-late"
	canvasTestCall(t, h, a("create", late))
	raw := rawJSON(a("run", late))
	finished := make(chan struct{})
	go func() { defer close(finished); _, _ = h.programImages(context.Background(), raw) }()
	select {
	case <-started:
	case <-time.After(10 * time.Second):
		t.Fatal("provider not called")
	}
	if state := canvasTestCall(t, h, a("run", late)); state.State != "running" {
		t.Fatal(state.State)
	}
	cancel := canvasTestCall(t, h, a("cancel", late))
	if !cancel.CancelRequested {
		t.Fatal("missing cancel marker")
	}
	select {
	case <-finished:
	case <-time.After(10 * time.Second):
		t.Fatal("did not stop")
	}
	h.Close()
	h = openCanvasHost(t, config)
	uncertain := canvasTestCall(t, h, a("status", late))
	if !uncertain.CancelRequested || !uncertain.RemoteUnknown || uncertain.Submitted != 1 {
		t.Fatalf("status %+v", uncertain)
	}
	canvasTestCall(t, h, a("recover", late))
	if hits.Load() != 1 {
		t.Fatal("submitted twice")
	}
}

func TestCanvasOrderReferenceAndVersion(t *testing.T) {
	picture := imageGenTestPNG(t)
	var hits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		if r.URL.Path != "/images/edits" {
			t.Error(r.URL.Path)
		}
		f, _, err := r.FormFile("image")
		if err != nil {
			t.Error(err)
			return
		}
		defer f.Close()
		body, _ := io.ReadAll(f)
		if sha256.Sum256(body) != sha256.Sum256(picture) {
			t.Error("pixels changed")
		}
		json.NewEncoder(w).Encode(map[string]any{"data": []map[string]string{{"b64_json": base64.StdEncoding.EncodeToString(picture)}}})
	}))
	defer server.Close()
	h := openCanvasHost(t, imageGenTestConfig(t, server.URL, true))
	const project = "proj-one"
	root := filepath.Join(PrivatePaths(h.config).Programs, "workspace", "projects", project, "assets")
	if err := os.MkdirAll(root, 0700); err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256(picture)
	file := filepath.Join(root, hex.EncodeToString(sum[:])+".png")
	if err := os.WriteFile(file, picture, 0600); err != nil {
		t.Fatal(err)
	}
	a := canvasTestCommand(t, h, project, "generate", "canvas-ref")
	a["operation"] = "edit"
	a["source_artifact_id"] = "art-blue"
	a["source_version_id"] = "v1"
	a["images"] = []string{filepath.Join(t.TempDir(), filepath.Base(file))}
	if _, err := h.programImages(context.Background(), rawJSON(a)); err == nil {
		t.Error("foreign file accepted")
	}
	a["images"] = []string{file}
	out := canvasTestCall(t, h, a)
	if out.Canvas.SourceVersion != "v1" || out.Completed != 1 || hits.Load() != 1 {
		t.Fatalf("reference %s %d", out.State, hits.Load())
	}
	a["source_version_id"] = "v2"
	if _, err := h.programImages(context.Background(), rawJSON(a)); err == nil || hits.Load() != 1 {
		t.Fatal(fmt.Sprint(err, hits.Load()))
	}
}
