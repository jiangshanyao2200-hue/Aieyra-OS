"""Read-only Win32 check of the parent replay's own isolated BrowserWindow."""
import ctypes
import json
import os
import sys

import win32api
import win32con
import win32gui
import win32process


def measure(hwnd, points):
    if (not os.environ.get("AIEYRA_CONTROLS_PART") or
            win32process.GetWindowThreadProcessId(hwnd)[1] != os.getppid()):
        raise ValueError("probe_parent_required")
    user = ctypes.windll.user32
    user.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
    scale = user.GetDpiForWindow(hwnd) / 96
    result = {}
    for name, (x, y) in points.items():
        point = win32gui.ClientToScreen(hwnd, (round(x * scale), round(y * scale)))
        where = win32api.MAKELONG(point[0] & 65535, point[1] & 65535)
        result[name] = win32gui.SendMessageTimeout(
            hwnd, win32con.WM_NCHITTEST, 0, where, win32con.SMTO_ABORTIFHUNG, 500)[1]
    response = {"scale": scale, "hits": result}
    if result != {"gap": 2, "usage": 1, "close": 1}:
        segments = []
        for x in range(8, round(win32gui.GetClientRect(hwnd)[2] / scale) - 8, 12):
            p = win32gui.ClientToScreen(hwnd, (round(x*scale), round(points['gap'][1]*scale)))
            lp = win32api.MAKELONG(p[0] & 65535, p[1] & 65535)
            hit = win32gui.SendMessageTimeout(hwnd, win32con.WM_NCHITTEST, 0, lp, 2, 300)[1]
            if segments and segments[-1][-1] == hit:
                segments[-1][1] = x
            else:
                segments.append([x, x, hit])
        response['segments'] = segments
    return response


if __name__ == "__main__":
    print(json.dumps(measure(int(sys.argv[1]), json.loads(sys.argv[2]))))
