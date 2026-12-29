package desktop

import (
	"encoding/json"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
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

func TestShadowPrunesAbandonedStageTmpAndKeepsFreshTmp(t *testing.T) {
	dir := t.TempDir()
	source := filepath.Join(dir, "Aieyra OS.exe")
	cache := filepath.Join(dir, "Runtime", "OS")
	if err := os.MkdirAll(cache, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(source, []byte("shadow-payload"), 0700); err != nil {
		t.Fatal(err)
	}
	oldTmp := filepath.Join(cache, "aieyra-os-stage-crashed.tmp")
	freshTmp := filepath.Join(cache, "aieyra-os-stage-active.tmp")
	for _, p := range []string{oldTmp, freshTmp} {
		if err := os.WriteFile(p, []byte("part"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	staleAt := time.Now().Add(-2 * time.Hour)
	if err := os.Chtimes(oldTmp, staleAt, staleAt); err != nil {
		t.Fatal(err)
	}
	if _, err := PrepareShadowExecutable(source, cache, "33333333cccc3333"); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(oldTmp); !os.IsNotExist(err) {
		t.Fatalf("expected >1h abandoned stage tmp to be removed, stat err=%v", err)
	}
	if _, err := os.Stat(freshTmp); err != nil {
		t.Fatalf("expected fresh stage tmp to be preserved, stat err=%v", err)
	}
}

func TestBuildShadowEnvDeduplicatesCaseInsensitively(t *testing.T) {
	base := []string{
		"PATH=C:\\Windows",
		"aieyra_shadow_launched=0",
		"AIEYRA_INSTALL_EXE=C:\\old\\Aieyra OS.exe",
		"aieyra_os_handoff_wait=0",
		"AIEYRA_OS_RESTART=1",
	}
	env := buildShadowEnv(base, `C:\new\Aieyra OS.exe`, "AIEYRA_OS_HANDOFF_WAIT=1", "aieyra_os_restart=0", "AIEYRA_OS_RESTART=0")
	seen := map[string]string{}
	for _, item := range env {
		k, v, ok := strings.Cut(item, "=")
		if !ok {
			t.Fatalf("invalid env entry: %q", item)
		}
		up := strings.ToUpper(k)
		if prev, dup := seen[up]; dup {
			t.Fatalf("duplicate case-insensitive env key %s: %q and %q", up, prev, v)
		}
		seen[up] = v
	}
	if seen[envShadowLaunched] != "1" || seen[envInstallExe] != `C:\new\Aieyra OS.exe` || seen["AIEYRA_OS_HANDOFF_WAIT"] != "1" || seen["AIEYRA_OS_RESTART"] != "0" || seen["PATH"] != `C:\Windows` {
		t.Fatalf("unexpected shadow env: %#v", seen)
	}
}

func TestResolveInstalledExecutableRejectsNonRegularMainEntry(t *testing.T) {
	dir := t.TempDir()
	installExe := filepath.Join(dir, "Aieyra OS.exe")
	mainEntry := filepath.Join(dir, "核心", "OS", "Client", "Desktop", "host", "main.cjs")
	if err := os.WriteFile(installExe, []byte("exe"), 0600); err != nil {
		t.Fatal(err)
	}
	// Plant a directory where main.cjs must be a regular file.
	if err := os.MkdirAll(mainEntry, 0700); err != nil {
		t.Fatal(err)
	}
	t.Setenv(envShadowLaunched, "1")
	t.Setenv(envInstallExe, installExe)
	if _, _, err := ResolveInstalledExecutable(filepath.Join(dir, "shadow.exe")); err == nil {
		t.Fatal("accepted directory as desktop main.cjs entry")
	}
}

func TestBuildWorkspaceEnvDeduplicatesAieyraRootCaseInsensitively(t *testing.T) {
	base := []string{
		"PATH=C:\\Windows",
		"aieyra_root=C:\\stale",
		"AIEYRA_ROOT=C:\\also-stale",
		"ELECTRON_RUN_AS_NODE=1",
		"AIEYRA_WORKSPACE_BRIDGE=old",
	}
	env := buildWorkspaceEnv(base, `C:\fresh\OS`, `{"ok":true}`)
	seen := map[string]string{}
	for _, item := range env {
		k, v, ok := strings.Cut(item, "=")
		if !ok {
			t.Fatalf("invalid env entry: %q", item)
		}
		up := strings.ToUpper(k)
		if prev, dup := seen[up]; dup {
			t.Fatalf("duplicate env key %s: %q and %q", up, prev, v)
		}
		seen[up] = v
	}
	if seen["AIEYRA_ROOT"] != `C:\fresh\OS` || seen["AIEYRA_WORKSPACE_BRIDGE"] != `{"ok":true}` || seen["ELECTRON_RUN_AS_NODE"] != "" || seen["PATH"] != `C:\Windows` {
		t.Fatalf("unexpected workspace env: %#v", seen)
	}
}

func TestResolveInstalledExecutableRejectsUNCAndRedirectedAncestors(t *testing.T) {
	t.Setenv(envShadowLaunched, "1")
	for _, bad := range []string{`\\127.0.0.1\share\Aieyra OS.exe`, `//127.0.0.1/share/Aieyra OS.exe`, "C:\\bad\n\\Aieyra OS.exe"} {
		t.Setenv(envInstallExe, bad)
		if _, _, err := ResolveInstalledExecutable("shadow.exe"); err == nil {
			t.Fatalf("ResolveInstalledExecutable accepted unsafe installExe %q", bad)
		}
	}
	root := t.TempDir()
	realDir := filepath.Join(root, "real")
	mainEntry := filepath.Join(realDir, "核心", "OS", "Client", "Desktop", "host", "main.cjs")
	if err := os.MkdirAll(filepath.Dir(mainEntry), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(realDir, "Aieyra OS.exe"), []byte("exe"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(mainEntry, []byte("// main"), 0600); err != nil {
		t.Fatal(err)
	}
	linkDir := filepath.Join(root, "link")
	if runtime.GOOS == "windows" {
		if out, err := exec.Command("cmd.exe", "/C", "mklink", "/J", linkDir, realDir).CombinedOutput(); err != nil {
			t.Fatalf("mklink /J failed: %v (%s)", err, out)
		}
	} else if err := os.Symlink(realDir, linkDir); err != nil {
		t.Skipf("symlink unavailable: %v", err)
	}
	t.Setenv(envInstallExe, filepath.Join(linkDir, "Aieyra OS.exe"))
	if _, _, err := ResolveInstalledExecutable("shadow.exe"); err == nil {
		t.Fatal("ResolveInstalledExecutable accepted redirected ancestor dir")
	}
}
