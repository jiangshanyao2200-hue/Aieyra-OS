//go:build windows

package CORE

import (
	"fmt"
	"runtime"
	"strconv"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

var canvasUser = windows.NewLazySystemDLL("user32.dll")
var canvasKernel = windows.NewLazySystemDLL("kernel32.dll")
var canvasQueryDrop = windows.NewLazySystemDLL("shell32.dll").NewProc("DragQueryFileW")
var canvasSequence = canvasUser.NewProc("GetClipboardSequenceNumber")

func platformCanvasClipboard(q canvasClipboardRequest) (out canvasClipboardResult, err error) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	const fileList = 15 // CF_HDROP
	if q.Action == "sequence" {
		seq, _, _ := canvasSequence.Call()
		out.Sequence = uint32(seq)
		return
	}
	hwnd, parseErr := strconv.ParseUint(q.Owner, 10, 64)
	if parseErr != nil || hwnd == 0 {
		return out, fmt.Errorf("缺少画布窗口")
	}
	open := canvasUser.NewProc("OpenClipboard")
	for i := 0; ; i++ {
		if ok, _, _ := open.Call(uintptr(hwnd)); ok != 0 {
			break
		}
		if i >= 5 {
			return out, fmt.Errorf("剪贴板正被占用，请稍后再试")
		}
		time.Sleep(10 * time.Millisecond)
	}
	defer canvasUser.NewProc("CloseClipboard").Call()
	if q.Action == "copy" {
		mem, e := canvasAllocateDrop(q.Paths)
		if e != nil {
			return out, e
		}
		defer func() {
			if mem != 0 {
				canvasKernel.NewProc("GlobalFree").Call(mem)
			}
		}()
		if ok, _, _ := canvasUser.NewProc("EmptyClipboard").Call(); ok == 0 {
			return out, fmt.Errorf("无法更新剪贴板")
		}
		if ok, _, _ := canvasUser.NewProc("SetClipboardData").Call(fileList, mem); ok == 0 {
			return out, fmt.Errorf("复制图片文件失败")
		}
		mem = 0 // Windows owns the allocation after a successful transfer.
	} else {
		drop, _, _ := canvasUser.NewProc("GetClipboardData").Call(fileList)
		out, err = canvasReadDrop(drop)
	}
	seq, _, _ := canvasSequence.Call()
	out.Sequence = uint32(seq)
	return
}

func canvasAllocateDrop(paths []string) (mem uintptr, err error) {
	data := canvasDropFiles(paths)
	mem, _, _ = canvasKernel.NewProc("GlobalAlloc").Call(0x42, uintptr(len(data)))
	if mem == 0 {
		return 0, fmt.Errorf("无法准备文件列表")
	}
	ptr, _, _ := canvasKernel.NewProc("GlobalLock").Call(mem)
	if ptr == 0 {
		canvasKernel.NewProc("GlobalFree").Call(mem)
		return 0, fmt.Errorf("文件列表暂不可用")
	}
	canvasKernel.NewProc("RtlMoveMemory").Call(ptr, uintptr(unsafe.Pointer(&data[0])), uintptr(len(data)))
	canvasKernel.NewProc("GlobalUnlock").Call(mem)

	return mem, nil
}
func canvasReadDrop(drop uintptr) (out canvasClipboardResult, err error) {
	if drop != 0 {
		count, _, _ := canvasQueryDrop.Call(drop, 0xffffffff, 0, 0)
		if count > 100 {
			return out, fmt.Errorf("一次最多粘贴 100 个文件")
		}
		for i := uintptr(0); i < count; i++ {
			length, _, _ := canvasQueryDrop.Call(drop, i, 0, 0)
			if length == 0 || length > 32767 {
				return out, fmt.Errorf("文件名过长或无效")
			}
			name := make([]uint16, length+1)
			n, _, _ := canvasQueryDrop.Call(drop, i, uintptr(unsafe.Pointer(&name[0])), length+1)
			if n != length {
				return out, fmt.Errorf("文件列表已变化")
			}
			out.Paths = append(out.Paths, windows.UTF16ToString(name))
		}
	}

	return
}
