//go:build windows

package CORE

import (
	"syscall"
	"unsafe"
)

var matrixMemStatus = syscall.NewLazyDLL("kernel32.dll").NewProc("GlobalMemoryStatusEx")

func matrixAvailableMemory() uint64 {
	var status struct {
		length, load                                                                         uint32
		total, available, pageTotal, pageAvailable, virtualTotal, virtualAvailable, extended uint64
	}
	status.length = uint32(unsafe.Sizeof(status))
	if ok, _, _ := matrixMemStatus.Call(uintptr(unsafe.Pointer(&status))); ok == 0 {
		return 0
	}
	return status.available
}
