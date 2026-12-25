package desktop

import (
	"encoding/json"
	"net"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestPrepareShadowExecutableAndPrune(t *testing.T) {
	dir := t.TempDir()
	source := filepath.Join(dir, "Aieyra OS.exe")
	cache := filepath.Join(dir, "Runtime", "OS")
	if err := os.WriteFile(source, []byte("binary-v1-payload"), 0700); err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	var first string
	var mu sync.Mutex
	for range 3 {
		wg.Go(func() {
			got, err := PrepareShadowExecutable(source, cache, "11111111aaaa1111")
			if err != nil {
				t.Errorf("PrepareShadowExecutable: %v", err)
				return
			}
			mu.Lock()
			if first == "" {
				first = got
			} else if first != got {
				t.Errorf("shadow mismatch: %q vs %q", first, got)
			}
			mu.Unlock()
		})
	}
	wg.Wait()
	if filepath.Base(first) != "aieyra-os-11111111aaaa1111.exe" {
		t.Fatalf("unexpected shadow name: %q", first)
	}
	// Source binary can be overwritten cleanly while shadow copy exists.
	if err := os.WriteFile(source, []byte("binary-v2-payload-longer"), 0700); err != nil {
		t.Fatal(err)
	}
	second, err := PrepareShadowExecutable(source, cache, "22222222bbbb2222")
	if err != nil {
		t.Fatal(err)
	}
	if second == first {
		t.Fatal("expected distinct shadow path for new build")
	}
	if _, err := os.Stat(first); !os.IsNotExist(err) {
		t.Fatalf("expected stale unused shadow image to be pruned: %v", err)
	}
	gotBytes, err := os.ReadFile(second)
	if err != nil || string(gotBytes) != "binary-v2-payload-longer" {
		t.Fatalf("shadow bytes mismatch: %q %v", string(gotBytes), err)
	}
}

func TestResolveInstalledExecutable(t *testing.T) {
	dir := t.TempDir()
	installExe := filepath.Join(dir, "Aieyra OS.exe")
	mainEntry := filepath.Join(dir, "核心", "OS", "Client", "Desktop", "host", "main.cjs")
	if err := os.MkdirAll(filepath.Dir(mainEntry), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(installExe, []byte("exe"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(mainEntry, []byte("// main"), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv(envShadowLaunched, "")
	got, shadowed, err := ResolveInstalledExecutable(installExe)
	if err != nil || shadowed || got != installExe {
		t.Fatalf("direct launch: got=%q shadowed=%v err=%v", got, shadowed, err)
	}
	t.Setenv(envShadowLaunched, "1")
	t.Setenv(envInstallExe, installExe)
	got, shadowed, err = ResolveInstalledExecutable(filepath.Join(dir, "shadow.exe"))
	if err != nil || !shadowed || got != installExe {
		t.Fatalf("shadow launch: got=%q shadowed=%v err=%v", got, shadowed, err)
	}
	t.Setenv(envInstallExe, "relative.exe")
	if _, _, err := ResolveInstalledExecutable("shadow.exe"); err == nil {
		t.Fatal("accepted relative install exe")
	}
}

func startMockModuleServer(t *testing.T, runtimeDir, buildID string, handler func(req map[string]any) map[string]any) {
	t.Helper()
	modDir := filepath.Join(runtimeDir, "modules")
	if err := os.MkdirAll(modDir, 0700); err != nil {
		t.Fatal(err)
	}
	server, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = server.Close() })
	token := strings.Repeat("b", 64)
	record := map[string]any{
		"protocol": "aieyra-module/1",
		"id":       "os",
		"pid":      456,
		"port":     server.Addr().(*net.TCPAddr).Port,
		"token":    token,
	}
	data, _ := json.Marshal(record)
	if err := os.WriteFile(filepath.Join(modDir, "os.json"), data, 0600); err != nil {
		t.Fatal(err)
	}
	go func() {
		for {
			conn, err := server.Accept()
			if err != nil {
				return
			}
			go func(c net.Conn) {
				defer c.Close()
				dec, enc := json.NewDecoder(c), json.NewEncoder(c)
				var hello map[string]any
				if dec.Decode(&hello) != nil || hello["token"] != token {
					return
				}
				welcome := map[string]any{"type": "welcome", "module": "os", "pid": 456}
				if buildID != "" {
					welcome["build_id"] = buildID
				}
				if enc.Encode(welcome) != nil {
					return
				}
				for {
					var req map[string]any
					if dec.Decode(&req) != nil {
						return
					}
					reply := handler(req)
					reply["type"] = "response"
					reply["id"] = req["id"]
					if enc.Encode(reply) != nil {
						return
					}
				}
			}(conn)
		}
	}()
}

func TestRuntimeRestartAndBuildUpgradeHandoff(t *testing.T) {
	t.Run("upgrade accepted hands off", func(t *testing.T) {
		dir := t.TempDir()
		var methods []string
		startMockModuleServer(t, dir, "oldbuild11111111", func(req map[string]any) map[string]any {
			methods = append(methods, req["method"].(string))
			return map[string]any{"ok": true, "result": map[string]any{"handed_off": true}}
		})
		reused, handedOff, err := reuseModuleAtOptions(dir, LaunchOptions{ExpectedBuildID: "newbuild22222222"})
		if err != nil || reused || !handedOff {
			t.Fatalf("reused=%v handedOff=%v err=%v", reused, handedOff, err)
		}
		if len(methods) != 1 || methods[0] != "runtime_handoff" {
			t.Fatalf("methods=%v", methods)
		}
	})

	t.Run("upgrade busy keeps existing runtime", func(t *testing.T) {
		dir := t.TempDir()
		startMockModuleServer(t, dir, "oldbuild11111111", func(req map[string]any) map[string]any {
			return map[string]any{"ok": true, "result": map[string]any{"handed_off": false, "busy": true}}
		})
		reused, handedOff, err := reuseModuleAtOptions(dir, LaunchOptions{ExpectedBuildID: "newbuild22222222"})
		if err != nil || !reused || handedOff {
			t.Fatalf("reused=%v handedOff=%v err=%v", reused, handedOff, err)
		}
	})

	t.Run("legacy host falls back to module_action on upgrade", func(t *testing.T) {
		dir := t.TempDir()
		var methods []string
		startMockModuleServer(t, dir, "oldbuild11111111", func(req map[string]any) map[string]any {
			m := req["method"].(string)
			methods = append(methods, m)
			if m == "runtime_handoff" {
				return map[string]any{"ok": false, "error": "模块不支持此操作"}
			}
			return map[string]any{"ok": true, "result": map[string]any{"ok": true}}
		})
		reused, handedOff, err := reuseModuleAtOptions(dir, LaunchOptions{Module: "link", ExpectedBuildID: "newbuild22222222"})
		if err != nil || !reused || handedOff {
			t.Fatalf("reused=%v handedOff=%v err=%v", reused, handedOff, err)
		}
		if len(methods) != 2 || methods[0] != "runtime_handoff" || methods[1] != "module_action" {
			t.Fatalf("methods=%v", methods)
		}
	})

	t.Run("explicit restart forces handoff or reports error", func(t *testing.T) {
		dir := t.TempDir()
		startMockModuleServer(t, dir, "samebuild1111111", func(req map[string]any) map[string]any {
			params := req["params"].(map[string]any)
			if req["method"] != "runtime_handoff" || params["force"] != true {
				t.Errorf("unexpected restart req: %#v", req)
			}
			return map[string]any{"ok": true, "result": map[string]any{"handed_off": true}}
		})
		reused, handedOff, err := reuseModuleAtOptions(dir, LaunchOptions{Restart: true, ExpectedBuildID: "samebuild1111111"})
		if err != nil || reused || !handedOff {
			t.Fatalf("reused=%v handedOff=%v err=%v", reused, handedOff, err)
		}
	})
}

func TestHandoffMainHidden(t *testing.T) {
	dir := t.TempDir()
	config := filepath.Join(dir, "config.json")
	modDir := filepath.Join(dir, "runtime", "modules")
	if err := os.MkdirAll(modDir, 0700); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(modDir, "handoff.json")
	writeState := func(mainOpen bool, createdAt int64) {
		raw, _ := json.Marshal(map[string]any{"schema": 1, "created_at": createdAt, "main_open": mainOpen})
		if err := os.WriteFile(file, raw, 0600); err != nil {
			t.Fatal(err)
		}
	}
	writeState(false, time.Now().UnixMilli())
	if !handoffMainHidden(config) {
		t.Fatal("expected hidden main window from fresh handoff")
	}
	writeState(true, time.Now().UnixMilli())
	if handoffMainHidden(config) {
		t.Fatal("expected visible main window")
	}
	writeState(false, time.Now().Add(-2*time.Minute).UnixMilli())
	if handoffMainHidden(config) {
		t.Fatal("expired handoff should not hide main window")
	}
}
