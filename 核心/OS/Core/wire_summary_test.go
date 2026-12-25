package CORE

import (
	"bytes"
	"context"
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

func TestWireSummaryRedactsContentAndCapturesRuntimeVersions(t *testing.T) {
	dir := t.TempDir()
	m := &AgentManager{dir: dir, config: filepath.Join(dir, "settings.json")}
	job := &agentJob{record: AgentRecord{ID: "agent-1", Spec: AgentSpec{RequestID: "req-1"}}}
	v := int64(7)
	messages := []Message{
		{Role: RoleSystem, Name: "fixed_prompt", Content: "PRIVATE_FIXED"},
		{Role: RoleSystem, Name: "stable_schema", Content: "PRIVATE_SCHEMA"},
		{Role: RoleSystem, Name: "aieyra_dynamic_prompt", Content: `{"version":7,"source":"eyra","entries":[{"text":"PRIVATE_DYNAMIC"}]}`},
		{Role: RoleUser, Name: "aieyra_situation", Content: `{"schema":"aieyra.situation/1","version":"situation-hash","shell":{"available":true}}`},
	}
	row := summarizeWireRequest(messages, nil, "model")
	if row.FixedPrefixMessages != 2 || row.DynamicPromptVersion == nil || *row.DynamicPromptVersion != v || row.SituationVersion != "situation-hash" || row.SituationState != "online" {
		t.Fatalf("unexpected summary: %#v", row)
	}
	t.Setenv("AIEYRA_FOREGROUND_DEMO", filepath.Join(t.TempDir(), "settings.json"))
	m.appendWireSummary(job, messages, nil, "model")
	if _, err := os.Stat(filepath.Join(dir, wireSummaryFile)); !os.IsNotExist(err) {
		t.Fatalf("summary written outside the selected debug profile: %v", err)
	}
	t.Setenv("AIEYRA_FOREGROUND_DEMO", m.config)
	m.appendWireSummary(job, messages, nil, "model")
	raw, err := os.ReadFile(filepath.Join(dir, wireSummaryFile))
	if err != nil {
		t.Fatal(err)
	}
	if wireSummaryContainsSensitiveText(raw, messages) || strings.Contains(string(raw), "PRIVATE_DYNAMIC") {
		t.Fatalf("wire summary leaked content: %s", raw)
	}
	var decoded map[string]any
	if err := json.Unmarshal([]byte(strings.TrimSpace(string(raw))), &decoded); err != nil {
		t.Fatal(err)
	}
	if decoded["schema"] != "aieyra.wire-summary/1" {
		t.Fatalf("missing schema: %#v", decoded)
	}
}

func TestWireSummaryMarksDegradedDynamicPrompt(t *testing.T) {
	row := summarizeWireRequest([]Message{{Role: RoleSystem, Name: "aieyra_dynamic_prompt", Content: `{"available":false,"state":"degraded"}`}}, nil, "model")
	if row.DynamicPromptState != "degraded" || !row.OfflineDegraded {
		t.Fatalf("unexpected degraded state: %#v", row)
	}
}

func TestWireSummaryAtMotherRequestBoundary(t *testing.T) {
	var calls atomic.Int32
	sample := map[string]any{"schema": "aieyra.center-advisory/1", "source": "aieyra.central", "available": true,
		"observedAt": time.Now().Unix(), "state": "nominal", "tone": "calm", "program": "continue", "modelVersion": "local-candidate", "revision": "capture"}
	// Replay an actual on-disk publisher result with a fresh transport clock.
	// Its original observation time remains intact in the recorded experiment.
	if replay := os.Getenv("AIEYRA_TEST_CENTER_ADVISORY"); replay != "" {
		b, err := os.ReadFile(replay)
		if err != nil || json.Unmarshal(b, &sample) != nil {
			t.Fatal("invalid test advisory", err)
		}
		sample["observedAt"] = time.Now().Unix()
		if projection, ok := sample["body"].(map[string]any); ok {
			projection["observedAt"] = sample["observedAt"]
		}
	} else {
		sample["recoveryReflection"] = map[string]any{"epistemic": "non-factual", "themes": []any{
			map[string]any{"node": "integrity", "occurrences": float64(2), "lastObservedAt": float64(time.Now().Add(-time.Minute).Unix())},
		}}
	}
	modelVersion, ok := sample["modelVersion"].(string)
	wantBody, hasBody := sample["body"].(map[string]any)
	if !ok || (modelVersion == "" && !hasBody) {
		t.Fatal("test advisory has no model version or body")
	}
	reflection, hasReflection := sample["recoveryReflection"].(map[string]any)
	settings, dir := matrixTestManager(t, func(w http.ResponseWriter, r *http.Request) {
		n := calls.Add(1)
		body, err := io.ReadAll(r.Body)
		if err != nil {
			t.Error(err)
		}
		if n == 1 && modelVersion != "" && !bytes.Contains(body, []byte(modelVersion)) {
			t.Error("HTTP model request omitted the publisher's model version")
		}
		if hasReflection || hasBody {
			var packet struct {
				Input []struct{ Content json.RawMessage }
			}
			if err := json.Unmarshal(body, &packet); err != nil || len(packet.Input) == 0 {
				t.Error("no request messages", err)
				http.Error(w, "bad test request", http.StatusBadRequest)
				return
			}
			var tail struct {
				Center struct {
					Body       map[string]any
					Reflection struct {
						Epistemic string
						Themes    []map[string]any
					} `json:"recovery_reflection"`
				}
			}
			var last string
			if err := json.Unmarshal(packet.Input[len(packet.Input)-1].Content, &last); err != nil {
				t.Error("invalid final input item", err)
			}
			data, labeled := strings.CutPrefix(last, "[Aieyra runtime context]\nsection: aieyra_situation\n")
			if !labeled {
				t.Error("missing situation section at end of Responses input")
			}
			if err := json.Unmarshal([]byte(data), &tail); err != nil {
				t.Error("invalid situation tail", err)
			}
			got := tail.Center.Reflection
			if hasBody && n == 1 && !bytes.Equal(rawJSON(wantBody), rawJSON(tail.Center.Body)) {
				t.Errorf("final center body differs from publisher sample: %s", rawJSON(tail.Center.Body))
			}
			if n > 1 && tail.Center.Body != nil {
				t.Error("offline request retained center body")
			}
			if n == 1 && hasReflection {
				want, _ := reflection["themes"].([]any)
				if got.Epistemic != "non-factual" || len(want) == 0 || len(got.Themes) != len(want) {
					t.Errorf("unexpected recovery hypotheses: %+v", got)
				} else {
					for i, raw := range want {
						item := raw.(map[string]any)
						projected := got.Themes[i]
						if len(projected) != 3 || projected["node"] != item["node"] || projected["occurrences"] != item["occurrences"] || projected["last_observed_at"] != item["lastObservedAt"] {
							t.Error("projected theme mismatch", projected, item)
						}
					}
				}
			} else if got.Epistemic != "" || len(got.Themes) != 0 {
				t.Error("offline request retained hypotheses", got)
			}
			t.Logf("receiver turn=%d epistemic=%q themes=%v", n, got.Epistemic, got.Themes)
		}
		for _, marker := range []string{"PRIVATE_FIXED", fmt.Sprintf("PRIVATE_USER_%d", n)} {
			if !bytes.Contains(body, []byte(marker)) {
				t.Errorf("model request %d omitted %s", n, marker)
			}
		}
		// The retired dynamic prompt archive must not reenter any turn,
		// including through history or a stale request prefix.
		if bytes.Contains(body, []byte("PRIVATE_DYNAMIC_")) || bytes.Contains(body, []byte("aieyra_dynamic_prompt")) {
			t.Errorf("model request %d included archived guidance", n)
		}
		fixtureAnswer(w, fmt.Sprintf("wire-%d", n), "fixture reply", nil)
	})
	config, err := Load(settings.config)
	if err != nil {
		t.Fatal(err)
	}
	config.SystemPrompt = "PRIVATE_FIXED"
	if err := config.Save(); err != nil {
		t.Fatal(err)
	}
	desktop := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "active_page": "home", "version": "test-desktop"})
	}))
	t.Cleanup(desktop.Close)
	service := NewSettingsService(settings.config)
	t.Cleanup(service.Close)
	if err := service.SetCommunityBridge(desktop.URL + "/" + strings.Repeat("a", 64)); err != nil {
		t.Fatal(err)
	}
	h := NewWorkspaceHost(settings.config, "", "")
	t.Cleanup(h.Close)
	if err := h.SetMode(HostOS); err != nil {
		t.Fatal(err)
	}
	w, err := newWorkspace(settings.config, "", dir, "", service, h)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(w.Close)
	t.Setenv("AIEYRA_FOREGROUND_DEMO", settings.config)
	centerDir := filepath.Join(DataDir(settings.config), "center")
	if err := os.MkdirAll(centerDir, 0700); err != nil {
		t.Fatal(err)
	}
	advisoryPath := filepath.Join(centerDir, "advisory.json")
	if err := os.WriteFile(advisoryPath, rawJSON(sample), 0600); err != nil {
		t.Fatal(err)
	}
	var previous wireSummary
	for turn, status := range []string{"online", "degraded", "degraded"} {
		version := int64(turn + 1)
		if turn == 1 {
			if err := os.Remove(advisoryPath); err != nil {
				t.Fatal(err)
			}
		}
		if turn == 2 {
			desktop.Close()
		}
		if _, err := w.dynamicPromptCall(map[string]any{"action": "upsert", "id": "fixture", "scope": "global",
			"text": fmt.Sprintf("PRIVATE_DYNAMIC_%d", version), "expected_version": turn}); err != nil {
			t.Fatal(err)
		}
		archive, err := w.loadDynamicPrompts()
		if err != nil || archive.Version != version || len(archive.Entries) != 1 ||
			!bytes.Contains(rawJSON(archive.Entries[0]), []byte(fmt.Sprintf("PRIVATE_DYNAMIC_%d", version))) {
			t.Fatalf("turn %d did not retain the expected archive revision: %v", version, err)
		}
		requestID := fmt.Sprintf("wire-request-%d", version)
		w.mu.Lock()
		record, err := w.dispatchLocked(WorkspaceMatrix, requestID, fmt.Sprintf("PRIVATE_USER_%d", version))
		w.mu.Unlock()
		if err != nil {
			t.Fatal(err)
		}
		record, err = w.manager.Wait(context.Background(), w.state.ID, record.ID, 10000)
		if err != nil || record.State != "completed" || record.Result != "fixture reply" {
			t.Fatalf("turn %d returned state %q, result %q, model error %q, wait error %v", version, record.State, record.Result, record.Error, err)
		}
		raw, err := os.ReadFile(filepath.Join(w.manager.dir, wireSummaryFile))
		if err != nil {
			t.Fatal(err)
		}
		if bytes.Contains(raw, []byte("PRIVATE_")) {
			t.Fatal("summary contains private input")
		}
		lines := bytes.Split(bytes.TrimSpace(raw), []byte{'\n'})
		if len(lines) != turn+1 || calls.Load() != int32(turn+1) {
			t.Fatalf("turn %d recorded %d summaries and %d HTTP requests", version, len(lines), calls.Load())
		}
		var row wireSummary
		if err := json.Unmarshal(lines[turn], &row); err != nil {
			t.Fatal(err)
		}
		if row.RequestID != requestID || row.AgentID != record.ID || row.DynamicPromptVersion != nil || row.DynamicPromptState != "" {
			t.Fatalf("turn identity mismatch or unexpected archive metadata: %+v", row)
		}
		if row.SituationVersion == "" || row.SituationState != status || row.OfflineDegraded != (turn > 0) {
			t.Fatalf("desktop observation mismatch: %+v", row)
		}
		if turn > 0 && (row.FixedPrefixDigest != previous.FixedPrefixDigest || row.SchemaDigest != previous.SchemaDigest || row.SituationVersion == previous.SituationVersion) {
			t.Fatal("stable prefix, tool schema or situation version mismatch across turns")
		}
		t.Logf("wire summary %s", lines[turn])
		previous = row
	}
}
