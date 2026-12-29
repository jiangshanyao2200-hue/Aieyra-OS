"""Local, non-activating AIDEBUG viewer for private desktop frames."""
import json
import os
import re
import sys
import time
from pathlib import Path
import ctypes
import tempfile
import hashlib
import tkinter as tk
from PIL import Image, ImageTk
import win32api
import win32con as wc
import win32gui as gui
import win32process

ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
base = Path(sys.argv[1]).resolve(strict=True)
data = base / 'viewer.json'
registry=None
if sys.argv[2:]==['--follow']:
    folder=base
    base=folder.parent
    registry=Path(tempfile.gettempdir())/('aieyra-coding-monitor-'+hashlib.sha256(str(base).casefold().encode('utf8')).hexdigest()[:16]+'.json')
    data=folder/'viewer.json'
    previous=False
    try:
        record=json.loads(registry.read_text(encoding='utf8'))
        last=(base/record['folder']).resolve(strict=True)
        if last.parent!=base:
            raise ValueError('old session')
        pid,w=map(int,(last/'viewer-pid.txt').read_text().split())
        previous=gui.IsWindow(w) and win32process.GetWindowThreadProcessId(w)[1]==pid and '双人联调观察窗' in gui.GetWindowText(w)
    except (OSError, ValueError, KeyError, TypeError):
        pass
    config={'folder':folder.name,'mode':'live','name':'Coding · Mira × Aria'}
    if previous:
        (last/'viewer.json').write_text(json.dumps(config),encoding='utf8')
        sys.exit(0)
    data.write_text(json.dumps(config),encoding='utf8')
root = tk.Tk()
root.withdraw()
root.title('Aieyra OS   ·   Coding   /   双人联调观察窗')
root.configure(bg='#101e2c')
area = win32api.GetMonitorInfo(win32api.MonitorFromPoint((0, 0)))['Work']
left, top, right, bottom = area
width = min(1190, max(570, int((right-left)*.58)), max(570, int((bottom-top-134)*1.77)))
height = min(bottom-top-56, int(width*.564)+91)
root.geometry(f'{width}x{height}+{right-width-24}+{top+50}')
root.minsize(570,365)
root.update_idletasks()
hwnd = gui.GetParent(root.winfo_id()) or root.winfo_id()
gui.SetWindowLong(hwnd,wc.GWL_EXSTYLE,gui.GetWindowLong(hwnd,wc.GWL_EXSTYLE)|0x08000000)
status = tk.StringVar()
footer = tk.Frame(root,bg='#101e2c')
footer.pack(side='bottom',fill='x',padx=10,pady=8)
tk.Label(root,textvariable=status,bg='#101e2c',fg='#9eead8',anchor='w',font=('Microsoft YaHei UI',11,'bold')).pack(fill='x',padx=15,pady=6)
canvas = tk.Label(root,bg='#081421',bd=0)
canvas.pack(expand=True,fill='both')
def paint(*_):
    if not original:return
    w,h=canvas.winfo_width(),canvas.winfo_height()
    if min(w,h)<10:return
    scale=min(w/original.width,h/original.height)
    resized=original.resize((int(original.width*scale),int(original.height*scale)),Image.Resampling.BILINEAR)
    canvas.pic=ImageTk.PhotoImage(resized)
    canvas.configure(image=canvas.pic)
def button(name,command):
    x=tk.Button(footer,text=name,command=command,relief='flat',font=('Microsoft YaHei UI',10),bg='#223b50',fg='#eff8ff',
                activebackground='#365369',activeforeground='white',padx=10,pady=2,takefocus=0,cursor='hand2')
    x.pack(side='left',padx=3)
    return x
def setmode(which,step=None):
    global mode,index,next_at,loaded
    mode=which
    if step is not None:index=step
    loaded=None
    next_at=time.monotonic()+3.8
    pause['text']='暂停' if mode=='play' else '播放'
def toggle():
    setmode('pause' if mode=='play' else 'play',0 if index>=len(rows)-1 else index)
def expand(_=None):root.state('normal' if root.state()=='zoomed' else 'zoomed')
button('回看',lambda:setmode('play',0))
button('上一帧',lambda:setmode('pause',index-1))
pause=button('暂停',toggle)
button('下一帧',lambda:setmode('pause',index+1))
button('跟随现场',lambda:setmode('live'))
button('放大 / 还原',expand)
pinned=True
def pin():
    global pinned
    pinned=not pinned
    gui.SetWindowPos(hwnd,wc.HWND_TOPMOST if pinned else wc.HWND_NOTOPMOST,0,0,0,0,
                     wc.SWP_NOMOVE|wc.SWP_NOSIZE|wc.SWP_NOACTIVATE)
    pin_button['text']='取消置顶' if pinned else '置顶'
pin_button=button('取消置顶',pin)
tk.Button(footer,text='关闭',command=root.destroy,relief='flat',font=('Microsoft YaHei UI',10),bg='#243041',fg='white',padx=10).pack(side='right')
canvas.bind('<Double-Button-1>',expand)
canvas.bind('<Configure>',paint)
loaded=original=None
rows=[];index=0;config={};mode='play';next_at=0
def load(file):return json.loads(file.read_text(encoding='utf-8-sig'))
# Automatic observers should not survive an unattended run. An explicit
# playback or pause belongs to its reader and is never timed out.
def follow_poll(auto,following,done,hidden,now,ended):
    if not auto or not following:
        return None,260,False
    if not done:
        return None,800 if hidden else 100,False
    since=ended if ended is not None else now
    return since,1000,now-since>=(8 if hidden else 60)

ended=None
def tick():
    global config,loaded,index,original,rows,next_at,ended
    delay=1000
    close=False
    try:
        cfg=load(data)
        if cfg!=config:
            config=cfg
            ended=None
            setmode(cfg.get('mode','play'),0)
        folder=(base/config['folder']).resolve(strict=True)
        if folder.parent!=base:raise ValueError('root')
        run=load(folder/'run.json')
        if not run.get('isolated') or run.get('mode')!='interactive':raise ValueError('isolated only')
        hidden=bool(gui.IsIconic(hwnd))
        done=bool(run.get('finished'))
        if registry and mode=='live' and not done and run.get('ready') and run.get('host'):
            live=folder/'live.jpg'
            if not live.exists() or time.time()-live.stat().st_mtime>10:
                done=run['host'] not in win32process.EnumProcesses()
        before=ended
        ended,delay,close=follow_poll(bool(registry),mode=='live',done,hidden,time.monotonic(),ended)
        if ended is not None and before is None and pinned:
            pin()
        if close or (hidden and registry and mode=='live'):
            return
        file=folder/'frames.json'
        frames=load(file) if file.exists() else []
        picks=config.get('picks',[]) if mode=='play' else []
        rows=[f for f in frames if not picks or f['file'] in picks]
        live=folder/'live.jpg'
        streaming=mode=='live' and not run.get('finished') and live.is_file() and time.time()-live.stat().st_mtime<3
        if not rows and not streaming:
            status.set('正在启动独立桌面，等待 Aieyra OS 首帧…')
            return
        now=time.monotonic()
        if mode=='live':index=max(0,len(rows)-1)
        if mode=='play' and now>=next_at:
            index=(index+1)%len(rows)
            next_at=now+float(config.get('delay',3))
        index=min(max(index,0),max(0,len(rows)-1))
        row=rows[index] if rows else {}
        name=row.get('file','')
        if not streaming and not re.fullmatch(r'[a-zA-Z0-9_-]+\.png',name):return
        target=live if streaming else folder/name
        token=(target,target.stat().st_mtime_ns)
        if loaded!=token:
            with Image.open(target) as img:original=img.convert('RGB')
            paint();loaded=token
        b=row.get('board',{})
        label='实况' if streaming else '跟随' if mode=='live' and not run.get('finished') else '回放'
        if done and mode=='live':
            label='已结束，点击回看'
            if ended is not None:label+=f' · {max(0,60-int(time.monotonic()-ended))} 秒后关闭'
        stage='启动 OS' if row.get('view')=='home' else '对话展开' if b.get('expanded') else '双人画布'
        detail=''
        if stage=='双人画布':
            if b.get('standby'):
                stage='双人待命'
            elif b.get('mapped'):
                details=b.get('layout') or {}
                blocks=[str(b.get('drawnFiles',0))+' 个节点']
                if 'dependencies' in details:
                    blocks.append(str(details['dependencies'])+' 条依赖')
                if b.get('receipts'):
                    blocks.append(str(b['receipts'])+' 条记录')
                detail='    ·    '+'    '.join(blocks)
        sec=int(row.get('ms',0)/1000)
        status.set(f'{label}    /    {config.get("name","Coding")}    ·    {stage}    ·    {sec//60:02d}:{sec%60:02d}    ·    {index+1} / {len(rows)}{detail}')
    except (OSError,ValueError,KeyError,IndexError):pass
    finally:
        if close:
            root.destroy()
        else:
            root.after(delay,tick)
root.update_idletasks()
root.deiconify()
gui.SetWindowPos(hwnd,wc.HWND_TOPMOST,0,0,0,0,wc.SWP_NOMOVE|wc.SWP_NOSIZE|wc.SWP_NOACTIVATE|wc.SWP_SHOWWINDOW)
(data.parent/'viewer-pid.txt').write_text(f'{os.getpid()} {hwnd}',encoding='ascii')
if registry:
    registry.write_text(json.dumps({'folder':data.parent.name}),encoding='utf8')
tick()
root.mainloop()
try:
    pidfile=data.parent/'viewer-pid.txt'
    if pidfile.read_text(encoding='ascii')==f'{os.getpid()} {hwnd}':
        pidfile.unlink()
except OSError:
    pass
if registry:
    try:
        if json.loads(registry.read_text(encoding='utf8')).get('folder')==data.parent.name:
            registry.unlink()
    except (OSError,ValueError):
        pass
