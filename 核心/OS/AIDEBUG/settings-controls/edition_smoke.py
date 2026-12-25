"""Check the installed product with disposable profiles, never on the input desktop."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
import uuid

import win32con
import win32event
import win32gui
import win32job
import win32process
import win32service

from ui_console import native, windows

ROOT = Path(__file__).resolve().parents[4]
CANDIDATES = {
    "research": (ROOT / "Aieyra OS.exe", "AieyraOS-PublicSource"),
}


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def launch(exe, env, folder, index, visit=None):
    name = "AieyraSettings" + uuid.uuid4().hex
    job_name = "AieyraSettingsJob" + uuid.uuid4().hex
    desk = win32service.CreateDesktop(name, 0, win32con.MAXIMUM_ALLOWED, None)
    job = win32job.CreateJobObject(None, job_name)
    limits = win32job.QueryInformationJobObject(job, win32job.JobObjectExtendedLimitInformation)
    limits["BasicLimitInformation"]["LimitFlags"] |= win32job.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    win32job.SetInformationJobObject(job, win32job.JobObjectExtendedLimitInformation, limits)
    info = win32process.STARTUPINFO()
    info.lpDesktop = "WinSta0\\" + name
    proc = thread = None
    try:
        start = time.monotonic()
        proc, thread, _, _ = win32process.CreateProcess(
            str(exe), subprocess.list2cmdline([str(exe)]), None, None, False,
            win32con.CREATE_SUSPENDED | win32con.CREATE_NO_WINDOW, env, str(exe.parent), info)
        try:
            win32job.AssignProcessToJobObject(job, proc)
        except Exception:
            win32process.TerminateProcess(proc, 1)
            raise
        win32process.ResumeThread(thread)
        while time.monotonic() - start < 65:
            rows = windows(desk, job)
            candidates = [r for r in rows if r["class"].startswith("Chrome_WidgetWin")
                          and not r["clickThrough"] and r["bounds"][2]-r["bounds"][0] >= 390
                          and r["bounds"][3]-r["bounds"][1] >= 270]
            if candidates:
                row = max(candidates, key=lambda r: (r["bounds"][2]-r["bounds"][0])*(r["bounds"][3]-r["bounds"][1]))
                visible_ms = round(1000*(time.monotonic()-start))
                time.sleep(2)
                if row["hwnd"] not in [r["hwnd"] for r in windows(desk, job)]:
                    continue
                shot = native({"op": "native-capture", "hwnd": row["hwnd"]}, desk, job,
                              folder, index, (name, job_name))
                if shot["uniform"]:
                    raise RuntimeError("uniform window frame")
                if not any(r["hwnd"] == row["hwnd"] and r["pid"] == row["pid"] for r in windows(desk, job)):
                    raise RuntimeError("window changed while capturing")
                visit_result = {}
                failure = None
                if visit:
                    try:
                        visit_result = visit(row, desk, job, (name, job_name), folder, index)
                    except Exception as exc:
                        failure = exc
                win32gui.PostMessage(row["hwnd"], win32con.WM_CLOSE, 0, 0)
                if win32event.WaitForSingleObject(proc, 20000) != win32con.WAIT_OBJECT_0:
                    raise RuntimeError("isolated app did not exit after close")
                code = win32process.GetExitCodeProcess(proc)
                if code:
                    raise RuntimeError(f"desktop exit {code}")
                if failure:
                    raise failure
                return {**visit_result, "open": index, "visibleMs": visible_ms, "size": shot["size"],
                        "frame": shot["file"], "sha256": digest(folder / shot["file"]), "exit": code}
            if win32event.WaitForSingleObject(proc, 140) == win32con.WAIT_OBJECT_0:
                raise RuntimeError(f"desktop exited before first window ({win32process.GetExitCodeProcess(proc)})")
        raise TimeoutError("no isolated app window")
    finally:
        job.Close()
        if proc:
            proc.Close()
        if thread:
            thread.Close()
        desk.CloseDesktop()


def smoke(edition, out):
    exe, installation = CANDIDATES[edition]
    receipt = json.loads(Path(str(exe)+".build.json").read_text(encoding="utf-8-sig"))
    if receipt["build"]["edition"] != edition or digest(exe) != receipt["binarySHA"].lower():
        raise RuntimeError("build receipt mismatch")
    folder = out / edition
    folder.mkdir()
    result = {"edition": edition, "build": receipt["build"]["build_id"], "runs": []}
    with tempfile.TemporaryDirectory(prefix="aieyra-clean-profile-", ignore_cleanup_errors=True) as temp:
        root = Path(temp)
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith(("AIEYRA_", "DEEPSEEK_", "OPENAI_"))}
        for key, part in {"LOCALAPPDATA": "Local", "APPDATA": "Roaming", "TEMP": "Temp",
                          "TMP": "Temp", "USERPROFILE": "", "HOME": ""}.items():
            (root / part).mkdir(exist_ok=True)
            env[key] = str(root / part)
        profile = root / "Local" / installation / "CoreData" / ".aieyra-userdata.json"
        identity = None
        for index in (1, 2):
            sample = launch(exe, env, folder, index)
            marker = json.loads(profile.read_text(encoding="utf-8-sig"))
            if marker["state"] != "ready" or (identity and marker["id"] != identity):
                raise RuntimeError("disposable profile changed or is incomplete")
            identity = marker["id"]
            if any((root / "Local" / other / "CoreData").exists() for _, other in CANDIDATES.values() if other != installation):
                raise RuntimeError("another edition started")
            if digest(exe) != receipt["binarySHA"].lower():
                raise RuntimeError("binary changed during test")
            result["runs"].append(sample)
            (folder / "report.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
            print(json.dumps({**sample, "edition": edition}), flush=True)


if __name__ == "__main__":
    out = Path(os.environ["LOCALAPPDATA"]) / "AieyraOS-PublicSource" / "AIDEBUG" / "startup" / uuid.uuid4().hex
    out.mkdir(parents=True)
    print(out, flush=True)
    for edition in CANDIDATES:
        smoke(edition, out)
