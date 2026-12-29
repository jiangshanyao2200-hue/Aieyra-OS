// Command aieyra-link opens Link through the shared OS module host (so Link and
// OS reuse one live page and merge losslessly) and provides CLI control for the
// independent Link office service.
package main

import (
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/CORE/assembly/desktop"
	"github.com/aieyra/aieyra-os/CORE/assembly/editions"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

func isUnsafeHostPath(p string) bool {
	return storage.IsUnsafeLocalPath(p)
}

func isValidLinkRuntimeID(raw string) bool {
	rt := strings.TrimSpace(raw)
	if rt == "" || strings.HasPrefix(rt, "-") {
		return false
	}
	for i := 0; i < len(raw); i++ {
		if raw[i] < 0x20 || raw[i] == 0x7f {
			return false
		}
	}
	return true
}

func readBoundedRegularFile(file string, maxBytes int64) ([]byte, error) {
	if isUnsafeHostPath(file) {
		return nil, fmt.Errorf("拒绝不安全路径：%s", filepath.Base(file))
	}
	if err := storage.CheckProfilePath(file); err != nil {
		return nil, fmt.Errorf("文件路径存在重定向：%w", err)
	}
	linfo, err := os.Lstat(file)
	if err != nil {
		return nil, err
	}
	if !linfo.Mode().IsRegular() || storage.IsRedirectedEntry(file, linfo) || linfo.Size() > maxBytes {
		return nil, fmt.Errorf("文件不是受限的常规文件：%s", filepath.Base(file))
	}
	f, err := os.Open(file)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil {
		return nil, err
	}
	if !os.SameFile(linfo, info) || !info.Mode().IsRegular() || info.Size() > maxBytes {
		return nil, fmt.Errorf("文件在读取时发生变化或超出限制：%s", filepath.Base(file))
	}
	raw, err := io.ReadAll(io.LimitReader(f, maxBytes+1))
	if err != nil {
		return nil, err
	}
	if int64(len(raw)) > maxBytes {
		return nil, fmt.Errorf("文件超出大小限制：%s", filepath.Base(file))
	}
	return raw, nil
}

type installation struct {
	project, link, profile, cache, osExe string
}

func locate(project, local string) (installation, error) {
	if !filepath.IsAbs(local) || isUnsafeHostPath(local) || isUnsafeHostPath(project) {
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
	if isUnsafeHostPath(dir) || storage.CheckProfilePath(dir) != nil {
		return false
	}
	v, err := readBoundedRegularFile(filepath.Join(dir, "version"), 128)
	if err != nil || strings.TrimSpace(string(v)) != version {
		return false
	}
	for _, name := range []string{"electron.exe", "resources/default_app.asar", "icudtl.dat", "resources.pak", "v8_context_snapshot.bin", "ffmpeg.dll", "locales/zh-CN.pak", "locales/en-US.pak"} {
		full := filepath.Join(dir, name)
		if storage.CheckProfilePath(full) != nil {
			return false
		}
		st, err := os.Lstat(full)
		if err != nil || !st.Mode().IsRegular() || storage.IsRedirectedEntry(full, st) || st.Size() == 0 {
			return false
		}
	}
	return true
}

func acquireRuntimeLock(lockPath string, timeout time.Duration) (func(), error) {
	deadline := time.Now().Add(timeout)
	for {
		f, err := os.OpenFile(lockPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err == nil {
			_ = f.Close()
			return func() { _ = os.Remove(lockPath) }, nil
		}
		if !os.IsExist(err) {
			return nil, err
		}
		if info, stErr := os.Lstat(lockPath); stErr == nil && !storage.IsRedirectedEntry(lockPath, info) && time.Since(info.ModTime()) > 2*time.Minute {
			_ = os.Remove(lockPath)
			continue
		}
		if time.Now().After(deadline) {
			return nil, fmt.Errorf("等待 Link 运行件安装锁超时")
		}
		time.Sleep(25 * time.Millisecond)
	}
}

func copyVerifiedRuntimeDir(srcDir, dstDir string) error {
	return filepath.WalkDir(srcDir, func(srcPath string, d fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		info, err := os.Lstat(srcPath)
		if err != nil {
			return err
		}
		if storage.IsRedirectedEntry(srcPath, info) {
			return fmt.Errorf("Link 运行件包含重定向入口：%s", filepath.Base(srcPath))
		}
		rel, err := filepath.Rel(srcDir, srcPath)
		if err != nil {
			return err
		}
		if rel == "." {
			return nil
		}
		dstPath := filepath.Join(dstDir, rel)
		if info.IsDir() {
			return os.MkdirAll(dstPath, 0700)
		}
		if !info.Mode().IsRegular() {
			return fmt.Errorf("Link 运行件包含非常规文件：%s", filepath.Base(srcPath))
		}
		in, err := os.Open(srcPath)
		if err != nil {
			return err
		}
		defer in.Close()
		inStat, err := in.Stat()
		if err != nil || !inStat.Mode().IsRegular() || !os.SameFile(info, inStat) {
			return fmt.Errorf("Link 运行件在复制时发生变化：%s", filepath.Base(srcPath))
		}
		out, err := os.OpenFile(dstPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, info.Mode().Perm()|0600)
		if err != nil {
			return err
		}
		_, cpErr := io.Copy(out, in)
		if clErr := out.Close(); cpErr == nil {
			cpErr = clErr
		}
		return cpErr
	})
}

// Publish a complete versioned runtime atomically. Never overwrite a running
// image. A concurrent launch discards only its own temporary directory.
func (i installation) runtime() (string, error) {
	raw, err := readBoundedRegularFile(filepath.Join(i.link, "package.json"), 256<<10)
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
	if err := storage.CheckProfilePath(i.cache); err != nil {
		return "", err
	}
	unlock, err := acquireRuntimeLock(filepath.Join(i.cache, ".electron-"+version+".lock"), 15*time.Second)
	if err != nil {
		return "", err
	}
	defer unlock()
	// Re-check under the lock so a concurrent installer's valid runtime is reused.
	if validRuntime(target, version) {
		return filepath.Join(target, "electron.exe"), nil
	}
	temp, err := os.MkdirTemp(i.cache, "install-")
	if err != nil {
		return "", err
	}
	defer os.RemoveAll(temp)
	if err := copyVerifiedRuntimeDir(dist, temp); err != nil {
		return "", err
	}
	if !validRuntime(temp, version) {
		return "", fmt.Errorf("Link 运行件复制不完整，请重试")
	}
	if err := os.Rename(temp, target); err != nil && !validRuntime(target, version) {
		// Self-heal a damaged/incomplete cached runtime directory safely under
		// the per-version lock: move target inside a real temp container and
		// restore it if the replacement rename fails.
		if chkErr := storage.CheckProfilePath(target); chkErr != nil {
			return "", fmt.Errorf("无法安装 Link 运行件 %w", chkErr)
		}
		broken, bErr := os.MkdirTemp(i.cache, "broken-")
		if bErr == nil {
			defer os.RemoveAll(broken)
			brokenOld := filepath.Join(broken, "old")
			if mvErr := os.Rename(target, brokenOld); mvErr == nil {
				if retryErr := os.Rename(temp, target); retryErr == nil || validRuntime(target, version) {
					return filepath.Join(target, "electron.exe"), nil
				}
				// Roll back the displaced runtime if installing temp failed.
				_ = os.Rename(brokenOld, target)
			}
		}
		if !validRuntime(target, version) {
			return "", fmt.Errorf("无法安装 Link 运行件 %w", err)
		}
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
	if isUnsafeHostPath(i.osExe) || storage.CheckProfilePath(i.osExe) != nil {
		return fmt.Errorf("未找到主程序 %s，请先构建 Aieyra OS", filepath.Base(i.osExe))
	}
	if info, err := os.Lstat(i.osExe); err != nil || !info.Mode().IsRegular() || storage.IsRedirectedEntry(i.osExe, info) {
		return fmt.Errorf("未找到主程序 %s，请先构建 Aieyra OS", filepath.Base(i.osExe))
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
	if len(args) == 3 && !isValidLinkRuntimeID(args[2]) {
		return fmt.Errorf("无效的 Link 运行实例标识")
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
	if isUnsafeHostPath(script) || storage.CheckProfilePath(script) != nil {
		return fmt.Errorf("未找到 Link 控制入口脚本")
	}
	if info, err := os.Lstat(script); err != nil || !info.Mode().IsRegular() || storage.IsRedirectedEntry(script, info) {
		return fmt.Errorf("未找到 Link 控制入口脚本")
	}
	cmd := exec.Command(electron, append([]string{script}, args[1:]...)...)
	cmd.Dir = i.link
	cmd.Env = append(i.environment(), "ELECTRON_RUN_AS_NODE=1")
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	return cmd.Run()
}
