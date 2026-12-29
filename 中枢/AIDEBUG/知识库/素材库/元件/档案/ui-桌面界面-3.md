# 界面 · 桌面界面 · 3

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## shell-workspace.mjs

`核心/OS/Client/Desktop/ui/shell-workspace.mjs`

产品与共享层 · 原登记实现 ctrl.pty-pill · 直接引用 companion.mjs、computer.mjs

```text
209.5　创建或交互 host.replaceChildren
433.3　创建或交互 doc.addEventListener　'visibilitychange'
438.7　动态状态 host.dataset.dragover　'true'
458.3　创建或交互 host.addEventListener　'dragover'
459.3　创建或交互 host.addEventListener　'dragleave'
460.3　创建或交互 host.addEventListener　'drop'
526.20　创建或交互 host.querySelector　'.xterm-screen'
599.39　创建或交互 doc.createElement　tag
599.69　动态状态 n.className　cls
601.3　创建或交互 root.classList.add　'shell-work-stage'
602.3　动态状态 root.hidden　true
603.3　动态状态 root.dataset.layout　'hidden'
604.3　动态状态 root.dataset.ptyMode　'none'
607.16　界面构造 make　make('section','sw-pane sw-fg')
608.16　界面构造 make　make('header','sw-head')
609.15　界面构造 make　make('span','sw-dot')
609.37　创建或交互 fgDot.setAttribute　'aria-hidden'
610.17　界面构造 make　make('span','sw-title','终端')
611.16　界面构造 make　make('span','sw-meta')
612.17　界面构造 make　make('span','sw-badge','')
613.19　界面构造 make　make('div','sw-actions')
614.18　界面构造 make　make('button','sw-chip','回到底部')
614.73　动态状态 fgFollow.hidden　true
615.17　界面构造 make　make('button','sw-icon-btn')
615.89　创建或交互 fgClose.setAttribute　'aria-label'
616.3　动态状态 fgClose.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>'
616.22　标记 svg
616.66　标记 path
619.16　界面构造 make　make('div','sw-body')
623.16　界面构造 make　make('section','sw-pane sw-bg')
624.3　动态状态 bgPane.hidden　true
625.16　界面构造 make　make('header','sw-head')
626.15　界面构造 make　make('span','sw-dot')
626.37　创建或交互 bgDot.setAttribute　'aria-hidden'
627.17　界面构造 make　make('span','sw-title','后台终端')
628.16　界面构造 make　make('div','sw-tabs')
629.17　界面构造 make　make('span','sw-badge','')
630.16　界面构造 make　make('button','sw-chip sw-danger','停止')
630.77　动态状态 bgStop.hidden　true
632.16　界面构造 make　make('div','sw-body')
633.18　界面构造 make　make('div','sw-bg-screen')
634.20　界面构造 make　make('div','sw-progress')
634.46　动态状态 bgProgress.innerHTML　'<i></i>'
634.68　标记 i
634.77　动态状态 bgProgress.hidden　true
640.17　界面构造 make　make('section','sw-pane sw-pty sw-pty-floating')
641.3　动态状态 ptyPane.hidden　true
642.17　界面构造 make　make('header','sw-head sw-drag-handle')
643.16　界面构造 make　make('span','sw-dot')
643.38　创建或交互 ptyDot.setAttribute　'aria-hidden'
644.18　界面构造 make　make('span','sw-title','交互终端 · PTY')
645.17　界面构造 make　make('div','sw-tabs')
646.18　界面构造 make　make('span','sw-badge','')
647.20　界面构造 make　make('div','sw-actions')
648.21　界面构造 make　make('button','sw-chip','展开全屏')
649.20　界面构造 make　make('button','sw-chip sw-danger','终止')
649.85　动态状态 ptyStopBtn.hidden　true
650.19　界面构造 make　make('button','sw-icon-btn')
650.96　创建或交互 ptyMinBtn.setAttribute　'aria-label'
651.3　动态状态 ptyMinBtn.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>'
651.24　标记 svg
651.68　标记 path
652.21　界面构造 make　make('button','sw-icon-btn')
652.131　创建或交互 ptyCopyPath.setAttribute　'aria-label'
653.3　动态状态 ptyCopyPath.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h6l2 2h6v8a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7z"/></svg>'
653.26　标记 svg
653.70　标记 path
654.3　动态状态 ptyCopyPath.onclick　()=>{ const dir=currentPty()?.workdir||''; if(!dir)return; navigator.clipboard?.writeText(dir).catch(()=>{}); ptyCopyPath.title…
662.17　界面构造 make　make('div','sw-body')
663.19　界面构造 make　make('div','sw-pty-screen')
664.18　界面构造 make　make('p','sw-error')
664.39　动态状态 ptyError.hidden　true
665.25　界面构造 make　make('div','sw-resize-handle')
667.3　创建或交互 ptyResizeHandle.setAttribute　'aria-hidden'
681.22　创建或交互 doc.getElementById　'status-anchor'
688.7　动态状态 ptyPane.style.left　''
688.29　动态状态 ptyPane.style.top　''
688.50　动态状态 ptyPane.style.width　''
688.73　动态状态 ptyPane.style.height　''
693.5　动态状态 ptyPane.style.left　box.left+'px'
694.5　动态状态 ptyPane.style.top　box.top+'px'
695.5　动态状态 ptyPane.style.width　box.width+'px'
696.5　动态状态 ptyPane.style.height　box.height+'px'
727.5　动态状态 ptyPane.dataset.dragging　'true'
730.5　创建或交互 handle.addEventListener　'pointerdown'
731.5　创建或交互 handle.addEventListener　'lostpointercapture'
768.3　创建或交互 win.addEventListener　'pointermove'
769.3　创建或交互 win.addEventListener　'pointerup'
770.3　创建或交互 win.addEventListener　'pointercancel'
771.3　创建或交互 win.addEventListener　'blur'
772.3　创建或交互 win.addEventListener　'resize'
773.3　创建或交互 win.visualViewport?.addEventListener　'resize'
774.3　创建或交互 doc.addEventListener　'visibilitychange'
775.3　创建或交互 doc.addEventListener　'workspace-view-before-change'
776.3　创建或交互 doc.addEventListener　'keydown'
779.17　界面构造 make　make('button','sw-pty-pill')
779.68　动态状态 ptyPill.hidden　true
780.3　动态状态 ptyPill.innerHTML　'<span class="sw-dot" aria-hidden="true"></span><span class="sw-pty-pill-label">交互终端</span>'
780.22　标记 span.sw-dot
780.69　标记 span.sw-pty-pill-label
782.3　创建或交互 root.replaceChildren　fgPane
787.3　动态状态 fgPane.hidden　bgPane.hidden=true
787.17　动态状态 bgPane.hidden　true
791.48　动态状态 ptyError.hidden　!msg
815.37　动态状态 root.dataset.layout　layout
816.48　动态状态 root.dataset.ptyMode　effectivePtyMode
819.5　动态状态 doc.body.dataset.shellWork　dockShift?'true':'false'
820.5　动态状态 doc.body.dataset.shellPty　effectivePtyMode
825.5　动态状态 host.hidden　list.length<2
830.13　界面构造 make　make('button','sw-tab')
830.55　动态状态 btn.dataset.sid　String(row.session_id)
831.9　动态状态 btn.onclick　()=>onPick(row.session_id)
836.7　动态状态 btn.dataset.active　String(isActiveSession(row))
837.7　创建或交互 btn.setAttribute　'aria-current'
851.28　动态状态 fgMeta.hidden　!dir
853.5　动态状态 fgPane.dataset.state　activeOp?'running':(current?.state==='failed'?'failed':'idle')
858.5　动态状态 fgPane.hidden　true
859.5　动态状态 bgPane.hidden　true
868.7　动态状态 ptyPane.hidden　true
869.7　动态状态 ptyPill.hidden　true
878.5　动态状态 ptyPane.dataset.state　running?'running':isFailedSession(row)?'failed':'idle'
879.5　动态状态 ptyStopBtn.hidden　!running
880.5　动态状态 ptyStopBtn.disabled　stopBusy
882.5　创建或交互 ptyPill.querySelector　'.sw-pty-pill-label'
883.5　动态状态 ptyPill.dataset.state　running?'running':'idle'
889.7　动态状态 ptyPane.hidden　true
890.7　动态状态 ptyPill.hidden　true
896.5　动态状态 ptyPane.hidden　ptyMinimized
897.5　动态状态 ptyPill.hidden　!ptyMinimized
918.31　动态状态 ptyError.hidden　true
922.50　动态状态 ptyError.hidden　false
929.3　动态状态 fgClose.onclick　()=>{ dismissedKey=scopeKey; visible=false; root.hidden=true; ptyController.bind(null,null,false); emitState(); }
932.5　动态状态 root.hidden　true
936.3　动态状态 bgStop.onclick　()=>void terminateSession(currentBg())
937.3　动态状态 ptyStopBtn.onclick　()=>void terminateSession(currentPty())
938.3　动态状态 ptySplitBtn.onclick　()=>{ ptyMode=ptyMode==='fullscreen'?'floating':'fullscreen'; emitState(); paintBgPane(); paintPtyPane(); win.requestAnimationF…
945.3　动态状态 ptyMinBtn.onclick　()=>{ ptyMinimized=true; emitState(); paintBgPane(); paintPtyPane(); syncTimer(); }
952.3　动态状态 ptyPill.onclick　()=>{ ptyMinimized=false; if(ptyMode==='none')ptyMode='floating'; emitState(); paintBgPane(); paintPtyPane(); win.requestAnimat…
1022.31　动态状态 ptyError.hidden　true
1037.25　动态状态 root.hidden　true
1048.5　动态状态 root.hidden　!visible
1058.5　动态状态 fgPane.hidden　true
1082.23　动态状态 root.hidden　true
1083.27　创建或交互 bgScreen.querySelector　'.sw-bg-preview'
1084.24　动态状态 previewHost.hidden　true
1108.7　动态状态 root.hidden　!visible
1110.7　动态状态 fgPane.hidden　true
1134.7　创建或交互 root.replaceChildren
1134.30　动态状态 root.hidden　true
```

## stage-layout.mjs

`核心/OS/Client/Desktop/ui/stage-layout.mjs`

产品与共享层 · 原清单未列入 · 直接引用 eyra-state.mjs、stage.mjs、work-surface.mjs

```text
1.1　界面模块 stage-layout.mjs
```

## stage-tools.mjs

`核心/OS/Client/Desktop/ui/stage-tools.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 stage.mjs

```text
1.1　界面模块 stage-tools.mjs
```

## stage.mjs

`核心/OS/Client/Desktop/ui/stage.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring · 直接引用 agent-view.mjs

```text
50.44　创建或交互 doc.createElement　tag
50.80　动态状态 n.className　className
60.3　动态状态 body.dataset.previewLayout　root.hidden?'none':layout.mode
64.21　创建或交互 doc.defaultView.addEventListener　'resize'
64.74　创建或交互 doc.addEventListener　'workspace-inset-change'
65.32　创建或交互 doc.createElementNS　'svg'
65.70　创建或交互 doc.createElementNS　'path'
65.104　创建或交互 svg.setAttribute　'viewBox'
65.144　创建或交互 svg.setAttribute　'aria-hidden'
65.183　创建或交互 path.setAttribute　'd'
69.116　界面构造 make　make('section','stage-pane')
69.150　界面构造 make　make('header','stage-head')
69.184　界面构造 make　make('span','stage-title',TITLES[kind]||kind)
69.236　界面构造 make　make('span','stage-state')
69.268　界面构造 make　make('div','stage-body')
70.3　动态状态 node.dataset.kind　family
70.28　动态状态 node.dataset.role　name
70.51　创建或交互 node.setAttribute　'aria-label'
71.54　创建或交互 ring.classList.add　'stage-role'
72.15　创建或交互 icon　family==='transcript'?'terminal':family
81.27　创建或交互 p.node.classList.contains　'leaving'
84.3　创建或交互 p.node.classList.add　'leaving'
86.48　创建或交互 p.node.classList.contains　'leaving'
86.102　创建或交互 p.node.classList.remove　'leaving'
96.33　动态状态 p.node.dataset.state　group.state
96.66　动态状态 p.node.dataset.tool　item.tool
98.30　界面构造 make　make('div','tool-receipts')
98.68　界面构造 make　make('p','other-outcome')
98.94　创建或交互 p.body.replaceChildren　p.outcome
99.100　动态状态 p.outcome.hidden　!outcome
106.19　界面构造 make　make('details','tool-receipt')
106.58　界面构造 make　make('summary','transcript-command')
106.100　界面构造 make　make('div','tool-receipt-body')
116.37　动态状态 details.dataset.id　call.id
116.158　创建或交互 summary.addEventListener　'click'
116.220　动态状态 details.ontoggle　()=>controller.setVisible(details.open&&!root.hidden)
121.53　创建或交互 row.summary.setAttribute　'aria-label'
123.4　动态状态 row.details.dataset.state　call.state
136.3　创建或交互 p.state.setAttribute　'aria-label'
137.3　动态状态 p.node.dataset.state　g.state
143.38　动态状态 root.hidden　true
148.4　动态状态 root.hidden　!show
149.226　创建或交互 p.node.classList.remove　'leaving'
170.67　动态状态 root.dataset.overflow　String(selected.hidden)
170.113　创建或交互 root.setAttribute　'aria-label'
171.4　动态状态 root.dataset.team　String(!!team)
171.90　动态状态 root.dataset.columns　String(columns)
171.127　创建或交互 root.style.setProperty　'--stage-rows'
172.4　动态状态 root.dataset.mode　layout.mode
172.34　动态状态 root.dataset.count　String(layout.panes.length)
172.81　动态状态 root.hidden　!layout.panes.length
174.25　创建或交互 [...panes.values()].filter(p=>p.node.isConnected&&!p.node.classList.contains('leaving')).map　p=>[p.kind,p.node.getBoundingClientRect()]
174.76　创建或交互 p.node.classList.contains　'leaving'
179.62　创建或交互 p.node.classList.remove　'leaving'
180.45　创建或交互 n.classList.contains　'leaving'
182.27　创建或交互 p.node.classList.add　'entering'
184.5　创建或交互 root.style.setProperty　'--panes'
190.36　创建或交互 p.node.classList.remove　'entering'
205.385　动态状态 root.hidden　true
211.55　创建或交互 doc.getElementById　'screen'
211.122　创建或交互 doc.defaultView.addEventListener　'resize'
```

## status.mjs

`核心/OS/Client/Desktop/ui/status.mjs`

产品与共享层 · 原清单未列入 · 直接引用 update-probe.cjs、desktop-shell.mjs、program-agent-window.mjs、request-records.mjs、session-status.mjs 等 8 处

```text
1.1　界面模块 status.mjs
```

## subconscious-timeline.mjs

`核心/OS/Client/Desktop/ui/subconscious-timeline.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs

```text
1.1　界面模块 subconscious-timeline.mjs
```

## subconscious.css

`核心/OS/Client/Desktop/ui/subconscious.css`

产品与共享层 · 原登记消费 token.glass

```text
13.1　样式 body
13.8　变量 --sub　#b9a2ff
13.23　变量 --sub-deep　#7f5cf0
13.43　变量 --sub-glow　#a58bff66
13.65　变量 --sub-text　#ece8f7
13.85　变量 --sub-dim　#b3abc8
16.1　样式 body .diary-orb
17.1　样式 body .diary-ball
18.1　样式 body .diary-ball:hover
19.1　样式 body .diary-ball:focus-visible
20.1　条件或定义 @keyframes diary-glow
20.25　样式 0%,100%
20.110　样式 50%
21.1　样式 body .diary-glyph
22.1　样式 body .diary-pill
23.1　样式 body .diary-pill small
24.1　样式 body .diary-pill span
25.1　样式 body .diary-orb[data-pill=hover]:not(:hover):not(:focus-within) .diary-pill
26.1　样式 body[data-form=chat] .diary-pill
27.1　样式 body[data-form=chat] .diary-orb[data-crowded=true]:not(:hover):not(:focus-within) .diary-pill
28.1　样式 body .diary-orb.arrive .diary-ball
29.1　条件或定义 @keyframes diary-arrive
29.27　样式 0%
29.73　样式 55%
29.108　样式 100%
30.1　样式 body .diary-motes
31.1　样式 body .diary-motes i
32.1　样式 body .diary-motes i:nth-child(1)
32.36　变量 --a　0deg
32.48　样式 body .diary-motes i:nth-child(2)
32.83　变量 --a　45deg
32.96　样式 body .diary-motes i:nth-child(3)
32.131　变量 --a　90deg
32.144　样式 body .diary-motes i:nth-child(4)
32.179　变量 --a　135deg
33.1　样式 body .diary-motes i:nth-child(5)
33.36　变量 --a　180deg
33.50　样式 body .diary-motes i:nth-child(6)
33.85　变量 --a　225deg
33.99　样式 body .diary-motes i:nth-child(7)
33.134　变量 --a　270deg
33.148　样式 body .diary-motes i:nth-child(8)
33.183　变量 --a　315deg
35.1　样式 body .diary-orb.dissolve
36.1　样式 body .diary-orb.dissolve .diary-pill
37.1　样式 body .diary-orb.dissolve .diary-ball
38.1　样式 body .diary-orb.dissolve .diary-glyph
39.1　样式 body .diary-orb.dissolve .diary-motes i
40.1　条件或定义 @keyframes diary-dissolve
40.29　样式 0%
40.72　样式 100%
41.1　条件或定义 @keyframes diary-mote
41.25　样式 0%
41.98　样式 100%
44.1　样式 body #diary-pop
44.19　变量 --diary-top　clamp(calc(var(--titlebar-height,56px) + 12px),28vh,calc(var(--titlebar-height,56px) + 70px))
45.1　样式 body[data-form=work] #diary-pop
45.35　变量 --diary-top　clamp(calc(var(--titlebar-height,56px) + 12px),28vh,calc(var(--work-top,64px) + 56px))
46.1　条件或定义 @starting-style
46.19　样式 body #diary-pop
47.1　样式 body #diary-pop[hidden]
48.1　样式 body .diary-head
49.1　样式 body .diary-head small
50.1　样式 body .diary-head h2
51.1　样式 body #diary-pop-close
52.1　样式 body .diary-body
53.1　样式 body .diary-body > :first-child
54.1　样式 body .diary-body p
55.1　样式 body .diary-body :is(ul,ol)
56.1　样式 body .diary-body :is(h1,h2,h3)
57.1　条件或定义 @media(max-width:560px)
58.2　样式 body #diary-pop
59.2　样式 body .diary-head
60.2　样式 body .diary-head h2
61.2　样式 body #diary-pop-close
62.2　样式 body .diary-body
64.1　条件或定义 @media(max-height:160px)
65.2　样式 body #diary-pop
66.2　样式 body .diary-head
67.2　样式 body #diary-pop-close
68.2　样式 body .diary-body
70.1　条件或定义 @media(max-height:80px)
71.2　样式 body #diary-pop
72.2　样式 body .diary-head
73.2　样式 body .diary-head small
74.2　样式 body .diary-head h2
75.2　样式 body #diary-pop-close
78.1　样式 body.reduce-motion :is(#sub-orb,#diary-orb,#diary-pop), body.reduce-motion :is(#sub-orb,#diary-orb,#diary-pop) *, body.reduce-motion :is(#sub-orb,#diary-orb,#diary-pop) *::before, body.reduce-motion :is(…
79.1　条件或定义 @media(prefers-reduced-motion:reduce)
80.2　样式 body :is(#sub-orb,#diary-orb,#diary-pop), body :is(#sub-orb,#diary-orb,#diary-pop) *, body :is(#sub-orb,#diary-orb,#diary-pop) *::before, body :is(#sub-orb,#diary-orb,#diary-pop) *::after
```

## subconscious.mjs

`核心/OS/Client/Desktop/ui/subconscious.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
47.34　创建或交互 doc.getElementById　id
53.20　创建或交互 doc.body.classList.contains　'reduce-motion'
67.16　创建或交互 diaryOrb.querySelector　'.diary-pill small'
72.2　创建或交互 win.addEventListener　'resize'
79.18　动态状态 diaryOrb.dataset.pill　'open'
79.105　动态状态 diaryOrb.dataset.pill　'hover'
87.60　动态状态 pop.hidden　true
87.76　创建或交互 diaryBall.setAttribute　'aria-expanded'
88.54　创建或交互 diaryOrb.classList.remove　'dissolve'
90.52　创建或交互 diaryOrb.classList.contains　'dissolve'
90.92　动态状态 diaryOrb.hidden　true
91.3　创建或交互 diaryOrb.classList.remove　'dissolve'
92.3　动态状态 diaryOrb.hidden　false
94.3　创建或交互 diaryBall.setAttribute　'aria-label'
95.3　创建或交互 diaryOrb.classList.remove　'arrive'
95.65　创建或交互 diaryOrb.classList.add　'arrive'
117.4　动态状态 pop.hidden　false
118.4　创建或交互 diaryBall.setAttribute　'aria-expanded'
130.3　动态状态 pop.hidden　true
131.3　创建或交互 diaryBall.setAttribute　'aria-expanded'
139.3　创建或交互 diaryOrb.classList.add　'dissolve'
141.83　创建或交互 diaryOrb.classList.contains　'dissolve'
141.124　动态状态 diaryOrb.hidden　true
141.145　创建或交互 diaryOrb.classList.remove　'dissolve'
143.2　创建或交互 diaryBall.addEventListener　'click'
144.2　创建或交互 popClose.addEventListener　'click'
148.2　创建或交互 $('plan-bubble')?.addEventListener　'click'
149.2　创建或交互 win.addEventListener　'keydown'
150.2　创建或交互 doc.addEventListener　'pointerdown'
166.2　创建或交互 win.addEventListener　'pagehide'
173.59　动态状态 pop.hidden　true
174.5　创建或交互 diaryBall.setAttribute　'aria-expanded'
176.65　动态状态 diaryOrb.hidden　true
176.86　创建或交互 diaryOrb.classList.remove　'dissolve'
```

## system-notices.mjs

`核心/OS/Client/Desktop/ui/system-notices.mjs`

产品与共享层 · 原登记实现 fb.immune-notices · 直接引用 library-preview.mjs、app-shell.mjs、browser.mjs、chat-column.mjs、chat-status.mjs 等 9 处

```text
57.43　创建或交互 target.addEventListener　name
100.16　创建或交互 el　'button'
101.3　创建或交互 button.setAttribute　'aria-label'
103.3　创建或交互 button.addEventListener　'pointerdown'
104.3　动态状态 button.onclick　async()=>{ const release=interaction?.hold(); try{ await navigator.clipboard.writeText(redactNoticeText(getText())); button.tex…
119.3　创建或交互 node.classList.add　'ui-transient'
123.13　动态状态 close.hidden　true
123.31　创建或交互 close.setAttribute　'aria-hidden'
123.72　动态状态 close.tabIndex　-1
142.5　动态状态 node.dataset.severity　info.severity
143.5　创建或交互 node.style.setProperty　'--sev-color'
144.5　创建或交互 node.style.setProperty　'--sev-glow'
145.36　动态状态 node.hidden　false
158.7　动态状态 node.hidden　true
167.14　动态状态 details.onclick　openDetail
168.3　动态状态 node.onclick　ev=>{if(!ev.target.closest('button'))openDetail();}
169.12　动态状态 close.onclick　()=>end({immediate:true,focus:node.contains(node.ownerDocument.activeElement)})
171.3　创建或交互 node.addEventListener　'keydown'
189.15　创建或交互 document.getElementById　id
192.3　创建或交互 popover.setAttribute　'popover'
193.3　创建或交互 bubble.classList.add　'ui-topbar-trigger'
193.45　创建或交互 popover.classList.add　'ui-topbar-menu'
194.57　创建或交互 el　'div'
194.100　创建或交互 el　'span'
194.142　创建或交互 el　'button'
194.189　创建或交互 el　'button'
194.246　创建或交互 el　'div'
197.19　创建或交互 el　'aside'
198.3　动态状态 hoverCard.id　'system-hover-card'
199.3　创建或交互 hoverCard.setAttribute　'popover'
200.3　动态状态 hoverCard.hidden　true
200.25　创建或交互 hoverCard.setAttribute　'role'
201.3　动态状态 hoverCard.innerHTML　 <header class="shc-head"><span class="shc-dot" aria-hidden="true"></span><strong class="shc-level"></strong><span class="shc-s…
201.24　标记 header.shc-head
201.49　标记 span.shc-dot
201.97　标记 strong.shc-level
201.132　标记 span.shc-source
201.173　标记 p.shc-reason
201.199　标记 pre.shc-detail
239.3　动态状态 close.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>'
239.20　标记 svg
239.64　标记 path
240.3　创建或交互 close.setAttribute　'aria-label'
240.78　创建或交互 popover.replaceChildren　header
241.3　动态状态 popover.style.animation　'none'
244.73　动态状态 hoverCard.hidden　true
258.5　动态状态 hoverCard.style.transform　 translate3d(${Math.round(x)}px,${Math.round(y)}px,0)
267.7　动态状态 hoverCard.dataset.severity　info.severity
268.7　创建或交互 hoverCard.style.setProperty　'--sev-color'
269.7　创建或交互 hoverCard.style.setProperty　'--sev-glow'
270.7　创建或交互 hoverCard.querySelector　'.shc-level'
271.7　创建或交互 hoverCard.querySelector　'.shc-source'
272.7　创建或交互 hoverCard.querySelector　'.shc-reason'
273.22　创建或交互 hoverCard.querySelector　'.shc-detail'
275.117　动态状态 detailEl.hidden　false
276.12　动态状态 detailEl.hidden　true
277.7　动态状态 hoverCard.hidden　false
282.3　创建或交互 hoverCard.addEventListener　'pointerenter'
283.3　创建或交互 hoverCard.addEventListener　'pointerleave'
286.55　创建或交互 bubble.setAttribute　'aria-expanded'
289.86　动态状态 popover.hidden　true
289.106　动态状态 popover.style.pointerEvents　''
291.38　动态状态 popover.style.pointerEvents　'none'
291.126　动态状态 popover.style.opacity　'0'
295.17　创建或交互 document.getElementById　'message'
295.112　创建或交互 document.getElementById　'eyra-trigger'
306.5　动态状态 row.node.dataset.severity　info.severity
307.5　创建或交互 row.node.style.setProperty　'--sev-color'
308.5　创建或交互 row.node.style.setProperty　'--sev-glow'
319.70　创建或交互 row.node.classList.toggle　'unread'
320.5　动态状态 row.read.hidden　!!doc.read&&!row.saving
320.45　动态状态 row.read.disabled　row.saving||!row.loaded
324.51　动态状态 row.time.hidden　!valid
330.78　动态状态 row.message.hidden　false
330.103　动态状态 row.retry.hidden　true
330.125　创建或交互 row.node.setAttribute　'aria-busy'
344.101　动态状态 row.message.hidden　true
344.125　动态状态 row.read.disabled　row.saving
344.154　动态状态 row.copy.disabled　false
350.143　动态状态 row.retry.hidden　false
350.166　动态状态 row.copy.disabled　false
353.25　创建或交互 row.node.setAttribute　'aria-busy'
357.16　创建或交互 el　'details'
357.63　创建或交互 el　'summary'
357.81　创建或交互 el　'span'
357.125　创建或交互 el　'span'
357.166　创建或交互 el　'time'
357.184　创建或交互 el　'span'
357.239　创建或交互 el　'span'
358.21　创建或交互 el　'button'
359.29　创建或交互 removeOne.setAttribute　'aria-label'
360.5　动态状态 removeOne.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>'
360.26　标记 svg
360.70　标记 path
361.21　创建或交互 el　'div'
361.68　创建或交互 el　'small'
361.113　创建或交互 el　'p'
362.16　创建或交互 el　'div'
362.61　创建或交互 el　'p'
362.108　创建或交互 el　'div'
362.150　创建或交互 el　'button'
362.183　创建或交互 el　'button'
364.57　动态状态 row.copy.disabled　true
365.5　创建或交互 dot.setAttribute　'aria-hidden'
366.5　动态状态 node.dataset.noticeId　doc.id
369.72　动态状态 retry.hidden　true
370.5　创建或交互 summary.addEventListener　'pointerenter'
371.5　创建或交互 summary.addEventListener　'pointerleave'
372.5　动态状态 removeOne.onclick　async ev=>{ ev.preventDefault();ev.stopPropagation(); hideHoverCard(true); try{await dismissNotice(doc.id);}catch{} }
377.5　创建或交互 node.addEventListener　'toggle'
378.5　动态状态 retry.onclick　()=>void content(row)
379.5　动态状态 read.onclick　async()=>{ if(row.saving||!row.loaded)return; const ticket=revision;row.saving=true;read.disabled=true;read.textContent='正在保存…'…
381.45　动态状态 read.disabled　true
400.141　动态状态 popover.style.pointerEvents　''
400.172　动态状态 popover.style.opacity　'1'
401.5　动态状态 popover.hidden　false
401.60　创建或交互 bubble.setAttribute　'aria-expanded'
411.21　创建或交互 bubble.setAttribute　'aria-expanded'
426.16　创建或交互 bubble.setAttribute　'aria-expanded'
472.156　创建或交互 bubble.setAttribute　'aria-expanded'
477.3　动态状态 bubble.onclick　()=>openBell()
477.33　动态状态 close.onclick　()=>hide(true)
506.20　动态状态 clear.disabled　value
516.58　动态状态 row.node.style.transitionDelay　(i*40)+'ms'
516.101　创建或交互 row.node.classList.add　'leaving'
531.9　创建或交互 row.node.classList.remove　'leaving'
531.46　动态状态 row.node.style.transitionDelay　''
536.3　动态状态 clear.onclick　()=>clearNotices(clearTargets(documents))
539.3　创建或交互 document.addEventListener　'pointerdown'
540.3　创建或交互 document.addEventListener　'workspace-view-before-change'
546.3　创建或交互 document.addEventListener　'keydown'
547.3　创建或交互 window.addEventListener　'resize'
547.46　创建或交互 window.visualViewport?.addEventListener　'resize'
547.105　创建或交互 window.visualViewport?.addEventListener　'scroll'
549.207　创建或交互 list.replaceChildren
554.5　动态状态 slot.hidden　!documents.length
554.35　创建或交互 bubble.classList.toggle　'unread'
555.56　创建或交互 bubble.setAttribute　'aria-label'
566.7　动态状态 bubble.dataset.severity　topSev.severity
567.7　创建或交互 bubble.style.setProperty　'--sev-color'
568.7　创建或交互 bubble.style.setProperty　'--sev-glow'
605.83　动态状态 bubble.onclick　null
```

## system.css

`核心/OS/Client/Desktop/ui/system.css`

产品与共享层 · 原登记消费 token.glass

```text
14.1　样式 body
14.8　变量 --ui-ring　rgba(230,233,240,.85)
14.40　变量 --ui-glow　0 0 16px rgba(185,200,255,.22)
14.81　变量 --ui-sub　#c7b8ff
17.1　样式 body #screen #conversation :is(#answer-stage,.team-voice)[data-kind=thinking] :is(#voice,.team-voice-text)
18.1　样式 body .thought-view
19.1　样式 body .tv-titles
20.1　样式 body .tv-title
21.1　样式 body .tv-title.in
22.1　样式 body .tv-title.out
23.1　条件或定义 @keyframes tv-title-in
23.26　样式 from
23.73　样式 to
24.1　条件或定义 @keyframes tv-title-out
24.27　样式 from
24.76　样式 to
26.1　样式 body .tv-title.idle
27.1　样式 body .tv-title.idle.in
28.1　条件或定义 @keyframes tv-shimmer
28.25　样式 from
28.62　样式 to
29.1　样式 body .tv-flow
30.1　样式 body .tv-text
32.1　样式 body .tv-text .tv-new
33.1　条件或定义 @keyframes tv-emerge
33.24　样式 from
33.89　样式 to
34.1　样式 body.reduce-motion :is(.tv-title,.tv-new)
35.1　条件或定义 @media (prefers-reduced-motion:reduce)
35.42　样式 body :is(.tv-title,.tv-new)
38.1　样式 body :is(#plan-pop,#diary-pop,#exit-ask)
43.1　样式 body #plan-pop .plan-head h2, body .diary-head h2
44.1　样式 body .diary-head
45.1　样式 body .diary-head small
47.1　样式 body #exit-ask button
48.1　样式 body #exit-ask button:hover:not(:disabled)
49.1　样式 body #exit-ask button.primary
50.1　样式 body #exit-ask button.primary:hover
51.1　样式 body #exit-ask button.quiet
54.1　样式 body :is(.plan-ball,.sub-ball,.diary-ball,.ask-orb)
55.1　样式 body :is(.plan-ball,.sub-ball,.diary-ball,.ask-orb):focus-visible
57.1　样式 body .sub-core
58.1　样式 body .sub-ring
59.1　样式 body .sub-orb[data-state=running] .sub-ring
60.1　样式 body .sub-orb[data-waiting=true] .sub-ring
61.1　条件或定义 @keyframes sub-wait-white
61.29　样式 0%,100%
61.71　样式 50%
62.1　样式 body .sub-orb[data-state=failed] .sub-core
63.1　样式 body .diary-ball
64.1　样式 body .diary-orb.arrive .diary-ball
65.1　样式 body .diary-glyph
66.1　样式 body .diary-motes i
67.1　样式 body .ask-orb
68.1　样式 body .ask-orb::after
70.1　样式 body :is(.plan-pill,.diary-pill), body .sub-orb[data-fold=line] .sub-card
71.1　样式 body .diary-pill small, body .plan-pill small
73.1　样式 body .sub-card
74.1　样式 body .sub-tag
75.1　样式 body .sub-tag::before
76.1　样式 body .sub-steps li
77.1　样式 body .sub-steps li::before
78.1　样式 body .sub-steps li.current
79.1　样式 body .sub-steps li.current::before
81.1　样式 body .diary-body
82.1　样式 body .diary-body :is(h1,h2,h3)
89.1　样式 :root
89.9　变量 --ui-scale　1
89.23　变量 --os-scale　calc(var(--scale,1) * var(--ui-scale))
90.1　样式 body
91.1　样式 body
91.8　变量 --eyra-size　calc(104px * var(--os-scale))
91.51　变量 --eyra-compact　calc(52px * var(--os-scale))
92.1　样式 body :is(#eyra-trigger,.role-trigger)
93.1　样式 body #presence-label
94.1　样式 body #conversation-content
95.1　样式 body #composer
96.1　样式 body #composer #message
97.1　样式 body #status-anchor
98.1　样式 body #usage-anchor
99.1　样式 body #desktop-dock button
101.1　样式 body :is(.plan-ball,.sub-ball,.diary-ball,.ask-orb)
102.1　样式 body .plan-pill
104.1　样式 body #os-home,body #view-surface,body #panel-content
105.1　样式 body #view-content > #onboarding,body #panel-content
106.1　样式 body .thought-view .tv-title
107.1　样式 body .thought-view .tv-text
108.1　样式 body #activity-detail :is(#answer-stage,.team-voice)
111.1　样式 body .stage-body .other-facts
112.1　样式 body .stage-body .other-key
113.1　样式 body .stage-body .other-value
114.1　样式 body .stage-body :is(.other-args,.other-outcome)
115.1　样式 body .stage-body .other-outcome
118.1　样式 body #toast.ui-feedback
119.3　变量 --caption-bottom　max(clamp(26px,5.5vh,68px),var(--caption-clearance,0px))
124.1　样式 body #toast.ui-feedback:not(.away):is(.error,:has(details),:focus-within,[data-overflow])
124.93　变量 --caption-events　auto
125.1　样式 body #toast.ui-feedback:not(.error):not(:has(details)) .ui-feedback-close, body #toast:not(.error) .notice-copy
127.1　样式 body #toast.ui-feedback .ui-feedback-close
128.1　样式 body #toast.ui-feedback .ui-feedback-diagnostic
129.1　样式 body #toast[hidden]
130.1　样式 body #toast.error
131.1　样式 body #toast .notice-text
132.1　样式 body :is(#toast,#presence-caption) .notice-copy
133.1　样式 body :is(#toast,#presence-caption) .notice-copy:hover
134.1　样式 body .notice-copy:focus-visible
135.1　样式 body #screen #conversation #presence-caption:not([hidden])
136.1　样式 body #screen #conversation #presence-caption .notice-text
137.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation #presence-caption .notice-text
141.1　样式 body[data-form=folded] #screen #conversation #presence-caption:not([hidden])
145.1　样式 body[data-form=folded] #screen #conversation #presence-caption .notice-text
148.1　样式 body #system-popover :is(.system-content,.system-load-status,.system-title,.system-preview)
152.1　样式 body :is(#stage,.team-exec) .stage-pane
153.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=running]
154.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=failed]
155.1　样式 body :is(#stage,.team-exec) .stage-head
156.1　样式 body :is(#stage,.team-exec) .stage-head > svg
157.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-head > svg
158.1　样式 body :is(#stage,.team-exec) .stage-title
159.1　样式 body :is(#stage,.team-exec) .stage-state
160.1　样式 body :is(#stage,.team-exec) .stage-state:empty
161.1　样式 body :is(#stage,.team-exec) .stage-state::before
162.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-state
163.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-state::before
164.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=completed] .stage-state::before
165.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=failed] .stage-state
166.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=failed] .stage-state::before
167.1　样式 body :is(#stage,.team-exec) .stage-body
168.1　样式 body :is(#stage,.team-exec) .stage-body > :is(.other-facts,.other-args,.other-outcome,.stage-empty,.stage-error)
169.1　样式 body :is(#stage,.team-exec) .stage-body .other-facts
170.1　样式 body :is(#stage,.team-exec) .stage-body .other-key
171.1　样式 body :is(#stage,.team-exec) .stage-body .other-value
172.1　样式 body :is(#stage,.team-exec) .stage-body .other-outcome
173.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=failed] .stage-body .other-outcome
175.1　样式 body :is(#stage,.team-exec) .desktop-terminal-view .terminal-view-screen
176.1　样式 body :is(#stage,.team-exec) .desktop-terminal-view .terminal-view-follow
179.1　样式 body :is(#stage,.team-exec) .search-box
180.1　样式 body :is(#stage,.team-exec) .search-pane .search-results
181.1　样式 body :is(#stage,.team-exec) .search-hit
182.1　样式 body :is(#stage,.team-exec) .search-hit:hover
183.1　样式 body :is(#stage,.team-exec) .search-answer
184.1　样式 body :is(#stage,.team-exec) .hit-dot
185.1　样式 body :is(#stage,.team-exec) .search-box svg
186.1　样式 body :is(#stage,.team-exec) .search-caret
188.1　样式 body :is(#stage,.team-exec) .image-frame img
189.1　样式 body :is(#stage,.team-exec) .image-view.arrived .image-frame::after
190.1　样式 body :is(#stage,.team-exec) .image-eye
196.1　样式 body
196.8　变量 --pop-bg　var(--glass-surface)
196.39　变量 --pop-blur　var(--glass-filter)
196.71　变量 --pop-edge　var(--glass-edge)
196.101　变量 --pop-shadow　var(--glass-shadow)
196.135　变量 --pop-backdrop　var(--glass-veil)
197.1　样式 body #diary-pop
204.1　样式 body #desktop-dock :is(#dock-home,#dock-code,#dock-workspace)
205.1　样式 body #desktop-dock #dock-link
206.1　样式 body #desktop-dock #dock-hub
207.1　样式 body #desktop-dock #api-slot
208.1　样式 body #desktop-dock #dock-situation
209.1　样式 body #desktop-dock #dock-situation[hidden], body #desktop-dock #dock-link[hidden] ~ #dock-situation
210.1　样式 body:not([data-desktop-page=link]) #desktop-dock #dock-link[data-situation=true] ~ #dock-situation
211.1　样式 body #desktop-dock #dock-link[data-alert=true] svg
212.1　样式 .dock-situation .st-frame
213.1　样式 .dock-situation .st-line
213.28　变量 --tone　207,213,224
214.1　样式 .dock-situation .st-line.long
215.1　样式 .dock-situation .st-line[data-tone=live]
215.44　变量 --tone　238,241,247
216.1　样式 .dock-situation .st-line[data-tone=warn]
216.44　变量 --tone　233,207,143
217.1　样式 .dock-situation .st-line[data-tone=alert]
217.45　变量 --tone　236,166,156
218.1　样式 .dock-situation .st-dot
219.1　样式 .dock-situation .st-dot::after
220.1　样式 .dock-situation .st-line[data-tone=calm] .st-dot, .dock-situation .st-line[data-tone=calm] .st-dot::after
221.1　样式 .dock-situation .st-line.in
222.1　样式 .dock-situation .st-line.out
223.1　条件或定义 @keyframes dock-heartbeat
223.29　样式 0%,100%
223.50　样式 14%
223.70　样式 28%
223.87　样式 42%
223.107　样式 56%
224.1　条件或定义 @keyframes dock-pulse-ring
224.30　样式 0%
224.58　样式 70%,100%
225.1　条件或定义 @media (prefers-reduced-motion: reduce)
225.43　样式 .dock-situation .st-line, .dock-situation .st-dot, .dock-situation .st-dot::after, body #desktop-dock #dock-link[data-alert=true] svg
230.1　样式 body :is(#stage,.team-exec) .stage-pane
231.1　样式 body :is(#stage,.team-exec) .stage-pane:not([data-kind=other]) .stage-head
232.1　样式 body :is(#stage,.team-exec) .stage-head::before
233.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-head::before
234.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=failed] .stage-head::before
235.1　样式 body :is(#stage,.team-exec) .stage-title
236.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-state::before
237.1　样式 body :is(#stage,.team-exec) .stage-body
238.1　条件或定义 @keyframes stage-heartbeat
238.30　样式 0%
238.50　样式 9%
238.68　样式 18%
238.88　样式 27%
238.108　样式 45%,100%
239.1　条件或定义 @media (prefers-reduced-motion:reduce)
239.42　样式 body :is(#stage,.team-exec) .stage-pane, body :is(#stage,.team-exec) .stage-head::before
242.1　样式 body :is(#stage,.team-exec) .search-pane
243.1　样式 body :is(#stage,.team-exec) .search-box
244.1　样式 body :is(#stage,.team-exec) .search-answer:not([hidden])
```

## task-view.mjs

`核心/OS/Client/Desktop/ui/task-view.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
12.17　动态状态 this.id　''
13.14　动态状态 this.id　id
```

## terminal-host.mjs

`核心/OS/Client/Desktop/ui/terminal-host.mjs`

产品与共享层 · 原清单未列入 · 直接引用 terminal-view.mjs、shell-workspace.mjs、app-servers.mjs

```text
14.13　创建或交互 doc.createElement　'div'
15.2　动态状态 host.className　'xterm-host'
15.30　动态状态 host.style.cssText　'width:100%;height:100%;min-width:0'
16.2　创建或交互 parent.replaceChildren　host
```

## thinking.css

`核心/OS/Client/Desktop/ui/thinking.css`

产品与共享层 · 原清单未列入 · 直接引用 ui-system.css

```text
12.1　样式 body :is(.thought-view,.agent-thought,.thinking-content,.chat-entry[data-thought=true] .chat-text,#answer-stage[data-kind=thinking] #voice,[data-text-kind=thinking])
13.2　变量 --region-font　var(--os-thinking-font,"Segoe UI","Microsoft YaHei",sans-serif)
13.80　变量 --region-size　var(--os-thinking-size,14px)
13.123　变量 --region-weight　var(--os-thinking-weight,400)
13.169　变量 --region-line　var(--os-thinking-line,1.6)
13.211　变量 --region-letter　var(--os-thinking-letter,0px)
13.257　变量 --region-paragraph　var(--os-thinking-paragraph,12px)
17.1　样式 body .thought-view :is(.tv-title,.tv-flow,.tv-text),body [data-text-kind=thinking] *
18.1　样式 body .thought-view .tv-title
19.1　样式 body .thought-view .tv-flow
20.1　样式 body :is(.tv-flow,.tv-text,.tv-title),body .work-transcript-block[data-kind=thinking] .work-transcript-text
```

## tidy-range.mjs

`核心/OS/Client/Desktop/ui/tidy-range.mjs`

产品与共享层 · 原登记实现 ctrl.range · 直接引用 library-preview.mjs、chat-layout.mjs、connection.mjs、profile-media.mjs

```text
33.31　创建或交互 input.parentElement?.querySelector　'output'
34.15　创建或交互 doc.createElement　'input'
34.63　动态状态 number.className　'range-number'
35.28　创建或交互 input.parentElement?.querySelector　'span'
36.2　创建或交互 input.setAttribute　'aria-label'
36.40　创建或交互 number.setAttribute　'aria-label'
37.13　创建或交互 doc.createElement　'span'
37.39　动态状态 unit.className　'range-unit'
38.13　创建或交互 output.classList.add　'range-value'
38.49　创建或交互 output.replaceChildren　number
40.99　动态状态 number.disabled　isLocked
40.277　创建或交互 input.style.setProperty　'--fill'
44.2　动态状态 number.oninput　()=>{if(locked()){paint();return;}if(number.value===''||!Number.isFinite(Number(number.value)))return;pointer=false;original??=…
45.2　动态状态 number.onfocus　()=>{pointer=false;original=null;}
62.2　动态状态 number.onchange　()=>finishNumber()
63.2　动态状态 number.onblur　()=>finishNumber()
64.2　动态状态 number.onkeydown　event=>{ if(event.key!=='Enter'&&event.key!=='Escape')return; event.preventDefault();event.stopPropagation();finishNumber(event…
79.2　创建或交互 input.addEventListener　'pointerdown'
79.45　创建或交互 input.addEventListener　'pointerup'
79.84　创建或交互 input.addEventListener　'pointercancel'
80.2　创建或交互 doc.addEventListener　'pointerup'
80.44　创建或交互 doc.addEventListener　'pointercancel'
80.90　创建或交互 win?.addEventListener　'blur'
81.2　创建或交互 input.addEventListener　'input'
81.44　创建或交互 input.addEventListener　'keydown'
82.179　动态状态 number.oninput　number.onfocus=number.onchange=number.onblur=number.onkeydown=null
82.194　动态状态 number.onfocus　number.onchange=number.onblur=number.onkeydown=null
82.209　动态状态 number.onchange　number.onblur=number.onkeydown=null
82.225　动态状态 number.onblur　number.onkeydown=null
82.239　动态状态 number.onkeydown　null
```

## tool-digest.mjs

`核心/OS/Client/Desktop/ui/tool-digest.mjs`

产品与共享层 · 原清单未列入 · 直接引用 brief-projection.mjs、stage.mjs、views.mjs、work-surface.mjs

```text
65.44　创建或交互 doc.createElement　tag
65.80　动态状态 n.className　className
66.36　界面构造 make　make('div','tool-digest')
66.62　动态状态 root.dataset.state　item.state||''
68.34　界面构造 make　make('p','digest-error',d.error)
69.33　界面构造 make　make('p','digest-lead',d.lead)
71.14　界面构造 make　make('dl','digest-facts')
72.56　界面构造 make　make('div')
72.74　界面构造 make　make('dd','',row.value)
72.98　动态状态 box.dataset.digestKey　'fact/'+row.label+'/'+index
72.181　界面构造 make　make('dt','',row.label)
76.13　界面构造 make　make('section','digest-section')
76.74　动态状态 box.dataset.digestKey　'section/'+section.label
76.132　界面构造 make　make('h4','',section.label)
78.95　界面构造 make　make('div','chat-text')
80.102　创建或交互 parsed.querySelectorAll　'script,style,iframe,object,embed'
82.24　创建或交互 parsed.body.querySelectorAll　'p,h1,h2,h3,h4,tr,li,br'
82.91　创建或交互 parsed.createTextNode　'\n'
88.65　界面构造 make　make('button','digest-gap','展开本次内容')
88.121　动态状态 more.onclick　event=>{expanded.add(section.label);const button=event.currentTarget,body=button.previousSibling;if(format==='html')body.textCo…
91.59　界面构造 make　make('pre','digest-text',section.text)
93.14　界面构造 make　make('button','digest-gap','展开中间 '+fold.hidden+' '+fold.unit)
94.4　动态状态 gap.onclick　event=>{expanded.add(section.label);const button=event.currentTarget;button.previousSibling.textContent=section.text;button.nex…
95.15　界面构造 make　make('pre','digest-text',fold.head)
95.55　界面构造 make　make('pre','digest-text digest-tail',fold.tail)
99.49　界面构造 make　make('p','digest-note',note)
101.25　创建或交互 doc.getElementById　'document-viewer'
102.14　界面构造 make　make('button','digest-open','打开文档')
103.3　动态状态 open.onclick　event=>{const button=event.currentTarget;doc.dispatchEvent(new doc.defaultView.CustomEvent('aieyra:open-document',{detail:{id,f…
106.98　界面构造 make　make('p','digest-note',['queued','running'].includes(item.state)?'等待操作结果…':'完整回执可在历史中查看。')
115.15　创建或交互 doc.createElement　'button'
115.64　动态状态 notice.className　'digest-gap'
115.123　动态状态 notice.hidden　true
122.4　动态状态 element.dataset.state　fresh.dataset.state||''
124.4　动态状态 notice.hidden　!deferred
128.90　动态状态 notice.onclick　null
130.2　动态状态 notice.onclick　()=>view.update(current,{force:true})
```

## tool-tray.css

`核心/OS/Client/Desktop/ui/tool-tray.css`

产品与共享层 · 原登记消费 token.glass

```text
13.1　样式 body #tool-tray
14.1　样式 body #tool-tray[hidden]
15.1　样式 body #tool-tray[data-open=true]
17.1　样式 body #tool-tray::after
18.1　样式 body #tool-tray .tool-tray-list
19.1　样式 body #tool-tray li
20.1　样式 body #tool-tray li > i
21.1　样式 body #tool-tray li > span
22.1　样式 body #tool-tray li[data-state=running] > i
23.1　样式 body #tool-tray li[data-state=done]
24.1　样式 body #tool-tray li[data-state=failed]
25.1　样式 body #tool-tray li[data-state=failed] > i
26.1　样式 body #tool-tray li[data-state=waiting] > i
27.1　样式 body #tool-tray .tool-tray-action
28.1　样式 body #tool-tray .tool-tray-action:hover
29.1　样式 body #tool-tray .tool-tray-action:focus-visible
30.1　样式 body #tool-tray .tool-tray-action[hidden]
31.1　条件或定义 @keyframes tool-tray-in
31.27　样式 from
32.1　条件或定义 @media (prefers-reduced-motion:reduce)
32.42　样式 body #tool-tray, body #tool-tray li, body #tool-tray li > i
33.1　样式 body.reduce-motion #tool-tray, body.reduce-motion #tool-tray li, body.reduce-motion #tool-tray li > i
```

## typewriter.mjs

`核心/OS/Client/Desktop/ui/typewriter.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 companion.mjs、work-transcript.mjs

```text
1.1　界面模块 typewriter.mjs
```

## ui-foundation.css

`核心/OS/Client/Desktop/ui/ui-foundation.css`

产品与共享层 · 原登记消费 token.glass · 直接引用 app-shell.css、extensions.css、module-shell.css、surface-menu.css、ui-system.css 等 6 处

```text
15.1　样式 body .ui-tip-native
16.1　样式 .ui-tip:has(> .ui-tip-title)
17.1　样式 .ui-tip-title
18.1　样式 .ui-tip-title strong,.ui-tip-title small
19.1　样式 .ui-tip-title strong
20.1　样式 .ui-tip-title small
22.1　样式 body .ui-tip[data-topbar-tip]
28.1　样式 body .ui-tip[data-topbar-tip=menu]
30.1　样式 body button.ui-round-control,body #onboarding button.ui-round-control
31.2　变量 --control-size　32px
34.1　样式 body button.ui-round-control>svg,body #onboarding button.ui-round-control>svg
35.1　样式 body button.ui-round-control:hover:enabled,body #onboarding button.ui-round-control:hover:enabled
36.1　样式 body button.ui-round-control:disabled
37.1　样式 body :is(.ui-tabs,.theme-sorts,.ui-pages,.settings-actions,.ui-dialog-actions,.me-foot) button,body .ui-rail-button,body button.ui-round-control,body .theme-like
40.1　条件或定义 @media(prefers-reduced-motion:no-preference)
41.2　样式 body:not(.reduce-motion) :is(.ui-tabs,.theme-sorts,.ui-pages,.settings-actions,.me-foot,.ui-dialog-actions) button:enabled:active:not([aria-disabled=true]),body:not(.reduce-motion) :is(button.ui-round-co…
42.2　样式 body:not(.reduce-motion) :is(#minimize-window,#maximize-window,#close-window) svg
43.2　样式 body:not(.reduce-motion) :is(#minimize-window,#maximize-window,#close-window):active svg
45.1　样式 body .ui-tip.model-hover
46.1　样式 body .ui-tip-native.model-hover
47.1　样式 body .model-hover .mh-head
48.1　样式 body .model-hover .mh-facts
```

## ui-outcomes.mjs

`核心/OS/Client/Desktop/ui/ui-outcomes.mjs`

产品与共享层 · 原清单未列入 · 直接引用 agent-handoff.mjs、daily-evidence.mjs、hub.mjs、insights.mjs、map.mjs 等 11 处

```text
38.52　创建或交互 doc.getElementById　id
106.16　创建或交互 doc.getElementById　kind==='usage'?'document-viewer':'system-popover'
162.2　创建或交互 win.addEventListener　'blur'
165.35　创建或交互 doc.addEventListener　name
188.22　创建或交互 group.querySelectorAll　selector
224.41　创建或交互 doc.getElementById　view
231.21　创建或交互 panel.querySelectorAll　selector
232.21　创建或交互 panel.querySelector　selector
237.13　创建或交互 doc.getElementById　'desktop-dock'
239.26　创建或交互 dock.querySelectorAll　'button[data-view-key]'
248.21　创建或交互 doc.querySelectorAll　'.canvas-toolbar[data-local-zoom],.hq-tabs'
249.40　创建或交互 group.classList.contains　'hq-tabs'
259.49　创建或交互 doc.querySelectorAll　selector
259.82　创建或交互 doc.querySelector　selector
303.17　创建或交互 doc.getElementById　route.id
304.46　创建或交互 doc.querySelector　'dialog[open]:modal'
322.4　创建或交互 doc.getElementById　'hub-view'
359.2　创建或交互 win.addEventListener　'blur'
362.35　创建或交互 on.addEventListener　name
```

## ui-system.css

`核心/OS/Client/Desktop/ui/ui-system.css`

产品与共享层 · 原登记消费 token.glass

```text
17.1　样式 body :is(.module-bar,#status-anchor)
18.1　样式 body #system-popover
19.1　样式 body #system-bubble
20.1　样式 body :is(.module-bar,#status-anchor) .window-controls
21.1　样式 body :is(.module-bar,#status-anchor) .window-controls, body :is(.module-bar,#status-anchor) .window-controls *
23.1　样式 .window-controls button
24.1　样式 body #dock-situation,body #module-situation
28.1　样式 body #desktop-dock
29.1　样式 body #usage-anchor
30.1　样式 body #status-anchor
31.1　样式 body #status-rail
32.1　样式 body.native-eyra-overlay :is(#emergence,#bottom-bar)
33.1　样式 body.native-eyra-overlay #emergence *,body.native-eyra-overlay #emergence *::before,body.native-eyra-overlay #emergence *::after, body:is([data-view=conversation-view],[data-view=group-view],[data-view=g…
37.1　样式 body[data-form=folded] #view-content > :is(#document-viewer,#control-view,#settings-view)
38.1　样式 body .hx .role-ring
39.1　样式 body .hx .role-ring .role-face
40.1　样式 .chat-phase
43.1　样式 body #onboarding .profile-pair
43.34　变量 --profile-avatar-size　112px
43.62　变量 --profile-ring-space　calc(var(--profile-avatar-size) / .7)
44.1　样式 body #onboarding #role-settings
45.1　样式 body #onboarding .profile-card
46.1　样式 body #onboarding .profile-card > :is(.avatar-slot,.role-ring)
47.1　样式 body #onboarding .profile-card .avatar-slot
48.1　样式 body #onboarding .identity-controls
49.1　样式 body #onboarding .profile-pair .identity-controls
50.1　样式 body #onboarding .profile-pair .identity-controls .media-source
51.1　样式 body #onboarding .identity-controls input
52.1　样式 body #onboarding .identity-controls input:focus
54.1　样式 body #onboarding :is(#avatar-eyra,.role-setting .role-ring)
54.63　变量 --profile-halo-size　calc(var(--profile-avatar-size) / .77)
55.1　样式 body #onboarding :is(#avatar-eyra,.role-setting .role-ring):has(img:not([hidden]))
55.86　变量 --profile-halo-size　calc(var(--profile-avatar-size) / .7)
56.1　样式 body #onboarding .user-profile .avatar-slot
57.1　样式 body #onboarding .user-profile .avatar-slot::before, body #onboarding .user-profile .avatar-slot::after
62.1　样式 body #onboarding .user-profile .avatar-slot::before
63.1　样式 body #onboarding .user-profile .avatar-slot::after
65.1　样式 body #onboarding #avatar-eyra
66.1　样式 body #onboarding .avatar-slot img
67.1　样式 body #onboarding #avatar-eyra img
68.1　条件或定义 @media(max-width:480px)
69.2　样式 body #onboarding .profile-pair
69.33　变量 --profile-avatar-size　64px
70.2　样式 body #onboarding .profile-card
71.2　样式 body #onboarding .identity-controls
73.1　样式 body #onboarding :is(#user-ring-colors,#eyra-ring-colors)
74.1　样式 body #onboarding :is(#user-ring-colors,#eyra-ring-colors) button
75.1　样式 body #onboarding :is(#user-ring-colors,#eyra-ring-colors) button::before
76.1　样式 body #onboarding :is(#user-ring-colors,#eyra-ring-colors) button:hover::before
77.1　样式 body #onboarding :is(#user-ring-colors,#eyra-ring-colors) button[aria-pressed=true]::before
78.1　样式 body .chat-entry.user .chat-avatar
82.1　样式 body .chat-entry.user .chat-avatar img
83.1　样式 body .chat-entry.user .chat-avatar::before, body .chat-entry.user .chat-avatar::after
88.1　样式 body .chat-entry.user .chat-avatar::before
92.1　样式 body .chat-entry.user .chat-avatar::after
95.1　样式 .notice-reason
96.1　样式 body #presence-caption:has(.notice-reason:not([hidden]))
96.60　变量 --caption-direction　column
97.1　样式 body #onboarding .role-box .link-name,body #onboarding .role-box .link-control
98.1　样式 body #onboarding .role-box .link-control > :first-child
99.1　样式 body #onboarding .role-box .glass-select
100.1　样式 body #onboarding .role-box .link-control > .glass-select
101.1　样式 body.settings-extension[data-visible=false] .role-ring::before,body.settings-extension[data-visible=false] .role-ring::after
102.1　样式 .chat-entry[data-thought=true] .chat-text
103.1　样式 .chat-entry[data-thought=true][data-streaming=false] .chat-text
104.1　样式 .chat-entry[data-streaming=true] .chat-text
105.1　条件或定义 @media(max-width:900px)
106.2　样式 body[data-form=work] #screen #conversation
107.2　样式 body.composer-open[data-form=work] #screen #conversation
107.76　变量 --input-reserve　0px
108.2　样式 body #usage-anchor .model-display
109.2　样式 body #status-anchor
110.2　样式 body #desktop-dock
112.1　条件或定义 @media(max-width:680px)
113.2　样式 body #usage-anchor
118.1　条件或定义 @media(max-width:850px)
119.2　样式 body #desktop-dock #route-title
121.1　条件或定义 @media(max-width:680px)
122.2　样式 body #desktop-dock
123.2　样式 body #desktop-dock button
125.1　条件或定义 @media(max-width:575px)
126.2　样式 body #status-anchor
127.2　样式 body #desktop-dock #route-title
128.2　样式 body #desktop-dock
129.2　样式 body #status-anchor #desktop-dock #dock-sessions
130.2　样式 body #status-anchor #desktop-dock #dock-sessions::after
131.2　样式 body #status-anchor #session-indicators
132.2　样式 body #status-anchor .window-controls button
136.1　样式 body #composer #message
139.1　样式 body #conversation
142.1　样式 body :where(button,[role=button],summary,a[href],input,textarea):focus-visible
143.1　样式 body :where(button):disabled
146.1　样式 body :is(#plan-pop,#report-pop,#diary-pop,#extension-overflow-list,#onboarding .account-pop,.contact-bio,.gv-mention,.gv-station)
150.1　样式 body :is(#plan-pop,#report-pop,#diary-pop,#system-popover,#exit-ask)
154.1　样式 .account-status
159.1　样式 .account-status[hidden]
160.1　样式 .account-status-avatar
167.1　样式 .account-status-avatar:not(:has(img))::before
172.1　条件或定义 @media(forced-colors:active)
173.2　样式 .account-status-avatar:not(:has(img))::before
175.1　样式 body #status-anchor .account-status:is(:hover,:focus-visible,[aria-expanded=true])
178.1　样式 .account-status:is(:hover,:focus-visible,[aria-expanded=true]) .account-status-avatar
179.1　样式 .account-status-avatar img
182.1　样式 body .stage-head .stage-state
183.1　样式 body .stage-pane[data-state=running] .stage-head::after
184.1　样式 body .stage-pane[data-state=failed] .stage-state
186.1　样式 body .tool-evidence
187.1　样式 body .tool-evidence h4
188.1　样式 body .tool-evidence pre
191.1　样式 body .stage-pane[data-kind=transcript] .stage-body
192.1　样式 body .stage-pane[data-kind=transcript] .tool-receipts
193.1　样式 body .stage-pane[data-kind=transcript] .tool-receipt-body
194.1　样式 body .stage-pane[data-kind=transcript] :is(.transcript-command,.transcript-output)
195.1　样式 body .stage-pane[data-kind=transcript] .transcript-command
196.1　样式 body :is(.plan-ball,.diary-ball,.conversation-orb)
197.1　样式 body :is(.plan-ball,.diary-ball,.conversation-orb) > svg
199.1　样式 body .chat-entry[data-subprocess=true] .chat-main
200.1　样式 body .chat-entry[data-subprocess=true] .chat-text
200.162　变量 --thought-height　calc(var(--eyra-avatar,110px) - var(--chat-name,14px) * 1.45 - 4px)
201.1　样式 body .chat-entry[data-subprocess=true] .chat-name
202.1　样式 body .chat-entry[data-subprocess=true] .chat-phase
203.1　样式 body .sub-tool-line
204.1　样式 body .sub-tool-dot
205.1　样式 body .chat-entry[data-streaming=true] .sub-tool-dot
206.1　条件或定义 @media (prefers-reduced-motion:no-preference)
207.2　样式 body:not(.reduce-motion,[data-visible=false],[data-ui-hidden=true]) .chat-entry[data-streaming=true] .sub-tool-dot
210.1　样式 body[data-form=folded] #screen #conversation :is(#presence-caption,#muse,.thought-view), body[data-form=folded]:not([data-caption=true]) #screen #conversation :is(#answer-stage,.team-voice), body[data-fo…
212.1　样式 body .notice-copy
214.1　样式 body .esc-stop-hint
214.36　变量 --caption-bottom　max(var(--caption-clearance,0px),clamp(26px,5.5vh,68px))
215.1　样式 body .esc-stop-hint[hidden]
216.1　样式 body:has(#esc-stop-hint:not([hidden])) #toast.ui-feedback:not(.error)
217.1　样式 body:has(#toast.error:not([hidden])) .esc-stop-hint
217.55　变量 --caption-bottom　max(var(--caption-clearance,0px) + 60px,104px)
219.1　样式 body:is([data-visible=false],[data-ui-hidden=true],.native-eyra-overlay,[data-view=browser-view],[data-view$=-module-view]) #screen #conversation :is(#eyra-trigger,.role-trigger), body:is([data-visible=f…
223.1　样式 body.reduce-motion #screen #conversation :is(#eyra-trigger,.role-trigger),body.reduce-motion #screen #conversation :is(#eyra-trigger,.role-trigger) *,body.reduce-motion #screen #conversation :is(#eyra-tr…
224.1　条件或定义 @media(prefers-reduced-motion:reduce)
224.41　样式 body #screen #conversation :is(#eyra-trigger,.role-trigger),body #screen #conversation :is(#eyra-trigger,.role-trigger) *,body #screen #conversation :is(#eyra-trigger,.role-trigger)::before,body #screen …
227.1　样式 body[data-form=folded].composer-open #control-view #control-surface
228.1　样式 body[data-form=folded].composer-open #control-remote
229.1　样式 body.native-eyra-overlay.composer-open #control-view #control-surface
232.1　样式 body dialog#image-viewer
233.1　样式 body dialog:not(#onboarding) .ce-option:focus-visible
235.1　样式 .web-reference-preview
236.1　样式 .web-reference-preview time
237.1　样式 .web-reference-preview h2
237.62　样式 .web-reference-preview p
237.152　样式 .web-reference-preview pre
237.234　样式 .web-reference-preview footer
239.1　样式 .chat-entry.user .chat-actions
240.1　样式 .chat-entry.user:hover .chat-actions,.chat-entry.user:focus-within .chat-actions
241.1　样式 .chat-action
242.1　样式 .chat-action[hidden]
242.35　样式 .chat-action:hover
242.104　样式 .chat-action:focus-visible
243.1　样式 .chat-action svg
244.1　样式 .chat-entry.user[data-clamped=true]:not([data-expanded=true]) .chat-text
245.1　样式 body .chat-entry.user .chat-text.user-md
246.1　样式 body .chat-entry.user .chat-text.user-md > :first-child
246.70　样式 body .chat-entry.user .chat-text.user-md > :last-child
248.1　样式 :is(#reconnect,#startup-retry,#startup-settings,#startup-skip,#control-retry)
249.1　样式 :is(#reconnect,#startup-retry,#startup-settings,#startup-skip,#control-retry):hover:not(:disabled)
250.1　样式 :is(#reconnect,#startup-retry,#startup-settings,#startup-skip,#control-retry):active:not(:disabled)
251.1　样式 :is(#reconnect,#startup-retry,#startup-settings,#startup-skip,#control-retry):focus-visible
254.1　样式 body #startup
255.1　样式 #startup-actions
258.1　样式 body .chat-entry.user.link-notice .chat-avatar,body .chat-entry.user.link-notice .chat-name
259.1　样式 body .chat-entry.user.link-notice .chat-text
261.1　条件或定义 @keyframes ui-status-breathe
261.32　样式 0%,100%
261.66　样式 45%
266.1　样式 body #status-anchor #window-drag-region
267.1　样式 body:is(.module-container,.settings-extension) #status-anchor #window-drag-region
268.1　样式 body #status-anchor .session-indicators
269.1　样式 body #status-anchor .topbar-icon
270.1　样式 body #status-anchor .topbar-icon:is(:hover,:focus-visible,[aria-expanded=true])
271.1　样式 body #status-anchor .usage-readout:is(:hover,:focus-visible) .usage-current
272.1　样式 body #status-anchor .topbar-icon [hidden]
273.1　样式 .topbar-icon[data-active=true] .usage-meter
274.1　样式 .model-readout[data-expanded=true] .model-orbit
275.1　条件或定义 @keyframes status-meter
275.25　样式 50%
276.1　条件或定义 @keyframes status-orbit
276.25　样式 from
276.53　样式 to
277.1　样式 body.reduce-motion .topbar-icon svg path,body[data-visible=false] .topbar-icon svg path
278.1　条件或定义 @media(prefers-reduced-motion:reduce)
278.39　样式 .topbar-icon svg path
280.1　样式 body #status-anchor .session-indicators[hidden]
281.1　样式 body #status-anchor:not(.module-bar) .session-indicators
282.1　样式 body #status-anchor:not(.module-bar) .usage-readout
283.1　样式 body #status-anchor:not(.module-bar) .model-readout
284.1　样式 body #status-anchor [data-usage-only=true] .model-slot
286.1　样式 body #status-anchor button:is(.topbar-icon,.account-status):focus-visible
287.1　样式 body #status-anchor button:is(.topbar-icon,.account-status):focus-visible::before
291.1　条件或定义 @media(max-width:700px)
292.2　样式 body #status-anchor:not(.module-bar) .account-status
293.2　样式 body #status-anchor:not(.module-bar) .account-status-avatar
295.1　条件或定义 @media(prefers-reduced-motion:reduce)
296.2　样式 .account-status-avatar,.model-slot,body #status-anchor .model-readout,.model-readout>span
298.1　样式 body.reduce-motion :is(.account-status-avatar,.model-slot,.model-readout,.model-readout>span)
299.1　样式 body.workspace-slide-host > #status-anchor
300.1　样式 body.session-drawer-open #status-anchor
301.1　条件或定义 @media(max-width:850px)
302.2　样式 body.session-drawer-open #desktop-dock
304.1　条件或定义 @media(max-width:640px)
305.2　样式 body.session-drawer-open #status-anchor
306.2　样式 body.session-drawer-open #status-anchor .window-controls button
308.1　样式 body.session-drawer-open #session-indicators[data-unconfigured=true] :is(.model-slot,#model-display)
309.1　样式 body.session-drawer-open #session-indicators[data-unconfigured=true] #model-name, body #session-indicators[data-icons-only=true][data-unconfigured=true] #model-name
311.1　样式 body.session-drawer-open #status-anchor .usage-readout,body #status-anchor [data-icons-only=true] .usage-readout
312.1　样式 body.session-drawer-open #status-anchor .usage-readout :is(.usage-current,.status-readout),body #status-anchor [data-icons-only=true] .usage-readout :is(.usage-current,.status-readout)
314.1　样式 .status-readout-measure
317.1　样式 body #status-anchor .usage-readout
318.1　样式 body #status-anchor .usage-readout>svg
319.1　样式 .usage-total
320.1　样式 body #status-anchor .usage-readout :is(.usage-current,.status-readout)
321.1　样式 body #status-anchor .usage-readout .status-readout
324.1　样式 body #status-anchor .usage-readout .status-readout::before
325.1　样式 body #status-anchor .usage-readout .status-readout>span
326.1　样式 .usage-current
327.1　样式 body #status-anchor .model-readout
328.1　样式 body #status-anchor:not(.module-bar) .model-readout
329.1　样式 body #status-anchor:not(.module-bar) .model-readout>span
330.1　样式 body #status-anchor:not(.module-bar) .model-readout[data-expanded=true]>svg
331.1　样式 body #status-anchor .model-readout>svg
332.1　样式 .model-slot
333.1　样式 .model-slot[data-wide=true]
334.1　样式 body #status-anchor .model-readout[aria-busy=true]
335.1　样式 body #status-anchor .model-readout[data-expanded=true]
338.1　样式 .model-readout>span
339.1　样式 .model-readout[data-expanded=true]>span
342.1　样式 body #status-anchor #model-display > #model-name
345.1　样式 .session-indicators[data-compact=true] :is(.usage-current,.status-readout)
346.1　样式 body[data-visible=false] .model-readout>span
348.1　样式 .session-model-menu
349.1　样式 .session-model-menu p
350.1　样式 .session-model-menu button
351.1　样式 .session-model-menu button::after
352.1　样式 .session-model-menu button[aria-pressed=true]::after
353.1　样式 body .session-model-menu button[aria-pressed=true]:not(:hover)
354.1　样式 body .session-model-menu[data-menu-input=pointer] button:focus-visible
355.1　样式 body .session-model-menu[data-menu-input=keyboard] button:hover:not(:focus-visible)
357.1　条件或定义 @media(max-width:680px)
357.25　样式 body #onboarding .profile-pair
359.1　样式 body #onboarding .ui-tabs
360.1　样式 body #onboarding .settings-head .ui-tabs
361.1　样式 body #onboarding .settings-head-actions button,body #onboarding .settings-actions > button
362.1　样式 body #onboarding .profile-card .avatar-slot
365.1　样式 body[data-land="core"] :is(#dock-situation,#dock-sessions,#session-drawer,#dock-apps,#dock-pinned-apps)
366.1　样式 body[data-land="core"]
366.24　变量 --session-width　0px
366.44　变量 --sidebar-width　0px
369.1　样式 body[data-land="ring"] #dock-situation
370.1　样式 body:is([data-view=document-viewer],[data-system-program],[data-scoped-report-open=true]) :is(#emergence,.chat-layer-mini,.chat-layer-fold)
371.1　样式 body #document-viewer[data-kind=usage]
371.40　变量 --doc-left-room　0px!important
372.1　样式 body #document-viewer[data-kind=usage] :is(#document-content,.usage-page,.usage-section,.usage-scroll)
373.1　样式 body #document-viewer[data-kind=usage] .usage-tiles
377.1　样式 body>#document-viewer[data-kind=usage][popover]
378.2　变量 --usage-inset　clamp(8px,2vmin,24px)
379.2　变量 --doc-gutter　clamp(12px,3vw,28px)
387.1　样式 body>#document-viewer[data-kind=usage][popover]:not(:popover-open)
388.1　样式 body>#document-viewer[data-kind=usage]:popover-open:not([hidden])
389.1　样式 body>#document-viewer[data-kind=usage][popover] .document-header
393.1　样式 body>#document-viewer[data-kind=usage][popover] .document-heading .usage-range-tabs
394.1　样式 body>#document-viewer[data-kind=usage][popover] .document-header h2
395.1　样式 body>#document-viewer[data-kind=usage][popover] #document-content
396.1　样式 body>#document-viewer[data-kind=usage][popover] :is(button,[tabindex]):focus-visible
400.1　样式 body #session-indicators[data-usage-only=true] #model-display
```

## usage-surface.mjs

`核心/OS/Client/Desktop/ui/usage-surface.mjs`

产品与共享层 · 原清单未列入 · 直接引用 browser.mjs、conversation-surface.mjs、folded-surface.mjs、module-page.mjs、program-agent-surface.mjs 等 8 处

```text
5.50　创建或交互 doc.querySelector　'dialog:modal'
12.3　创建或交互 trigger.setAttribute　'aria-expanded'
13.13　动态状态 doc.body.dataset.usageOpen　'true'
23.56　创建或交互 doc.querySelector　'dialog:modal'
27.2　创建或交互 doc.addEventListener　'pointerdown'
28.2　创建或交互 doc.addEventListener　'keydown'
29.2　创建或交互 doc.addEventListener　'workspace-view-before-change'
30.2　创建或交互 trigger.setAttribute　'aria-expanded'
31.2　创建或交互 trigger.setAttribute　'aria-controls'
38.3　创建或交互 viewer.setAttribute　'popover'
38.43　动态状态 viewer.hidden　false
45.24　动态状态 viewer.hidden　true
```

## usage-view.mjs

`核心/OS/Client/Desktop/ui/usage-view.mjs`

产品与共享层 · 原清单未列入 · 直接引用 reports.mjs

```text
236.87　创建或交互 doc.createElement　tag
236.123　动态状态 n.className　className
237.13　界面构造 make　make('div','usage-page')
238.2　动态状态 page.dataset.range　range
240.13　界面构造 make　make('div','usage-tile')
240.49　界面构造 make　make('small','',label)
240.72　界面构造 make　make('b',value==='未报告'?'metric-unreported':'',value)
240.125　界面构造 make　make('span','usage-sub',sub)
241.29　界面构造 make　make('span','usage-meter')
241.61　界面构造 make　make('i')
241.71　动态状态 fill.style.width　Math.max(0,Math.min(100,meter))+'%'
244.14　界面构造 make　make('div','usage-tiles')
249.18　界面构造 make　make('div','usage-follow-tip')
250.2　动态状态 followTip.hidden　true
250.24　创建或交互 followTip.setAttribute　'role'
259.17　界面构造 make　make('section','usage-section')
259.54　界面构造 make　make('div','usage-head')
259.91　界面构造 make　make('h3','',title)
260.32　界面构造 make　make('div','usage-legend')
260.109　界面构造 make　make('span')
260.133　界面构造 make　make('i')
260.143　动态状态 mark.style.background　color
260.188　创建或交互 doc.createTextNode　name+' '+format(total)
261.14　界面构造 make　make('div','usage-plot')
261.44　界面构造 make　make('div','usage-axis')
261.75　界面构造 make　make('div','usage-bars')
262.15　界面构造 make　make('span','',format(max))
262.43　界面构造 make　make('span','','0')
265.17　界面构造 make　make('div','usage-bar')
266.85　界面构造 make　make('i')
266.95　动态状态 part.style.height　value/max*100+'%'
266.131　动态状态 part.style.background　color
268.4　动态状态 column.tabIndex　0
269.4　创建或交互 column.setAttribute　'aria-label'
278.52　界面构造 make　make('span','',key)
278.72　界面构造 make　make('b','',value)
278.93　界面构造 make　make('strong','',value)
279.4　创建或交互 followTip.replaceChildren　...entries
289.4　动态状态 followTip.style.transform　 translate3d(${Math.round(x)}px,${Math.round(y)}px,0)
305.19　创建或交互 activeBar.classList.remove　'active'
306.5　动态状态 followTip.hidden　true
309.5　创建或交互 activeBar?.classList.remove　'active'
310.21　创建或交互 activeBar.classList.add　'active'
313.4　动态状态 followTip.hidden　false
316.3　创建或交互 track.addEventListener　'pointermove'
320.3　创建或交互 track.addEventListener　'pointerleave'
321.3　创建或交互 track.addEventListener　'focusin'
327.3　创建或交互 track.addEventListener　'focusout'
330.14　界面构造 make　make('div','usage-edge')
331.15　界面构造 make　make('span','',bars[0]?.edge||clock(bars[0]?.at))
331.65　界面构造 make　make('span','',bars.length>1?(bars.at(-1)?.edge||clock(bars.at(-1)?.at)):'')
341.35　界面构造 make　make('p','usage-note','请求记录暂时读不到：'+ledgerError)
343.17　界面构造 make　make('section','usage-section')
343.56　界面构造 make　make('div','usage-scroll')
343.87　界面构造 make　make('table','usage-table')
343.120　界面构造 make　make('tr')
344.27　界面构造 make　make('h3','',title)
345.50　界面构造 make　make('th',numeric?'num':'',name)
346.15　界面构造 make　make('thead')
346.35　界面构造 make　make('tbody')
347.38　界面构造 make　make('tr')
347.86　界面构造 make　make('td',columns[i][1]?'num':'',value)
361.14　界面构造 make　make('details','usage-more')
361.85　创建或交互 more.addEventListener　'toggle'
361.121　动态状态 root.dataset.usageMore　String(more.open)
363.15　界面构造 make　make('summary','','最近 '+detailRows.length+' 次模型请求明细')
369.13　界面构造 make　make('div','usage-notes')
370.34　界面构造 make　make('p','usage-note','输入和输出总量已包含生图用量。生图按请求计数，未报告的用量不计入总量。缓存与上下文只统计对话。')
371.50　界面构造 make　make('p','usage-note','本轮按模型容量精简了历史。完整对话仍保存在本机，窗口足够时自动恢复。')
372.38　界面构造 make　make('p','usage-note',note)
373.27　创建或交互 root.replaceChildren　page
```

## viewport.mjs

`核心/OS/Client/Desktop/ui/viewport.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
19.28　创建或交互 (root||document.documentElement).style.setProperty　'--ui-scale'
30.2　创建或交互 win.addEventListener　'resize'
```

## views.mjs

`核心/OS/Client/Desktop/ui/views.mjs`

产品与共享层 · 原登记消费 motion.edge-trim · 直接引用 browser.mjs、chat-column.mjs、companion.mjs、feedback.mjs、history-search.mjs 等 11 处

```text
20.16　创建或交互 document.createElement　tag
22.18　动态状态 node.className　className
31.18　创建或交互 el　'div'
32.16　创建或交互 el　'span'
37.25　创建或交互 el　'span'
37.76　创建或交互 el　'span'
39.7　创建或交互 line.classList.add　'diff-add'
41.7　创建或交互 line.classList.add　'diff-delete'
65.17　创建或交互 el　tag
67.18　创建或交互 el　'strong'
67.37　创建或交互 el　'span'
79.14　创建或交互 el　hasContent||hasDigest?'details':'section'
80.3　动态状态 root.dataset.tool　item.tool
80.31　动态状态 root.dataset.callId　item.id
80.59　动态状态 root.dataset.state　item.state
82.31　创建或交互 el　'div'
84.39　创建或交互 el　'div'
85.55　创建或交互 node.classList.contains　'tool-label'
87.31　创建或交互 el　'p'
88.65　创建或交互 el　'small'
94.16　创建或交互 el　'section'
97.3　动态状态 root.dataset.tool　item.tool
98.3　动态状态 root.dataset.callId　item.id
99.19　创建或交互 el　'header'
100.18　创建或交互 el　'strong'
100.45　创建或交互 el　'span'
105.17　创建或交互 el　'p'
109.21　创建或交互 el　'table'
110.16　创建或交互 el　'tr'
111.49　创建或交互 el　'th'
114.21　创建或交互 el　'tr'
116.22　创建或交互 el　'td'
122.22　创建或交互 el　'div'
125.13　创建或交互 el　'strong'
126.13　创建或交互 el　'p'
131.5　创建或交互 root.classList.add　'terminal-call'
133.7　创建或交互 el　'div'
140.7　创建或交互 el　'pre'
152.19　创建或交互 el　'small'
155.7　创建或交互 el　'p'
157.18　创建或交互 el　'div'
160.40　创建或交互 el　'pre'
162.19　创建或交互 el　'small'
165.7　创建或交互 el　'p'
172.19　创建或交互 el　'div'
174.9　创建或交互 el　'strong'
175.9　创建或交互 el　'p'
181.9　创建或交互 el　'p'
190.19　创建或交互 el　'small'
194.19　创建或交互 el　'p'
196.22　创建或交互 el　'div'
203.9　创建或交互 el　'p'
210.19　创建或交互 el　'small'
214.7　创建或交互 el　'p'
216.37　创建或交互 el　'h3'
218.19　创建或交互 el　'div'
220.9　创建或交互 el　'strong'
221.9　创建或交互 el　'p'
226.7　创建或交互 el　'pre'
232.17　创建或交互 el　'p'
235.9　创建或交互 el　'div'
237.42　创建或交互 el　'pre'
239.17　创建或交互 el　'p'
240.34　创建或交互 el　'p'
241.41　创建或交互 el　'p'
244.9　创建或交互 el　'p'
255.64　创建或交互 el　'p'
259.7　创建或交互 el　'p'
281.26　创建或交互 root.replaceChildren
281.49　动态状态 root.dataset.presenting　'false'
281.81　动态状态 root.dataset.reading　'false'
281.110　动态状态 root.dataset.animating　'false'
286.19　创建或交互 el　'div'
286.66　创建或交互 el　'div'
287.5　创建或交互 reading.setAttribute　'aria-label'
287.50　创建或交互 current.setAttribute　'aria-label'
288.131　创建或交互 root.replaceChildren　reading
289.5　创建或交互 current.addEventListener　'scroll'
295.3　动态状态 view.onChange　onChange
296.30　动态状态 root.dataset.continuous　String(continuous)
304.5　创建或交互 row.node.classList.toggle　'summarized'
304.51　动态状态 row.node.dataset.reading　String(row.manual)
305.5　创建或交互 row.summary.setAttribute　'aria-expanded'
305.60　动态状态 row.close.hidden　!open
306.5　动态状态 row.raw.hidden　row.special&&!row.manual
307.5　动态状态 row.rawLabel.hidden　!row.special
308.5　动态状态 row.navigation.hidden　!row.manual||!row.page&&!row.nextCursor&&!row.receiptError
309.5　动态状态 row.back.disabled　row.fetching||!row.page
309.47　动态状态 row.forward.disabled　row.fetching||!row.nextCursor
309.98　动态状态 row.retry.hidden　!row.receiptError
309.133　动态状态 row.retry.disabled　!!row.fetching
317.193　创建或交互 next?.classList.contains　'retiring'
318.5　动态状态 view.reading.hidden　![...view.rows.values()].some(row=>row.manual)
319.5　动态状态 root.dataset.reading　String(!view.reading.hidden)
320.5　动态状态 root.dataset.presenting　String([...view.rows.values()].some(row=>!row.collapsed&&(row.manual||['queued','running'].includes(row.item.state)||performanc…
321.5　动态状态 root.dataset.animating　String([...view.rows.values()].some(row=>row.node.classList.contains('retiring')||!row.manual&&!row.collapsed&&performance.now(…
321.69　创建或交互 row.node.classList.contains　'retiring'
331.204　创建或交互 row.detail.setAttribute　'aria-busy'
337.7　动态状态 row.command.hidden　!row.command.textContent
337.51　动态状态 row.output.hidden　!row.output.textContent
341.218　创建或交互 row.detail.setAttribute　'aria-busy'
358.18　创建或交互 el　'section'
358.64　创建或交互 el　'div'
358.110　创建或交互 el　'button'
358.166　创建或交互 el　'button'
359.20　创建或交互 el　'div'
359.80　创建或交互 el　'pre'
359.128　创建或交互 el　'pre'
359.174　创建或交互 el　'span'
360.20　创建或交互 el　'div'
360.64　创建或交互 el　'details'
360.111　创建或交互 el　'summary'
361.24　创建或交互 el　'nav'
361.70　创建或交互 el　'button'
361.105　创建或交互 el　'button'
361.138　创建或交互 el　'button'
361.176　创建或交互 el　'span'
362.7　创建或交互 navigation.setAttribute　'aria-label'
362.102　动态状态 navigation.hidden　true
363.7　创建或交互 command.setAttribute　'aria-label'
363.51　创建或交互 output.setAttribute　'aria-label'
363.94　创建或交互 close.setAttribute　'aria-label'
364.54　动态状态 detail.tabIndex　0
364.156　动态状态 node.dataset.callId　item.id
367.7　动态状态 back.onclick　()=>{if(row.fetching||!row.page)return;row.page--;row.fullLoaded=false;row.pageChanged=true;readDetail(row);}
368.7　动态状态 forward.onclick　()=>{if(row.fetching||!row.nextCursor)return;row.cursors[++row.page]=row.nextCursor;row.fullLoaded=false;row.pageChanged=true;r…
369.7　动态状态 retry.onclick　()=>{row.page=0;row.cursors=[{input_offset:0,output_offset:0}];row.pageChanged=true;readDetail(row);}
370.7　创建或交互 detail.addEventListener　'scroll'
371.7　动态状态 summary.onclick　()=>{ if(row.manual&&row.grouped){if(!row.fullLoaded&&!row.fetching)readDetail(row);row.raw.open=true;return;} if(row.manual){c…
378.7　动态状态 close.onclick　()=>{ onSelectionChange?.(''); row.manual=false;row.collapsed=true;row.until=0;row.detailRequest++; if(row.retired){view.closed…
384.7　创建或交互 rawLabel.addEventListener　'click'
385.11　创建或交互 document.body.classList.contains　'reduce-motion'
390.5　动态状态 row.visual.hidden　!special
390.32　动态状态 row.node.dataset.kind　kind
395.150　创建或交互 row.summary.setAttribute　'aria-label'
402.125　动态状态 row.command.hidden　!command
402.153　动态状态 row.output.hidden　!target
406.5　动态状态 row.node.dataset.state　item.state
406.39　动态状态 row.node.dataset.streaming　String(['running','queued'].includes(item.state))
437.57　创建或交互 current.setAttribute　attr.name
449.35　创建或交互 root.replaceChildren
450.3　动态状态 root.dataset.kind　kind
461.37　创建或交互 el　'button'
462.5　动态状态 next.dataset.sceneKey　key
463.38　动态状态 next.dataset.renderRevision　revision
469.27　动态状态 node.onclick　() => onInspect(item)
478.16　创建或交互 el　'article'
483.3　动态状态 root.dataset.messageId　message.id
484.17　创建或交互 el　'div'
485.15　创建或交互 el　'div'
486.34　创建或交互 el　'p'
489.7　创建或交互 el　'div'
```

## voice-rotation.mjs

`核心/OS/Client/Desktop/ui/voice-rotation.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs、folded-overlay.mjs

```text
48.2　动态状态 root.hidden　voices.length<2
49.18　创建或交互 root.replaceChildren
52.3　动态状态 root.dataset.key　key
53.3　创建或交互 root.replaceChildren　...voices.map(v=>{const b=doc.createElement('button');b.type='button';b.className='voice-tab';b.dataset.role=v.role;b.textConte…
53.50　创建或交互 doc.createElement　'button'
53.94　动态状态 b.className　'voice-tab'
53.118　动态状态 b.dataset.role　v.role
53.161　动态状态 b.onclick　e=>{e.stopPropagation();onPick(v.role);}
55.32　动态状态 b.dataset.current　String(b.dataset.role===current)
55.83　动态状态 b.dataset.pinned　String(b.dataset.role===pinned)
```

## wallpaper-motion.mjs

`核心/OS/Client/Desktop/ui/wallpaper-motion.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs

```text
36.14　创建或交互 doc.createElement　'canvas'
43.5　创建或交互 ctx.drawImage　video
49.3　动态状态 video.style.transition　measured?'transform .55s ease-out':'none'
50.3　动态状态 video.style.transform　scale>1?'scale('+scale+')':'none'
57.34　创建或交互 doc.createElement　'div'
57.65　创建或交互 doc.createElement　'video'
67.3　动态状态 video.onended　video.onerror=video.onloadedmetadata=video.ontimeupdate=video.onwaiting=video.onplaying=null
67.17　动态状态 video.onerror　video.onloadedmetadata=video.ontimeupdate=video.onwaiting=video.onplaying=null
67.31　动态状态 video.onloadedmetadata　video.ontimeupdate=video.onwaiting=video.onplaying=null
67.54　动态状态 video.ontimeupdate　video.onwaiting=video.onplaying=null
67.73　动态状态 video.onwaiting　video.onplaying=null
67.89　动态状态 video.onplaying　null
90.12　动态状态 layer.style.opacity　String(frameOpacity(t,d))
93.2　动态状态 layer.className　'space-motion'
93.33　创建或交互 layer.setAttribute　'aria-hidden'
93.74　动态状态 layer.inert　true
93.91　动态状态 layer.style.opacity　'0'
95.56　动态状态 video.tabIndex　-1
96.2　动态状态 video.onloadedmetadata　()=>{ if(video.videoWidth!==1280||video.videoHeight!==720||Math.abs(video.duration-10)>.15)finish(false); }
99.2　动态状态 video.onerror　()=>finish(false)
100.2　动态状态 video.onended　()=>finish(started)
101.2　动态状态 video.onwaiting　()=>fade?.pause()
102.2　动态状态 video.onplaying　()=>{if(fade?.playState==='paused')fade.play();}
106.2　动态状态 video.ontimeupdate　()=>{ if(started||video.currentTime>.08)frame(); if(stopped||finishedChecking||video.currentTime<.6)return; const q=video.getVi…
114.16　动态状态 video.style.filter　'var(--space-video-filter,none)'
125.16　动态状态 video.style.filter　'none'
140.31　创建或交互 doc.querySelectorAll　'dialog[open], [aria-modal="true"]:not([hidden]):not([aria-hidden="true"]), #system-windows .os-float-layer:not([hidden]) .os-f…
143.53　创建或交互 body.classList.contains　'has-space-background'
213.24　创建或交互 doc.addEventListener　e
221.113　创建或交互 n.querySelector　coverSelector
223.2　创建或交互 network?.addEventListener　'change'
224.2　创建或交互 win.addEventListener　'online'
224.43　创建或交互 win.addEventListener　'offline'
233.2　创建或交互 win.addEventListener　'pagehide'
```

## window-shell.html

`核心/OS/Client/Desktop/ui/window-shell.html`

产品与共享层 · 原清单未列入

```text
5.8　样式 body
5.187　样式 .shell-bar
5.369　样式 .shell-bar strong
5.475　样式 .shell-bar nav
5.530　样式 .shell-bar button
5.798　样式 .shell-bar button:hover
5.857　样式 .shell-bar #close:hover
5.911　样式 .shell-bar svg
5.996　样式 .shell-stage
5.1147　样式 .shell-stage[hidden]
5.1181　样式 .shell-spinner
5.1330　样式 .shell-spinner[hidden]
5.1366　条件或定义 @keyframes shell-spin
5.1388　样式 to
5.1417　样式 .shell-stage h2
5.1487　样式 .shell-stage p
5.1556　样式 .shell-retry
5.1722　样式 .shell-retry:hover
5.1762　样式 .shell-retry[hidden]
6.1　标记 body
6.7　标记 header.shell-bar
6.33　标记 strong#title
6.61　标记 nav　窗口
6.82　标记 button#minimize　最小化 · button
6.135　标记 svg
6.179　标记 path
6.215　标记 button#maximize　最大化 · button
6.268　标记 svg
6.312　标记 rect
6.380　标记 button#close　关闭 · button
6.429　标记 svg
6.473　标记 path
7.1　标记 main#shell-stage.shell-stage
7.51　标记 span#shell-spinner.shell-spinner
7.124　标记 h2#shell-heading
7.152　标记 p#shell-detail
7.177　标记 button#shell-retry.shell-retry　button
```

## window-shell.mjs

`核心/OS/Client/Desktop/ui/window-shell.mjs`

产品与共享层 · 原清单未列入

```text
13.36　创建或交互 document.getElementById　id
14.51　动态状态 $(name).onclick　()=>void api.action({action:name})
19.30　动态状态 stage.hidden　true
20.2　动态状态 stage.hidden　false
21.2　动态状态 spin.hidden　s==='error'
24.2　动态状态 retry.hidden　s==='loading'
26.1　动态状态 $('shell-retry').onclick　()=>void api.action({action:'reload'})
27.127　动态状态 $('maximize').hidden　!value.resizable
31.1　创建或交互 window.addEventListener　'pagehide'
```

## window-theme.css

`核心/OS/Client/Desktop/ui/window-theme.css`

产品与共享层 · 原清单未列入 · 直接引用 module-shell.css

```text
14.1　样式 body.coding-page.has-space-background
```

## window-theme.mjs

`核心/OS/Client/Desktop/ui/window-theme.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app-shell.mjs、canvas-window.mjs、companion.mjs、conversation.mjs、extension.mjs 等 11 处

```text
22.13　创建或交互 body.classList.contains　'canvas-window'
22.74　创建或交互 body.classList.contains　'settings-extension'
22.131　创建或交互 body.classList.contains　'contacts-module'
25.38　创建或交互 body.querySelector　'#screen > .chat-layer-mini .chat-layer-avatar'
64.2　创建或交互 win?.addEventListener　'os-scale'
```

## work-participants.mjs

`核心/OS/Client/Desktop/ui/work-participants.mjs`

产品与共享层 · 原清单未列入 · 直接引用 conversation.mjs、groups.mjs

```text
19.2　创建或交互 root.classList.add　'work-participants'
19.42　动态状态 root.dataset.fullMessages　String(fullMessages)
19.89　创建或交互 root.setAttribute　'aria-label'
20.2　创建或交互 root.addEventListener　'aieyra:chat-retry'
26.13　创建或交互 doc.createElement　'div'
26.45　创建或交互 doc.createElement　'button'
27.2　动态状态 list.className　'work-participant-list'
27.41　动态状态 toggle.className　'quiet work-participant-toggle'
34.3　动态状态 root.hidden　current.total===0
34.33　动态状态 root.dataset.expanded　String(expanded)
34.72　动态状态 root.dataset.crowded　String(!fullMessages&&current.total>1)
35.3　动态状态 toggle.hidden　current.total<=limit
35.102　创建或交互 toggle.setAttribute　'aria-expanded'
39.15　创建或交互 node.querySelector　'.work-participant-inspect'
39.82　创建或交互 doc.createElement　'button'
39.131　动态状态 button.className　'quiet work-participant-inspect'
39.205　创建或交互 node.querySelector　'.chat-name'
40.4　创建或交互 button.setAttribute　'aria-label'
40.81　动态状态 button.onclick　()=>onInspect(member)
43.2　动态状态 toggle.onclick　()=>{expanded=!expanded;paint();}
44.2　创建或交互 doc.defaultView?.addEventListener　'resize'
45.275　创建或交互 root.replaceChildren
```

## work-selection.mjs

`核心/OS/Client/Desktop/ui/work-selection.mjs`

产品与共享层 · 原清单未列入 · 直接引用 conversation.mjs、dock-agents.mjs、groups.mjs、program-agent-surface.mjs、program-icons.mjs 等 10 处

```text
1.1　界面模块 work-selection.mjs
```

## work-surface.css

`核心/OS/Client/Desktop/ui/work-surface.css`

产品与共享层 · 原登记消费 token.glass、ctrl.pty-pill

```text
14.1　样式 .shared-work-surface
15.1　样式 .shared-work-surface[hidden],.shared-work-surface [hidden]
16.1　样式 body .shared-work-surface .stage-pane
17.1　样式 .shared-work-surface .stage-head
18.1　样式 .shared-work-surface .projection-brief
22.1　样式 .shared-work-surface .stage-head :is(.projection-halo,.coding-flow-receipt)
23.1　样式 .shared-work-surface .stage-body,.work-terminal,.work-search,.work-browser
24.1　样式 body .shared-work-surface .desktop-terminal-view
25.1　样式 body #stage.shared-work-surface
26.1　样式 body:is([data-preview-layout=none],[data-preview-layout=hidden]) #stage.shared-work-surface
27.1　样式 body .shared-work-surface .stage-pane .stage-head
29.1　样式 body :is(#stage,.shared-work-surface).tool-work-surface .projection-pane
30.1　样式 .tool-work-surface .projection-halo
31.1　样式 .tool-work-surface .projection-halo::before,.tool-work-surface .projection-halo::after
32.1　样式 body :is(#stage,.shared-work-surface).tool-work-surface .projection-pane .stage-head::before, body :is(#stage,.shared-work-surface).tool-work-surface .projection-pane .stage-head::after
34.1　样式 body #stage.tool-work-surface .stage-head
35.1　样式 body #stage.tool-work-surface .stage-state
36.1　样式 body #stage.tool-work-surface .stage-state::before
37.1　样式 body #stage.tool-work-surface .stage-body
38.1　样式 body #stage.tool-work-surface .projection-grid
39.1　样式 body #stage.tool-work-surface .projection-pane
40.1　样式 body #stage.tool-work-surface .stage-head, body #stage.tool-work-surface .projection-body
42.1　样式 body #stage.tool-work-surface .stage-head
43.1　样式 body #stage.tool-work-surface .projection-body
44.1　条件或定义 @media(prefers-reduced-motion:reduce)
44.41　样式 .shared-work-surface
46.1　样式 body[data-work-only=true]
47.1　样式 body[data-work-only=true]::before,body[data-work-only=true]::after,body[data-work-only=true]>:not(#stage)
48.1　样式 body[data-work-only=true] #stage.tool-work-surface .projection-pane
52.1　条件或定义 @layer aieyra-workspace
53.3　样式 body[data-view=home][data-chat-layer=true][data-shell-work=true] #screen #conversation.layered-chat-content
61.3　样式 body[data-view=home][data-chat-layer=true][data-shell-work=true] #bottom-bar.layered-chat-composer
69.3　样式 body[data-view=home][data-chat-layer=true][data-shell-work=true][data-shell-pty=split] #screen #conversation.layered-chat-content, body[data-view=home][data-chat-layer=true][data-shell-work=true][data-sh…
75.3　样式 body[data-view=home][data-chat-layer=true][data-shell-work=true][data-shell-pty=fullscreen] #screen #conversation.layered-chat-content, body[data-view=home][data-chat-layer=true][data-shell-work=true][da…
81.3　样式 body[data-shell-work=true] .work-transcript-block.turn-tool-round
96.3　样式 body[data-shell-work=true] .work-transcript-block.turn-tool-round::before
104.3　样式 body[data-shell-work=true] .work-transcript-block.turn-tool-round[data-active=true]
109.3　样式 body[data-shell-work=true] .work-transcript-block.turn-tool-round[data-active=true]::before
116.1　条件或定义 @keyframes sw-brief-rise
117.3　样式 from
118.3　样式 to
120.1　条件或定义 @keyframes sw-pulse
121.3　样式 0%, 100%
122.3　样式 50%
124.1　条件或定义 @keyframes sw-bar-sweep
125.3　样式 from
126.3　样式 to
129.1　样式 #shell-work-stage.shell-work-stage
145.1　样式 #shell-work-stage.shell-work-stage[hidden]
147.1　样式 #shell-work-stage.shell-work-stage[data-layout=split-bg]
151.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-full]
156.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-full] .sw-fg, #shell-work-stage.shell-work-stage[data-layout=pty-full] .sw-bg
160.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-full] .sw-pty
164.1　样式 #shell-work-stage.shell-work-stage .sw-head
169.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-float], #shell-work-stage.shell-work-stage[data-layout=pty-pill]
178.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-float] .sw-fg, #shell-work-stage.shell-work-stage[data-layout=pty-float] .sw-bg, #shell-work-stage.shell-work-stage[data-layout=pty-pill] .sw-fg, #shell…
185.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-pill] .sw-pty-pill
188.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-float] .sw-pty
198.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-float] .sw-pty[data-dragging=true]
202.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-float] .sw-drag-handle
205.1　样式 .shell-work-stage .sw-resize-handle
208.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-float] .sw-resize-handle
220.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-float] .sw-pty-pill
224.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-split]
232.1　样式 #shell-work-stage.shell-work-stage[data-layout=pty-split] .sw-fg, #shell-work-stage.shell-work-stage[data-layout=pty-split] .sw-bg
237.1　样式 .shell-work-stage .sw-pane
251.1　样式 .shell-work-stage .sw-pane[data-state=running]
255.1　样式 .shell-work-stage .sw-pane[data-state=failed]
258.1　样式 .shell-work-stage .sw-bg
261.1　样式 .shell-work-stage .sw-pty
266.1　样式 .shell-work-stage .sw-head
281.1　样式 .shell-work-stage .sw-dot
289.1　样式 .shell-work-stage .sw-pane[data-state=running] .sw-dot, .shell-work-stage .sw-pty-pill[data-state=running] .sw-dot
295.1　样式 .shell-work-stage .sw-pane[data-state=failed] .sw-dot
299.1　样式 .shell-work-stage .sw-title
308.1　样式 .shell-work-stage .sw-meta
321.1　样式 .shell-work-stage .sw-badge
328.1　样式 .shell-work-stage .sw-pane[data-state=running] .sw-badge
329.1　样式 .shell-work-stage .sw-pane[data-state=failed] .sw-badge
331.1　样式 .shell-work-stage .sw-tabs
339.1　样式 .shell-work-stage .sw-tab
353.1　样式 .shell-work-stage .sw-tab[aria-current=true]
359.1　样式 .shell-work-stage .sw-actions
365.1　样式 .shell-work-stage .sw-chip
376.1　样式 .shell-work-stage .sw-chip:hover
380.1　样式 .shell-work-stage .sw-chip.sw-danger:hover
385.1　样式 .shell-work-stage .sw-icon-btn
397.1　样式 .shell-work-stage .sw-icon-btn:hover
401.1　样式 .shell-work-stage .sw-icon-btn svg
410.1　样式 .shell-work-stage .sw-body
419.1　样式 .shell-work-stage .sw-bg-screen, .shell-work-stage .sw-pty-screen
428.1　样式 .shell-work-stage .sw-bg-preview
439.1　样式 .shell-work-stage .sw-pty-screen
443.1　样式 .shell-work-stage .sw-pty-screen .xterm-host
449.1　样式 .shell-work-stage .sw-pty-screen :is(.xterm, .xterm-viewport, .xterm-screen)
452.1　样式 .shell-work-stage .sw-pty-screen .xterm
456.1　样式 .shell-work-stage .sw-bg-preview::first-line
459.1　样式 .shell-work-stage .desktop-terminal-view
462.1　样式 .shell-work-stage .desktop-terminal-view .terminal-view-toolbar
465.1　样式 .shell-work-stage .desktop-terminal-view .terminal-view-screen
468.1　样式 .shell-work-stage .sw-progress
475.1　样式 .shell-work-stage .sw-progress i
484.1　样式 .shell-work-stage .sw-error
493.1　样式 .shell-work-stage .sw-pty-pill
516.1　样式 .shell-work-stage .sw-pty-pill-label
521.1　样式 .shell-work-stage .sw-pty-pill:hover
526.1　条件或定义 @media (max-width: 820px)
527.3　样式 #shell-work-stage.shell-work-stage:not([data-layout=pty-full]):not([data-layout=pty-float]):not([data-layout=pty-pill])
534.3　条件或定义 @layer aieyra-workspace
535.5　样式 body[data-view=home][data-chat-layer=true][data-shell-work=true] #screen #conversation.layered-chat-content
542.5　样式 body[data-view=home][data-chat-layer=true][data-shell-work=true] #bottom-bar.layered-chat-composer
550.1　条件或定义 @media (max-width: 480px)
551.3　样式 .shell-work-stage .sw-head
556.3　样式 .shell-work-stage .sw-title
559.3　样式 .shell-work-stage .sw-badge
562.3　样式 .shell-work-stage .sw-actions
568.3　样式 .shell-work-stage .sw-chip
572.3　样式 .shell-work-stage .sw-icon-btn
577.3　样式 .shell-work-stage .sw-pty-screen
580.3　样式 .shell-work-stage .sw-pty-pill
587.1　条件或定义 @media (max-height: 80px)
590.3　样式 body #screen:has(> #shell-work-stage[data-layout=pty-pill]:not([hidden]))
593.3　样式 .shell-work-stage .sw-pty-pill
605.1　条件或定义 @media (prefers-reduced-motion: reduce)
606.3　样式 #shell-work-stage.shell-work-stage, #shell-work-stage.shell-work-stage *, body[data-view=home][data-chat-layer=true][data-shell-work=true] #screen #conversation.layered-chat-content, body[data-view=home]…
```

## work-surface.mjs

`核心/OS/Client/Desktop/ui/work-surface.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring · 直接引用 companion.mjs、conversation.mjs、program-agent-overlay.mjs

```text
85.58　创建或交互 doc.createElement　tag
85.88　动态状态 n.className　cls
86.2　创建或交互 root.classList.add　'shared-work-surface'
86.44　动态状态 root.hidden　true
87.34　界面构造 make　make('section','stage-pane')
87.68　界面构造 make　make('header','stage-head')
87.102　界面构造 make　make('span','stage-title',label)
87.141　界面构造 make　make('span','stage-state')
87.173　界面构造 make　make('div','stage-body')
88.54　动态状态 terminalPane.node.dataset.kind　'terminal'
90.21　界面构造 make　make('div','work-terminal')
90.60　界面构造 make　make('div','work-search')
90.98　界面构造 make　make('div','work-browser')
90.138　界面构造 make　make('p','work-browser-error')
90.169　动态状态 browserError.hidden　true
90.194　创建或交互 browserError.setAttribute　'role'
97.88　动态状态 browserError.hidden　false
99.194　动态状态 browserError.hidden　true
99.331　动态状态 browserError.hidden　!payload.visible
110.47　动态状态 doc.body.dataset.previewLayout　mode
122.84　动态状态 root.hidden　!shown
125.3　动态状态 terminalPane.node.hidden　!showTerminal
125.42　动态状态 visualPane.node.hidden　!kind
125.71　动态状态 visualPane.node.dataset.kind　kind==='browser'?'browser':'search'
126.3　动态状态 root.dataset.count　String(Number(showTerminal)+Number(!!kind))
126.66　动态状态 root.dataset.columns　'1'
127.144　动态状态 view.node.dataset.state　current?.state||'idle'
129.3　动态状态 searchBody.hidden　kind!=='web_search'
129.41　动态状态 browserBody.hidden　kind!=='browser'
140.2　创建或交互 win.addEventListener　'resize'
140.50　创建或交互 doc.addEventListener　'workspace-inset-change'
140.114　创建或交互 doc.addEventListener　'workspace-theme-change'
140.178　创建或交互 doc.addEventListener　'visibilitychange'
140.230　创建或交互 doc.addEventListener　'workspace-modal-change'
141.181　动态状态 root.hidden　true
162.13　创建或交互 doc.createElement　'div'
162.38　动态状态 host.className　'brief-journal'
167.50　动态状态 row.section.hidden　false
167.75　动态状态 row.section.dataset.writing　String(now)
170.33　动态状态 row.section.dataset.writing　'false'
191.56　创建或交互 doc.createElement　'section'
191.91　创建或交互 doc.createElement　'small'
191.123　创建或交互 doc.createElement　'pre'
191.148　动态状态 section.hidden　true
201.58　创建或交互 doc.createElement　tag
201.88　动态状态 n.className　cls
202.13　界面构造 make　make('div','projection-grid')
202.100　界面构造 make　make('div','coding-flow-trail')
203.2　创建或交互 root.replaceChildren　...(trail?[trail]:[])
203.51　创建或交互 root.classList.add　'shared-work-surface'
203.113　创建或交互 root.classList.toggle　'coding-flow'
203.155　动态状态 root.hidden　true
204.13　创建或交互 root.classList.add　'recent-projections'
204.54　动态状态 grid.inert　true
205.2　创建或交互 trail?.setAttribute　'aria-label'
235.2　动态状态 root.dataset.motionState　'hidden'
239.3　动态状态 root.hidden　!visible
239.24　动态状态 root.inert　!visible
239.44　动态状态 root.dataset.motionState　visible?'visible':'hidden'
248.3　动态状态 root.hidden　false
248.21　动态状态 root.inert　!visible
249.3　动态状态 root.dataset.motionState　visible?'entering':'exiting'
261.45　动态状态 doc.body.dataset.previewLayout　p.mode
265.76　创建或交互 grid.style.setProperty　'--projection-columns'
267.132　动态状态 p.node.inert　false
269.30　动态状态 p.node.inert　!!(blocked&&animation)
270.91　动态状态 p.node.inert　false
276.104　动态状态 p.node.hidden　!value
333.24　动态状态 p.node.dataset.retiring　'true'
393.169　创建或交互 trail?.replaceChildren
400.17　动态状态 node.onclick　()=>onReceipt(item)
410.23　界面构造 make　make('section','stage-pane projection-pane')
411.24　创建或交互 node.replaceChildren
412.14　界面构造 make　make('header','stage-head')
412.101　界面构造 make　make('span','projection-halo')
412.138　界面构造 make　make('span','projection-brief')
412.175　界面构造 make　make('div','stage-body projection-body')
412.223　界面构造 make　make('div','projection-visual')
413.27　创建或交互 symbol.setAttribute　'aria-hidden'
415.3　动态状态 node.dataset.kind　kind
415.26　动态状态 node.dataset.source　key
415.50　创建或交互 node.setAttribute　'aria-label'
422.15　界面构造 make　make('button','quiet coding-flow-receipt','完整回执')
422.84　动态状态 more.onclick　()=>onReceipt(p.item)
447.22　动态状态 p.node.inert　true
457.31　动态状态 p.brief.hidden　!brief
464.31　动态状态 p.body.hidden　hidden
469.38　界面构造 make　make('span','coding-flow-link','→')
469.74　创建或交互 signal.setAttribute　'aria-hidden'
487.48　创建或交互 p.body.querySelectorAll　'.patch-line'
494.28　创建或交互 p.node.style.setProperty　'--pane-content-height'
521.71　创建或交互 win.addEventListener　'resize'
521.110　创建或交互 win.addEventListener　'os-scale'
521.151　创建或交互 doc.addEventListener　'visibilitychange'
521.203　创建或交互 doc.addEventListener　'workspace-inset-change'
521.257　创建或交互 doc.addEventListener　'workspace-theme-change'
522.53　创建或交互 doc.addEventListener　event
522.99　创建或交互 grid.addEventListener　'scroll'
523.851　动态状态 root.hidden　true
523.868　动态状态 doc.body.dataset.toolProjection　'false'
```

## work-transcript.mjs

`核心/OS/Client/Desktop/ui/work-transcript.mjs`

产品与共享层 · 原登记消费 id.thought-view · 直接引用 chat-column.mjs、companion.mjs、conversation.mjs、layered-chat.mjs、partner-chat.mjs 等 6 处

```text
187.2　创建或交互 root.classList.add　'work-transcript'
187.40　创建或交互 root.setAttribute　'tabindex'
187.74　创建或交互 root.setAttribute　'aria-label'
207.29　创建或交互 n.parentNode?.classList.contains　'work-transcript-text'
224.33　动态状态 root.style.clipPath　clip
273.67　创建或交互 root.addEventListener　name
273.116　创建或交互 root.addEventListener　'scroll'
297.281　动态状态 root.style.clipPath　originalClip
320.26　创建或交互 doc.createElement　'section'
320.60　创建或交互 doc.createElement　'div'
320.85　动态状态 node.className　'work-transcript-block'
320.124　动态状态 node.dataset.kind　row.kind
320.151　动态状态 node.dataset.workId　row.id
320.178　动态状态 body.className　'work-transcript-text'
324.26　创建或交互 part.node.classList.add　'turn-tool-round'
326.41　动态状态 part.node.dataset.active　live
331.26　创建或交互 part.body.classList.add　'thinking-content'
334.8　动态状态 part.node.dataset.thoughtSettled　'false'
343.52　动态状态 part.node.dataset.thoughtSettled　'true'
368.229　创建或交互 root.classList.remove　'work-transcript'
```

## workspace-slide.mjs

`核心/OS/Client/Desktop/ui/workspace-slide.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 browser.mjs、conversation-surface.mjs、module-page.mjs、settings-page.mjs、contacts.mjs

```text
33.2　创建或交互 body.classList.add　'workspace-slide-host'
36.21　创建或交互 doc.querySelectorAll　'#status-anchor,.session-drawer-head,#home-inbox,#os-home,#os-tasks,#screen,#view-surface,#bottom-bar,#status-rail,#activity-or…
47.31　创建或交互 node.style.setProperty　'--workspace-x'
52.85　创建或交互 body.classList.remove　'workspace-sliding'
58.89　创建或交互 body.classList.add　'workspace-sliding'
71.115　创建或交互 body.classList.remove　'workspace-slide-host'
```

## workspace.css

`核心/OS/Client/Desktop/ui/workspace.css`

产品与共享层 · 原登记实现 ctrl.soft-scroll

```text
16.1　样式 :root
16.29　变量 --bg　#000
16.41　变量 --fg　#f4f4f4
16.56　变量 --accent　#fff
16.72　变量 --surface　#0b0b0b
16.92　变量 --line　#252525
16.109　变量 --scale　1
17.1　样式 *
18.1　样式 [hidden]
19.1　样式 html, body
20.1　样式 body
21.1　样式 button, input, textarea, select
22.1　样式 button
23.1　样式 button:hover
24.1　样式 button:active
25.1　样式 button:disabled
26.1　样式 button:focus-visible, textarea:focus-visible, input:focus-visible, select:focus-visible, [tabindex]:focus-visible
27.1　样式 button.quiet
28.1　样式 button.quiet:hover
29.1　样式 button[aria-selected="true"]
30.1　样式 .titlebar
31.1　样式 .brand
32.1　样式 .window-controls
33.1　样式 .window-controls button
34.1　样式 #screen
35.1　样式 .thought-stream
36.1　样式 #thought
37.1　样式 :is(#answer-stage,.team-voice)
38.1　样式 :is(#answer-stage,.team-voice):last-child:first-child
39.1　样式 :is(#voice,.team-voice-text)
40.1　样式 #emergence:not(:has(#work:not([hidden]))) :is(#answer-stage,.team-voice)
41.1　样式 #work
42.1　样式 .tool-view
43.1　样式 .tool-heading
44.1　样式 .tool-heading strong
45.1　样式 .tool-state
46.1　样式 .tool-label
47.1　样式 .terminal-command
48.1　样式 pre, .code-lines
49.1　样式 .terminal-output
50.1　样式 .inspect-tool
51.1　样式 .inspect-tool:hover
52.1　样式 .code-line
53.1　样式 .line-number
54.1　样式 .code-line > span:last-child
55.1　样式 .diff-add
56.1　样式 .diff-delete
57.1　样式 .result-card
58.1　样式 .result-card strong
59.1　样式 .result-card p
60.1　样式 small
61.1　样式 .bottom-bar
62.1　样式 #bubbles
63.1　样式 .bubble-slot
64.1　样式 #api-slot
65.1　样式 #matrix-bubble
66.1　样式 .bubble
67.1　样式 .bubble-slot small
68.1　样式 .corner-usage
69.1　样式 .stop-button
70.1　样式 .stop-button span
71.1　样式 .stop-button:hover
72.1　样式 .composer:focus-within
73.1　样式 .composer-actions
74.1　样式 #send
75.1　样式 .panel
76.1　样式 .panel-heading
77.1　样式 .panel-heading h2
78.1　样式 .panel-heading button
79.1　样式 #panel-content, #tool-detail
80.1　样式 .message
81.1　样式 .message p
82.1　样式 .message small
83.1　样式 .human-request
84.1　样式 .error
85.1　样式 dialog
86.1　样式 dialog::backdrop
87.1　样式 .onboard-header
88.1　样式 dialog h1
89.1　样式 .settings-tabs
90.1　样式 .settings-tabs
91.1　样式 #connect-form
92.1　样式 label
93.1　样式 input, select, textarea
94.1　样式 #onboard-status, .privacy
95.1　样式 .catalog-line
96.1　样式 .privacy, #prompt-note
97.1　样式 #prompt-title
98.1　样式 #prompt-editor
99.1　样式 .prompt-actions
100.1　样式 #prompt-status
101.1　样式 table
102.1　样式 td, th
103.1　样式 ::-webkit-scrollbar-thumb
104.1　条件或定义 @media (min-width: 1200px)
105.1　样式 body.panel-open.composer-open .composer
106.1　样式 body.panel-open.composer-open .panel
108.1　条件或定义 @media (max-width: 1199px)
109.1　样式 body.panel-open.composer-open .panel
111.1　条件或定义 @media (max-width: 1000px)
112.1　样式 #screen
114.1　条件或定义 @media (max-height: 620px)
115.1　样式 #screen
116.1　样式 #emergence
117.1　样式 #work
118.1　样式 :is(#voice,.team-voice-text)
119.1　样式 .composer
120.1　样式 #message
121.1　样式 body.composer-open #screen
122.1　样式 .panel
123.1　样式 body.panel-open.composer-open .panel
124.1　样式 .bottom-bar
125.1　样式 dialog
126.1　样式 dialog h1
127.1　样式 .settings-tabs
129.1　样式 .reduce-motion *
130.1　样式 .message-card
131.1　样式 .message-card p
132.1　样式 .message-card .author
133.1　样式 .message-card.user
134.1　条件或定义 @media (min-width: 1200px)
135.1　样式 body.panel-open #screen
137.1　条件或定义 @media (max-width: 1199px)
138.1　样式 body.panel-open #screen
139.1　样式 body.panel-open .panel
141.1　样式 :is(#answer-stage,.team-voice)
142.1　样式 :root
142.9　变量 --muted　#a0a0a0
143.1　样式 .titlebar
144.1　样式 .brand
145.1　样式 .brand-title
146.1　样式 .brand-title b
147.1　样式 [data-active="true"] .brand-title
148.1　样式 svg
149.1　样式 button svg
150.1　样式 .window-controls
151.1　样式 .window-controls button
152.1　样式 .window-controls button svg
153.1　样式 .window-controls button:hover
154.1　样式 #close-window:hover
155.1　样式 .window-controls button.maximized svg
156.1　样式 #screen
157.1　样式 body.composer-open #screen
158.1　样式 #conversation
159.1　样式 body.composer-open #conversation
160.1　样式 #conversation-content
161.1　样式 #conversation-content:empty
162.1　样式 .message-identity
163.1　样式 .message-avatar
164.1　样式 .message-avatar img
165.1　样式 .message-name
166.1　样式 .canvas-message
167.1　样式 .canvas-message p
168.1　样式 .user-text
169.1　样式 .eyra-text
170.1　样式 #emergence
171.1　样式 #conversation:not(.has-conversation) #emergence
172.1　样式 .presence
173.1　样式 .thought-stream
174.1　样式 #thought
175.1　样式 :is(#answer-stage,.team-voice)
176.1　样式 :is(#voice,.team-voice-text)
177.1　样式 :is(#voice,.team-voice-text).fast-stream
178.1　样式 :is(#voice,.team-voice-text).streaming::after
179.1　样式 #presence-caption
180.1　样式 #presence-caption:empty
181.1　样式 #back-to-live
182.1　样式 body.composer-open #back-to-live
183.1　样式 body.panel-open #back-to-live
184.1　样式 .composer
185.1　样式 .composer.first-input
186.1　样式 .composer::before
187.1　样式 #message
188.1　样式 .composer-actions
189.1　样式 #send
190.1　样式 #send svg
191.1　样式 #send:hover
192.1　样式 #send:hover svg
193.1　样式 #input-caret
194.1　样式 .composer.focused #input-caret, .composer.has-text #input-caret
195.1　样式 .sent-echo
196.1　样式 .bottom-bar
197.1　样式 #bubbles
198.1　样式 .bubble
199.1　样式 .bubble:hover, .bubble[aria-expanded="true"]
200.1　样式 .bubble svg:not(.bubble-ring)
201.1　样式 .bubble .bubble-ring
202.1　样式 #document-bubble.unread .bubble-ring
203.1　样式 .corner-usage
204.1　样式 #reconnect
205.1　样式 .usage-separator
206.1　样式 #document-bubble
207.1　样式 #document-dot
208.1　样式 #document-bubble.unread
209.1　样式 #document-bubble.unread #document-dot
210.1　样式 .stop-button
211.1　样式 #work
212.1　样式 #work.has-terminal
213.1　样式 #live-terminal
214.1　样式 #live-terminal > header
215.1　样式 .terminal-indicator
216.1　样式 .terminal-entry
217.1　样式 .terminal-entry:last-child
218.1　样式 .transcript-command, .transcript-output
219.1　样式 .transcript-command
220.1　样式 .transcript-command
221.1　样式 .transcript-state
222.1　样式 .fast-terminal .transcript-command, .fast-terminal .transcript-output
223.1　条件或定义 @media (max-width: 900px)
224.1　样式 #work
226.1　条件或定义 @media (max-height: 620px)
227.1　样式 #work
229.1　条件或定义 @media (max-width: 900px) and (max-height: 620px)
230.1　样式 #work
232.1　样式 .tool-heading
233.1　样式 .tool-view
234.1　样式 .panel
235.1　样式 body.panel-open #screen
236.1　样式 body.panel-open .panel
237.1　样式 body.panel-open.composer-open .composer
238.1　样式 body.panel-open.composer-open .panel
239.1　条件或定义 @media (max-height: 620px)
240.1　样式 :root
240.9　变量 --composer-bottom　89px
242.1　样式 dialog
243.1　样式 .onboard-header h1
244.1　样式 .icon-button
245.1　样式 .settings-tabs
246.1　样式 .settings-tabs button
247.1　样式 #prompt-note
248.1　样式 #prompt-editor
249.1　样式 .profile-intro
250.1　样式 .profile-edit
251.1　样式 .profile-edit label
252.1　样式 .avatar-picker
253.1　样式 #avatar-preview
254.1　样式 #avatar-preview img
255.1　样式 .profile-actions
256.1　样式 #profile-status
257.1　样式 .document-header
258.1　样式 .document-header h2
259.1　样式 #document-list
260.1　样式 #document-list button
261.1　样式 #document-content
262.1　样式 #document-content pre
263.1　样式 #document-content h2, #document-content h3
264.1　样式 #document-html
265.1　样式 .inline-document
266.1　条件或定义 @keyframes awaken
267.3　样式 0%
268.3　样式 50%
269.3　样式 100%
271.1　条件或定义 @keyframes respond
272.3　样式 0%, 100%
273.3　样式 50%
275.1　条件或定义 @keyframes breathe
276.3　样式 0%, 100%
277.3　样式 50%
279.1　条件或定义 @keyframes caret
280.3　样式 50%
282.1　条件或定义 @keyframes document-glow
283.3　样式 50%
285.1　条件或定义 @media (max-width: 1000px)
286.1　样式 #screen, body.panel-open #screen
287.1　样式 #work
288.1　样式 #conversation
289.1　样式 .corner-usage
290.1　样式 .bottom-bar
291.1　样式 .titlebar
292.1　样式 #bubbles
293.1　样式 .composer
295.1　条件或定义 @media (max-height: 620px)
296.1　样式 .bottom-bar
297.1　样式 body
298.1　样式 #conversation
299.1　样式 #conversation:not(.has-conversation) #emergence
300.1　样式 .composer
301.1　样式 body.composer-open #conversation
302.1　样式 .stop-button
303.1　样式 #work
304.1　样式 .onboard-header
305.1　样式 .profile-intro
306.1　样式 dialog
308.1　样式 .sr-only
309.1　样式 .onboard-header
310.1　样式 .onboard-header h1
311.1　样式 .onboard-header .settings-tabs
312.1　样式 .settings-tabs button
313.1　样式 .onboard-header > .icon-button
314.1　样式 #connect-form > label:nth-of-type(4)
315.1　样式 #toggle-parameters
316.1　样式 #model-parameters, .connection-actions
317.1　样式 #model-parameters > label
318.1　样式 #parameter-fields
319.1　样式 #parameter-fields textarea
320.1　样式 #context-preferences
321.1　样式 #context-preferences legend
322.1　样式 #context-preferences label
323.1　样式 #context-preferences input, #context-preferences select
324.1　样式 #context-preferences p, #context-preferences-status
```

## workspace.css

`核心/OS/Client/Desktop/ui/workspace.css`

产品与共享层 · 原登记实现 ctrl.soft-scroll

```text
325.1　样式 #save-context-preferences
326.1　条件或定义 @media (max-width: 600px)
327.1　样式 #context-preferences
329.1　样式 .connection-actions
330.1　样式 #onboard-status
331.1　样式 #avatar-crop
332.1　样式 #avatar-crop .document-header
333.1　样式 #crop-canvas
334.1　样式 #crop-canvas:active
335.1　样式 .crop-zoom
336.1　样式 .crop-zoom input
337.1　样式 .crop-actions
338.1　样式 .markdown
339.1　样式 .markdown p
340.1　样式 .markdown > :first-child
341.1　样式 .markdown > :last-child
342.1　样式 .markdown h1, .markdown h2, .markdown h3, .markdown h4, .markdown h5, .markdown h6
343.1　样式 .markdown h1
344.1　样式 .markdown h2
345.1　样式 .markdown h3
346.1　样式 .markdown h4, .markdown h5, .markdown h6
347.1　样式 .markdown ul, .markdown ol
348.1　样式 .markdown li
349.1　样式 .markdown li::marker
350.1　样式 .markdown li > p
351.1　样式 .markdown blockquote
358.1　样式 .markdown blockquote[data-callout]
359.1　样式 .markdown blockquote[data-callout=warning]
360.1　样式 .markdown blockquote[data-callout=caution]
361.1　样式 .markdown blockquote[data-callout=tip]
362.1　样式 .markdown blockquote[data-callout=important]
363.1　样式 .markdown .md-callout-tag
364.1　样式 .markdown blockquote[data-callout=warning] .md-callout-tag
365.1　样式 .markdown blockquote[data-callout=caution] .md-callout-tag
366.1　样式 .markdown blockquote[data-callout=tip] .md-callout-tag
367.1　样式 .markdown blockquote[data-callout=important] .md-callout-tag
368.1　样式 .markdown strong
369.1　样式 .markdown em
370.1　样式 .markdown del
371.1　样式 .markdown mark.md-mark
372.1　样式 .markdown a
373.1　样式 .markdown a:hover
374.1　样式 .markdown code
380.1　样式 .markdown :not(pre) > code
381.1　样式 .markdown .md-code-block
386.1　样式 .markdown .markdown-code-caption
395.1　样式 .markdown .md-code-block > pre
402.1　样式 .markdown pre
409.1　样式 .markdown pre code
411.1　样式 .markdown pre code .tok-kw
412.1　样式 .markdown pre code .tok-str
413.1　样式 .markdown pre code .tok-num
414.1　样式 .markdown pre code .tok-fn
415.1　样式 .markdown pre code .tok-type
416.1　样式 .markdown pre code .tok-cmt
417.1　样式 .markdown pre code .tok-op
418.1　样式 .markdown-table
424.1　样式 .markdown table
425.1　样式 .markdown thead tr
426.1　样式 .markdown tbody tr
427.1　样式 .markdown tbody tr:last-child
428.1　样式 .markdown tbody tr:hover
429.1　样式 .markdown th
430.1　样式 .markdown td, .markdown th
431.1　样式 .markdown :is(td,th)[style*="right"]
432.1　样式 .markdown-table :is(td, th)
433.1　样式 .markdown hr
434.1　样式 .markdown .task-item
435.1　样式 .task-mark
436.1　样式 :is(#voice,.team-voice-text).streaming::after
437.1　样式 :is(#voice,.team-voice-text).streaming > p:last-child::after, :is(#voice,.team-voice-text).streaming > ul:last-child > li:last-child > p:last-child::after, :is(#voice,.team-voice-text).streaming > ol:las…
438.1　样式 #presence-glyphs
439.1　样式 #presence-glyphs span
440.1　样式 #presence-glyphs[data-effect="reader"] span, #presence-glyphs[data-effect="browser"] span
441.1　样式 #presence-glyphs[data-effect="editor"] span
442.1　样式 #presence-glyphs[data-effect="search"] span
443.1　条件或定义 @keyframes glyph-breathe
444.3　样式 0%, 100%
445.3　样式 50%
447.1　条件或定义 @keyframes glyph-edit
448.3　样式 0%, 100%
449.3　样式 50%
451.1　条件或定义 @media (max-width: 700px)
452.1　样式 .onboard-header
453.1　样式 .onboard-header > .icon-button
455.1　样式 #emergence, #conversation:not(.has-conversation) #emergence
456.1　样式 #conversation:not(.has-conversation) #emergence
457.1　样式 :is(#presence,.role-instrument)
458.1　样式 #eyra-name
459.1　条件或定义 @keyframes identity-arrive
460.3　样式 0%
461.3　样式 100%
463.1　样式 #thought-stream, #presence-caption, #reconnect
464.1　样式 #thought-stream
465.1　样式 :is(#answer-stage,.team-voice)
466.1　样式 #presence-caption
467.1　样式 #presence-glyphs:not([hidden]) ~ :is(#answer-stage,.team-voice)
468.1　样式 #work.retiring
469.1　样式 #terminal-status
470.1　样式 .compact-terminal:not(.terminal-expanded) #terminal-content
471.1　样式 .compact-terminal:not(.terminal-expanded) #live-terminal > header
472.1　样式 #work.compact-terminal:not(.terminal-expanded)
473.1　样式 .tool-raw-details > summary
474.1　样式 .tool-raw-details > pre
475.1　样式 .brand
476.1　样式 .brand-copy
477.1　样式 .brand-title
478.1　样式 #brand-model
479.1　样式 #brand-status
480.1　样式 .window-controls
481.1　样式 #brand-status:empty
482.1　样式 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status
483.1　条件或定义 @keyframes brand-breathe
484.3　样式 0%, 100%
485.3　样式 50%
487.1　条件或定义 @media (max-width: 900px)
488.1　样式 #brand-status
490.1　样式 #onboarding[open]
491.1　样式 #onboarding .onboard-header
492.1　样式 #settings-body
493.1　样式 #settings-body .connection-actions > button
494.1　样式 #toggle-parameters
495.1　样式 #toggle-parameters span
496.1　样式 #toggle-parameters[aria-expanded="true"] span
497.1　样式 #response-observation
498.1　样式 #response-observation:empty
499.1　样式 #onboard-status
500.1　样式 #document-viewer .document-header, #document-list
501.1　样式 #document-content, #document-html
502.1　样式 #document-status
503.1　样式 #document-list button[aria-current="true"]
504.1　样式 #panel-content, #tool-detail, #terminal-content
505.1　样式 #panel-content:focus-visible, #document-content:focus-visible
506.1　样式 #notice
507.1　条件或定义 @media (prefers-reduced-motion: reduce)
508.1　样式 #toggle-parameters span
510.1　样式 .reduce-motion #toggle-parameters span
511.1　样式 #login-slot
512.1　样式 #login-slot small
513.1　样式 .account-actions
514.1　样式 dialog, dialog *
515.1　样式 dialog
516.1　样式 dialog[open]
517.1　样式 dialog::backdrop
518.1　样式 dialog[open]::backdrop
519.1　条件或定义 @starting-style
520.1　样式 dialog[open], dialog[open]::backdrop
522.1　样式 dialog button
523.1　样式 dialog button:hover:not(:disabled)
524.1　样式 #onboarding .onboard-header
525.1　样式 .onboard-header .settings-tabs
526.1　样式 .settings-tabs button
527.1　样式 .settings-tabs button[aria-selected="true"]
528.1　样式 #close-onboarding
529.1　样式 #connect-form > label
530.1　样式 #connect-form:not([data-kind="official"]) #connection-source-field, #connect-form[data-kind="aieyra"] #model-field
531.1　样式 #connect-form .catalog-line
532.1　样式 #connect-form .catalog-line button
533.1　样式 #parameter-fields > label
534.1　样式 #connect-form :is(input:not([type="hidden"]):not([type=range]), select)
535.1　样式 #model-parameters
536.1　样式 .parameter-switch
537.1　样式 #connect-form input[role="switch"]
538.1　样式 input[role="switch"]::after
539.1　样式 #connect-form input[role="switch"]:checked
540.1　样式 input[role="switch"]:checked::after
541.1　样式 .connection-help, #fast-hint
542.1　样式 #fast-hint
543.1　样式 #settings-body .connection-actions
544.1　样式 #prompt-editor
545.1　样式 #prompt-status, #catalog-count
546.1　条件或定义 @media (max-width: 700px)
547.1　样式 #onboarding .onboard-header
548.1　样式 .onboard-header h1
549.1　样式 .onboard-header .settings-tabs
550.1　样式 .settings-tabs button
551.1　样式 #close-onboarding
552.1　样式 #parameter-fields
553.1　样式 dialog
555.1　条件或定义 @media (prefers-reduced-motion: reduce)
556.1　样式 dialog, dialog::backdrop, dialog *
558.1　样式 .reduce-motion dialog, .reduce-motion dialog::backdrop, .reduce-motion dialog *
559.1　样式 :root
559.43　变量 --control-focus　#ddd
560.1　样式 ::selection
561.1　样式 :is(button, select)
562.1　样式 :is(button, input, select, textarea, [tabindex]):focus-visible
563.1　样式 dialog
564.1　样式 dialog :is(button, input, select, textarea):focus-visible
565.1　样式 dialog :is(h1, h2)
566.1　样式 dialog button
567.1　样式 dialog select
568.1　样式 dialog select:disabled
569.1　样式 dialog :is(input, textarea)
570.1　条件或定义 @supports (appearance:base-select)
571.1　样式 dialog select, dialog select::picker(select)
572.1　样式 dialog select
573.1　样式 dialog select::picker-icon
574.1　样式 dialog select:open::picker-icon
575.1　样式 dialog select::picker(select)
576.1　样式 dialog select option
577.1　样式 dialog select option:hover, dialog select option:focus
578.1　样式 dialog select option:checked
579.1　样式 dialog select option::checkmark
580.1　样式 dialog select option:disabled
582.1　样式 #onboarding
583.1　样式 #onboarding .onboard-header
584.1　样式 #onboarding .onboard-header h1
585.1　样式 #onboarding .settings-tabs
586.1　样式 #onboarding .settings-tabs button
587.1　样式 #onboarding .settings-tabs button[aria-selected="true"]
588.1　样式 #onboarding #close-onboarding
589.1　样式 #onboarding .settings-tabs button:not([aria-selected="true"]):hover
590.1　样式 #settings-body
591.1　样式 #connect-form
592.1　样式 #onboarding label, #connect-form > label, #parameter-fields > label
593.1　样式 #onboarding :is(input:not([type=range]), select, textarea)
594.1　样式 #onboarding :is(input:not([type=range]), select), #connect-form :is(input:not([type="hidden"]):not([type=range]), select)
595.1　样式 #onboarding :is(input, textarea)::placeholder
596.1　样式 #onboarding :is(input, select, textarea):hover:not(:disabled)
597.1　样式 #onboarding :is(button, input, select, textarea):focus-visible
598.1　样式 #onboarding button:disabled
599.1　样式 #connection-source-field, #base-url-field, #api-key-field, .model-controls
600.1　样式 #connect-form[data-kind="official"] #connection-source-field
601.1　样式 #connect-form[data-kind="official"] #provider-field
602.1　样式 #opencode-plan-field
603.1　样式 #account-pane
604.1　样式 .account-heading
605.1　样式 #account-identity
606.1　样式 #account-pane label
607.1　样式 #account-pane #account-status
608.1　样式 #account-pane #account-status:empty
609.1　样式 #account-pane .quiet
610.1　样式 #connect-form .model-controls
611.1　样式 #connect-form .model-controls:not(:has(#model-parameters:not([hidden])))
612.1　样式 #connect-form .model-controls #model-field, #connect-form .model-controls #model-parameters
613.1　样式 #connect-form .catalog-line
614.1　样式 #onboarding #load-models
615.1　样式 #onboarding #load-models:hover:not(:disabled)
616.1　样式 #model-parameters
617.1　样式 #parameter-fields
618.1　样式 #onboard-status, #response-observation
619.1　样式 #onboard-status:empty, #response-observation:empty
620.1　样式 #response-observation
621.1　样式 #settings-body .connection-actions
622.1　样式 #connect-submit
623.1　样式 #onboarding #connect-submit:hover:not(:disabled)
624.1　样式 #test-model
625.1　样式 #profile-settings .profile-intro
626.1　样式 #profile-settings .profile-edit
627.1　样式 #profile-settings .profile-edit > label
628.1　样式 #profile-settings .profile-actions
629.1　样式 .prompt-editor-frame
630.1　样式 .prompt-editor-frame:hover
631.1　样式 .prompt-editor-frame:focus-within
632.1　样式 #onboarding #prompt-editor
633.1　样式 #prompt-status, #profile-status
634.1　样式 .prompt-actions
635.1　样式 .bubble
636.1　样式 .bubble .bubble-ring
637.1　样式 .bubble:hover .bubble-ring, .bubble[aria-expanded="true"] .bubble-ring
638.1　样式 .bubble:focus-visible
639.1　样式 .bubble svg:not(.bubble-ring)
640.1　样式 #presence-glyphs
641.1　样式 #eyra-name
642.1　样式 #terminal-status
643.1　样式 #brand-model
644.1　样式 #brand-status
645.1　样式 .brand[data-state="tool"] #brand-title
646.1　样式 .corner-usage
647.1　样式 #usage-anchor > span:not(.usage-separator)
648.1　条件或定义 @media (max-width: 560px)
649.1　样式 #onboarding
650.1　样式 #onboarding .onboard-header
651.1　样式 #onboarding .settings-tabs button
652.1　样式 #connect-form
653.1　样式 #account-pane
654.1　样式 #onboarding .prompt-actions
655.1　样式 #connect-form .model-controls
656.1　样式 #onboarding #load-models
658.1　条件或定义 @media (max-width: 430px)
659.1　样式 #connect-form .model-controls
660.1　样式 #connect-form .model-controls:has(#model-parameters:not([hidden])) .catalog-line
661.1　样式 #onboarding .onboard-header h1
662.1　样式 .corner-usage
664.1　条件或定义 @media (max-height: 620px)
665.1　样式 #onboarding
666.1　样式 #onboarding .onboard-header
667.1　样式 #onboarding .settings-tabs button
668.1　样式 #connect-form
669.1　样式 #settings-body .connection-actions
671.1　样式 #onboarding #connect-submit:focus-visible
672.1　样式 body #screen, body.composer-open #screen, body.panel-open #screen
673.1　样式 body.viewport-resizing #screen
674.1　样式 body.panel-open #screen
675.1　样式 body #conversation, body.composer-open #conversation
676.1　样式 body #input-dock
677.1　样式 body #composer, body.composer-open #composer, body.panel-open.composer-open #composer
678.1　样式 #composer #message
679.1　样式 #composer .composer-actions
```
