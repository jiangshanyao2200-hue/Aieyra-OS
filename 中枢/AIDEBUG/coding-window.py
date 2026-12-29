"""AIDEBUG interactive. Print only the isolated OS client, including its native chat layer."""
import ctypes
import os
import re
import time
import sys
import win32con
import win32gui as gui
import win32process

def capture(pid, output, desktop=None, stream=False):
    user = ctypes.windll.user32
    user.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
    def valid(w):
        return (gui.IsWindow(w) and gui.IsWindowVisible(w) and not gui.IsIconic(w)
                and win32process.GetWindowThreadProcessId(w)[1] == pid
                and gui.GetClassName(w).startswith("Chrome_WidgetWin")
                and gui.GetWindowText(w).startswith("Aieyra OS"))
    windows = []
    if desktop is None:
        gui.EnumWindows(lambda w, _: windows.append(w) if valid(w) else None, None)
    else:
        import win32service
        if not re.fullmatch(r'AieyraAgentSandbox[a-f0-9]{12}', desktop):
            raise ValueError("仅允许 AIDEBUG 自建隔离桌面")
        # DESKTOP_READOBJECTS | DESKTOP_ENUMERATE. Never switch the input desktop.
        desk = win32service.OpenDesktop(desktop, 0, False, 0x41)
        # Bind only this short-lived capture thread. Windows closes the handle on process exit.
        desk.SetThreadDesktop()
        windows.extend(w for w in desk.EnumDesktopWindows() if valid(w))
    if len(windows) != 1:
        raise ValueError("联测主窗已隐藏或目标不唯一")
    import win32ui
    from PIL import Image
    w = int(windows[0])
    if not stream:
        with open(output, "xb") as target:
            frame(w, valid, user, win32ui, Image).save(target, format="PNG", compress_level=3)
        return
    if not desktop:
        raise ValueError("实况仅允许隔离桌面")
    until = time.monotonic() + 1800
    temp = output + "." + str(os.getpid()) + ".tmp"
    request = output + ".sample"
    while valid(w) and time.monotonic() < until:
        started = time.monotonic()
        try:
            picture = frame(w, valid, user, win32ui, Image)
            # A full resolution checkpoint shares this frame. Never make a second
            # PrintWindow call or start another Python interpreter for a checkpoint.
            if os.path.isfile(request):
                with open(request, "r", encoding="ascii") as marker:
                    number = marker.read(5)
                if not re.fullmatch(r"[0-9]{3}", number):
                    raise ValueError("帧编号无效")
                dest = os.path.join(os.path.dirname(output), number + ".png")
                picture.save(temp, format="PNG", compress_level=2)
                os.rename(temp, dest)
                os.unlink(request)
            picture.thumbnail((1280, 800), Image.Resampling.BILINEAR)
            picture.save(temp, format="JPEG", quality=88)
            os.replace(temp, output)
        except PermissionError:
            continue
        finally:
            if os.path.exists(temp):
                os.unlink(temp)
            time.sleep(max(.025, .16 - (time.monotonic() - started)))

def frame(w, valid, user, win32ui, Image):
    _, _, width, height = gui.GetClientRect(w)
    if not 0 < width * height <= 16777216:
        raise ValueError("窗口大小不可用")
    raw = gui.GetDC(w)
    screen = win32ui.CreateDCFromHandle(raw)
    dc = screen.CreateCompatibleDC()
    bmp = win32ui.CreateBitmap()
    bmp.CreateCompatibleBitmap(screen, width, height)
    prev = dc.SelectObject(bmp)
    try:
        # PW_CLIENTONLY | PW_RENDERFULLCONTENT, never BitBlt the global desktop.
        if not user.PrintWindow(ctypes.c_void_p(w), ctypes.c_void_p(dc.GetSafeHdc()), 3):
            raise ValueError("窗口未呈现")
        image = Image.frombytes("RGB", (width, height), bmp.GetBitmapBits(True), "raw", "BGRX", 0, 1)
    finally:
        dc.SelectObject(prev)
        dc.DeleteDC()
        screen.DeleteDC()
        gui.ReleaseDC(w, raw)
        gui.DeleteObject(bmp.GetHandle())
    if not valid(w) or gui.GetClientRect(w)[2:] != (width, height):
        raise ValueError("取帧时窗口或尺寸已改变")
    return image

if __name__ == "__main__":
    capture(int(sys.argv[1]), sys.argv[2], *sys.argv[3:4], stream=sys.argv[4:]==['--stream'])
