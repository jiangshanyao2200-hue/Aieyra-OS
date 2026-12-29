// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/host/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: RunWorkspace
// Impact: python -B scripts/code-atlas.py show Core/host/workspace.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package desktop

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"

	agent "github.com/aieyra/aieyra-os/CORE"
	"github.com/aieyra/aieyra-os/CORE/assembly/editions"
	"github.com/aieyra/aieyra-os/CORE/host"
	"github.com/aieyra/aieyra-os/CORE/platform"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

// RunWorkspace is the default graphical application. CORE owns all work; the
// Electron child only owns windows. -workspace-core exposes the same runtime
// to an explicitly supervised host over the existing authenticated local API.
// AI-NODE: core.desktop | 研发 Core 装配 | RunWorkspace | foundation.desktop
func RunWorkspace(s *agent.Settings, resume, workdir string, headless bool) error {
	if workdir == "" {
		// The graphical host chooses a writable product workspace. Supervised
		// headless callers retain their explicit starting-directory contract.
		if !headless {
			var err error
			if p := storage.Bound(s.Path()); p.Unified && os.Getenv("AIEYRA_WORKDIR") == "" {
				products, e := storage.GeneratedRoot(s.Path())
				if e != nil {
					return e
				}
				workdir = filepath.Join(products, "工作区")
				if e = storage.CheckProfilePath(workdir); e != nil {
					return e
				}
				err = os.MkdirAll(workdir, 0700)
			} else {
				workdir, err = platform.DefaultOSWorkdir()
			}
			if err != nil {
				return err
			}
		}
		if workdir == "" {
			workdir, _ = os.Getwd()
		}
	}
	if !headless {
		opts := LaunchOptions{
			Module:          os.Getenv("AIEYRA_OS_OPEN_MODULE"),
			Restart:         os.Getenv("AIEYRA_OS_RESTART") == "1",
			ExpectedBuildID: host.BuildID,
			WaitHandoff:     os.Getenv("AIEYRA_OS_HANDOFF_WAIT") == "1",
		}
		release, reused, err := acquireModuleRuntime(s.Path(), opts)
		if err != nil {
			return err
		}
		if reused {
			return nil
		}
		defer release()
	}
	// AI-CHAIN: core.desktop -> core.rpc | NewWorkspaceHost | topbar, eyra
	runtime := agent.NewWorkspaceHost(s.Path(), s.EffectiveSystemPrompt(), agent.ResolvePromptDir(s.PromptDir))
	runtime.SetVersion(host.Version)
	if !headless && (os.Getenv("AIEYRA_OS_OPEN_MODULE") != "" || handoffMainHidden(s.Path())) {
		if err := runtime.SetModuleOnly(); err != nil {
			return err
		}
	}
	// Explicit supervised diagnostics retain their archive contract.
	if !headless {
		if resume != "" {
			return fmt.Errorf("OS 与 CLI 共用唯一 Eyra；普通会话不再恢复，请使用当前主任务和分裂任务。历史文件保留")
		}
		if err := runtime.SetMode(agent.HostOS); err != nil {
			return err
		}
	}
	defer runtime.Close()
	descriptor, err := runtime.Open(resume, workdir)
	if err != nil {
		return err
	}
	build := host.BuildProvenance()
	if resolved, rErr := editions.Resolve(host.DesktopEdition); rErr == nil {
		build["edition"] = resolved.Recipe.ID
		build["product"] = resolved.Recipe.Product
		build["modules"] = resolved.ModuleCSV()
		build["capabilities"] = resolved.CapabilityCSV()
	}
	descriptor["build"] = build
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	if headless {
		if err = json.NewEncoder(os.Stdout).Encode(descriptor); err != nil {
			return err
		}
		done := make(chan struct{})
		go func() { _, _ = io.Copy(io.Discard, os.Stdin); close(done) }()
		select {
		case <-ctx.Done():
		case <-done:
		}
		return nil
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	installExe, _, err := ResolveInstalledExecutable(exe)
	if err != nil {
		return err
	}
	root := os.Getenv("AIEYRA_ROOT")
	if root == "" {
		root = filepath.Dir(installExe)
	}
	electron, entry, err := validateWorkspaceRuntimePaths(root)
	if err != nil {
		return err
	}
	descriptor["root"], descriptor["config"], descriptor["executable"] = root, s.Path(), installExe
	descriptor["worker_executable"] = exe
	descriptor["parent_owned"] = true
	descriptor["parent_pid"] = os.Getpid()
	port, token, closeLease, err := workspaceParentLease()
	if err != nil {
		return err
	}
	defer closeLease()
	descriptor["parent_port"], descriptor["parent_token"] = port, token
	data, _ := json.Marshal(descriptor)
	// Own the process tree before Electron starts. If the Core is terminated
	// before the renderer installs its parent lease, no native child may survive.
	releaseLifetime, err := ownWorkspaceLifetime()
	if err != nil {
		return fmt.Errorf("own desktop process lifetime: %w", err)
	}
	defer releaseLifetime()
	// AI-CHAIN: core.desktop -> desktop.ipc | Client/Desktop/host/main.cjs | topbar, eyra
	command := exec.CommandContext(ctx, electron, entry)
	command.Dir = root
	command.Env = buildWorkspaceEnv(os.Environ(), root, string(data))
	hideWorkspaceProcess(command)
	command.Stderr = os.Stderr
	if err = command.Start(); err != nil {
		return fmt.Errorf("Electron 主界面启动失败：%w", err)
	}
	return command.Wait()
}

func validateWorkspaceRuntimePaths(root string) (string, string, error) {
	if err := storage.CheckProfilePath(root); err != nil {
		return "", "", fmt.Errorf("桌面运行目录无效：%w", err)
	}
	electron := platform.ElectronPath(root)
	entry := filepath.Join(root, "Client/Desktop", "host", "main.cjs")
	if err := storage.CheckProfilePath(electron); err != nil {
		return "", "", fmt.Errorf("桌面运行文件无效：%s；%w", electron, err)
	}
	if info, err := os.Lstat(electron); err != nil || !info.Mode().IsRegular() || storage.IsRedirectedEntry(electron, info) {
		return "", "", fmt.Errorf("桌面运行文件缺失：%s；请执行 Desktop 的依赖准备与 CORE 构建", electron)
	}
	if err := storage.CheckProfilePath(entry); err != nil {
		return "", "", fmt.Errorf("桌面运行文件无效：%s；%w", entry, err)
	}
	if entryInfo, err := os.Lstat(entry); err != nil || !entryInfo.Mode().IsRegular() || storage.IsRedirectedEntry(entry, entryInfo) {
		return "", "", fmt.Errorf("桌面运行文件缺失：%s；请执行 Desktop 的依赖准备与 CORE 构建", entry)
	}
	return electron, entry, nil
}

func buildWorkspaceEnv(base []string, root, bridge string) []string {
	env := make([]string, 0, len(base)+2)
	for _, value := range base {
		name, _, _ := strings.Cut(value, "=")
		switch strings.ToUpper(name) {
		case "ELECTRON_RUN_AS_NODE", "ELECTRON_NO_ASAR", "ELECTRON_FORCE_IS_PACKAGED", "ELECTRON_OVERRIDE_DIST_PATH", "ELECTRON_ENABLE_LOGGING", "NODE_OPTIONS", "NODE_EXTRA_CA_CERTS", "NODE_TLS_REJECT_UNAUTHORIZED", "NODE_PATH", "NODE_V8_COVERAGE", "NODE_DEBUG", "NODE_REDIRECT_WARNINGS", "AIEYRA_ROOT", "AIEYRA_WORKSPACE_BRIDGE", "AIEYRA_WORKSPACE_OFFSCREEN", "AIEYRA_WORKSPACE_TEST_CDP_PORT", "AIEYRA_MODULE_OFFSCREEN", "AIEYRA_MODULE_TEST_CDP_PORT", "AIEYRA_OS_RESTART", "AIEYRA_OS_HANDOFF_WAIT":
		default:
			env = append(env, value)
		}
	}
	return append(env, "AIEYRA_ROOT="+root, "AIEYRA_WORKSPACE_BRIDGE="+bridge)
}
