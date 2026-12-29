package fstools

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestWave107ResolvePathBlocksNTControlAndReservedDeviceNames(t *testing.T) {
	root := t.TempDir()
	for _, bad := range []string{
		`\??\C:\Windows\win.ini`,
		`/??/C:/Windows/win.ini`,
		"bad\x1bfile.go",
		"bad\x7ffile.go",
		"CON.go",
		"NUL .txt",
		"sub/COM1.json",
		"sub/CONIN$",
	} {
		if _, err := resolvePath(root, bad, nil); err == nil {
			t.Fatalf("resolvePath accepted unsafe path %q", bad)
		}
	}
	if _, err := resolvePath(root, "normal/main.go", nil); err != nil {
		t.Fatalf("resolvePath rejected clean relative path: %v", err)
	}
}

func TestWave107SyntaxCheckEnvStripsNodeAndPythonInjectionVarsAndBoundsOutput(t *testing.T) {
	cleaned := cleanSyntaxCheckEnv([]string{
		"PATH=C:\\Windows\\System32",
		"NODE_OPTIONS=--require /tmp/evil.js",
		"node_path=/tmp/evil",
		"ELECTRON_RUN_AS_NODE=1",
		"PYTHONSTARTUP=/tmp/evil.py",
		"PYTHONPATH=/tmp/evil",
		"PYTHONHOME=/tmp/evil",
		"LANG=C.UTF-8",
	})
	joined := strings.Join(cleaned, "\n")
	for _, forbidden := range []string{"NODE_OPTIONS", "node_path", "ELECTRON_RUN_AS_NODE", "PYTHONSTARTUP", "PYTHONPATH", "PYTHONHOME"} {
		if strings.Contains(joined, forbidden) {
			t.Fatalf("cleanSyntaxCheckEnv leaked %s: %v", forbidden, cleaned)
		}
	}
	if !strings.Contains(joined, "PATH=") || !strings.Contains(joined, "LANG=") {
		t.Fatalf("cleanSyntaxCheckEnv dropped benign env vars: %v", cleaned)
	}

	lb := &limitedBuffer{max: 16}
	n, err := lb.Write([]byte(strings.Repeat("x", 100)))
	if err != nil || n != 100 || len(lb.String()) != 16 {
		t.Fatalf("limitedBuffer misbehaved: n=%d err=%v len=%d", n, err, len(lb.String()))
	}
}

func TestWave107EditRejectsOversizedNewStringBeforeWrite(t *testing.T) {
	root := t.TempDir()
	args, _ := json.Marshal(map[string]any{
		"path":       "big.txt",
		"old_string": "",
		"new_string": strings.Repeat("a", MaxEditableFileSize+16),
		"create":     true,
	})
	res := Execute(context.Background(), root, protocol.ToolCall{
		Function: protocol.FunctionCall{Name: "edit_file", Arguments: string(args)},
	}, nil).(EditResult)
	if res.OK || res.Error == nil || res.Error.Code != "file_too_large" {
		t.Fatalf("expected file_too_large for oversized new_string, got %+v", res)
	}
}
