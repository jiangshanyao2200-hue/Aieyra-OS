// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/modules/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: linked; singleFile
// Impact: python -B scripts/code-atlas.py show Core/modules/files_windows.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package modules

import (
	"fmt"
	"os"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

func isNameSurrogateReparseTag(tag uint32) bool {
	const nameSurrogate = 0x20000000 // IsReparseTagNameSurrogate
	return tag == 0 || tag&nameSurrogate != 0
}

func linked(info os.FileInfo) bool {
	if info.Mode()&os.ModeSymlink != 0 {
		return true
	}
	data, ok := info.Sys().(*syscall.Win32FileAttributeData)
	if !ok || data == nil {
		return true
	}
	return data.FileAttributes&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0
}

func singleFile(file *os.File) error {
	h := windows.Handle(file.Fd())
	var info windows.ByHandleFileInformation
	if err := windows.GetFileInformationByHandle(h, &info); err != nil {
		return err
	}
	if info.NumberOfLinks != 1 {
		return fmt.Errorf("linked package file")
	}
	if info.FileAttributes&windows.FILE_ATTRIBUTE_REPARSE_POINT != 0 {
		var tagInfo struct {
			FileAttributes uint32
			ReparseTag     uint32
		}
		if err := windows.GetFileInformationByHandleEx(h, windows.FileAttributeTagInfo, (*byte)(unsafe.Pointer(&tagInfo)), uint32(unsafe.Sizeof(tagInfo))); err != nil {
			return fmt.Errorf("linked package file")
		}
		if isNameSurrogateReparseTag(tagInfo.ReparseTag) {
			return fmt.Errorf("linked package file")
		}
	}
	return nil
}
