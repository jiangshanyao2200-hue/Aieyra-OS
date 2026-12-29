// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/internal/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: privateDescriptor; createTemp
// Impact: python -B scripts/code-atlas.py show Core/internal/privatefile/file_windows.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package privatefile

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"unsafe"

	"golang.org/x/sys/windows"
)

func winExtendedPath(p string) string {
	clean := filepath.Clean(p)
	if len(clean) < 240 || strings.HasPrefix(clean, `\\?\`) || strings.HasPrefix(clean, `\\.\`) {
		return clean
	}
	if len(clean) >= 3 && ((clean[0] >= 'a' && clean[0] <= 'z') || (clean[0] >= 'A' && clean[0] <= 'Z')) && clean[1] == ':' && clean[2] == '\\' {
		return `\\?\` + clean
	}
	return clean
}

func privateDescriptor() (*windows.SECURITY_DESCRIPTOR, error) {
	token := windows.GetCurrentProcessToken()
	user, err := token.GetTokenUser()
	if err != nil {
		return nil, err
	}
	dacl := "D:P(A;;FA;;;SY)(A;;FA;;;" + user.User.Sid.String() + ")"
	// TOKEN_APPCONTAINER_INFORMATION contains a pointer followed by the SID
	// in the caller's buffer. Normal desktop tokens return a nil SID.
	const tokenAppContainerSid = 31
	var info struct {
		sid     *windows.SID
		storage [68]byte // SECURITY_MAX_SID_SIZE
	}
	var length uint32
	err = windows.GetTokenInformation(token, tokenAppContainerSid, (*byte)(unsafe.Pointer(&info)), uint32(unsafe.Sizeof(info)), &length)
	if err != nil {
		return nil, err
	}
	if info.sid != nil {
		if !info.sid.IsValid() {
			return nil, windows.ERROR_INVALID_SID
		}
		dacl += "(A;;FA;;;" + info.sid.String() + ")"
	}
	return windows.SecurityDescriptorFromString(dacl)
}

func createTemp(dir string) (*os.File, error) {
	sd, err := privateDescriptor()
	if err != nil {
		return nil, err
	}
	sa := windows.SecurityAttributes{SecurityDescriptor: sd}
	sa.Length = uint32(unsafe.Sizeof(sa))
	for attempt := 0; attempt < 10; attempt++ {
		var random [16]byte
		if _, err = rand.Read(random[:]); err != nil {
			return nil, err
		}
		name := filepath.Join(dir, ".aieyra-private-"+hex.EncodeToString(random[:])+".tmp")
		wide, err := windows.UTF16PtrFromString(winExtendedPath(name))
		if err != nil {
			return nil, err
		}
		handle, err := windows.CreateFile(wide, windows.GENERIC_READ|windows.GENERIC_WRITE, windows.FILE_SHARE_READ, &sa, windows.CREATE_NEW, windows.FILE_ATTRIBUTE_NORMAL, 0)
		runtime.KeepAlive(sd)
		if err == windows.ERROR_FILE_EXISTS || err == windows.ERROR_ALREADY_EXISTS {
			continue
		}
		if err != nil {
			return nil, &os.PathError{Op: "create", Path: name, Err: err}
		}
		file := os.NewFile(uintptr(handle), name)
		if file == nil {
			windows.CloseHandle(handle)
			os.Remove(name)
			return nil, fmt.Errorf("cannot open private temporary file")
		}
		return file, nil
	}
	return nil, fmt.Errorf("cannot allocate private temporary file")
}

func createExclusive(name string, _ fs.FileMode) (*os.File, error) {
	sd, err := privateDescriptor()
	if err != nil {
		return nil, err
	}
	sa := windows.SecurityAttributes{SecurityDescriptor: sd}
	sa.Length = uint32(unsafe.Sizeof(sa))
	wide, err := windows.UTF16PtrFromString(winExtendedPath(name))
	if err != nil {
		return nil, err
	}
	handle, err := windows.CreateFile(
		wide,
		windows.GENERIC_READ|windows.GENERIC_WRITE,
		windows.FILE_SHARE_READ,
		&sa,
		windows.CREATE_NEW,
		windows.FILE_ATTRIBUTE_NORMAL|windows.FILE_FLAG_OPEN_REPARSE_POINT,
		0,
	)
	runtime.KeepAlive(sd)
	if err == windows.ERROR_FILE_EXISTS || err == windows.ERROR_ALREADY_EXISTS {
		return nil, &os.PathError{Op: "create", Path: name, Err: os.ErrExist}
	}
	if err != nil {
		return nil, &os.PathError{Op: "create", Path: name, Err: err}
	}
	file := os.NewFile(uintptr(handle), name)
	if file == nil {
		windows.CloseHandle(handle)
		_ = os.Remove(name)
		return nil, fmt.Errorf("cannot open private file")
	}
	return file, nil
}

func renameExclusive(src, dst string) error {
	srcWide, err := windows.UTF16PtrFromString(winExtendedPath(src))
	if err != nil {
		return err
	}
	dstWide, err := windows.UTF16PtrFromString(winExtendedPath(dst))
	if err != nil {
		return err
	}
	if err := windows.MoveFileEx(srcWide, dstWide, 0); err != nil {
		if err == windows.ERROR_FILE_EXISTS || err == windows.ERROR_ALREADY_EXISTS {
			return &os.LinkError{Op: "rename", Old: src, New: dst, Err: os.ErrExist}
		}
		return &os.LinkError{Op: "rename", Old: src, New: dst, Err: err}
	}
	return nil
}
