"""Verify agent:computer with a synthetic window on a private Windows desktop."""
import argparse
import ctypes
from ctypes import wintypes
import json
import msvcrt
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import sys
import uuid

import win32api
import win32con as wc
import win32event
import win32gui as gui
import win32process
import win32service

HERE = Path(__file__).resolve().parent
OS = HERE.parents[1]


def exercise(name, folder):
    # Both the fixture and the service must use this fresh, non-input desktop.
    # Never switch the input desktop, focus another app or send physical input.
    user32 = ctypes.WinDLL("user32", use_last_error=True)
    user32.GetThreadDesktop.restype = wintypes.HANDLE
    desk = user32.GetThreadDesktop(win32api.GetCurrentThreadId())
    actual = ctypes.create_unicode_buffer(256)
    needed = wintypes.DWORD()
    if not user32.GetUserObjectInformationW(wintypes.HANDLE(desk), 2, actual, ctypes.sizeof(actual), ctypes.byref(needed)):
        raise ctypes.WinError(ctypes.get_last_error())
    if not re.fullmatch(r"AieyraComputer[0-9a-f]{32}", name) or actual.value != name:
        raise RuntimeError("Desktop mismatch")
    module = win32api.GetModuleHandle(None)
    state = {"clicks": 0}

    def receive(hwnd, message, wp, lp):
        if message == wc.WM_COMMAND and wp == 103:
            state["clicks"] += 1
            gui.SetWindowText(hwnd, "Aieyra test / " + str(state["clicks"]))
            return 0
        return gui.DefWindowProc(hwnd, message, wp, lp)

    spec = gui.WNDCLASS()
    spec.lpszClassName = name
    spec.lpfnWndProc = receive
    spec.hInstance = module
    spec.hbrBackground = wc.COLOR_WINDOW + 1
    gui.RegisterClass(spec)
    win = gui.CreateWindow(name, "Aieyra test / 0", wc.WS_OVERLAPPEDWINDOW,
                           80, 90, 460, 248, 0, 0, module, None)

    def child(kind, label, n, y, style=0):
        return gui.CreateWindowEx(0, kind, label, wc.WS_CHILD | wc.WS_VISIBLE | style,
                                  28, y, 338, 32, win, n, module, None)

    try:
        edit = child("EDIT", "alpha", 101, 22, wc.WS_BORDER)
        child("EDIT", "fixture-password", 102, 70, wc.ES_PASSWORD | wc.WS_BORDER)
        child("BUTTON", "Apply", 103, 120)
        gui.ShowWindow(win, wc.SW_SHOWNOACTIVATE)
        gui.UpdateWindow(win)
        env = {k: v for k, v in os.environ.items()
               if not re.search("^(AIEYRA_|OPENAI_|DEEPSEEK_|ANTHROPIC_|NODE_OPTIONS)|(?:KEY|SECRET|TOKEN|PASSWORD)$", k.upper())}
        for key in ["TEMP", "TMP", "APPDATA", "LOCALAPPDATA", "USERPROFILE", "HOME"]:
            (folder / key).mkdir()
            env[key] = str(folder / key)
        env.update(AIEYRA_COMPUTER_LAB_PID=str(os.getpid()), AIEYRA_ROOT=str(OS),
                   AIEYRA_COMPUTER_LAB_FOLDER=str(folder))
        exe = shutil.which("node.exe")
        if not exe:
            raise RuntimeError("Node required")
        info = win32process.STARTUPINFO()
        info.lpDesktop = "WinSta0\\" + name
        info.dwFlags = wc.STARTF_USESTDHANDLES | wc.STARTF_USESHOWWINDOW
        info.wShowWindow = wc.SW_HIDE
        with open(os.devnull, "rb") as nil, (folder / "client.log").open("xb") as log:
            info.hStdInput = msvcrt.get_osfhandle(nil.fileno())
            info.hStdOutput = info.hStdError = msvcrt.get_osfhandle(log.fileno())
            for handle in [info.hStdInput, info.hStdOutput]:
                os.set_handle_inheritable(handle, True)
            proc, thread, _, _ = win32process.CreateProcess(
                exe, subprocess.list2cmdline([exe, str(HERE / "computer-check.cjs")]),
                None, None, True, wc.CREATE_NO_WINDOW, env, str(folder), info)
            thread.Close()
            try:
                while win32event.WaitForSingleObject(proc, 12) == win32event.WAIT_TIMEOUT:
                    gui.PumpWaitingMessages()
                status = win32process.GetExitCodeProcess(proc)
            finally:
                proc.Close()
        if status:
            raise RuntimeError("Computer check failed. See client.log")
        state["unicode"] = gui.GetWindowText(edit) == "画布 A1"
        if state != {"clicks": 1, "unicode": True}:
            raise RuntimeError("Native result does not match the receipt")
        report = json.loads((folder / "actions.json").read_text("utf-8"))
        report.update(state, privateDesktop=True, physicalInput=False)
        (folder / "observed.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    finally:
        gui.DestroyWindow(win)
        gui.UnregisterClass(name, module)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--isolated", action="store_true", required=True)
    parser.add_argument('--fixture', help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.fixture:
        exercise(args.fixture, Path.cwd())
        return
    output = Path(os.environ["LOCALAPPDATA"]) / "AieyraOS-PublicSource/AIDEBUG/computer"
    output.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix="native-", dir=output))
    print(folder, flush=True)
    name = "AieyraComputer" + uuid.uuid4().hex
    desktop = win32service.CreateDesktop(name, 0, wc.MAXIMUM_ALLOWED, None)
    try:
        # Keep every UI thread in a separate process. Waiting for it to exit
        # also releases the native thread's desktop assignment, including UIA.
        info = win32process.STARTUPINFO()
        info.lpDesktop = "WinSta0\\" + name
        info.dwFlags = wc.STARTF_USESTDHANDLES
        args = [sys.executable, "-B", "-X", "utf8", str(Path(__file__).resolve()),
                "--isolated", "--fixture", name]
        with open(os.devnull, "rb") as nil, (folder / "fixture.log").open("xb") as log:
            info.hStdInput = msvcrt.get_osfhandle(nil.fileno())
            info.hStdOutput = info.hStdError = msvcrt.get_osfhandle(log.fileno())
            for handle in [info.hStdInput, info.hStdOutput]:
                os.set_handle_inheritable(handle, True)
            process, thread, _, _ = win32process.CreateProcess(
                sys.executable, subprocess.list2cmdline(args), None, None, True,
                wc.CREATE_NO_WINDOW, None, str(folder), info)
            thread.Close()
            try:
                win32event.WaitForSingleObject(process, win32event.INFINITE)
                code = win32process.GetExitCodeProcess(process)
            finally:
                process.Close()
        if code or not (folder / "observed.json").is_file():
            raise RuntimeError("No complete computer receipt. See the fixture and client logs")
    finally:
        desktop.CloseDesktop()
    (folder / "observed.json").rename(folder / "report.json")
    print("Isolated window verified and desktop closed", flush=True)
    return folder


if __name__ == "__main__":
    main()
