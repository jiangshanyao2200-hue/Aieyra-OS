package fstools

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func mustCall(name string, args any) protocol.ToolCall {
	b, _ := json.Marshal(args)
	return protocol.ToolCall{ID: "c1", Type: "function", Function: protocol.FunctionCall{Name: name, Arguments: string(b)}}
}

func TestReadGrepGlobAndFourTierEdit(t *testing.T) {
	dir := t.TempDir()
	p := filepath.Join(dir, "sample.go")
	orig := "package main\r\n\r\nfunc greet() string {\r\n\treturn \"hello world\"\r\n}\r\n"
	if err := os.WriteFile(p, []byte(orig), 0644); err != nil {
		t.Fatal(err)
	}

	// 1. read_file
	rr := Execute(context.Background(), dir, mustCall("read_file", map[string]any{"path": "sample.go"}), nil).(ReadResult)
	if !rr.OK || rr.TotalLines != 5 || rr.LineEnding != "crlf" || !strings.Contains(rr.Content, "4: \treturn \"hello world\"") {
		t.Fatalf("unexpected read_file result: %+v", rr)
	}

	// 2. grep_search
	gr := Execute(context.Background(), dir, mustCall("grep_search", map[string]any{"query": "hello", "include": "*.go"}), nil).(GrepResult)
	if !gr.OK || gr.Total != 1 || gr.Matches[0].Line != 4 {
		t.Fatalf("unexpected grep_search result: %+v", gr)
	}

	// 3. glob_files
	gl := Execute(context.Background(), dir, mustCall("glob_files", map[string]any{"pattern": "**/*.go"}), nil).(GlobResult)
	if !gl.OK || len(gl.Files) != 1 || gl.Files[0] != "sample.go" {
		t.Fatalf("unexpected glob_files result: %+v", gl)
	}

	// 4. edit_file rejects omission placeholder
	bad := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "sample.go",
		"old_string": "return \"hello world\"",
		"new_string": "// ... existing code ...\nreturn \"hi\"",
	}), nil).(EditResult)
	if bad.OK || bad.Error == nil || bad.Error.Code != "omission_placeholder_rejected" {
		t.Fatalf("expected omission placeholder rejection, got %+v", bad)
	}

	// 5. edit_file Tier-2 flexible indentation match + CRLF preservation
	ed := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "sample.go",
		"old_string": "  return \"hello world\"",
		"new_string": "  return \"hi aieyra\"",
	}), nil).(EditResult)
	if !ed.OK || ed.MatchTier != "flexible" {
		t.Fatalf("expected flexible edit success, got %+v", ed)
	}
	after, _ := os.ReadFile(p)
	if !strings.Contains(string(after), "\treturn \"hi aieyra\"\r\n") {
		t.Fatalf("indent or CRLF lost: %q", string(after))
	}

	// 6. edit_file Tier-4 fuzzy <=10% match (1-char typo in multi-line snippet)
	edFuzzy := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "sample.go",
		"old_string": "func greet() string {\n\treturn \"hi aieyrx\"\n}",
		"new_string": "func greet() string {\n\treturn \"hi frontier\"\n}",
	}), nil).(EditResult)
	if !edFuzzy.OK || edFuzzy.MatchTier != "fuzzy" {
		t.Fatalf("expected fuzzy match success, got %+v", edFuzzy)
	}

	// 7. edit_file returns nearest_lines on failure
	miss := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "sample.go",
		"old_string": "func greet() int { completely wrong body }",
		"new_string": "x",
	}), nil).(EditResult)
	if miss.OK || !strings.Contains(miss.NearestLines, "func greet()") {
		t.Fatalf("expected nearest_lines guidance, got %+v", miss)
	}

	// 8. Syntax validation keeps the last valid file when the candidate is broken.
	if edFuzzy.SyntaxCheck == nil || !edFuzzy.SyntaxCheck.Checked || !edFuzzy.SyntaxCheck.OK {
		t.Fatalf("expected post-edit syntax check OK on valid Go, got %+v", edFuzzy.SyntaxCheck)
	}
	broken := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "sample.go",
		"old_string": "return \"hi frontier\"",
		"new_string": "return \"hi frontier\" ???",
	}), nil).(EditResult)
	if broken.OK || broken.Error == nil || broken.Error.Code != "syntax_error" || broken.SyntaxCheck == nil || broken.SyntaxCheck.OK {
		t.Fatalf("expected broken Go to be rejected, got %+v", broken)
	}
	if data, err := os.ReadFile(p); err != nil || !strings.Contains(string(data), "return \"hi frontier\"\r\n") {
		t.Fatalf("rejected edit changed the original: %q, %v", data, err)
	}

	// 9. Aliases still work, and creating a new file requires an explicit flag.
	rAlias := Execute(context.Background(), dir, mustCall("read_file", map[string]any{"file_path": "sample.go", "offset": 2, "limit": 3}), nil).(ReadResult)
	if !rAlias.OK || rAlias.StartLine != 2 || rAlias.EndLine != 4 {
		t.Fatalf("expected file_path/offset/limit aliases to work, got %+v", rAlias)
	}
	gCtx := Execute(context.Background(), dir, mustCall("grep_search", map[string]any{"pattern": "greet", "context_lines": 1}), nil).(GrepResult)
	if !gCtx.OK || gCtx.Total == 0 || !strings.Contains(gCtx.Matches[0].Context, "4:") {
		t.Fatalf("expected grep pattern alias & context_lines, got %+v", gCtx)
	}
	implicit := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{"file_path": "new_note.md", "content": "# Hello\n"}), nil).(EditResult)
	if implicit.OK {
		t.Fatalf("missing path was created implicitly: %+v", implicit)
	}
	if _, err := os.Stat(filepath.Join(dir, "new_note.md")); !os.IsNotExist(err) {
		t.Fatalf("implicit creation left a file: %v", err)
	}
	explicit := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{"file_path": "new_note.md", "content": "# Hello\n", "create": true}), nil).(EditResult)
	if !explicit.OK || explicit.Action != "created" {
		t.Fatalf("explicit creation with aliases failed: %+v", explicit)
	}
}

func TestFuzzyEditPreservesPythonIndentation(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "layout.py")
	original := "def assemble():\n    result = build_palette(color='white', scale=100)\n    return result\n"
	if err := os.WriteFile(path, []byte(original), 0600); err != nil {
		t.Fatal(err)
	}
	result := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "layout.py",
		"old_string": "result = build_palette(color='white', scale=101)\nreturn result",
		"new_string": "result = build_palette(color='white', scale=102)\nreturn result",
	}), nil).(EditResult)
	want := strings.Replace(original, "scale=100", "scale=102", 1)
	if data, err := os.ReadFile(path); !result.OK || result.MatchTier != "fuzzy" || err != nil || string(data) != want {
		t.Fatalf("fuzzy edit lost file layout: %+v, %q, %v", result, data, err)
	}
	if _, err := os.Stat(filepath.Join(dir, "__pycache__")); !os.IsNotExist(err) {
		t.Fatalf("syntax check emitted Python bytecode: %v", err)
	}
}
