"""Run the real packaged desktop on a separate Windows desktop without switching the user's display."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import shutil
import sys
import tempfile
import time
import uuid
import msvcrt

import win32api
import win32con
import win32event
import win32job
import win32process
import win32service


def start_replay(command, env, cwd, info, scratch, isolated):
    flags = win32con.CREATE_SUSPENDED | win32con.CREATE_NO_WINDOW
    argv = subprocess.list2cmdline(command)
    if not isolated:
        return win32process.CreateProcess(command[0], argv, None, None, False, flags, env, cwd, info)
    # A GUI launcher without stderr reports a failing child through a blocking
    # message box. Nobody can dismiss it on a private desktop. Keep diagnostic
    # output in this run's scratch profile, outside the exported evidence.
    with open(os.devnull, "r+b") as null, (scratch / "launcher.stderr").open("xb") as errors:
        for stream in (null, errors):
            os.set_inheritable(stream.fileno(), True)
        info.dwFlags |= win32con.STARTF_USESTDHANDLES
        info.hStdInput = info.hStdOutput = msvcrt.get_osfhandle(null.fileno())
        info.hStdError = msvcrt.get_osfhandle(errors.fileno())
        return win32process.CreateProcess(command[0], argv, None, None, True, flags, env, cwd, info)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--visible", action="store_true")
    parser.add_argument("--part", default="inventory")
    parser.add_argument("--scene", choices=["settings-controls", "settings-agent", "servers", "link-compatibility", "center-study", "delegation", "gemini-home", "chat-layout", "chat-layout-narrow", "chat-layout-scoped", "project-fusion", "shortcuts"], default="settings-controls")
    parser.add_argument("--exe", type=Path)
    parser.add_argument("--steps", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    project = Path(__file__).resolve().parents[2]
    if args.exe:
        exe = args.exe.resolve()
    else:
        exe = project / "Aieyra OS.exe"
        if not exe.is_file():
            exe = project.parent / "Aieyra OS.exe"
    if not exe.is_file():
        parser.error("Aieyra OS.exe was not found; specify its path with --exe")
    if args.scene == "shortcuts" and exe not in (project / "Aieyra OS.exe", project.parent / "Aieyra OS.exe"):
        parser.error("The Windows shortcuts launch the installed OS; specify its published executable")
    probe = args.part == "ui-probe"
    if (args.steps or args.output) and not probe or probe and (args.visible or args.scene != "settings-controls"):
        parser.error("UI probe commands require the isolated settings-controls desktop")
    directory = os.environ.get("AIEYRA_AIDEBUG_OUTPUT")
    steps = None
    private_pc = probe and os.environ.get('AIEYRA_AIDEBUG_PC_LIVE') == 'debian'
    if probe:
        if args.steps:
            steps = json.loads(args.steps.read_text(encoding="utf-8-sig"))
            if not isinstance(steps, list) or not all(isinstance(q, dict) and isinstance(q.get("op"), str) for q in steps):
                parser.error("--steps requires an array of UI actions")
        if args.output:
            args.output.mkdir(parents=True, exist_ok=False)
            directory = args.output.resolve()
        elif not directory:
            directory = tempfile.mkdtemp(prefix="aieyra-ui-evidence-")
        if private_pc:
            if steps != [{"op": "replay", "scene": "workspace"}]:
                parser.error("private Debian requires the isolated offline workspace replay")
            # A failed test may still have a registered private virtual disk.
            # Never let TemporaryDirectory remove it during stack unwinding.
            scratch = Path(tempfile.mkdtemp(prefix="aieyra-ui-debian-"))
        else:
            session_tmp = tempfile.TemporaryDirectory(prefix="aieyra-ui-session-", ignore_cleanup_errors=True)
            scratch = Path(session_tmp.name)
    else:
        scratch = Path(tempfile.mkdtemp(prefix="aieyra-" + args.scene + "-"))
    print(scratch, file=sys.stderr if probe else sys.stdout, flush=True)
    info = win32process.STARTUPINFO()
    desk = None
    if not args.visible:
        name = "AieyraSettings" + uuid.uuid4().hex
        desk = win32service.CreateDesktop(name, 0, win32con.MAXIMUM_ALLOWED, None)
        info.lpDesktop = "WinSta0\\" + name
    job_name = "AieyraSettingsJob" + uuid.uuid4().hex
    job = win32job.CreateJobObject(None, job_name)
    limits = win32job.QueryInformationJobObject(job, win32job.JobObjectExtendedLimitInformation)
    limits["BasicLimitInformation"]["LimitFlags"] |= win32job.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    win32job.SetInformationJobObject(job, win32job.JobObjectExtendedLimitInformation, limits)
    env = dict(os.environ, TEMP=str(scratch), TMP=str(scratch), AIEYRA_DEMO_SCENE=args.scene,
               AIEYRA_DEMO_SCRATCH=str(scratch.resolve()),
               AIEYRA_CONTROLS_PART=args.part, AIEYRA_CONTROLS_CAPTURE="window" if args.visible else "renderer")
    if probe:
        box = scratch / "ui-commands"
        box.mkdir()
        env["AIEYRA_UI_COMMANDS"] = str(box)
        installed = project / "Aieyra OS.exe"
        actual = installed if exe.parent == project.parent and exe.name == installed.name and installed.is_file() else exe
        with actual.open("rb") as stream:
            launch_hash = hashlib.file_digest(stream, "sha256").hexdigest()
    if probe and steps in ([{"op": "replay", "scene": scene}] for scene in ("homecold", "homearchive")):
        env["AIEYRA_HOME_FIXTURE"] = steps[0]["scene"]
    if args.part == "startup" or "AIEYRA_HOME_FIXTURE" in env:
        env["AIEYRA_STARTUP_SAMPLE_MS"] = str(time.time_ns() // 1_000_000)
    command = [str(exe), "--aidebug"]
    if args.scene == "shortcuts":
        command = [shutil.which("node"), str(project / "AIDEBUG/shortcut-launch.cjs"), str(scratch / "shortcuts.json")]
    try:
        proc, thread, _, _ = start_replay(command, env, str(project if args.exe else exe.parent),
                                         info, scratch, not args.visible)
        try:
            win32job.AssignProcessToJobObject(job, proc)
            win32process.ResumeThread(thread)
            if probe:
                from ui_console import operate
                native_errors = operate(box, Path(directory), proc, desk, job, steps, (name, job_name))
            timeout = {"coding-gateway": 27 * 60000, "eyra-web": 52 * 60000}.get(args.part, 360000)
            if win32event.WaitForSingleObject(proc, timeout) != win32event.WAIT_OBJECT_0:
                raise TimeoutError(f"{args.part} exceeded {timeout // 60000} minutes")
            exit_code = win32process.GetExitCodeProcess(proc)
        finally:
            win32api.CloseHandle(thread)
            win32api.CloseHandle(proc)
    finally:
        win32api.CloseHandle(job)
        if desk is not None:
            desk.CloseDesktop()
    result = {"settings-controls": "settings-controls/matrix.json", "servers": "desktop-servers.json", "delegation": "desktop-delegation.json", "chat-layout": "desktop-chat-layout.json", "chat-layout-narrow": "desktop-chat-layout.json"}.get(args.scene, args.scene + ".json")
    if args.scene == "shortcuts":
        file = scratch / "shortcuts.json"
        rows = json.loads(file.read_text(encoding="utf-8"))
        identity = json.loads((project / "Client/Desktop/assets/programs/identity.json").read_text(encoding="utf-8"))
        published = {key for key, value in identity.items() if not value.get("owner")}
        report = {"passed": exit_code == 0 and {r["key"] for r in rows} == published and all(r.get("passed") for r in rows), "entries": rows}
    else:
        receipts = list(scratch.glob("aieyra-foreground-*/" + result))
        if len(receipts) != 1:
            raise RuntimeError(f"{args.scene} exited {exit_code}, expected one {result} receipt, found {len(receipts)}")
        file = receipts[0]
        report = json.loads(file.read_text(encoding="utf-8"))
    if probe and native_errors:
        report["passed"] = False
        report["failures"].extend(native_errors)
        file.write_text(json.dumps(report, ensure_ascii=False), encoding="utf-8")
    if directory:
        output = Path(directory)
        # Only the scene receipt and its immediate captures leave the isolated
        # profile. Configuration, tokens and model history stay in scratch.
        capture = output / "captures"
        capture.mkdir(parents=True, exist_ok=True)
        evidence = {}
        for source in [file, *sorted(file.parent.glob("*.png"))]:
            target = capture / source.name
            shutil.copyfile(source, target)
            with target.open("rb") as stream:
                evidence[target.name] = hashlib.file_digest(stream, "sha256").hexdigest()
        installed = project / "Aieyra OS.exe"
        actual = installed if exe.parent == project.parent and exe.name == installed.name and installed.is_file() else exe
        with actual.open("rb") as stream:
            binary_hash = hashlib.file_digest(stream, "sha256").hexdigest()
        observation = {"scene": args.scene, "part": args.part, "exitCode": exit_code,
                       "passed": exit_code == 0 and report.get("passed") is True,
                       "binarySHA256": binary_hash, "files": evidence, "report": report}
        if probe:
            with (output / "trace.jsonl").open("rb") as stream:
                observation["traceSHA256"] = hashlib.file_digest(stream, "sha256").hexdigest()
        if probe and binary_hash != launch_hash:
            report["passed"] = observation["passed"] = False
            report["failures"].append("OS binary changed during this inspection")
            observation["launchSHA256"] = launch_hash
        (output / "observation.json").write_text(json.dumps(observation, ensure_ascii=False), encoding="utf-8")
    print(Path(directory) / "observation.json" if probe else file, flush=True)
    if private_pc:
        files = list(scratch.glob("aieyra-foreground-*/**/computer.json"))
        clean = len(files) == 1 and not any(scratch.rglob("*.vhdx"))
        if clean:
            state = json.loads(files[0].read_text(encoding="utf-8-sig"))
            clean = (state.get("Distro") == "" and not state.get("Images")
                     and len(state.get("Projects") or {}) in (1, 2)
                     and all(p.get("Container") == "" for p in state["Projects"].values()))
        if not clean:
            raise RuntimeError("Review the dedicated test instance. Isolated test folder retained.")
        shutil.rmtree(scratch, ignore_errors=True)
    if exit_code or not report.get("passed"):
        raise RuntimeError(report.get("error") or report.get("failures") or f"{args.scene} exited {exit_code}; see {file}")


if __name__ == "__main__":
    main()
