// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/host/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: hideUpdateProcess; rejectUpdateHardlink; claimUpdateStore; waitUpdateParent
// Impact: python -B scripts/code-atlas.py show Core/host/managed_update_windows.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

//go:build windows

package host

import (
	"fmt"
	"golang.org/x/sys/windows"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"time"
)

var createUpdateMutexFn = func(name string) (windows.Handle, error) {
	ptr, err := windows.UTF16PtrFromString(name)
	if err != nil {
		return 0, err
	}
	return windows.CreateMutex(nil, false, ptr)
}

func hideUpdateProcess(command *exec.Cmd) {
	command.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
}
func rejectUpdateHardlink(file string) error {
	p, err := windows.UTF16PtrFromString(file)
	if err != nil {
		return err
	}
	h, err := windows.CreateFile(p, 0, windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE, nil, windows.OPEN_EXISTING, windows.FILE_ATTRIBUTE_NORMAL|windows.FILE_FLAG_OPEN_REPARSE_POINT, 0)
	if err != nil {
		return err
	}
	defer windows.CloseHandle(h)
	var info windows.ByHandleFileInformation
	if err = windows.GetFileInformationByHandle(h, &info); err != nil {
		return err
	}
	if info.FileAttributes&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
		return fmt.Errorf("links are not update targets")
	}
	if info.NumberOfLinks > 1 {
		return fmt.Errorf("hard links are not update targets")
	}
	return nil
}

// All releases share pending.json. Use the store directory's file identity so
// path aliases cannot acquire a second handoff. The mutex name exists only
// while a handle is open. No thread ownership, lock file or stale lease.
func claimUpdateStore(store string) (func(), error) {
	linfo, err := os.Lstat(store)
	if err != nil {
		return nil, err
	}
	if isReparseOrLink(linfo) || !linfo.IsDir() {
		return nil, fmt.Errorf("links are not update targets")
	}
	dir, err := os.Open(store)
	if err != nil {
		return nil, err
	}
	defer dir.Close()
	dinfo, err := dir.Stat()
	if err != nil || !dinfo.IsDir() || !os.SameFile(linfo, dinfo) {
		return nil, fmt.Errorf("links are not update targets")
	}
	var info windows.ByHandleFileInformation
	if err := windows.GetFileInformationByHandle(windows.Handle(dir.Fd()), &info); err != nil {
		return nil, err
	}
	suffix := fmt.Sprintf("AieyraManagedUpdate-%08x-%08x%08x", info.VolumeSerialNumber, info.FileIndexHigh, info.FileIndexLow)
	guard, err := createUpdateMutexFn("Global\\" + suffix)
	// Access denied can mean a live owner in another session. A Local
	// object cannot coordinate with that owner. Propagate the failure.
	if err != nil {
		if guard != 0 {
			_ = windows.CloseHandle(guard)
		}
		if err == windows.ERROR_ALREADY_EXISTS {
			return nil, fmt.Errorf("another update helper is active")
		}
		return nil, err
	}
	return func() { _ = windows.CloseHandle(guard) }, nil
}

func waitUpdateParent(pid int, planFile string) (func(time.Duration) error, func(), error) {
	if pid <= 0 {
		return nil, nil, fmt.Errorf("invalid parent")
	}
	handle, err := windows.OpenProcess(windows.SYNCHRONIZE, false, uint32(pid))
	if err != nil {
		return nil, nil, err
	}
	unlock, err := claimUpdateStore(filepath.Dir(filepath.Dir(planFile)))
	if err != nil {
		_ = windows.CloseHandle(handle)
		return nil, nil, err
	}
	return func(timeout time.Duration) error {
			value, err := windows.WaitForSingleObject(handle, uint32(timeout/time.Millisecond))
			if err != nil {
				return err
			}
			if value != windows.WAIT_OBJECT_0 {
				return fmt.Errorf("parent did not exit")
			}
			return nil
		}, func() {
			_ = windows.CloseHandle(handle)
			unlock()
		}, nil
}
