package contract

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"strings"
	"testing"
)

func TestConvertLegacyRejectsPrivateAndLocalHTTPSOrigins(t *testing.T) {
	archive := []byte(`{"schema":"aieyra-bundle/1","kind":"program","entry":"index.html","files":{"index.html":"<!doctype html>"}}`)
	sum := sha256.Sum256(archive)
	artifact := map[string]any{"name": "legacy.aieyra", "size": len(archive), "sha256": hex.EncodeToString(sum[:])}

	badOrigins := []string{
		"https://127.0.0.1",
		"https://127.0.0.1:8443",
		"https://localhost",
		"https://sub.localhost",
		"https://printer.local",
		"https://metadata.internal",
		"https://169.254.169.254",
		"https://10.0.0.1",
		"https://172.16.0.1",
		"https://192.168.1.1",
		"https://100.64.0.1",
		"https://192.0.2.1",
		"https://198.51.100.1",
		"https://203.0.113.1",
		"https://[::1]",
		"https://[fe80::1]",
		"https://[fc00::1]",
		"https://[2001:db8::1]",
		"https://[::ffff:127.0.0.1]",
	}
	for _, bad := range badOrigins {
		meta, _ := json.Marshal(map[string]any{
			"schema":          "aieyra-resource/1",
			"id":              "example.legacy",
			"kind":            "program",
			"version":         "1.0.0",
			"permissions":     []string{"network"},
			"network_origins": []string{bad},
			"artifact":        artifact,
		})
		if _, err := ConvertLegacy(meta, archive); err == nil || !strings.Contains(err.Error(), "invalid legacy HTTPS origin") {
			t.Fatalf("ConvertLegacy accepted disallowed origin %q: err=%v", bad, err)
		}
	}

	// Valid public IP and public domain HTTPS origins must still pass.
	for _, good := range []string{"https://api.example.com", "https://1.1.1.1:443"} {
		meta, _ := json.Marshal(map[string]any{
			"schema":          "aieyra-resource/1",
			"id":              "example.legacy",
			"kind":            "program",
			"version":         "1.0.0",
			"permissions":     []string{"network"},
			"network_origins": []string{good},
			"artifact":        artifact,
		})
		if _, err := ConvertLegacy(meta, archive); err != nil {
			t.Fatalf("ConvertLegacy rejected valid public origin %q: %v", good, err)
		}
	}
}

func TestConvertLegacyRejectsFileDirectoryPrefixCollision(t *testing.T) {
	archive := []byte(`{"schema":"aieyra-bundle/1","kind":"program","entry":"index.html","files":{"index.html":"<!doctype html>","app.js":"console.log(1)","app.js/extra.js":"console.log(2)"}}`)
	sum := sha256.Sum256(archive)
	meta, _ := json.Marshal(map[string]any{
		"schema":   "aieyra-resource/1",
		"id":       "example.collide",
		"kind":     "program",
		"version":  "1.0.0",
		"artifact": map[string]any{"name": "legacy.aieyra", "size": len(archive), "sha256": hex.EncodeToString(sum[:])},
	})
	if _, err := ConvertLegacy(meta, archive); err == nil || !strings.Contains(err.Error(), "conflicts with directory prefix") {
		t.Fatalf("ConvertLegacy did not reject file/directory prefix collision: err=%v", err)
	}
}
