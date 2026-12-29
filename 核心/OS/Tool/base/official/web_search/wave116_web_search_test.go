package websearch

import (
	"context"
	"path/filepath"
	"testing"

	"github.com/aieyra/aieyra-os/tool/base/official/web_search/contract"
)

func TestWave116LocalRejectsUnsafePythonPathsAndExecuteRejectsControlChars(t *testing.T) {
	dir := t.TempDir()
	for _, badPy := range []string{
		"",
		"python.exe",
		`\\evil.invalid\share\python.exe`,
		`\??\C:\Windows\python.exe`,
		filepath.Join(dir, "sub") + string(filepath.Separator) + ".." + string(filepath.Separator) + "python.exe",
		dir,
	} {
		if _, err := Local(context.Background(), "query", LocalOptions{Python: badPy}); err == nil {
			t.Fatalf("Local must reject unsafe Python path %q", badPy)
		}
	}

	calls := 0
	backend := func(ctx context.Context, q string) (contract.Result, error) {
		calls++
		return contract.Result{Provider: "fixture", Answer: "ok"}, nil
	}
	for _, req := range []contract.Request{
		{Query: "hello\x00world"},
		{Query: "hello\x1bworld"},
		{Query: "hello\x7fworld"},
		{Query: "ok", Description: "desc\nline"},
		{Query: "ok", Description: "desc\x1b"},
		{Query: string([]byte{0xff, 0xfe})},
	} {
		r := Execute(context.Background(), req, backend)
		if r.OK || r.Error == nil || r.Error.Code != "invalid_arguments" || calls != 0 {
			t.Fatalf("Execute must reject unsafe request %+v, got %+v calls=%d", req, r, calls)
		}
	}
	// Positive counterexample: clean query succeeds
	r := Execute(context.Background(), contract.Request{Query: "clean query", Description: "lookup"}, backend)
	if !r.OK || calls != 1 {
		t.Fatalf("expected clean Execute to succeed, got %+v calls=%d", r, calls)
	}
}
