package contract

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"strings"
	"testing"
)

func TestWave101ProgramDecodeDuplicateKeysAndEntryValidation(t *testing.T) {
	files := map[string]bool{
		"ui/index.html":        true,
		"../evil.html":         true,
		"/abs/index.html":      true,
		"ui\\index.html":       true,
		"ui/bad\x7findex.html": true,
	}
	dup := []byte(`{"schema":"aieyra.program/1","mode":"human","mode":"human","desktop":{"entry":"ui/index.html"},"operations":[]}`)
	if _, err := Decode(dup, files); err == nil || !strings.Contains(err.Error(), "duplicate") {
		t.Fatalf("Decode accepted duplicate JSON key: err=%v", err)
	}
	for _, entry := range []string{"../evil.html", "/abs/index.html", "ui\\index.html", "ui/bad\x7findex.html"} {
		raw, _ := json.Marshal(Definition{
			Schema:     "aieyra.program/1",
			Mode:       "human",
			Desktop:    Desktop{Entry: entry},
			Operations: []Operation{},
		})
		if _, err := Decode(raw, files); err == nil {
			t.Fatalf("Decode accepted unsafe desktop entry %q", entry)
		}
	}
	// Counterexample: clean relative POSIX entry passes.
	good, _ := json.Marshal(Definition{
		Schema:     "aieyra.program/1",
		Mode:       "human",
		Desktop:    Desktop{Entry: "ui/index.html"},
		Operations: []Operation{},
	})
	if _, err := Decode(good, files); err != nil {
		t.Fatalf("Decode rejected valid program definition: %v", err)
	}
}

func TestWave101ConvertLegacyDuplicateKeysAndDirCaseCollision(t *testing.T) {
	goodArchive := []byte(`{"schema":"aieyra-bundle/1","kind":"program","entry":"index.html","files":{"index.html":"<!doctype html>"}}`)
	sum := sha256.Sum256(goodArchive)
	hashHex := hex.EncodeToString(sum[:])

	dupMeta := []byte(`{"schema":"aieyra-resource/1","id":"example.dup","id":"example.dup","kind":"program","version":"1.0.0","artifact":{"name":"legacy.aieyra","size":` + itoa(len(goodArchive)) + `,"sha256":"` + hashHex + `"}}`)
	if _, err := ConvertLegacy(dupMeta, goodArchive); err == nil || !strings.Contains(err.Error(), "duplicate") {
		t.Fatalf("ConvertLegacy accepted duplicate metadata JSON key: err=%v", err)
	}

	dupArchive := []byte(`{"schema":"aieyra-bundle/1","kind":"program","entry":"index.html","files":{"index.html":"<!doctype html>","index.html":"<script>evil</script>"}}`)
	dupSum := sha256.Sum256(dupArchive)
	metaForDup, _ := json.Marshal(map[string]any{
		"schema":   "aieyra-resource/1",
		"id":       "example.dup",
		"kind":     "program",
		"version":  "1.0.0",
		"artifact": map[string]any{"name": "legacy.aieyra", "size": len(dupArchive), "sha256": hex.EncodeToString(dupSum[:])},
	})
	if _, err := ConvertLegacy(metaForDup, dupArchive); err == nil || !strings.Contains(err.Error(), "duplicate") {
		t.Fatalf("ConvertLegacy accepted duplicate archive JSON key: err=%v", err)
	}

	collideArchive := []byte(`{"schema":"aieyra-bundle/1","kind":"program","entry":"Dir/index.html","files":{"Dir/index.html":"<!doctype html>","dir/app.js":"console.log(1)"}}`)
	cSum := sha256.Sum256(collideArchive)
	metaForCollide, _ := json.Marshal(map[string]any{
		"schema":   "aieyra-resource/1",
		"id":       "example.case",
		"kind":     "program",
		"version":  "1.0.0",
		"artifact": map[string]any{"name": "legacy.aieyra", "size": len(collideArchive), "sha256": hex.EncodeToString(cSum[:])},
	})
	if _, err := ConvertLegacy(metaForCollide, collideArchive); err == nil || !strings.Contains(err.Error(), "directory case collision") {
		t.Fatalf("ConvertLegacy accepted directory case collision: err=%v", err)
	}
}

func itoa(n int) string {
	b, _ := json.Marshal(n)
	return string(b)
}
