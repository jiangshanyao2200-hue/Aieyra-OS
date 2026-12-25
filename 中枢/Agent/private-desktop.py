"""Launch an isolated Aieyra OS.exe --aidebug instance on a private Windows desktop.

No screen flash, no focus steal, guaranteed process-tree termination via Windows Job Object
when stdin closes or the parent process exits.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys
import threading
import time
import uuid

import win32api
import win32con
import win32event
import win32job
import win32process
import win32service


# AI-CHAIN: hub.agent-bridge -> core.desktop | 私有桌面拉起隔离 OS，独立临时资料与本地协议前缀诊断
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--exe", required=True, type=Path)
    parser.add_argument("--scratch", required=True, type=Path)
    parser.add_argument("--visible", action="store_true")
    parser.add_argument("--bind-on-boot", action="store_true")
    parser.add_argument("--timeout", type=int, default=600)
    args = parser.parse_args()

    exe = args.exe.resolve()
    scratch = args.scratch.resolve()
    scratch.mkdir(parents=True, exist_ok=True)
    if not exe.is_file():
        print(json.dumps({"event": "error", "error": f"exe_not_found: {exe}"}), flush=True)
        return 2

    info = win32process.STARTUPINFO()
    desk = None
    desk_name = None
    if not args.visible:
        desk_name = "AieyraAgentSandbox" + uuid.uuid4().hex[:12]
        desk = win32service.CreateDesktop(desk_name, 0, win32con.MAXIMUM_ALLOWED, None)
        info.lpDesktop = "WinSta0\\" + desk_name

    job_name = "AieyraAgentSandboxJob" + uuid.uuid4().hex[:12]
    job = win32job.CreateJobObject(None, job_name)
    limits = win32job.QueryInformationJobObject(job, win32job.JobObjectExtendedLimitInformation)
    limits["BasicLimitInformation"]["LimitFlags"] |= win32job.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    win32job.SetInformationJobObject(job, win32job.JobObjectExtendedLimitInformation, limits)

    env = {k: v for k, v in os.environ.items() if not k.upper().startswith(("AIEYRA_", "ELECTRON_", "NODE_OPTIONS"))}
    env.update({
        "TEMP": str(scratch),
        "TMP": str(scratch),
        "AIEYRA_STYLE_RELOAD": "0",
        # Only this private desktop records request-prefix diagnostics.
        "AIEYRA_CACHE_DIAGNOSTICS": "1",
        "PYTHONUTF8": "1",
        "NO_PROXY": "127.0.0.1,localhost",
        "no_proxy": "127.0.0.1,localhost",
    })

    cmd = [str(exe), "--aidebug"]
    if args.bind_on_boot:
        env["AIEYRA_AGENT_BOOT"] = "1"
    stop_event = threading.Event()

    def watch_stdin():
        try:
            for line in sys.stdin:
                if line.strip().lower() in ("quit", "stop", "exit"):
                    break
        except Exception:
            pass
        stop_event.set()

    threading.Thread(target=watch_stdin, daemon=True).start()

    try:
        proc, thread, pid, _ = win32process.CreateProcess(
            cmd[0],
            subprocess.list2cmdline(cmd),
            None,
            None,
            False,
            win32con.CREATE_SUSPENDED | win32con.CREATE_NO_WINDOW,
            env,
            str(exe.parent),
            info,
        )
        try:
            win32job.AssignProcessToJobObject(job, proc)
            win32process.ResumeThread(thread)
            print(
                json.dumps({
                    "event": "started",
                    "pid": pid,
                    "scratch": str(scratch),
                    "desktop": desk_name,
                    "job": job_name,
                }),
                flush=True,
            )

            deadline = time.monotonic() + max(10, args.timeout)
            profile_reported = None
            while not stop_event.is_set() and time.monotonic() < deadline:
                if profile_reported is None:
                    for candidate in scratch.glob("aieyra-foreground-*"):
                        if (candidate / "settings.json").is_file():
                            if args.bind_on_boot and not (candidate / ".agent-ready").is_file():
                                continue
                            profile_reported = str(candidate)
                            print(
                                json.dumps({
                                    "event": "profile_ready",
                                    "profileDir": profile_reported,
                                    "configPath": str(candidate / "settings.json"),
                                }),
                                flush=True,
                            )
                            break
                if win32event.WaitForSingleObject(proc, 120) == win32event.WAIT_OBJECT_0:
                    code = win32process.GetExitCodeProcess(proc)
                    print(json.dumps({"event": "exited", "code": code}), flush=True)
                    return code
            win32job.TerminateJobObject(job, 0)
            print(json.dumps({"event": "stopped"}), flush=True)
            return 0
        finally:
            win32api.CloseHandle(thread)
            win32api.CloseHandle(proc)
    finally:
        win32api.CloseHandle(job)
        if desk is not None:
            desk.CloseDesktop()


if __name__ == "__main__":
    sys.exit(main())
