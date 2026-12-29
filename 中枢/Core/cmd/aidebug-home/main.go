// Command aidebug-home checks or resets only the active offline desktop test context.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	core "github.com/aieyra/aieyra-os/CORE"
	"github.com/aieyra/aieyra-os/CORE/assembly/editions"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

func parseDismissIDs(raw string) []string {
	if strings.TrimSpace(raw) == "" {
		return nil
	}
	var out []string
	for _, part := range strings.Split(raw, ",") {
		if trimmed := strings.TrimSpace(part); trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}

// go run puts the executable in a temporary directory. Anchor to the hub's
// working directory, the command directory, or the installation itself.
// Never walk up from an unrelated project or trust a shell's AIEYRA_ROOT.
func homeInstallation(cwd string) string {
	coreDir := cwd
	if strings.EqualFold(filepath.Base(cwd), "aidebug-home") && strings.EqualFold(filepath.Base(filepath.Dir(cwd)), "cmd") {
		coreDir = filepath.Dir(filepath.Dir(cwd))
	}
	if strings.EqualFold(filepath.Base(coreDir), "Core") && filepath.Base(filepath.Dir(coreDir)) == "中枢" {
		return filepath.Dir(filepath.Dir(coreDir))
	}
	return cwd
}

// AI-CHAIN: hub.engine -> core.history | home-reset 校验当前安装后定位已有首页会话 | eyra | eyra.history
func locateHome(layout editions.ProfileLayout, cwd, local string) (string, string, error) {
	install := homeInstallation(cwd)
	dir, err := layout.Locate(install, local)
	if err != nil {
		return "", "", fmt.Errorf("无法核实当前安装的资料归属，请从对应工程运行 AIDEBUG home-reset，未改动")
	}
	root := filepath.Join(install, "核心", "OS")
	entry := filepath.Join(root, "Client", "Desktop", "host", "main.cjs")
	if err := storage.CheckProfilePath(entry); err != nil {
		return "", "", fmt.Errorf("无法核实桌面入口路径，未改动")
	}
	info, err := os.Lstat(entry)
	if err != nil || !info.Mode().IsRegular() || storage.IsRedirectedEntry(entry, info) {
		return "", "", fmt.Errorf("当前安装缺少有效的桌面入口，未改动")
	}
	return root, dir, nil
}

func inspect(id string, apply bool, dismiss string) (core.HomeTestStatus, error) {
	var result core.HomeTestStatus
	edition, err := editions.Resolve(id)
	if err != nil {
		return result, err
	}
	local := os.Getenv("LOCALAPPDATA")
	if !filepath.IsAbs(local) || storage.IsUnsafeLocalPath(local) {
		return result, fmt.Errorf("未找到 Windows 本机资料目录")
	}
	cwd, err := os.Getwd()
	if err != nil {
		return result, fmt.Errorf("无法确定当前工程目录，未改动")
	}
	root, dir, err := locateHome(edition.Recipe.Profile, cwd, local)
	if err != nil {
		return result, err
	}
	marker, err := storage.ReadMarker(dir)
	if err != nil || marker == nil || marker.State != "ready" {
		return result, fmt.Errorf("%s 资料未就绪", id)
	}
	// This one-shot command must match the graphical launcher's workspace.
	// The environment belongs to this subprocess, never its calling shell.
	if err := os.Setenv("AIEYRA_ROOT", root); err != nil {
		return result, err
	}
	for _, key := range []string{"AIEYRA_FOREGROUND_DEMO", "AIEYRA_WORKDIR"} {
		if err := os.Unsetenv(key); err != nil {
			return result, err
		}
	}
	return core.PrepareHomeTest(filepath.Join(dir, marker.Config), apply, parseDismissIDs(dismiss))
}

func main() {
	edition := flag.String("edition", "research", "installed product")
	apply := flag.Bool("apply", false, "start an empty context and reset its usage, retaining history")
	dismiss := flag.String("dismiss", "", "reviewed, unpinned system error IDs, comma separated")
	flag.Parse()
	if flag.NArg() != 0 || *edition != "research" || (*dismiss != "" && !*apply) {
		flag.Usage()
		os.Exit(2)
	}
	status, err := inspect(*edition, *apply, *dismiss)
	if err != nil {
		fmt.Fprintln(os.Stderr, *edition, err)
		os.Exit(1)
	}
	_ = json.NewEncoder(os.Stdout).Encode(map[string]any{"edition": *edition, "status": status})
}
