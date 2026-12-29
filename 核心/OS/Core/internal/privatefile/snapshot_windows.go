// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/internal/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: OpenSnapshot
// Impact: python -B scripts/code-atlas.py show Core/internal/privatefile/snapshot_windows.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

//go:build windows

package privatefile

import (
	"fmt"
	"os"

	"golang.org/x/sys/windows"
)

// Registry files are immutable snapshots replaced under the writer lease.
// FILE_SHARE_DELETE lets that atomic replacement coexist with an active
// reader; its handle continues to read the old bytes. No retry or partial
// in-place update is involved.
// FILE_FLAG_OPEN_REPARSE_POINT prevents silently following symlinks or junctions.
func OpenSnapshot(path string) (*os.File, error) {
	name, err := windows.UTF16PtrFromString(winExtendedPath(path))
	if err != nil {
		return nil, err
	}
	handle, err := windows.CreateFile(
		name,
		windows.GENERIC_READ,
		windows.FILE_SHARE_READ|windows.FILE_SHARE_WRITE|windows.FILE_SHARE_DELETE,
		nil,
		windows.OPEN_EXISTING,
		windows.FILE_ATTRIBUTE_NORMAL|windows.FILE_FLAG_OPEN_REPARSE_POINT,
		0,
	)
	if err != nil {
		return nil, &os.PathError{Op: "open registry snapshot", Path: path, Err: err}
	}
	var info windows.ByHandleFileInformation
	if err := windows.GetFileInformationByHandle(handle, &info); err != nil {
		_ = windows.CloseHandle(handle)
		return nil, &os.PathError{Op: "stat registry snapshot", Path: path, Err: err}
	}
	if info.FileAttributes&(windows.FILE_ATTRIBUTE_REPARSE_POINT|windows.FILE_ATTRIBUTE_DIRECTORY) != 0 {
		_ = windows.CloseHandle(handle)
		return nil, fmt.Errorf("snapshot path must be a regular file: %s", path)
	}
	if ft, err := windows.GetFileType(handle); err != nil || ft != windows.FILE_TYPE_DISK {
		_ = windows.CloseHandle(handle)
		return nil, fmt.Errorf("snapshot path must be a disk file: %s", path)
	}
	return os.NewFile(uintptr(handle), path), nil
}
