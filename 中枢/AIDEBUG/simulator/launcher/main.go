// Aieyra OS 模拟实验室独立启动器（位于 AIDEBUG 开发区，与正式 OS 进程与资料完全隔离）
package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
)

func findRepoRoot(start string) string {
	cur := start
	for i := 0; i < 6; i++ {
		if _, err := os.Stat(filepath.Join(cur, "中枢", "AIDEBUG", "simulator", "main.cjs")); err == nil {
			return cur
		}
		parent := filepath.Dir(cur)
		if parent == cur {
			break
		}
		cur = parent
	}
	return start
}

func main() {
	exe, err := os.Executable()
	if err != nil {
		os.Exit(1)
	}
	repoRoot := findRepoRoot(filepath.Dir(exe))
	electronExe := filepath.Join(repoRoot, "核心", "OS", "Client", "Desktop", "node_modules", "electron", "dist", "electron.exe")
	simEntry := filepath.Join(repoRoot, "中枢", "AIDEBUG", "simulator", "main.cjs")
	if _, err := os.Stat(electronExe); err != nil {
		fmt.Fprintf(os.Stderr, "未找到 Electron 运行时: %s\n", electronExe)
		os.Exit(2)
	}
	if _, err := os.Stat(simEntry); err != nil {
		fmt.Fprintf(os.Stderr, "未找到模拟实验室入口: %s\n", simEntry)
		os.Exit(3)
	}
	args := append([]string{simEntry}, os.Args[1:]...)
	cmd := exec.Command(electronExe, args...)
	cmd.Dir = filepath.Dir(simEntry)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: false}
	if err := cmd.Start(); err != nil {
		fmt.Fprintf(os.Stderr, "启动模拟实验室失败: %v\n", err)
		os.Exit(4)
	}
}
