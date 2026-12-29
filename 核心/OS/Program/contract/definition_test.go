// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Program/contract/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: TestNativeProcessUsesModuleEntryWithoutWeakeningSandbox
// Impact: python -B scripts/code-atlas.py show Program/contract/definition_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package contract

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"strings"
	"testing"
)

func TestNativeProcessUsesModuleEntryWithoutWeakeningSandbox(t *testing.T) {
	for _, tc := range []struct {
		name, native, host, entry string
		declared, valid           bool
	}{
		{"native process", "link", "process", "ui/control.mjs", true, true},
		{"missing entry", "link", "process", "ui/control.mjs", false, false},
		{"process html", "link", "process", "ui/index.html", true, false},
		{"surface module", "notes", "surface", "ui/control.mjs", true, false},
		{"surface html", "notes", "surface", "ui/index.html", true, true},
		{"unbound navigation", "", "process", "ui/control.mjs", true, false},
		{"sandbox module", "", "", "ui/control.mjs", true, false},
		{"sandbox html", "", "", "ui/index.html", true, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			p := Definition{Schema: "aieyra.program/1", Mode: "human", Desktop: Desktop{Entry: tc.entry, Native: tc.native}}
			if tc.host != "" {
				p.Desktop.Navigation = &Navigation{Tab: "dock-link", Host: tc.host}
			}
			raw, err := json.Marshal(p)
			if err != nil {
				t.Fatal(err)
			}
			_, err = Decode(raw, map[string]bool{tc.entry: tc.declared})
			if (err == nil) != tc.valid {
				t.Fatalf("valid=%v error=%v", tc.valid, err)
			}
		})
	}
}

func TestConvertLegacyRejectsCSPInjectionOrigins(t *testing.T) {
	archive := []byte(`{"schema":"aieyra-bundle/1","kind":"program","entry":"index.html","files":{"index.html":"<!doctype html><title>ok</title>"}}`)
	sum := sha256.Sum256(archive)
	artifact := map[string]any{"name": "legacy.aieyra", "size": len(archive), "sha256": hex.EncodeToString(sum[:])}
	for _, bad := range []string{
		"https://a.com;script-src-elem",
		"https://a.com;frame-src",
		"https://a.com,'unsafe-eval'",
	} {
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
			t.Fatalf("ConvertLegacy did not reject CSP-injecting origin %q with origin error: err=%v", bad, err)
		}
	}
	goodMeta, _ := json.Marshal(map[string]any{
		"schema":          "aieyra-resource/1",
		"id":              "example.legacy",
		"kind":            "program",
		"version":         "1.0.0",
		"permissions":     []string{"network"},
		"network_origins": []string{"https://api.example.com:8443"},
		"artifact":        artifact,
	})
	if _, err := ConvertLegacy(goodMeta, archive); err != nil {
		t.Fatalf("ConvertLegacy rejected valid HTTPS origin: %v", err)
	}
}

func TestDecodeRejectsInvalidUTF8AndBlankOrControlDescriptions(t *testing.T) {
	files := map[string]bool{"ui/index.html": true}
	if _, err := Decode([]byte("{\"schema\":\"aieyra.program/1\",\"mode\":\"human\",\"desktop\":{\"entry\":\"ui/index.html\"},\"operations\":[]}\xff"), files); err == nil {
		t.Fatal("Decode accepted invalid UTF-8 bytes")
	}
	for _, desc := range []string{"   ", "\t\n ", "ok\x00bad", "ok\x1bbad"} {
		raw, _ := json.Marshal(Definition{
			Schema:     "aieyra.program/1",
			Mode:       "collaborative",
			Desktop:    Desktop{Entry: "ui/index.html"},
			Operations: []Operation{{ID: "run", Description: desc}},
		})
		if _, err := Decode(raw, files); err == nil {
			t.Fatalf("Decode accepted invalid operation description %q", desc)
		}
	}
}
