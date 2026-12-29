# 界面 · 顶栏与浮层

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## account-avatar.mjs

`核心/OS/Client/Desktop/ui/account-avatar.mjs`

产品与共享层 · 原清单未列入 · 直接引用 account.mjs、surface-menu.mjs

```text
13.14　创建或交互 host.ownerDocument.createElement　'img'
15.2　动态状态 photo.onload　()=>{if(faces.get(host)===face)host.replaceChildren(photo);}
15.46　创建或交互 host.replaceChildren　photo
```

## account.mjs

`核心/OS/Client/Desktop/ui/account.mjs`

产品与共享层 · 原登记消费 fb.inline-feedback、fb.busy-control · 直接引用 connection.mjs、program-agent-window.mjs、app.mjs

```text
10.13　创建或交互 document.getElementById　id
18.15　创建或交互 button.querySelector　'.account-status-avatar'
19.2　创建或交互 button.setAttribute　'aria-expanded'
28.3　动态状态 button.hidden　!state.signedIn
29.3　创建或交互 button.setAttribute　'aria-label'
38.47　创建或交互 button.setAttribute　'aria-expanded'
44.41　创建或交互 button.setAttribute　'aria-expanded'
52.2　创建或交互 document.addEventListener　'keydown'
53.2　创建或交互 document.addEventListener　'pointerdown'
53.56　创建或交互 document.addEventListener　'workspace-view-request'
56.2　创建或交互 button.addEventListener　'click'
81.3　动态状态 $('aieyra-account').dataset.signedIn　String(signed)
83.67　创建或交互 face.replaceChildren
83.110　创建或交互 document.createElement　'img'
87.3　创建或交互 $('aieyra-meta').replaceChildren　...profile.filter(Boolean).map(value=>{ const detail=document.createElement('span');detail.textContent=value;return detail; })
88.17　创建或交互 document.createElement　'span'
90.3　动态状态 $('aieyra-stats').hidden　!signed
93.3　动态状态 $('aieyra-edit-card').hidden　!signed
93.40　动态状态 $('aieyra-login').hidden　signed
93.72　动态状态 $('aieyra-logout').hidden　!signed
94.31　动态状态 sync.hidden　!signed&&!retry
94.59　动态状态 sync.disabled　busy||!!keysLoading||fetching.size>0
94.110　创建或交互 sync.setAttribute　'aria-busy'
94.176　创建或交互 sync.querySelector　'span'
96.3　动态状态 $('aieyra-logout').disabled　busy||!!keysLoading
99.2　动态状态 $('aieyra-edit-card').onclick　async()=>{ if(!state.signedIn)return; try{check(await api.account({action:'profile'}));} catch(error){status(error.message,true…
108.23　创建或交互 box.replaceChildren
108.45　动态状态 box.hidden　true
109.3　动态状态 box.hidden　false
111.22　创建或交互 box.replaceChildren　Object.assign(document.createElement('p'),{className:'key-empty',textContent:state.refreshError?'Key 列表暂时无法读取。':'账号里还没有 Key，请在 …
111.56　创建或交互 document.createElement　'p'
112.3　创建或交互 box.replaceChildren　...tokens.map(t=>{ if(t.managed)return keyRow({id:'account:'+t.id,name:t.name,managed:true,meta:'系统托管 · 按模型自动选择分组'}); const c=c…
123.3　创建或交互 $('aieyra-pool').replaceChildren　poolArea({title:'Aieyra 模型池',models,disabled:busy,empty:state.signedIn?'暂无模型':'登录后可获取模型',onEdit:ctx.editModel,onRemove:m=>ctx.r…
174.57　创建或交互 [...document.querySelectorAll('.key-line')].find(n=>n.dataset.keyId==='account:'+id)?.querySelector　'.key-line-fetch'
174.61　创建或交互 document.querySelectorAll　'.key-line'
187.2　动态状态 $('aieyra-login').onclick　async()=>{ const login=$('aieyra-login'); if(openingLogin){ try{check(await api.account({action:'login'}));}catch(error){status…
200.2　动态状态 $('aieyra-logout').onclick　()=>run(async current=>{const r=check(await api.account({action:'logout'}));if(current())receiveAccount(r);})
209.2　动态状态 $('aieyra-sync').onclick　()=>run(async current=>{ if(state.refreshError){ const r=check(await api.account({action:'refresh'})); if(current())receiveAcco…
```

## dock-agents.mjs

`核心/OS/Client/Desktop/ui/dock-agents.mjs`

产品与共享层 · 原登记消费 id.role-ring · 直接引用 brief-projection.mjs、program-agent-window.mjs、app.mjs

```text
45.52　创建或交互 doc.getElementById　DOCK_TABS[program]
46.20　创建或交互 doc.body.classList.contains　'reduce-motion'
61.70　创建或交互 ring.classList.add　'dock-agent'
61.103　创建或交互 ring.setAttribute　'aria-hidden'
64.42　动态状态 button.dataset.agentFace　'true'
66.187　创建或交互 button.setAttribute　'aria-description'
69.5　动态状态 button.dataset.agentFace　'leaving'
92.2　创建或交互 doc.addEventListener　'visibilitychange'
```

## interaction.mjs

`核心/OS/Client/Desktop/ui/interaction.mjs`

产品与共享层 · 原登记实现 ctrl.tabs、box.dialog、box.menu、ctrl.control-icon、box.choice-popover · 直接引用 library-preview.mjs、map.mjs、account.mjs、app-pages.mjs、ask-user.mjs 等 41 处

```text
17.40　创建或交互 node.setAttribute　key
30.39　创建或交互 doc.createElementNS　'svg'
35.2　创建或交互 glyph.setAttribute　'viewBox'
35.44　创建或交互 glyph.setAttribute　'aria-hidden'
36.10　创建或交互 doc.createElementNS　'path'
36.57　创建或交互 p.setAttribute　'd'
36.122　创建或交互 button.replaceChildren　glyph
37.2　创建或交互 button.classList.remove　'ui-outline'
37.55　创建或交互 button.classList.add　'ui-icon-button'
37.113　创建或交互 button.setAttribute　'aria-label'
41.3　创建或交互 root.setAttribute　'role'
42.3　创建或交互 root.addEventListener　'keydown'
43.22　创建或交互 root.querySelectorAll　'[role="tab"]'
72.84　创建或交互 root.addEventListener　'keydown'
77.2　动态状态 root.dataset.menuInput　'pointer'
78.24　动态状态 root.dataset.menuInput　'pointer'
79.86　动态状态 root.dataset.menuInput　'keyboard'
80.2　创建或交互 root.addEventListener　'pointerover'
80.47　创建或交互 root.addEventListener　'pointermove'
80.92　创建或交互 root.addEventListener　'keydown'
98.23　创建或交互 dialog.querySelectorAll　'[popover]:popover-open'
98.121　创建或交互 p.classList.contains　'ui-tip'
111.3　创建或交互 dialog.addEventListener　'keydown'
111.42　创建或交互 dialog.addEventListener　'cancel'
111.83　创建或交互 dialog.addEventListener　'pointerdown'
111.127　创建或交互 dialog.addEventListener　'click'
111.166　创建或交互 dialog.addEventListener　'close'
112.94　创建或交互 dialog.showModal
118.3　创建或交互 button.setAttribute　'aria-controls'
119.44　创建或交互 button.setAttribute　'aria-expanded'
121.25　创建或交互 list.querySelectorAll　'[role=option]'
126.42　创建或交互 button.setAttribute　'aria-expanded'
133.3　创建或交互 list.addEventListener　'beforetoggle'
133.54　创建或交互 list.addEventListener　'toggle'
133.93　创建或交互 button.addEventListener　'keydown'
134.3　创建或交互 win.addEventListener　'blur'
134.37　创建或交互 win.addEventListener　'resize'
134.73　创建或交互 doc.addEventListener　'visibilitychange'
134.119　创建或交互 doc.addEventListener　'workspace-view-before-change'
175.41　创建或交互 doc.createElement　'span'
177.2　创建或交互 button.classList.add　'ui-menu-action'
178.2　创建或交互 button.toggleAttribute　'data-destructive'
179.37　创建或交互 button.replaceChildren　caption
180.12　创建或交互 doc.createElementNS　'svg'
181.2　创建或交互 svg.setAttribute　'viewBox'
181.42　创建或交互 svg.setAttribute　'aria-hidden'
181.81　创建或交互 svg.classList.add　'ui-menu-icon'
182.13　创建或交互 doc.createElementNS　'path'
183.2　创建或交互 path.setAttribute　'd'
183.58　创建或交互 button.replaceChildren　svg
222.2　动态状态 menu.style.maxHeight　Math.round(maxH)+'px'
223.2　动态状态 menu.style.left　Math.round(x)+'px'
224.2　动态状态 menu.style.top　Math.round(y)+'px'
232.2　创建或交互 menu.classList.add　'ui-topbar-menu'
243.2　创建或交互 document.addEventListener　'selectionchange'
```

## module-background.html

`核心/OS/Client/Desktop/ui/module-background.html`

产品与共享层 · 原清单未列入

```text
1.309　样式 html,body
1.386　样式 body
1.424　标记 body
```

## module-background.mjs

`核心/OS/Client/Desktop/ui/module-background.mjs`

产品与共享层 · 原清单未列入

```text
1.1　界面模块 module-background.mjs
```

## module-container.mjs

`核心/OS/Client/Desktop/ui/module-container.mjs`

产品与共享层 · 原清单未列入 · 直接引用 entry.mjs

```text
21.2　创建或交互 document.body.classList.add　'module-container'
22.14　创建或交互 document.getElementById　id
23.22　动态状态 $('notice').hidden　false
26.20　创建或交互 document.createElement　'section'
26.54　动态状态 placeholder.id　'module-placeholder'
27.16　创建或交互 document.createElement　'p'
27.92　创建或交互 document.createElement　'button'
27.125　动态状态 focus.className　'quiet'
27.177　动态状态 focus.onclick　()=>void api.moduleAction({module:'home',action:'open'}).then(check).catch(e=>notice(e.message))
29.2　创建或交互 document.addEventListener　'workspace-view-change'
31.3　动态状态 placeholder.hidden　!!navigation.current
31.43　动态状态 document.body.dataset.desktopPage　page
40.2　动态状态 $('dock-home').onclick　()=>focus.click()
40.43　动态状态 $('dock-contacts').onclick　()=>void contactsPage.open().catch(e=>notice(e.message))
40.127　动态状态 $('api-bubble').onclick　()=>void settings.open().catch(e=>notice(e.message))
43.133　动态状态 $(id).onclick　()=>void api[method]().then(check).catch(e=>notice(e.message))
45.2　创建或交互 window.addEventListener　'beforeunload'
```

## module-dock.css

`核心/OS/Client/Desktop/ui/module-dock.css`

产品与共享层 · 原清单未列入

```text
12.1　样式 body.module-dragging, body.module-dragging *
13.1　样式 body #desktop-dock button[data-module-state].module-dragging
17.1　样式 body #desktop-dock button[data-module-state].module-drag-out
18.1　样式 [data-module-state=starting]
22.1　样式 body #status-anchor #desktop-dock #dock-sessions
25.1　样式 body #status-anchor #desktop-dock[data-scrolled] #dock-sessions::before
29.1　样式 body #status-anchor #desktop-dock[data-scrolled] #dock-sessions:is(:hover,:focus-visible,[aria-expanded=true])::before
```

## module-dock.mjs

`核心/OS/Client/Desktop/ui/module-dock.mjs`

产品与共享层 · 原清单未列入 · 直接引用 module-container.mjs、app.mjs

```text
65.8　创建或交互 doc.createElement　'div'
65.33　动态状态 menu.className　'module-dock-menu'
65.67　创建或交互 menu.setAttribute　'role'
68.50　创建或交互 doc.createElement　'button'
68.97　创建或交互 item.setAttribute　'role'
68.157　动态状态 item.onclick　()=>{void action(page,choice);}
72.3　创建或交互 doc.addEventListener　'pointerdown'
73.3　动态状态 menu.onkeydown　event=>{if(event.key==='Escape'){event.preventDefault();closeMenu();tab.focus();}}
85.19　创建或交互 doc.getElementById　'dock-sessions'
89.13　创建或交互 doc.getElementById　'desktop-dock'
91.18　创建或交互 dock.toggleAttribute　'data-scrolled'
93.3　创建或交互 dock.addEventListener　'scroll'
101.3　创建或交互 tab.addEventListener　'contextmenu'
101.47　创建或交互 tab.addEventListener　'keydown'
```

## module-gestures.mjs

`核心/OS/Client/Desktop/ui/module-gestures.mjs`

产品与共享层 · 原清单未列入 · 直接引用 module-dock.mjs

```text
14.46　创建或交互 tab.querySelector　'.dock-agent img.role-face'
17.17　创建或交互 doc.createElement　'canvas'
19.4　创建或交互 canvas.getContext('2d').drawImage　photo
23.12　创建或交互 tab.querySelector　':scope > svg'
26.2　创建或交互 image.setAttribute　'xmlns'
27.2　创建或交互 image.setAttribute　'width'
27.36　创建或交互 image.setAttribute　'height'
30.12　创建或交互 image.setAttribute　key
83.46　动态状态 host.style.order　String(order.indexOf(id)+1)
84.77　创建或交互 doc.body.classList.contains　'reduce-motion'
85.341　动态状态 a.onfinish　()=>{if(animations.get(id)===a)animations.delete(id);}
101.85　创建或交互 doc.body.classList.contains　'reduce-motion'
105.71　创建或交互 g.tab.classList.add　'module-dragging'
105.110　创建或交互 doc.body.classList.add　'module-dragging'
105.152　创建或交互 g.tab.setAttribute　'aria-grabbed'
112.3　创建或交互 g.tab.classList.remove　'module-dragging'
112.63　创建或交互 doc.body.classList.remove　'module-dragging'
114.27　创建或交互 g.tab.setAttribute　'aria-description'
120.32　创建或交互 doc.getElementById　'desktop-dock'
135.14　创建或交互 doc.getElementById　'desktop-dock'
151.3　创建或交互 g.tab.classList.toggle　'module-drag-out'
152.3　创建或交互 g.tab.setAttribute　'aria-description'
156.16　创建或交互 doc.getElementById　'dock-sessions'
193.32　创建或交互 tab.style?.setProperty　'touch-action'
209.78　创建或交互 tab.addEventListener　name
218.2　创建或交互 win.addEventListener　'click'
222.3　创建或交互 doc.addEventListener　name
226.2　创建或交互 win.addEventListener　'keydown'
226.45　创建或交互 doc.addEventListener　'keydown'
226.86　创建或交互 win.addEventListener　'blur'
```

## module-page.mjs

`核心/OS/Client/Desktop/ui/module-page.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app-pages.mjs、module-container.mjs

```text
16.13　创建或交互 doc.createElement　'section'
16.42　动态状态 host.id　key+'-module-view'
16.69　动态状态 host.className　'workspace-page module-content'
16.116　创建或交互 doc.getElementById　'view-content'
84.2　创建或交互 doc.addEventListener　'visibilitychange'
85.2　创建或交互 doc.defaultView?.addEventListener　'resize'
86.2　创建或交互 doc.defaultView?.addEventListener　'focus'
87.66　创建或交互 doc.addEventListener　'workspace-view-request'
87.124　创建或交互 doc.addEventListener　'workspace-view-change'
87.178　创建或交互 doc.addEventListener　'workspace-modal-change'
92.30　创建或交互 entry?.setAttribute　'aria-busy'
```

## module-preview.mjs

`核心/OS/Client/Desktop/ui/module-preview.mjs`

产品与共享层 · 原登记消费 box.native-tip · 直接引用 app.mjs

```text
20.50　创建或交互 doc.addEventListener　'workspace-view-before-change'
23.13　创建或交互 doc.getElementById　id
25.17　创建或交互 doc.getElementById　'route-title'
29.13　创建或交互 doc.getElementById　id
34.65　创建或交互 doc.getElementById　page+'-view'
49.53　创建或交互 tab.addEventListener　type
54.13　动态状态 tab.dataset.sharedSurface　'true'
55.81　创建或交互 doc.getElementById　'dock-sessions'
55.159　创建或交互 doc.querySelector　'dialog:modal'
94.91　创建或交互 doc.addEventListener　event
```

## module-shell.css

`核心/OS/Client/Desktop/ui/module-shell.css`

产品与共享层 · 原登记消费 token.glass

```text
14.1　样式 :root
14.29　变量 --bar-height　48px
14.49　变量 --text　#edf0f7
14.66　变量 --muted　#8c909b
14.84　变量 --line　#ffffff14
14.103　变量 --soft　#ffffff0d
15.1　样式 *
16.1　样式 html, body
17.1　样式 body
18.1　样式 button
19.1　样式 #module-bell
20.1　样式 #module-bell svg
21.1　样式 #module-bell.unread::after
22.1　样式 #module-bell:hover
23.1　样式 svg
25.1　样式 .module-bar
26.1　样式 body[data-module=browser] #status-anchor.module-bar
27.1　样式 .module-bar button, .module-bar nav
28.1　样式 .module-brand
29.1　样式 .module-brand strong
30.1　样式 body #status-anchor .module-brand .module-mark
31.1　样式 body #status-anchor .module-brand .module-mark:disabled
32.1　样式 body #status-anchor .module-brand .module-mark:is([data-agent-state=failed],[data-agent-state=interrupted])
33.1　样式 body #status-anchor .module-brand .module-mark[data-agent-state=waiting_user]
34.1　样式 .module-brand[data-passive] .dock-agent
35.1　样式 .module-brand[data-passive] .module-mark[data-agent-face=true]>svg
36.1　条件或定义 @media(max-width:900px)
36.26　样式 .module-brand
37.1　条件或定义 @media(max-width:850px)
37.26　样式 body .module-bar .module-brand strong
38.1　条件或定义 @media(max-width:680px)
39.2　样式 .module-brand
40.2　样式 body #status-anchor .module-brand .module-mark
44.1　条件或定义 @media(max-width:1049px)
45.2　样式 body #status-anchor.module-bar :is(.model-slot,#model-display)
46.2　样式 body #status-anchor.module-bar #model-name
48.1　条件或定义 @media(max-width:575px)
49.2　样式 body #status-anchor.module-bar #usage-anchor
50.2　样式 body #status-anchor.module-bar #usage-anchor :is(.usage-current,.status-readout)
52.1　条件或定义 @media(max-width:400px)
53.2　样式 body #status-anchor.module-bar :is(.model-slot,#model-display,#usage-anchor,#module-bell,#account-status)
54.2　样式 body #status-anchor.module-bar #model-display>svg
58.1　条件或定义 @media(max-width:369px)
59.2　样式 body #status-anchor.module-bar, body #status-anchor.module-bar :is(.module-brand,.window-controls,#session-indicators)
61.2　样式 body #status-anchor.module-bar .module-brand strong
62.2　样式 body #status-anchor.module-bar #window-drag-region
63.2　样式 body #status-anchor.module-bar :is(.model-slot,#model-display,#usage-anchor,#module-bell,#account-status,.window-controls button)
64.2　样式 body #status-anchor.module-bar #model-display>svg
65.2　样式 body #status-anchor.module-bar .account-status-avatar
67.1　样式 .module-tabs
68.1　样式 .module-tabs button
69.1　样式 .module-tabs button:hover
70.1　样式 .module-tabs button[aria-selected=true]
71.1　样式 .module-tabs button:focus-visible, .module-dock:focus-visible, .window-controls button:focus-visible
72.1　样式 .module-spacer
73.1　样式 .module-dock
74.1　样式 .module-dock:hover
76.1　样式 #module-notice
77.1　样式 #module-notice.error
78.1　样式 main
79.1　样式 [role=tabpanel]
80.1　样式 [hidden]
83.1　样式 #pane-devices
84.1　样式 .quiet-state
85.1　样式 #link-live
86.1　样式 #link-status
87.1　样式 #link-sessions
88.1　样式 #link-sessions li
89.1　样式 #link-sessions span
90.1　样式 .link-identity
91.1　样式 .link-identity code
92.1　样式 #link-error
95.1　样式 #pane-control
96.1　样式 #control-host
97.1　样式 #pane-remote
98.1　样式 #pane-control[data-remote=true] #control-state
100.1　样式 #control-state
101.1　样式 #control-state::before
102.1　样式 #control-state:has(#control-retry:not([hidden]))::before
103.1　样式 #control-state:has(#control-retry:not([hidden])) p
104.1　样式 #control-state p
105.1　样式 #control-retry
106.1　样式 #control-retry:hover
108.1　条件或定义 @media (prefers-reduced-motion: reduce)
108.43　样式 *
109.1　条件或定义 @media (max-width: 640px)
109.29　样式 .module-tabs
109.62　样式 .module-dock
113.1　样式 .module-situation
114.1　样式 .module-situation[hidden]
115.1　样式 .module-situation .st-frame
116.1　样式 .module-situation .st-line
116.30　变量 --tone　207, 213, 224
117.1　样式 .module-situation .st-line.long
118.1　样式 .module-situation .st-line[data-tone=live]
118.46　变量 --tone　238, 241, 247
119.1　样式 .module-situation .st-line[data-tone=warn]
119.46　变量 --tone　233, 207, 143
120.1　样式 .module-situation .st-line[data-tone=alert]
120.47　变量 --tone　236, 166, 156
121.1　样式 .module-situation .st-dot
122.1　样式 .module-situation .st-dot::after
123.1　样式 .module-situation .st-line[data-tone=calm] .st-dot, .module-situation .st-line[data-tone=calm] .st-dot::after
124.1　样式 .module-situation .st-line.in
125.1　样式 .module-situation .st-line.out
126.1　条件或定义 @keyframes st-heartbeat
126.27　样式 0%, 100%
126.50　样式 14%
126.71　样式 28%
126.89　样式 42%
126.110　样式 56%
127.1　条件或定义 @keyframes st-ring
127.22　样式 0%
127.52　样式 70%, 100%
128.1　条件或定义 @media (prefers-reduced-motion: reduce)
128.43　样式 .module-situation .st-line, .module-situation .st-dot, .module-situation .st-dot::after
```

## module-surfaces.css

`核心/OS/Client/Desktop/ui/module-surfaces.css`

产品与共享层 · 原清单未列入

```text
12.1　样式 .module-content
13.1　样式 body.canvas-window
14.1　样式 body.canvas-window #view-content
15.1　样式 body.canvas-window #view-content > .workspace-view
16.1　样式 body.contacts-module
18.1　样式 html:has(> body.contacts-module),html:has(> body.settings-extension[data-placement=attached])
19.1　样式 body.contacts-module > :is(#status-anchor,#screen,#bottom-bar,#os-home,#status-rail,#activity-orbits)
22.1　样式 body[data-view$=-module-view] :is(#screen,#bottom-bar,#status-rail)
23.1　样式 body.contacts-module #view-surface
24.1　样式 body.contacts-module #view-content
25.1　样式 body.contacts-module .contacts-page
26.1　样式 body[data-home-detached=true] #desktop-dock > :not(#dock-session-new):not(#dock-sessions), body[data-home-detached=true] :is(.window-controls,#brand-title,#account-status)
28.1　样式 body.module-container > :is(#screen,#bottom-bar,#os-home,#status-rail,#activity-orbits,#task-tabs)
29.1　样式 body.module-container #view-surface
30.1　样式 body.module-container #usage-anchor
33.1　样式 body.module-container :is(#status-anchor,#desktop-dock)
34.1　样式 #module-placeholder
35.1　样式 #module-placeholder[hidden]
37.1　样式 body.contacts-module[data-placement=attached]::before,body.contacts-module[data-placement=attached]::after
39.1　样式 #module-placeholder button
40.1　样式 #module-placeholder button:hover
40.55　样式 #module-placeholder button:focus-visible
```

## module-titlebar.mjs

`核心/OS/Client/Desktop/ui/module-titlebar.mjs`

产品与共享层 · 原清单未列入 · 直接引用 settings-window.mjs

```text
14.14　创建或交互 doc.querySelector　'.module-brand'
14.54　创建或交互 brand.querySelector　'.module-mark'
15.14　创建或交互 doc.getElementById　'module-title'
15.54　创建或交互 doc.getElementById　'module-dock'
18.34　动态状态 doc.body.dataset.module　kind
20.29　动态状态 dock.hidden　value.desk===true
21.39　创建或交互 doc.documentElement.style.setProperty　'--bar-height'
34.3　创建或交互 brand.toggleAttribute　'data-passive'
35.3　动态状态 mark.disabled　passive
37.4　创建或交互 mark.setAttribute　'aria-hidden'
39.40　创建或交互 mark.setAttribute　'aria-label'
```

## session-status.mjs

`核心/OS/Client/Desktop/ui/session-status.mjs`

产品与共享层 · 原登记消费 token.motion、box.dialog、box.menu、box.native-tip · 直接引用 program-agent-window.mjs、app.mjs

```text
20.33　创建或交互 doc.getElementById　'session-indicators'
20.80　创建或交互 doc.getElementById　'usage-anchor'
20.121　创建或交互 doc.getElementById　'model-display'
21.19　创建或交互 doc.createElementNS　'circle'
21.78　创建或交互 emptyOrbit.setAttribute　'class'
21.131　创建或交互 emptyOrbit.setAttribute　'cx'
21.166　创建或交互 emptyOrbit.setAttribute　'cy'
21.201　创建或交互 emptyOrbit.setAttribute　'r'
21.234　创建或交互 model.querySelector　'svg'
22.14　创建或交互 doc.getElementById　'usage-total'
22.56　创建或交互 doc.getElementById　'usage-current'
22.97　创建或交互 doc.getElementById　'model-name'
25.16　创建或交互 doc.createElement　'span'
25.42　动态状态 measure.className　'status-readout-measure'
25.85　创建或交互 measure.setAttribute　'aria-hidden'
28.19　创建或交互 usage.querySelector　'.status-readout'
29.2　创建或交互 sizeLabels.setAttribute　'aria-hidden'
29.48　动态状态 sizeLabels.hidden　false
37.109　创建或交互 root.style.setProperty　'--model-width'
40.3　动态状态 model.dataset.wide　model.parentElement.dataset.wide=String(wide)
40.22　动态状态 model.parentElement.dataset.wide　String(wide)
40.68　动态状态 model.dataset.expanded　String(wide)
44.3　动态状态 root.dataset.unconfigured　String(!!data.unconfigured)
44.57　动态状态 model.disabled　model.hidden
44.85　动态状态 usage.disabled　false
46.24　动态状态 total.hidden　true
47.76　动态状态 current.dataset.metric　item.key
48.37　创建或交互 usage.setAttribute　'aria-label'
49.3　动态状态 usage.dataset.active　model.dataset.active=String(!!data.active)
49.24　动态状态 model.dataset.active　String(!!data.active)
50.110　创建或交互 doc.getElementById　id
50.202　动态状态 node.dataset.tip　values.items[i].tip.replace(/^(IN|OUT) /,'')
51.74　动态状态 name.hidden　false
51.92　创建或交互 name.setAttribute　'aria-hidden'
52.3　动态状态 model.dataset.tip　data.model||'选择模型'
52.40　创建或交互 model.setAttribute　'aria-label'
81.3　动态状态 root.dataset.compact　String(win.innerWidth<800||available<180)
84.3　动态状态 root.dataset.iconsOnly　String(available<168)
97.2　创建或交互 root.addEventListener　'pointerenter'
97.46　创建或交互 root.addEventListener　'pointerleave'
97.90　创建或交互 root.addEventListener　'focusin'
97.129　创建或交互 root.addEventListener　'focusout'
100.14　创建或交互 doc.getElementById　id
102.2　创建或交互 win.addEventListener　'resize'
102.40　创建或交互 doc.addEventListener　'visibilitychange'
102.88　创建或交互 doc.addEventListener　'workspace-theme-change'
102.146　创建或交互 doc.fonts?.addEventListener　'loadingdone'
118.35　创建或交互 doc.getElementById　'model-display'
119.19　创建或交互 doc.getElementById　'session-indicators'
122.25　动态状态 indicators.hidden　false
133.42　创建或交互 doc.getElementById　'code-module-view'
136.19　创建或交互 doc.createElement　'div'
136.44　动态状态 transition.className　'session-handoff'
136.83　动态状态 transition.hidden　true
137.2　创建或交互 transition.setAttribute　'role'
140.43　动态状态 transition.hidden　true
157.3　动态状态 transition.hidden　false
160.13　创建或交互 doc.createElement　'button'
161.3　动态状态 cut.onclick　async()=>{ if(!pendingModel||pendingModel.actor!==actor||pendingModel.owner!==key(scope))return; cut.disabled=true; try{ // Can…
163.4　动态状态 cut.disabled　true
169.32　动态状态 cut.disabled　false
198.38　动态状态 indicators.hidden　true
227.3　动态状态 button.hidden　button.disabled=usageOnly
227.17　动态状态 button.disabled　usageOnly
228.17　动态状态 indicators.dataset.usageOnly　String(usageOnly)
231.42　创建或交互 doc.getElementById　'workspace-module-view'
286.15　创建或交互 doc.createElement　'dialog'
286.43　动态状态 dialog.className　'session-model-menu ui-menu ui-topbar-menu'
286.104　创建或交互 dialog.setAttribute　'aria-label'
288.53　创建或交互 button.setAttribute　'aria-busy'
288.216　创建或交互 button.setAttribute　'aria-expanded'
289.2　创建或交互 button.classList.add　'ui-topbar-trigger'
289.44　创建或交互 button.setAttribute　'aria-expanded'
290.64　创建或交互 button.setAttribute　'aria-expanded'
291.48　创建或交互 dialog.querySelectorAll　'button'
293.29　创建或交互 doc.getElementById　'session-indicators'
302.2　创建或交互 win.addEventListener　'resize'
302.48　创建或交互 win.visualViewport?.addEventListener　'resize'
302.110　创建或交互 win.visualViewport?.addEventListener　'scroll'
303.98　创建或交互 doc.getElementById　'session-indicators'
309.64　创建或交互 button.setAttribute　'aria-expanded'
309.108　创建或交互 dialog.querySelector　'[aria-pressed=true]'
312.65　创建或交互 dialog.querySelectorAll　'button'
313.20　创建或交互 button.setAttribute　'aria-expanded'
315.200　创建或交互 dialog.querySelector　'p'
317.21　创建或交互 button.setAttribute　'aria-expanded'
321.52　创建或交互 button.setAttribute　'aria-expanded'
364.4　创建或交互 button.setAttribute　'aria-busy'
367.4　创建或交互 button.setAttribute　'aria-busy'
371.29　创建或交互 dialog.replaceChildren　modelSettingsButton('配置模型连接')
374.5　动态状态 owner.id　session.id
377.5　动态状态 owner.id　status.binding.scope_id
382.18　创建或交互 dialog.replaceChildren　modelSettingsButton('配置模型连接')
384.16　创建或交互 doc.createElement　'p'
384.88　创建或交互 dialog.replaceChildren　title
389.18　创建或交互 doc.createElement　'button'
389.92　创建或交互 option.setAttribute　'aria-pressed'
390.5　动态状态 option.onclick　async(paramChanges)=>{if(saving||mine!==epoch||closed||paused)return;saving=true;for(const b of dialog.querySelectorAll('button…
390.116　创建或交互 dialog.querySelectorAll　'button'
390.150　动态状态 b.disabled　true
406.170　创建或交互 dialog.querySelectorAll　'button'
406.204　动态状态 b.disabled　false
431.133　创建或交互 button.setAttribute　'aria-busy'
434.16　创建或交互 doc.createElement　'button'
435.3　动态状态 button.onclick　async()=>{ dialog.close(); try{if(api.openModelSettings)await api.openModelSettings();else doc.getElementById('api-bubble')?.cl…
437.68　创建或交互 doc.getElementById　'api-bubble'
442.2　动态状态 button.onclick　e=>{e.stopPropagation();void openModels();}
444.2　创建或交互 doc.addEventListener　'pointerdown'
444.57　创建或交互 doc.addEventListener　'keydown'
456.2　创建或交互 doc.addEventListener　'aieyra:program-agent'
466.2　创建或交互 doc.addEventListener　'iris-usage-change'
475.2　创建或交互 doc.addEventListener　'workspace-project-change'
476.2　创建或交互 doc.addEventListener　'code-project-change'
477.2　创建或交互 doc.addEventListener　'workspace-view-change'
477.57　创建或交互 doc.addEventListener　'visibilitychange'
485.949　动态状态 button.onclick　null
485.969　动态状态 button.onkeydown　null
485.991　创建或交互 button.setAttribute　'aria-expanded'
```

## surface-menu.css

`核心/OS/Client/Desktop/ui/surface-menu.css`

产品与共享层 · 原登记消费 token.glass

```text
13.1　样式 html,body
14.1　样式 body
15.1　样式 .module-dock-menu
17.1　样式 body .module-dock-menu.ui-menu-native
19.1　样式 .module-dock-menu.notice-panel
20.1　样式 body[data-topbar=true]
21.1　样式 body[data-topbar=true] .ui-topbar-menu
22.1　样式 body .module-dock-menu.ui-topbar-menu
23.1　样式 .ui-topbar-menu.notice-panel header
24.1　样式 .notice-panel header
24.66　样式 .notice-panel header strong
25.1　样式 .module-dock-menu.notice-panel button:not(.ui-icon-button)
26.1　样式 .notice-panel details
26.73　样式 .notice-panel summary
27.1　样式 .notice-panel article
28.1　样式 .notice-panel pre
28.44　样式 .notice-panel :focus-visible
29.1　样式 .notice-list
30.1　样式 .notice-panel :is(.notice-list,article)
31.1　样式 .notice-panel :is(.notice-list,article)::-webkit-scrollbar
32.1　样式 .notice-panel :is(.notice-list,article)::-webkit-scrollbar-thumb
33.1　样式 .notice-panel header
34.1　样式 .notice-panel header strong
35.1　样式 .notice-panel summary
36.1　样式 .notice-panel summary:hover
36.50　样式 .notice-panel summary time
37.1　样式 .notice-sev-dot
38.1　样式 .notice-panel details:not(.unread) .notice-sev-dot
39.1　样式 .notice-title
40.1　样式 .notice-dismiss
41.1　样式 .notice-panel details:hover .notice-dismiss
42.1　样式 .notice-dismiss:hover
43.1　样式 .notice-dismiss svg
44.1　样式 .notice-source-line>span+span
45.1　样式 .notice-source-line:not([hidden])
46.1　样式 .notice-reason-line
47.1　样式 .notice-panel article
47.166　样式 .notice-panel article.loading
48.1　样式 .module-dock-menu.usage-panel
49.1　样式 .usage-panel strong
50.1　样式 .usage-panel dl
51.1　样式 .usage-panel dt
52.1　样式 .usage-panel dd
53.1　样式 .usage-panel dd:first-of-type
54.1　样式 .module-dock-menu.account-panel
55.1　样式 .account-panel header
56.1　样式 .account-panel header strong
57.1　样式 .account-avatar
57.210　样式 .account-avatar img
58.1　样式 .account-meta,.account-updated
59.1　样式 .account-meta:empty
60.1　样式 .account-panel dl
61.1　样式 .account-panel dl > div
62.1　样式 .account-panel dt
63.1　样式 .account-panel dd
64.1　样式 .account-panel header>div
64.39　样式 .account-panel .account-meta
65.1　样式 .account-panel dl>div:first-child dd
66.1　样式 .account-updated
68.1　样式 .module-dock-menu.apps-panel
69.1　样式 .apps-row
70.1　样式 .apps-row:hover,.apps-row:focus-within
71.1　样式 .module-dock-menu .apps-open
72.1　样式 .module-dock-menu .apps-open:hover
73.1　样式 .module-dock-menu .apps-open:focus-visible
74.1　样式 .apps-icon
75.1　样式 .apps-row:hover .apps-icon
76.1　样式 .apps-icon svg
77.1　样式 .apps-text
78.1　样式 .apps-text strong
79.1　样式 .apps-text small
80.1　样式 .module-dock-menu .apps-pin
81.1　样式 .module-dock-menu .apps-pin::after
82.1　样式 .module-dock-menu .apps-pin[aria-checked=true]
83.1　样式 .module-dock-menu .apps-pin[aria-checked=true]::after
84.1　条件或定义 @media (prefers-reduced-motion:reduce)
84.42　样式 .apps-row,.apps-icon,.module-dock-menu .apps-pin,.module-dock-menu .apps-pin::after
86.1　样式 .module-dock-menu.models-panel
87.1　条件或定义 @media(max-width:350px)
87.25　样式 .surface-model-title:has(strong) span
87.76　样式 .surface-model-head
88.1　样式 .surface-model-item[hidden]
89.1　样式 .surface-model-item
90.1　样式 .surface-model-item:has(> button[data-expanded=true])
91.1　样式 button[role=menuitemradio]
92.1　样式 button[role=menuitemradio]::after
93.1　样式 button[role=menuitemradio][aria-checked=true]::after
94.1　样式 .surface-model-drawer
95.1　样式 .surface-model-drawer[hidden]
96.1　样式 .sm-param-row
97.1　样式 .sm-param-label
98.1　样式 .sm-param-static
99.1　样式 .sm-seg
100.1　样式 .module-dock-menu .sm-seg-btn
101.1　样式 .module-dock-menu .sm-seg-btn:hover
102.1　样式 .module-dock-menu .sm-seg-btn[aria-pressed=true]
103.1　样式 .sm-ctx-ctrl
104.1　样式 .sm-range
105.1　样式 .module-dock-menu .sm-ctx-val
106.1　样式 .module-dock-menu .sm-ctx-val:hover
107.1　样式 .sm-inline-input
108.1　样式 .sm-ctx-max
109.1　样式 .sm-actions
110.1　样式 .sm-proto-badge
111.1　样式 .module-dock-menu .sm-btn-quiet
112.1　样式 .module-dock-menu .sm-btn-quiet:hover
113.1　样式 .module-dock-menu .sm-btn-confirm
114.1　样式 .module-dock-menu .sm-btn-confirm:hover
115.1　样式 body .models-panel :is(.sm-seg-btn,.sm-ctx-val,.sm-btn-quiet,.sm-btn-confirm)
118.1　条件或定义 @container (max-width:265px)
119.2　样式 .sm-thinking-options
120.2　样式 .sm-thinking-options .sm-seg
122.1　条件或定义 @container (max-width:210px)
123.2　样式 .sm-ctx-row
124.2　样式 .sm-actions
126.1　样式 .module-dock-menu[data-menu-input=pointer] button:focus-visible
127.1　样式 .module-dock-menu[data-menu-input=keyboard] button:hover:not(:focus-visible)
128.1　样式 .notice-panel .notice-preview-row
129.1　样式 .notice-panel .notice-preview-text
132.1　样式 body .module-dock-menu.notice-panel.notice-caption
137.1　样式 .notice-panel.notice-caption .notice-preview-row
138.1　样式 .notice-panel.notice-caption .notice-preview-text
139.1　样式 body .module-dock-menu.notice-panel.notice-caption button:not(.ui-icon-button)
```

## surface-menu.html

`核心/OS/Client/Desktop/ui/surface-menu.html`

产品与共享层 · 原清单未列入

```text
5.1　标记 body
5.7　标记 div.module-dock-menu　menu
```

## surface-menu.mjs

`核心/OS/Client/Desktop/ui/surface-menu.mjs`

产品与共享层 · 原登记消费 token.glass、token.motion、ctrl.round-icon、box.native-tip

```text
22.41　创建或交互 document.querySelector　'[role=menu]'
24.1　创建或交互 menu.classList.add　'ui-menu'
29.2　动态状态 menu.style.opacity　'1'
31.15　创建或交互 menu.querySelector　'[role=menuitemradio][aria-checked=true]'
31.78　创建或交互 menu.querySelector　'summary,button'
34.2　创建或交互 host.replaceChildren　...values.filter(Boolean).map(value=>{ const field=document.createElement('span');field.textContent=value;return field; })
35.15　创建或交互 document.createElement　'span'
40.3　创建或交互 menu.replaceChildren
40.39　创建或交互 document.createElement　'header'
40.79　创建或交互 document.createElement　'span'
40.115　创建或交互 document.createElement　'strong'
40.153　创建或交互 document.createElement　'p'
40.187　创建或交互 document.createElement　'dl'
40.224　创建或交互 document.createElement　'p'
41.3　动态状态 avatar.className　'account-avatar'
41.37　动态状态 meta.className　'account-meta'
41.67　动态状态 updated.className　'account-updated'
42.18　创建或交互 document.createElement　'div'
43.62　创建或交互 document.createElement　'div'
43.95　创建或交互 document.createElement　'dt'
43.127　创建或交互 document.createElement　'dd'
46.86　创建或交互 name.setAttribute　'aria-label'
51.10　标记 path
52.11　标记 rect
52.61　标记 rect
52.114　标记 path
53.9　标记 path
53.46　标记 path
53.74　标记 path
54.10　标记 path
55.11　标记 rect
55.60　标记 path
56.11　标记 circle
56.42　标记 ellipse
56.82　标记 path
57.12　标记 circle
57.45　标记 path
58.12　标记 circle
58.43　标记 path
59.8　标记 path
69.2　创建或交互 menu.replaceChildren　...apps.map(row=>{ const item=document.createElement('div'),open=document.createElement('button'),icon=document.createElement('…
70.14　创建或交互 document.createElement　'div'
70.49　创建或交互 document.createElement　'button'
70.87　创建或交互 document.createElement　'span'
70.123　创建或交互 document.createElement　'span'
70.159　创建或交互 document.createElement　'strong'
70.198　创建或交互 document.createElement　'small'
70.234　创建或交互 document.createElement　'button'
71.3　动态状态 item.className　'apps-row'
71.48　动态状态 open.className　'apps-open'
71.96　动态状态 icon.className　'apps-icon'
71.123　动态状态 icon.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true">'+(programIconShapes[row.icon]||APP_ICON[row.icon]||APP_ICON.program)+'</svg>'
71.139　标记 svg
72.3　动态状态 open.id　'apps-open-'+row.id.replaceAll(':','-')
73.3　动态状态 copy.className　'apps-text'
73.159　动态状态 open.onclick　()=>api.action({id,action:'choose',value:row.id})
74.21　动态状态 pin.className　'apps-pin'
74.64　创建或交互 pin.setAttribute　'aria-checked'
74.118　创建或交互 pin.setAttribute　'aria-label'
74.190　动态状态 pin.dataset.tip　row.pinned?'从顶栏移除':'显示到顶栏'
74.233　动态状态 pin.onclick　()=>api.action({id,action:'toggle',value:row.id})
80.54　创建或交互 menu.classList.contains　'ui-topbar-menu'
86.1　创建或交互 matchMedia('(prefers-reduced-transparency: reduce)').addEventListener　'change'
90.17　创建或交互 document.createElement　'details'
90.59　创建或交互 document.createElement　'summary'
90.97　创建或交互 document.createElement　'span'
90.134　创建或交互 document.createElement　'span'
90.170　创建或交互 document.createElement　'time'
90.208　创建或交互 document.createElement　'button'
90.248　创建或交互 document.createElement　'small'
90.287　创建或交互 document.createElement　'p'
90.320　创建或交互 document.createElement　'article'
90.359　创建或交互 document.createElement　'button'
91.3　动态状态 details.dataset.noticeId　row.id
91.54　动态状态 dot.className　'notice-sev-dot'
91.85　动态状态 title.className　'notice-title'
91.116　动态状态 source.className　'notice-source-line'
91.154　动态状态 reason.className　'notice-reason-line'
92.24　动态状态 remove.className　'notice-dismiss'
92.58　创建或交互 remove.setAttribute　'aria-label'
92.101　动态状态 remove.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>'
92.119　标记 svg
92.163　标记 path
93.3　动态状态 remove.onclick　ev=>{ev.preventDefault();ev.stopPropagation();api.action({id,action:'choose',value:'dismiss:'+row.id});}
95.3　动态状态 read.onclick　()=>api.action({id,action:'choose',value:'read:'+row.id})
96.51　创建或交互 menu.querySelector　'.notice-list'
99.47　创建或交互 body.classList.add　'loading'
99.83　创建或交互 body.classList.remove　'loading'
101.3　创建或交互 details.addEventListener　'toggle'
101.44　创建或交互 body.addEventListener　'click'
104.2　创建或交互 entry.details.style.setProperty　'--sev-color'
107.2　动态状态 entry.source.hidden　!entry.source.textContent
109.2　动态状态 entry.reason.hidden　!row.reason
110.2　创建或交互 entry.details.classList.toggle　'unread'
110.53　动态状态 entry.read.hidden　!!row.read
110.82　动态状态 entry.read.disabled　row.content==null
116.15　创建或交互 document.createElement　'div'
116.51　创建或交互 document.createElement　'div'
116.87　创建或交互 document.createElement　'span'
116.124　创建或交互 document.createElement　'strong'
117.2　动态状态 header.className　'surface-model-head'
118.2　动态状态 title.className　'surface-model-title'
129.13　创建或交互 document.createElement　'div'
129.49　创建或交互 document.createElement　'p'
130.2　动态状态 list.className　'surface-model-list'
131.2　动态状态 list.id　'surface-model-choices'
132.2　动态状态 empty.className　'surface-model-empty'
133.2　动态状态 empty.hidden　true
134.2　创建或交互 empty.setAttribute　'role'
139.3　动态状态 searchBox.oninput　()=>{ const q=normalizeModelQuery(searchBox.value); for(const r of rows)r.wrap.hidden=!!q&&!r.searchText.includes(q); empty.hid…
141.24　动态状态 r.wrap.hidden　!!q&&!r.searchText.includes(q)
142.4　动态状态 empty.hidden　rows.some(r=>!r.wrap.hidden)
146.3　动态状态 searchBox.onkeydown　event=>{ if(event.isComposing)return; if(event.key==='Escape'&&!searchBox.value){event.preventDefault();void api.action({id:fra…
151.17　创建或交互 list.querySelector　'.surface-model-item:not([hidden]) > button'
159.19　动态状态 expandedRow.drawer.hidden　true
159.50　动态状态 expandedRow.button.dataset.expanded　'false'
162.14　创建或交互 document.createElement　'div'
163.3　动态状态 wrap.className　'surface-model-item'
165.16　创建或交互 document.createElement　'button'
168.3　创建或交互 button.setAttribute　'aria-checked'
169.19　创建或交互 document.createElement　'span'
170.3　动态状态 labelSpan.className　'surface-model-name'
174.16　创建或交互 document.createElement　'span'
175.4　动态状态 badge.className　'surface-model-meta'
185.4　动态状态 button.onclick　()=>api.action({id:frame.id,action:'choose',value:item.id})
191.16　创建或交互 document.createElement　'div'
192.3　动态状态 drawer.className　'surface-model-drawer'
193.3　动态状态 drawer.hidden　true
203.14　创建或交互 document.createElement　'div'
204.4　动态状态 row.className　'sm-param-row'
205.35　创建或交互 row.classList.add　'sm-thinking-options'
206.14　创建或交互 document.createElement　'span'
207.4　动态状态 lbl.className　'sm-param-label'
213.15　创建或交互 document.createElement　'input'
214.23　动态状态 inp.className　'sm-inline-input'
216.5　动态状态 inp.oninput　()=>{draft.thinkingValue=inp.value;draft.thinkingDirty=true;}
219.15　创建或交互 document.createElement　'div'
220.5　动态状态 seg.className　'sm-seg'
223.14　创建或交互 document.createElement　'button'
224.22　动态状态 b.className　'sm-seg-btn'
224.66　动态状态 b.dataset.value　val
226.6　创建或交互 b.setAttribute　'aria-pressed'
227.6　动态状态 b.onclick　ev=>{ ev.stopPropagation(); draft.thinkingValue=val;draft.thinkingDirty=true; for(const sib of seg.querySelectorAll('.sm-seg-bt…
230.24　创建或交互 seg.querySelectorAll　'.sm-seg-btn'
230.60　创建或交互 sib.setAttribute　'aria-pressed'
238.14　创建或交互 document.createElement　'div'
239.4　动态状态 row.className　'sm-param-row'
240.4　动态状态 row.innerHTML　'<span class="sm-param-label">思考</span><span class="sm-param-static">始终开启</span>'
240.19　标记 span.sm-param-label
240.57　标记 span.sm-param-static
245.16　创建或交互 document.createElement　'div'
246.3　动态状态 ctxRow.className　'sm-param-row sm-ctx-row'
247.16　创建或交互 document.createElement　'span'
248.3　动态状态 ctxLbl.className　'sm-param-label'
250.17　创建或交互 document.createElement　'div'
251.3　动态状态 ctxCtrl.className　'sm-ctx-ctrl'
252.15　创建或交互 document.createElement　'input'
253.22　动态状态 range.className　'sm-range'
255.16　创建或交互 document.createElement　'button'
256.24　动态状态 valBtn.className　'sm-ctx-val'
257.18　创建或交互 document.createElement　'input'
258.24　动态状态 valInput.className　'sm-inline-input sm-ctx-edit'
258.73　动态状态 valInput.hidden　true
258.120　创建或交互 valInput.setAttribute　'aria-label'
260.4　创建或交互 range.style.setProperty　'--fill'
264.4　创建或交互 valBtn.setAttribute　'aria-label'
265.4　创建或交互 range.setAttribute　'aria-label'
266.4　创建或交互 range.setAttribute　'aria-valuetext'
269.3　动态状态 range.oninput　()=>{draft.compactTokens=compactValue(Number(range.value));draft.compactDirty=true;paintCtx();}
270.3　动态状态 range.onkeydown　ev=>{ const next=compactStep(draft.compactTokens,ev.key);if(next===null)return; ev.preventDefault();ev.stopPropagation(); if(ne…
276.3　动态状态 valBtn.onclick　ev=>{ ev.stopPropagation(); valInput.value=valInput.dataset.initial=draft.compactTokens?compactLabel(draft.compactTokens):'0'; …
278.19　动态状态 valInput.dataset.initial　draft.compactTokens?compactLabel(draft.compactTokens):'0'
279.4　动态状态 valBtn.hidden　true
279.23　动态状态 valInput.hidden　false
285.4　动态状态 valInput.hidden　true
285.25　动态状态 valBtn.hidden　false
288.3　创建或交互 valInput.addEventListener　'keydown'
290.72　动态状态 valInput.hidden　true
290.93　动态状态 valBtn.hidden　false
292.3　创建或交互 valInput.addEventListener　'blur'
295.17　创建或交互 document.createElement　'span'
296.4　动态状态 maxTag.className　'sm-ctx-max'
304.17　创建或交互 document.createElement　'div'
305.3　动态状态 actions.className　'sm-actions'
307.16　创建或交互 document.createElement　'span'
308.4　动态状态 proto.className　'sm-proto-badge'
312.19　创建或交互 document.createElement　'button'
313.27　动态状态 cancelBtn.className　'sm-btn-quiet'
314.3　动态状态 cancelBtn.onclick　ev=>{ev.stopPropagation();collapseExpanded();}
315.20　创建或交互 document.createElement　'button'
316.28　动态状态 confirmBtn.className　'sm-btn-confirm'
317.3　动态状态 confirmBtn.onclick　ev=>{ ev.stopPropagation(); commitCtxInput(); const payload={}; if(draft.thinkingDirty&&p.thinking){payload.thinking={key:p.thi…
329.3　动态状态 button.onclick　ev=>{ ev.stopPropagation(); hideModelTooltip(document); if(expandedId===item.id){ collapseExpanded(); }else{ collapseExpanded()…
337.5　动态状态 drawer.hidden　false
338.5　动态状态 button.dataset.expanded　'true'
347.2　创建或交互 menu.replaceChildren　header
352.3　动态状态 menu.style.opacity　'1'
364.79　动态状态 menu.style.opacity　'0'
369.110　动态状态 menu.style.opacity　'0'
369.133　创建或交互 menu.replaceChildren
369.199　创建或交互 menu.classList.remove　'ui-topbar-menu'
369.239　动态状态 document.body.dataset.topbar　'false'
370.55　动态状态 menu.style.opacity　'1'
373.19　动态状态 menu.style.maxWidth　frame.limits.width+'px'
373.63　动态状态 menu.style.maxHeight　frame.limits.height+'px'
375.84　创建或交互 menu.classList.toggle　'notice-caption'
375.132　创建或交互 menu.classList.toggle　'ui-topbar-menu'
375.191　动态状态 document.body.dataset.topbar　String(attached)
375.237　动态状态 menu.style.width　attached?frame.attachment.width+'px':''
378.25　创建或交互 menu.style.setProperty　property
380.2　创建或交互 menu.classList.toggle　'usage-panel'
381.2　创建或交互 menu.classList.toggle　'notice-panel'
381.70　创建或交互 menu.classList.toggle　'account-panel'
381.125　创建或交互 menu.classList.toggle　'models-panel'
381.178　创建或交互 menu.classList.toggle　'apps-panel'
381.227　创建或交互 menu.setAttribute　'role'
383.13　创建或交互 document.createElement　'div'
383.51　创建或交互 document.createElement　'p'
383.87　创建或交互 document.createElement　'button'
384.3　动态状态 row.className　'notice-preview-row'
385.3　动态状态 summary.className　'notice-preview-text'
386.30　动态状态 details.onclick　()=>api.action({id:frame.id,action:'choose',value:'details'})
387.3　动态状态 row.onclick　ev=>{if(!ev.target.closest('button'))api.action({id:frame.id,action:'choose',value:'details'});}
389.3　创建或交互 menu.replaceChildren　row
390.254　创建或交互 menu.querySelectorAll　'.apps-pin'
394.16　创建或交互 document.createElement　'strong'
394.54　创建或交互 document.createElement　'dl'
397.16　创建或交互 document.createElement　'dt'
397.52　创建或交互 document.createElement　'dd'
400.4　创建或交互 menu.replaceChildren　title
405.4　创建或交互 menu.replaceChildren
405.54　创建或交互 document.createElement　'header'
405.93　创建或交互 document.createElement　'strong'
405.132　创建或交互 document.createElement　'button'
405.171　创建或交互 document.createElement　'button'
405.209　创建或交互 document.createElement　'div'
406.54　动态状态 close.className　'notice-close ui-icon-button'
406.120　创建或交互 close.setAttribute　'aria-label'
406.162　动态状态 close.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>'
406.179　标记 svg
406.223　标记 path
407.4　动态状态 clear.onclick　()=>api.action({id:frame.id,action:'choose',value:'clear'})
407.78　动态状态 close.onclick　()=>api.action({id:frame.id,action:'dismiss'})
407.173　动态状态 list.className　'notice-list'
414.8　创建或交互 menu.replaceChildren　...frame.items.map(item=>{ const button=document.createElement('button');button.type='button';button.role='menuitem'; if(attach…
415.17　创建或交互 document.createElement　'button'
418.4　动态状态 button.onclick　()=>api.action({id:frame.id,action:'choose',value:item.id})
424.1　创建或交互 document.documentElement.addEventListener　'mouseleave'
426.1　创建或交互 document.addEventListener　'keydown'
428.27　创建或交互 menu.classList.contains　'notice-panel'
429.27　创建或交互 menu.querySelectorAll　'.surface-model-search,.surface-model-item:not([hidden]) > button[role=menuitemradio],button[role=menuitem],summary'
```

## surface.css

`核心/OS/Client/Desktop/ui/surface.css`

产品与共享层 · 原清单未列入

```text
12.1　样式 body, body.has-task-tabs
12.28　变量 --rail-width　62px
12.48　变量 --titlebar-height　54px
13.1　样式 body #status-anchor
14.1　样式 body #task-tabs
15.1　样式 body #status-anchor .brand
16.1　样式 body .brand-copy
17.1　样式 body .brand-state-slot
18.1　样式 body #brand-model
19.1　样式 body #brand-status
20.1　样式 body #usage-anchor
21.1　样式 body #usage-anchor .usage-separator
22.1　样式 body #status-anchor .window-controls
23.1　样式 body #screen, body #view-surface
24.1　样式 body #side-menu
25.1　样式 body #bubbles, body #dynamic-menu
26.1　样式 body #dynamic-menu
27.1　样式 body #bubbles
28.1　样式 body #api-slot
29.1　样式 body #bubbles > .bubble-slot:has(#matrix-bubble)
30.1　样式 body #login-slot
31.1　样式 body #document-slot
32.1　样式 body #side-menu .bubble
33.1　样式 body #plan-slot
34.1　样式 body #plan-summary
35.1　样式 body #bottom-bar
36.1　样式 body #input-dock
37.1　样式 body .input-toggle-slot
38.1　样式 body #input-bubble
39.1　样式 body #input-bubble.has-draft::after
40.1　样式 body #composer, body.composer-open #composer
41.1　样式 body #message
42.1　样式 body #input-caret
43.1　样式 body .send-recovery
44.1　样式 body .send-recovery p
45.1　样式 body .send-recovery textarea
46.1　样式 body .send-recovery-actions, body .send-recovery .composer-attachment
47.1　样式 body #composer, body.composer-open #composer
48.1　样式 body #composer .paste-review
49.1　样式 body #composer #composer-attachments
51.1　样式 body .send-recovery:not([hidden]) ~ #input-dock #composer .paste-review
52.1　样式 body .send-recovery:not([hidden]) ~ #input-dock #composer #composer-attachments
53.1　样式 body #composer #message
54.1　样式 body #composer .composer-actions
55.1　样式 body #composer .composer-actions button
56.1　样式 body #composer .composer-actions svg
57.1　样式 body #composer .composer-attachment
58.1　样式 body #composer .composer-attachment > span
59.1　样式 body #composer .composer-attachment button
60.1　样式 body #composer .paste-block
61.1　样式 body #composer .paste-block details
62.1　样式 body #composer .paste-block summary
63.1　样式 body #composer .paste-block pre
64.1　样式 body #composer .paste-block button
65.1　样式 body #stop
66.1　样式 body #view-surface
67.1　样式 body #view-heading
68.1　样式 body #home-button
69.1　样式 body #home-button svg
70.1　样式 body #view-title
71.1　样式 body #view-content
72.1　样式 body #view-content > .workspace-view
73.1　样式 body #view-content > .workspace-view:is([open],:not([hidden]))
77.1　样式 body #view-content > :is(#panel,#plan-view,#browser-view,#document-viewer)
83.1　样式 body #panel .panel-heading, body #onboarding .onboard-header h1, body #document-viewer .document-header h2
84.1　样式 body #onboarding .onboard-header
85.1　样式 body #onboarding .settings-tabs
86.1　样式 body #settings-body, body #plan-content
87.1　样式 body #panel-content, body #document-content
88.1　样式 body #plan-content #task-plan
89.1　样式 body #plan-content .plan-phases
90.1　样式 body #system-slot
91.1　样式 body #system-popover
92.1　样式 body #system-popover .system-content
93.1　样式 body #system-popover .system-content > :first-child
94.1　样式 body #system-popover .system-content > :last-child
95.1　样式 body #system-popover .system-content pre
96.1　样式 body.custom-background :is(#status-anchor,#bottom-bar,#task-tabs)
97.1　条件或定义 @media (max-width: 1000px)
97.30　样式 body #usage-anchor
97.79　样式 body #usage-anchor > span:first-child, body #usage-anchor .usage-separator
97.173　样式 body #brand-model
97.228　样式 body #status-anchor
98.1　条件或定义 @media (max-width: 620px)
98.29　样式 body
98.36　变量 --rail-width　50px
98.58　样式 body #screen
98.92　样式 body .brand-title
98.131　样式 body .brand-copy
98.162　样式 body #brand-model
98.201　样式 body #usage-anchor
98.302　样式 body #view-surface
98.345　样式 body #side-menu
99.1　条件或定义 @media (prefers-reduced-motion: no-preference)
99.50　样式 body:not(.reduce-motion) #composer
99.131　条件或定义 @keyframes composer-enter
99.159　样式 from
99.208　样式 to
103.1　样式 body[data-conversation-mode] #screen
104.1　样式 body[data-conversation-mode] #screen #conversation
105.1　样式 body[data-conversation-mode] #screen #conversation #emergence
106.1　样式 body[data-conversation-mode] #screen .presence-header
107.1　样式 body[data-conversation-mode] #screen :is(#presence,.role-instrument)
108.1　样式 body[data-conversation-mode] #screen #presence-label, body[data-conversation-mode] #screen #eyra-name
109.1　样式 body #eyra-name, body .message-meta
110.1　样式 body .message-meta
111.1　样式 body .message-run
112.1　样式 body .message-identity
113.1　样式 body[data-conversation-mode] #screen #live-current
114.1　样式 body[data-conversation-mode] #screen #activity-detail
115.1　样式 body[data-conversation-mode] #screen #activity-detail :is(#answer-stage,.team-voice)
116.1　样式 body[data-conversation-mode] #screen #activity-detail #work
117.1　样式 body[data-conversation-mode] #screen #live-terminal
118.1　样式 body[data-conversation-mode] #screen #live-terminal > header
119.1　样式 body[data-conversation-mode] #screen #terminal-content
120.1　样式 body[data-conversation-mode] #screen #terminal-content[data-reading="true"]
121.1　样式 body[data-conversation-mode] #terminal-content .terminal-current, body[data-conversation-mode] #terminal-content .terminal-reading
122.1　样式 body[data-conversation-mode] #terminal-content[data-reading="true"] .terminal-current
123.1　样式 body[data-conversation-mode] #terminal-content .terminal-entry
124.1　样式 body[data-conversation-mode] #terminal-content .transcript-detail
125.1　样式 body[data-conversation-mode] #terminal-content[data-continuous="true"] .terminal-current .transcript-detail
126.1　样式 body[data-conversation-mode] #terminal-content .transcript-command, body[data-conversation-mode] #terminal-content .transcript-output
127.1　样式 body[data-conversation-mode="work"] #screen #conversation
128.1　样式 body[data-conversation-mode="work"] #screen #conversation #emergence
129.1　样式 body[data-conversation-mode="work"] #screen #live-actions
130.1　样式 body[data-conversation-mode="work"] #screen #live-actions .recent-action
131.1　样式 body[data-conversation-mode="work"] #screen #live-actions .recent-action p
132.1　样式 body[data-conversation-mode="work"] #screen .presence-header
133.1　样式 body[data-conversation-mode="work"] #screen :is(#presence,.role-instrument)
134.1　样式 body[data-conversation-mode="work"] #screen #activity-detail
135.1　样式 body[data-conversation-mode="work"] #screen #activity-detail #live-current
136.1　样式 body[data-conversation-mode="work"] #screen #activity-detail :is(#answer-stage,.team-voice)
137.1　样式 body[data-conversation-mode="work"] #screen #presence-caption
138.1　样式 body[data-conversation-mode="work"] #screen #presence-caption:empty
139.1　样式 body #view-content #task-plan
140.1　样式 body #view-content #task-plan .task-progress
141.1　样式 body #usage-anchor
142.1　样式 body #screen .activity-return
143.1　样式 body #screen .activity-body-reading
144.1　样式 body #screen .tool-presentation .tool-view
145.1　样式 body #screen .tool-presentation .tool-heading
146.1　样式 body #screen .explore-output
147.1　样式 body #screen .raw-receipt:not(.chat-link-receipt) > summary
148.1　样式 body #screen .diff-marker
149.1　样式 body #screen .tool-presentation .code-line
150.1　样式 body #screen #live-actions .recent-action[data-kind="body"]
151.1　样式 body #screen #live-actions .process-summary
152.1　样式 body #screen #live-actions .process-summary .message-identity
153.1　样式 body #screen #live-actions .process-summary .message-avatar
154.1　样式 body #screen #live-actions .process-summary .eyra-text
155.1　样式 body #screen #live-actions .process-summary .eyra-text > *
156.1　样式 body [hidden], body #view-content > [hidden], body #screen [hidden]
157.1　条件或定义 @media (max-height: 620px)
157.30　样式 body[data-conversation-mode="work"] #screen #live-actions
158.1　条件或定义 @media (max-height: 460px)
158.30　样式 body[data-conversation-mode="work"] #screen #live-actions
159.1　条件或定义 @media (max-width: 620px)
159.29　样式 body[data-conversation-mode] #screen .presence-header
159.156　样式 body[data-conversation-mode] #screen :is(#presence,.role-instrument)
159.256　样式 body[data-conversation-mode] #screen #activity-detail :is(#answer-stage,.team-voice)
159.365　样式 body[data-conversation-mode="work"] #screen #activity-detail :is(#answer-stage,.team-voice)
161.1　样式 #terminal-view
162.1　样式 #terminal-view[hidden]
163.1　样式 #background-terminals
164.1　样式 #background-terminals button[aria-current=true]
165.1　样式 #background-terminal-detail
166.1　样式 #background-terminal-detail[hidden]
167.1　样式 #background-terminal-detail>header
168.1　样式 #background-terminal-command
169.1　样式 #background-terminal-path
170.1　样式 #background-terminal-output
171.1　样式 #background-terminal-output[hidden],.terminal-page-actions[hidden]
172.1　样式 #background-terminal-screen
173.1　样式 #background-terminal-screen[hidden],#terminal-screen-controls[hidden]
174.1　样式 #terminal-screen-controls
175.1　样式 #terminal-screen-controls small
176.1　样式 .terminal-page-actions,.terminal-input-options
177.1　样式 #terminal-input-form
178.1　样式 #terminal-input
179.1　样式 .terminal-input-options label
180.1　样式 #terminal-input-status,#terminal-private-notice,#terminal-output-range
181.1　样式 .plan-acceptance,.plan-completion
182.1　样式 .plan-criterion
183.1　样式 #terminal-input.private-input
184.1　样式 #control-view
185.1　样式 #control-surface
186.1　样式 .plugin-view-header
187.1　样式 #control-error:empty
188.1　样式 #link-view
189.1　样式 #link-identity,.link-explanation,#link-error
190.1　样式 #link-error:empty
191.1　样式 .link-section
192.1　样式 .link-section h3
193.1　样式 .link-section ul
194.1　样式 .link-section li
195.1　样式 .link-section li span,.link-section small,.link-explanation
196.1　样式 .link-stale
197.1　样式 #collaboration-error:empty
198.1　样式 .message-attachments
201.1　样式 body #desktop-dock #browser-slot
```

## titlebar-controls.css

`核心/OS/Client/Desktop/ui/titlebar-controls.css`

产品与共享层 · 原清单未列入 · 直接引用 ui-system.css

```text
4.1　样式 body #status-anchor.topbar
5.1　样式 #desktop-dock #route-title, .module-bar .module-brand strong
7.1　样式 #desktop-dock button[aria-current=page], body #status-anchor .module-brand .module-mark[aria-current=page]
9.1　样式 #desktop-dock button[aria-busy=true]
10.1　样式 body #status-anchor .window-controls
11.1　样式 body #status-anchor .window-controls button
12.1　样式 body #status-anchor .window-controls button:hover
13.1　样式 body #status-anchor .window-controls #close-window:hover
14.1　样式 body #status-anchor .window-controls svg
```

## titlebar-drag.mjs

`核心/OS/Client/Desktop/ui/titlebar-drag.mjs`

产品与共享层 · 原清单未列入 · 直接引用 module-dock.mjs

```text
6.12　创建或交互 doc.getElementById　'status-anchor'
36.2　创建或交互 bar.addEventListener　'pointerdown'
37.66　创建或交互 doc.querySelector　'dialog:modal'
42.2　创建或交互 bar.addEventListener　'dblclick'
43.51　创建或交互 doc.querySelector　'dialog:modal'
46.2　创建或交互 doc.addEventListener　'pointermove'
47.71　创建或交互 doc.addEventListener　type
48.2　创建或交互 doc.addEventListener　'visibilitychange'
49.2　创建或交互 doc.addEventListener　'keydown'
52.2　创建或交互 win.addEventListener　'blur'
53.2　创建或交互 win.addEventListener　'pagehide'
```

## tooltip-content.mjs

`核心/OS/Client/Desktop/ui/tooltip-content.mjs`

产品与共享层 · 原清单未列入 · 直接引用 tip-window.cjs、interaction.mjs、tooltip-window.mjs、tooltip.mjs

```text
22.38　创建或交互 doc.createElement　'div'
23.3　动态状态 group.className　'ui-tip-title'
25.15　创建或交互 doc.createElement　index?'small':'strong'
28.3　创建或交互 host.replaceChildren　group
36.37　创建或交互 doc.createElement　'div'
36.62　动态状态 group.className　'ui-tip-facts'
38.14　创建或交互 doc.createElement　index?'span':'strong'
42.2　创建或交互 host.replaceChildren　group
45.36　创建或交互 doc.createElement　'dl'
45.60　动态状态 list.className　'ui-tip-rows'
47.41　创建或交互 doc.createElement　'dt'
47.72　创建或交互 doc.createElement　'dd'
47.218　创建或交互 doc.createTextNode　'\n'
48.2　创建或交互 host.replaceChildren　list
58.61　创建或交互 doc.getElementById　'status-anchor'
```

## tooltip-window.mjs

`核心/OS/Client/Desktop/ui/tooltip-window.mjs`

产品与共享层 · 原登记消费 token.motion

```text
16.32　创建或交互 document.getElementById　'tip'
20.41　动态状态 tip.style.opacity　'1'
29.1　创建或交互 matchMedia('(prefers-reduced-transparency: reduce)').addEventListener　'change'
34.20　动态状态 tip.style.opacity　'1'
40.113　动态状态 tip.style.opacity　'0'
42.90　动态状态 tip.style.opacity　'0'
47.90　动态状态 tip.style.opacity　String(from)
49.34　动态状态 tip.dataset.topbarTip　frame.fromMenu?'menu':'bar'
50.54　动态状态 tip.className　preview?'ui-tip ui-tip-native program-preview':model?'ui-tip ui-tip-native model-hover':'ui-tip ui-tip-native'
```

## tooltip.html

`核心/OS/Client/Desktop/ui/tooltip.html`

产品与共享层 · 原清单未列入

```text
5.8　样式 html,body
6.1　标记 body
6.7　标记 div#tip.ui-tip.ui-tip-native　tooltip
```

## tooltip.mjs

`核心/OS/Client/Desktop/ui/tooltip.mjs`

产品与共享层 · 原登记实现 box.native-tip · 直接引用 library-preview.mjs、tips.mjs、account.mjs、composer-surface.mjs、eyra-presence.mjs 等 16 处

```text
22.40　动态状态 anchor.dataset.tip　text
26.38　动态状态 anchor.dataset.previewTooltip　'true'
26.75　动态状态 anchor.dataset.tip　anchor.getAttribute('aria-label')||'程序预览'
32.80　动态状态 anchor.dataset.tip　text
53.44　创建或交互 doc.body.classList.contains　'module-dragging'
56.47　创建或交互 node.addEventListener　event
59.12　动态状态 node.dataset.tip　text
59.97　创建或交互 node.setAttribute　'aria-label'
67.21　创建或交互 root.querySelectorAll　'[title]'
68.21　创建或交互 root.querySelectorAll　'svg title'
75.15　创建或交互 anchor.setAttribute　'aria-describedby'
103.3　动态状态 bubble.className　remote?'ui-tip-accessible':preview?'ui-tip program-preview':model?'ui-tip model-hover':'ui-tip'
108.19　动态状态 bubble.dataset.topbarTip　menu?'menu':'bar'
112.3　动态状态 bubble.style.left　place.left+'px'
112.37　动态状态 bubble.style.top　place.top+'px'
118.10　创建或交互 doc.createElement　'div'
118.35　动态状态 bubble.id　'ui-tip-'+ ++serial
118.65　动态状态 bubble.className　remote?'ui-tip-accessible':'ui-tip'
118.118　创建或交互 bubble.setAttribute　'role'
120.34　创建或交互 bubble.setAttribute　'popover'
```
