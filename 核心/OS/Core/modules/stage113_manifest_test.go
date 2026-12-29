package modules

import (
	"strings"
	"testing"
)

func TestDecodeManifestRejectsNestedDuplicateKeysAndAllowsMixedCaseFileNames(t *testing.T) {
	validDigest := strings.Repeat("a", 64)
	validJSON := `{
		"schema": "aieyra.mod/1",
		"id": "acme.demo",
		"kind": "halo",
		"name": "Demo",
		"summary": "Demo summary",
		"version": "1.0.0",
		"publisher": "acme",
		"license": "MIT",
		"contracts": {"core": "^1.0.0", "halo": "^1.0.0"},
		"capabilities": [],
		"clients": ["desktop"],
		"platforms": ["any"],
		"dependencies": [],
		"entrypoints": {"halo": "README.md"},
		"permissions": [],
		"data": {"schema": 1, "uninstall": "retain"},
		"files": {"README.md": {"sha256": "` + validDigest + `", "size": 10}}
	}`
	if _, err := DecodeManifest([]byte(validJSON)); err != nil {
		t.Fatalf("valid manifest with mixed-case filename should decode: %v", err)
	}

	dupFiles := strings.Replace(validJSON,
		`"files": {"README.md": {"sha256": "`+validDigest+`", "size": 10}}`,
		`"files": {"README.md": {"sha256": "`+validDigest+`", "size": 10}, "README.md": {"sha256": "`+strings.Repeat("b", 64)+`", "size": 20}}`,
		1)
	if _, err := DecodeManifest([]byte(dupFiles)); err == nil {
		t.Fatalf("expected duplicate nested file key to be rejected")
	}

	dupData := strings.Replace(validJSON,
		`"data": {"schema": 1, "uninstall": "retain"}`,
		`"data": {"schema": 1, "Schema": 2, "uninstall": "retain"}`,
		1)
	if _, err := DecodeManifest([]byte(dupData)); err == nil {
		t.Fatalf("expected case-insensitive duplicate nested data key to be rejected")
	}

	dupPlatforms := strings.Replace(validJSON, `"platforms": ["any"]`, `"platforms": ["any", "any"]`, 1)
	if _, err := DecodeManifest([]byte(dupPlatforms)); err == nil {
		t.Fatalf("expected duplicate platform entry to be rejected")
	}

	dupCaps := strings.Replace(validJSON, `"capabilities": []`, `"capabilities": ["network.https", "network.https"]`, 1)
	if _, err := DecodeManifest([]byte(dupCaps)); err == nil {
		t.Fatalf("expected duplicate capability entry to be rejected")
	}

	emptyCap := strings.Replace(validJSON, `"capabilities": []`, `"capabilities": ["   "]`, 1)
	if _, err := DecodeManifest([]byte(emptyCap)); err == nil {
		t.Fatalf("expected blank capability entry to be rejected")
	}
}
