"""Local JSON-lines controller for the isolated --aidebug process tree."""
import ctypes
import json
import os
from pathlib import Path
import queue
import struct
import subprocess
import sys
import threading
import time

import pywintypes
import win32api
import win32con
import win32event
import win32gui
import win32job
import win32process


def windows(desktop, job):
    rows = []

    try:
        handles = desktop.EnumDesktopWindows()
    except pywintypes.error as exc:
        if exc.winerror == 0 and exc.funcname == "EnumDesktopWindows":
            return rows  # PyWin32 reports a newly created, empty desktop as error 0.
        raise
    for hwnd in handles:
        try:
            _, pid = win32process.GetWindowThreadProcessId(hwnd)
            proc = win32api.OpenProcess(0x1000, False, pid)
            try:
                own = win32job.IsProcessInJob(proc, job)
            finally:
                proc.Close()
            if own and win32gui.IsWindowVisible(hwnd) and win32process.GetWindowThreadProcessId(hwnd)[1] == pid:
                rows.append({"hwnd": int(hwnd), "pid": pid, "class": win32gui.GetClassName(hwnd),
                             "clickThrough": bool(win32gui.GetWindowLong(hwnd, win32con.GWL_EXSTYLE) & win32con.WS_EX_TRANSPARENT),
                             "title": win32gui.GetWindowText(hwnd), "bounds": win32gui.GetWindowRect(hwnd)})
        except pywintypes.error as exc:
            # The renderer or a transient popup may exit between enumeration
            # and the ownership check. Never include an unverified window.
            if exc.winerror not in (6, 87, 1400):
                raise
            continue
        except OSError:
            continue
    return rows


def window_at(rows, x, y, *, input_only=True):
    for row in rows:
        left, top, right, bottom = row["bounds"]
        if (not input_only or not row["clickThrough"]) and left <= x < right and top <= y < bottom:
            return row


def native(q, desktop, job, folder, seq, capture_scope=None):
    rows = windows(desktop, job)
    if q["op"] == "native-windows":
        return rows
    def matches(r):
        if "hwnd" in q:
            return r["hwnd"] == q["hwnd"]
        return r["class"] == q.get("class") and ("title" not in q or r["title"] == q["title"])
    selected = [r for r in rows if matches(r)]
    if q["op"] == "native-wait":
        if "hwnd" not in q and not q.get("class"):
            raise ValueError("native-wait needs hwnd or class")
        timeout = q.get("ms", 5000)
        if not 0 <= timeout <= 30000:
            raise ValueError("invalid wait interval")
        deadline = time.monotonic() + timeout / 1000
        while True:
            if not selected and q.get("visible") is False:
                return {"visible": False}
            if len(selected) == 1 and q.get("visible") is not False:
                return selected[0]
            if time.monotonic() >= deadline:
                raise TimeoutError("native window state did not match")
            time.sleep(.06)
            selected = [r for r in windows(desktop, job) if matches(r)]
    if len(selected) != 1:
        raise ValueError("Select a visible window of this isolated desktop by hwnd or unique class")
    row = selected[0]
    hwnd = row["hwnd"]
    if q["op"] == "native-pointer":
        x, y = q["x"], q["y"]
        if type(x) is not int or type(y) is not int:
            raise ValueError("provide integer window-image pixels")
        screen = (row["bounds"][0] + x, row["bounds"][1] + y)
        if window_at(rows, *screen) != row:
            raise ValueError("point outside window or blocked by another window")
        action = q.get("action")
        if action not in ("hover", "leave", "click"):
            raise ValueError("native-pointer supports hover, leave and click")
        child = hwnd
        while True:
            point = win32gui.ScreenToClient(child, screen)
            inner = win32gui.ChildWindowFromPointEx(child, point, win32con.CWP_SKIPINVISIBLE | win32con.CWP_SKIPTRANSPARENT)
            if not inner or inner == child:
                break
            if win32process.GetWindowThreadProcessId(inner)[1] != row["pid"]:
                raise ValueError("embedded window belongs to another process; use its own surface")
            child = inner
        left, top, right, bottom = win32gui.GetClientRect(child)
        if not left <= point[0] < right or not top <= point[1] < bottom:
            raise ValueError("non-client decoration: inspect the native window instead")
        pos = win32api.MAKELONG(*point)
        if action == "leave":
            win32gui.PostMessage(child, win32con.WM_MOUSELEAVE, 0, 0)
        else:
            win32gui.PostMessage(child, win32con.WM_MOUSEMOVE, 0, pos)
            if action == "click":
                win32gui.PostMessage(child, win32con.WM_LBUTTONDOWN, win32con.MK_LBUTTON, pos)
                win32gui.PostMessage(child, win32con.WM_LBUTTONUP, 0, pos)
            else:
                win32gui.PostMessage(child, win32con.WM_MOUSEHOVER, 0, pos)
        return {"window": hwnd, "child": child, "point": point, "action": action,
                "dispatched": True, "verified": False}
    if q["op"] == "native-capture":
        if capture_scope:
            # PrintWindow is synchronous and Windows gives it no deadline.
            request = {"scope": capture_scope, "hwnd": hwnd, "folder": str(folder), "seq": seq}
            try:
                child = subprocess.run([sys.executable, "-B", "-X", "utf8", __file__],
                    input=json.dumps(request), capture_output=True, encoding="utf-8", timeout=8,
                    creationflags=subprocess.CREATE_NO_WINDOW)
            except subprocess.TimeoutExpired as e:
                raise TimeoutError("native window capture timed out after 8s; renderer capture is still available") from e
            if child.returncode:
                raise RuntimeError(child.stderr.strip().splitlines()[-1] or "native capture failed")
            return json.loads(child.stdout)
        from PIL import Image, ImageStat
        x, y, right, bottom = row["bounds"]
        w, h = right - x, bottom - y
        if w <= 0 or h <= 0:
            raise ValueError("window has no drawable area")
        dc = win32gui.GetWindowDC(hwnd)
        dest = win32gui.CreateCompatibleDC(dc)
        bitmap = win32gui.CreateCompatibleBitmap(dc, w, h)
        try:
            old = win32gui.SelectObject(dest, bitmap)
            try:
                if not ctypes.windll.user32.PrintWindow(hwnd, ctypes.c_void_p(int(dest)), 2):
                    raise ValueError("PrintWindow did not return a frame")
            finally:
                win32gui.SelectObject(dest, old)
            header = ctypes.create_string_buffer(struct.pack("<IiiHHIIiiII", 40, w, -h, 1, 32, 0, 0, 0, 0, 0, 0))
            pixels = ctypes.create_string_buffer(w * h * 4)
            if ctypes.windll.gdi32.GetDIBits(ctypes.c_void_p(int(dc)), ctypes.c_void_p(int(bitmap)), 0, h, pixels, header, 0) != h:
                raise ValueError("incomplete native window frame")
            frame = Image.frombytes("RGB", (w, h), pixels.raw, "raw", "BGRX")
            name = f"native-{seq}-{hwnd}.png"
            frame.save(folder / name)
            return {**row, "file": name, "size": [w, h], "uniform": max(ImageStat.Stat(frame).stddev) < 0.2}
        finally:
            win32gui.DeleteObject(bitmap)
            win32gui.DeleteDC(dest)
            win32gui.ReleaseDC(hwnd, dc)
    import uiautomation as ui
    from _ctypes import COMError
    root = ui.ControlFromHandle(hwnd)
    controls = []
    for el, depth in ui.WalkControl(root, includeTop=True):
        try:
            ref = ".".join(map(str, el.GetRuntimeId()))
            if q["op"] == "native-list":
                if ("role" in q and el.ControlTypeName != q["role"]) or ("id" in q and el.AutomationId != q["id"]):
                    continue
                r = el.BoundingRectangle
                controls.append({"ref": ref, "depth": depth, "role": el.ControlTypeName, "name": "" if el.IsPassword else el.Name,
                                 "id": el.AutomationId, "enabled": el.IsEnabled, "offscreen": el.IsOffscreen,
                                 "bounds": [r.left, r.top, r.right, r.bottom]})
            elif ref == q.get("ref") or (el.ControlTypeName == q.get("role") and
                   (("id" in q and el.AutomationId == q["id"]) or ("name" in q and el.Name == q["name"]))):
                controls.append(el)
        except COMError:
            continue
    if q["op"] == "native-list":
        return {"window": row, "controls": controls}
    if q["op"] != "native-action" or len(controls) != 1 or not controls[0].IsEnabled:
        raise ValueError("native-action needs one enabled UI Automation element")
    actions = {"invoke": ("InvokePattern","Invoke"), "default": ("LegacyIAccessiblePattern","DoDefaultAction"),
               "select": ("SelectionItemPattern","Select"),
               "toggle": ("TogglePattern","Toggle"), "expand": ("ExpandCollapsePattern","Expand"),
               "collapse": ("ExpandCollapsePattern","Collapse"), "show": ("ScrollItemPattern","ScrollIntoView")}
    pattern, method = actions[q["action"]]
    target = controls[0].GetPattern(getattr(ui.PatternId, pattern))
    if not target:
        raise ValueError("control does not support " + pattern)
    if getattr(target, method)() is False:
        raise ValueError("control rejected " + method)
    return {"window": hwnd, "action": method, "dispatched": True, "verified": False}


def gpu_sample(request, job, engines):
    """Private test job only. Return counters for this process, never a system-wide report."""
    import win32pdh
    pid = request.get("pid")
    if type(pid) is not int or not 0 < pid < 2**32:
        return {"reason": "invalid GPU process"}
    handle = win32api.OpenProcess(0x1000, False, pid)
    try:
        if not win32job.IsProcessInJob(handle, job):
            return {"reason": "GPU process outside this test job"}
        group = "GPU Process Memory"
        _, names = win32pdh.EnumObjectItems(None, None, group, win32pdh.PERF_DETAIL_WIZARD)
        targets = sorted(set(n for n in names if n.lower().startswith(f"pid_{pid}_")))
        if not targets:
            return {"reason": "no process counters on this renderer"}
        query = win32pdh.OpenQuery()
        try:
            fields = {}
            for key in ("Dedicated", "Shared"):
                paths = [win32pdh.MakeCounterPath((None, group, name, None, 0, key + " Usage")) for name in targets]
                fields[key.lower()] = [win32pdh.AddCounter(query, p) for p in paths]
            win32pdh.CollectQueryData(query)
            result = {key: sum(win32pdh.GetFormattedCounterValue(v, win32pdh.PDH_FMT_LARGE)[1] for v in counters)
                      for key, counters in fields.items()}
            try:
                birth = win32process.GetProcessTimes(handle)["CreationTime"]
                engine = engines.sample(pid, birth)
            except Exception as exc:
                engine = {"state": "unavailable", "reason": type(exc).__name__}
            return {**result, "adapters": len(targets), "at": int(time.time() * 1000), "engine": engine}
        finally:
            win32pdh.CloseQuery(query)
    finally:
        win32api.CloseHandle(handle)


def progress_deadline(start, now, stall_limit, command, mode, completed_id=None):
    # Exclude only the mandated idle samples from the total active budget.
    # A completed check is still required every 90 seconds.
    fixed = 120 if (mode == "idle" and command.get("op") == "replay"
                    and command.get("scene") == "center" and not command.get("fault")) else 0
    if (completed_id in ("studio.recovery", "studio.rest") and command.get("op") == "replay"
            and command.get("scene") == "studio" and not command.get("fault")):
        # Keep the same fixed minute through the final receipt. Reverting to
        # the active cap on studio.rest would expire it before reply-1.json.
        fixed = 60
    return min(start + 240 + fixed, now + stall_limit)


def operate(box, output, proc, desktop, job, steps, capture_scope):
    # UIA uses physical screen pixels. GetWindowRect and PrintWindow must agree at 125% DPI too.
    ctypes.windll.user32.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
    def read(file, timeout, replay=None, command=None):
        # A replay is a sequence of assertions. Only a completed check renews
        # its idle budget. Screenshots, hit requests and polling cannot renew it.
        start = next_poll = time.monotonic()
        deadline = start + timeout
        completed = 0
        while not file.is_file():
            if win32event.WaitForSingleObject(proc, 0) == win32con.WAIT_OBJECT_0:
                raise RuntimeError("isolated OS exited before " + file.name)
            now = time.monotonic()
            if now >= deadline:
                detail = ""
                if replay:
                    detail = f" (completed {completed} checks)"
                    try:
                        report = json.loads((folder / "matrix.json").read_text(encoding="utf-8"))
                        check = report["replays"][-1]["checks"][-1]
                        phase = check.get("phase", "running")
                        detail += f" {check['id']} {str(phase)[:220]}"
                    except (OSError, ValueError, KeyError, IndexError, TypeError):
                        pass
                raise TimeoutError(file.name + detail)
            if replay and now >= next_poll:
                next_poll = now + .25
                marker = box / f"progress-{replay}-{completed + 1}.json"
                if marker.is_file():
                    completed_id = None
                    if command.get("scene") == "studio":
                        try:
                            row = json.loads(marker.read_text(encoding="utf-8"))
                            if isinstance(row, dict):
                                completed_id = row.get("id")
                        except (OSError, ValueError):
                            pass  # An unreadable marker cannot grant the idle allowance.
                    completed += 1
                    deadline = progress_deadline(start, now, timeout, command, os.environ.get('AIEYRA_AIDEBUG_CENTER'), completed_id)
            counters = box / "gpu.json"
            if replay and counters.is_file():
                try:
                    sample = json.loads(counters.read_text(encoding="utf-8"))
                    counters.unlink()
                except OSError:
                    pass
                else:
                    try:
                        result = gpu_sample(sample, job, engines)
                    except Exception as exc:
                        result = {"reason": "GPU counters unavailable", "type": type(exc).__name__}
                    answer = box / "gpu-result.tmp"
                    answer.write_text(json.dumps({"seq": sample.get("seq"), "data": result}), encoding="utf-8")
                    answer.replace(box / "gpu-result.json")
            request = box / "hit.json"
            if request.is_file():
                try:
                    point = json.loads(request.read_text(encoding="utf-8"))
                    request.unlink()
                except (FileNotFoundError, PermissionError):
                    # Windows can hold the just-published request briefly.
                    pass
                else:
                    rows = windows(desktop, job)
                    top = {"input": window_at(rows, point["x"], point["y"]),
                           "frontWindow": window_at(rows, point["x"], point["y"], input_only=False)}
                    answer = box / "hit.tmp"
                    answer.write_text(json.dumps(top), encoding="utf-8")
                    answer.replace(box / "hit-result.json")
            time.sleep(.035)
        return json.loads(file.read_text(encoding="utf-8"))

    ready = read(box / "ready.json", 70)
    print(json.dumps({**ready, "output": str(output)}, ensure_ascii=False), flush=True)
    folder = Path(ready["folder"])
    def inputs():
        if steps is not None:
            yield from steps
        else:
            pending = queue.Queue()
            def lines():
                try:
                    for line in sys.stdin:
                        if line.strip():
                            pending.put(line)
                finally:
                    pending.put(None)
            threading.Thread(target=lines, daemon=True).start()
            while True:
                try:
                    line = pending.get(timeout=.5)
                except queue.Empty:
                    if win32event.WaitForSingleObject(proc, 0) == win32con.WAIT_OBJECT_0:
                        raise RuntimeError("isolated OS exited")
                    continue
                if line is None:
                    break
                try:
                    yield json.loads(line)
                except json.JSONDecodeError as e:
                    print(json.dumps({"ok": False, "error": str(e)}), flush=True)
        yield {"op": "end"}

    wire = count = 0
    stop = False
    native_errors = []
    from gpu_intervals import EngineIntervals
    with EngineIntervals() as engines, (output / "trace.jsonl").open("x", encoding="utf-8") as log:
        for q in inputs():
            if stop:
                q = {"op": "end"}
            count += 1
            if not isinstance(q, dict):
                raise ValueError("each UI step must be a JSON object")
            if str(q.get("op", "")).startswith("native-"):
                try:
                    reply = {"ok": True, "value": native(q, desktop, job, folder, count, capture_scope)}
                except Exception as e:
                    reply = {"ok": False, "error": str(e)}
                    native_errors.append(reply)
            else:
                wire += 1
                temp = box / "next.tmp"
                temp.write_text(json.dumps(q, ensure_ascii=False), encoding="utf-8")
                temp.replace(box / f"request-{wire}.json")
                reply = read(box / f"reply-{wire}.json", 90, wire if q.get("op") == "replay" else None, q)
            item = {"seq": count, "command": q, **reply}
            log.write(json.dumps(item, ensure_ascii=False) + "\n")
            log.flush()
            if steps is None:
                print(json.dumps(item, ensure_ascii=False), flush=True)
            else:
                print(json.dumps({"seq": count, "op": q.get("op"), "ok": reply["ok"], "error": reply.get("error")}), flush=True)
                stop = not reply["ok"]
            if q.get("op") == "end":
                break
    return native_errors


if __name__ == "__main__":
    import re
    import win32service

    request = json.load(sys.stdin)
    desktop_name, job_name = request["scope"]
    if not re.fullmatch(r"AieyraSettings[0-9a-f]{32}", desktop_name) or not re.fullmatch(r"AieyraSettingsJob[0-9a-f]{32}", job_name):
        raise ValueError("an isolated UI session is required")
    ctypes.windll.user32.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
    desk = win32service.OpenDesktop(desktop_name, 0, False, win32con.DESKTOP_ENUMERATE | win32con.DESKTOP_READOBJECTS)
    job = win32job.OpenJobObject(win32job.JOB_OBJECT_QUERY, False, job_name)
    try:
        print(json.dumps(native({"op":"native-capture","hwnd":request["hwnd"]}, desk, job, Path(request["folder"]), int(request["seq"]))))
    finally:
        job.Close()
        desk.CloseDesktop()
