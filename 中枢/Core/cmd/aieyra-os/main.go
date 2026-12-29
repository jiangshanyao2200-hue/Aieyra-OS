// Command aieyra-os starts the desktop and its shared Core.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"time"

	"github.com/aieyra/aieyra-os/CORE/assembly/desktop"
	"github.com/aieyra/aieyra-os/CORE/assembly/editions"
	"github.com/aieyra/aieyra-os/CORE/host"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

func isUnsafeHostPath(p string) bool {
	return storage.IsUnsafeLocalPath(p)
}

// The UI runner reads receipts after the process exits. Only hand back a
// profile created directly in its scratch directory. Never delete the supplied path.
func runnerOwnsDemoProfile(dir string) bool {
	parent := os.Getenv("AIEYRA_DEMO_SCRATCH")
	return os.Getenv("AIEYRA_DEMO_SCENE") != "" && filepath.IsAbs(parent) && filepath.Clean(parent) == filepath.Dir(dir)
}

func validateDemoProfileDir(dir string) error {
	if isUnsafeHostPath(dir) {
		return fmt.Errorf("演示资料目录路径不安全")
	}
	if err := storage.CheckProfilePath(dir); err != nil {
		return fmt.Errorf("演示资料目录存在重定向: %w", err)
	}
	info, err := os.Lstat(dir)
	if err != nil {
		return err
	}
	if !info.IsDir() || storage.IsRedirectedEntry(dir, info) {
		return fmt.Errorf("演示资料目录无效")
	}
	return nil
}

func checkDesktopEntry(entry string) error {
	if isUnsafeHostPath(entry) {
		return fmt.Errorf("拒绝不安全的桌面入口路径")
	}
	if err := storage.CheckProfilePath(entry); err != nil {
		return fmt.Errorf("桌面入口路径存在重定向: %w", err)
	}
	info, err := os.Lstat(entry)
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() || storage.IsRedirectedEntry(entry, info) {
		return fmt.Errorf("入口不是常规文件")
	}
	return nil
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
		return nil, fmt.Errorf("文件不是受限常规文件：%s", filepath.Base(file))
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

// AI-NODE: core.launch | 桌面启动 | Aieyra OS.exe | foundation.launch
func run() error {
	return runArgs(os.Args[1:])
}

func runArgs(args []string) error {
	if handled, err := host.RunDesktopWorker(args, os.Stdin, os.Stdout); handled {
		return err
	}
	if handled, err := host.RunDesktopMaintenance(args); handled {
		return err
	}
	fs := flag.NewFlagSet("aieyra-os", flag.ContinueOnError)
	module := fs.String("module", "", "打开已登记的桌面模块")
	restart := fs.Bool("restart", false, "热重启正在运行的桌面宿主并保留独立程序窗口")
	demo := fs.Bool("aidebug", false, "在独立资料中启动可见演示")
	version := fs.Bool("version", false, "显示版本")
	buildInfo := fs.Bool("build-info", false, "输出当前可执行文件的构建信息")
	// Accepted when relaunched by managed update helpers (host.launchUpdated).
	_ = fs.String("config", "", "更新恢复重启兼容参数")
	_ = fs.String("workdir", "", "更新恢复重启兼容参数")
	if err := fs.Parse(args); err != nil {
		return err
	}
	resolved, err := editions.Resolve(host.DesktopEdition)
	if err != nil {
		return err
	}
	product := resolved.Recipe.Product
	if *buildInfo {
		build := host.BuildProvenance()
		build["version"] = host.Version
		build["edition"] = resolved.Recipe.ID
		build["product"] = product
		build["modules"] = resolved.ModuleCSV()
		build["capabilities"] = resolved.CapabilityCSV()
		return json.NewEncoder(os.Stdout).Encode(build)
	}
	if *version {
		fmt.Println(product, host.Version)
		return nil
	}
	if fs.NArg() != 0 {
		return fmt.Errorf("未知参数 %q", fs.Arg(0))
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	return runInstalledDesktop(exe, resolved, module, restart, demo)
}

func runInstalledDesktop(exe string, resolved editions.Resolved, module *string, restart, demo *bool) error {
	var err error
	product := resolved.Recipe.Product
	installExe, shadowed, err := desktop.ResolveInstalledExecutable(exe)
	if err != nil {
		return err
	}
	installDir := filepath.Dir(installExe)
	if !*demo {
		if handedOff, err := host.RecoverManagedUpdate(installDir); err != nil {
			return err
		} else if handedOff {
			return nil
		}
	}
	root := filepath.Join(installDir, "核心", "OS")
	if err := checkDesktopEntry(filepath.Join(root, "Client", "Desktop", "host", "main.cjs")); err != nil {
		return fmt.Errorf("未找到%s的桌面运行文件: %w", product, err)
	}
	for key, value := range map[string]string{
		"AIEYRA_ROOT":                 root,
		"AIEYRA_RESOURCE_ROOT":        root,
		"AIEYRA_CONTROL_DISABLED":     "1",
		"AIEYRA_PRODUCT_EDITION":      resolved.Recipe.ID,
		"AIEYRA_PRODUCT_NAME":         product,
		"AIEYRA_PRODUCT_EXE":          resolved.Recipe.Exe,
		"AIEYRA_APP_ID":               resolved.Recipe.AppID,
		"AIEYRA_EDITION_MODULES":      resolved.ModuleCSV(),
		"AIEYRA_EDITION_CAPABILITIES": resolved.CapabilityCSV(),
	} {
		if err := os.Setenv(key, value); err != nil {
			return err
		}
	}
	if err := desktop.ValidateDesktopModule(root, *module); err != nil {
		return err
	}
	if err := os.Setenv("AIEYRA_OS_OPEN_MODULE", *module); err != nil {
		return err
	}
	if *restart {
		if err := os.Setenv("AIEYRA_OS_RESTART", "1"); err != nil {
			return err
		}
	} else {
		_ = os.Unsetenv("AIEYRA_OS_RESTART")
	}
	// An inherited workdir, prompt or API key can belong to the formal OS.
	for _, key := range []string{
		"AIEYRA_WORKDIR", "AIEYRA_PROMPT_DIR", "AIEYRA_FOREGROUND_DEMO",
		"DEEPSEEK_API_KEY", "DEEPSEEK_BASE_URL", "AIEYRA_RUNTIME_API_KEY",
	} {
		if err := os.Unsetenv(key); err != nil {
			return err
		}
	}
	var config, workdir string
	if *demo {
		if !resolved.HasCapability("diagnostics") {
			return fmt.Errorf("演示入口仅供包含诊断能力的版本使用")
		}
		if *module != "" || *restart {
			return fmt.Errorf("演示入口自动创建独立资料和项目")
		}
		dir, err := os.MkdirTemp("", "aieyra-foreground-")
		if err != nil {
			return err
		}
		if !runnerOwnsDemoProfile(dir) {
			defer os.RemoveAll(dir)
		}
		if err := validateDemoProfileDir(dir); err != nil {
			return err
		}
		config = filepath.Join(dir, "settings.json")
		workdir = filepath.Join(dir, "Project")
		if err = os.Mkdir(workdir, 0700); err != nil {
			return err
		}
		// AI-CHAIN: core.launch -> core.config | 读取同一发布默认配置
		defaults, err := readBoundedRegularFile(filepath.Join(root, "Config", "默认设置.json"), 1<<20)
		if err != nil {
			return err
		}
		if err = os.WriteFile(config, defaults, 0600); err != nil {
			return err
		}
		// Only the disposable --aidebug profile may wait for a local provider.
		if os.Getenv("AIEYRA_AGENT_BOOT") == "1" {
			_ = os.Unsetenv("AIEYRA_AGENT_BOOT")
			if err = awaitAgentBinding(dir, 20*time.Second); err != nil {
				return err
			}
		}
		if err = os.Setenv("AIEYRA_FOREGROUND_DEMO", config); err != nil {
			return err
		}
		if scene := os.Getenv("AIEYRA_HOME_FIXTURE"); scene == "homecold" || scene == "homearchive" {
			if err := seedHomeFixture(config, workdir, scene); err != nil {
				return err
			}
		}
	} else {
		local := os.Getenv("LOCALAPPDATA")
		if !filepath.IsAbs(local) || isUnsafeHostPath(local) {
			return fmt.Errorf("无法定位%s的本机资料目录", product)
		}
		profileRoot, err := resolved.Recipe.Profile.Locate(installDir, local)
		if err != nil {
			return err
		}
		profile, err := editions.OpenProfile(profileRoot)
		if err != nil {
			return err
		}
		config = profile.Config
		if !shadowed && desktop.ShouldShadowLaunch() {
			reused, handedOff, err := desktop.ReuseModuleRuntimeWithOptions(config, desktop.LaunchOptions{
				Module:          *module,
				Restart:         *restart,
				ExpectedBuildID: host.BuildID,
			})
			if err != nil {
				return err
			}
			if reused {
				return nil
			}
			shadowDir := filepath.Join(local, resolved.Recipe.Profile.Installation, "Runtime", "OS")
			var childArgs []string
			if *module != "" {
				childArgs = append(childArgs, "-module", *module)
			}
			var extraEnv []string
			if handedOff {
				extraEnv = append(extraEnv, "AIEYRA_OS_HANDOFF_WAIT=1")
			} else if *restart {
				childArgs = append(childArgs, "-restart")
			}
			return desktop.StartShadow(installExe, shadowDir, host.BuildID, childArgs, extraEnv...)
		}
	}
	settings, release, err := host.OpenDesktopSettings(config, "")
	if err != nil {
		return err
	}
	defer release()
	// AI-CHAIN: core.launch -> core.desktop | RunWorkspace | topbar, eyra
	return desktop.RunWorkspace(settings, "", workdir, false)
}

// The private launcher binds this run's local gateway before Core reads settings.
// Files live in a newly created profile. No command or path is read from a marker.
func awaitAgentBinding(dir string, timeout time.Duration) error {
	if err := validateDemoProfileDir(dir); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(dir, ".agent-ready"), nil, 0600); err != nil {
		return err
	}
	bound := filepath.Join(dir, ".agent-bound")
	for end := time.Now().Add(timeout); time.Now().Before(end); time.Sleep(25 * time.Millisecond) {
		if info, err := os.Lstat(bound); err == nil && info.Mode().IsRegular() && !storage.IsRedirectedEntry(bound, info) {
			return nil
		} else if err != nil && !os.IsNotExist(err) {
			return err
		}
	}
	return fmt.Errorf("隔离启动未收到本地 Agent 接入确认")
}

func main() {
	if err := run(); err != nil {
		host.ReportStartupError(err)
		os.Exit(1)
	}
}
