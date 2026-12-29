package main

import (
	"encoding/json"
	"net"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	agent "github.com/aieyra/aieyra-os/CORE"
	"github.com/aieyra/aieyra-os/CORE/assembly/editions"
)

func write(t *testing.T, file, value string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(file), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte(value), 0600); err != nil {
		t.Fatal(err)
	}
}

func fixture(t *testing.T) installation {
	t.Helper()
	dir := t.TempDir()
	project := filepath.Join(dir, "项目", "Aieyra OS")
	write(t, filepath.Join(project, "中枢/Core/profile.json"), `{"schema":1,"installation":"AieyraOS-PublicSource","profile":"CoreData"}`)
	i, err := locate(project, filepath.Join(dir, "Local"))
	if err != nil {
		t.Fatal(err)
	}
	return i
}

func TestLinkBeforeFirstOS(t *testing.T) {
	i := fixture(t)
	if err := i.prepareProfile(); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(i.profile, "Programs", "Link Office", "fixture")
	write(t, file, "retain")
	p, err := editions.OpenProfile(i.profile)
	if err != nil || !p.Unified || p.Root != i.profile {
		t.Fatal("OS could not re-open the same profile", err)
	}
	if err := i.prepareProfile(); err != nil {
		t.Fatal(err)
	}
	if got, _ := os.ReadFile(file); string(got) != "retain" {
		t.Fatal("lost office data")
	}
	t.Setenv("AIEYRA_RESEARCH_LINK_PORT", "17935")
	t.Setenv("AIEYRA_LINK_TEST_ROOT", "other")
	t.Setenv("ELECTRON_RUN_AS_NODE", "1")
	t.Setenv("NODE_OPTIONS", "--inspect")
	t.Setenv("CODEX_THREAD_ID", "test")
	env := strings.Join(i.environment(), "\n")
	if !strings.Contains(env, "AIEYRA_RESEARCH_LINK_PORT=17936") || strings.Contains(env, "AIEYRA_LINK_TEST_ROOT=") ||
		strings.Contains(env, "CODEX_THREAD_ID=") || strings.Contains(env, "ELECTRON_RUN_AS_NODE=") || strings.Contains(env, "NODE_OPTIONS=") {
		t.Fatal("unexpected inherited state")
	}
}

func TestRefuseProfileChanges(t *testing.T) {
	i := fixture(t)
	write(t, filepath.Join(i.project, "中枢/Core/profile.json"), `{"schema":1,"installation":"Other","profile":"CoreData"}`)
	if _, err := locate(i.project, t.TempDir()); err == nil {
		t.Fatal("accepted changed owner")
	}
	write(t, filepath.Join(i.profile, "unknown"), "retain")
	if err := i.prepareProfile(); err == nil {
		t.Fatal("adopted unknown data")
	}
}

func TestConcurrentRuntimeAndCachedRelaunch(t *testing.T) {
	i := fixture(t)
	write(t, filepath.Join(i.link, "package.json"), `{"name":"aieyra-link","devDependencies":{"electron":"44.4.5"}}`)
	dist := filepath.Join(i.project, "核心/OS/Client/Desktop/node_modules/electron/dist")
	write(t, filepath.Join(dist, "version"), "44.4.5")
	if _, err := i.runtime(); err == nil {
		t.Fatal("incomplete runtime")
	}
	for _, file := range []string{"electron.exe", "resources/default_app.asar", "icudtl.dat", "resources.pak", "v8_context_snapshot.bin", "ffmpeg.dll", "locales/zh-CN.pak", "locales/en-US.pak", "LICENSE"} {
		write(t, filepath.Join(dist, file), "fixture")
	}
	want := filepath.Join(i.cache, "electron-44.4.5", "electron.exe")
	var wg sync.WaitGroup
	for range 3 {
		wg.Go(func() {
			file, err := i.runtime()
			if err != nil || file != want {
				t.Errorf("runtime=%q err=%v", file, err)
			}
		})
	}
	wg.Wait()
	if err := os.Rename(dist, dist+".updating"); err != nil {
		t.Fatal(err)
	}
	if file, err := i.runtime(); err != nil || file != want {
		t.Fatal(file, err)
	}
	if files, err := os.ReadDir(i.cache); err != nil || len(files) != 1 {
		t.Fatal("leaked install", err)
	}
}

func TestOSAndLinkStartTogether(t *testing.T) {
	i := fixture(t)
	var wg sync.WaitGroup
	for range 3 {
		wg.Go(func() {
			if err := i.prepareProfile(); err != nil {
				t.Error(err)
			}
		})
		wg.Go(func() {
			p, err := editions.OpenProfile(i.profile)
			if err != nil || !p.Unified || p.Root != i.profile {
				t.Error("OS failed to acquire the same profile", err)
			}
		})
	}
	wg.Wait()
}

func TestLinkReusesLiveOSModuleHost(t *testing.T) {
	i := fixture(t)
	profile, err := i.openProfile()
	if err != nil {
		t.Fatal(err)
	}
	server, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer server.Close()
	token := strings.Repeat("c", 64)
	record, _ := json.Marshal(map[string]any{
		"protocol": "aieyra-module/1",
		"id":       "os",
		"pid":      789,
		"port":     server.Addr().(*net.TCPAddr).Port,
		"token":    token,
	})
	write(t, filepath.Join(agent.PrivatePaths(profile.Config).Runtime, "modules", "os.json"), string(record))
	received := make(chan map[string]any, 1)
	go func() {
		conn, err := server.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		dec, enc := json.NewDecoder(conn), json.NewEncoder(conn)
		var hello, req map[string]any
		if dec.Decode(&hello) != nil || hello["token"] != token {
			return
		}
		_ = enc.Encode(map[string]any{"type": "welcome", "module": "os", "pid": 789})
		if dec.Decode(&req) != nil {
			return
		}
		received <- req
		_ = enc.Encode(map[string]any{"type": "response", "id": req["id"], "ok": true, "result": map[string]any{"ok": true}})
	}()
	if err := i.launchModuleHost(); err != nil {
		t.Fatal(err)
	}
	req := <-received
	params := req["params"].(map[string]any)
	if req["method"] != "module_action" || params["module"] != "link" || params["action"] != "detach" {
		t.Fatalf("unexpected module host request: %#v", req)
	}
}

func TestRecoverDamagedCachedRuntime(t *testing.T) {
	i := fixture(t)
	write(t, filepath.Join(i.link, "package.json"), `{"name":"aieyra-link","devDependencies":{"electron":"44.4.5"}}`)
	dist := filepath.Join(i.project, "核心/OS/Client/Desktop/node_modules/electron/dist")
	write(t, filepath.Join(dist, "version"), "44.4.5")
	for _, file := range []string{"electron.exe", "resources/default_app.asar", "icudtl.dat", "resources.pak", "v8_context_snapshot.bin", "ffmpeg.dll", "locales/zh-CN.pak", "locales/en-US.pak", "LICENSE"} {
		write(t, filepath.Join(dist, file), "fixture")
	}
	// Pre-populate a damaged cached runtime (missing ffmpeg.dll and electron.exe).
	damaged := filepath.Join(i.cache, "electron-44.4.5")
	write(t, filepath.Join(damaged, "version"), "44.4.5")
	write(t, filepath.Join(damaged, "corrupt.txt"), "leftover")

	want := filepath.Join(damaged, "electron.exe")
	got, err := i.runtime()
	if err != nil || got != want {
		t.Fatalf("expected runtime() to self-heal damaged cache, got=%q err=%v", got, err)
	}
	if !validRuntime(damaged, "44.4.5") {
		t.Fatal("healed runtime failed validRuntime")
	}
	entries, err := os.ReadDir(i.cache)
	if err != nil || len(entries) != 1 || entries[0].Name() != "electron-44.4.5" {
		t.Fatalf("expected only healed runtime directory in cache, got %v err=%v", entries, err)
	}
}

func TestLinkLauncherRejectsNonRegularAndOversizedAssets(t *testing.T) {
	i := fixture(t)
	// Oversized version file must fail validRuntime.
	badDir := filepath.Join(t.TempDir(), "bad-rt")
	write(t, filepath.Join(badDir, "version"), strings.Repeat("4", 256))
	if validRuntime(badDir, strings.Repeat("4", 256)) {
		t.Fatal("validRuntime accepted oversized version file")
	}
	// Directory planted at package.json must fail runtime().
	if err := os.MkdirAll(filepath.Join(i.link, "package.json"), 0700); err != nil {
		t.Fatal(err)
	}
	if _, err := i.runtime(); err == nil {
		t.Fatal("runtime() accepted directory as package.json")
	}
	// Directory planted at Aieyra OS.exe must fail launchModuleHost().
	if err := os.MkdirAll(i.osExe, 0700); err != nil {
		t.Fatal(err)
	}
	if err := i.launchModuleHost(); err == nil {
		t.Fatal("launchModuleHost accepted directory as Aieyra OS.exe")
	}
}

func TestLinkLauncherRejectsUNCAndControlCharPaths(t *testing.T) {
	i := fixture(t)
	for _, badLocal := range []string{`\\127.0.0.1\c$\Local`, `//127.0.0.1/share/Local`, i.profile + "\x00", i.profile + "\r\n"} {
		if _, err := locate(i.project, badLocal); err == nil {
			t.Fatalf("locate accepted unsafe local path %q", badLocal)
		}
	}
	if _, err := locate(`\\127.0.0.1\share\Aieyra OS`, t.TempDir()); err == nil {
		t.Fatal("locate accepted UNC project path")
	}
	if _, err := readBoundedRegularFile(`\\127.0.0.1\c$\Windows\win.ini`, 1024); err == nil {
		t.Fatal("readBoundedRegularFile accepted UNC file path")
	}
	if validRuntime(`\\127.0.0.1\share\rt`, "44.4.5") {
		t.Fatal("validRuntime accepted UNC directory")
	}
}
