package CORE

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync/atomic"
	"testing"
)

func TestCanvasMemberRevocationAndIsolatedBilling(t *testing.T) {
	picture := imageGenTestPNG(t)
	var hits atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		json.NewEncoder(w).Encode(map[string]any{"data": []map[string]string{{"b64_json": base64.StdEncoding.EncodeToString(picture)}}})
	}))
	defer server.Close()
	config := imageGenTestConfig(t, server.URL, true)
	h := openCanvasHost(t, config)
	const id, project = "canvas-role", "proj-role"
	cmd := func(action string) map[string]any { return canvasTestCommand(t, h, project, action, id) }
	canvasTestCall(t, h, cmd("create"))
	set := func(enable bool, revision int) error {
		_, e := h.programImages(context.Background(), rawJSON(map[string]any{"action": "access", "project_id": project, "actor_id": canvasArtist, "enabled": enable, "revision": revision}))
		return e
	}
	if err := set(false, 0); err != nil {
		t.Fatal(err)
	}
	if err := set(true, 0); err == nil {
		t.Fatal("stale grant")
	}
	if _, e := h.programImages(context.Background(), rawJSON(canvasTestCommand(t, h, project, "create", "canvas-denied"))); e == nil {
		t.Fatal("revoked role dispatched")
	}
	if out := canvasTestCall(t, h, cmd("status")); out.State != "prepared" {
		t.Fatal("receipt query was lost", out.State)
	}
	if err := set(true, 1); err != nil {
		t.Fatal(err)
	}
	if _, e := h.programImages(context.Background(), rawJSON(cmd("run"))); e == nil {
		t.Fatal("stale order was accepted")
	}
	if out := canvasTestCall(t, h, cmd("status")); out.Submitted != 0 || hits.Load() != 0 || len(out.Failed) != 1 {
		t.Fatal("stale order authority", out.State)
	}
	const second = "canvas-fresh"
	canvasTestCall(t, h, canvasTestCommand(t, h, project, "create", second))
	out := canvasTestCall(t, h, canvasTestCommand(t, h, project, "run", second))
	if out.Completed != 1 || hits.Load() != 1 {
		t.Fatal(out.State, out.Failed)
	}
	if err := set(false, 2); err != nil {
		t.Fatal(err)
	}
	canvasTestCall(t, h, canvasTestCommand(t, h, project, "recover", second))
	dir, e := canvasDirectory(config, project)
	if e != nil {
		t.Fatal(e)
	}
	files, e := os.ReadDir(filepath.Join(dir, "usage"))
	if e != nil || len(files) != 1 || files[0].Name() != second+".json" {
		t.Fatal("accounting entry", e, len(files))
	}
	data, e := os.ReadFile(filepath.Join(dir, "usage", files[0].Name()))
	var got struct {
		Owner canvasImageOwner `json:"owner"`
		Usage AgentUsage       `json:"usage"`
	}
	if e != nil || json.Unmarshal(data, &got) != nil || got.Owner != out.Canvas.canvasImageOwner || got.Usage.SourceID != out.Usage[0].SourceID {
		t.Fatal("receipt owner or source changed")
	}
	if hits.Load() != 1 {
		t.Fatal("duplicate charge")
	}
	other, e := canvasGrantFor(config, "proj-other")
	if e != nil || !other.Enabled {
		t.Fatal("unrelated project", e)
	}
}

// Interrupt only a throwaway ledger between intent and the paid response.
// The source receipt must survive and recovery must never submit again.
func TestCanvasOrderRepairLedger(t *testing.T) {
	picture := imageGenTestPNG(t)
	const id, project = "canvas-usage", "proj-usage"
	var hits atomic.Int32
	ledgerPath := make(chan string, 1)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if hits.Add(1) != 1 {
			t.Error("a paid request was repeated")
			w.WriteHeader(409)
			return
		}
		ledger := <-ledgerPath
		if e := os.Rename(ledger, ledger+".held"); e != nil {
			t.Error(e)
		}
		if e := os.WriteFile(ledger, []byte("synthetic write fault"), 0600); e != nil {
			t.Error(e)
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"usage": map[string]int{"input_tokens": 39, "output_tokens": 515}, "data": []map[string]string{{"b64_json": base64.StdEncoding.EncodeToString(picture)}}})
	}))
	defer server.Close()
	config := imageGenTestConfig(t, server.URL, true)
	dir, e := canvasDirectory(config, project)
	if e != nil {
		t.Fatal(e)
	}
	ledger := filepath.Join(dir, "usage")
	ledgerPath <- ledger
	h := openCanvasHost(t, config)
	cmd := func(action string) canvasImageReply {
		return canvasTestCall(t, h, canvasTestCommand(t, h, project, action, id))
	}
	cmd("create")
	result := cmd("run")
	if result.AccountingError == "" || result.Submitted != 1 || result.Completed != 1 || result.State != "accounting_failed" || len(result.Images) != 1 {
		t.Fatalf("state=%s submitted=%d complete=%d accounting error=%q", result.State, result.Submitted, result.Completed, result.AccountingError)
	}
	if e = os.Remove(ledger); e != nil {
		t.Fatal(e)
	}
	if e = os.Rename(ledger+".held", ledger); e != nil {
		t.Fatal(e)
	}
	h.Close()
	h = openCanvasHost(t, config)
	for _, action := range []string{"recover", "recover", "status", "run"} {
		restored := cmd(action)
		if restored.State != "completed" || len(restored.Images) != 1 || restored.Images[0].ID != result.Images[0].ID || len(restored.Usage) != 1 || restored.Usage[0].Output != 515 || hits.Load() != 1 {
			t.Fatal(action, restored.State, hits.Load())
		}
	}
	raw, e := os.ReadFile(filepath.Join(ledger, id+".json"))
	var record struct {
		Usage AgentUsage
		Owner canvasImageOwner
	}
	if e != nil || json.Unmarshal(raw, &record) != nil || record.Usage.Input != 39 || record.Usage.Output != 515 || record.Owner.ProjectID != project {
		t.Fatal("incomplete usage repair", e)
	}
}

func TestCanvasGrantRejectsOversizedOrNonRegularFileAndInvalidUsageID(t *testing.T) {
	config := filepath.Join(t.TempDir(), "config.json")
	dir, err := canvasDirectory(config, "proj-guard")
	if err != nil {
		t.Fatal(err)
	}
	// Oversized artist-access.json must be rejected cleanly before unbounded read.
	if err := os.WriteFile(filepath.Join(dir, "artist-access.json"), make([]byte, 70<<10), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := canvasGrantFor(config, "proj-guard"); err == nil {
		t.Fatal("oversized artist-access.json accepted")
	}
	// Directory planted at artist-access.json must be rejected.
	_ = os.Remove(filepath.Join(dir, "artist-access.json"))
	if err := os.MkdirAll(filepath.Join(dir, "artist-access.json"), 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := canvasGrantFor(config, "proj-guard"); err == nil {
		t.Fatal("directory artist-access.json accepted")
	}
	// Usage writer must reject traversal batch IDs.
	ctx := canvasAccounting(context.Background(), config, "../escape", &canvasImageBinding{canvasImageOwner: canvasImageOwner{ProjectID: "proj-guard"}})
	writer, _ := ctx.Value(imageUsageWriterKey{}).(func(AgentUsage) error)
	if writer == nil || writer(AgentUsage{Input: 1}) == nil {
		t.Fatal("traversal batch_id accepted by canvasAccounting")
	}
}
