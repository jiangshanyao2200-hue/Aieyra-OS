//go:build windows

package CORE

import (
	"os"
	"path/filepath"
	"reflect"
	"runtime"
	"strconv"
	"testing"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Explicitly opt in for a dedicated go test process. This station is never
// displayed and has its own clipboard. Failing to create it must fail closed.
func TestCanvasPrivateStationFiles(t *testing.T) {
	if os.Getenv("AIEYRA_TEST_STATION") != "1" {
		t.Skip("needs a separate Windows test process")
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	call := func(name string, args ...uintptr) uintptr {
		v, _, err := canvasUser.NewProc(name).Call(args...)
		if v == 0 {
			t.Fatalf("%s: %v", name, err)
		}
		return v
	}
	wide := func(s string) *uint16 {
		ptr, e := windows.UTF16PtrFromString(s)
		if e != nil {
			t.Fatal(e)
		}
		return ptr
	}
	stationName := "AieyraCanvas" + imageBatchToken()
	previous := call("GetProcessWindowStation")
	oldDesktop := call("GetThreadDesktop", uintptr(windows.GetCurrentThreadId()))
	station := call("CreateWindowStationW", uintptr(unsafe.Pointer(wide(stationName))), 0, 0x002f, 0)
	if station == previous {
		t.Fatal("expected a private window station")
	}
	defer canvasUser.NewProc("CloseWindowStation").Call(station)
	call("SetProcessWindowStation", station)
	defer canvasUser.NewProc("SetProcessWindowStation").Call(previous)
	desk := call("CreateDesktopW", uintptr(unsafe.Pointer(wide("CanvasFiles"))), 0, 0, 0, 0x1ff, 0)
	defer canvasUser.NewProc("CloseDesktop").Call(desk)
	call("SetThreadDesktop", desk)
	defer canvasUser.NewProc("SetThreadDesktop").Call(oldDesktop)
	var name [160]uint16
	var needed uint32
	call("GetUserObjectInformationW", call("GetProcessWindowStation"), 2, uintptr(unsafe.Pointer(&name[0])), uintptr(len(name)*2), uintptr(unsafe.Pointer(&needed)))
	if windows.UTF16ToString(name[:]) != stationName || call("GetThreadDesktop", uintptr(windows.GetCurrentThreadId())) == oldDesktop {
		t.Fatal("station isolation absent")
	}
	hwnd := call("CreateWindowExW", 0, uintptr(unsafe.Pointer(wide("STATIC"))), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
	defer canvasUser.NewProc("DestroyWindow").Call(hwnd)
	root := t.TempDir()
	files := []string{filepath.Join(root, "中文 图片 1.png"), filepath.Join(root, "封面 🌙.jpg")}
	for _, name := range files {
		if err := os.WriteFile(name, []byte("fixture"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	run := func(action string, paths []string) canvasClipboardResult {
		if call("GetProcessWindowStation") != station {
			t.Fatal("lost isolation")
		}
		got, e := platformCanvasClipboard(canvasClipboardRequest{Action: action, Owner: strconv.FormatUint(uint64(hwnd), 10), Paths: paths})
		if e != nil {
			t.Fatal(e)
		}
		return got
	}
	seq := run("sequence", nil).Sequence
	copied := run("copy", files)
	pasted := run("paste", nil)
	if !reflect.DeepEqual(pasted.Paths, files) || seq == copied.Sequence || copied.Sequence != pasted.Sequence {
		t.Fatalf("paths or clipboard generation changed, count %d, sequence %d %d %d", len(pasted.Paths), seq, copied.Sequence, pasted.Sequence)
	}
}

// Exercise the Windows shell parser on the same native HGLOBAL, without
// publishing any data or opening another application's clipboard.
func TestCanvasFileListNativeShell(t *testing.T) {
	names := []string{`C:\素材 目录\封面 🌙.png`, `D:\图片\无损副本.jpg`}
	mem, err := canvasAllocateDrop(names)
	if err != nil {
		t.Fatal(err)
	}
	defer canvasKernel.NewProc("GlobalFree").Call(mem)
	reply, err := canvasReadDrop(mem)
	if err != nil || !reflect.DeepEqual(reply.Paths, names) {
		t.Fatal("Windows DROPFILES round trip", err, reply.Paths)
	}
}
