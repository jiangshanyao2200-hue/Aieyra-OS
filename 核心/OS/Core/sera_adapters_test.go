package CORE

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSeraAdapterDiscoveryPreviewAndCAS(t *testing.T) {
	s, _, installed := adapterFixture(t)
	if err := s.Save(); err != nil {
		t.Fatal(err)
	}
	calls := 0
	bridge := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		io.WriteString(w, `{"ok":true,"version":"updated","settings":{"api_key":"never-forward"}}`)
	}))
	defer bridge.Close()
	api := SettingsService{config: s.Path(), endpoint: bridge.URL + "/renderer/index.html"}
	args := map[string]any{"profile_id": s.ActiveProfile, "id": installed.Item.Manifest.ID, "expected_digest": installed.Digest}
	invoke := func(action string) (any, error) { return api.seraAdapter(context.Background(), action, rawJSON(args)) }
	items, err := invoke("adapters")
	if err != nil || !strings.Contains(string(rawJSON(items)), installed.Digest) {
		t.Fatal(items, err)
	}
	args["expected_version"] = items.(map[string]any)["version"]
	if _, err = invoke("adapter_preview"); err != nil || calls != 0 {
		t.Fatal(err, calls)
	}
	args["expected_digest"] = strings.Repeat("1", 64)
	if _, err = invoke("adapter_apply"); err == nil || calls != 0 {
		t.Fatal("accepted changed adapter")
	}
	args["expected_digest"] = installed.Digest
	r, err := invoke("adapter_apply")
	if err != nil || calls != 1 || strings.Contains(string(rawJSON(r)), "never-forward") {
		t.Fatal(r, err, calls)
	}
	args["expected_version"] = "stale"
	if _, err = invoke("adapter_reset"); err == nil || calls != 1 {
		t.Fatal("stale reset")
	}
}
