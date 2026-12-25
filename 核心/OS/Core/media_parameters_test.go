package CORE

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"testing"
)

func TestImageAliasUsesHighestQualityAndExplicitSize(t *testing.T) {
	payload := base64.StdEncoding.EncodeToString(imageGenTestPNG(t))
	var attempts []map[string]any
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body map[string]any
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		attempts = append(attempts, body)
		_ = json.NewEncoder(w).Encode(map[string]any{"data": []map[string]string{{"b64_json": payload}}})
	}))
	defer server.Close()
	config := imageGenTestConfig(t, server.URL, true)
	s, err := Load(config)
	if err != nil {
		t.Fatal(err)
	}
	p := &s.APIProfiles[0]
	p.Model = "opaque-image-alias"
	p.MediaParameters = map[string]mediaParameterSettings{"image": {Template: &mediaTemplate{ID: "source", Model: "gpt-image-2", Values: mediaValues{Quality: "medium", Size: "1024x1536"}}}}
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	for _, raw := range []string{
		`{"request_id":"one","prompt":"first"}`,
		`{"request_id":"one","prompt":"first"}`,
		`{"request_id":"two","prompt":"second","size":"1024x1024","quality":"high"}`,
	} {
		if _, e := runImageGen(context.Background(), config, json.RawMessage(raw)); e != nil {
			t.Fatal(e)
		}
	}
	if len(attempts) != 2 || attempts[0]["model"] != p.Model || attempts[0]["size"] != "1536x1024" || attempts[0]["quality"] != "high" ||
		attempts[1]["model"] != p.Model || attempts[1]["quality"] != "high" || attempts[1]["size"] != "1024x1024" {
		t.Fatal(attempts)
	}
}

func TestImageProviderDefaultUsesHighestAvailableWithoutAnExplicitOverride(t *testing.T) {
	payload := base64.StdEncoding.EncodeToString(imageGenTestPNG(t))
	var mu sync.Mutex
	var qualities []string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Quality string `json:"quality"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
			return
		}
		mu.Lock()
		qualities = append(qualities, body.Quality)
		mu.Unlock()
		_ = json.NewEncoder(w).Encode(map[string]any{"data": []map[string]string{{"b64_json": payload}}})
	}))
	defer server.Close()
	config := imageGenTestConfig(t, server.URL, true)
	s, err := Load(config)
	if err != nil {
		t.Fatal(err)
	}
	profile := &s.APIProfiles[0]
	setTiers := func(tiers ...string) {
		t.Helper()
		profile.ParameterSpecs = []ParameterSpec{{Key: "quality", Type: "enum", Values: tiers}}
		if err := s.Save(); err != nil {
			t.Fatal(err)
		}
	}
	run := func(raw string) imageGenResult {
		t.Helper()
		result, err := runImageGen(context.Background(), config, json.RawMessage(raw))
		if err != nil || result.Completed != 1 {
			t.Fatalf("image generation failed: %+v, %v", result, err)
		}
		return result
	}
	setTiers("low", "medium")
	const omitted = `{"request_id":"omitted-quality","prompt":"first"}`
	result := run(omitted)
	if len(result.Images) != 1 || result.Images[0].Quality != "medium" {
		t.Fatal(result.Images)
	}
	batch, err := loadImageBatch(filepath.Join(PrivatePaths(config).ImageBatches, result.BatchID+".json"))
	if err != nil {
		t.Fatal(err)
	}
	if input := batch.Items[0].Input; input.Quality != "medium" || input.QualityReason != "" {
		t.Fatal(input)
	}
	if _, err := runImageGen(context.Background(), config, json.RawMessage(`{"request_id":"omitted-quality","prompt":"first","quality":"medium"}`)); err == nil || !strings.Contains(err.Error(), "quality_reason") {
		t.Fatalf("explicit medium on an existing batch should still require the user's reason: %v", err)
	}
	run(`{"request_id":"explicit-low","prompt":"draft","quality":"low","quality_reason":"Use low quality for this draft."}`)
	setTiers("low")
	run(omitted)
	run(`{"request_id":"auto-quality","prompt":"third","quality":"auto"}`)
	mu.Lock()
	defer mu.Unlock()
	if want := []string{"medium", "low", "low"}; !reflect.DeepEqual(qualities, want) {
		t.Fatalf("submitted quality: %v, want %v", qualities, want)
	}
}

func TestVideoTemplateDefaultsReachAliasRequestAndKeepOriginalJob(t *testing.T) {
	var attempts []map[string]any
	config, ctx := videoTestFixture(t, func(r *http.Request) (*http.Response, error) {
		if r.Method == http.MethodGet {
			if r.URL.Path != "/v1/videos/task_alias" {
				t.Error(r.URL.Path)
			}
			return videoTestResponse(r, 200, []byte(`{"id":"task_alias","status":"processing"}`)), nil
		}
		var body map[string]any
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Fatal(err)
		}
		attempts = append(attempts, body)
		return videoTestResponse(r, 200, []byte(`{"id":"task_alias","status":"queued"}`)), nil
	})
	s, err := Load(config)
	if err != nil {
		t.Fatal(err)
	}
	p := &s.APIProfiles[0]
	p.Model = "opaque-video-alias"
	p.MediaParameters = map[string]mediaParameterSettings{"video": {Template: &mediaTemplate{ID: "source", Model: "muse-video", ProtocolModel: "muse-video", Values: mediaValues{Duration: 7, Size: "720x1280"}}}}
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	create := json.RawMessage(`{"action":"create","request_id":"alias","profile_id":"image-model","prompt":"river"}`)
	for _, category := range []string{"chat", "image", "video"} {
		result, err := discoverModels(config, rawJSON(map[string]string{"category": category}))
		if err != nil {
			t.Fatal(err)
		}
		rows := result.(map[string]any)["models"].([]map[string]any)
		if len(rows) != 1 || rows[0]["category"] != category || rows[0]["model"] != p.Model || rows[0]["available"] != true {
			t.Fatal(category, rows)
		}
	}
	if _, err = runVideoGen(ctx, config, create); err != nil {
		t.Fatal(err)
	}
	call := func(action string) videoResult {
		result, e := runVideoGen(ctx, config, rawJSON(map[string]any{"action": action, "request_id": "alias"}))
		if e != nil {
			t.Fatal(e)
		}
		return result
	}
	call("submit")
	p.MediaParameters = nil
	if err = s.Save(); err != nil {
		t.Fatal(err)
	}
	if _, err = runVideoGen(ctx, config, create); err != nil {
		t.Fatal(err)
	}
	call("submit")
	if result := call("query"); result.TaskID != "task_alias" {
		t.Fatal(result)
	}
	if len(attempts) != 1 || attempts[0]["model"] != p.Model || attempts[0]["duration"] != float64(6) || attempts[0]["seconds"] != "6" ||
		attempts[0]["size"] != nil || len(attempts[0]) != 4 {
		t.Fatal(attempts)
	}
	if _, err = runVideoGen(ctx, config, json.RawMessage(`{"action":"create","request_id":"no-template","profile_id":"image-model","prompt":"river","duration":7}`)); err == nil {
		t.Fatal("unmapped alias acquired Muse protocol")
	}
}
