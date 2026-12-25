"""Read pixels of the existing frontend, without showing or activating a window."""
import ctypes
import io
import json
import sys
import time
import struct

import win32api
import win32con
import win32gui as gui
import win32process
from PIL import Image


def capture(pid, handles, file):
    ctypes.windll.user32.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
    deadline = time.monotonic() + 3
    while gui.GetForegroundWindow() not in handles and time.monotonic() < deadline:
        time.sleep(.1)
    target = gui.GetForegroundWindow()

    def region():
        if target not in handles or gui.GetForegroundWindow() != target or win32process.GetWindowThreadProcessId(target)[1] != pid:
            raise ValueError("研发窗口不在前台，未截取其他应用。")
        if not gui.IsWindowVisible(target) or gui.IsIconic(target):
            raise ValueError("研发窗口已隐藏或最小化。")
        _, _, w, h = gui.GetClientRect(target)
        x, y = gui.ClientToScreen(target, (0, 0))
        if w < 1 or h < 1 or w * h > 24000000:
            raise ValueError("窗口没有可采集的有效区域。")
        rect = (x, y, x + w, y + h)
        if not any(l <= x and t <= y and r >= x + w and b >= y + h for _, _, (l,t,r,b) in win32api.EnumDisplayMonitors()):
            raise ValueError("窗口跨屏或超出屏幕，无法确认完整画面。")
        ahead = gui.GetWindow(target, win32con.GW_HWNDPREV)
        while ahead:
            if gui.IsWindowVisible(ahead) and not gui.IsIconic(ahead):
                l,t,r,b = gui.GetWindowRect(ahead)
                if x < r and l < x+w and y < b and t < y+h and ahead not in handles:
                    cloaked = ctypes.c_int()
                    ok = ctypes.windll.dwmapi.DwmGetWindowAttribute(ctypes.c_void_p(ahead), 14, ctypes.byref(cloaked), 4)
                    if ok or not cloaked.value:
                        raise ValueError("窗口上方有未登记的遮挡，未保存截图。")
            ahead = gui.GetWindow(ahead, win32con.GW_HWNDPREV)
        return rect

    x,y,r,b = rect = region()
    w,h = r-x,b-y
    raw = gui.GetDC(0)
    dest = gui.CreateCompatibleDC(raw)
    bitmap = gui.CreateCompatibleBitmap(raw, w, h)
    try:
        old = gui.SelectObject(dest, bitmap)
        try:
            if not ctypes.windll.gdi32.BitBlt(ctypes.c_void_p(dest),0,0,w,h,ctypes.c_void_p(raw),x,y,win32con.SRCCOPY | 0x40000000):
                raise ValueError("无法取得当前桌面像素。")
        finally:
            gui.SelectObject(dest, old)
        header = ctypes.create_string_buffer(struct.pack("<IiiHHIIiiII",40,w,-h,1,32,0,0,0,0,0,0))
        pixels = ctypes.create_string_buffer(w*h*4)
        if ctypes.windll.gdi32.GetDIBits(ctypes.c_void_p(raw),ctypes.c_void_p(int(bitmap)),0,h,pixels,header,0) != h:
            raise ValueError("桌面像素不完整。")
    finally:
        gui.DeleteObject(bitmap)
        gui.DeleteDC(dest)
        gui.ReleaseDC(0,raw)
    if region() != rect:
        raise ValueError("采集期间窗口位置发生变化。")
    image = Image.frombytes("RGB",(w,h),pixels.raw,"raw","BGRX",0,1)
    data = io.BytesIO()
    image.save(data,format="PNG")
    with open(file,"xb") as f:
        f.write(data.getvalue())
    return {"handle":str(target),"pid":pid,"bounds":rect,"width":w,"height":h}


if __name__ == "__main__":
    try:
        print(json.dumps(capture(int(sys.argv[1]), set(map(int,sys.argv[2].split(","))),sys.argv[3])))
    except Exception as exc:
        sys.exit(str(exc))
