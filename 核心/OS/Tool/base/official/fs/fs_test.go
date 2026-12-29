package fstools

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"unicode/utf8"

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

func makeDirLinkForFsTest(t *testing.T, target, link string) bool {
	t.Helper()
	if err := os.Symlink(target, link); err == nil {
		return true
	}
	if runtime.GOOS == "windows" {
		if err := exec.Command("cmd.exe", "/C", "mklink", "/J", link, target).Run(); err == nil {
			return true
		}
	}
	return false
}

func TestEditFileBlocksParentDirectorySymlinkOrJunction(t *testing.T) {
	dir := t.TempDir()
	outside := t.TempDir()
	extTarget := filepath.Join(outside, "target.txt")
	if err := os.WriteFile(extTarget, []byte("hello outside\n"), 0644); err != nil {
		t.Fatal(err)
	}
	linkDir := filepath.Join(dir, "linkdir")
	if !makeDirLinkForFsTest(t, outside, linkDir) {
		t.Skip("host does not permit creating directory symlinks or junctions")
	}

	// 1. Editing an existing file through a symlinked/junction parent directory must be rejected.
	editRes := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       filepath.Join("linkdir", "target.txt"),
		"old_string": "hello outside",
		"new_string": "pwned",
	}), nil).(EditResult)
	if editRes.OK || editRes.Error == nil || editRes.Error.Code != "symlink_not_allowed" {
		t.Fatalf("expected symlink_not_allowed for edit via parent link, got %+v", editRes)
	}
	if got, err := os.ReadFile(extTarget); err != nil || string(got) != "hello outside\n" {
		t.Fatalf("outside file modified through parent link: %q err=%v", got, err)
	}

	// 2. Creating a new file through a symlinked/junction parent directory must also be rejected.
	createRes := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       filepath.Join("linkdir", "sub", "created.txt"),
		"old_string": "",
		"new_string": "pwned\n",
		"create":     true,
	}), nil).(EditResult)
	if createRes.OK || createRes.Error == nil || createRes.Error.Code != "symlink_not_allowed" {
		t.Fatalf("expected symlink_not_allowed for create via parent link, got %+v", createRes)
	}
	if _, err := os.Stat(filepath.Join(outside, "sub", "created.txt")); !os.IsNotExist(err) {
		t.Fatalf("file created outside root via parent link")
	}
}

func TestEditFileTier3RegexTokenPreservesIndentAndNewlines(t *testing.T) {
	dir := t.TempDir()

	// Case 1: Indented single-line edit with internal whitespace diff + trailing newline (YAML/Python).
	p1 := filepath.Join(dir, "config.yaml")
	orig1 := "fn:\n    a: x +  1\n    b: 2\n"
	if err := os.WriteFile(p1, []byte(orig1), 0644); err != nil {
		t.Fatal(err)
	}
	r1 := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "config.yaml",
		"old_string": "    a: x + 1\n",
		"new_string": "    a: x + 2\n",
	}), nil).(EditResult)
	if !r1.OK || r1.MatchTier != "regex" {
		t.Fatalf("expected tier-3 regex match, got %+v", r1)
	}
	got1, err := os.ReadFile(p1)
	if err != nil {
		t.Fatal(err)
	}
	want1 := "fn:\n    a: x + 2\n    b: 2\n"
	if string(got1) != want1 {
		t.Fatalf("tier-3 corrupted indent/newlines:\ngot:  %q\nwant: %q", string(got1), want1)
	}

	// Case 2: Indented multi-line block with relative inner indent and no trailing newline in old/new.
	p2 := filepath.Join(dir, "block.txt")
	orig2 := "outer:\n    a = x +  1\n    b = y +  2\n    c = 3\n"
	if err := os.WriteFile(p2, []byte(orig2), 0644); err != nil {
		t.Fatal(err)
	}
	r2 := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "block.txt",
		"old_string": "  a = x + 1\n  b = y + 2",
		"new_string": "  a = x + 10\n    nested = true",
	}), nil).(EditResult)
	if !r2.OK || r2.MatchTier != "regex" {
		t.Fatalf("expected tier-3 multiline match, got %+v", r2)
	}
	got2, err := os.ReadFile(p2)
	if err != nil {
		t.Fatal(err)
	}
	want2 := "outer:\n    a = x + 10\n      nested = true\n    c = 3\n"
	if string(got2) != want2 {
		t.Fatalf("tier-3 multiline indent wrong:\ngot:  %q\nwant: %q", string(got2), want2)
	}

	// Case 3 (Counterexample): Mid-line inline replacement does not disturb surrounding prefix/suffix.
	p3 := filepath.Join(dir, "inline.txt")
	if err := os.WriteFile(p3, []byte("prefix foo  bar  baz suffix\n"), 0644); err != nil {
		t.Fatal(err)
	}
	r3 := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{
		"path":       "inline.txt",
		"old_string": "foo bar baz",
		"new_string": "qux",
	}), nil).(EditResult)
	if !r3.OK || r3.MatchTier != "regex" {
		t.Fatalf("expected tier-3 inline match, got %+v", r3)
	}
	got3, err := os.ReadFile(p3)
	if err != nil {
		t.Fatal(err)
	}
	if string(got3) != "prefix qux suffix\n" {
		t.Fatalf("tier-3 inline corrupted surrounding text: %q", string(got3))
	}
}

func TestReadFileRejectsNonRegularDevice(t *testing.T) {
	dir := t.TempDir()
	devicePath := os.DevNull
	res := Execute(context.Background(), dir, mustCall("read_file", map[string]any{
		"path": devicePath,
	}), nil).(ReadResult)
	if res.OK || res.Error == nil || res.Error.Code != "not_regular_file" {
		t.Fatalf("expected not_regular_file for %s, got %+v", devicePath, res)
	}
}

func BenchmarkExecuteGlobDoubleStar(b *testing.B) {
	dir := b.TempDir()
	for i := 0; i < 10; i++ {
		sub := filepath.Join(dir, fmt.Sprintf("pkg%d", i))
		if err := os.MkdirAll(sub, 0755); err != nil {
			b.Fatal(err)
		}
		for j := 0; j < 20; j++ {
			name := fmt.Sprintf("file_%d.go", j)
			if j%2 == 1 {
				name = fmt.Sprintf("file_%d.txt", j)
			}
			if err := os.WriteFile(filepath.Join(sub, name), []byte("x"), 0644); err != nil {
				b.Fatal(err)
			}
		}
	}
	call := mustCall("glob_files", map[string]any{"pattern": "**/*.go", "max_results": 500})
	b.ReportAllocs()
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		res := Execute(context.Background(), dir, call, nil).(GlobResult)
		if !res.OK || res.Total != 100 {
			b.Fatalf("unexpected glob result: %+v", res)
		}
	}
}

func TestTruncateDiagPreservesUTF8AndPublishNewFileFallsBackWithoutHardlinks(t *testing.T) {
	msg := strings.Repeat("中文语法错误", 50)
	got := truncateDiag(msg, 20)
	if !utf8.ValidString(got) || !strings.HasSuffix(got, "...(truncated)") {
		t.Fatalf("truncateDiag corrupted UTF-8: %q", got)
	}

	dir := t.TempDir()
	dst := filepath.Join(dir, "created.txt")
	// Simulated filesystem without hardlink support (EPERM/ENOSYS) must fall back to O_CREATE|O_EXCL.
	err := publishNewFile(filepath.Join(dir, "unused.tmp"), dst, []byte("hello"), 0644, func(string, string) error {
		return errors.New("operation not supported")
	})
	if err != nil {
		t.Fatalf("fallback create failed: %v", err)
	}
	raw, err := os.ReadFile(dst)
	if err != nil || string(raw) != "hello" {
		t.Fatalf("unexpected created content: %q err=%v", raw, err)
	}
	// Existing file must never be overwritten even when hardlink fallback runs.
	err = publishNewFile(filepath.Join(dir, "unused.tmp"), dst, []byte("overwrite"), 0644, func(string, string) error {
		return errors.New("operation not supported")
	})
	if !errors.Is(err, os.ErrExist) {
		t.Fatalf("expected ErrExist on existing file, got %v", err)
	}
	// Pre-canceled context on runQuickSyntaxCheck / executeEdit must never report syntax_error.
	canceled, cancel := context.WithCancel(context.Background())
	cancel()
	jsPath := filepath.Join(dir, "cancel.js")
	if err := os.WriteFile(jsPath, []byte("const x = 1;\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if check := runQuickSyntaxCheck(canceled, jsPath, jsPath, []byte("const x = 1;\n")); check != nil {
		t.Fatalf("canceled runQuickSyntaxCheck must return nil, got %+v", check)
	}
	rawRes := Execute(canceled, dir, mustCall("edit_file", map[string]any{
		"path":       filepath.Join(dir, "cancel-new.js"),
		"create":     true,
		"new_string": "const x = 1;\n",
	}), nil)
	resMap, ok := rawRes.(map[string]any)
	if !ok || resMap["ok"] != false {
		t.Fatalf("expected canceled Execute error map, got %#v", rawRes)
	}
	if detail, ok := resMap["error"].(ErrorDetail); !ok || detail.Code != "cancelled" {
		t.Fatalf("expected cancelled error code, got %#v", resMap["error"])
	}
	editRes := executeEdit(canceled, dir, fmt.Sprintf(`{"path":%q,"create":true,"new_string":"const x = 1;\n"}`, filepath.Join(dir, "cancel-edit.js")), nil)
	if editRes.OK || (editRes.Error != nil && editRes.Error.Code == "syntax_error") {
		t.Fatalf("canceled executeEdit must not succeed or report syntax_error: %+v", editRes)
	}
}

func TestGlobMatcherRespectsSlashBoundariesAndPythonStubDoesNotBlockEdits(t *testing.T) {
	// 1. Single-level '*' and '?' must NOT cross '/' boundaries on Windows.
	m := compileGlobMatcher("src/*.go")
	if !m("src/top.go") {
		t.Fatal("src/*.go missed src/top.go")
	}
	if m("src/a/b/deep.go") {
		t.Fatal("src/*.go matched across directory separators: src/a/b/deep.go")
	}
	if !compileGlobMatcher("src/**/*.go")("src/a/b/deep.go") {
		t.Fatal("src/**/*.go missed nested file")
	}

	// 2. A stub python returning WindowsApps exit code 9009 (or non-syntax crash code 1)
	// must degrade cleanly to nil rather than blocking edit_file with syntax_error.
	dir := t.TempDir()
	cand := filepath.Join(dir, "ok.py")
	if err := os.WriteFile(cand, []byte("x = 1\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if filepath.Separator == '\\' {
		res9009 := runSubprocessCheck(context.Background(), "cmd.exe", []string{"/C", "exit", "9009"}, "python compile", cand, cand, 2)
		if res9009 != nil {
			t.Fatalf("WindowsApps exit 9009 stub was treated as syntax_error: %+v", res9009)
		}
		resCrash := runSubprocessCheck(context.Background(), "cmd.exe", []string{"/C", "exit", "1"}, "python compile", cand, cand, 2)
		if resCrash != nil {
			t.Fatalf("non-syntax exit 1 was treated as python syntax_error: %+v", resCrash)
		}
		resSyntax := runSubprocessCheck(context.Background(), "cmd.exe", []string{"/C", "echo SyntaxError: bad 1>&2 & exit 2"}, "python compile", cand, cand, 2)
		if resSyntax == nil || !resSyntax.Checked || resSyntax.OK {
			t.Fatalf("genuine exit 2 syntax error was not reported: %+v", resSyntax)
		}
	}
}

func TestFSToolsRejectUNCControlCharsAndRedirectedDirs(t *testing.T) {
	dir := t.TempDir()
	outside := t.TempDir()
	secretFile := filepath.Join(outside, "secret.txt")
	if err := os.WriteFile(secretFile, []byte("OUTSIDE_SECRET_TOKEN\n"), 0600); err != nil {
		t.Fatal(err)
	}
	// 1. UNC and newline paths must be refused by read_file, grep_search, glob_files, edit_file.
	for _, bad := range []string{`\\127.0.0.1\share\x.txt`, `//127.0.0.1/share/x.txt`, "sub\nfile.txt"} {
		if r := Execute(context.Background(), dir, mustCall("read_file", map[string]any{"path": bad}), nil).(ReadResult); r.OK {
			t.Fatalf("read_file accepted unsafe path %q", bad)
		}
		if r := Execute(context.Background(), dir, mustCall("grep_search", map[string]any{"query": "x", "path": bad}), nil).(GrepResult); r.OK {
			t.Fatalf("grep_search accepted unsafe path %q", bad)
		}
		if r := Execute(context.Background(), dir, mustCall("glob_files", map[string]any{"pattern": "*", "path": bad}), nil).(GlobResult); r.OK {
			t.Fatalf("glob_files accepted unsafe path %q", bad)
		}
		if r := Execute(context.Background(), dir, mustCall("edit_file", map[string]any{"path": bad, "create": true, "new_string": "x"}), nil).(EditResult); r.OK {
			t.Fatalf("edit_file accepted unsafe path %q", bad)
		}
	}
	// 2. Junction / symlink directory inside workspace must NOT be traversed by read_file, grep_search, or glob_files.
	linkDir := filepath.Join(dir, "escape_link")
	if runtime.GOOS == "windows" {
		if out, err := exec.Command("cmd.exe", "/C", "mklink", "/J", linkDir, outside).CombinedOutput(); err != nil {
			t.Fatalf("mklink /J failed: %v (%s)", err, out)
		}
	} else if err := os.Symlink(outside, linkDir); err != nil {
		t.Skipf("symlink unavailable: %v", err)
	}
	if r := Execute(context.Background(), dir, mustCall("read_file", map[string]any{"path": filepath.Join("escape_link", "secret.txt")}), nil).(ReadResult); r.OK {
		t.Fatalf("read_file traversed redirected directory: %+v", r)
	}
	if r := Execute(context.Background(), dir, mustCall("grep_search", map[string]any{"query": "OUTSIDE_SECRET_TOKEN"}), nil).(GrepResult); len(r.Matches) != 0 {
		t.Fatalf("grep_search leaked secret through redirected directory: %+v", r)
	}
	if r := Execute(context.Background(), dir, mustCall("glob_files", map[string]any{"pattern": "**/*.txt"}), nil).(GlobResult); len(r.Files) != 0 {
		t.Fatalf("glob_files listed file through redirected directory: %+v", r)
	}
	// Direct targeting of a redirected directory or file inside it must return symlink_not_allowed.
	if r := Execute(context.Background(), dir, mustCall("grep_search", map[string]any{"query": "OUTSIDE_SECRET_TOKEN", "path": filepath.Join("escape_link", "secret.txt")}), nil).(GrepResult); r.OK || r.Error == nil || r.Error.Code != "symlink_not_allowed" {
		t.Fatalf("grep_search traversed symlink ancestor directly: %+v", r)
	}
	if r := Execute(context.Background(), dir, mustCall("glob_files", map[string]any{"pattern": "**/*.txt", "path": "escape_link"}), nil).(GlobResult); r.OK || r.Error == nil || r.Error.Code != "symlink_not_allowed" {
		t.Fatalf("glob_files accepted redirected base path: %+v", r)
	}
	subOutside := filepath.Join(outside, "nested")
	if err := os.MkdirAll(subOutside, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(subOutside, "inner.txt"), []byte("OUTSIDE_SECRET_TOKEN\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if r := Execute(context.Background(), dir, mustCall("glob_files", map[string]any{"pattern": "**/*.txt", "path": filepath.Join("escape_link", "nested")}), nil).(GlobResult); r.OK || r.Error == nil || r.Error.Code != "symlink_not_allowed" {
		t.Fatalf("glob_files traversed symlink ancestor on nested path: %+v", r)
	}
	// Counterexample: real local file inside workspace is read, grepped, and globbed cleanly.
	if err := os.WriteFile(filepath.Join(dir, "ok.txt"), []byte("LOCAL_VISIBLE\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if r := Execute(context.Background(), dir, mustCall("read_file", map[string]any{"path": "ok.txt"}), nil).(ReadResult); !r.OK || !strings.Contains(r.Content, "LOCAL_VISIBLE") {
		t.Fatalf("valid read_file failed: %+v", r)
	}
	if r := Execute(context.Background(), dir, mustCall("grep_search", map[string]any{"query": "LOCAL_VISIBLE"}), nil).(GrepResult); !r.OK || len(r.Matches) != 1 {
		t.Fatalf("valid grep_search failed: %+v", r)
	}
}
