// AI-CHAIN: os.matrix -> core.rpc | Installer preflight reads local files and registration only. Never wake an existing subsystem on Home. | workspace | workspace.computer
package CORE

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

// Rootfs tar bytes, compressed local engine archive and total Installed-Size
// for the ten pinned deb packages. The dynamic virtual disk also needs
// filesystem, journal, image, and user data space. Never label this a quota.
const matrixEngineArchive = 67164160
const matrixInstallPayload = 237998080 + matrixEngineArchive + 258365*1024

type matrixInstallation struct {
	Directory          string `json:"directory"`
	WSL                bool   `json:"wsl"`
	Available          uint64 `json:"available"`
	Measured           bool   `json:"measured"`
	Payload            uint64 `json:"payload"`
	EngineArchive      uint64 `json:"engine_archive"`
	VirtualDisk        int64  `json:"virtual_disk,omitempty"`
	Registered         bool   `json:"registered"`
	DestinationBlocked bool   `json:"destination_blocked,omitempty"`
}

func matrixBoundDirectory(expected, actual string) bool {
	if !filepath.IsAbs(expected) || !filepath.IsAbs(actual) || !strings.EqualFold(filepath.Clean(expected), filepath.Clean(actual)) {
		return false
	}
	if storage.CheckProfilePath(expected) != nil {
		return false
	}
	a, err := os.Lstat(expected)
	if err != nil || !a.IsDir() || a.Mode()&os.ModeSymlink != 0 {
		return false
	}
	dir, err := filepath.EvalSymlinks(expected)
	if err != nil || !strings.EqualFold(filepath.Clean(expected), filepath.Clean(dir)) {
		return false
	}
	b, err := os.Stat(actual)
	return err == nil && os.SameFile(a, b)
}
func (m *matrixComputer) distroDir() string { return filepath.Join(m.root, "Debian") }
func (m *matrixComputer) installation() matrixInstallation {
	dir := m.distroDir()
	_, wslErr := exec.LookPath("wsl.exe")
	free, ok := matrixFreeSpace(m.root)
	out := matrixInstallation{Directory: dir, WSL: runtime.GOOS == "windows" && wslErr == nil, Available: free, Measured: ok, Payload: matrixInstallPayload, EngineArchive: matrixEngineArchive}
	// A previous import can leave either no directory, an already registered
	// guest, or an unrelated/partial destination. Only the first two can resume.
	if storage.CheckProfilePath(dir) != nil {
		out.DestinationBlocked = true
		return out
	}
	if _, err := os.Lstat(dir); err == nil {
		if m.state.Distro == "" || matrixRegistered(m.wslName(), dir) != nil {
			out.DestinationBlocked = true
			return out
		}
		out.Registered = true
		disk := filepath.Join(dir, "ext4.vhdx")
		if f, e := os.Lstat(disk); e == nil {
			if storage.IsRedirectedEntry(disk, f) || !f.Mode().IsRegular() {
				out.DestinationBlocked = true
			} else {
				out.VirtualDisk = f.Size()
			}
		} else if !os.IsNotExist(e) {
			out.DestinationBlocked = true
		}
	} else if !os.IsNotExist(err) || m.state.Distro != "" && m.state.Distro != "importing" {
		out.DestinationBlocked = true
	}
	return out
}

func (i matrixInstallation) check(stage string) error {
	if !i.WSL {
		return errors.New("未找到 WSL，请先在 Windows 启用 WSL 2 与虚拟化。重启后可继续")
	}
	if i.DestinationBlocked {
		return errors.New("专用目录与登记信息不一致，请核对原位置。已保留安装进度")
	}
	if !validMatrixStage(stage) {
		return errors.New("未知安装阶段，已保留现场")
	}
	if !i.Measured {
		return nil
	}
	// Check a clear shortfall only. The full fresh-install estimate cannot
	// be charged a second time to a partially unpacked guest.
	needsImport := stage == "" || stage == "importing" && !i.Registered
	needsEngine := stage == "registered" || stage == "imported" || stage == "importing" && i.Registered
	if needsImport && i.Available < i.Payload || needsEngine && i.Available < matrixEngineArchive {
		return fmt.Errorf("专用目录所在卷仅余 %d MiB，安装空间不足，已保留进度", i.Available>>20)
	}
	return nil
}

func validMatrixStage(stage string) bool {
	switch stage {
	case "", "importing", "registered", "imported", "engine", "ready":
		return true
	}
	return false
}
func (m *matrixComputer) checkpoint(stage string) error {
	if !validMatrixStage(stage) {
		return errors.New("未知安装阶段，已保留现场")
	}
	prior := m.state.Distro
	m.state.Distro = stage
	if err := m.save(); err != nil {
		m.state.Distro = prior
		return err
	}
	return nil
}
