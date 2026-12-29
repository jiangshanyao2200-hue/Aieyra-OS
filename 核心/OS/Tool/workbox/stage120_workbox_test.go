package workbox

import (
	"strings"
	"testing"
)

func TestStage120WorkboxRejectsControlCharsAndInvalidUTF8InTitlesAndDescriptions(t *testing.T) {
	baseDef := `{"schema":"aieyra.workbox/1","name":"demo","description":"Clean description","input":{"type":"object","additionalProperties":false,"properties":{"x":{"type":"string"}},"required":["x"]},"tools":{"img":{"builtin":"image_gen"}},"steps":[{"id":"s1","title":"Step One","kind":"call","needs":[],"tool":"img","arguments":{"prompt":{"$input":"/x"}},"effect":"external"}],"outputs":{"out":{"$step":"s1","path":"/id"}}}`
	baseFiles := map[string][]byte{
		"wf.json":      []byte(baseDef),
		"manual.md":    []byte("Workflow manual"),
		"desktop.json": []byte(`{"schema":"aieyra.workbox-view/1","result":"workflow","title":"Demo View"}`),
		"cli.json":     []byte(`{"schema":"aieyra.workbox-text/1","result":"workflow","format":"json"}`),
	}
	if _, err := Decode(baseFiles, "wf.json", "manual.md", "desktop.json", "cli.json"); err != nil {
		t.Fatalf("clean workbox rejected: %v", err)
	}

	// Control char in desktop view title rejected
	f1 := map[string][]byte{}
	for k, v := range baseFiles {
		f1[k] = v
	}
	f1["desktop.json"] = []byte(`{"schema":"aieyra.workbox-view/1","result":"workflow","title":"Bad\nView"}`)
	if _, err := Decode(f1, "wf.json", "manual.md", "desktop.json", "cli.json"); err == nil {
		t.Fatal("Decode accepted newline control char in desktop view title")
	}

	// Control char in step title rejected
	f2 := map[string][]byte{}
	for k, v := range baseFiles {
		f2[k] = v
	}
	f2["wf.json"] = []byte(strings.Replace(baseDef, `"Step One"`, `"Step\u001bOne"`, 1))
	if _, err := Decode(f2, "wf.json", "manual.md", "desktop.json", "cli.json"); err == nil {
		t.Fatal("Decode accepted ESC control char in step title")
	}

	// NUL byte in description rejected (while multiline \n is still allowed)
	f3 := map[string][]byte{}
	for k, v := range baseFiles {
		f3[k] = v
	}
	f3["wf.json"] = []byte(strings.Replace(baseDef, `"Clean description"`, `"Bad\u0000desc"`, 1))
	if _, err := Decode(f3, "wf.json", "manual.md", "desktop.json", "cli.json"); err == nil {
		t.Fatal("Decode accepted NUL byte in workbox description")
	}

	f4 := map[string][]byte{}
	for k, v := range baseFiles {
		f4[k] = v
	}
	f4["wf.json"] = []byte(strings.Replace(baseDef, `"Clean description"`, `"Line 1\nLine 2"`, 1))
	if _, err := Decode(f4, "wf.json", "manual.md", "desktop.json", "cli.json"); err != nil {
		t.Fatalf("Decode rejected legitimate multiline description: %v", err)
	}
}
