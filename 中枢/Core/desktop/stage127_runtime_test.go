package desktop

import (
	"bufio"
	"encoding/json"
	"net"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestStage127IsUNCPathRejectsMixedSlashAndNTDevice(t *testing.T) {
	for _, bad := range []string{
		`\\127.0.0.1\c$`,
		`//127.0.0.1/c$`,
		`\/127.0.0.1\c$`,
		`/\127.0.0.1\c$`,
		`\??\UNC\127.0.0.1\c$`,
		`/??/C:/Windows`,
	} {
		if !isUNCPath(bad) {
			t.Fatalf("expected isUNCPath(%q) == true", bad)
		}
	}
}

func TestStage127ReuseModuleBoundsSkippedFrames(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	port := ln.Addr().(*net.TCPAddr).Port
	token := strings.Repeat("a", 64)
	pid := 4242

	go func() {
		conn, err := ln.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		r := bufio.NewReader(conn)
		_, _ = r.ReadSlice('\n') // hello
		_ = json.NewEncoder(conn).Encode(map[string]any{"type": "welcome", "module": "os", "pid": pid})
		_, _ = r.ReadSlice('\n') // request
		// Flood non-matching event frames beyond maxModuleSkipFrames (1024).
		for i := 0; i < 1200; i++ {
			if err := json.NewEncoder(conn).Encode(map[string]any{"type": "noise", "seq": i}); err != nil {
				return
			}
		}
	}()

	runtimeDir := t.TempDir()
	modDir := filepath.Join(runtimeDir, "modules")
	if err := os.MkdirAll(modDir, 0700); err != nil {
		t.Fatal(err)
	}
	rec, _ := json.Marshal(map[string]any{
		"protocol": "aieyra-module/1",
		"id":       "os",
		"port":     port,
		"pid":      pid,
		"token":    token,
	})
	if err := os.WriteFile(filepath.Join(modDir, "os.json"), rec, 0600); err != nil {
		t.Fatal(err)
	}
	_, _, err = reuseModuleAtOptions(runtimeDir, LaunchOptions{Module: "settings"})
	if err == nil || !strings.Contains(err.Error(), "帧数上限") {
		t.Fatalf("expected frame-limit error from noisy peer, got %v", err)
	}
}
