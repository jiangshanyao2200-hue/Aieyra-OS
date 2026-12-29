# 界面 · 首页与工作电脑

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## app.mjs

`核心/OS/Program/os/app.mjs`

产品与共享层 · 原登记消费 ctrl.glass-select、motion.edge-trim · 直接引用 app.mjs

```text
78.3　创建或交互 window.addEventListener　'beforeunload'
82.3　创建或交互 window.addEventListener　'beforeunload'
91.21　创建或交互 document.getElementById　id
93.3　动态状态 $('message').disabled　$('send').disabled=$('add-attachment').disabled=true
93.25　动态状态 $('send').disabled　$('add-attachment').disabled=true
93.44　动态状态 $('add-attachment').disabled　true
102.15　动态状态 hubEntry.onclick　async()=>{ if(loadingHub)return; navigation.request(); loadingHub=true;hubEntry.setAttribute('aria-busy','true'); let requested…
105.21　创建或交互 hubEntry.setAttribute　'aria-busy'
108.5　创建或交互 document.addEventListener　'workspace-view-request'
141.3　创建或交互 window.addEventListener　'beforeunload'
144.3　创建或交互 document.addEventListener　'eyra-media'
171.41　动态状态 deadline.onabort　()=>resolve(compactTimeout)
178.13　动态状态 deadline.onabort　null
273.3　创建或交互 document.addEventListener　'eyra-web-reference'
293.3　创建或交互 document.addEventListener　'aieyra:message-resend'
294.3　创建或交互 document.addEventListener　'aieyra:chat-retry'
323.3　创建或交互 document.body.classList.add　'composer-open'
353.5　创建或交互 $('eyra-trigger').classList.toggle　'has-draft'
406.5　动态状态 $('composer').hidden　!open
408.5　创建或交互 document.body.classList.toggle　'composer-open'
409.5　创建或交互 $('eyra-trigger').setAttribute　'aria-expanded'
422.33　创建或交互 document.querySelector　'dialog[open]'
433.5　创建或交互 document.body.classList.add　'panel-open'
435.5　动态状态 $('panel-content').hidden　false
436.5　创建或交互 $('eyra-trigger').setAttribute　'aria-expanded'
455.5　动态状态 $('panel').hidden　true
456.5　创建或交互 document.body.classList.remove　'panel-open'
457.5　动态状态 $('panel-content').hidden　false
458.5　创建或交互 $('eyra-trigger').setAttribute　'aria-expanded'
459.23　创建或交互 $('panel-content').replaceChildren
467.7　创建或交互 document.documentElement.style.setProperty　'--scale'
468.5　创建或交互 document.body.classList.toggle　'reduce-motion'
533.5　动态状态 $('status-anchor').dataset.ready　String(next.ready)
536.5　动态状态 $('status-anchor').dataset.active　String(active)
537.5　动态状态 $('status-anchor').dataset.phase　status.phase
538.5　动态状态 document.body.dataset.phase　status.phase
543.5　动态状态 $('brand-model').hidden　!model.text
545.5　动态状态 $('api-slot').hidden　$('api-bubble')?.dataset.moduleState === 'detached'
546.5　动态状态 $('stop').hidden　!active
547.5　创建或交互 $('api-bubble').classList.toggle　'attention'
575.63　动态状态 $('status-anchor').dataset.sessionId　next.session_id
583.7　动态状态 $('panel-content').hidden　false
604.7　创建或交互 $('eyra-trigger').classList.toggle　'has-draft'
622.5　创建或交互 $('eyra-trigger').classList.toggle　'busy'
623.5　创建或交互 $('eyra-trigger').classList.toggle　'attention'
658.5　动态状态 $('message').disabled　$('send').disabled=$('add-attachment').disabled=false
658.27　动态状态 $('send').disabled　$('add-attachment').disabled=false
658.46　动态状态 $('add-attachment').disabled　false
708.5　动态状态 root.hidden　!visible
708.26　创建或交互 document.body.classList.toggle　'has-task-tabs'
712.26　创建或交互 el　'button'
712.60　创建或交互 button.setAttribute　'role'
712.94　动态状态 button.onclick　()=>switchTask(task.id)
713.45　创建或交互 button.setAttribute　'aria-label'
714.7　动态状态 button.dataset.state　task.state
714.39　创建或交互 button.setAttribute　'aria-selected'
715.7　动态状态 button.tabIndex　task.id===next.session_id?0:-1
715.54　创建或交互 button.setAttribute　'aria-disabled'
721.3　动态状态 $('task-tabs').onkeydown　event=>{ if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return; const buttons=[...$('task-tabs').children],ind…
738.5　创建或交互 box.replaceChildren　...(list.length ? artifactChips(list).childNodes : [])
739.5　动态状态 box.hidden　!list.length
747.46　动态状态 $('stop').hidden　false
774.83　动态状态 $('emergence').dataset.work　'true'
822.7　动态状态 document.body.dataset.phase　'error'
823.7　动态状态 $('status-anchor').dataset.ready　'false'
824.7　动态状态 $('status-anchor').dataset.active　'false'
825.7　动态状态 $('status-anchor').dataset.phase　'error'
827.7　动态状态 $('api-slot').hidden　$('api-bubble')?.dataset.moduleState === 'detached'
828.7　创建或交互 $('api-bubble').classList.add　'attention'
921.19　创建或交互 window.addEventListener　'beforeunload'
925.20　动态状态 settingsEntry.onclick　() => showOnboarding({toggle:true})
927.3　创建或交互 document.addEventListener　'workspace-view-change'
928.3　创建或交互 window.addEventListener　'beforeunload'
929.3　动态状态 $('minimize-window').onclick　() => api.minimizeWindow()
930.3　动态状态 $('maximize-window').onclick　async () => { const result = await api.toggleMaximize(); $('maximize-window').classList.toggle('maximized',result?.maximized===…
932.5　创建或交互 $('maximize-window').classList.toggle　'maximized'
933.5　创建或交互 $('maximize-window').setAttribute　'aria-label'
935.3　动态状态 $('close-window').onclick　() => api.closeWindow()
936.3　动态状态 $('close-panel').onclick　closePanel
942.3　创建或交互 document.addEventListener　'workspace-view-before-change'
945.3　创建或交互 $('message').addEventListener　'compositionstart'
946.3　创建或交互 $('message').addEventListener　'compositionend'
950.3　创建或交互 $('message').addEventListener　'input'
952.3　创建或交互 $('message').addEventListener　'input'
953.3　创建或交互 $('message').addEventListener　'compositionend'
954.3　创建或交互 window.addEventListener　'resize'
960.3　动态状态 $('send').onclick　event=>{ if(homeControls?.both()&&!$('message').value.trim()&&!attachments.length)return homeControls.stopMenu($('send')); retu…
968.5　动态状态 $('stop').disabled　true
971.15　动态状态 $('stop').disabled　false
973.3　动态状态 $('stop').onclick　() => stopMatrix()
974.3　创建或交互 document.addEventListener　'click'
977.3　创建或交互 document.addEventListener　'keydown'
980.3　创建或交互 document.addEventListener　'keydown'
984.49　创建或交互 document.querySelector　'dialog[open]'
992.9　创建或交互 document.querySelector　'dialog[open]'
993.97　创建或交互 document.querySelector　'#composer-menu:not([hidden])'
1003.3　创建或交互 window.addEventListener　'beforeunload'
1012.88　动态状态 document.body.inert　composerClosing.wasInert||updateFrozen
1016.69　动态状态 document.body.inert　true
1034.137　创建或交互 document.querySelector　'dialog[open]'
1042.32　动态状态 document.body.inert　true
1046.25　动态状态 document.body.inert　!!composerClosing
1050.25　动态状态 document.body.inert　!!composerClosing
1054.68　动态状态 document.body.inert　!!composerClosing
1067.3　创建或交互 window.addEventListener　'beforeunload'
1072.3　创建或交互 window.addEventListener　'beforeunload'
1074.3　创建或交互 window.addEventListener　'beforeunload'
1075.3　创建或交互 window.addEventListener　'beforeunload'
1080.3　创建或交互 window.addEventListener　'beforeunload'
1087.3　创建或交互 window.addEventListener　'beforeunload'
1092.3　创建或交互 window.addEventListener　'beforeunload'
1097.119　创建或交互 document.querySelector　'.presence-header:hover'
1099.78　创建或交互 document.addEventListener　'workspace-view-change'
1106.3　创建或交互 document.addEventListener　'eyra-artifact'
1123.5　创建或交互 document.addEventListener　'os-member-card'
1136.5　创建或交互 window.addEventListener　'beforeunload'
1151.3　创建或交互 window.addEventListener　'beforeunload'
1158.3　创建或交互 window.addEventListener　'beforeunload'
1161.3　创建或交互 document.addEventListener　'aieyra:model-changed'
1162.3　创建或交互 window.addEventListener　'beforeunload'
1163.27　动态状态 document.body.dataset.homeDetached　String(s.modules?.home?.detached===true)
1166.21　创建或交互 document.getElementById　'view-content'
1166.80　创建或交互 document.getElementById　'screen'
1174.3　创建或交互 window.addEventListener　'beforeunload'
1176.3　创建或交互 window.addEventListener　'beforeunload'
1177.3　创建或交互 window.addEventListener　'beforeunload'
1180.67　创建或交互 document.querySelector　'dialog[open],#composer-menu:not([hidden]):not([data-state=closing]),:popover-open,.ask-user:not([hidden])'
1182.3　创建或交互 window.addEventListener　'beforeunload'
1186.3　创建或交互 window.addEventListener　'beforeunload'
1193.22　动态状态 document.body.dataset.land　'ring'
1222.5　动态状态 $('status-anchor').dataset.ready　'false'
1224.5　动态状态 $('api-slot').hidden　$('api-bubble')?.dataset.moduleState === 'detached'
1225.5　创建或交互 $('api-bubble').classList.add　'attention'
```

## computer.css

`核心/OS/Program/os/computer.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
2.1　样式 .pc-window
3.1　样式 .pc-window .pc-frame
4.1　样式 .pc-frame :is(button,select,input)
5.1　样式 .pc-frame option
6.1　样式 .pc-frame button:hover:enabled,.pc-frame select:hover:enabled
7.1　样式 .pc-frame button:disabled
8.1　样式 .pc-frame button.pc-primary
9.1　样式 .pc-frame button.pc-primary:hover:enabled
10.1　样式 .pc-frame :is(.pc-head,.pc-summary,.pc-actions,.pc-wait)
11.1　样式 .pc-frame .pc-title
12.1　样式 .pc-frame .pc-head
13.1　样式 .pc-frame svg
14.1　样式 .pc-frame button.glass-select
15.1　样式 .pc-frame .glass-select-value
16.1　样式 .pc-frame .glass-select::after
17.1　样式 .pc-frame .glass-select[aria-expanded=true]::after
18.1　样式 .pc-frame .pc-head :is(select,button.glass-select)
19.1　样式 .pc-frame .pc-summary button.glass-select
20.1　样式 .pc-frame .pc-share-time
21.1　样式 .pc-frame .pc-share-time::before
22.1　样式 .pc-frame .pc-add
23.1　样式 .pc-frame .pc-main
24.1　样式 .pc-frame .pc-summary
25.1　样式 .pc-symbol
26.1　样式 .pc-frame .pc-symbol svg
27.1　样式 .pc-frame .pc-summary select
28.1　样式 .pc-frame :is(h2,h3,p)
29.1　样式 .pc-frame h2
30.1　样式 .pc-frame small
31.1　样式 .pc-stats,.pc-details
32.1　样式 .pc-frame .pc-stats
33.1　样式 .pc-metric
34.1　样式 .pc-metric b
35.1　样式 .pc-frame .pc-actions
36.1　样式 .pc-detail summary
37.1　样式 .pc-details
38.1　样式 .pc-details b
41.1　样式 #system-windows :is([data-window=terminal],[data-window=environment]) .os-caption-project
45.1　样式 #system-windows .os-float[data-window=terminal][data-spatial-card]>.os-card-surface
46.2　变量 --pc-rail　44px
46.17　变量 --pc-left　calc(var(--launch-size,72px) / 2 + 24px)
46.68　变量 --pc-right　108px
48.1　样式 #system-windows .os-float[data-window=terminal][data-card-variant=half-embed]>.os-card-surface
49.2　变量 --pc-left　calc(var(--launch-size,72px) + 20px)
51.1　样式 #system-windows .os-float[data-window=terminal][data-maximized=true]>.os-card-surface
51.87　变量 --pc-left　52px
52.1　样式 #system-windows .os-float[data-window=terminal] .os-caption strong
53.1　样式 #system-windows .os-float[data-window=terminal][data-spatial-card] .os-caption
58.1　样式 #system-windows #system-terminal-view
59.1　样式 #system-terminal-view .pc-pty-bar :is(button,select,.pc-pty-tabs,.pc-new-split), #system-terminal-view :is(.pc-empty,.pc-terminal,.pc-terminal-stage,.pc-term-footer,.pc-popover,.pc-message,.pc-activity,.…
61.1　样式 #system-terminal-view :is(.pc-message,.pc-activity)
62.1　样式 #system-terminal-view :is(.pc-confirm,.pc-wait)
63.1　样式 #system-windows #system-terminal-view .pc-frame
64.2　变量 --pc-mint　#7ef7d0
64.20　变量 --pc-muted　#b9cadf
64.39　变量 --pc-inset　clamp(12px,2cqw,22px)
67.1　样式 #system-terminal-view .pc-message:not([hidden])
68.1　样式 #system-terminal-view .pc-main[data-page=terminal]
72.1　样式 .pc-pty-bar
73.2　变量 --pc-tab　106px
79.1　样式 .pc-pty-bar::after
83.1　样式 .pc-frame .pc-pty-bar :is(button,select)
87.1　样式 .pc-frame .pc-pty-bar button:is(:hover,[aria-expanded=true]):enabled
88.1　样式 .pc-frame :is(.pc-pty-bar,.pc-empty,.pc-term-footer) button:focus-visible
89.1　样式 .pc-pty-sessions
92.1　样式 .pc-pty-tab-strip
96.1　样式 .pc-pty-tabs
100.1　样式 .pc-frame .pc-pty-bar .pc-pty-tab
106.1　样式 .pc-tab-dot
109.1　样式 .pc-pty-tab:is([data-state=live],[data-state=starting]) .pc-tab-dot
112.1　样式 .pc-pty-tab[data-state=ended] .pc-tab-dot
113.1　样式 .pc-pty-number
114.1　样式 .pc-frame .pc-pty-tab[aria-selected=true]
118.1　样式 .pc-frame svg.pc-ico
119.1　样式 .pc-tab-ico[data-kind=pwsh],.pc-tab-ico[data-kind=ps]
120.1　样式 .pc-tab-ico[data-kind=cmd]
121.1　样式 .pc-tab-ico[data-kind=wsl]
122.1　样式 .pc-tab-ico[data-kind=debian]
123.1　样式 .pc-tab-ico[data-kind=claude]
124.1　样式 .pc-tab-ico[data-kind=codex]
125.1　样式 .pc-tab-ico[data-kind=gemini]
126.1　样式 .pc-tab-close
130.1　样式 .pc-tab-close svg.pc-ico
131.1　样式 .pc-tab-close:hover
132.1　样式 .pc-tab-close[hidden]
133.1　样式 .pc-new-split
137.1　样式 .pc-frame .pc-pty-bar .pc-new-tab
142.1　样式 .pc-frame .pc-pty-bar .pc-launch-caret
147.1　样式 .pc-frame .pc-pty-bar .pc-launch-caret svg.pc-ico
148.1　样式 .pc-frame .pc-pty-bar .pc-new-tab:hover:enabled,.pc-frame .pc-pty-bar .pc-launch-caret:hover:enabled
151.1　样式 .pc-pty-tools
152.1　样式 .pc-pty-tools button[hidden]
153.1　样式 .pc-frame .pc-pty-bar .pc-tool-icon
157.1　样式 .pc-terminal-stage
161.1　样式 .pc-terminal
165.1　样式 .pc-terminal[data-dragover=true]
168.1　样式 .pc-terminal :is(.xterm,.xterm-viewport)
169.1　样式 .pc-terminal .xterm-rows
170.1　样式 .pc-terminal .xterm-viewport
172.1　样式 .pc-term-footer
176.1　样式 .pc-foot-perf
180.1　样式 .pc-foot-perf[data-state=live]
181.1　样式 .pc-frame .pc-term-footer .pc-foot-cwd
186.1　样式 .pc-frame .pc-term-footer .pc-foot-cwd span
187.1　样式 .pc-frame .pc-term-footer .pc-foot-cwd svg.pc-ico
188.1　样式 .pc-frame .pc-term-footer .pc-foot-cwd:hover
189.1　样式 .pc-foot-shell
193.1　样式 .pc-foot-shell svg.pc-ico
194.1　样式 .pc-foot-shell[data-icon=wsl]
195.1　样式 .pc-foot-shell[data-icon=debian]
196.1　样式 .pc-foot-right
197.1　样式 .pc-foot-hint
198.1　样式 .pc-frame .pc-term-footer .pc-foot-btn
202.1　样式 .pc-frame .pc-term-footer .pc-foot-btn svg.pc-ico
203.1　样式 .pc-frame .pc-term-footer .pc-foot-btn:hover
204.1　样式 .pc-frame .pc-term-footer .pc-foot-ac[aria-pressed=true]
205.1　样式 .pc-frame .pc-term-footer .pc-foot-eyra
206.1　样式 .pc-frame .pc-term-footer .pc-foot-eyra:hover
208.1　样式 .pc-empty
213.1　样式 .pc-prompt
217.1　样式 .pc-prompt::before,.pc-prompt::after
218.1　样式 .pc-prompt::before
222.1　样式 .pc-prompt::after
223.1　样式 .pc-frame .pc-empty h2
224.1　样式 .pc-frame .pc-empty small
225.1　样式 .pc-empty-actions
226.1　样式 .pc-frame .pc-empty .pc-empty-actions button:enabled
229.1　样式 .pc-frame .pc-empty .pc-empty-actions button:enabled:hover
230.1　样式 .pc-quick-chips
233.1　样式 .pc-frame .pc-empty .pc-quick-chip
238.1　样式 .pc-frame .pc-empty .pc-quick-chip svg.pc-ico
239.1　样式 .pc-frame .pc-empty .pc-quick-chip[data-icon=pwsh] svg.pc-ico
240.1　样式 .pc-frame .pc-empty .pc-quick-chip[data-icon=cmd] svg.pc-ico
241.1　样式 .pc-frame .pc-empty .pc-quick-chip[data-icon=wsl] svg.pc-ico
242.1　样式 .pc-frame .pc-empty .pc-quick-chip:hover:enabled
246.1　样式 .pc-popover
252.1　样式 .pc-pop-loading
253.1　样式 .pc-pop-group
254.1　样式 .pc-pop-group+.pc-pop-group
255.1　样式 .pc-pop-heading
256.1　样式 .pc-frame .pc-popover .pc-pop-item
260.1　样式 .pc-frame .pc-popover .pc-pop-item:hover:enabled
261.1　样式 .pc-frame .pc-popover .pc-pop-item[data-ready=false]
262.1　样式 .pc-pop-badge
266.1　样式 .pc-pop-badge svg.pc-ico
267.1　样式 .pc-pop-badge[data-kind=wsl]
268.1　样式 .pc-pop-badge[data-kind=container]
269.1　样式 .pc-pop-meta
270.1　样式 .pc-pop-meta b
271.1　样式 .pc-pop-meta small
272.1　样式 .pc-frame .pc-popover .pc-pop-action
273.1　样式 .pc-frame .pc-popover .pc-pop-action small
274.1　样式 .pc-frame .pc-popover .pc-pop-action[aria-checked=true] small
275.1　样式 .pc-pop-field
278.1　样式 .pc-pop-field>span
279.1　样式 .pc-frame .pc-pop-field :is(select,button.glass-select)
283.1　样式 .pc-frame .pc-pop-field .pc-pop-mini
288.1　样式 .pc-ac-popup
293.1　样式 .pc-ac-popup[hidden]
294.1　样式 .pc-ac-list
295.1　样式 .pc-frame .pc-ac-item
299.1　样式 .pc-frame .pc-ac-item:hover,.pc-frame .pc-ac-item[aria-selected=true]
300.1　样式 .pc-ac-kind
304.1　样式 .pc-ac-kind[data-kind=cmd]
305.1　样式 .pc-ac-kind[data-kind=flag]
306.1　样式 .pc-ac-kind[data-kind=dir]
307.1　样式 .pc-ac-kind[data-kind=branch]
308.1　样式 .pc-ac-kind[data-kind=history]
309.1　样式 .pc-ac-label
310.1　样式 .pc-ac-detail
313.1　样式 .pc-ac-foot
317.1　样式 .pc-search-bar
322.1　样式 .pc-search-bar[hidden]
323.1　样式 .pc-frame .pc-search-input
327.1　样式 .pc-frame .pc-search-btn
331.1　样式 .pc-frame .pc-search-btn[aria-pressed=true]
333.1　样式 .pc-block-hud
338.1　样式 .pc-block-hud[hidden]
339.1　样式 .pc-block-label
340.1　样式 .pc-frame .pc-block-btn
344.1　样式 .pc-frame .pc-block-eyra
345.1　样式 .pc-frame .pc-block-close
346.1　条件或定义 @container pc (width<560px)
347.2　样式 .pc-foot-hint,.pc-foot-shell,.pc-foot-perf
348.2　样式 .pc-frame .pc-pty-bar .pc-pty-tab
350.1　条件或定义 @media(prefers-reduced-motion:no-preference)
351.2　样式 body:not(.reduce-motion) .pc-prompt::after
353.1　条件或定义 @keyframes pc-prompt-ready
353.28　样式 from
353.65　样式 to
354.1　样式 .pc-frame .pc-message[data-tone=success]
355.1　样式 .pc-frame .pc-message
356.1　样式 .pc-confirm,.pc-wait
357.1　样式 .pc-frame .pc-confirm form
358.1　样式 .pc-confirm p
359.1　样式 .pc-confirm input
360.1　样式 .pc-confirm button+button
361.1　样式 .pc-frame .pc-wait
362.1　条件或定义 @container pc (width<740px)
363.2　样式 .pc-frame .pc-head
364.2　样式 .pc-frame .pc-stats
365.2　样式 .pc-frame .pc-summary
366.2　样式 .pc-frame .pc-symbol
368.1　条件或定义 @container pc (width<500px)
369.2　样式 .pc-frame .pc-head :is(select,button.glass-select)
370.2　样式 .pc-frame .pc-summary :is(select,button.glass-select)
371.2　样式 .pc-frame .pc-details
373.1　条件或定义 @media(prefers-reduced-motion:no-preference)
374.2　样式 body:not(.reduce-motion) .pc-frame .glass-select::after
375.2　样式 body:not(.reduce-motion) .pc-frame :is(button,select)
376.2　样式 body:not(.reduce-motion) .pc-frame .pc-main:not([data-page=terminal])>:is(.pc-summary,.pc-stats,.pc-actions)
379.1　样式 .pc-main summary::after
383.1　样式 .pc-main details[open]>summary::after
385.1　样式 .pc-frame .pc-activity
386.1　样式 .pc-frame .pc-activity[hidden]
390.1　条件或定义 @media(min-width:1040px)
391.2　样式 body[data-system-program]:not([data-system-program=servers]):not(.session-drawer-open) #view-surface
392.2　样式 body:not(.session-drawer-open) .pc-window .pc-head
393.2　样式 body:not(.session-drawer-open) .pc-window .pc-head :is(button.glass-select,select)
395.1　样式 .pc-frame .pc-head .glass-select-value
397.1　样式 .pc-frame .pc-main[data-page=environment]
398.1　样式 .pc-tier,.pc-project-system
399.1　样式 .pc-tier-text
400.1　样式 .pc-tier strong,.pc-project-system strong
401.1　样式 .pc-tier small,.pc-project-system small
402.1　样式 .pc-project-system
403.1　样式 .pc-frame .pc-project-system .pc-summary
404.1　样式 .pc-frame .pc-project-system .pc-summary>div:nth-child(2)
405.1　样式 .pc-frame .pc-project-system .pc-live-actions[hidden]
406.1　样式 .pc-frame .pc-project-system .pc-obs-sub[hidden]
407.1　样式 .pc-frame .pc-project-system .pc-ops-row
408.1　样式 .pc-frame .pc-project-system .pc-detail>.pc-actions
409.1　样式 .pc-frame .pc-project-system .pc-detail
410.1　样式 .pc-frame .pc-deb-ops
411.1　样式 .pc-frame .pc-project-system .pc-stats
412.1　样式 .pc-frame .pc-stats small
413.1　样式 .pc-frame .pc-stats b
414.1　样式 .pc-frame :is(.pc-tier,.pc-project-system) .pc-symbol
415.1　样式 .pc-frame :is(.pc-tier,.pc-project-system) .pc-symbol svg
416.1　样式 .pc-frame .pc-wait:has(.pc-steps)
417.1　样式 .pc-steps
418.1　样式 .pc-steps li
419.1　样式 .pc-steps li[data-step=active]
420.1　样式 .pc-steps li[data-step=done]
421.1　条件或定义 @container pc (max-width:570px)
422.2　样式 .pc-frame .pc-tier
423.2　样式 .pc-debian .pc-tier-text
424.2　样式 .pc-native .pc-tier-text
425.2　样式 .pc-frame .pc-project-system .pc-summary :is(select,button.glass-select)
430.1　样式 .pc-window .pc-main[data-page=environment]
431.1　样式 .pc-native
431.12　变量 --pc-tier-color　#7ef7d0
432.1　样式 .pc-debian
432.12　变量 --pc-tier-color　#c6b6ff
433.1　样式 .pc-project-system
433.20　变量 --pc-tier-color　#88c4ff
434.1　样式 #system-windows .pc-main[data-page=environment] :is(.pc-tier,.pc-project-system)
440.1　样式 #system-windows .pc-main[data-page=environment] .pc-native
444.1　样式 #system-windows .pc-main[data-page=environment] .pc-tier+.pc-tier, #system-windows .pc-main[data-page=environment] .pc-tier+.pc-project-system
448.1　样式 .pc-main[data-page=environment] .pc-symbol
455.1　样式 .pc-frame .pc-project-system .pc-symbol svg>path
458.1　样式 .pc-frame .pc-main[data-page=environment] .pc-project-system .pc-stats
459.1　样式 .pc-frame .pc-main[data-page=environment] .pc-project-system .pc-stats[hidden]
460.1　样式 .pc-frame .pc-main[data-page=environment] .pc-stats .pc-metric
463.1　样式 .pc-frame .pc-main[data-page=environment] .pc-verify-meta
466.1　样式 .pc-env-chips
467.1　样式 .pc-env-chip
472.1　样式 .pc-env-chip svg.pc-ico
473.1　样式 .pc-frame .pc-main[data-page=environment] button
474.1　样式 .pc-frame .pc-main[data-page=environment] button svg.pc-ico
475.1　样式 .pc-frame .pc-main[data-page=environment] button:not(.pc-primary)
478.1　样式 .pc-frame .pc-main[data-page=environment] button.pc-primary
481.1　样式 .pc-frame .pc-main[data-page=environment] button.pc-env-pill
484.1　样式 .pc-frame .pc-main[data-page=environment] button.pc-env-pill:hover:enabled
487.1　样式 .pc-frame .pc-main[data-page=environment] button.pc-env-soft
492.1　样式 .pc-frame .pc-main[data-page=environment] button.pc-env-soft:hover:enabled
496.1　样式 .pc-frame .pc-main[data-page=environment] button:not(.pc-primary):enabled:is(:hover,[aria-expanded=true])
499.1　样式 .pc-frame .pc-main[data-page=environment] button:focus-visible
500.1　样式 .pc-frame .pc-main[data-page=environment] .pc-ops-row :is(button.glass-select,select,.pc-add)
503.1　样式 .pc-frame .pc-main[data-page=environment] .pc-tier-name :is(.pc-stage,.pc-env-badge)
507.1　样式 .pc-frame .pc-main[data-page=environment] .pc-tier-name :is(.pc-stage,.pc-env-badge)[data-ready=true]
510.1　样式 .pc-frame .pc-main[data-page=environment] .pc-tier-name :is(.pc-stage,.pc-env-badge)::before
513.1　样式 .pc-tier-name,.pc-tier-actions,.pc-capacity-note
514.1　样式 .pc-frame .pc-tier .pc-tier-text
515.1　样式 .pc-tier .pc-stage
516.1　样式 .pc-tier .pc-stage[data-ready=true]
517.1　样式 .pc-tier-actions
518.1　样式 .pc-guest
519.1　样式 .pc-guest::before
520.1　样式 .pc-installed
521.1　样式 .pc-frame .pc-installed,.pc-frame .pc-detail
522.1　样式 .pc-installed summary,.pc-detail summary
523.1　样式 .pc-installed summary:focus-visible,.pc-detail summary:focus-visible
524.1　样式 .pc-frame .pc-installed .pc-details
525.1　样式 .pc-installed b
526.1　样式 .pc-capacity-note small
527.1　样式 .pc-frame .pc-installed [data-checked=false],.pc-frame .pc-tier [data-checked=false]
528.1　样式 #system-windows .pc-frame .pc-project-system .pc-head
529.1　样式 #system-windows .pc-project-system .pc-title
530.1　样式 #system-windows .pc-frame .pc-project-system .pc-head :is(button.glass-select,select)
```

## computer.css

`核心/OS/Program/os/computer.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
533.1　样式 .pc-project-system .pc-summary .glass-select
534.1　样式 .pc-frame .pc-project-system .pc-stats
535.1　样式 .pc-frame .pc-project-system .pc-metric b
536.1　样式 .pc-frame .pc-project-system .pc-details .pc-metric b
537.1　样式 .pc-frame .pc-project-system .pc-summary>.pc-head .pc-add
538.1　条件或定义 @container pc (width>=570px)
539.2　样式 .pc-frame .pc-debian .pc-installed
540.2　样式 .pc-frame .pc-debian .pc-tier-text
542.1　条件或定义 @container pc (width<650px)
543.2　样式 .pc-frame .pc-project-system .pc-detail
544.2　样式 .pc-frame .pc-project-system .pc-stats
546.1　条件或定义 @container pc (width<434px)
547.2　样式 .pc-frame .pc-project-system .pc-summary
548.2　样式 .pc-frame .pc-main[data-page=environment] :is(.pc-tier,.pc-project-system)
549.2　样式 .pc-frame .pc-main[data-page=environment] :is(.pc-tier-actions,.pc-actions)
550.2　样式 .pc-frame .pc-main[data-page=environment] button
```

## computer.mjs

`核心/OS/Program/os/computer.mjs`

产品与共享层 · 原登记消费 ctrl.pty-pill · 直接引用 app.mjs

```text
38.12　创建或交互 document.createElementNS　'svg'
39.2　创建或交互 svg.setAttribute　'viewBox'
39.42　创建或交互 svg.setAttribute　'aria-hidden'
40.2　创建或交互 svg.setAttribute　'class'
42.11　创建或交互 document.createElementNS　'path'
42.51　创建或交互 p.setAttribute　'd'
78.11　创建或交互 document.createElement　tag
78.39　动态状态 el.className　cls
81.12　界面构造 node　node('button',kind,name)
81.55　动态状态 btn.onclick　click
84.14　界面构造 node　node('select')
84.29　创建或交互 input.setAttribute　'aria-label'
86.2　动态状态 input.onchange　()=>onChange(input.value)
89.12　界面构造 node　node('div','pc-metric')
89.47　界面构造 node　node('small','',label)
89.70　界面构造 node　node('b','',value||'—')
101.2　动态状态 tab.dataset.state　tone
101.25　动态状态 tab.dataset.status　label
102.2　创建或交互 tab.setAttribute　'aria-label'
109.14　界面构造 node　node('div','pc-pty-sessions')
109.50　界面构造 node　node('div','pc-pty-tab-strip')
109.86　界面构造 node　node('div','pc-pty-tabs')
110.2　创建或交互 tabs.setAttribute　'role'
110.38　创建或交互 tabs.setAttribute　'aria-label'
121.13　创建或交互 button　''
126.3　动态状态 tab.id　'pc-pty-tab-'+i
128.3　创建或交互 tab.setAttribute　'role'
128.34　创建或交互 tab.setAttribute　'aria-controls'
129.3　创建或交互 tab.setAttribute　'aria-selected'
129.53　动态状态 tab.tabIndex　current?0:-1
130.13　界面构造 node　node('span','pc-tab-dot')
130.39　创建或交互 dot.setAttribute　'aria-hidden'
132.44　动态状态 ico.dataset.kind　iconKind
133.22　界面构造 node　node('span','pc-pty-number',badge+ordinal)
135.19　界面构造 node　node('span','pc-tab-close')
136.4　创建或交互 closeBtn.setAttribute　'role'
137.27　创建或交互 closeBtn.setAttribute　'aria-label'
139.4　动态状态 closeBtn.onclick　e=>{e.stopPropagation();return stopTab(r);}
143.26　创建或交互 host.setAttribute　'aria-labelledby'
145.3　动态状态 tab.onkeydown　e=>{ if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return; const n=buttons.length,key=e.key; const next=key==='ArrowLeft'?(i+n-…
151.4　动态状态 tab.tabIndex　-1
151.20　动态状态 buttons[next].tabIndex　0
159.15　界面构造 node　node('div','pc-new-split')
184.39　界面构造 node　node('section','pc-window')
184.73　界面构造 node　node('div','pc-frame')
186.2　动态状态 root.id　id
186.13　创建或交互 root.setAttribute　'aria-label'
186.51　动态状态 root.hidden　true
188.16　界面构造 node　node('label','pc-title','项目')
188.51　界面构造 node　node('header','pc-head')
188.81　界面构造 node　node('main','pc-main')
188.109　界面构造 node　node('div','pc-message')
189.2　创建或交互 info.setAttribute　'role'
189.37　动态状态 info.hidden　true
190.13　界面构造 node　node('div','pc-terminal')
190.46　界面构造 node　node('span','pc-live')
192.3　动态状态 host.id　'pc-pty-panel'
192.26　创建或交互 host.setAttribute　'role'
192.63　创建或交互 status.setAttribute　'role'
201.60　动态状态 info.hidden　!text
201.78　动态状态 info.dataset.tone　tone
214.17　界面构造 node　node('div','pc-actions pc-activity')
215.2　动态状态 activity.hidden　true
224.34　创建或交互 body.querySelector　'.lib-directory'
228.3　创建或交互 window.addEventListener　'os-tool-policy-changed'
229.3　创建或交互 window.addEventListener　'beforeunload'
245.4　动态状态 activity.hidden　!value.member
247.5　动态状态 activity.dataset.active　value.request
249.5　创建或交互 activity.replaceChildren　node('span','',value.member+' · '+value.project+' · '+action)
249.30　界面构造 node　node('span','',value.member+' · '+value.project+' · '+action)
249.92　创建或交互 button　'停止并接手'
253.10　动态状态 activity.hidden　true
259.14　界面构造 node　node('div','pc-wait')
260.15　创建或交互 button　'取消'
261.4　动态状态 abort.disabled　true
265.35　动态状态 abort.disabled　false
267.15　界面构造 node　node('span','','正在'+({open:'启动终端',stop:'停止终端',install:'校验并安装 Debian',probe:'采集状态',prepare:'准备项目',remove:'回收',uninstall:'移除专用系统'…
270.16　界面构造 node　node('ol','pc-steps')
271.62　界面构造 node　node('li','',name)
279.12　创建或交互 steps.setAttribute　'aria-label'
279.68　动态状态 steps.dataset.phase　String(n)
280.34　动态状态 el.dataset.step　i+1===n?'active':i+1<n?'done':'wait'
286.22　动态状态 frame.dataset.busy　'true'
286.48　动态状态 head.inert　body.inert=true
286.59　动态状态 body.inert　true
298.55　动态状态 frame.dataset.busy　'false'
298.82　动态状态 head.inert　body.inert=false
298.93　动态状态 body.inert　false
316.44　创建或交互 button　label
319.13　界面构造 node　node('section','pc-confirm')
319.47　界面构造 node　node('form')
319.66　界面构造 node　node('input')
320.46　创建或交互 input.setAttribute　'aria-label'
321.16　创建或交互 button　'确认'
322.15　界面构造 node　node('h3','',title)
322.35　界面构造 node　node('p','',explain)
326.17　动态状态 head.inert　body.inert=false
326.28　动态状态 body.inert　false
330.3　创建或交互 box.setAttribute　'role'
330.37　创建或交互 box.setAttribute　'aria-modal'
330.75　创建或交互 box.setAttribute　'aria-label'
331.15　创建或交互 button　'取消'
332.3　动态状态 form.onsubmit　event=>{ event.preventDefault();if(!box.isConnected)return; close();confirm(input.value.trim()); }
336.3　动态状态 form.onkeydown　event=>{if(event.key==='Escape'){event.stopPropagation();close();}}
337.38　动态状态 head.inert　body.inert=true
337.49　动态状态 body.inert　true
337.78　创建或交互 form.querySelector　'button'
349.43　动态状态 head.hidden　true
349.60　创建或交互 head.replaceChildren
350.3　动态状态 head.hidden　false
354.3　动态状态 selector.id　'pc-'+page+'-project'
355.13　创建或交互 button　'＋'
356.20　创建或交互 add.setAttribute　'aria-label'
357.3　创建或交互 head.replaceChildren　heading
361.13　界面构造 node　node('div','pc-actions pc-share')
365.16　创建或交互 button　''
375.4　动态状态 share.id　'pc-publish'
375.54　界面构造 node　node('span','','共享预览')
376.4　创建或交互 row.replaceChildren　share
387.14　创建或交互 button　'查看预览'
397.3　动态状态 view.id　'pc-view-preview'
398.15　创建或交互 button　'结束共享'
402.3　动态状态 close.id　'pc-unpublish'
403.13　界面构造 node　node('time','pc-share-time',new Date(shared.expires).toLocaleTimeString('zh-CN',{hour12:false})+' 到期')
409.14　界面构造 node　node('div','pc-summary')
409.46　界面构造 node　node('div','pc-symbol')
409.75　界面构造 node　node('div')
409.96　界面构造 node　node('div','pc-actions pc-live-actions')
409.148　界面构造 node　node('div','pc-actions')
411.3　创建或交互 tile.firstElementChild.setAttribute　'd'
422.3　动态状态 backend.disabled　!!p.Container
425.12　界面构造 node　node('span','pc-env-chip'+(cls?' '+cls:''))
426.26　界面构造 node　node('span','',label)
430.12　创建或交互 button　''
431.26　界面构造 node　node('span','',label)
436.17　界面构造 node　node('section','pc-tier pc-native')
436.59　界面构造 node　node('div','pc-symbol')
436.92　界面构造 node　node('div','pc-tier-text')
438.18　界面构造 node　node('div','pc-tier-name')
438.54　界面构造 node　node('span','pc-env-badge','在线')
439.3　动态状态 winStage.dataset.ready　'true'
440.19　界面构造 node　node('strong','','原生 Windows')
441.18　界面构造 node　node('div','pc-env-chips')
444.71　动态状态 native.id　'pc-native-terminal'
450.19　界面构造 node　node('div','pc-tier-name')
450.56　界面构造 node　node('span','pc-env-badge',projBadgeText)
451.37　动态状态 projStage.dataset.ready　'true'
452.20　界面构造 node　node('strong','','运行观测')
453.19　界面构造 node　node('div','pc-env-chips')
455.17　界面构造 node　node('small','pc-obs-sub',!p.Container?'':p.Status==='已休眠'?'已休眠 · 产出已保留':p.Sampled?'更新于 '+timeLabel(p.Sampled):'')
456.3　动态状态 projSub.hidden　!projSub.textContent
461.15　界面构造 node　node('div','pc-stats')
463.3　动态状态 stats.hidden　!p.Container
466.3　动态状态 primary.id　'pc-prepare'
466.27　动态状态 primary.disabled　p.Backend==='debian'
470.4　动态状态 inside.id　'pc-enter'
470.25　动态状态 inside.disabled　p.Backend==='debian'
471.40　动态状态 suspend.id　'pc-hibernate'
475.17　创建或交互 button　'回收'
476.4　动态状态 remove.id　'pc-remove'
480.3　动态状态 liveLine.hidden　!liveLine.children.length
482.16　界面构造 node　node('details','pc-detail')
482.51　界面构造 node　node('div','pc-ops-row')
482.81　界面构造 node　node('div','pc-details')
483.17　界面构造 node　node('summary','','运维与预览')
490.14　界面构造 node　node('div','pc-actions')
491.98　创建或交互 button　label
497.33　界面构造 node　node('section','pc-tier pc-debian')
497.75　界面构造 node　node('div','pc-tier-text')
498.15　界面构造 node　node('div','pc-symbol')
498.48　界面构造 node　node('div','pc-env-chips')
499.18　界面构造 node　node('span','pc-env-chip pc-verify-meta','核验中…')
499.73　界面构造 node　node('span','pc-stage','核验中')
501.18　界面构造 node　node('div','pc-tier-name')
501.61　界面构造 node　node('strong','','Debian 13')
504.17　界面构造 node　node('div','pc-tier-actions')
505.16　界面构造 node　node('div','pc-actions pc-deb-ops')
506.16　创建或交互 button　'启用 Debian'
507.3　动态状态 enable.id　'pc-install'
507.26　动态状态 enable.disabled　true
514.5　动态状态 internal.disabled　true
517.16　界面构造 node　node('span','pc-guest',held.length+' 个项目运行中')
522.18　界面构造 node　node('details','pc-installed')
522.57　界面构造 node　node('summary','','空间与部署')
523.15　界面构造 node　node('div','pc-details')
527.16　创建或交互 button　'重新检查'
528.3　动态状态 reload.id　'pc-review-package'
530.14　界面构造 node　node('div','pc-capacity-note')
531.15　界面构造 node　node('small','','未启用时不占系统资源，仅在需要断网沙箱时按需展开。')
539.4　创建或交互 location.setAttribute　'aria-busy'
539.46　创建或交互 reload.setAttribute　'aria-disabled'
540.4　动态状态 enable.disabled　true
545.35　动态状态 verified.dataset.checked　String(data.verified)
547.4　动态状态 badge.dataset.ready　String(data.ready)
548.33　动态状态 enable.disabled　!data.available
549.16　动态状态 internal.disabled　!data.ready
551.5　动态状态 primary.disabled　!data.ready
552.15　动态状态 inside.disabled　!data.ready
554.4　动态状态 location.dataset.verified　String(data.verified)
555.4　创建或交互 facts.replaceChildren　metric('安装位置',data.directory)
558.4　创建或交互 location.setAttribute　'aria-busy'
562.20　创建或交互 button　'移除专用系统'
563.4　动态状态 uninstall.id　'pc-uninstall'
566.16　创建或交互 button　'释放镜像缓存'
567.17　创建或交互 button　'修复镜像'
570.4　动态状态 repair.id　'pc-repair'
571.4　动态状态 purge.id　'pc-purge'
573.19　界面构造 node　node('section','pc-project-system')
589.13　界面构造 node　node('div','pc-popover '+cls)
590.3　创建或交互 pop.setAttribute　'role'
591.3　创建或交互 anchor.setAttribute　'aria-expanded'
594.4　创建或交互 anchor.setAttribute　'aria-expanded'
614.4　动态状态 pop.style.left　Math.round(left)+'px'
615.4　动态状态 pop.style.top　Math.round(ar.bottom-fr.top+6)+'px'
616.4　动态状态 pop.style.minWidth　Math.min(220,popW)+'px'
618.3　创建或交互 document.addEventListener　'pointerdown'
619.3　创建或交互 document.addEventListener　'keydown'
661.18　界面构造 node　node('div','pc-pop-loading','正在探测本机环境…')
665.5　创建或交互 pop.replaceChildren
672.16　界面构造 node　node('div','pc-pop-group')
673.17　界面构造 node　node('div','pc-pop-heading',title)
675.20　创建或交互 button　''
680.7　创建或交互 rowBtn.setAttribute　'role'
681.29　动态状态 rowBtn.dataset.ready　'false'
683.19　界面构造 node　node('span','pc-pop-badge')
684.7　动态状态 badge.dataset.kind　item.kind
684.36　动态状态 badge.dataset.icon　iconKind
685.38　界面构造 node　node('span','',item.badge||'SH')
686.18　界面构造 node　node('span','pc-pop-meta')
687.19　界面构造 node　node('b','',item.name)
687.42　界面构造 node　node('small','',item.ready===false?'未检测到或未启用':(item.detail||''))
700.15　创建或交互 button　''
701.5　创建或交互 btn.setAttribute　'role'
702.22　创建或交互 btn.setAttribute　'aria-checked'
703.16　界面构造 node　node('span','',label)
704.26　界面构造 node　node('small','',detail)
707.14　界面构造 node　node('div','pc-pop-group')
723.18　界面构造 node　node('div','pc-pop-group')
729.19　创建或交互 body.querySelector　'.pc-foot-ac'
730.16　创建或交互 footAc.setAttribute　'aria-pressed'
745.19　界面构造 node　node('div','pc-pop-group pc-pop-context')
746.20　界面构造 node　node('div','pc-pop-heading','工作区与历史')
747.18　界面构造 node　node('div','pc-pop-field')
748.19　界面构造 node　node('span','','项目')
752.4　动态状态 projSelect.id　'pc-terminal-project'
753.18　创建或交互 button　'＋'
757.25　创建或交互 projAdd.setAttribute　'aria-label'
761.20　界面构造 node　node('div','pc-pop-field')
762.21　界面构造 node　node('span','','环境')
766.4　动态状态 targetSelect.id　'pc-target'
771.19　界面构造 node　node('div','pc-pop-field')
772.20　界面构造 node　node('span','','历史')
790.3　动态状态 root.dataset.target　target
791.3　动态状态 root.dataset.project　current
792.3　动态状态 root.dataset.sessionId　session?String(session.session_id):''
793.3　动态状态 root.dataset.running　String(activeSession(session))
794.3　动态状态 root.dataset.exitCode　session?.exit_code!=null?String(session.exit_code):''
804.5　动态状态 perfBadge.dataset.state　'live'
809.5　动态状态 perfBadge.dataset.state　'live'
813.4　动态状态 perfBadge.dataset.state　'idle'
822.34　动态状态 status.dataset.state　tone
827.18　创建或交互 tabStrip?.active?.querySelector　'.pc-tab-close'
828.15　动态状态 tabClose.hidden　!live
829.15　创建或交互 body.querySelector　'#pc-start'
832.38　动态状态 start.disabled　blocked
891.13　界面构造 node　node('div','pc-pty-bar')
907.16　创建或交互 button　''
913.3　动态状态 newTab.id　'pc-new-tab'
913.48　创建或交互 newTab.setAttribute　'aria-label'
915.20　创建或交互 button　''
916.3　动态状态 launchMenu.id　'pc-launch-menu'
917.3　创建或交互 launchMenu.setAttribute　'aria-label'
918.3　创建或交互 launchMenu.setAttribute　'aria-haspopup'
918.51　创建或交互 launchMenu.setAttribute　'aria-expanded'
937.4　动态状态 bar.dataset.empty　'true'
938.16　界面构造 node　node('div','pc-new-split')
943.15　界面构造 node　node('div','pc-pty-tools')
944.19　创建或交互 button　''
945.3　动态状态 searchBtn.id　'pc-search'
945.68　创建或交互 searchBtn.setAttribute　'aria-label'
947.3　动态状态 searchBtn.hidden　!session
948.17　创建或交互 button　''
949.3　动态状态 moreBtn.id　'pc-more'
950.3　创建或交互 moreBtn.setAttribute　'aria-label'
951.3　创建或交互 moreBtn.setAttribute　'aria-haspopup'
951.48　创建或交互 moreBtn.setAttribute　'aria-expanded'
959.16　界面构造 node　node('div','pc-empty')
959.46　界面构造 node　node('div','pc-prompt')
960.4　创建或交互 prompt.setAttribute　'aria-hidden'
961.21　界面构造 node　node('div','pc-empty-actions')
962.16　创建或交互 button　target==='windows'?'立即开启终端':'进入 Debian 终端'
967.4　动态状态 start.id　'pc-start'
970.5　动态状态 start.hidden　true
971.23　创建或交互 button　'前往环境创建容器'
973.24　界面构造 node　node('h2','',target==='windows'?'Aieyra Terminal':'Debian 13 容器终端')
974.5　界面构造 node　node('small','',missing?'当前项目尚未创建 Debian 容器，前往「环境」一键启用后即可使用。':target==='windows'?'原生 PowerShell 7 · TrueColor 真彩 · Tab 智能补全 · 支…
976.17　界面构造 node　node('div','pc-quick-chips')
977.5　创建或交互 chips.setAttribute　'role'
977.40　创建或交互 chips.setAttribute　'aria-label'
979.17　创建或交互 button　''
```

## computer.mjs

`核心/OS/Program/os/computer.mjs`

产品与共享层 · 原登记消费 ctrl.pty-pill · 直接引用 app.mjs

```text
985.6　动态状态 chip.dataset.icon　iconKind
986.36　界面构造 node　node('span','',preset.badge)
994.10　界面构造 node　node('div','pc-terminal-stage')
995.4　创建或交互 stage.addEventListener　'mousedown'
1011.17　界面构造 node　node('footer','pc-term-footer')
1012.18　创建或交互 button　''
1016.13　界面构造 node　node('span','',truncateDisplayPath(currentCwd,current==='默认项目'?'项目工作区':current))
1021.20　界面构造 node　node('span','pc-foot-shell')
1021.49　动态状态 shellPill.dataset.icon　badgeKind
1022.40　界面构造 node　node('span','',badgeText)
1023.14　界面构造 node　node('span','pc-foot-perf','')
1024.20　界面构造 node　node('div','pc-foot-right')
1025.17　界面构造 node　node('span','','补全')
1026.17　创建或交互 button　''
1029.5　创建或交互 acPill.setAttribute　'aria-pressed'
1032.4　创建或交互 acPill.setAttribute　'aria-pressed'
1034.18　创建或交互 button　''
1040.36　界面构造 node　node('span','','Eyra')
1060.12　创建或交互 body.replaceChildren
1060.35　动态状态 body.dataset.page　page
1099.36　创建或交互 body.querySelector　'.pc-detail'
1099.84　创建或交互 body.querySelector　'.pc-installed'
1107.3　创建或交互 body.replaceChildren
1108.16　创建或交互 body.querySelector　'.pc-detail'
1110.3　创建或交互 body.querySelector　'.pc-installed'
1112.24　创建或交互 detail?.querySelector　'summary'
1112.66　创建或交互 document.getElementById　focused
1139.2　创建或交互 document.addEventListener　'workspace-view-change'
1139.61　创建或交互 document.addEventListener　'visibilitychange'
1140.2　创建或交互 window.addEventListener　'beforeunload'
1165.25　创建或交互 body.querySelector　'.lib-form'
1184.48　创建或交互 host.replaceChildren
1186.4　动态状态 activity.hidden　true
1186.25　创建或交互 activity.replaceChildren
1187.4　创建或交互 body.replaceChildren
1187.27　创建或交互 head.replaceChildren
```

## launcher.css

`核心/OS/Program/os/launcher.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
2.1　样式 body #os-home
3.2　变量 --launch-size　clamp(48px,min(4.7vw,8vh),60px)
6.1　样式 body #os-home .os-viewport
7.1　样式 body #os-home .os-world
8.1　样式 #os-home[data-desktop-visible=false]>*
9.1　样式 #os-tasks
15.1　样式 #os-tasks[hidden],#os-home .os-clock[hidden]
16.1　样式 #os-tasks button
20.1　样式 #os-tasks button:focus-visible,.task-confirm button:focus-visible,#os-home .os-clock:focus-visible
23.1　样式 #os-tasks #os-time
28.1　样式 #os-tasks #os-time,#os-home .os-clock
31.1　样式 #os-time span+span
32.1　样式 #os-launcher
34.1　样式 #os-launcher button span,#system-windows .os-caption-icon
38.2　变量 --icon-rim　rgb(255 255 255 / .36)
41.1　样式 #os-launcher button span
44.1　样式 #os-launcher button span::after,#system-windows .os-caption-icon::after
53.1　样式 #os-tasks #os-launcher button
54.2　变量 --launch-size　clamp(42px,5cqw,50px)
57.1　样式 #os-launcher svg,#system-windows .os-caption-icon svg
61.1　样式 #os-launcher button:is(:hover,:focus-visible) span,#system-windows .os-caption-icon:is(:hover,:focus-visible)
62.2　变量 --icon-rim　rgb(255 255 255 / .7)
64.1　样式 #system-windows .os-caption-icon:focus-visible
64.48　变量 --icon-rim　var(--ui-accent,currentColor)
65.1　样式 #os-launcher button[aria-expanded=true] span
66.2　变量 --icon-rim　var(--launch-color)
68.1　样式 #os-launcher button[aria-pressed=true] span
69.1　样式 #os-launcher button::after
73.1　样式 #os-launcher button[data-running]::after
74.1　样式 #os-launcher button[aria-pressed=true]::after
75.1　样式 #os-launcher button[data-busy]::after
76.1　样式 #os-launcher button::before
81.1　样式 #os-launcher button:last-child::before
82.1　样式 #os-launcher button:is(:hover,:focus-visible)::before
83.1　样式 #os-launcher button:active span
84.1　样式 #os-home .os-clock
89.1　样式 #os-home .os-clock[data-raised]
90.1　样式 #os-home .os-clock[data-moving]
91.1　样式 .os-clock span:first-child
92.1　样式 .os-clock span+span
93.1　条件或定义 @container (max-width:360px)
94.2　样式 #os-tasks #os-time
95.2　样式 #os-time span+span
96.2　样式 #os-tasks #os-launcher button
96.32　变量 --launch-size　clamp(32px,13.6cqw,42px)
97.2　样式 #os-launcher
99.1　条件或定义 @container (max-width:240px)
100.2　样式 #os-tasks #os-launcher button
100.32　变量 --launch-size　clamp(24px,15cqw,34px)
101.2　样式 #os-tasks #os-time
102.2　样式 #os-launcher
104.1　条件或定义 @media(prefers-reduced-motion:no-preference)
105.2　样式 body:not(.reduce-motion) :is(#os-launcher button span,#os-time,#system-windows .os-caption-icon)
108.2　样式 body:not(.reduce-motion) #os-launcher button::before
109.2　样式 body:not(.reduce-motion) #os-launcher button:is(:hover,:focus-visible)::before
110.2　样式 body:not(.reduce-motion) #os-launcher button::after
111.2　样式 body:not(.reduce-motion) .task-confirm[open]
113.1　条件或定义 @keyframes desktop-enter
113.26　样式 from
113.67　样式 to
114.1　条件或定义 @layer aieyra-workspace
115.2　样式 body[data-view=home][data-chat-expanded=false] #screen
116.2　样式 body[data-view=home][data-chat-expanded=false] #screen>.chat-layer-mini
117.2　样式 body[data-view=home][data-chat-expanded=false] :is(#screen .chat-layer-surface,#bottom-bar,#stage,#shell-work-stage,#home-work-documents),body[data-view=home][data-chat-expanded=false] :is(#screen .chat-…
118.2　样式 body[data-view=home][data-chat-expanded=false]:not([data-chat-closing=true]) :is(#screen .chat-layer-surface,#bottom-bar,#stage,#shell-work-stage,#home-work-documents)
119.2　样式 body[data-session-overlay=true] #view-surface
122.1　样式 .task-confirm
123.1　样式 .task-confirm::backdrop
124.1　样式 .task-confirm h2
125.1　样式 .task-confirm p
126.1　样式 .task-options
127.1　样式 .task-options button
128.1　样式 .task-options button:last-child
129.1　样式 .task-options button:hover
130.1　条件或定义 @media (max-width:440px),(max-height:260px)
131.2　样式 .task-confirm
132.2　样式 .task-confirm h2
133.2　样式 .task-confirm p
134.2　样式 .task-options
135.2　样式 .task-options button
137.1　样式 #system-windows
141.1　样式 #system-windows .os-float[data-spatial-card]:not([data-maximized=true])
142.2　变量 --cut-offset　calc(var(--launch-size) / 2)
143.2　变量 --cut-r　calc(var(--launch-size) / 2 + 5px)
148.1　样式 #system-windows .os-float[data-spatial-card]:not([data-maximized=true])>.os-caption-icon
151.1　样式 #system-windows .os-float[data-spatial-card]:not([data-maximized=true])>.os-card-surface
179.2　变量 --shoulder　calc(var(--cut-r) + 9px)
180.2　变量 --tangent　calc(var(--cut-r) * .984)
186.1　样式 #system-windows .os-float[data-spatial-card]:not([data-maximized=true],[data-card-variant=half-embed])>.os-card-surface::after
191.1　样式 #system-windows .os-float[data-spatial-card][data-active]:not([data-maximized=true])>.os-caption-icon
192.2　变量 --icon-rim　color-mix(in srgb,var(--task-tint,#99d8ff) 72%,white)
195.1　样式 #system-windows .os-float[data-spatial-card][data-active]:not([data-maximized=true])>.os-card-surface
199.1　样式 #system-windows .os-float[data-spatial-card]>.os-card-surface
201.1　样式 #system-windows .os-float[data-spatial-card][data-card-variant=half-embed]:not([data-maximized=true])>.os-card-surface
204.1　样式 #system-windows .os-float[data-spatial-card][data-card-variant=half-embed]:not([data-maximized=true]) .os-caption
207.1　样式 #system-windows .os-float[data-spatial-card] .os-caption
212.1　样式 #system-windows .os-float[data-spatial-card][data-maximized=true]>.os-caption-icon
215.1　样式 #system-windows .os-float[data-spatial-card][data-maximized=true]>.os-card-surface
218.1　样式 #system-windows .os-float[data-spatial-card][data-maximized=true] .os-caption
221.1　样式 #system-windows .os-float[data-spatial-card] .os-caption-control
222.1　样式 #system-windows .os-float[data-folding], #system-windows .os-float[data-folding]>.os-card-surface
224.1　样式 #system-windows .os-float[data-folding]>.os-caption-icon
225.1　样式 #system-windows .os-float[data-folding] .os-window-grip
226.1　样式 #system-windows .os-float:is([data-revealing],[data-folding])>.os-card-surface
227.1　样式 #system-windows[data-away]
228.1　样式 #system-windows .os-float .os-card-surface>:is(.pc-window,#servers-view), #system-windows .os-float>:is(.pc-window,#servers-view)
230.1　样式 #system-windows #servers-view .app-main
231.1　样式 #system-windows .pc-frame
232.1　样式 #system-windows .pc-frame .pc-head
233.1　样式 #system-windows .pc-frame .pc-head :is(button.glass-select,select)
234.1　样式 #system-windows .pc-main
235.1　样式 #system-windows #system-environment-view .pc-frame
236.1　样式 #system-windows .pc-main[data-page=environment] :is(.pc-tier,.pc-project-system)
237.1　样式 #system-windows .pc-main[data-page=environment]
238.1　条件或定义 @media(prefers-reduced-motion:reduce)
238.39　样式 #os-launcher button span
239.1　样式 .os-window-menu
240.1　样式 .os-window-menu .ui-menu-action
242.1　样式 .os-camera.canvas-toolbar
243.1　样式 .os-camera.canvas-toolbar[hidden]
```

## launcher.mjs

`核心/OS/Program/os/launcher.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas · 直接引用 app.mjs、computer.mjs、system-tasks.mjs

```text
16.38　创建或交互 document.createElement　'span'
49.33　创建或交互 root.ownerDocument.querySelector　'dialog:modal'
61.39　创建或交互 node.addEventListener　'wheel'
66.13　创建或交互 document.createElement　'div'
66.49　创建或交互 document.createElement　'div'
66.85　创建或交互 document.createElement　'nav'
67.13　创建或交互 document.getElementById　'system-windows'
68.2　动态状态 view.className　'os-viewport'
68.31　动态状态 world.className　'os-world'
70.2　动态状态 tools.className　'os-camera'
70.30　创建或交互 tools.setAttribute　'aria-label'
79.3　动态状态 world.style.transform　'translate3d('+x+'px,'+y+'px,0) scale('+scale+')'
82.2　创建或交互 root.classList.add　'canvas-surface'
82.39　动态状态 root.dataset.localZoom　''
82.65　动态状态 root.tabIndex　-1
85.23　创建或交互 pane.querySelectorAll　'.os-float-layer:not([hidden]) .os-float[data-window]'
88.46　创建或交互 pane.querySelector　'[data-moving]'
90.3　动态状态 clock.style.left　at.x+'px'
90.30　动态状态 clock.style.top　at.y+'px'
98.22　创建或交互 pane.querySelector　'.os-float-layer:not([hidden]) .os-float[data-maximized=true]'
118.22　创建或交互 pane.querySelectorAll　'.os-float[data-window]'
121.21　创建或交互 pane.querySelector　'[data-active][data-maximized=true]'
133.3　创建或交互 toggle.setAttribute　'aria-expanded'
134.3　动态状态 clock.inert　!on
134.19　创建或交互 clock.toggleAttribute　'data-raised'
137.4　动态状态 clock.hidden　false
144.35　动态状态 clock.hidden　true
148.2　创建或交互 toggle.addEventListener　'click'
158.2　创建或交互 clock.addEventListener　'keydown'
165.2　创建或交互 clock.addEventListener　'pointerdown'
167.47　动态状态 clock.dataset.raised　''
171.34　动态状态 clock.dataset.moving　''
175.2　创建或交互 pane.addEventListener　'pointerdown'
176.2　创建或交互 document.getElementById('os-launcher').addEventListener　'click'
176.2　创建或交互 document.getElementById　'os-launcher'
177.2　创建或交互 pane.addEventListener　'pointerdown'
181.15　动态状态 root.dataset.dragging　'true'
182.2　创建或交互 document.addEventListener　'keydown'
184.6　创建或交互 pane.querySelector　'.os-float-layer:not([hidden])'
184.59　创建或交互 document.querySelector　'dialog[open],:popover-open'
188.3　动态状态 tools.hidden　!visible
194.13　创建或交互 document.getElementById　'os-home'
194.52　创建或交互 document.getElementById　'os-tasks'
195.13　创建或交互 document.createElement　'div'
195.50　创建或交互 document.createElement　'button'
196.2　创建或交互 bar.setAttribute　'aria-label'
197.14　创建或交互 document.createElement　'time'
198.2　动态状态 clock.className　'os-clock'
198.29　动态状态 clock.id　'os-clock'
198.49　动态状态 clock.hidden　true
198.67　动态状态 clock.inert　true
198.84　动态状态 clock.tabIndex　0
200.2　动态状态 toggle.id　'os-time'
201.2　创建或交互 toggle.setAttribute　'aria-expanded'
201.47　创建或交互 toggle.setAttribute　'aria-controls'
202.43　创建或交互 document.createElement　'span'
202.74　创建或交互 document.createElement　'span'
203.2　动态状态 dock.id　'os-launcher'
210.17　创建或交互 document.createElement　'button'
210.55　创建或交互 document.createElement　'span'
211.25　动态状态 button.id　'launch-'+id
211.48　动态状态 button.dataset.app　id
212.4　创建或交互 button.setAttribute　'aria-label'
212.43　动态状态 button.dataset.label　name
213.4　创建或交互 button.style.setProperty　'--launch-color'
213.52　创建或交互 button.setAttribute　'aria-expanded'
215.4　动态状态 button.onclick　async()=>{try{await open();}catch(e){report(e.message);}}
231.3　创建或交互 toggle.setAttribute　'aria-label'
237.3　动态状态 root.inert　!visible
237.23　动态状态 bar.hidden　!visible
237.64　动态状态 root.dataset.desktopVisible　String(visible)
243.2　创建或交互 document.addEventListener　'visibilitychange'
```

## library.css

`核心/OS/Program/os/library.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
1.1　样式 .pc-frame .pc-main[data-page=library]
2.1　样式 .lib-page
3.1　样式 .lib-page :is(.lib-list,.lib-item)
4.1　样式 .lib-list
5.1　样式 .pc-frame .lib-list button
10.1　样式 .pc-frame .lib-list button:hover:enabled
11.1　样式 .pc-frame .lib-list button.lib-row
12.1　样式 .pc-frame .lib-list button.pc-primary
16.1　样式 .pc-frame .lib-list button.pc-primary:hover:enabled
19.1　样式 .pc-frame .lib-list svg.lib-nav-ico
20.1　样式 .pc-frame .lib-list button[aria-pressed=true]
24.1　样式 .lib-page :is(.lib-meta,.lib-form,.lib-test)
25.1　样式 .lib-page :is(.lib-form,.lib-test) label
26.1　样式 .lib-page :is(.lib-form,.lib-test) :is(input,textarea)
27.1　样式 .lib-page .lib-form [name=code]
28.1　样式 .lib-page :is(h2,small)
29.1　样式 .lib-page :is(.lib-form,.lib-test) button
30.1　样式 .lib-page pre
31.1　样式 .lib-page .lib-roles
32.1　样式 .lib-page .lib-roles :is(label,input)
33.1　样式 .lib-page .lib-roles legend
34.1　样式 .lib-page .lib-roles input
35.1　样式 .lib-facts,.lib-history
36.1　样式 .lib-facts b
37.1　样式 .lib-history pre
38.1　样式 .lib-meta :is(small,summary)
39.1　条件或定义 @container pc (width < 665px)
40.2　样式 .lib-page
41.2　样式 .lib-page .lib-list
42.2　样式 .lib-page .lib-list button
45.1　样式 .lib-page .lib-roles label
46.1　样式 .lib-page .lib-roles input
47.1　样式 .lib-page .lib-item
48.1　样式 .lib-page .lib-meta,.lib-page .lib-test
49.1　样式 .lib-page .lib-facts
50.1　样式 .lib-page .lib-history-meta
52.1　样式 .lib-page .lib-ledger-bar,.lib-page .lib-query,.lib-page .lib-pages
53.1　样式 .lib-page .lib-ledger-bar h2
54.1　样式 .lib-page .lib-ledger-bar button
55.1　样式 .lib-page .lib-pages
56.1　样式 .lib-page .lib-query input
57.1　样式 .lib-page .lib-query input::placeholder
58.1　样式 .lib-page .lib-query input
59.1　样式 .lib-page .lib-query input:focus-visible
60.1　样式 .lib-page .lib-ledger
61.1　样式 .lib-page .lib-history
62.1　样式 .lib-page .lib-history+.lib-history
63.1　样式 .lib-page .lib-history-meta
64.1　样式 .lib-page .lib-history-meta time
65.1　样式 .lib-page .lib-history>b
66.1　样式 .lib-page .lib-trace>summary::after
67.1　样式 .lib-page .lib-trace summary:hover strong
68.1　样式 .lib-history>.lib-history-body
69.1　样式 .lib-page .lib-history>b
70.1　样式 .lib-page .lib-trace summary
71.1　样式 .lib-page .lib-trace strong::after
72.1　样式 .lib-page .lib-trace[open] strong::after
73.1　样式 .lib-page .lib-trace dl
74.1　样式 .lib-page .lib-trace dt
75.1　样式 .lib-page .lib-trace dd
76.1　条件或定义 @container pc (width < 440px)
77.2　样式 .lib-page .lib-trace dl
78.2　样式 .lib-page .lib-history
79.2　样式 .lib-page .lib-history-meta time
83.1　样式 .lib-ico,.lib-group-ico,.lib-search-ico
84.1　样式 .lib-hero
85.1　样式 .lib-eyra-pill,.lib-count-pill
89.1　样式 .lib-eyra-pill
93.1　样式 .lib-counts
94.1　样式 .lib-count-pill
97.1　样式 .lib-search-row
98.1　样式 .lib-search-wrap
99.1　样式 .lib-search-ico
100.1　样式 .lib-filter
104.1　样式 .pc-frame .lib-icon-btn
108.1　样式 .pc-frame .lib-icon-btn:hover:enabled
109.1　样式 .lib-directory,.lib-group
110.1　样式 .lib-group-grid
111.1　样式 .lib-departments
112.1　样式 .pc-frame .lib-departments[hidden]
113.1　样式 .lib-department
118.1　样式 .lib-dept-ico
122.1　样式 .lib-dept-meta
123.1　样式 .lib-department b
124.1　样式 .lib-department span
125.1　样式 .lib-department small
129.1　样式 .lib-department code
130.1　样式 .lib-filter::placeholder
131.1　样式 .lib-filter:focus-visible
132.1　样式 .lib-department:hover
133.1　条件或定义 @media(prefers-reduced-motion:no-preference)
134.2　样式 body:not(.reduce-motion) .lib-department
136.1　样式 .lib-directory h3
140.1　样式 .lib-directory .lib-group:first-child h3
141.1　样式 .lib-capability
146.1　样式 .lib-capability:has(details[open])
147.1　样式 .lib-capability:focus-within,.lib-capability:hover
148.1　样式 .lib-capability[data-state=ready]
149.1　样式 .lib-capability[data-state=paused]
150.1　样式 .lib-capability details
151.1　样式 .lib-capability summary
155.1　样式 .lib-cap-ico
159.1　样式 .lib-cap-ico[data-kind=file]
160.1　样式 .lib-cap-ico[data-kind=terminal]
161.1　样式 .lib-cap-ico[data-kind=globe]
162.1　样式 .lib-cap-ico[data-kind=media]
163.1　样式 .lib-cap-ico[data-kind=link]
164.1　样式 .lib-cap-ico[data-kind=spark]
165.1　样式 .lib-cap-copy
166.1　样式 .lib-cap-copy b
167.1　样式 .lib-cap-copy small
168.1　样式 .lib-obs-dot
171.1　样式 .lib-capability[data-state=paused] .lib-obs-dot
172.1　样式 .lib-last
173.1　样式 .lib-assigned
174.1　样式 .lib-assigned span
175.1　样式 .pc-frame .lib-steps
179.1　样式 .pc-frame .lib-steps li
180.2　变量 --signal　var(--ui-text-2,#a8b7cf)
186.1　样式 .pc-frame .lib-steps li[data-state=pass]
186.42　变量 --signal　var(--ui-accent,#a9c8fa)
187.1　样式 .pc-frame .lib-steps li[data-state=blocked]
187.45　变量 --signal　var(--ui-error,#ffb1ad)
188.1　样式 .pc-frame .lib-steps li[data-state=warn]
188.42　变量 --signal　var(--ui-warning,#ffcb88)
189.1　样式 .pc-frame .lib-steps li:is(:hover,:focus-visible)
190.1　样式 .pc-frame .lib-steps li:focus-visible
191.1　样式 .pc-frame .lib-steps li svg
192.1　样式 .pc-frame .lib-steps li[data-state=pass] svg circle
193.1　样式 .pc-frame .lib-steps li[data-state=pass] svg path
194.1　样式 .pc-frame .lib-steps li[data-state=idle] svg circle
195.1　样式 .pc-frame .lib-last
199.1　样式 .pc-frame .lib-last[data-note]
200.1　样式 .pc-frame .lib-assigned span[data-present]
201.1　样式 .pc-frame .lib-assigned span[data-present]::before
204.1　样式 .pc-frame .lib-assigned span[data-present=admitted]::before
205.1　条件或定义 @container (max-width:760px)
206.2　样式 .pc-frame .lib-steps
207.2　样式 .lib-capability details
208.2　样式 .lib-page :is(.lib-list,.lib-item)
210.1　条件或定义 @container (max-width:415px)
210.30　样式 .pc-frame .lib-steps
212.1　样式 .pc-frame .lib-directory [hidden],.pc-frame .lib-warning[hidden],.pc-frame .lib-summary[hidden]
213.1　样式 .pc-frame .lib-summary
214.1　样式 .pc-frame .lib-warning
215.1　样式 .pc-frame .lib-capability summary,.pc-frame .lib-list button
216.1　样式 .pc-frame .lib-capability[data-enabled=false]:not(:focus-within,:hover) summary
217.1　样式 .pc-frame .lib-capability[data-blocked] summary b::after
218.1　条件或定义 @container (max-width:520px)
219.2　样式 .lib-page
222.1　样式 .pc-frame #lib-directory[aria-pressed=true]
223.1　样式 .pc-frame .lib-capability summary::after,.pc-frame .lib-capability summary::before
```

## library.mjs

`核心/OS/Program/os/library.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
18.14　创建或交互 document.createElement　'label'
18.54　创建或交互 document.createElement　multi?'textarea':'input'
20.2　创建或交互 control.setAttribute　'aria-label'
26.19　界面构造 node　node('section','lib-page')
26.51　界面构造 node　node('div','lib-list')
26.80　界面构造 node　node('article','lib-item')
38.4　创建或交互 directory.setAttribute　'aria-pressed'
39.15　创建或交互 records.setAttribute　'aria-pressed'
39.60　创建或交互 right.replaceChildren
40.15　界面构造 node　node('form','lib-form')
41.16　界面构造 node　node('h2','','候选版本')
41.37　界面构造 node　node('small','','Debian 13 /bin/sh 从标准输入读取，向标准输出写入')
43.15　创建或交互 button　'保存候选'
43.48　动态状态 save.id　'lib-save'
45.4　动态状态 form.onsubmit　e=>{e.preventDefault();const d=Object.fromEntries(new FormData(form));void run('propose',{draft:d},restart);}
49.4　创建或交互 directory.setAttribute　'aria-pressed'
52.14　界面构造 node　node('div','lib-ledger-bar')
52.51　界面构造 node　node('h2','','项目记录')
52.78　界面构造 node　node('small')
53.16　创建或交互 button　'成果目录'
56.15　界面构造 node　node('form','lib-query')
56.46　界面构造 node　node('input')
56.67　创建或交互 button　'查找'
57.24　动态状态 input.id　'lib-search'
58.48　创建或交互 input.setAttribute　'aria-label'
60.15　界面构造 node　node('section','lib-ledger')
60.50　界面构造 node　node('div','lib-pages')
61.15　创建或交互 button　'较新记录'
62.15　创建或交互 button　'较早记录'
63.4　动态状态 more.id　'lib-older'
63.24　动态状态 back.id　'lib-newer'
63.68　动态状态 pager.hidden　true
64.4　创建或交互 records.setAttribute　'aria-pressed'
65.4　创建或交互 right.replaceChildren　bar
66.20　创建或交互 left.querySelectorAll　'[data-tool]'
66.57　创建或交互 el.setAttribute　'aria-pressed'
69.16　界面构造 node　node('div','lib-history')
69.50　界面构造 node　node('div','lib-history-body')
70.17　界面构造 node　node('b','',icons[r.Action]||'•')
71.5　动态状态 line.dataset.action　r.Action
71.34　动态状态 line.dataset.position　String(r.Position)
72.16　界面构造 node　node('div','lib-history-meta')
73.17　界面构造 node　node('span','',r.Actor)
73.41　界面构造 node　node('span','',receiptStatus(r))
74.29　界面构造 node　node('span','',r.Millis+' ms')
75.17　界面构造 node　node('time','',new Date(r.Time).toLocaleString('zh-CN',{hour12:false}))
76.19　界面构造 node　node('details','lib-trace')
76.52　界面构造 node　node('summary')
76.74　界面构造 node　node('dl')
77.17　界面构造 node　node('strong','',r.Tool+' v'+r.Version)
78.48　界面构造 node　node('dt','',key)
78.66　界面构造 node　node('dd','',val)
101.17　创建或交互 button　'成果'
102.22　创建或交互 line.querySelector　'pre'
103.38　创建或交互 open.setAttribute　'aria-expanded'
104.7　动态状态 open.disabled　true
108.20　界面构造 node　node('pre','',result.value)
108.49　创建或交互 open.setAttribute　'aria-expanded'
109.72　动态状态 open.disabled　false
111.6　创建或交互 open.setAttribute　'aria-expanded'
117.5　创建或交互 list.setAttribute　'aria-busy'
117.43　动态状态 pager.inert　true
124.6　创建或交互 list.replaceChildren　...rows.map(render)
125.34　界面构造 node　node('small','',!page.Total?'当前项目尚无运行记录。':next?'这批记录没有匹配项，可继续查找。':'没有找到匹配的记录。')
126.6　动态状态 back.disabled　offsets.length===1
126.39　动态状态 more.disabled　!next
128.6　动态状态 pager.hidden　back.disabled&&more.disabled
130.41　创建或交互 list.setAttribute　'aria-busy'
130.80　动态状态 pager.inert　false
132.4　动态状态 form.onsubmit　e=>{e.preventDefault();void load([0],input.value.trim());}
133.4　动态状态 input.oninput　()=>{if(!input.value)void load([0],'');}
137.4　创建或交互 directory.setAttribute　'aria-pressed'
139.4　创建或交互 records.setAttribute　'aria-pressed'
141.20　创建或交互 left.querySelectorAll　'[data-tool]'
141.57　创建或交互 el.setAttribute　'aria-pressed'
142.4　创建或交互 right.replaceChildren
143.33　界面构造 node　node('p','','版本校验失败，请切换至完整版本。')
148.14　界面构造 node　node('div','pc-actions')
148.44　界面构造 node　node('div','lib-meta')
149.15　界面构造 node　node('h2','',asset.description)
149.47　界面构造 node　node('small','','v'+item.version)
150.16　界面构造 node　node('div','lib-facts')
152.18　界面构造 node　node('details','pc-detail')
154.19　界面构造 node　node('summary','','源码和样例')
154.46　界面构造 node　node('pre','',asset.code)
154.72　界面构造 node　node('small','','输入')
154.94　界面构造 node　node('pre','',asset.sample)
154.122　界面构造 node　node('small','','预期')
154.144　界面构造 node　node('pre','',asset.expected)
154.174　界面构造 node　node('small','','SHA-256 '+asset.SourceHash)
154.221　界面构造 node　node('small','',asset.Input+' '+asset.Output)
154.270　界面构造 node　node('small','',asset.Permissions.join(' '))
155.19　界面构造 node　node('div','pc-actions')
156.15　创建或交互 button　'新版本'
160.17　创建或交互 button　item.verified?'重新验证':'验证样例'
161.4　动态状态 verify.id　'lib-verify'
164.34　界面构造 node　node('small','','验证会在临时容器中执行该脚本。容器关闭网络和项目目录访问，超时自动停止。')
167.16　界面构造 node　node('fieldset','lib-roles')
167.58　界面构造 node　node('legend','','允许调用的成员')
169.17　界面构造 node　node('label')
169.37　界面构造 node　node('input')
172.26　创建或交互 roles.querySelectorAll　':checked'
173.17　创建或交互 button　active?'更新授权':'在此项目启用'
174.4　动态状态 permit.id　'lib-activate'
175.18　界面构造 node　node('div','pc-actions')
177.38　创建或交互 button　'回退至 '+grant.Previous
181.20　创建或交互 button　'停用'
183.14　界面构造 node　node('div','lib-test')
183.95　界面构造 node　node('pre')
184.4　创建或交互 result.setAttribute　'aria-live'
184.46　动态状态 result.hidden　true
187.5　动态状态 result.hidden　false
188.5　动态状态 result.dataset.sha　res.receipt.Digest
192.16　界面构造 node　node('div','pc-actions')
192.47　创建或交互 button　'试运行'
192.82　动态状态 trial.id　'lib-trial'
193.26　创建或交互 button　'运行并保存'
193.74　动态状态 save.id　'lib-run'
198.12　创建或交互 button　''
199.4　动态状态 b.id　id
200.14　创建或交互 document.createElementNS　'svg'
201.4　创建或交互 svg.setAttribute　'viewBox'
201.44　创建或交互 svg.setAttribute　'aria-hidden'
201.83　创建或交互 svg.setAttribute　'class'
202.36　创建或交互 document.createElementNS　'path'
202.98　创建或交互 p.setAttribute　'd'
203.17　界面构造 node　node('span','',label)
211.7　创建或交互 right.querySelector　'.lib-directory'
212.5　创建或交互 right.querySelector　'.lib-filter'
216.19　创建或交互 left.querySelectorAll　'button'
216.51　创建或交互 b.setAttribute　'aria-pressed'
221.16　创建或交互 button　''
222.4　动态状态 entry.dataset.tool　item.id+'@'+item.version
223.17　界面构造 node　node('b','',item.id)
223.38　界面构造 node　node('small','',item.version+' · '+(item.broken?'异常':active?'就绪':item.verified?'已验':'候选'))
```

## app-servers.css

`核心/OS/Program/os/servers/app-servers.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
1.1　条件或定义 @scope (#servers-view)
2.1　样式 .sv-cover
3.1　样式 .sv-cover svg,.sv-cover img
4.1　样式 .sv-cover .sv-art rect
5.1　样式 .sv-cover .sv-art path
6.1　样式 .sv-cover .sv-art .lamp
7.1　样式 .sv-cover[data-state=ok] .sv-art .lamp
8.1　样式 .sv-cover[data-state=error] .sv-art .lamp
10.1　样式 .sv-cover::after
11.1　样式 .sv-cover[data-state=ok]::after
12.1　样式 .sv-cover[data-state=error]::after
13.1　样式 .sv-cover-edit
14.1　样式 .sv-cover-edit:hover,.sv-cover-edit:focus-visible
15.1　样式 .sv-cover-edit:active
17.1　样式 .sv-rows,.sv-manage-rowss
18.1　样式 .sv-row
25.1　样式 .sv-row:hover,.sv-row:focus-visible
26.1　样式 .sv-copy
27.1　样式 .sv-copy strong
28.1　样式 .sv-sub,.sv-state
29.1　样式 .sv-state
30.1　样式 .sv-state[data-state=ok]
31.1　样式 .sv-state[data-state=error]
32.1　样式 .sv-cells
33.1　样式 .sv-cell
34.1　样式 .sv-cell small,.sv-cell b,.sv-cell em
35.1　样式 .sv-cell small
36.1　样式 .sv-cell b
37.1　样式 .sv-cell em
38.1　样式 .sv-bar
39.1　样式 .sv-bar i
40.1　样式 .sv-bar i[data-level=high]
41.1　样式 .sv-bar i[data-level=critical]
42.1　条件或定义 @media (max-width:1100px)
42.29　样式 .sv-row
42.83　样式 .sv-cells
43.1　样式 .sv-empty
46.1　样式 .sv-add
47.1　样式 .sv-add i
48.1　样式 .sv-add svg
49.1　样式 .sv-add:hover,.sv-add:focus-visible
50.1　样式 .sv-add:active
51.1　样式 .app-main:has(#sv-v-list:not([hidden]) .sv-rows:empty)
52.1　样式 #sv-v-list:has(.sv-rows:empty) .sv-add
53.1　样式 #sv-v-list:has(.sv-rows:empty) .sv-add i
55.1　样式 .sv-hero
56.1　样式 .sv-hero .sv-cover
57.1　样式 .sv-identity
58.1　样式 .sv-identity h1
59.1　样式 .sv-identity p
60.1　样式 .sv-address
61.1　样式 #sv-d-address
62.1　样式 #sv-d-address[data-hidden=false]
63.1　样式 .sv-link
64.1　样式 .sv-link:hover,.sv-link:focus-visible
65.1　样式 .sv-actions
66.1　样式 .sv-error
67.1　样式 .sv-tiles
68.1　样式 .sv-mini-ico
69.1　样式 .sv-tile
70.2　变量 --sv-accent　#8ec8ff
76.1　样式 .sv-tile[data-kind=cpu]
76.27　变量 --sv-accent　#7ef7d0
77.1　样式 .sv-tile[data-kind=mem]
77.27　变量 --sv-accent　#88c4ff
78.1　样式 .sv-tile[data-kind=net]
78.27　变量 --sv-accent　#c9a8ff
79.1　样式 .sv-tile[data-kind=io]
79.26　变量 --sv-accent　#ffd48a
80.1　样式 .sv-tile-head
81.1　样式 .sv-tile small
82.1　样式 .sv-tile small .sv-mini-ico
83.1　样式 .sv-tile b
84.1　样式 .sv-tile-foot
85.1　样式 .sv-tile-foot span
86.1　样式 .sv-tile-foot span:last-child
87.1　样式 .sv-chart
88.1　样式 .sv-chart .line
89.1　样式 .sv-chart .area
90.1　样式 .sv-columns
91.1　样式 .sv-columns h2
93.1　样式 .sv-lines:empty::after
94.1　样式 .sv-lines
95.1　样式 .sv-line
96.1　样式 .sv-line-top
97.1　样式 .sv-line-top span
98.1　样式 .sv-line-top b
99.1　样式 .sv-line em
100.1　样式 .sv-none
102.1　样式 .sv-terminal
107.1　样式 .sv-terminal > header
111.1　样式 #sv-t-screen
112.1　样式 #sv-t-screen :is(.xterm,.xterm-viewport)
113.1　样式 #sv-t-screen .xterm-rows
114.1　样式 #sv-t-screen .xterm-viewport
115.1　样式 .xterm-host
118.1　样式 .sv-manage-row
119.1　样式 .sv-manage-row:hover:hover
120.1　样式 .sv-name-field
121.1　样式 .sv-name-field:hover
122.1　样式 .sv-name-field:focus
124.1　条件或定义 @media (prefers-reduced-motion:reduce)
124.42　样式 .sv-cover::after,.sv-row,.sv-bar i,.sv-manage-row,.sv-add,.sv-switch,.sv-switch i,.sv-name-field
124.160　样式 .sv-terminal
126.1　条件或定义 @media(max-width:760px)
126.27　样式 .sv-manage-row
126.98　样式 .sv-manage-row .sv-actions
127.1　样式 .app-main
128.1　样式 .sv-back,#sv-server-manage summary
129.1　样式 #sv-server-manage
130.1　样式 .sv-back:focus-visible,#sv-server-manage summary:focus-visible
132.1　样式 .sv-row,.sv-manage-row,.sv-tiles>*,.sv-columns>section
133.1　样式 .sv-add:focus-visible,.sv-link:focus-visible
134.1　条件或定义 @media(max-width:620px)
134.25　样式 .sv-hero
134.114　样式 .sv-hero .sv-actions
134.154　样式 .sv-columns
136.2　样式 .app-main
137.2　样式 .app-main>section
138.2　样式 [hidden]
139.2　样式 button,input,select,textarea
140.2　样式 button
141.2　样式 button:disabled
142.2　样式 button:not(.sv-row,.sv-add,.sv-cover,.sv-link,.sv-back)
143.2　样式 button:not(:disabled):hover
144.2　样式 button:not(:disabled):active
145.2　样式 button:focus-visible,:is(input,textarea,select):focus
146.2　样式 .sv-action
147.2　样式 .sv-action svg
148.2　样式 .sv-action[data-armed=true]
149.2　样式 #sv-summary
150.2　样式 #sv-form select.glass-select-native
151.2　样式 #sv-form,#sv-trust
152.2　样式 #sv-form
153.2　样式 #sv-form :is(header,footer,.wide,#sv-alias)
154.2　样式 #sv-form :is(header,footer,span),#sv-trust>div
155.2　样式 #sv-form h2
156.2　样式 #sv-form label,#sv-form footer>span
157.2　样式 #sv-form label
158.2　样式 #sv-form footer>span
159.2　样式 #sv-form footer
160.2　样式 #sv-form textarea
161.2　样式 .app-main
162.2　样式 #sv-form :is(input:not([type=checkbox]),textarea,select)
163.2　样式 #sv-form option
164.2　样式 #sv-form button
165.2　样式 #sv-form #sv-save,#sv-trust #sv-accept,#sv-connect:not(:disabled)
166.2　样式 #sv-trust
167.2　样式 #sv-trust code
168.2　样式 #sv-app-notice
168.17　变量 --caption-position　absolute
169.2　样式 #sv-app-notice[data-error=true]
170.2　样式 #sv-v-list:has(#sv-rows:empty)
171.2　样式 #sv-rows:empty+.sv-add
176.2　样式 #sv-rows:empty+.sv-add:hover
177.2　样式 #sv-rows:empty+.sv-add i
178.2　样式 .sv-hero
179.2　样式 #sv-v-detail[data-terminal-open]>:not(.sv-terminal)
180.2　样式 #sv-v-detail
181.2　样式 .sv-back
182.2　条件或定义 @media(max-width:700px)
182.26　样式 .sv-terminal
183.2　条件或定义 @media(max-width:660px)
184.3　样式 #sv-form
185.3　样式 .sv-hero,.sv-manage-row,.sv-actions,#sv-form footer
186.3　样式 .sv-tiles,.sv-columns
188.2　条件或定义 @media(prefers-reduced-motion:no-preference)
189.3　样式 .app-main>:is(section,form):not([hidden]),#sv-trust:not([hidden])
190.3　条件或定义 @keyframes sv-appear
190.24　样式 from
```

## app-servers.mjs

`核心/OS/Program/os/servers/app-servers.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
10.13　创建或交互 document.createElement　"section"
10.47　动态状态 root.id　"servers-view"
10.70　创建或交互 root.setAttribute　"aria-label"
11.2　动态状态 root.innerHTML　 <main class="app-main"> <section id="sv-v-list" aria-label="服务器"> <div id="sv-rows" class="sv-rows"></div> <button id="sv-ask-…
11.18　标记 main.app-main
12.2　标记 section#sv-v-list　服务器
13.3　标记 div#sv-rows.sv-rows
14.3　标记 button#sv-ask-add.sv-add　button
14.56　标记 i
14.78　标记 svg
14.103　标记 path
14.141　标记 span
16.2　标记 section#sv-v-detail　服务器详情
17.3　标记 button#sv-server-back.sv-back　返回服务器列表 · button
18.3　标记 header.sv-hero
19.4　标记 span#sv-d-cover.sv-cover
20.4　标记 div.sv-identity
21.5　标记 h1#sv-d-name
22.5　标记 p#sv-d-os
23.5　标记 p.sv-address
23.27　标记 svg.sv-mini-ico
23.91　标记 rect
23.144　标记 path
23.190　标记 span#sv-d-address
23.224　标记 button#sv-d-reveal.sv-link　button
25.4　标记 div#sv-d-actions.sv-actions
27.3　标记 p#sv-summary
28.3　标记 details#sv-server-manage
28.34　标记 summary
28.55　标记 div#sv-m-rows
29.3　标记 p#sv-d-error.sv-error　status
30.3　标记 section#sv-trust
31.2　标记 strong
31.35　标记 code#sv-digest
31.63　标记 div
31.68　标记 button#sv-reject
31.102　标记 button#sv-accept
32.11　标记 div#sv-d-tiles.sv-tiles
33.3　标记 div.sv-columns
34.4　标记 section
34.13　标记 h2
34.17　标记 svg.sv-mini-ico
34.81　标记 rect
34.135　标记 path
34.178　标记 div#sv-d-disks.sv-lines
35.4　标记 section
35.13　标记 h2
35.17　标记 svg.sv-mini-ico
35.81　标记 path
35.144　标记 div#sv-d-procs.sv-lines
36.4　标记 section
36.13　标记 h2
36.17　标记 svg.sv-mini-ico
36.81　标记 path
36.129　标记 path
36.181　标记 div#sv-d-boxes.sv-lines
38.3　标记 section#sv-terminal.sv-terminal
38.56　标记 header
38.64　标记 span#sv-t-title
38.95　标记 button#sv-t-close.pill　button
38.166　标记 div#sv-t-screen
40.1　标记 form#sv-form
41.2　标记 header
41.10　标记 h2#sv-form-title
41.43　标记 button#sv-import　button
42.2　标记 label#sv-import-field.wide
42.54　标记 select#sv-alias　选择 SSH 主机
43.2　标记 label
43.11　标记 input#sv-name
44.2　标记 label
44.11　标记 input#sv-group
45.2　标记 label
45.13　标记 input#sv-host
46.2　标记 label
46.11　标记 input#sv-port　number
47.2　标记 label
47.13　标记 input#sv-user
48.2　标记 label
48.13　标记 select#sv-auth
48.34　标记 option
48.70　标记 option
48.101　标记 option
49.2　标记 label#sv-key-field.wide
49.46　标记 span
49.52　标记 input#sv-key_path
49.95　标记 button#sv-pick　button
50.2　标记 label#sv-secret-field.wide
50.43　标记 span#sv-secret-label
50.79　标记 input#sv-secret　password
51.2　标记 label#sv-clear-field.wide
51.42　标记 span
51.48　标记 input#sv-clear　checkbox
52.2　标记 label.wide
52.24　标记 textarea#sv-notes
53.2　标记 footer
53.10　标记 span
53.35　标记 button#sv-cancel　button
53.83　标记 button#sv-save　submit
56.1　标记 div#sv-app-notice.app-notice　status
57.3　动态状态 root.hidden　true
58.14　创建或交互 root.querySelector　'#sv-'+id
59.43　创建或交互 document.createElement　tag
59.71　动态状态 n.className　cls
61.11　创建或交互 el　'button'
61.52　创建或交互 n.setAttribute　'aria-label'
62.3　动态状态 n.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>'
62.16　标记 svg
62.85　创建或交互 el　'span'
62.106　动态状态 n.onclick　callback||null
66.50　动态状态 box.hidden　false
66.67　动态状态 box.dataset.error　String(error)
67.46　动态状态 box.hidden　true
77.11　标记 rect
77.61　标记 rect
77.114　标记 path
78.10　标记 path
78.45　标记 circle
78.110　标记 circle
78.177　标记 circle
79.12　标记 rect
79.63　标记 path
80.9　标记 path
80.51　标记 circle
81.11　标记 path
82.11　标记 rect
82.60　标记 circle
82.92　标记 path
83.10　标记 path
84.8　标记 path
95.27　创建或交互 el　'span'
95.49　创建或交互 el　'i'
95.57　动态状态 i.style.transform　 scaleX(${Math.min(100,Math.max(0,pct||0))/100})
95.149　动态状态 i.dataset.level　l
104.10　标记 svg
104.54　标记 g.sv-art
108.2　动态状态 node.dataset.state　s.error?'error':s.connected?'ok':''
110.24　创建或交互 el　'img'
110.61　创建或交互 node.replaceChildren　img
110.93　动态状态 node.innerHTML　art(s.id)
126.12　创建或交互 document.createElementNS　'svg'
126.50　创建或交互 document.createElementNS　'g'
126.89　创建或交互 document.createElementNS　'path'
126.131　创建或交互 document.createElementNS　'path'
127.2　创建或交互 svg.setAttribute　'viewBox'
127.46　创建或交互 svg.setAttribute　'preserveAspectRatio'
127.93　创建或交互 svg.setAttribute　'aria-hidden'
127.132　创建或交互 svg.classList.add　'sv-chart'
128.2　界面构造 area.classList.add　area.classList.add('area')
128.2　创建或交互 area.classList.add　'area'
128.29　界面构造 line.classList.add　line.classList.add('line')
128.29　创建或交互 line.classList.add　'line'
136.22　创建或交互 c.line.setAttribute　'd'
136.49　创建或交互 c.area.setAttribute　'd'
141.47　创建或交互 el　'div'
141.76　创建或交互 el　'small'
141.97　创建或交互 el　'b'
141.162　创建或交互 el　'em'
156.15　创建或交互 el　'button'
156.68　创建或交互 el　'span'
156.95　创建或交互 el　'span'
156.121　创建或交互 el　'strong'
156.139　创建或交互 el　'span'
156.165　创建或交互 el　'span'
156.193　创建或交互 el　'span'
157.63　动态状态 node.onclick　()=>openDetail(s.id)
160.63　动态状态 row.state.dataset.state　s.error?'error':s.connected?'ok':''
160.123　创建或交互 row.node.setAttribute　'aria-label'
161.3　创建或交互 row.cells.replaceChildren　...metrics(s.last)
165.7　标记 rect
165.60　标记 path
166.7　标记 rect
166.61　标记 path
167.7　标记 path
168.6　标记 rect
168.60　标记 path
171.10　创建或交互 el　'div'
171.35　创建或交互 el　'div'
171.66　创建或交互 el　'small'
172.2　动态状态 t.dataset.kind　kind
173.2　动态状态 title.innerHTML　'<svg class="sv-mini-ico" viewBox="0 0 16 16" aria-hidden="true">'+(TILE_ICONS[kind]||'')+'</svg><span>'+label+'</span>'
173.19　标记 svg.sv-mini-ico
173.115　标记 span
174.20　创建或交互 el　'b'
175.10　创建或交互 el　'div'
175.67　创建或交互 el　'span'
177.48　创建或交互 el　'div'
177.72　创建或交互 el　'div'
177.107　创建或交互 el　'span'
177.126　创建或交互 el　'b'
177.221　创建或交互 el　'em'
180.2　动态状态 connect.id　'sv-connect'
180.26　动态状态 connect.disabled　connecting.has(s.id)
181.51　动态状态 edit.disabled　!!term||connect.disabled
184.19　创建或交互 $('d-actions').replaceChildren　...tools
187.83　动态状态 $('d-address').dataset.hidden　'true'
188.1　动态状态 $('d-reveal').onclick　()=>{ const s=servers.find(x=>x.id===selected);if(!s)return; if($('d-address').dataset.hidden!=='true'){hideAddress();return;} …
191.75　动态状态 $('d-address').dataset.hidden　'false'
198.39　动态状态 $('d-error').hidden　!s.error
199.104　创建或交互 $(id).replaceChildren
206.2　创建或交互 $('d-tiles').replaceChildren　...tiles
207.2　创建或交互 $('d-disks').replaceChildren　...(l.disks||[]).slice(0,32).map(d=>{const p=d.total_kb?d.used_kb*100/d.total_kb:0;return line(d.mount,percent(p),bytes(d.used_…
208.2　创建或交互 $('d-procs').replaceChildren　...(l.top||[]).slice(0,16).map(p=>line(p.name,p.cpu+'%','RAM '+p.mem+'% · #'+p.pid))
209.2　创建或交互 $('d-boxes').replaceChildren　...(l.containers?.length?l.containers.slice(0,64).map(c=>line(c.name,'',c.status)):[el('p','sv-none','无容器')])
209.115　创建或交互 el　'p'
240.2　动态状态 button.onclick　()=>{ if(running||button.disabled)return; if(button.dataset.armed!=='true'){ button.dataset.armed='true';button.querySelector('…
243.4　动态状态 button.dataset.armed　'true'
243.32　创建或交互 button.querySelector　'span'
245.65　动态状态 button.dataset.armed　'false'
245.94　创建或交互 button.querySelector　'span'
249.16　动态状态 button.disabled　true
249.37　动态状态 button.dataset.armed　'false'
252.27　动态状态 button.disabled　false
252.49　创建或交互 button.querySelector　'span'
258.2　创建或交互 $('m-rows').replaceChildren　...servers.filter(s=>s.id===selected).map(s=>{ const row=el('div','sv-manage-row'),cover=el('button','sv-cover sv-cover-edit'),…
259.13　创建或交互 el　'div'
259.45　创建或交互 el　'button'
259.88　创建或交互 el　'span'
259.117　创建或交互 el　'div'
260.23　创建或交互 cover.setAttribute　'aria-label'
260.75　动态状态 cover.onclick　()=>void changeImage(s)
261.15　创建或交互 el　'strong'
261.38　创建或交互 el　'span'
262.237　动态状态 remove.dataset.danger　'true'
264.65　创建或交互 clearImage.setAttribute　'aria-label'
264.110　动态状态 clearImage.disabled　!s.image
278.2　动态状态 root.querySelector('.sv-columns').hidden　!s.last
278.2　创建或交互 root.querySelector　'.sv-columns'
280.39　动态状态 $('trust').hidden　true
282.60　动态状态 $('app-notice').hidden　true
285.12　动态状态 $('v-list').hidden　view!=='list'
285.45　动态状态 $('v-detail').hidden　view!=='detail'
285.82　动态状态 $('form').hidden　view!=='form'
286.32　创建或交互 root.querySelector　'.app-main'
343.34　动态状态 $('trust').hidden　false
352.1　动态状态 $('accept').onclick　run(()=>challenge&&connectTo(challenge.s,challenge.key))
353.1　动态状态 $('reject').onclick　cancelTrust
356.2　动态状态 $('key-field').hidden　!key
356.56　动态状态 $('secret-field').hidden　agent
359.2　动态状态 $('clear-field').hidden　!key||edited?.auth!=='key'
363.35　动态状态 $('import-field').hidden　true
363.65　动态状态 $('import').hidden　!!s
368.1　动态状态 $('auth').onchange　()=>{$('secret').value='';$('clear').checked=false;authFields();}
369.1　动态状态 $('pick').onclick　run(async()=>{const ticket=version;const r=await call({action:'chooseKey'});if(ticket===version&&r.path)$('key_path').value=r.p…
370.1　动态状态 $('import').onclick　run(async()=>{ const ticket=version,{items}=await call({action:'importable'});if(ticket!==version)return; const list=items.filt…
374.24　动态状态 $('import-field').hidden　false
374.55　创建或交互 menu.replaceChildren　new Option('选择 SSH 主机','')
375.2　动态状态 menu.onchange　()=>{ const s=list[menu.value];if(!s)return; for(const k of ['host','port','user','key_path'])$(k).value=s[k]||''; $('name').va…
381.1　动态状态 $('form').onsubmit　async e=>{ e.preventDefault();if($('save').disabled)return; const payload={action:'save',id:edited?.id,revision:edited?.revisio…
385.23　动态状态 $('save').disabled　true
393.41　动态状态 $('save').disabled　false
395.1　动态状态 $('cancel').onclick　()=>show(edited?'detail':'list')
396.1　动态状态 $('ask-add').onclick　()=>editServer()
397.1　动态状态 $('server-back').onclick　()=>show('list')
398.1　动态状态 $('server-manage').ontoggle　()=>{if($('server-manage').open)paintManage();}
409.1　创建或交互 document.addEventListener　'visibilitychange'
424.2　动态状态 $('terminal').hidden　!open
425.2　创建或交互 $('v-detail').toggleAttribute　'data-terminal-open'
467.1　动态状态 $('t-close').onclick　()=>closeTerminal()
468.1　创建或交互 root.addEventListener　'keydown'
473.1　创建或交互 window.addEventListener　'pagehide'
```

## system-tasks.mjs

`核心/OS/Program/os/system-tasks.mjs`

产品与共享层 · 原登记消费 box.os-window · 直接引用 app.mjs

```text
11.11　创建或交互 document.createElement　tag
11.39　动态状态 el.className　cls
19.15　界面构造 element　element('dialog','task-confirm')
19.53　界面构造 element　element('form','')
20.16　界面构造 element　element('div','task-options')
22.16　界面构造 element　element('button','',text)
24.2　创建或交互 dialog.setAttribute　'aria-label'
25.35　界面构造 element　element('h2','','关闭'+title+'？')
25.67　界面构造 element　element('p','',message)
31.3　创建或交互 dialog.addEventListener　'close'
32.7　创建或交互 dialog.showModal
50.12　创建或交互 document.getElementById　'os-tasks'
52.13　界面构造 element　element('div','os-floats')
52.40　动态状态 pane.id　'system-windows'
53.16　界面构造 element　element('div','os-window-menu ui-menu')
53.79　创建或交互 context.setAttribute　'role'
53.115　创建或交互 context.setAttribute　'aria-label'
55.34　创建或交互 context.querySelectorAll　'button'
69.55　创建或交互 document.querySelector　'dialog:modal,:popover-open'
83.44　创建或交互 document.getElementById　'launch-'+id
89.3　创建或交互 body.toggleAttribute　'data-task-bar'
90.3　动态状态 pane.inert　!visible
90.23　创建或交互 pane.toggleAttribute　'data-away'
91.53　动态状态 body.dataset.systemProgram　active
96.4　创建或交互 shell.frame.toggleAttribute　'data-active'
97.4　动态状态 shell.layer.style.zIndex　String(index+1)
99.4　动态状态 shell.layer.inert　!live||t.closing
100.31　动态状态 app.root.hidden　!live
101.18　动态状态 shell.layer.hidden　!live
102.17　创建或交互 document.getElementById　'launch-'+id
104.5　动态状态 button.dataset.running　'true'
105.5　创建或交互 button.toggleAttribute　'data-busy'
106.5　创建或交互 button.setAttribute　'aria-expanded'
107.5　创建或交互 button.setAttribute　'aria-pressed'
108.5　创建或交互 button.setAttribute　'aria-controls'
124.56　创建或交互 document.getElementById　'launch-'+id
126.12　界面构造 element　element('button','')
126.33　创建或交互 b.setAttribute　'role'
127.4　动态状态 b.onclick　()=>{context.hidePopover();fn()}
129.3　创建或交互 context.replaceChildren
130.3　创建或交互 button　current()===id?'minimize':'restore'
131.3　创建或交互 button　'close'
134.4　创建或交互 button　'back'
140.38　创建或交互 button　'delete'
144.3　创建或交互 context.querySelector　'button'
155.3　动态状态 shell.frame.dataset.window　id
155.33　创建或交互 shell.frame.style.setProperty　'--task-tint'
156.3　动态状态 shell.head.querySelector('[data-window-action=close]').id　'close-'+id
156.3　创建或交互 shell.head.querySelector　'[data-window-action=close]'
161.17　创建或交互 document.getElementById　'launch-'+id
164.5　创建或交互 launch.toggleAttribute　'data-busy'
165.13　创建或交互 launch.setAttribute　'aria-description'
169.3　创建或交互 app.root.addEventListener　'app-status'
170.3　创建或交互 shell.frame.addEventListener　'focusin'
173.3　创建或交互 shell.frame.addEventListener　'focusout'
177.3　创建或交互 document.getElementById('launch-'+id)?.setAttribute　'data-running'
177.3　创建或交互 document.getElementById　'launch-'+id
182.3　创建或交互 t.shell.frame.toggleAttribute　'data-folding'
183.3　动态状态 t.app.root.inert　folding
184.18　创建或交互 t.shell.head.querySelectorAll　'button'
184.58　动态状态 b.inert　folding
202.3　创建或交互 frame.toggleAttribute　'data-revealing'
234.56　创建或交互 document.getElementById　'launch-'+id
251.38　动态状态 t.shell.layer.inert　true
258.4　动态状态 t.app.root.hidden　true
259.19　创建或交互 document.getElementById　'launch-'+id
259.138　创建或交互 shortcut?.setAttribute　'aria-expanded'
277.2　创建或交互 document.getElementById('dock-home')?.addEventListener　'click'
277.2　创建或交互 document.getElementById　'dock-home'
278.2　创建或交互 document.addEventListener　'workspace-view-change'
279.2　创建或交互 pane.addEventListener　'canvas-layout'
280.2　创建或交互 bar.addEventListener　'launcher-ready'
281.2　创建或交互 bar.addEventListener　'contextmenu'
285.2　创建或交互 document.addEventListener　'keydown'
286.68　创建或交互 document.querySelector　'dialog[open],:popover-open'
289.2　创建或交互 bar.addEventListener　'keydown'
293.18　创建或交互 bar.querySelectorAll　'[data-app]'
```

## terminal-enhance.mjs

`核心/OS/Program/os/terminal-enhance.mjs`

产品与共享层 · 原清单未列入 · 直接引用 computer.mjs

```text
32.14　创建或交互 document.getElementById　'message'
36.3　创建或交互 document.getElementById　'dock-home'
64.14　创建或交互 document.createElement　'div'
65.2　动态状态 popup.className　'pc-ac-popup'
66.2　创建或交互 popup.setAttribute　'role'
67.2　创建或交互 popup.setAttribute　'aria-label'
68.2　动态状态 popup.hidden　true
69.15　创建或交互 document.createElement　'div'
70.2　动态状态 acList.className　'pc-ac-list'
71.15　创建或交互 document.createElement　'div'
72.2　动态状态 acFoot.className　'pc-ac-foot'
77.18　创建或交互 document.createElement　'div'
78.2　动态状态 searchBar.className　'pc-search-bar'
79.2　动态状态 searchBar.hidden　true
80.20　创建或交互 document.createElement　'input'
82.2　动态状态 searchInput.className　'pc-search-input'
84.2　创建或交互 searchInput.setAttribute　'aria-label'
85.16　创建或交互 document.createElement　'button'
86.24　动态状态 caseBtn.className　'pc-search-btn'
87.24　创建或交互 caseBtn.setAttribute　'aria-pressed'
88.16　创建或交互 document.createElement　'button'
89.24　动态状态 prevBtn.className　'pc-search-btn'
90.16　创建或交互 document.createElement　'button'
91.24　动态状态 nextBtn.className　'pc-search-btn'
92.23　创建或交互 document.createElement　'button'
93.31　动态状态 closeSearchBtn.className　'pc-search-btn'
97.17　创建或交互 document.createElement　'div'
98.2　动态状态 blockHud.className　'pc-block-hud'
99.2　动态状态 blockHud.hidden　true
100.19　创建或交互 document.createElement　'span'
101.2　动态状态 blockLabel.className　'pc-block-label'
102.21　创建或交互 document.createElement　'button'
103.29　动态状态 copyBlockBtn.className　'pc-block-btn'
104.19　创建或交互 document.createElement　'button'
105.27　动态状态 askEyraBtn.className　'pc-block-btn pc-block-eyra'
106.22　创建或交互 document.createElement　'button'
107.30　动态状态 dismissHudBtn.className　'pc-block-btn pc-block-close'
108.2　创建或交互 dismissHudBtn.setAttribute　'aria-label'
116.2　动态状态 copyBlockBtn.onclick　()=>{ const out=controller?.getLastBlockOutput?.(120)||controller?.getRecentOutput?.(80)||''; if(!out){onNotify('没有可复制的输出','err…
121.2　动态状态 askEyraBtn.onclick　()=>{ const out=controller?.getLastBlockOutput?.(120)||controller?.getRecentOutput?.(80)||''; const ctx=getContext()||{}; const…
127.2　动态状态 dismissHudBtn.onclick　()=>{blockHud.hidden=true;}
127.29　动态状态 blockHud.hidden　true
136.2　动态状态 searchInput.oninput　()=>runSearch('next',true)
137.2　动态状态 searchInput.onkeydown　e=>{ if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeSearch();return;} if(e.key==='Enter'){e.preventDefault();…
141.2　动态状态 caseBtn.onclick　()=>{ searchCase=!searchCase; caseBtn.setAttribute('aria-pressed',String(searchCase)); runSearch('next',false); }
143.3　创建或交互 caseBtn.setAttribute　'aria-pressed'
146.2　动态状态 prevBtn.onclick　()=>runSearch('prev',false)
147.2　动态状态 nextBtn.onclick　()=>runSearch('next',false)
148.2　动态状态 closeSearchBtn.onclick　()=>closeSearch()
152.3　动态状态 searchBar.hidden　false
159.3　动态状态 searchBar.hidden　true
168.3　动态状态 popup.hidden　true
169.3　创建或交互 acList.replaceChildren
185.3　动态状态 popup.style.left　Math.round(left)+'px'
186.3　动态状态 popup.style.top　Math.round(top)+'px'
187.3　动态状态 popup.style.width　Math.round(popW)+'px'
193.3　动态状态 popup.hidden　false
194.3　创建或交互 acList.replaceChildren
196.14　创建或交互 document.createElement　'button'
198.4　动态状态 row.className　'pc-ac-item'
199.4　创建或交互 row.setAttribute　'role'
200.4　创建或交互 row.setAttribute　'aria-selected'
202.16　创建或交互 document.createElement　'span'
203.4　动态状态 badge.className　'pc-ac-kind'
204.4　动态状态 badge.dataset.kind　badgeKind
206.16　创建或交互 document.createElement　'span'
207.4　动态状态 label.className　'pc-ac-label'
209.17　创建或交互 document.createElement　'span'
210.4　动态状态 detail.className　'pc-ac-detail'
213.4　动态状态 row.onmousedown　e=>{e.preventDefault();acceptItem(idx);}
354.5　动态状态 blockHud.hidden　true
361.6　动态状态 blockHud.hidden　false
363.42　动态状态 blockHud.hidden　true
365.6　动态状态 blockHud.hidden　true
```

## tool-directory.mjs

`核心/OS/Program/os/tool-directory.mjs`

产品与共享层 · 原清单未列入 · 直接引用 library.mjs

```text
19.10　创建或交互 doc.createElementNS　'svg'
20.2　创建或交互 s.setAttribute　'viewBox'
20.40　创建或交互 s.setAttribute　'aria-hidden'
20.77　创建或交互 s.setAttribute　'class'
22.11　创建或交互 doc.createElementNS　'path'
22.46　创建或交互 p.setAttribute　'd'
62.13　界面构造 node　node('div','lib-hero')
63.17　界面构造 node　node('span','lib-eyra-pill')
64.39　界面构造 node　node('span','','Eyra 统一调度')
65.15　界面构造 node　node('div','lib-counts')
66.18　界面构造 node　node('span','lib-count-pill')
67.18　界面构造 node　node('span','lib-count-pill')
71.19　界面构造 node　node('div','lib-search-wrap')
73.15　界面构造 node　node('input','lib-filter')
75.35　创建或交互 search.setAttribute　'aria-label'
77.16　创建或交互 button　''
78.24　创建或交互 refresh.setAttribute　'aria-label'
80.13　界面构造 node　node('div','lib-search-row')
82.15　界面构造 node　node('small','lib-summary','正在读取…')
82.51　创建或交互 status.setAttribute　'role'
83.16　界面构造 node　node('small','lib-warning')
83.44　动态状态 warning.hidden　true
84.20　界面构造 node　node('section','lib-departments')
85.2　创建或交互 departments.setAttribute　'aria-label'
86.13　界面构造 node　node('section','lib-directory')
86.45　创建或交互 grid.setAttribute　'aria-label'
88.2　创建或交互 right.replaceChildren　hero
96.15　界面构造 node　node('div','lib-department')
97.4　动态状态 chip.dataset.department　id
98.14　界面构造 node　node('span','lib-dept-ico')
100.16　界面构造 node　node('small','',String(tools?.length||0))
101.4　创建或交互 total.setAttribute　'aria-label'
102.15　界面构造 node　node('div','lib-dept-meta')
103.16　界面构造 node　node('b','',name)
103.34　界面构造 node　node('span','',duty)
105.31　界面构造 node　node('code','',hits.join(' · '))
108.3　动态状态 departments.hidden　!rows.length
109.3　创建或交互 departments.replaceChildren　fragment
118.29　动态状态 article.hidden　hide
123.38　动态状态 section.hidden　!shown.has(name)
126.3　创建或交互 deptCount.replaceChildren　svgIcon(doc,'agent')
126.50　界面构造 node　node('span','',matches.length+' 成员')
127.3　创建或交互 toolCount.replaceChildren　svgIcon(doc,'grid')
127.49　界面构造 node　node('span','',count+' 工具')
129.3　动态状态 status.hidden　hasAny
134.12　界面构造 node　node('h3','')
135.69　界面构造 node　node('span','',row.group)
136.15　界面构造 node　node('div','lib-group')
136.45　界面构造 node　node('div','lib-group-grid')
139.17　界面构造 node　node('article','lib-capability')
139.55　界面构造 node　node('details')
139.77　界面构造 node　node('summary')
140.3　动态状态 article.dataset.capability　row.id
141.16　界面构造 node　node('span','lib-cap-ico')
143.3　动态状态 icoBox.dataset.kind　icoKind
145.14　界面构造 node　node('span','lib-cap-copy')
145.50　界面构造 node　node('small')
146.15　界面构造 node　node('b','',row.id)
148.13　界面构造 node　node('span','lib-obs-dot')
149.3　创建或交互 dot.setAttribute　'aria-hidden'
152.3　创建或交互 groups.get(row.group).querySelector　'.lib-group-grid'
161.21　创建或交互 card.querySelectorAll　'.lib-steps li'
164.3　动态状态 article.dataset.enabled　String(!!row.enabled)
165.3　动态状态 article.dataset.state　schedulable?'ready':'paused'
166.3　创建或交互 article.toggleAttribute　'data-blocked'
170.15　界面构造 node　node('div','lib-assigned')
172.17　界面构造 node　node('span','',name)
173.12　动态状态 person.dataset.present　row.allowed?.includes(name)?'admitted':'active'
176.32　界面构造 node　node('small','','Eyra 动态分配')
179.17　创建或交互 card.querySelectorAll　'.lib-steps li'
191.3　动态状态 grid.dataset.epoch　String(report.epoch??'')
192.42　动态状态 warning.hidden　!report.warning
203.2　创建或交互 grid.addEventListener　'os-tool-epoch'
204.2　动态状态 search.oninput　showMatches
```

## tool-steps.mjs

`核心/OS/Program/os/tool-steps.mjs`

产品与共享层 · 原清单未列入 · 直接引用 tool-directory.mjs

```text
24.14　界面构造 node　node('ol','lib-steps')
25.2　创建或交互 strip.setAttribute　'aria-label'
26.13　界面构造 node　node('div','lib-last',stages[5][2])
28.14　界面构造 node　node('li')
29.3　动态状态 item.dataset.on　String(state==='pass')
30.3　动态状态 item.dataset.state　state
31.3　创建或交互 item.setAttribute　'aria-label'
32.3　动态状态 item.tabIndex　0
33.14　创建或交互 doc.createElementNS　'svg'
34.3　创建或交互 icon.setAttribute　'viewBox'
34.44　创建或交互 icon.setAttribute　'aria-hidden'
35.3　动态状态 icon.innerHTML　'<circle cx="8" cy="8" r="7"/><path d="'+shapes[state]+'"/>'
35.19　标记 circle
36.20　界面构造 node　node('span','',name)
37.3　动态状态 item.onpointerenter　item.onfocus=()=>{last.textContent=hint;last.dataset.note='true';}
37.23　动态状态 item.onfocus　()=>{last.textContent=hint;last.dataset.note='true';}
37.63　动态状态 last.dataset.note　'true'
38.3　动态状态 item.onpointerleave　item.onblur=event=>{ if(event?.type==='pointerleave'&&item===doc.activeElement)return; const focused=items.find(el=>el!==item&&…
38.23　动态状态 item.onblur　event=>{ if(event?.type==='pointerleave'&&item===doc.activeElement)return; const focused=items.find(el=>el!==item&&el===doc.act…
```
