//go:build windows

// Opt-in local Windows Shell round trip, using only t.TempDir. This process
// does not open, read, clear or write the interactive user's clipboard.
package CORE

import (
	"crypto/sha256"
	"golang.org/x/sys/windows"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"reflect"
	"runtime"
	"strings"
	"syscall"
	"testing"
	"unsafe"
)

func TestCanvasRealShellCopyIsolated(t *testing.T) {
	if os.Getenv("AIEYRA_TEST_SHELL_COPY") != "1" {
		t.Skip("explicit Windows Shell round trip only")
	}
	if unsafe.Sizeof(uintptr(0)) != 8 {
		t.Skip("64-bit ABI")
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	shell := windows.NewLazySystemDLL("shell32.dll")
	ole := windows.NewLazySystemDLL("ole32.dll")
	type object struct{ V *[32]uintptr }
	type format struct {
		Flavor uint16
		Target uintptr
		Aspect uint32
		Index  int32
		Medium uint32
	}
	type medium struct {
		Kind        uint32
		Data, Owner uintptr
	}
	check := func(label string, hr uintptr) {
		t.Helper()
		if int32(hr) < 0 {
			t.Fatalf("%s: HRESULT %08X", label, uint32(hr))
		}
	}
	ptr := func(p unsafe.Pointer) uintptr { return uintptr(p) }
	call := func(o *object, method int, args ...uintptr) uintptr {
		t.Helper()
		if o == nil || o.V == nil {
			t.Fatal("missing shell object")
		}
		r, _, _ := syscall.SyscallN(o.V[method], append([]uintptr{ptr(unsafe.Pointer(o))}, args...)...)
		return r
	}
	co, _, _ := ole.NewProc("OleInitialize").Call(0)
	check("OleInitialize", co)
	defer ole.NewProc("OleUninitialize").Call()
	free := ole.NewProc("CoTaskMemFree")
	dir := t.TempDir()
	paths := []string{filepath.Join(dir, "白纸 01.png"), filepath.Join(dir, "封面 🌙.png")}
	newPidl := func(name string) uintptr {
		u, err := windows.UTF16PtrFromString(name)
		if err != nil {
			t.Fatal(err)
		}
		p, _, _ := shell.NewProc("ILCreateFromPathW").Call(uintptr(unsafe.Pointer(u)))
		if p == 0 {
			t.Fatal("missing item ID list")
		}
		return p
	}
	parent := newPidl(dir)
	defer free.Call(parent)
	var kids [2]uintptr
	var sha [2][32]byte
	for i, s := range paths {
		im := image.NewRGBA(image.Rect(0, 0, 61+i, 37))
		im.Set(1, 2, color.RGBA{B: uint8(19 + i), A: 255})
		f, err := os.Create(s)
		if err != nil {
			t.Fatal(err)
		}
		err = png.Encode(f, im)
		f.Close()
		if err != nil {
			t.Fatal(err)
		}
		b, err := os.ReadFile(s)
		if err != nil {
			t.Fatal(err)
		}
		sha[i] = sha256.Sum256(b)
		child := newPidl(s)
		defer free.Call(child)
		p, _, _ := shell.NewProc("ILFindLastID").Call(child)
		if p == 0 {
			t.Fatal("child")
		}
		kids[i] = p
	}
	// Actual Shell data object -> application's native file-list reader.
	iidData := windows.GUID{Data1: 0x10e, Data4: [8]byte{0xc0, 0, 0, 0, 0, 0, 0, 0x46}}
	var from *object
	build := shell.NewProc("SHCreateDataObject")
	hr, _, _ := build.Call(parent, 2, uintptr(unsafe.Pointer(&kids[0])), 0, uintptr(unsafe.Pointer(&iidData)), uintptr(unsafe.Pointer(&from)))
	check("Shell source", hr)
	defer call(from, 2)
	fmt := format{Flavor: 15, Aspect: 1, Index: -1, Medium: 1}
	var payload medium
	var pinned runtime.Pinner
	defer pinned.Unpin()
	pinned.Pin(&fmt)
	pinned.Pin(&payload)
	check("GetData", call(from, 3, uintptr(unsafe.Pointer(&fmt)), uintptr(unsafe.Pointer(&payload))))
	defer ole.NewProc("ReleaseStgMedium").Call(uintptr(unsafe.Pointer(&payload)))
	got, err := canvasReadDrop(payload.Data)
	if err != nil || !reflect.DeepEqual(got.Paths, paths) {
		t.Fatal("incoming mismatch", err, got.Paths)
	}
	t.Log("Windows Shell -> workspace: two original file names")
	// App -> a second, empty, local object. Ask Shell to parse the result.
	var to *object
	hr, _, _ = build.Call(0, 0, 0, 0, uintptr(unsafe.Pointer(&iidData)), uintptr(unsafe.Pointer(&to)))
	check("Shell target", hr)
	defer call(to, 2)
	mem, err := canvasAllocateDrop(got.Paths)
	if err != nil {
		t.Fatal(err)
	}
	transfer := medium{Kind: 1, Data: mem}
	pinned.Pin(&transfer)
	set := call(to, 7, uintptr(unsafe.Pointer(&fmt)), uintptr(unsafe.Pointer(&transfer)), 1)
	if int32(set) < 0 {
		canvasKernel.NewProc("GlobalFree").Call(mem)
	}
	check("SetData", set)
	var saved medium
	pinned.Pin(&saved)
	check("read back DROPFILES from the shell target", call(to, 3, uintptr(unsafe.Pointer(&fmt)), uintptr(unsafe.Pointer(&saved))))
	defer ole.NewProc("ReleaseStgMedium").Call(uintptr(unsafe.Pointer(&saved)))
	count, _, _ := canvasQueryDrop.Call(saved.Data, 0xffffffff, 0, 0)
	if count != 2 {
		t.Fatalf("count=%d", count)
	}
	iidItem := windows.GUID{Data1: 0x43826d1e, Data2: 0xe718, Data3: 0x42ee, Data4: [8]byte{0xbc, 0x55, 0xa1, 0xe2, 0x61, 0xc3, 0x7b, 0xfe}}
	for i, path := range paths {
		var item *object
		var raw *uint16
		pinned.Pin(&item)
		pinned.Pin(&raw)
		buf := make([]uint16, 32768)
		n, _, _ := canvasQueryDrop.Call(saved.Data, uintptr(i), uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
		if n == 0 || !strings.EqualFold(windows.UTF16ToString(buf), path) {
			t.Fatalf("bad path %d", i)
		}
		hr, _, _ = shell.NewProc("SHCreateItemFromParsingName").Call(uintptr(unsafe.Pointer(&buf[0])), 0, uintptr(unsafe.Pointer(&iidItem)), uintptr(unsafe.Pointer(&item)))
		check("SHCreateItemFromParsingName", hr)
		defer call(item, 2)
		check("GetDisplayName", call(item, 5, 0x80058000, uintptr(unsafe.Pointer(&raw))))
		defer free.Call(uintptr(unsafe.Pointer(raw)))
		name := windows.UTF16PtrToString(raw)
		if !strings.EqualFold(name, path) {
			t.Fatal("unexpected destination")
		}
		b, e := os.ReadFile(name)
		if e != nil || sha256.Sum256(b) != sha[i] {
			t.Fatal("bytes changed")
		}
	}
	t.Log("workspace -> Windows Shell: both file paths and SHA-256 verified")
	// Exercise a real Shell copy into an empty folder, with no Explorer
	// window, global clipboard or UI. This STA contains only test images.
	// https://learn.microsoft.com/windows/win32/api/shobjidl_core/nf-shobjidl_core-ifileoperation-copyitems
	// https://learn.microsoft.com/windows/win32/api/shobjidl_core/nf-shobjidl_core-ifileoperation-setoperationflags
	target := t.TempDir()
	targetPath, err := windows.UTF16PtrFromString(target)
	if err != nil {
		t.Fatal(err)
	}
	var folder, op *object
	pinned.Pin(&folder)
	pinned.Pin(&op)
	hr, _, _ = shell.NewProc("SHCreateItemFromParsingName").Call(uintptr(unsafe.Pointer(targetPath)), 0, uintptr(unsafe.Pointer(&iidItem)), uintptr(unsafe.Pointer(&folder)))
	check("private destination", hr)
	defer call(folder, 2)
	class, err := windows.GUIDFromString("{3AD05575-8857-4850-9277-11B85BDB8E09}")
	if err != nil {
		t.Fatal(err)
	}
	iid, err := windows.GUIDFromString("{947AAB5F-0A5C-4C13-B4D6-4BF7836FC9F8}")
	if err != nil {
		t.Fatal(err)
	}
	hr, _, _ = ole.NewProc("CoCreateInstance").Call(uintptr(unsafe.Pointer(&class)), 0, 1, uintptr(unsafe.Pointer(&iid)), uintptr(unsafe.Pointer(&op)))
	check("IFileOperation", hr)
	defer call(op, 2)
	const noUI = 0x0004 | 0x0010 | 0x0200 | 0x0400
	const earlyFailure = 0x00100000
	const noCopyHooks = 0x00800000
	check("SetOperationFlags", call(op, 5, noUI|earlyFailure|noCopyHooks))
	check("CopyItems", call(op, 17, uintptr(unsafe.Pointer(to)), uintptr(unsafe.Pointer(folder))))
	check("PerformOperations", call(op, 21))
	var aborted int32
	pinned.Pin(&aborted)
	check("GetAnyOperationsAborted", call(op, 22, uintptr(unsafe.Pointer(&aborted))))
	if aborted != 0 {
		t.Fatal("aborted by shell")
	}
	listed, err := os.ReadDir(target)
	if err != nil || len(listed) != 2 {
		t.Fatalf("copy count %d: %v", len(listed), err)
	}
	for i, source := range paths {
		out := filepath.Join(target, filepath.Base(source))
		size := 0
		for _, file := range []string{source, out} {
			b, e := os.ReadFile(file)
			size = len(b)
			if e != nil || sha256.Sum256(b) != sha[i] {
				t.Fatal("original bytes or hash changed", e)
			}
		}
		t.Logf("copy=%d bytes=%d sha256=%x", i+1, size, sha[i])
	}
	t.Log("workspace file list -> native IFileOperation::CopyItems -> two independent files. No clipboard, prompts or external windows.")
}
