# 动效 · 会话与输入

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-dock.mjs

`核心/OS/Client/Desktop/ui/agent-dock.mjs`

产品与共享层 · 原清单未列入 · 直接引用 program-agent-overlay.mjs

```text
139.38　逐帧调度 scheduleFixedDock · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
160.75　中断与停绘 close · win?.cancelAnimationFrame　fixedDockFrame　需检查引用处或主题
```

## brief-projection.mjs

`核心/OS/Client/Desktop/ui/brief-projection.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 chat-column.mjs、receipt-log.mjs

```text
220.54　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
```

## chat-column.mjs

`核心/OS/Client/Desktop/ui/chat-column.mjs`

产品与共享层 · 原登记实现 id.chat-column · 直接引用 agent-dock.mjs、companion.mjs、conversation.mjs、groups.mjs、history.mjs 等 13 处

```text
268.36　中断与停绘 cancelFit · win.cancelAnimationFrame　fitFrame　同文件含动效偏好线索
269.73　逐帧调度 scheduleFit · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
497.24　动效偏好 paint · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
497.61　共用动效 paint · animateUI　{kind:'enter'} · [{opacity:0},{opacity:1}]　共用动效入口
```

## chat-history-layout.mjs

`核心/OS/Client/Desktop/ui/chat-history-layout.mjs`

产品与共享层 · 原清单未列入 · 直接引用 chat-column.mjs

```text
62.45　逐帧调度 createArchiveLayout · win.requestAnimationFrame　flush · 帧调度，可能只做布局　需检查引用处或主题
77.27　中断与停绘 clear · win.cancelAnimationFrame　commitFrame　需检查引用处或主题
```

## chat-layout.mjs

`核心/OS/Client/Desktop/ui/chat-layout.mjs`

产品与共享层 · 原登记消费 ctrl.range · 直接引用 companion.mjs、conversation.mjs、folded-surface.mjs、groups.mjs、layered-chat.mjs 等 15 处

```text
175.105　逐帧调度 schedule · win.requestAnimationFrame　measure · 帧调度，可能只做布局　需检查引用处或主题
196.13　中断与停绘 close · win.cancelAnimationFrame　frame　需检查引用处或主题
261.10　逐帧调度 schedule · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
266.48　中断与停绘 close · win.cancelAnimationFrame　frame　需检查引用处或主题
```

## chat-reading.mjs

`核心/OS/Client/Desktop/ui/chat-reading.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 agent-dock.mjs、companion.mjs、conversation.mjs、groups.mjs、program-agent-overlay.mjs 等 6 处

```text
82.100　中断与停绘 stopRows · cancelMotion　node　同文件含动效偏好线索
83.39　中断与停绘 stopScroll · win.cancelAnimationFrame　scrollFrame　同文件含动效偏好线索
96.64　逐帧调度 tick · win.requestAnimationFrame　tick · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
109.13　动效偏好 follow · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
110.68　逐帧调度 follow · win.requestAnimationFrame　tick · 帧调度，可能只做布局　同文件含动效偏好线索
113.27　共用动效 animate · animateUI　{kind:'move',key:'chat-layout',...options} · frames　共用动效入口
118.65　中断与停绘 stop · win.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
120.12　共用动效 play · animateUI　{kind:'move',key:'chat-layout',duration} · [{'--chat-row-height':from.height+'px',overflow:'clip',translate: ${from.x-to.x}px ${from.y-to.…　共用动效入口
127.8　动效偏好 play · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
140.16　逐帧调度 reveal · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
142.45　中断与停绘 reveal · cancelMotion　node　同文件含动效偏好线索
143.42　动效偏好 reveal · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
155.32　动效偏好 captureIdentity · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
161.32　动效偏好 moveIdentity · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
179.16　动效偏好 capture · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
194.27　动效偏好 commit · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
```

## composer-mention.mjs

`核心/OS/Client/Desktop/ui/composer-mention.mjs`

产品与共享层 · 原登记消费 token.motion、motion.hover-glide · 直接引用 app.mjs

```text
64.26　共用动效 paint · animateUI　{kind:'fast',key:'pop'} · [{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}]　共用动效入口
```

## composer-menu.mjs

`核心/OS/Client/Desktop/ui/composer-menu.mjs`

产品与共享层 · 原清单未列入 · 直接引用 attachments.mjs、folded-overlay.mjs

```text
48.12　中断与停绘 cancelFrames · win?.cancelAnimationFrame　raf1　同文件含动效偏好线索
49.12　中断与停绘 cancelFrames · win?.cancelAnimationFrame　raf2　同文件含动效偏好线索
59.9　逐帧调度 open · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
62.10　逐帧调度 open · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
71.63　动效偏好 close · win?.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## conversation-shared.css

`核心/OS/Client/Desktop/ui/conversation-shared.css`

产品与共享层 · 原清单未列入

```text
42.112　样式动画 .group-page .gv-working　animation · none　此处停用或暂停
82.200　样式动画 body .chat-entry:is([data-work=true],[data-response=true])　animation · none　此处停用或暂停
134.12　样式过渡 .brief-dot　transition · background-color 160ms ease　同段样式含降动效条件
137.2　样式过渡 .brief-disclosure::details-content　transition · block-size 230ms cubic-bezier(.22,.72,.22,1),opacity 170ms ease,content-visibility 230ms allow-discrete　同段样式含降动效条件
140.85　样式过渡 body.reduce-motion .brief-disclosure::details-content,body.reduce-motion .brief-dot　transition · none　此处停用或暂停
141.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
141.85　样式过渡 .brief-disclosure::details-content,.brief-dot　transition · none　此处停用或暂停
228.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
228.75　样式动画 body .pair-menu:popover-open　animation · partner-menu-in .14s ease-out　选择条件排除降动效
229.1　关键帧 partner-menu-in　opacity, transform · from　同段样式含降动效条件
248.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
248.88　样式动画 body:not(.reduce-motion) .session-handoff　animation · handoff-in 160ms ease-out　选择条件排除降动效
248.124　关键帧 handoff-in　opacity, translate · from　选择条件排除降动效
```

## conversation-surface.css

`核心/OS/Client/Desktop/ui/conversation-surface.css`

产品与共享层 · 原清单未列入

```text
14.112　样式动画 body:is([data-view=conversation-view],[data-view=group-view],[data-view=growth-room-view]) #screen #presence *　animation-play-state · paused!important　此处停用或暂停
```

## conversation-surface.mjs

`核心/OS/Client/Desktop/ui/conversation-surface.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
69.56　逐帧调度 schedule · win.requestAnimationFrame　layout · 帧调度，可能只做布局　需检查引用处或主题
94.45　中断与停绘 close · win.cancelAnimationFrame　frame　需检查引用处或主题
```

## conversation.css

`核心/OS/Client/Desktop/ui/conversation.css`

产品与共享层 · 原清单未列入

```text
29.89　样式动画 body.conversation-agent #composer　animation · none　此处停用或暂停
33.80　样式过渡 .conversation-tool>summary　transition · color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
38.60　样式过渡 .conversation-tool::details-content　transition · height var(--ui-enter) var(--ui-ease),content-visibility var(--ui-enter) allow-discrete　同段样式含降动效条件　布局变化，复核重排与命中
41.126　样式动画 body.conversation-agent[data-visible=false] .role-ring::before,body.conversation-agent[data-visible=false] .role-ring::after　animation-play-state · paused　此处停用或暂停
43.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
43.61　样式动画 .conversation-agent *　animation · none!important　此处停用或暂停
43.86　样式过渡 .conversation-agent *　transition · none!important　此处停用或暂停
45.65　样式过渡 #conversation-bar button　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
47.29　样式过渡 #conversation-models button　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
49.49　样式过渡 #conversation-models　transition · opacity var(--ui-enter) var(--ui-ease),translate var(--ui-enter) var(--ui-ease),display var(--ui-enter) allow-discrete,overlay var(--ui-enter) allow-discrete　同段样式含降动效条件
51.17　入场初态 #conversation-models:popover-open　opacity 0, translate 0 -6px　同段样式含降动效条件
```

## conversation.mjs

`核心/OS/Client/Desktop/ui/conversation.mjs`

产品与共享层 · 原登记消费 id.role-ring、id.empty-chat、fb.inline-feedback、ctrl.soft-scroll、box.choice-popover、motion.edge-trim、ctrl.composer、ctrl.paste-chip、id.chat-column、box.ask-user、ui.chat-stream

```text
338.14　逐帧调度 scheduleResize · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
341.158　中断与停绘 cancelAnimationFrame　tailFrame　需检查引用处或主题
341.190　中断与停绘 cancelAnimationFrame　resizeFrame　需检查引用处或主题
```

## eyra-float.mjs

`核心/OS/Client/Desktop/ui/eyra-float.mjs`

产品与共享层 · 原清单未列入 · 直接引用 desktop-shell.mjs

```text
65.91　逐帧调度 schedule · win.requestAnimationFrame　apply · 帧调度，可能只做布局　需检查引用处或主题
84.21　中断与停绘 settle · win.cancelAnimationFrame　frame　需检查引用处或主题
85.237　中断与停绘 close · win.cancelAnimationFrame　frame　需检查引用处或主题
```

## eyra-presence.css

`核心/OS/Client/Desktop/ui/eyra-presence.css`

产品与共享层 · 原清单未列入

```text
16.253　样式过渡 body[data-form=folded][data-eyra-placement] #screen #conversation #emergence　transition · opacity var(--ui-enter) var(--ui-ease)!important　同段样式含降动效条件
18.97　样式动画 body[data-visible=false] *,body[data-visible=false] *::before,body[data-visible=false] *::after　animation-play-state · paused!important　此处停用或暂停
18.135　样式过渡 body[data-visible=false] *,body[data-visible=false] *::before,body[data-visible=false] *::after　transition · none!important　此处停用或暂停
19.79　样式动画 body.reduce-motion *,body.reduce-motion *::before,body.reduce-motion *::after　animation · none!important　此处停用或暂停
19.104　样式过渡 body.reduce-motion *,body.reduce-motion *::before,body.reduce-motion *::after　transition · none!important　此处停用或暂停
```

## eyra-presence.mjs

`核心/OS/Client/Desktop/ui/eyra-presence.mjs`

产品与共享层 · 原清单未列入

```text
15.1　动效偏好 setupMotion　系统或程序动效偏好　同文件含动效偏好线索
```

## folded-overlay.css

`核心/OS/Client/Desktop/ui/folded-overlay.css`

产品与共享层 · 原登记消费 token.glass

```text
16.214　样式过渡 body[data-form=folded][data-eyra-placement] #screen #conversation #emergence　transition · opacity var(--ui-enter) var(--ui-ease)!important　同段样式含降动效条件
20.106　样式过渡 body[data-form=folded][data-eyra-placement] #bottom-bar　transition · none　此处停用或暂停
39.81　样式动画 body.reduce-motion *,body.reduce-motion *::before,body.reduce-motion *::after　animation · none!important　此处停用或暂停
39.106　样式过渡 body.reduce-motion *,body.reduce-motion *::before,body.reduce-motion *::after　transition · none!important　此处停用或暂停
```

## folded-overlay.mjs

`核心/OS/Client/Desktop/ui/folded-overlay.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring、id.thought-view

```text
16.1　动效偏好 setupMotion　系统或程序动效偏好　同文件含动效偏好线索
98.63　共用动效 animateUI　{duration:70,easing:'ease-out',key:'portal-transfer',fill:'both'} · [{opacity:from},{opacity:0}]　共用动效入口
124.49　中断与停绘 cancelMotion　document.body　同文件含动效偏好线索
126.32　共用动效 animateUI　{duration:110,easing:'cubic-bezier(.2,.8,.2,1)',key:'portal-transfer'} · [{opacity:0},{opacity:1}]　共用动效入口
136.31　中断与停绘 scheduleFocusInput · cancelAnimationFrame　focusFrame　同文件含动效偏好线索
136.75　逐帧调度 scheduleFocusInput · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
210.2　中断与停绘 invalidatePendingViewport · cancelAnimationFrame　viewportFrame　同文件含动效偏好线索
226.51　逐帧调度 requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
230.72　中断与停绘 cancelMotion　document.body　同文件含动效偏好线索
230.222　中断与停绘 cancelAnimationFrame　focusFrame　同文件含动效偏好线索
```

## folded-surface.mjs

`核心/OS/Client/Desktop/ui/folded-surface.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
132.185　动效偏好 paint · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
179.32　逐帧调度 changed · doc.defaultView.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
185.96　中断与停绘 close · doc.defaultView.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
```

## history-selection.mjs

`核心/OS/Client/Desktop/ui/history-selection.mjs`

产品与共享层 · 原登记消费 box.dialog · 直接引用 history.mjs

```text
66.38　逐帧调度 schedule · win.requestAnimationFrame　update · 帧调度，可能只做布局　需检查引用处或主题
89.235　中断与停绘 close · win.cancelAnimationFrame　frame　需检查引用处或主题
```

## history.mjs

`核心/OS/Client/Desktop/ui/history.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring · 直接引用 agent-history-page.mjs、app.mjs

```text
154.53　共用动效 processGroup · animateUI　{key:'history-process'} · [{opacity:0,transform:'translateY(-4px)'},{opacity:1,transform:'translateY(0)'}]　共用动效入口
211.58　共用动效 render · animateUI　{key:'history-enter'} · [{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}]　共用动效入口
214.100　平滑滚动 setupHistory · h.scrollTo　{top:pinned(h)?0:h.scrollHeight,behavior:motionAllowed(root)?'smooth':'instant'}　同文件含动效偏好线索
214.152　动效偏好 setupHistory · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
```

## layered-chat.css

`核心/OS/Client/Desktop/ui/layered-chat.css`

产品与共享层 · 原登记消费 token.glass

```text
92.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
92.81　样式过渡 #home-inbox .sd-row,#home-inbox .sd-row>*　transition · none!important　此处停用或暂停
93.81　样式过渡 body.reduce-motion #home-inbox .sd-row,body.reduce-motion #home-inbox .sd-row>*　transition · none!important　此处停用或暂停
110.62　样式过渡 .chat-layer-mini[data-dragging=true]　transition · none!important　此处停用或暂停
260.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
260.63　样式过渡 .chat-layer-surface　transition · none　此处停用或暂停
260.79　样式动画 .chat-layer-surface　animation · none　此处停用或暂停
314.395　样式过渡 body #screen #emergence:is([data-work=true],[data-response=true]) #answer-stage　transition · none!important　此处停用或暂停
```

## layered-chat.mjs

`核心/OS/Client/Desktop/ui/layered-chat.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon、id.role-ring · 直接引用 map.mjs、companion.mjs、conversation.mjs、folded-surface.mjs、program-agent-overlay.mjs 等 7 处

```text
147.3　中断与停绘 stopRoll · win.cancelAnimationFrame　rollFrame　同文件含动效偏好线索
152.22　动效偏好 followTool · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
153.13　逐帧调度 followTool · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
155.48　动效偏好 followTool · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
159.15　共用动效 followTool · animateUI　{duration:Math.min(13000,1500+dx*20),delay:820,easing:'linear',fill:'forwards',key:'tool-scroll'} · [{transform:'none',offset:0},{transform:end,offset:.8},{transform:end}]　共用动效入口
182.24　动效偏好 paintTicker · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
183.15　共用动效 paintTicker · animateUI　{duration:215,easing:'cubic-bezier(.2,.84,.24,1)',key:'tool-ticker'} · [{transform:'translateY(85%)',opacity:0},{transform:'none',opacity:1}]　共用动效入口
204.16　动效偏好 paintFeed · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
204.245　共用动效 paintFeed · animateUI　{key:'compact-work'} · [{transform: translateY(${dy}px) ,opacity:previous===undefined?0:1},{transform:'none',opacity:1…　共用动效入口
231.33　逐帧调度 setupChatLayer · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
243.3　中断与停绘 cancelTransition · win.cancelAnimationFrame　presentationFrame　同文件含动效偏好线索
273.26　动效偏好 playPresented · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
280.6　动效偏好 playPresented · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
293.13　共用动效 playPresented · animateUI　{duration:surfaceDur,easing:surfaceEase,key:'chat-layer',fill:'both'} · frames　共用动效入口
321.43　逐帧调度 presented · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
324.19　动效偏好 setupChatLayer · motion.observeMotion　系统或程序动效偏好　同文件含动效偏好线索
355.4　逐帧调度 set · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
406.13　中断与停绘 releaseDrag · win.cancelAnimationFrame　dragFrame　同文件含动效偏好线索
413.25　逐帧调度 releaseDrag · win.requestAnimationFrame　applyPosition · 帧调度，可能只做布局　同文件含动效偏好线索
432.46　逐帧调度 move · win.requestAnimationFrame　moved · 帧调度，可能只做布局　同文件含动效偏好线索
446.16　逐帧调度 schedulePosition · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
507.65　中断与停绘 close · win.cancelAnimationFrame　measureFrame　同文件含动效偏好线索
507.120　中断与停绘 close · win.cancelAnimationFrame　regionFrame　同文件含动效偏好线索
507.368　中断与停绘 close · win.cancelAnimationFrame　dragFrame　同文件含动效偏好线索
```
