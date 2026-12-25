package storage

import (
	"os"
	"syscall"
)

// Windows treats name surrogates as pointers to a different object. Directory
// junctions can arrive as ModeIrregular or as directories, and EvalSymlinks
// can leave the path unchanged. Other tags (e.g. cloud placeholders) are
// not, by themselves, evidence of redirection.
func redirectTag(tag uint32) bool {
	const nameSurrogate = 0x20000000 // IsReparseTagNameSurrogate
	return tag == 0 || tag&nameSurrogate != 0
}

func redirected(path string, info os.FileInfo) bool {
	attrs, ok := info.Sys().(*syscall.Win32FileAttributeData)
	if !ok || attrs == nil {
		return true
	}
	if attrs.FileAttributes&syscall.FILE_ATTRIBUTE_REPARSE_POINT == 0 {
		return false
	}

	// Inspect the entry without opening its target. Reject an unreadable
	// tag or a different kind of entry appearing in between both probes.
	p, err := syscall.UTF16PtrFromString(path)
	if err != nil {
		return true
	}
	var data syscall.Win32finddata
	h, err := syscall.FindFirstFile(p, &data)
	if err != nil {
		return true
	}
	syscall.FindClose(h)
	return data.FileAttributes&syscall.FILE_ATTRIBUTE_REPARSE_POINT == 0 || redirectTag(data.Reserved0)
}
