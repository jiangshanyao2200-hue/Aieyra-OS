// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/host/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestRuntimeLaunchAuthenticatesAndForwardsModule; TestRuntimeExclusionReleasesWithoutDeletingLockFile; TestDesktopModuleValidationUsesPublicCatalog; TestDesktopModuleValidationIncludesActualProgramNavigation
// Impact: python -B scripts/code-atlas.py show Core/host/module_runtime_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package desktop

import (
	"encoding/json"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func TestRuntimeLaunchAuthenticatesAndForwardsModule(t *testing.T) {
	dir := t.TempDir()
	config := filepath.Join(dir, "config.json")
	runtimeDir := filepath.Join(dir, "runtime", "modules")
	_ = os.MkdirAll(runtimeDir, 0700)
	server, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer server.Close()
	token := strings.Repeat("a", 64)
	record := map[string]any{"protocol": "aieyra-module/1", "id": "os", "pid": 123, "port": server.Addr().(*net.TCPAddr).Port, "token": token}
	data, _ := json.Marshal(record)
	_ = os.WriteFile(filepath.Join(runtimeDir, "os.json"), data, 0600)
	received := make(chan map[string]any, 1)
	go func() {
		conn, err := server.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		dec, enc := json.NewDecoder(conn), json.NewEncoder(conn)
		var hello, request map[string]any
		if dec.Decode(&hello) != nil || hello["token"] != token {
			return
		}
		_ = enc.Encode(map[string]any{"type": "welcome", "module": "os", "pid": 123})
		if dec.Decode(&request) != nil {
			return
		}
		received <- request
		_ = enc.Encode(map[string]any{"type": "response", "id": "launch", "ok": true, "result": map[string]any{"ok": true}})
	}()
	reused, err := reuseModuleRuntime(config, "browser")
	if err != nil || !reused {
		t.Fatalf("reuse=%v err=%v", reused, err)
	}
	request := <-received
	params := request["params"].(map[string]any)
	if request["method"] != "module_action" || params["module"] != "browser" || params["action"] != "detach" {
		t.Fatalf("wrong request: %#v", request)
	}
}

func TestRuntimeExclusionReleasesWithoutDeletingLockFile(t *testing.T) {
	file := filepath.Join(t.TempDir(), "runtime.lock")
	first, err := os.OpenFile(file, os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		t.Fatal(err)
	}
	defer first.Close()
	second, err := os.OpenFile(file, os.O_RDWR, 0600)
	if err != nil {
		t.Fatal(err)
	}
	defer second.Close()
	if err = lockModuleRuntime(first); err != nil {
		t.Fatal(err)
	}
	if lockModuleRuntime(second) == nil {
		t.Fatal("two owners acquired one runtime")
	}
	_ = first.Close()
	if err = lockModuleRuntime(second); err != nil {
		t.Fatal(err)
	}
}

func TestDesktopModuleValidationUsesPublicCatalog(t *testing.T) {
	root := t.TempDir()
	dir := filepath.Join(root, "Client/Desktop", "host")
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(dir, "module-catalog.json")
	if err := os.WriteFile(file, []byte(`[{"id":"home","detachable":false},{"id":"browser"},{"id":"future-module"}]`), 0600); err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"", "browser", "future-module"} {
		if err := ValidateDesktopModule(root, id); err != nil {
			t.Fatalf("catalog entry %q rejected: %v", id, err)
		}
	}
	if ValidateDesktopModule(root, "home") == nil {
		t.Fatal("fixed Home accepted as standalone")
	}
	if ValidateDesktopModule(root, "workspace") == nil {
		t.Fatal("unregistered module accepted")
	}
	if err := os.WriteFile(file, []byte(`broken`), 0600); err != nil {
		t.Fatal(err)
	}
	if ValidateDesktopModule(root, "browser") == nil {
		t.Fatal("malformed catalog accepted")
	}
	if err := ValidateDesktopModule(root, ""); err != nil {
		t.Fatal("ordinary launch must not depend on module catalog validation", err)
	}
}

func TestDesktopModuleValidationIncludesActualProgramNavigation(t *testing.T) {
	root, err := filepath.Abs("../../../核心/OS")
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{"settings", "contacts", "code", "workspace"} {
		if err := ValidateDesktopModule(root, id); err != nil {
			t.Fatalf("real launcher module %q: %v", id, err)
		}
	}
	if ValidateDesktopModule(root, "notes") == nil {
		t.Fatal("retired notes Program admitted")
	}
	for _, id := range []string{"coding", "servers", "center", "together"} {
		if ValidateDesktopModule(root, id) == nil {
			t.Fatalf("unbundled Program %q admitted", id)
		}
	}
	if ValidateDesktopModule(root, "unregistered-program") == nil {
		t.Fatal("unknown Program admitted")
	}
	isolated := t.TempDir()
	const fixture = "sample"
	files := map[string]string{
		"Client/Desktop/host/module-catalog.json": "[]",
		"Program/official/catalog.json":           `["sample"]`,
		"Program/official/sample/manifest.json": `{
			"schema":"aieyra.mod/1","id":"aieyra.sample","kind":"program","publisher":"aieyra",
			"name":"Sample","summary":"Fixture","version":"1.0.0","license":"MIT",
			"contracts":{"core":"^1.0.0"},"clients":["desktop"],"platforms":["any"],
			"entrypoints":{"program":"program.json"},"data":{"schema":1,"uninstall":"retain"},
			"files":{"program.json":{"sha256":"` + strings.Repeat("0", 64) + `","size":1},"index.html":{"sha256":"` + strings.Repeat("0", 64) + `","size":1}}
		}`,
		"Program/official/sample/program.json": `{"schema":"aieyra.program/1","mode":"human","desktop":{"entry":"index.html","native":"sample","navigation":{"order":1,"tab":"sample","host":"surface"}}}`,
	}
	for name, data := range files {
		target := filepath.Join(isolated, name)
		if err := os.MkdirAll(filepath.Dir(target), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(target, []byte(data), 0600); err != nil {
			t.Fatal(err)
		}
	}
	if err := ValidateDesktopModule(isolated, fixture); err != nil {
		t.Fatal(err)
	}
	manifest := filepath.Join(isolated, "Program/official/sample/manifest.json")
	data, _ := os.ReadFile(manifest)
	data = []byte(strings.Replace(string(data), `"aieyra.sample"`, `"aieyra.other"`, 1))
	if err := os.WriteFile(manifest, data, 0600); err != nil {
		t.Fatal(err)
	}
	if ValidateDesktopModule(isolated, fixture) == nil {
		t.Fatal("mismatched Program identity admitted")
	}
	if err := os.WriteFile(filepath.Join(isolated, "Program/official/catalog.json"), []byte(`["../sample"]`), 0600); err != nil {
		t.Fatal(err)
	}
	if ValidateDesktopModule(isolated, "../sample") == nil {
		t.Fatal("traversing Program catalogue admitted")
	}
}

func TestAcquireRuntimeRecoversFromStalePortCollisionAndCorruptDiscovery(t *testing.T) {
	t.Run("recycled loopback port with unheld runtime.lock self-heals", func(t *testing.T) {
		runtimeDir := t.TempDir()
		modDir := filepath.Join(runtimeDir, "modules")
		if err := os.MkdirAll(modDir, 0700); err != nil {
			t.Fatal(err)
		}
		// Unrelated local service occupying the old port from a crashed OS session.
		unrelated, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			t.Fatal(err)
		}
		defer unrelated.Close()
		go func() {
			conn, err := unrelated.Accept()
			if err != nil {
				return
			}
			defer conn.Close()
			_, _ = conn.Write([]byte("HTTP/1.1 400 Bad Request\r\n\r\n"))
		}()
		record := map[string]any{
			"protocol": "aieyra-module/1",
			"id":       "os",
			"pid":      999999,
			"port":     unrelated.Addr().(*net.TCPAddr).Port,
			"token":    strings.Repeat("c", 64),
		}
		raw, _ := json.Marshal(record)
		if err := os.WriteFile(filepath.Join(modDir, "os.json"), raw, 0600); err != nil {
			t.Fatal(err)
		}
		unlock, reused, err := acquireRuntimeLockOptions(modDir, runtimeDir, LaunchOptions{})
		if err != nil || reused || unlock == nil {
			t.Fatalf("expected self-heal lock acquisition, got unlock=%v reused=%v err=%v", unlock != nil, reused, err)
		}
		unlock()
	})

	t.Run("corrupted os.json with unheld runtime.lock self-heals", func(t *testing.T) {
		runtimeDir := t.TempDir()
		modDir := filepath.Join(runtimeDir, "modules")
		if err := os.MkdirAll(modDir, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(modDir, "os.json"), []byte("{truncated"), 0600); err != nil {
			t.Fatal(err)
		}
		unlock, reused, err := acquireRuntimeLockOptions(modDir, runtimeDir, LaunchOptions{})
		if err != nil || reused || unlock == nil {
			t.Fatalf("expected self-heal on corrupt os.json, got unlock=%v reused=%v err=%v", unlock != nil, reused, err)
		}
		unlock()
	})

	t.Run("held runtime.lock preserves authentic identity error", func(t *testing.T) {
		runtimeDir := t.TempDir()
		modDir := filepath.Join(runtimeDir, "modules")
		if err := os.MkdirAll(modDir, 0700); err != nil {
			t.Fatal(err)
		}
		lockFile, err := os.OpenFile(filepath.Join(modDir, "runtime.lock"), os.O_CREATE|os.O_RDWR, 0600)
		if err != nil {
			t.Fatal(err)
		}
		defer lockFile.Close()
		if err := lockModuleRuntime(lockFile); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(modDir, "os.json"), []byte("{corrupt"), 0600); err != nil {
			t.Fatal(err)
		}
		unlock, reused, err := acquireRuntimeLockOptions(modDir, runtimeDir, LaunchOptions{})
		if err == nil || unlock != nil || reused {
			t.Fatalf("expected error while runtime.lock is held, got unlock=%v reused=%v err=%v", unlock != nil, reused, err)
		}
	})
}

func TestReuseModuleRuntimeAtSelfHealsCorruptOrRecycledWithoutLock(t *testing.T) {
	t.Run("corrupt os.json without runtime.lock falls through to spawn", func(t *testing.T) {
		runtimeDir := t.TempDir()
		modDir := filepath.Join(runtimeDir, "modules")
		if err := os.MkdirAll(modDir, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(modDir, "os.json"), []byte("{truncated"), 0600); err != nil {
			t.Fatal(err)
		}
		reused, handedOff, err := reuseModuleRuntimeAt(runtimeDir, LaunchOptions{})
		if err != nil || reused || handedOff {
			t.Fatalf("expected clean fallback without runtime.lock, got reused=%v handedOff=%v err=%v", reused, handedOff, err)
		}
	})

	t.Run("stale os.json on recycled loopback port without runtime.lock falls through", func(t *testing.T) {
		ln, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			t.Fatal(err)
		}
		defer ln.Close()
		go func() {
			conn, err := ln.Accept()
			if err != nil {
				return
			}
			defer conn.Close()
			_, _ = conn.Write([]byte("HTTP/1.1 400 Bad Request\r\n\r\n"))
		}()
		runtimeDir := t.TempDir()
		modDir := filepath.Join(runtimeDir, "modules")
		if err := os.MkdirAll(modDir, 0700); err != nil {
			t.Fatal(err)
		}
		port := ln.Addr().(*net.TCPAddr).Port
		stale := fmt.Sprintf(`{"protocol":"aieyra-module/1","id":"os","port":%d,"pid":999999,"token":"%s"}`, port, strings.Repeat("a", 64))
		if err := os.WriteFile(filepath.Join(modDir, "os.json"), []byte(stale), 0600); err != nil {
			t.Fatal(err)
		}
		reused, handedOff, err := reuseModuleRuntimeAt(runtimeDir, LaunchOptions{})
		if err != nil || reused || handedOff {
			t.Fatalf("expected clean fallback on stale port collision, got reused=%v handedOff=%v err=%v", reused, handedOff, err)
		}
	})

	t.Run("held runtime.lock preserves non-transient discovery error", func(t *testing.T) {
		runtimeDir := t.TempDir()
		modDir := filepath.Join(runtimeDir, "modules")
		if err := os.MkdirAll(modDir, 0700); err != nil {
			t.Fatal(err)
		}
		lockFile, err := os.OpenFile(filepath.Join(modDir, "runtime.lock"), os.O_CREATE|os.O_RDWR, 0600)
		if err != nil {
			t.Fatal(err)
		}
		defer lockFile.Close()
		if err := lockModuleRuntime(lockFile); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(modDir, "os.json"), []byte("{corrupt"), 0600); err != nil {
			t.Fatal(err)
		}
		reused, handedOff, err := reuseModuleRuntimeAt(runtimeDir, LaunchOptions{})
		if err == nil || reused || handedOff {
			t.Fatalf("expected error while runtime.lock held, got reused=%v handedOff=%v err=%v", reused, handedOff, err)
		}
	})
}

func TestModuleRuntimeRejectsOversizedDiscoveryAndNonRegularLock(t *testing.T) {
	t.Run("oversized os.json fails with invalid discovery error", func(t *testing.T) {
		runtimeDir := t.TempDir()
		modDir := filepath.Join(runtimeDir, "modules")
		if err := os.MkdirAll(modDir, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(modDir, "os.json"), []byte(strings.Repeat(" ", 9000)), 0600); err != nil {
			t.Fatal(err)
		}
		if _, _, err := reuseModuleAtOptions(runtimeDir, LaunchOptions{}); err == nil || !strings.Contains(err.Error(), "模块发现记录无效") {
			t.Fatalf("expected invalid discovery error for oversized os.json, got %v", err)
		}
	})

	t.Run("directory planted at runtime.lock is rejected", func(t *testing.T) {
		modDir := filepath.Join(t.TempDir(), "modules")
		if err := os.MkdirAll(filepath.Join(modDir, "runtime.lock"), 0700); err != nil {
			t.Fatal(err)
		}
		if unlock, busy, err := tryAcquireRuntimeLock(modDir); err == nil || busy || unlock != nil {
			t.Fatalf("expected rejection for non-regular runtime.lock, got unlock=%v busy=%v err=%v", unlock != nil, busy, err)
		}
	})

	t.Run("oversized handoff.json returns false safely", func(t *testing.T) {
		dir := t.TempDir()
		config := filepath.Join(dir, "config.json")
		modDir := filepath.Join(dir, "runtime", "modules")
		if err := os.MkdirAll(modDir, 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(modDir, "handoff.json"), []byte(strings.Repeat("x", 20000)), 0600); err != nil {
			t.Fatal(err)
		}
		if handoffMainHidden(config) {
			t.Fatal("oversized handoff.json must not hide main window")
		}
	})
}

func TestAcquireRuntimeLockRetriesStaleDiscoveryAndHandshakeEOFWhileBusy(t *testing.T) {
	t.Run("retries corrupt os.json while runtime.lock busy and succeeds once lock released", func(t *testing.T) {
		runtimeDir := t.TempDir()
		modDir := filepath.Join(runtimeDir, "modules")
		if err := os.MkdirAll(modDir, 0700); err != nil {
			t.Fatal(err)
		}
		lockFile, err := os.OpenFile(filepath.Join(modDir, "runtime.lock"), os.O_CREATE|os.O_RDWR, 0600)
		if err != nil {
			t.Fatal(err)
		}
		if err := lockModuleRuntime(lockFile); err != nil {
			lockFile.Close()
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(modDir, "os.json"), []byte("{corrupt"), 0600); err != nil {
			lockFile.Close()
			t.Fatal(err)
		}
		go func() {
			time.Sleep(300 * time.Millisecond)
			_ = lockFile.Close()
		}()
		unlock, reused, err := acquireRuntimeLockOptions(modDir, runtimeDir, LaunchOptions{})
		if err != nil || reused || unlock == nil {
			t.Fatalf("expected retry to acquire lock after peer release, got unlock=%v reused=%v err=%v", unlock != nil, reused, err)
		}
		unlock()
	})

	t.Run("retries handshake EOF while peer is draining runtime.lock", func(t *testing.T) {
		ln, err := net.Listen("tcp", "127.0.0.1:0")
		if err != nil {
			t.Fatal(err)
		}
		defer ln.Close()
		go func() {
			conn, err := ln.Accept()
			if err != nil {
				return
			}
			// Simulate peer closing listener mid-shutdown right after accept
			_ = conn.Close()
			_ = ln.Close()
		}()

		runtimeDir := t.TempDir()
		modDir := filepath.Join(runtimeDir, "modules")
		if err := os.MkdirAll(modDir, 0700); err != nil {
			t.Fatal(err)
		}
		lockFile, err := os.OpenFile(filepath.Join(modDir, "runtime.lock"), os.O_CREATE|os.O_RDWR, 0600)
		if err != nil {
			t.Fatal(err)
		}
		if err := lockModuleRuntime(lockFile); err != nil {
			lockFile.Close()
			t.Fatal(err)
		}
		port := ln.Addr().(*net.TCPAddr).Port
		rec := fmt.Sprintf(`{"protocol":"aieyra-module/1","id":"os","port":%d,"pid":999999,"token":"%s"}`, port, strings.Repeat("b", 64))
		if err := os.WriteFile(filepath.Join(modDir, "os.json"), []byte(rec), 0600); err != nil {
			lockFile.Close()
			t.Fatal(err)
		}
		go func() {
			time.Sleep(350 * time.Millisecond)
			_ = lockFile.Close()
		}()
		unlock, reused, err := acquireRuntimeLockOptions(modDir, runtimeDir, LaunchOptions{})
		if err != nil || reused || unlock == nil {
			t.Fatalf("expected retry after handshake EOF to acquire lock, got unlock=%v reused=%v err=%v", unlock != nil, reused, err)
		}
		unlock()
	})
}

func TestReadBoundedRegularFileAndRuntimeLockRejectUNCAndRedirectedDir(t *testing.T) {
	for _, bad := range []string{`\\127.0.0.1\share\os.json`, `//127.0.0.1/share/os.json`} {
		if _, err := readBoundedRegularFile(bad, 1024); err == nil {
			t.Fatalf("readBoundedRegularFile accepted UNC path %q", bad)
		}
	}
	root := t.TempDir()
	realDir := filepath.Join(root, "real")
	if err := os.MkdirAll(realDir, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(realDir, "os.json"), []byte("{}"), 0600); err != nil {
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
	if _, err := readBoundedRegularFile(filepath.Join(linkDir, "os.json"), 1024); err == nil {
		t.Fatal("readBoundedRegularFile followed redirected ancestor")
	}
	if unlock, _, err := tryAcquireRuntimeLock(linkDir); err == nil {
		if unlock != nil {
			unlock()
		}
		t.Fatal("tryAcquireRuntimeLock accepted redirected directory")
	}
	// Counterexample: real directory lock acquires, excludes concurrent owner, and releases cleanly.
	unlock, busy, err := tryAcquireRuntimeLock(realDir)
	if err != nil || busy || unlock == nil {
		t.Fatalf("real dir lock failed: busy=%v err=%v", busy, err)
	}
	if _, busy2, err2 := tryAcquireRuntimeLock(realDir); err2 != nil || !busy2 {
		unlock()
		t.Fatalf("expected busy on concurrent lock, got busy=%v err=%v", busy2, err2)
	}
	unlock()
}
