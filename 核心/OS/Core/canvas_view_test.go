package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
)

// Both project sessions must transport an explicitly selected revision,
// including a non-adopted one. A damaged original may not be substituted.
func TestPortableCanvasPixelTransport(t *testing.T) {
	useTestStage(t, ReleaseStage{OSFirstRing: true, ShellOnly: true, PortableToolbox: true})
	type obj = map[string]any
	png := imageGenTestPNG(t)
	digest := fmt.Sprintf("%x", sha256.Sum256(png))
	file := digest + ".png"
	var n atomic.Int32
	m, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		i := int(n.Add(1)) - 1
		raw, _ := io.ReadAll(r.Body)
		id := fmt.Sprintf("pixel%d", i)
		var payload struct {
			Input []struct {
				Type   string
				Output json.RawMessage
			}
		}
		if err := json.Unmarshal(raw, &payload); err != nil {
			t.Error(err)
		}
		last := ""
		for _, row := range payload.Input {
			if row.Type == "function_call_output" {
				last = string(row.Output)
			}
		}
		if i >= 12 || i%3 == 2 {
			if i >= 12 {
				t.Error("unexpected request")
			} else if i >= 6 {
				want := "canvas_original_changed"
				if i >= 9 {
					want = "canvas_original_missing"
				}
				if !strings.Contains(last, want) || strings.Contains(last, digest) || strings.Contains(last, "image_mode") {
					t.Errorf("wrong failed view receipt %.300s", last)
				}
				for index, item := range payload.Input {
					if strings.Contains(string(item.Output), "data:image/") {
						t.Errorf("request %d replayed an old tool image from input %d (%s)", i, index, item.Type)
					}
				}
				if strings.Contains(string(raw), "data:image/") {
					t.Errorf("request %d had %d images after a failed read", i, strings.Count(string(raw), "data:image/"))
				}
			} else if !strings.Contains(last, "native_vision") || !strings.Contains(last, digest) || strings.Contains(last, file) || strings.Contains(last, "canvas-view-") || !strings.Contains(string(raw), "data:image/png;base64,") {
				t.Errorf("missing or unscoped pixels on %d, %.420s", i, last)
			}
			fixtureAnswer(w, id, "received", nil)
			return
		}
		args := obj{"action": "open", "name": "canvas"}
		if i%3 == 1 {
			args = obj{"action": "call", "name": "canvas", "arguments": obj{"action": "view", "placement_id": "pl-x", "artifact_id": "art-x", "version_id": "v1"}}
		}
		fixtureAnswer(w, id, "", []any{obj{"type": "function_call", "id": "fc_" + id, "call_id": "call_" + id, "name": "toolbox", "arguments": string(rawJSON(args))}})
	})
	cfg, err := Load(m.config)
	if err != nil {
		t.Fatal(err)
	}
	loopback, err := url.Parse(cfg.ProviderConnections[0].BaseURL)
	if err != nil || loopback.Hostname() != "127.0.0.1" {
		t.Fatal("local test server required")
	}
	// The arbitrary HTTP fixture correctly falls back to OCR. Exercise the
	// verified vision adapter with a transport that only reaches this fixture.
	h, _ := openCoreLinkHome(t, m.config, dir)
	defer h.Close()
	manager, err := h.conversationManager()
	if err != nil {
		t.Fatal(err)
	}
	manager.providerHTTP.Transport = catalogRoundTripper(func(req *http.Request) (*http.Response, error) {
		if req.URL.Host != "api.deepseek.com" && req.URL.Host != loopback.Host {
			return nil, fmt.Errorf("unregistered origin")
		}
		r := req.Clone(req.Context())
		r.URL.Scheme, r.URL.Host, r.Host = loopback.Scheme, loopback.Host, loopback.Host
		return http.DefaultTransport.RoundTrip(r)
	})
	cfg.ProviderConnections[0].BaseURL = DefaultBaseURL
	cfg.ProviderConnections[0].Provider = "deepseek"
	cfg.APIProfiles[0].BaseURL = DefaultBaseURL
	cfg.APIProfiles[0].Adapter = "deepseek"
	cfg.APIProfiles[0].Model = ModelFlash
	cfg.applyPoolProfile()
	if !SupportsToolImages(cfg) {
		t.Fatal("verified vision route required")
	}
	if err = cfg.Save(); err != nil {
		t.Fatal(err)
	}
	folder := filepath.Join(PrivatePaths(m.config).Programs, "workspace")
	project := filepath.Join(folder, "projects", "proj-a")
	if e := os.MkdirAll(filepath.Join(project, "assets"), 0700); e != nil {
		t.Fatal(e)
	}
	put := func(name string, data []byte) {
		t.Helper()
		if e := os.WriteFile(name, data, 0600); e != nil {
			t.Fatal(e)
		}
	}
	put(filepath.Join(folder, "projects.json"), []byte(`{"version":1,"current":"proj-a","projects":[{"id":"proj-a"}]}`))
	put(filepath.Join(project, "scene.json"), rawJSON(obj{"scene": obj{"projectId": "proj-a", "placements": []any{obj{"coordRef": "D4", "placementId": "pl-x", "artifactId": "art-x", "activeVersionId": "v2"}}, "artifacts": obj{"art-x": obj{"artifactId": "art-x", "adoptedVersionId": "v2", "versions": []any{obj{"versionId": "v1", "file": file, "sha256": digest}, obj{"versionId": "v2"}}}}}}))
	put(filepath.Join(project, "assets", file), png)
	ctx := context.Background()
	for i, name := range []string{"workspace", "executor", "workspace", "executor"} {
		if i == 2 {
			put(filepath.Join(project, "assets", file), []byte("corrupt"))
		}
		if i == 3 {
			if err := os.Remove(filepath.Join(project, "assets", file)); err != nil {
				t.Fatal(err)
			}
		}
		s, e := h.conversationCall(ctx, rawJSON(obj{"action": "program_open", "program": name, "project_id": "proj-a"}))
		if e != nil {
			t.Fatal(e)
		}
		id := s.(obj)["session"].(obj)["id"].(string)
		_, e = programTaskFixture(t, h, name, obj{"action": "send", "id": id, "message": "inspect the old icon", "request_id": fmt.Sprintf("verify-%d", i), "project_id": "proj-a"})
		if e != nil {
			t.Fatal(e)
		}
		cm, _ := h.conversationManager()
		result, e := cm.Wait(ctx, cm.owner, id, 35000)
		if e != nil || activeAgent(result.State) || result.Error != "" || int(n.Load()) != 3*(i+1) {
			t.Fatalf("%v %s %v at %d", e, result.State, result.Error, n.Load())
		}
	}
}

func TestReadCanvasPixelsUsesRootLstatAndSameFileWithoutEvalSymlinksAncestorBreak(t *testing.T) {
	dir := t.TempDir()
	assetsDir := filepath.Join(dir, "assets")
	if err := os.MkdirAll(assetsDir, 0700); err != nil {
		t.Fatal(err)
	}
	png := imageGenTestPNG(t)
	digest := fmt.Sprintf("%x", sha256.Sum256(png))
	file := digest + ".png"
	if err := os.WriteFile(filepath.Join(assetsDir, file), png, 0600); err != nil {
		t.Fatal(err)
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	item := canvasReadArtifact{
		ArtifactID: "art-1",
		Versions:   []struct{ VersionID, File, SHA256 string }{{VersionID: "v1", File: file, SHA256: digest}},
	}
	ticket, err := readCanvasPixels(root, "proj-a", item, "A1", portableArgs{Artifact: "art-1", Placement: "pl-1", Version: "v1"})
	if err != nil || ticket == nil || ticket.facts["sha256"] != digest {
		t.Fatalf("readCanvasPixels failed for regular asset: ticket=%+v err=%v", ticket, err)
	}
	// Replace the file with a directory of the same name -> must be rejected by root.Lstat regular check.
	if err := os.Remove(filepath.Join(assetsDir, file)); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(assetsDir, file), 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := readCanvasPixels(root, "proj-a", item, "A1", portableArgs{Artifact: "art-1", Placement: "pl-1", Version: "v1"}); err == nil {
		t.Fatal("readCanvasPixels accepted non-regular asset entry")
	}
}
