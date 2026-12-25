// Command aieyra-os starts the desktop and its shared Core.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/aieyra/aieyra-os/CORE/assembly/desktop"
	"github.com/aieyra/aieyra-os/CORE/assembly/editions"
	"github.com/aieyra/aieyra-os/CORE/host"
)

// AI-NODE: core.launch | 桌面启动 | Aieyra OS.exe | foundation.launch
func run() error {
	if handled, err := host.RunDesktopWorker(os.Args[1:], os.Stdin, os.Stdout); handled {
		return err
	}
	module := flag.String("module", "", "打开已登记的桌面模块")
	restart := flag.Bool("restart", false, "热重启正在运行的桌面宿主并保留独立程序窗口")
	demo := flag.Bool("aidebug", false, "在独立资料中启动可见演示")
	version := flag.Bool("version", false, "显示版本")
	buildInfo := flag.Bool("build-info", false, "输出当前可执行文件的构建信息")
	flag.Parse()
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
	if flag.NArg() != 0 {
		return fmt.Errorf("未知参数 %q", flag.Arg(0))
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
	root := filepath.Join(installDir, "核心", "OS")
	if _, err := os.Stat(filepath.Join(root, "Client", "Desktop", "host", "main.cjs")); err != nil {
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
		config = filepath.Join(dir, "settings.json")
		workdir = filepath.Join(dir, "Project")
		if err = os.Mkdir(workdir, 0700); err != nil {
			return err
		}
		// AI-CHAIN: core.launch -> core.config | 读取同一发布默认配置
		defaults, err := os.ReadFile(filepath.Join(root, "Config", "默认设置.json"))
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
		if !filepath.IsAbs(local) {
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
	if err := os.WriteFile(filepath.Join(dir, ".agent-ready"), nil, 0600); err != nil {
		return err
	}
	bound := filepath.Join(dir, ".agent-bound")
	for end := time.Now().Add(timeout); time.Now().Before(end); time.Sleep(25 * time.Millisecond) {
		if info, err := os.Lstat(bound); err == nil && info.Mode().IsRegular() {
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
