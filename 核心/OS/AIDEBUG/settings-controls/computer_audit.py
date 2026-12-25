"""One opt-in Windows check for the host window tool. Never use the input desktop."""
from hashlib import sha256
import json
import msvcrt
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
from contextlib import contextmanager
import tempfile
import uuid

import win32con as wc
import win32event
import win32process
import win32service

from computer_window import main as window_check

HERE = Path(__file__).resolve().parent
CORE = HERE.parents[1] / "Core"
DESKTOP_GUARD = '''
 func(){
  runtime.LockOSThread()
  defer runtime.UnlockOSThread()
  api:=syscall.NewLazyDLL("user32.dll")
  tid,_,_:=syscall.NewLazyDLL("kernel32.dll").NewProc("GetCurrentThreadId").Call()
  hd,_,_:=api.NewProc("GetThreadDesktop").Call(tid)
  var data [256]uint16
  var needed uint32
  ok,_,_:=api.NewProc("GetUserObjectInformationW").Call(hd,2,uintptr(unsafe.Pointer(&data[0])),uintptr(len(data)*2),uintptr(unsafe.Pointer(&needed)))
  if ok==0 || os.Getenv("AIEYRA_PRIVATE_TEST_DESKTOP")=="" || syscall.UTF16ToString(data[:])!=os.Getenv("AIEYRA_PRIVATE_TEST_DESKTOP"){t.Fatal("requires the isolated test desktop")}
  t.Log("Verified unique private desktop before opening test windows")
 }()
'''


def make_guard(scratch):
    # No product edit. The overlay changes only shutdown fallbacks to fail
    # before forced exit, and asserts the desktop name before any window.
    window = CORE / "matrix_window.go"
    guarded, count = re.subn(
        r"_ = (?:w\.)?cmd\.Process\.Kill\(\)",
        'panic("window required forced termination")', window.read_text("utf8"))
    settings = CORE / "settings_service.go"
    clean = settings.read_text("utf8")
    test = CORE / "matrix_window_test.go"
    source = test.read_text("utf8")
    mark = "func TestMatrixTaskWindowRealBridge(t *testing.T) {"
    if count != 3 or clean.count("cmd.Process.Kill") != 1 or source.count(mark) != 1:
        raise RuntimeError("Check the desktop guard against the current lifecycle")
    clean = clean.replace("cmd.Process.Kill", 'func() error { panic("settings host did not drain") }')
    source = source.replace("import (", 'import (\n "runtime"\n "syscall"\n "unsafe"\n', 1)
    replacement = {window: guarded, settings: clean, test: source.replace(mark, mark + DESKTOP_GUARD)}
    paths = {}
    for path, text in replacement.items():
        target = scratch / path.name
        target.write_text(text, encoding="utf8")
        paths[str(path)] = str(target)
    overlay = scratch / "overlay.json"
    overlay.write_text(json.dumps({"Replace": paths}), encoding="utf8")
    return overlay


def private_environment(go, scratch):
    local = {k: v for k, v in os.environ.items()
             if not k.upper().startswith(("AIEYRA_", "OPENAI_", "ANTHROPIC_", "DEEPSEEK_", "SEARCH_PRIVATE_"))
             and not re.search(r"(KEY|TOKEN|PASSWORD|SECRET)$", k.upper())}
    local.update(GOPROXY="off", GOTOOLCHAIN="auto", GOFLAGS="-p=1",
                 GOMAXPROCS="2", CI="1", PYTHONDONTWRITEBYTECODE="1")
    data = subprocess.check_output(
        [go, "env", "-json", "GOCACHE", "GOMODCACHE", "GOPATH", "GOROOT"], cwd=CORE,
        env=local, stdin=subprocess.DEVNULL, creationflags=wc.CREATE_NO_WINDOW)
    local.update(json.loads(data))
    for key, sub in [("TEMP", "tmp"), ("TMP", "tmp"), ("TMPDIR", "tmp"),
                     ("USERPROFILE", "profile"), ("HOME", "profile"),
                     ("APPDATA", "app"), ("LOCALAPPDATA", "local")]:
        (scratch / sub).mkdir(exist_ok=True)
        local[key] = str(scratch / sub)
    (scratch / "profile" / "Desktop").mkdir()
    return local


@contextmanager
def isolated_build():
    # A Go helper may briefly hold the test profile directory after go exits.
    work = tempfile.mkdtemp(prefix="AieyraWindows-")
    try:
        yield work
    finally:
        for i in range(40):
            try:
                shutil.rmtree(work)
                break
            except PermissionError:
                if i == 39:
                    raise
                time.sleep(0.1)


def real_bridge(folder, go):
    with isolated_build() as work:
        root = Path(work)
        env = private_environment(go, root)
        name = "AieyraMatrix" + uuid.uuid4().hex
        env.update(AIEYRA_MATRIX_WINDOW_INTEGRATION=str(folder / "matrix"),
                   AIEYRA_PRIVATE_TEST_DESKTOP=name)
        args = [go, "test", "-mod=readonly", "-overlay=" + str(make_guard(root)),
                "-count=1", "-p=1", "-parallel=1", "-v", "-timeout=5m", "-run",
                "^TestMatrixTaskWindowRealBridge$", "."]
        desktop = win32service.CreateDesktop(name, 0, wc.MAXIMUM_ALLOWED, None)
        try:
            info = win32process.STARTUPINFO()
            info.lpDesktop = "WinSta0\\" + name
            info.dwFlags = wc.STARTF_USESTDHANDLES | wc.STARTF_USESHOWWINDOW
            info.wShowWindow = wc.SW_HIDE
            with open(os.devnull, "rb") as nil, (folder / "matrix.log").open("xb") as log:
                info.hStdInput = msvcrt.get_osfhandle(nil.fileno())
                info.hStdOutput = info.hStdError = msvcrt.get_osfhandle(log.fileno())
                for handle in (info.hStdInput, info.hStdOutput):
                    os.set_handle_inheritable(handle, True)
                proc, thread, _, _ = win32process.CreateProcess(
                    go, subprocess.list2cmdline(args), None, None, True, wc.CREATE_NO_WINDOW,
                    env, str(CORE), info)
                thread.Close()
                try:
                    win32event.WaitForSingleObject(proc, win32event.INFINITE)
                    status = win32process.GetExitCodeProcess(proc)
                finally:
                    proc.Close()
        finally:
            desktop.CloseDesktop()
        log = (folder / "matrix.log").read_text("utf8")
        if status or not all(x in log for x in ("Verified unique private desktop",
                "Toolbox:", "Vera:", "--- PASS: TestMatrixTaskWindowRealBridge")):
            raise RuntimeError("Missing native evidence. See matrix.log")
        result = json.loads((folder / "matrix" / "report.json").read_text("utf-8-sig"))
        if not result["ok"] or len(result["checks"]) != 9:
            raise RuntimeError("No complete lifecycle receipt")
        return len(result["checks"])


def main():
    if sys.argv[1:] != ["--isolated"]:
        raise SystemExit("Use windows --isolated")
    go = shutil.which("go.exe")
    if not go or not shutil.which("node.exe"):
        raise RuntimeError("The desktop development environment needs Go and Node")
    folder = window_check()
    ps = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    raw = subprocess.check_output(
        [str(ps), "-NoProfile", "-NonInteractive", "-File", str(HERE / "computer-input.test.ps1")],
        cwd=folder, creationflags=wc.CREATE_NO_WINDOW, stdin=subprocess.DEVNULL)
    simulation = json.loads(raw.decode("utf-8-sig"))
    if simulation["native_dispatch"] is not False or simulation["total"] < 30:
        raise RuntimeError("Incomplete simulated input check")
    (folder / "input.json").write_bytes(raw)
    checks = real_bridge(folder, go)
    hashes = {p.relative_to(folder).as_posix(): sha256(p.read_bytes()).hexdigest()
              for p in [folder / "report.json", folder / "input.json", folder / "matrix.log",
                        folder / "matrix" / "report.json", folder / "window.png"]}
    summary = dict(schema="aieyra.windows/1", desktop_closed=True, actual_semantic=True,
                   simulated=simulation["total"], physical_input=False, model="loopback",
                   guarded_overlay=True, lifecycle=checks, sha256=hashes)
    (folder / "windows.json").write_text(json.dumps(summary, indent=2), encoding="utf8")
    print(json.dumps(summary), flush=True)


if __name__ == "__main__":
    main()
