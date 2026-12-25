// Command aieyra-link opens Link through the shared OS module host (so Link and
// OS reuse one live page and merge losslessly) and provides CLI control for the
// independent Link office service.
package main

import (
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/aieyra/aieyra-os/CORE/assembly/desktop"
	"github.com/aieyra/aieyra-os/CORE/assembly/editions"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

type installation struct {
	project, link, profile, cache, osExe string
}

func locate(project, local string) (installation, error) {
	if !filepath.IsAbs(local) {
		return installation{}, fmt.Errorf("无法定位 Windows 本机资料目录")
	}
	product, err := editions.Resolve("research")
	if err != nil {
		return installation{}, err
	}
	if !product.HasCapability("link.office") {
		return installation{}, fmt.Errorf("当前产品未装配 Link")
	}
	layout := product.Recipe.Profile
	profile, err := layout.Locate(project, local)
	if err != nil {
		return installation{}, err
	}
	return installation{project, filepath.Join(project, "核心", "OS", "Program", "official", "link"),
		profile, filepath.Join(local, layout.Installation, "Runtime", "Link"),
		filepath.Join(project, product.Recipe.Exe)}, nil
}

// Creating Programs/Link Office before CoreData has an owner would prevent
// the very first OS launch. Use the same transaction and respect its lock.
func (i installation) prepareProfile() error {
	if _, err := editions.OpenProfile(i.profile); err != nil {
		return err
	}
	return storage.CheckProfilePath(filepath.Join(i.profile, "Programs", "Link Office"))
}

func (i installation) openProfile() (storage.Profile, error) {
	profile, err := editions.OpenProfile(i.profile)
	if err != nil {
		return storage.Profile{}, err
	}
	if err := storage.CheckProfilePath(filepath.Join(i.profile, "Programs", "Link Office")); err != nil {
		return storage.Profile{}, err
	}
	return profile, nil
}

func validRuntime(dir, version string) bool {
	v, err := os.ReadFile(filepath.Join(dir, "version"))
	if err != nil || strings.TrimSpace(string(v)) != version {
		return false
	}
	for _, name := range []string{"electron.exe", "resources/default_app.asar", "icudtl.dat", "resources.pak", "v8_context_snapshot.bin", "ffmpeg.dll", "locales/zh-CN.pak", "locales/en-US.pak"} {
		st, err := os.Lstat(filepath.Join(dir, name))
		if err != nil || !st.Mode().IsRegular() || st.Size() == 0 {
			return false
		}
	}
	return true
}

// Publish a complete versioned runtime atomically. Never overwrite a running
// image. A concurrent launch discards only its own temporary directory.
func (i installation) runtime() (string, error) {
	raw, err := os.ReadFile(filepath.Join(i.link, "package.json"))
	if err != nil {
		return "", err
	}
	var pkg struct {
		Name            string
		DevDependencies struct{ Electron string }
	}
	if json.Unmarshal(raw, &pkg) != nil || pkg.Name != "aieyra-link" ||
		!regexp.MustCompile(`^[0-9]+\.[0-9]+\.[0-9]+$`).MatchString(pkg.DevDependencies.Electron) {
		return "", fmt.Errorf("Link 的运行版本无效")
	}
	version := pkg.DevDependencies.Electron
	target := filepath.Join(i.cache, "electron-"+version)
	if err := storage.CheckProfilePath(target); err != nil {
		return "", err
	}
	if validRuntime(target, version) {
		return filepath.Join(target, "electron.exe"), nil
	}
	dist := filepath.Join(i.project, "核心", "OS", "Client", "Desktop", "node_modules", "electron", "dist")
	if !validRuntime(dist, version) {
		return "", fmt.Errorf("Link 首次启动需要工程自带的 Electron %s，请检查 %s", version, dist)
	}
	if err := os.MkdirAll(i.cache, 0700); err != nil {
		return "", err
	}
	temp, err := os.MkdirTemp(i.cache, "install-")
	if err != nil {
		return "", err
	}
	defer os.RemoveAll(temp)
	if err := os.CopyFS(temp, os.DirFS(dist)); err != nil {
		return "", err
	}
	if !validRuntime(temp, version) {
		return "", fmt.Errorf("Link 运行件复制不完整，请重试")
	}
	if err := os.Rename(temp, target); err != nil && !validRuntime(target, version) {
		return "", fmt.Errorf("无法安装 Link 运行件 %w", err)
	}
	return filepath.Join(target, "electron.exe"), nil
}

func (i installation) environment() []string {
	var env []string
	for _, entry := range os.Environ() {
		key, _, _ := strings.Cut(strings.ToUpper(entry), "=")
		if strings.HasPrefix(key, "AIEYRA_") || strings.HasPrefix(key, "ELECTRON_") || strings.HasPrefix(key, "NODE_") ||
			key == "CODEX_THREAD_ID" || key == "CLAUDE_CODE_SESSION_ID" || key == "CURSOR_CONVERSATION_ID" {
			continue
		}
		env = append(env, entry)
	}
	return append(env, "AIEYRA_RESEARCH_LINK_PROFILE="+filepath.Join(i.profile, "Programs", "Link Office"),
		"AIEYRA_RESEARCH_LINK_PORT=17936", "AIEYRA_RESEARCH_LINK_PROJECT="+i.project, "AIEYRA_SERVICE_RELOAD=0")
}

func (i installation) launchEnvironment() []string {
	var env []string
	for _, entry := range os.Environ() {
		key, _, _ := strings.Cut(strings.ToUpper(entry), "=")
		if strings.HasPrefix(key, "AIEYRA_") || strings.HasPrefix(key, "ELECTRON_") || strings.HasPrefix(key, "NODE_") ||
			key == "CODEX_THREAD_ID" || key == "CLAUDE_CODE_SESSION_ID" || key == "CURSOR_CONVERSATION_ID" {
			continue
		}
		env = append(env, entry)
	}
	return env
}

func (i installation) launchModuleHost() error {
	profile, err := i.openProfile()
	if err != nil {
		return err
	}
	if reused, err := desktop.ReuseModuleRuntime(profile.Config, "link"); reused || err != nil {
		return err
	}
	if _, err := os.Stat(i.osExe); err != nil {
		return fmt.Errorf("未找到主程序 %s，请先构建 Aieyra OS：%w", filepath.Base(i.osExe), err)
	}
	cmd := exec.Command(i.osExe, "-module", "link")
	cmd.Dir = i.project
	cmd.Env = i.launchEnvironment()
	if err = cmd.Start(); err != nil {
		return err
	}
	return cmd.Process.Release()
}

func run(args []string) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	i, err := locate(filepath.Dir(exe), os.Getenv("LOCALAPPDATA"))
	if err != nil {
		return err
	}
	if len(args) == 1 && args[0] == "--runtime" {
		electron, err := i.runtime()
		if err != nil {
			return err
		}
		_, err = fmt.Fprintln(os.Stdout, electron)
		return err
	}
	if len(args) == 0 {
		return i.launchModuleHost()
	}
	if args[0] != "office" || len(args) < 2 || len(args) > 3 ||
		(args[1] != "status" && args[1] != "stop" && args[1] != "start" && args[1] != "restart") {
		return fmt.Errorf("用法：Aieyra Link.exe [office start|status|stop|restart]")
	}
	if args[1] == "start" || args[1] == "restart" {
		if err = i.prepareProfile(); err != nil {
			return err
		}
	}
	electron, err := i.runtime()
	if err != nil {
		return err
	}
	script := filepath.Join(i.link, "product", "desktop", "office-control.cjs")
	cmd := exec.Command(electron, append([]string{script}, args[1:]...)...)
	cmd.Dir = i.link
	cmd.Env = append(i.environment(), "ELECTRON_RUN_AS_NODE=1")
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	return cmd.Run()
}
