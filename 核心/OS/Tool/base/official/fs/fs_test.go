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

func TestEditFileGuardsSizeBinaryDirectoryAndSymlink(t *testing.T) {
	dir := t.TempDir()

	// 1. Reject binary files containing NUL bytes instead of silently corrupting them as UTF-8.
	binPath := filepath.Join(dir, "blob.bin")
	origBin := []byte("header\x00hello\x00footer")
	if err := os.WriteFile(binPath, origBin, 0644); err != nil {
		t.Fatal(err)
	}
	binRes := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "blob.bin",
		"old_string": "hello",
		"new_string": "world",
	}), nil).(EditResult)
	if binRes.OK || binRes.Error == nil || binRes.Error.Code != "binary_file" {
		t.Fatalf("expected binary_file rejection, got %+v", binRes)
	}
	if after, err := os.ReadFile(binPath); err != nil || string(after) != string(origBin) {
		t.Fatalf("binary file was modified: %q, %v", after, err)
	}

	// 2. Reject directories cleanly before attempting to read.
	subDir := filepath.Join(dir, "subdir")
	if err := os.Mkdir(subDir, 0755); err != nil {
		t.Fatal(err)
	}
	dirRes := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "subdir",
		"old_string": "a",
		"new_string": "b",
	}), nil).(EditResult)
	if dirRes.OK || dirRes.Error == nil || dirRes.Error.Code != "is_directory" {
		t.Fatalf("expected is_directory rejection, got %+v", dirRes)
	}

	// 3. Reject oversized files via Lstat before reading into RAM.
	bigPath := filepath.Join(dir, "huge.txt")
	f, err := os.Create(bigPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := f.Truncate(MaxEditableFileSize + 1024); err != nil {
		_ = f.Close()
		t.Fatal(err)
	}
	_ = f.Close()
	bigRes := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "huge.txt",
		"old_string": "a",
		"new_string": "b",
	}), nil).(EditResult)
	if bigRes.OK || bigRes.Error == nil || bigRes.Error.Code != "file_too_large" {
		t.Fatalf("expected file_too_large rejection, got %+v", bigRes)
	}

	// 4. Reject symlinks so os.Rename cannot unlink the symlink and detach it from its target.
	targetPath := filepath.Join(dir, "real.txt")
	if err := os.WriteFile(targetPath, []byte("hello world\n"), 0644); err != nil {
		t.Fatal(err)
	}
	linkPath := filepath.Join(dir, "link.txt")
	if symErr := os.Symlink(targetPath, linkPath); symErr == nil {
		symRes := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
			"path":       "link.txt",
			"old_string": "hello",
			"new_string": "patched",
		}), nil).(EditResult)
		if symRes.OK || symRes.Error == nil || symRes.Error.Code != "symlink_not_allowed" {
			t.Fatalf("expected symlink_not_allowed rejection, got %+v", symRes)
		}
		if st, err := os.Lstat(linkPath); err != nil || st.Mode()&os.ModeSymlink == 0 {
			t.Fatalf("symlink was destroyed or replaced: st=%v err=%v", st, err)
		}
		if got, err := os.ReadFile(targetPath); err != nil || string(got) != "hello world\n" {
			t.Fatalf("symlink target was modified: %q err=%v", got, err)
		}
	} else {
		t.Logf("skipping file symlink subcheck (host privilege restriction): %v", symErr)
	}

	// 5. Counterexample: regular text file edits still succeed.
	okRes := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "real.txt",
		"old_string": "hello world",
		"new_string": "hello safe edit",
	}), nil).(EditResult)
	if !okRes.OK {
		t.Fatalf("regular file edit failed: %+v", okRes)
	}
	if got, err := os.ReadFile(targetPath); err != nil || string(got) != "hello safe edit\n" {
		t.Fatalf("unexpected edited content: %q err=%v", got, err)
	}
}
