//go:build windows

package desktop

import (
	"crypto/sha256"
	"fmt"
	"path/filepath"
	"strings"

	"golang.org/x/sys/windows"
)

var currentUserSIDFn = func() string {
	tok, err := windows.OpenCurrentProcessToken()
	if err != nil {
		return ""
	}
	defer tok.Close()
	tu, err := tok.GetTokenUser()
	if err != nil || tu == nil || tu.User.Sid == nil {
		return ""
	}
	return tu.User.Sid.String()
}

var createShadowEventFn = func(manualReset, initialState uint32, name string) (windows.Handle, error) {
	ptr, err := windows.UTF16PtrFromString(name)
	if err != nil {
		return 0, err
	}
	return windows.CreateEvent(nil, manualReset, initialState, ptr)
}

// MoveFile does not replace a name already claimed by another launcher.
// Both paths are in the same cache directory on the same volume.
func publishShadowImage(stage, target string) error {
	from, err := windows.UTF16PtrFromString(stage)
	if err != nil {
		return err
	}
	to, err := windows.UTF16PtrFromString(target)
	if err != nil {
		return err
	}
	return windows.MoveFile(from, to)
}

// A launcher keeps the signaled event open through cmd.Start. A cleaner may
// only create a new event, initially unsignaled, and never waits. This closes
// the gap between checking for a pending launch and removing the image.
func holdShadowName(target string, pruning bool) (func(), error) {
	sid := currentUserSIDFn()
	id := sha256.Sum256([]byte(sid + "\x00" + strings.ToLower(filepath.Clean(target))))
	signaled := uint32(1)
	if pruning {
		signaled = 0
	}
	suffix := fmt.Sprintf("AieyraShadow-%x", id)
	h, err := createShadowEventFn(1, signaled, "Global\\"+suffix)
	// Access denied can mean a live owner in another session. A Local
	// object cannot coordinate with that owner. Propagate the failure.
	if h == 0 {
		return nil, err
	}
	if err != nil {
		if pruning || err != windows.ERROR_ALREADY_EXISTS {
			_ = windows.CloseHandle(h)
			return nil, err
		}
		// Another launcher signals immediately. Only an in-flight deletion
		// can cause a wait. A crashed cleaner must not block startup forever.
		result, err := windows.WaitForSingleObject(h, 3000)
		if err != nil || result != windows.WAIT_OBJECT_0 {
			_ = windows.CloseHandle(h)
			if err != nil {
				return nil, err
			}
			return nil, fmt.Errorf("等待运行副本清理超时")
		}
	}
	return func() {
		if pruning {
			_ = windows.SetEvent(h)
		}
		_ = windows.CloseHandle(h)
	}, nil
}
