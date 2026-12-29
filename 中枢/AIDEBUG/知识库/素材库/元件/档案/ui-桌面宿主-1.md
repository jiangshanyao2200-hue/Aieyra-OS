# 界面 · 桌面宿主

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## browser.cjs

`核心/OS/Client/Desktop/host/browser.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
64.37　创建或交互 group.container.setBounds　{x:0,y:bar,width,height:contentHeight}
65.4　创建或交互 group.shellView.setBounds　{x:0,y:0,width,height:contentHeight}
70.170　动态状态 group.onSurface　!!(active&&!projected)
81.4　创建或交互 group.container.setBounds　target
82.28　创建或交互 group.shellView.setBounds　{x:0,y:0,width:target.width,height:target.height}
87.72　创建或交互 container.setBounds　{x:0,y:0,width:fp.width,height:fp.height+96}
88.19　创建或交互 WebContentsView　{webPreferences:{preload:path.join(__dirname,'../src/browser-shell-preload.cjs'),nodeIntegration:false,contextIsolation:true,sa…
89.70　创建或交互 shellView.webContents.setWindowOpenHandler　()=>({action:'deny'})
96.79　创建或交互 shellView.setBounds　{x:0,y:0,width:fp.width,height:fp.height+96}
144.13　创建或交互 BrowserWindow　{width,height,minWidth,minHeight,useContentSize:true,show:false,focusable:!offscreen&&!displayDebug,backgroundColor:'#08090b',t…
145.6　创建或交互 portal.webContents.setWindowOpenHandler　()=>({action:'deny'})
```

## center-diagnostics.cjs

`核心/OS/Client/Desktop/host/center-diagnostics.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
5.14　创建或交互 document.querySelector　'#hub-view .hub-stage'
```

## chat-browser.cjs

`核心/OS/Client/Desktop/host/chat-browser.cjs`

产品与共享层 · 原清单未列入

```text
110.13　创建或交互 BrowserWindow　{show:false,width:1024,height:640,webPreferences:{session:ses,sandbox:true,nodeIntegration:false,contextIsolation:true,offscree…
111.59　创建或交互 contents.setWindowOpenHandler　()=>({action:'deny'})
128.3　创建或交互 signal?.addEventListener　'abort'
147.33　创建或交互 document.querySelectorAll　'a[href],button,input,textarea,select,[role=button]'
```

## cockpit-actions.cjs

`核心/OS/Client/Desktop/host/cockpit-actions.cjs`

产品与共享层 · 原清单未列入 · 直接引用 replays.cjs、main.cjs

```text
72.17　创建或交互 document.getElementById　id
74.43　创建或交互 canvas.querySelector　'.iris-chat-layer'
76.19　创建或交互 document.querySelectorAll　'#conversation-content .chat-entry'
89.24　创建或交互 document.querySelectorAll　'#conversation .aieyra-t-row,#conversation .turn-tool-round'
90.27　创建或交互 n.querySelector　'.aieyra-t-row'
102.79　创建或交互 item.querySelector　'.chat-text'
103.79　创建或交互 answer.querySelector　'.chat-text'
110.21　创建或交互 code.querySelectorAll　'.map-file[data-file]'
112.21　创建或交互 code.querySelector　'.code-viewport'
114.17　创建或交互 code.querySelector　'.flow-list[data-role="'+role+'"]'
115.19　创建或交互 code.querySelector　'.map-step[data-author="'+role+'"]'
121.21　创建或交互 list.querySelectorAll　'.flow-entry'
135.36　创建或交互 code.querySelectorAll　selector
136.20　创建或交互 code.querySelector　'.map-file[data-selected]'
138.17　创建或交互 code.querySelector　'.flow-list[data-role="'+role+'"]'
141.17　创建或交互 list.querySelectorAll　'.flow-entry[data-verified][data-linked]'
146.63　创建或交互 code.querySelectorAll　'.map-direct > .map-edge'
153.53　创建或交互 code.querySelector　'.map-network .map-project'
154.8　创建或交互 code.querySelector　'.code-projects,.code-chooser,.code-read-source,.map-network button'
155.17　创建或交互 code.querySelectorAll　'.map-step[data-author]'
156.21　创建或交互 code.querySelectorAll　'.map-agent-avatar'
157.16　创建或交互 code.querySelector　'.code-viewport[data-overlay]'
158.21　创建或交互 code.querySelector　'.map-network[data-standby] .map-project .map-link-mark svg'
159.14　创建或交互 code.querySelector　'.map-network[data-standby] .map-name h2'
159.79　创建或交互 code.querySelector　'.map-connect'
161.17　创建或交互 code.querySelectorAll　'.map-file'
162.20　创建或交互 code.querySelectorAll　'.flow-entry'
164.22　创建或交互 code.querySelector　'.map-step[data-author="executor"][data-proposal]'
165.18　创建或交互 code.querySelector　'.code-desk'
166.17　创建或交互 code.querySelector　'.desk-editor .cm-editor'
166.76　创建或交互 code.querySelector　'.desk-diff .desk-change.next'
167.30　创建或交互 iris.querySelector　'.ws-artist-text'
169.23　创建或交互 iris.querySelector　'.ws-artist'
169.64　创建或交互 iris.querySelector　'.ws-artist-text'
170.21　创建或交互 iris.querySelectorAll　'.ws-answer'
172.51　创建或交互 assistant?.querySelector　'.chat-text'
183.14　创建或交互 byId('code-module-view')?.querySelector　'.code-viewport[data-overlay]'
184.14　创建或交互 view?.querySelector　'.map-file[data-focus]'
185.20　创建或交互 node.querySelectorAll　'.map-checks i'
185.71　创建或交互 document.querySelector　'dialog:modal'
198.67　创建或交互 iris.querySelector　key
200.115　创建或交互 document.querySelector　key
208.33　创建或交互 document.querySelector　'dialog:modal'
221.25　创建或交互 iris.querySelector　'.ws-primary'
223.68　创建或交互 iris.querySelector　'.ws-artist'
225.7　创建或交互 document.querySelector　'dialog:modal'
```

## code-documents.cjs

`核心/OS/Client/Desktop/host/code-documents.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
81.26　创建或交互 dialog.showMessageBox　owner
```

## community.cjs

`核心/OS/Client/Desktop/host/community.cjs`

产品与共享层 · 原清单未列入 · 直接引用 gallery-pages.cjs、main.cjs、official-account.cjs、update-probe.cjs

```text
27.4　创建或交互 signal.addEventListener　'abort'
222.4　创建或交互 binding.controller.signal.addEventListener　'abort'
365.63　创建或交互 signal.addEventListener　'abort'
387.34　创建或交互 abort.addEventListener　'abort'
387.85　创建或交互 bodySignal.addEventListener　'abort'
451.4　创建或交互 signal.addEventListener　'abort'
519.34　动态状态 attempt.id　value.pairing_id
```

## desk-park.cjs

`核心/OS/Client/Desktop/host/desk-park.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
30.32　创建或交互 host.setBounds　from
37.5　创建或交互 host.setBounds　Object.fromEntries(['x','y','width','height'].map(n=>[n,Math.round(from[n]+(to[n]-from[n])*k)]))
```

## desktop-tools.cjs

`核心/OS/Client/Desktop/host/desktop-tools.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
116.199　创建或交互 require("electron").dialog.showMessageBox　options
```

## dock-surfaces.cjs

`核心/OS/Client/Desktop/host/dock-surfaces.cjs`

产品与共享层 · 原清单未列入 · 直接引用 canvas-windows.cjs、center-diagnostics.cjs、cockpit-actions.cjs、main.cjs

```text
36.5　创建或交互 document.querySelector　'#surface'
36.69　创建或交互 document.querySelector　'#demo-bar'
37.14　创建或交互 document.querySelectorAll　'#nodes .seat[data-program="link"][data-seat="program:link"]'
39.28　创建或交互 seat.querySelector　'.seat-state-label'
```

## dockable-view.cjs

`核心/OS/Client/Desktop/host/dockable-view.cjs`

产品与共享层 · 原清单未列入 · 直接引用 program-switch.cjs、extensions.cjs

```text
21.13　创建或交互 electron.WebContentsView　{webPreferences:options.webPreferences}
41.3　创建或交互 this.view.setBounds　this.host?{x:0,y:bar,width:Math.max(1,width),height:Math.max(1,height-bar)}:attached
60.15　创建或交互 this.electron.BrowserWindow　{...this.options,...minimumSize,webPreferences:{...shellPreferences,preload:this.shellPreload||this.options.webPreferences.prel…
67.4　创建或交互 host.webContents.setWindowOpenHandler　()=>({action:'deny'})
105.40　创建或交互 this.host.setBounds　bounds
```

## edition.cjs

`核心/OS/Client/Desktop/host/edition.cjs`

产品与共享层 · 原清单未列入 · 直接引用 hub.mjs、module-ledger.mjs、program-agent-inventory.mjs、module-check.mjs、main.cjs 等 7 处

```text
267.62　标记 b
```

## extension-preload.cjs

`核心/OS/Client/Desktop/host/extension-preload.cjs`

产品与共享层 · 原清单未列入

```text
16.62　创建或交互 document.querySelector　'dialog:modal'
19.2　创建或交互 window.addEventListener　'DOMContentLoaded'
19.66　创建或交互 window.addEventListener　'pageshow'
20.2　创建或交互 window.addEventListener　'pagehide'
43.1　创建或交互 window.addEventListener　'dragover'
44.1　创建或交互 window.addEventListener　'drop'
```

## extension-settings.cjs

`核心/OS/Client/Desktop/host/extension-settings.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
29.23　创建或交互 dialog.showOpenDialog　parent
```

## extensions.cjs

`核心/OS/Client/Desktop/host/extensions.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
130.53　创建或交互 record.window.setBounds　bounds
172.186　创建或交互 BrowserWindow　windowOptions
182.3　创建或交互 window.webContents.setWindowOpenHandler　()=>({action:'deny'})
237.4　创建或交互 record.window.setBounds　record.layout.bounds
251.159　创建或交互 record.window.setBounds　after
360.97　创建或交互 record.window.setBounds　fit({...previous,x:Math.round(args.x-previous.width/2),y:Math.round(args.y-30)},area({x:args.x,y:args.y,width:1,height:1}))
811.15　创建或交互 document.getElementById　'status-anchor'
821.17　创建或交互 document.getElementById　'onboarding'
852.3　创建或交互 document.addEventListener　cancelEvent
```

## eyra-presence.cjs

`核心/OS/Client/Desktop/host/eyra-presence.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
49.4　动态状态 entry.onClosed　()=>{if(suppressed===win)suppressed=null;for(const callback of [...entry.callbacks])callback(true);}
70.23　创建或交互 WebContentsView　{webPreferences:{preload:path.join(__dirname,'eyra-presence-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:fa…
71.5　创建或交互 s.view.webContents.setWindowOpenHandler　()=>({action:'deny'})
79.29　创建或交互 s.view.setBounds　geometry.bounds
86.124　创建或交互 s.view.setBounds　{...s.baseBounds,x:s.baseBounds.x+x}
```

## file-drop-preload.cjs

`核心/OS/Client/Desktop/host/file-drop-preload.cjs`

产品与共享层 · 原清单未列入

```text
16.62　创建或交互 document.querySelector　'dialog:modal'
19.2　创建或交互 window.addEventListener　'DOMContentLoaded'
19.66　创建或交互 window.addEventListener　'pageshow'
20.2　创建或交互 window.addEventListener　'pagehide'
24.1　创建或交互 window.addEventListener　'dragover'
25.1　创建或交互 window.addEventListener　'drop'
49.14　创建或交互 document.createElement　'p'
49.73　创建或交互 hint.setAttribute　'role'
49.108　动态状态 hint.style.cssText　'position:fixed;top:20px;left:10%;right:10%;z-index:2147483647;padding:16px;background:#171d26;color:#eef4fa;border-radius:14px…
```

## folded-overlay.cjs

`核心/OS/Client/Desktop/host/folded-overlay.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs、program-agent-overlay.cjs

```text
106.23　创建或交互 view.setBounds　bounds
128.8　创建或交互 electron.WebContentsView　{webPreferences:{preload:path.join(__dirname,'folded-preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,bac…
131.3　创建或交互 view.webContents.setWindowOpenHandler　()=>({action:'deny'})
273.3　创建或交互 view.setBounds　bounds
284.53　创建或交互 view.setBounds　bounds
```

## folded-preload.cjs

`核心/OS/Client/Desktop/host/folded-preload.cjs`

产品与共享层 · 原清单未列入

```text
19.2　创建或交互 window.addEventListener　'pointermove'
20.2　创建或交互 window.addEventListener　'pointerout'
21.2　创建或交互 window.addEventListener　'blur'
30.3　动态状态 document.documentElement.inert　true
34.31　动态状态 document.documentElement.inert　retiringInput.inert
48.1　创建或交互 window.addEventListener　'dragover'
49.1　创建或交互 window.addEventListener　'drop'
87.14　创建或交互 document.createElement　'p'
87.73　创建或交互 hint.setAttribute　'role'
87.108　动态状态 hint.style.cssText　'position:fixed;top:20px;left:10%;right:10%;z-index:2147483647;padding:16px;background:#171d26;color:#eef4fa;border-radius:14px…
```

## iris-workbench.cjs

`核心/OS/Client/Desktop/host/iris-workbench.cjs`

产品与共享层 · 原清单未列入 · 直接引用 official-account.cjs

```text
101.3　创建或交互 signal.addEventListener　'abort'
```

## live-diagnostics.cjs

`核心/OS/Client/Desktop/host/live-diagnostics.cjs`

产品与共享层 · 原清单未列入 · 直接引用 replays.cjs、main.cjs

```text
164.24　创建或交互 document.querySelector　'#dock-home'
164.63　创建或交互 document.body.classList.contains　'settings-extension'
164.167　创建或交互 document.querySelector　'#dock-home[data-preview-tooltip]'
166.6　创建或交互 document.getElementById　'dock-home'
167.15　创建或交互 document.getElementById　'dock-home'
167.58　创建或交互 document.getElementById　'dock-workspace'
168.75　创建或交互 document.body.classList.contains　'module-container'
168.130　创建或交互 document.querySelector　'dialog:modal'
175.20　创建或交互 dock.querySelectorAll　'button[data-module-state]:not(#dock-sessions)'
178.32　创建或交互 document.getElementById　'dock-sessions'
188.17　创建或交互 document.querySelector　'#workspace-module-view .canvas-surface'
194.16　创建或交互 document.querySelectorAll　'dialog[open],:popover-open'
195.17　创建或交互 document.querySelectorAll　'[aria-selected=true],[aria-current=page]'
197.65　创建或交互 document.querySelector　'#tip img'
198.16　创建或交互 document.querySelectorAll　'#dock-home,#dock-code,#dock-workspace,#api-bubble,#dock-hub,#account-status'
```

## main.cjs

`核心/OS/Client/Desktop/host/main.cjs`

产品与共享层 · 原清单未列入

```text
228.22　创建或交互 dialog.showOpenDialog　workspaceOwner()
233.22　创建或交互 dialog.showOpenDialog　workspaceOwner()
249.49　创建或交互 dialog.showOpenDialog　extensions.window('coding')?.host||win
347.5　创建或交互 contents.setWindowOpenHandler　()=>({action:'deny'})
635.3　创建或交互 preview.webContents.setWindowOpenHandler　({url})=>{openExternalLimited(url);return {action:'deny'};}
700.11　创建或交互 BrowserWindow　{ width: Math.max(minWidth,startWidth), height: Math.max(minHeight,Math.round(startWidth*9/16)), ...placement?.bounds, minWidth…
1160.61　创建或交互 dialog.showOpenDialog　owner
1293.5　创建或交互 win.webContents.setWindowOpenHandler　() => ({ action: 'deny' })
1361.21　创建或交互 dialog.showOpenDialog　extensions.window('servers')?.host||win
1801.26　创建或交互 dialog.showOpenDialog　win
1838.28　创建或交互 dialog.showOpenDialog　win
1846.28　创建或交互 dialog.showOpenDialog　owner
1923.96　创建或交互 dialog.showOpenDialog　win
1926.28　创建或交互 dialog.showOpenDialog　win
1932.23　创建或交互 dialog.showOpenDialog　win
1979.28　创建或交互 dialog.showOpenDialog　owner
1988.32　创建或交互 dialog.showMessageBox　owner
2124.28　创建或交互 dialog.showOpenDialog　win
```

## module-drag-preload.cjs

`核心/OS/Client/Desktop/host/module-drag-preload.cjs`

产品与共享层 · 原清单未列入

```text
6.11　创建或交互 document.body.classList.add　'drop'
7.13　创建或交互 document.querySelector　'img'
11.3　创建或交互 document.body.classList.toggle　'reduced'
12.3　创建或交互 icon.classList.toggle　'face'
16.2　创建或交互 document.body.style.setProperty　'--reveal'
17.2　创建或交互 document.body.classList.toggle　'detached'
18.2　创建或交互 icon.style.setProperty　'--scale'
19.2　创建或交互 icon.classList.toggle　'ready'
```

## module-drag-preview.cjs

`核心/OS/Client/Desktop/host/module-drag-preview.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
56.17　创建或交互 electron.BrowserWindow　{parent:win,width:edge,height:edge,frame:false,transparent:true,hasShadow:false,focusable:false,skipTaskbar:true,resizable:fals…
60.4　创建或交互 target.webContents.setWindowOpenHandler　()=>({action:'deny'})
66.16　样式 <!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src … style-src 'unsafe-inline'"><style> html,body
68.5　样式 body
68.42　变量 --reveal　0
69.5　样式 body::before,body::after
70.5　样式 body::before
71.5　样式 body::after
72.5　样式 body.detached::before
73.5　样式 img
74.5　样式 img.face
75.5　样式 img.ready
76.5　条件或定义 @keyframes detach-ready
76.29　样式 0%
76.46　样式 55%
76.66　样式 100%
77.5　样式 img.ready
78.5　样式 body.drop
79.5　条件或定义 @keyframes land
79.21　样式 to
80.5　样式 body.reduced img,body.reduced::after,body.reduced::before
81.5　样式 body.reduced img.ready
82.5　条件或定义 @media(prefers-reduced-motion:reduce)
82.43　样式 img,img.ready,body.drop,body::before,body::after
83.12　标记 body
83.18　标记 img
```

## module-window.cjs

`核心/OS/Client/Desktop/host/module-window.cjs`

产品与共享层 · 原清单未列入 · 直接引用 browser.cjs、desk-park.cjs、dockable-view.cjs、extensions.cjs、main.cjs

```text
28.3　创建或交互 win.setBounds　request
```

## official-account.cjs

`核心/OS/Client/Desktop/host/official-account.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs、update-probe.cjs

```text
117.44　创建或交互 c.signal.addEventListener　'abort'
321.3　创建或交互 portal.webContents.setWindowOpenHandler　()=>({action:'deny'})
```

## page-dialog.cjs

`核心/OS/Client/Desktop/host/page-dialog.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
26.13　创建或交互 BrowserWindow　{parent:owner,modal:!offscreen,width:publishing?500:440,height:publishing?330:kind==='prompt'?210:170, frame:false,resizable:fa…
44.4　创建或交互 box.webContents.setWindowOpenHandler　()=>({action:'deny'})
```

## plugin-preload.cjs

`核心/OS/Client/Desktop/host/plugin-preload.cjs`

产品与共享层 · 原清单未列入

```text
20.2　创建或交互 window.addEventListener　'pagehide'
```

## preview-preload.cjs

`核心/OS/Client/Desktop/host/preview-preload.cjs`

产品与共享层 · 原清单未列入

```text
31.1　创建或交互 window.addEventListener　'dragover'
32.1　创建或交互 window.addEventListener　'drop'
56.14　创建或交互 document.createElement　'p'
56.73　创建或交互 hint.setAttribute　'role'
56.108　动态状态 hint.style.cssText　'position:fixed;top:20px;left:10%;right:10%;z-index:2147483647;padding:16px;background:#171d26;color:#eef4fa;border-radius:14px…
```

## runtime-handoff.cjs

`核心/OS/Client/Desktop/host/runtime-handoff.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
37.65　创建或交互 document.querySelector　'#canvas'
38.7　创建或交互 document.querySelector　'.gl-peer-form button:disabled, .gl-peer-form input:checked, #growth-details[aria-busy=true], #growth-details .gl-editor:not(:e…
39.22　创建或交互 document.querySelectorAll　'.gl-peer-form input:not([type=checkbox])'
```

## shell-window.cjs

`核心/OS/Client/Desktop/host/shell-window.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs、official-account.cjs

```text
35.13　创建或交互 BrowserWindow　{title,width,height,minWidth,minHeight,parent,modal,resizable,maximizable:resizable,minimizable:!modal,show:false,frame:false,b…
37.3　创建或交互 this.host.webContents.setWindowOpenHandler　()=>({action:'deny'})
42.13　创建或交互 WebContentsView　{webPreferences:{...webPreferences,offscreen}}
68.157　创建或交互 this.view.setBounds　{x:0,y:bar,width:w,height:Math.max(1,h-bar)}
109.20　创建或交互 this.host.setBounds　bounds
```

## style-reload.cjs

`核心/OS/Client/Desktop/host/style-reload.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
17.37　创建或交互 document.querySelectorAll　'link[rel~="stylesheet"]'
26.7　动态状态 next.dataset.styleCandidate　'1'
32.9　动态状态 next.onload　next.onerror = null
32.23　动态状态 next.onerror　null
35.11　动态状态 next.disabled　old.disabled
36.23　动态状态 next.id　old.id
47.7　动态状态 next.onload　() => finish(true)
48.7　动态状态 next.onerror　() => finish(false)
69.3　创建或交互 window.addEventListener　'pagehide'
```

## surface-menu.cjs

`核心/OS/Client/Desktop/host/surface-menu.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
89.93　创建或交互 view.setBounds　next
106.8　创建或交互 electron.BrowserWindow　{parent:win,width:200,height:60,show:false,frame:false,resizable:false,skipTaskbar:true,transparent:true,backgroundColor:'#0000…
118.3　创建或交互 view.webContents.setWindowOpenHandler　()=>({action:'deny'})
```

## theme-image-decoder.cjs

`核心/OS/Client/Desktop/host/theme-image-decoder.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
44.3　动态状态 image.onerror　()=>reject(Error('无法读取主题图片'))
45.3　动态状态 image.onload　()=>{ try{ const width=image.naturalWidth,height=image.naturalHeight; if(!width||!height||width>16384||height>16384||width*heig…
49.18　创建或交互 document.createElement　'canvas'
53.40　创建或交互 canvas.getContext('2d').drawImage　image
56.6　创建或交互 canvas.getContext('2d').drawImage　image
76.13　创建或交互 BrowserWindow　{show:false,focusable:false,skipTaskbar:true,width:32,height:32,webPreferences:{session:partition,sandbox:true,contextIsolation…
77.41　创建或交互 win.webContents.setWindowOpenHandler　()=>({action:'deny'})
```

## theme-preset-files.cjs

`核心/OS/Client/Desktop/host/theme-preset-files.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
62.21　创建或交互 dialog.showOpenDialog　parent
```

## tip-window.cjs

`核心/OS/Client/Desktop/host/tip-window.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs、surface-menu.cjs

```text
98.8　创建或交互 electron.BrowserWindow　{parent:win,width:40,height:24,show:false,frame:false,resizable:false,movable:false,skipTaskbar:true,transparent:true,backgroun…
101.3　创建或交互 view.webContents.setWindowOpenHandler　()=>({action:'deny'})
138.63　创建或交互 view.setBounds　next
```

## titlebar-drag.cjs

`核心/OS/Client/Desktop/host/titlebar-drag.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
53.3　创建或交互 owner.setBounds　{x:left,y:top,width:b.width,height:b.height}
```

## view-theme.cjs

`核心/OS/Client/Desktop/host/view-theme.cjs`

产品与共享层 · 原清单未列入

```text
42.21　创建或交互 contents.insertCSS　css
```

## visual-readability.cjs

`核心/OS/Client/Desktop/host/visual-readability.cjs`

产品与共享层 · 原清单未列入 · 直接引用 live-diagnostics.cjs

```text
20.20　创建或交互 document.querySelectorAll　'#voice,#eyra-name,#presence,.presence-work-status,#message,.chat-layer-name,.chat-layer-status,.chat-layer-avatar>.role-ring'
21.39　创建或交互 document.querySelectorAll　'.chat-name,.chat-text,.chat-avatar,.role-ring,.eyra-text'
28.18　创建或交互 document.querySelectorAll　'.chat-layer-veil'
29.16　创建或交互 document.querySelectorAll　'.os-program-toolbar,#chrome,.settings-tabs,.cp-bar,#center-update-toggle'
32.13　创建或交互 bar.querySelector　'[data-program-row],.browser-navigation'
33.21　创建或交互 row.querySelectorAll　'button'
34.15　创建或交互 row.querySelector　'[data-program-title]'
40.14　创建或交互 document.querySelector　'#status-anchor.topbar'
```
