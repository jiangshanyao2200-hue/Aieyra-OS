package contract

import (
	"bytes"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestStage119ToolPresentationCustomAndPackageEntryHardening(t *testing.T) {
	// Duplicate column key and control chars in presentation title/label must be rejected.
	for _, bad := range []*protocol.ToolPresentation{
		{Kind: "table", Title: "Dup", Columns: []protocol.ToolPresentationColumn{{Key: "name", Label: "A"}, {Key: "name", Label: "B"}}},
		{Kind: "cards", Title: "Bad\nTitle"},
		{Kind: "cards", Title: "Bad\xffTitle"},
		{Kind: "table", Title: "Cols", Columns: []protocol.ToolPresentationColumn{{Key: "name", Label: "Bad\x00Label"}}},
	} {
		if ValidatePresentation(bad) == nil {
			t.Fatalf("ValidatePresentation accepted invalid presentation: %+v", bad)
		}
	}

	// Custom tool description/code reject invalid UTF-8 and NUL bytes.
	v := fixture(t)
	v.Description = "bad\x00desc"
	if ValidateCustom(v, true) == nil {
		t.Fatal("ValidateCustom accepted NUL in description")
	}
	v = fixture(t)
	v.Code = "return '\xff';"
	if ValidateCustom(v, true) == nil {
		t.Fatal("ValidateCustom accepted invalid UTF-8 in code")
	}

	// DecodePackage rejects traversal/non-JS entry path and oversized code before string conversion.
	baseFiles := map[string][]byte{
		"tool.json": []byte(`{"schema":"aieyra.tool/1","executor":"javascript/1","name":"demo","description":"Demo tool","entry":"index.js","input":{"type":"object","additionalProperties":false,"properties":{"value":{"type":"string"}},"required":["value"]},"capabilities":[]}`),
		"index.js":  []byte(`return args.value;`),
		"manual.md": []byte(`Run demo tool.`),
		"view.json": []byte(`{"schema":"aieyra.tool-view/1","result":"output","view":{"kind":"cards","title":"Demo"}}`),
		"cli.json":  []byte(`{"schema":"aieyra.tool-text/1","result":"output","format":"json"}`),
	}
	for _, badEntry := range []string{"../escape.js", "/abs.js", ".hidden.js", "readme.md", "sub\\index.js"} {
		files := map[string][]byte{}
		for k, b := range baseFiles {
			files[k] = b
		}
		files["tool.json"] = []byte(strings.Replace(string(baseFiles["tool.json"]), `"index.js"`, `"`+strings.ReplaceAll(badEntry, `\`, `\\`)+`"`, 1))
		files[badEntry] = []byte(`return 1;`)
		if _, err := DecodePackage(files, "tool.json", "manual.md", "view.json", "cli.json"); err == nil {
			t.Fatalf("DecodePackage accepted invalid entry path %q", badEntry)
		}
	}

	bigFiles := map[string][]byte{}
	for k, b := range baseFiles {
		bigFiles[k] = b
	}
	bigFiles["index.js"] = bytes.Repeat([]byte("a"), (64<<10)+1)
	if _, err := DecodePackage(bigFiles, "tool.json", "manual.md", "view.json", "cli.json"); err == nil {
		t.Fatal("DecodePackage accepted oversized >64 KiB tool implementation")
	}
}
