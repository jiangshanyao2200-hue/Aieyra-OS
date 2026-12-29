package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func TestWave102SettingsServiceCallMethodStatusOverflowAndURL(t *testing.T) {
	for _, bad := range []string{
		"http://127.0.0.1/renderer/index.html",
		"http://127.0.0.1:0/renderer/index.html",
		"http://127.0.0.1:70000/renderer/index.html",
		"http://user:pass@127.0.0.1:8080/renderer/index.html",
		"http://127.0.0.1:8080/renderer/index.html?x=1",
		"http://127.0.0.1:8080/renderer/index.html#frag",
		"http://192.168.1.5:8080/renderer/index.html",
		"https://127.0.0.1:8080/renderer/index.html",
		"http://127.0.0.1:8080/other.html",
	} {
		if _, ok := validLocalSettingsURL(bad); ok {
			t.Fatalf("validLocalSettingsURL accepted invalid URL %q", bad)
		}
	}
	if _, ok := validLocalSettingsURL("http://127.0.0.1:18443/app/renderer/index.html"); !ok {
		t.Fatal("validLocalSettingsURL rejected valid local settings URL")
	}

	mode := "status500"
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch mode {
		case "status500":
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte(`{"ok":false,"error":"internal"}`))
		case "oversize":
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`{"pad":"` + strings.Repeat("a", (2<<20)+64) + `"}`))
		default:
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`{"ok":true}`))
		}
	}))
	defer srv.Close()

	cfgFile := filepath.Join(t.TempDir(), "config.json")
	if err := os.WriteFile(cfgFile, []byte("{}\n"), 0600); err != nil {
		t.Fatal(err)
	}
	svc := &SettingsService{config: cfgFile, endpoint: srv.URL + "/renderer/index.html"}
	defer svc.Close()
	ctx := context.Background()

	if _, err := svc.callMethod(ctx, "system:settings", "s1", "read", nil); err == nil {
		t.Fatal("callMethod succeeded on HTTP 500 JSON response")
	}
	mode = "oversize"
	if _, err := svc.callMethod(ctx, "system:settings", "s1", "read", nil); err == nil {
		t.Fatal("callMethod succeeded on >2 MiB response")
	}
	mode = "ok"
	out, err := svc.callMethod(ctx, "system:settings", "s1", "read", nil)
	if err != nil || string(out) != `{"ok":true}` {
		t.Fatalf("callMethod failed on valid HTTP 200 response: out=%s err=%v", out, err)
	}
}

func TestWave102SnapshotRedactionDraftsCookiesEnvAndBoundedCache(t *testing.T) {
	t.Setenv("AIEYRA_RUNTIME_API_KEY", "sk-runtime-env-wave102-secret")
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "config.json")
	rawCfg := map[string]any{
		"api_key": "sk-primary-wave102-secret",
		"user_connection_drafts": map[string]any{
			"draft1": map[string]any{"api_key": "sk-user-draft-wave102-secret"},
		},
		"aieyra_key_drafts": map[string]any{
			"draft2": map[string]any{"api_key": "sk-aieyra-draft-wave102-secret"},
		},
		"official_account": map[string]any{
			"session_cookies": []any{
				map[string]any{"name": "sid", "value": "cookie-secret-wave102-value"},
			},
		},
	}
	data, err := json.Marshal(rawCfg)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(cfgPath, data, 0600); err != nil {
		t.Fatal(err)
	}
	_, secrets, err := loadSnapshotSettings(cfgPath)
	if err != nil {
		t.Fatalf("loadSnapshotSettings failed: %v", err)
	}
	for _, want := range []string{
		"sk-runtime-env-wave102-secret",
		"sk-primary-wave102-secret",
		"sk-user-draft-wave102-secret",
		"sk-aieyra-draft-wave102-secret",
		"cookie-secret-wave102-value",
	} {
		if !slices.Contains(secrets, want) {
			t.Fatalf("expected secret %q in redaction set, got %v", want, secrets)
		}
	}

	// Verify bounded cache eviction cap.
	for i := 0; i < maxSnapshotSettingsCache+10; i++ {
		snapshotSettingsCache.Store(filepath.Join(dir, "cache-"+string(rune('a'+(i%26)))+"-"+strings.Repeat("x", i)), cachedSnapshotConfig{})
	}
	if n := snapshotSettingsCache.Len(); n > maxSnapshotSettingsCache {
		t.Fatalf("snapshotSettingsCache exceeded bound: got %d > %d", n, maxSnapshotSettingsCache)
	}
}

func TestWave102ToolboxImageBaseURLMismatchDoesNotPollute(t *testing.T) {
	s := Defaults()
	s.ModelPoolVersion = 1
	s.ProviderConnections = []ProviderConnection{
		{ID: "c1", BaseURL: "https://api.openai.com/v1", APIKey: "sk-image-test-123456"},
	}
	s.APIProfiles = []APIProfile{
		{ID: "p1", Name: "Mismatch", ConnectionID: "c1", BaseURL: "https://other.example.com/v1", Model: "gpt-image-1"},
		{ID: "p2", Name: "Match", ConnectionID: "c1", BaseURL: "https://api.openai.com/v1", Model: "gpt-image-1"},
	}
	bad := resolveImageGenSettings(s, []string{"p1"}, true)
	if bad.Ready || bad.baseURL != "" || bad.apiKey != "" {
		t.Fatalf("mismatched baseURL polluted choice: %+v", bad)
	}
	good := resolveImageGenSettings(s, []string{"p2"}, true)
	if !good.Ready || good.baseURL != "https://api.openai.com/v1" {
		t.Fatalf("valid matching image profile rejected: %+v", good)
	}
}

func TestWave102SettingsMemoryRejectsNonRegularSidecar(t *testing.T) {
	dir := t.TempDir()
	memDir := filepath.Join(dir, "memory")
	if err := os.MkdirAll(filepath.Join(memDir, "eyra.sqlite-wal"), 0700); err != nil {
		t.Fatal(err)
	}
	svc := &SettingsService{config: filepath.Join(dir, "config.json"), memoryDirectory: memDir}
	if _, err := svc.memoryStoreLocked(false); err == nil {
		t.Fatal("memoryStoreLocked accepted directory masquerading as eyra.sqlite-wal")
	}
}
