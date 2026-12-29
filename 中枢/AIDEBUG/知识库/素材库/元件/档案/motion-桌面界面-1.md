# 动效 · 桌面界面

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## app-shell.css

`核心/OS/Client/Desktop/ui/app-shell.css`

产品与共享层 · 原登记消费 token.glass

```text
21.229　样式过渡 .orb i　transition · border-color var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
23.66　样式过渡 .orb span　transition · color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
38.261　样式过渡 .pill　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),transform var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
45.192　样式过渡 .field　transition · box-shadow var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
49.173　样式过渡 .segments button　transition · color var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
55.1　关键帧 notice-in　opacity, transform · from → to　同段样式含降动效条件
56.158　样式动画 dialog　animation · dialog-in var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
58.1　关键帧 dialog-in　opacity, transform · from → to　同段样式含降动效条件
60.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
60.91　样式过渡 .orb i,.orb span,.pill,.field,.segments button　transition · none　此处停用或暂停
60.131　样式动画 .app-notice,dialog　animation · none　此处停用或暂停
```

## app-shell.mjs

`核心/OS/Client/Desktop/ui/app-shell.mjs`

产品与共享层 · 原登记消费 fb.inline-feedback

```text
14.1　动效偏好 setupMotion　系统或程序动效偏好　同文件含动效偏好线索
```

## ask-user.css

`核心/OS/Client/Desktop/ui/ask-user.css`

产品与共享层 · 原登记消费 token.glass、box.ask-user

```text
33.333　样式过渡 body #ask-user .ask-option　transition · background-color 150ms ease,box-shadow 150ms ease,transform 120ms ease　同段样式含降动效条件　绘制变化，复核长帧
47.337　样式过渡 .ask-custom-input　transition · box-shadow 150ms ease,background-color 150ms ease　同段样式含降动效条件　绘制变化，复核长帧
53.263　样式过渡 .ask-head button,.ask-skip-btn　transition · background-color 140ms ease,color 140ms ease　同段样式含降动效条件
55.169　样式过渡 .ask-send-btn　transition · background-color 140ms ease,opacity 140ms ease,transform 120ms ease　同段样式含降动效条件
80.1323　样式动画 .pending-supplement.delivered　animation · supplement-delivered 1100ms ease forwards　同段样式含降动效条件
106.1　关键帧 supplement-delivered　opacity · 0%,55% → 100%　同段样式含降动效条件
107.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
107.69　样式动画 .pending-supplement.delivered　animation · none　此处停用或暂停
108.46　样式动画 .reduce-motion .pending-supplement.delivered　animation · none　此处停用或暂停
```

## ask-user.mjs

`核心/OS/Client/Desktop/ui/ask-user.mjs`

产品与共享层 · 原登记实现 box.ask-user · 直接引用 conversation.mjs、folded-overlay.mjs、program-agent-surface.mjs、app.mjs

```text
181.18　动效偏好 paint · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
182.5　中断与停绘 paint · cancelMotion　card　同文件含动效偏好线索
183.5　共用动效 paint · animateUI　{duration:220,easing:'cubic-bezier(0.2, 0.9, 0.25, 1)',key:'ask-modal-enter'} · [{opacity:0,transform:'translateY(14px) scale(0.96)'},{opacity:1,transform:'translateY(0) scale…　共用动效入口
188.24　中断与停绘 close · cancelMotion　card　同文件含动效偏好线索
```

## browser.css

`核心/OS/Client/Desktop/ui/browser.css`

产品与共享层 · 原清单未列入

```text
22.321　样式过渡 .browser-empty-actions button　transition · background var(--ui-fast) var(--ui-ease)　需检查引用处或主题
```

## browser.mjs

`核心/OS/Client/Desktop/ui/browser.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
88.78　逐帧调度 schedule · requestAnimationFrame　surface · 帧调度，可能只做布局　同文件含动效偏好线索
144.3　中断与停绘 onView · cancelAnimationFrame　frame　同文件含动效偏好线索
161.121　中断与停绘 close · cancelAnimationFrame　frame　同文件含动效偏好线索
```

## companion.mjs

`核心/OS/Client/Desktop/ui/companion.mjs`

产品与共享层 · 原登记消费 token.motion、ctrl.round-icon、id.thought-view、fb.immune-notices、fb.toast、ctrl.composer、ctrl.paste-chip、id.chat-column、box.ask-user、ctrl.pty-pill、ui.chat-stream · 直接引用 app.mjs

```text
47.70　动效偏好 reduced · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
515.15　逐帧调度 onChange · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
595.42　逐帧调度 scheduleFollow · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
611.5　平滑滚动 setupCompanion · chatScroller.scrollTo　{top:chatScroller.scrollHeight,behavior:reduced()?'instant':'smooth'}　同文件含动效偏好线索
626.20　中断与停绘 markUser · cancelAnimationFrame　layerFrame　同文件含动效偏好线索
708.59　中断与停绘 resizeInput · cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
709.65　逐帧调度 scheduleInput · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
718.16　逐帧调度 scheduleLayerReading · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
989.34　逐帧调度 paint · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
1070.292　中断与停绘 close · cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
1070.326　中断与停绘 close · cancelAnimationFrame　layerFrame　同文件含动效偏好线索
1070.359　中断与停绘 close · cancelAnimationFrame　followFrame　同文件含动效偏好线索
1089.7　逐帧调度 beginSend · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
1089.33　逐帧调度 beginSend · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
```

## connection.mjs

`核心/OS/Client/Desktop/ui/connection.mjs`

产品与共享层 · 原登记消费 ctrl.switch、ctrl.range、fb.inline-feedback、fb.save-result、fb.busy-control · 直接引用 settings-controller.mjs

```text
418.69　动效偏好 modelBox · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## copy-gesture.mjs

`核心/OS/Client/Desktop/ui/copy-gesture.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 conversation.mjs、history-selection.mjs、app.mjs、character-editor.mjs、image-library.mjs 等 6 处

```text
25.6　动效偏好 bling · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
25.27　浏览器动画 bling · node.animate　{duration:260,easing:'ease-in-out'} · [{opacity:1},{opacity:.65},{opacity:1}]　同文件含动效偏好线索　直接动画，核对打断与恢复
27.2　浏览器动画 bling · node.animate　{duration:620,easing:'cubic-bezier(.4,0,.2,1)'} · [{filter:'none'},{filter:glow,offset:.18},{filter:'none',offset:.42},{filter:soft,offset:.62},{…　同文件含动效偏好线索　绘制变化，复核长帧　直接动画，核对打断与恢复
```

## current-work.mjs

`核心/OS/Client/Desktop/ui/current-work.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 chat-column.mjs、companion.mjs、conversation.mjs、program-agent-overlay.mjs、work-transcript.mjs

```text
48.4　共用动效 paintWorkLines · animateUI　{kind:'fast',key:'tool-row'} · [{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}]　共用动效入口
```

## daily-conversation.mjs

`核心/OS/Client/Desktop/ui/daily-conversation.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
34.12　中断与停绘 reset · win.cancelAnimationFrame　frame　需检查引用处或主题
68.59　逐帧调度 schedule · win.requestAnimationFrame　sample · 帧调度，可能只做布局　需检查引用处或主题
```

## desktop-shell.css

`核心/OS/Client/Desktop/ui/desktop-shell.css`

产品与共享层 · 原登记实现 box.topbar-glass

```text
15.245　样式动画 body #link-quiet　animation · quiet-in 1.4s var(--ease) both　同段样式含降动效条件
17.1　关键帧 quiet-in　opacity, letter-spacing · from　同段样式含降动效条件
43.89　时间与曲线令牌 --ease　--ease · cubic-bezier(.2,.8,.2,1)　同段样式含降动效条件
43.122　时间与曲线令牌 --t1　--t1 · 160ms　同段样式含降动效条件
43.134　时间与曲线令牌 --t2　--t2 · 240ms　同段样式含降动效条件
43.146　时间与曲线令牌 --t3　--t3 · 360ms　同段样式含降动效条件
53.344　样式过渡 #desktop-dock button　transition · color var(--t1) var(--ease),background-color var(--t1) var(--ease),box-shadow var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
79.1　关键帧 home-rise　opacity, transform · from　同段样式含降动效条件
80.1　关键帧 pulse-dot　opacity · 50%　同段样式含降动效条件
86.453　样式过渡 body #screen #conversation #emergence　transition · opacity var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
88.259　样式过渡 body :is(#eyra-trigger,.role-trigger)　transition · opacity var(--t1) var(--ease)　同段样式含降动效条件
122.312　样式动画 body #conversation-content　animation · home-rise var(--t2) var(--ease) both　同段样式含降动效条件
127.453　样式过渡 body #screen #conversation :is(#answer-stage,.team-voice)　transition · opacity var(--t2) var(--ease),transform var(--t2) var(--ease),display var(--t2) var(--ease) allow-discrete　同段样式含降动效条件
128.19　入场初态 body #screen #conversation :is(#answer-stage,.team-voice)　opacity 0, transform translateY(8px)　同段样式含降动效条件
139.225　样式过渡 body #bottom-bar　transition · opacity var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
141.329　样式过渡 body #composer,body.composer-open #composer　transition · border-color var(--t1) var(--ease),box-shadow var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
141.409　样式动画 body #composer,body.composer-open #composer　animation · composer-in var(--t2) var(--ease) both　同段样式含降动效条件
144.1　关键帧 composer-in　opacity, transform · from　同段样式含降动效条件
151.170　样式过渡 body #composer .composer-actions #stop　transition · background-color var(--t1) var(--ease),transform var(--t1) var(--ease)　同段样式含降动效条件
156.95　样式过渡 body .send-recovery　transition · opacity var(--t2) var(--ease),translate var(--t2) var(--ease),display var(--t2) allow-discrete　同段样式含降动效条件
162.19　入场初态 body .send-recovery:not([hidden])　opacity 0, translate 0 6px　同段样式含降动效条件
169.66　样式过渡 body[data-eyra-dragging=true] #screen #conversation #emergence　transition · none!important　此处停用或暂停
196.103　样式动画 .activity-orbit　animation · orbit-in var(--t3) var(--ease) both　同段样式含降动效条件
196.150　样式过渡 .activity-orbit　transition · opacity var(--t3) var(--ease)　同段样式含降动效条件
201.1　关键帧 orbit-in　opacity, transform · from　同段样式含降动效条件
202.275　样式过渡 .orbit-trigger　transition · transform var(--t1) var(--ease)　同段样式含降动效条件
208.304　样式过渡 .orbit-trigger::before　transition · background var(--t3) var(--ease)　同段样式含降动效条件
209.179　样式动画 .activity-orbit[data-active=true] .orbit-trigger::after　animation · orbit-spin 2.8s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
210.1　关键帧 orbit-spin　transform · to　同段样式含降动效条件
211.290　样式过渡 .orbit-summary　transition · color var(--t1) var(--ease)　同段样式含降动效条件
216.471　样式过渡 .orbit-peek　transition · opacity var(--t1) var(--ease),transform var(--t1) var(--ease),visibility var(--t1) var(--ease)　同段样式含降动效条件
230.308　样式过渡 body #onboarding .settings-tabs button　transition · background-color var(--t1) var(--ease),color var(--t1) var(--ease)　同段样式含降动效条件
240.263　样式过渡 body #onboarding :is(input:not([type=checkbox]):not([type=color]):not([type=range]),select,textarea)　transition · border-color var(--t1) var(--ease),box-shadow var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
280.223　样式过渡 body :is(.thought-line,.tool-line)　transition · background-color var(--t1) var(--ease)　同段样式含降动效条件
289.73　样式动画 body .history-entry[data-state=running] .tool-dot　animation · pulse-dot 1.4s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
316.22　时间与曲线令牌 --t1　--t1 · 0ms　选择条件含降动效
316.32　时间与曲线令牌 --t2　--t2 · 0ms　选择条件含降动效
316.42　时间与曲线令牌 --t3　--t3 · 0ms　选择条件含降动效
317.281　样式过渡 body.reduce-motion :is(#emergence,.orbit-peek,:is(#eyra-trigger,.role-trigger),.halo-edge,.tool-dot,.plan-dot,.activity-orbit,#link-quiet),body.…　transition · none!important　此处停用或暂停
317.307　样式动画 body.reduce-motion :is(#emergence,.orbit-peek,:is(#eyra-trigger,.role-trigger),.halo-edge,.tool-dot,.plan-dot,.activity-orbit,#link-quiet),body.…　animation · none!important　此处停用或暂停
318.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
318.48　时间与曲线令牌 --t1　--t1 · 0ms　选择条件含降动效
318.58　时间与曲线令牌 --t2　--t2 · 0ms　选择条件含降动效
318.68　时间与曲线令牌 --t3　--t3 · 0ms　选择条件含降动效
318.318　样式过渡 body :is(#emergence,.orbit-peek,:is(#eyra-trigger,.role-trigger),.halo-edge,.tool-dot,.plan-dot,.activity-orbit,#link-quiet),body :is(.orbit-tri…　transition · none!important　此处停用或暂停
318.344　样式动画 body :is(#emergence,.orbit-peek,:is(#eyra-trigger,.role-trigger),.halo-edge,.tool-dot,.plan-dot,.activity-orbit,#link-quiet),body :is(.orbit-tri…　animation · none!important　此处停用或暂停
345.194　样式过渡 body #system-bubble　transition · color var(--t1) var(--ease),background-color var(--t1) var(--ease)　同段样式含降动效条件
362.231　样式过渡 body #system-popover .system-heading .system-close　transition · background-color 140ms ease,color 140ms ease　同段样式含降动效条件
366.192　样式过渡 body #system-popover .system-clear　transition · background-color var(--t1) var(--ease),color var(--t1) var(--ease)　同段样式含降动效条件
369.173　样式过渡 body #system-popover .system-entry　transition · background-color var(--t1) var(--ease),box-shadow var(--t1) var(--ease),opacity var(--t2) var(--ease),transform var(--t2) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
379.257　样式过渡 body #system-popover .system-dismiss　transition · background-color 140ms ease,color 140ms ease,opacity 140ms ease　同段样式含降动效条件
433.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
454.224　样式过渡 body :is(#composer,.gv-composer,.agent-sidebar .agent-conversation-composer)::after　transition · background-color var(--t1) var(--ease),box-shadow var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
461.205　样式过渡 body #composer .composer-actions button　transition · color var(--t1) var(--ease),background-color var(--t1) var(--ease),box-shadow var(--t1) var(--ease),opacity var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
465.250　样式过渡 body #composer.has-text #send, body #composer:has(#composer-attachments:not([hidden])) #send　transition · color var(--t1) var(--ease),background-color var(--t1) var(--ease),box-shadow var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
473.456　样式过渡 body #composer .paste-block　transition · box-shadow var(--t1) var(--ease),background-color var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
473.540　样式动画 body #composer .paste-block　animation · paste-in var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
476.72　样式动画 body #composer .paste-block[data-state=leaving]　animation · paste-out var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
481.79　样式动画 body #composer .paste-block details[open] .paste-body　animation · paste-open var(--t3) var(--ease) both　同段样式含降动效条件
482.1　关键帧 paste-open　opacity, transform · from　同段样式含降动效条件
492.199　样式过渡 body #composer .paste-chevron　transition · transform var(--t2) var(--ease),opacity var(--t1)　同段样式含降动效条件
501.243　样式过渡 body #composer .paste-block .paste-remove　transition · background-color var(--t1),color var(--t1),transform var(--t2) var(--ease)　同段样式含降动效条件
509.209　样式过渡 body #composer .paste-ink .paste-token　transition · background-color var(--t1),box-shadow var(--t1)　同段样式含降动效条件　绘制变化，复核长帧
510.52　样式动画 body #composer .paste-ink .paste-token[data-new]　animation · paste-token-in 420ms var(--ease) both　同段样式含降动效条件
514.500　样式过渡 body #composer .composer-attachment　transition · box-shadow var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
514.545　样式动画 body #composer .composer-attachment　animation · paste-in var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
522.253　样式过渡 body #composer .composer-attachment .attachment-remove　transition · background-color var(--t1),color var(--t1),transform var(--t2) var(--ease)　同段样式含降动效条件
526.1　关键帧 paste-in　opacity, transform · from　同段样式含降动效条件
527.1　关键帧 paste-out　opacity, transform · to　同段样式含降动效条件
528.1　关键帧 paste-sheen　transform · to　同段样式含降动效条件
529.1　关键帧 paste-token-in　background-color, box-shadow · from　同段样式含降动效条件　绘制变化，复核长帧
538.183　样式动画 body #control-state-box　animation · link-state-in .32s cubic-bezier(.2,.8,.2,1) both　同段样式含降动效条件
540.171　样式动画 body #control-state-box .link-state-mark　animation · link-state-breathe 2.4s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
541.61　样式动画 body #control-state-box[data-tone=error] .link-state-mark　animation · none　此处停用或暂停
547.97　样式动画 body.reduce-motion #control-state-box, body.reduce-motion #control-state-box .link-state-mark　animation · none　此处停用或暂停
551.238　样式动画 body #composer #input-caret　animation · caret-idle 1.2s steps(1,end) 5　同段样式含降动效条件
553.39　样式动画 body #composer #message:not(:focus)　animation · none　此处停用或暂停
554.1　关键帧 caret-idle　opacity · 50%　同段样式含降动效条件
555.45　样式动画 body.reduce-motion #composer #input-caret　animation · none　此处停用或暂停
566.30　样式动画 body #bottom-bar #composer　animation · none　此处停用或暂停
566.46　样式过渡 body #bottom-bar #composer　transition · opacity var(--t2) var(--ease),transform var(--t2) var(--ease),display var(--t2) allow-discrete　同段样式含降动效条件
569.57　样式过渡 body #bottom-bar #composer:not([hidden]):focus-within　transition-duration · 0s　此处停用或暂停
570.19　入场初态 body #bottom-bar #composer:not([hidden]):not(:focus-within)　opacity 0, transform translateY(14px)　同段样式含降动效条件
573.23　样式过渡 body #status-anchor　transition · transform var(--t3) var(--ease),opacity var(--t2) var(--ease)　同段样式含降动效条件
575.208　样式过渡 body :is(#presence-avatar,.role-instrument-avatar)　transition · opacity var(--t3) var(--ease),transform var(--t3) var(--ease)　同段样式含降动效条件
581.56　样式过渡 body #composer .composer-actions #add-attachment svg　transition · rotate 220ms cubic-bezier(.2,.8,.2,1)　同段样式含降动效条件
588.3　样式过渡 body #composer .composer-actions .composer-menu .composer-menu-item　transition · opacity 150ms ease calc((2 - var(--i)) * 25ms), translate 180ms cubic-bezier(.4,0,.6,1) calc((2 - var(--i)) * 25ms), scale 180ms cubic-bezier(.4,0,.6,1) calc((2 - var…　同段样式含降动效条件
590.3　样式过渡 body #composer .composer-menu[data-state=open] .composer-menu-item　transition · opacity 170ms ease calc(var(--i) * 45ms), translate 280ms cubic-bezier(.2,.9,.25,1.12) calc(var(--i) * 45ms), scale 280ms cubic-bezier(.2,.9,.25,1.12) calc(var(--i) *…　同段样式含降动效条件
591.213　样式过渡 body #composer .composer-menu-icon　transition · box-shadow 140ms ease,background-color 140ms ease　同段样式含降动效条件　绘制变化，复核长帧
596.135　样式过渡 body.reduce-motion #composer .composer-menu .composer-menu-item, body.reduce-motion #composer .composer-actions #add-attachment svg　transition · none!important　此处停用或暂停
597.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
597.149　样式过渡 body #composer .composer-menu .composer-menu-item, body #composer .composer-actions #add-attachment svg　transition · none!important　此处停用或暂停
```

## desktop-shell.mjs

`核心/OS/Client/Desktop/ui/desktop-shell.mjs`

产品与共享层 · 原登记消费 ui.chat-stream · 直接引用 app.mjs

```text
18.13　动效偏好 playHomeFirework · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
42.19　共用动效 animate · animateUI　{easing:'cubic-bezier(.18,.7,.32,1)',fill:'both',...options} · frames　共用动效入口
90.58　逐帧调度 schedule · win.requestAnimationFrame　flush · 帧调度，可能只做布局　同文件含动效偏好线索
99.19　中断与停绘 close · win.cancelAnimationFrame　frame　同文件含动效偏好线索
129.28　动效偏好 reducedMotion · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
131.20　动效偏好 setupDesktopShell · motion.observeMotion　系统或程序动效偏好　同文件含动效偏好线索
```

## extension-rail.mjs

`核心/OS/Client/Desktop/ui/extension-rail.mjs`

产品与共享层 · 原清单未列入

```text
12.1　动效偏好 setupMotion　系统或程序动效偏好　同文件含动效偏好线索
```

## extensions.css

`核心/OS/Client/Desktop/ui/extensions.css`

产品与共享层 · 原清单未列入

```text
26.253　样式过渡 .extension-orb　transition · transform .2s ease,background .2s ease　同段样式含降动效条件
27.500　样式动画 .extension-orb .orb-flow　animation · orb-orbit 8s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
27.617　样式动画 .extension-orb .orb-heart　animation · orb-heartbeat 2.8s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
27.712　样式动画 .extension-orb[data-state=running] .orb-flow　animation-duration · 2.7s　同段样式含降动效条件
27.782　样式动画 .extension-orb[data-state=running] .orb-heart　animation-duration · 1.6s　同段样式含降动效条件
27.929　样式动画 .extension-orb:not([data-state=running]):not([data-state=queued]):not([data-state=waiting_user]) :is(.orb-flow,.orb-heart)　animation · none　此处停用或暂停
27.1000　样式动画 .extension-orb[data-role=project] .orb-flow　animation-direction · reverse　同段样式含降动效条件
28.1　关键帧 orb-orbit　transform · to　同段样式含降动效条件
28.51　关键帧 orb-heartbeat　transform, opacity · 0%,58%,100% → 12% → 24% → 34%　同段样式含降动效条件
29.28　样式动画 body[data-visible=false] *　animation-play-state · paused!important　此处停用或暂停
29.66　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
29.106　样式动画 *　animation · none!important　此处停用或暂停
29.131　样式过渡 *　transition · none!important　此处停用或暂停
```

## forms.css

`核心/OS/Client/Desktop/ui/forms.css`

产品与共享层 · 原登记消费 token.glass

```text
71.35　样式动画 body .chat-entry.fresh.user > *　animation · chat-in var(--t2) var(--ease) both　同段样式含降动效条件
72.1　关键帧 chat-in　opacity, transform · from　同段样式含降动效条件
83.107　样式过渡 body:is([data-form=chat],[data-form=work]) #screen #conversation :is(#answer-stage,.team-voice)[hidden]　transition · none!important　此处停用或暂停
85.82　样式过渡 body:is([data-form=chat],[data-form=work]) #screen #conversation #answer-stage　transition · none!important　此处停用或暂停
98.225　样式动画 body.reduce-motion :is(.chat-entry.fresh > *,.chat-entry.fresh .chat-main,.chat-entry.fresh .chat-avatar,:is(#eyra-trigger,.role-trigger).receiv…　animation · none!important　此处停用或暂停
107.2　样式动画 body .typing > :is(p,h1,h2,h3,h4,blockquote):last-child::after, body .typing > [data-content-schema="aieyra.content.quote/1"]:last-child > block…　animation · type-glow 900ms ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
109.1　关键帧 type-glow　opacity · 50%　同段样式含降动效条件
119.296　样式过渡 body :is(#stage,.team-exec) .stage-pane　transition · flex-grow 340ms var(--ease),opacity 260ms ease,translate 340ms var(--ease)　同段样式含降动效条件
128.132　样式动画 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-state::before　animation · stage-pulse 1.4s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
131.1　关键帧 stage-pulse　opacity · 50%　同段样式含降动效条件
154.132　样式过渡 body #dynamic-menu .orbit-summary　transition · opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
170.254　样式过渡 body .plan-ball　transition · transform var(--t1) var(--ease)　同段样式含降动效条件
175.160　样式过渡 body .plan-arc　transition · stroke-dasharray 640ms var(--ease)　同段样式含降动效条件
179.53　样式动画 body .rail-orb[data-active=true] .plan-glyph path　animation · plan-scan 2.4s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
180.52　样式动画 body .rail-orb[data-active=true] .plan-glyph .l2　animation-delay · .32s　同段样式含降动效条件
181.52　样式动画 body .rail-orb[data-active=true] .plan-glyph .l3　animation-delay · .64s　同段样式含降动效条件
182.1　关键帧 plan-scan　opacity, stroke · 0%,60%,100% → 22%　同段样式含降动效条件
185.204　样式过渡 body .plan-pill　transition · opacity 260ms ease,translate 300ms var(--ease),max-width 360ms var(--ease),padding 360ms var(--ease)　同段样式含降动效条件　布局变化，复核重排与命中
188.110　样式过渡 body .plan-line　transition · translate 380ms var(--ease),opacity 300ms ease　同段样式含降动效条件
198.33　样式动画 body .rail-orb.pop .plan-ball　animation · plan-pop 460ms cubic-bezier(.34,1.56,.64,1)　同段样式含降动效条件
199.40　样式动画 body .rail-orb.pop .plan-ball::after　animation · plan-ripple 560ms ease-out　同段样式含降动效条件
200.1　关键帧 plan-pop　scale · 0% → 34% → 100%　同段样式含降动效条件
201.1　关键帧 plan-ripple　opacity, box-shadow · 0% → 100%　同段样式含降动效条件　绘制变化，复核长帧
206.37　样式动画 body .rail-orb.pop .plan-sparks i　animation · plan-spark 520ms ease-out　同段样式含降动效条件
207.1　关键帧 plan-spark　opacity, transform · 0% → 100%　同段样式含降动效条件
209.551　样式过渡 body #plan-pop　transition · opacity 200ms ease,translate 260ms var(--ease),display 260ms allow-discrete　同段样式含降动效条件
215.19　入场初态 body #plan-pop　opacity 0, translate 0 -8px　同段样式含降动效条件
237.602　样式过渡 body[data-form=folded][data-eyra-placement] #screen #conversation #emergence　transition · opacity var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
238.183　样式过渡 body[data-form=folded] #screen .presence-header　transition · translate var(--t3) var(--ease)　同段样式含降动效条件
277.2　样式过渡 body .hx .chat-entry　transition · background-color 160ms ease,box-shadow 160ms ease　同段样式含降动效条件　绘制变化，复核长帧
298.164　样式过渡 body .hx-entry .chat-name time, body .hx-step time　transition · opacity var(--t1) ease,color var(--t1) ease　同段样式含降动效条件
318.336　样式过渡 body .hx-latest　transition · opacity 200ms ease,translate 240ms var(--ease),display 240ms allow-discrete　同段样式含降动效条件
319.19　入场初态 body .hx-latest　opacity 0, translate 0 8px　同段样式含降动效条件
340.42　样式动画 body .chat-entry.fresh.eyra .chat-main　animation · none　此处停用或暂停
342.44　样式动画 body .chat-entry.fresh.eyra .chat-avatar　animation · none　此处停用或暂停
344.68　平滑滚动 body:is([data-form=chat],[data-form=work]) #screen #conversation　scroll-behavior · smooth　同段样式含降动效条件
362.59　样式动画 body .rail-orb.done :is(.plan-line:not(.out),.plan-arc)　animation · plan-done 1.8s linear　同段样式含降动效条件
363.1　关键帧 plan-done　opacity · 0% → 12% → 24% → 33% → 41% → 47% → 53% → 60% → 68% → 79% → 100%　同段样式含降动效条件
364.63　样式动画 body.reduce-motion .rail-orb.done :is(.plan-line,.plan-arc)　animation · none　此处停用或暂停
368.390　样式过渡 body[data-form=folded] #strip-hide:not([hidden])　transition · opacity 180ms ease,translate 220ms var(--ease)　同段样式含降动效条件
373.171　样式过渡 body.strip-dismissed[data-form=folded] #screen #conversation :is(:is(#answer-stage,.team-voice))　transition · opacity 240ms ease,translate 300ms var(--ease)　同段样式含降动效条件
386.293　样式过渡 body #document-viewer .document-heading .usage-range-tabs button　transition · background-color 140ms ease,color 140ms ease　同段样式含降动效条件
428.177　样式过渡 body #document-content .usage-bar　transition · background-color 110ms ease　同段样式含降动效条件
433.532　样式过渡 body #document-content .usage-follow-tip　transition · transform 55ms linear　同段样式含降动效条件
483.112　样式过渡 body[data-form=folded][data-eyra-placement] #screen .presence-header　transition · translate var(--t3) var(--ease)　同段样式含降动效条件
486.152　样式过渡 body.composer-open[data-form=folded] #screen #conversation :is(:is(#answer-stage,.team-voice))　transition · opacity 240ms ease　同段样式含降动效条件
497.240　样式过渡 body .artifact-chip　transition · background-color var(--t1) var(--ease),box-shadow var(--t1) var(--ease),opacity var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
504.155　样式过渡 body .artifact-chip .artifact-reveal　transition · opacity var(--t1) var(--ease),background-color var(--t1) var(--ease)　同段样式含降动效条件
510.39　样式动画 body #voice-artifacts:not([hidden])　animation · artifacts-in 360ms var(--ease) both　同段样式含降动效条件
512.1　关键帧 artifacts-in　opacity, transform · from → to　同段样式含降动效条件
526.582　样式过渡 body #report-pop　transition · opacity 200ms ease,translate 260ms var(--ease),display 260ms allow-discrete　同段样式含降动效条件
527.19　入场初态 body #report-pop　opacity 0, translate 0 -8px　同段样式含降动效条件
591.173　样式过渡 body .hx-turn .hx-process-line　transition · background-color 140ms ease　同段样式含降动效条件
593.173　样式过渡 body .hx-process-line::before　transition · transform var(--t1) var(--ease)　同段样式含降动效条件
601.108　样式动画 body .hx .chat-avatar,body .hx .chat-avatar::before,body .hx .chat-avatar::after,body .hx .chat-avatar *　animation · none!important　此处停用或暂停
604.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
604.69　样式过渡 body .hx-process-line::before　transition · none　此处停用或暂停
605.45　样式过渡 body.reduce-motion .hx-process-line::before　transition · none　此处停用或暂停
608.241　样式过渡 .context-load-more　transition · background var(--t1),color var(--t1)　同段样式含降动效条件
618.229　样式过渡 body .role-instrument-glyph　transition · opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
665.57　样式动画 body .chat-send-status[data-delivery=pending]　animation · chat-send-stall 200ms ease-out 1200ms forwards　同段样式含降动效条件
666.1　关键帧 chat-send-stall　opacity · to　同段样式含降动效条件
668.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
672.202　样式过渡 body #panel > .hx-search .hx-search-input　transition · width var(--ui-move,240ms) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease),padding var(--ui-move,240ms) var(--ui-ease),background-color var(--ui-fast) var(--ui-e…　同段样式含降动效条件　布局变化，复核重排与命中
686.2　样式过渡 body button.hx-hit　transition · background-color 170ms var(--ui-ease),box-shadow 170ms var(--ui-ease),transform 140ms var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
706.59　样式过渡 body.reduce-motion #panel > .hx-search .hx-search-input　transition · none　此处停用或暂停
710.356　样式动画 body #panel .hx-page-strip:not([hidden])　animation · hx-reveal 160ms var(--ui-ease)　同段样式含降动效条件
717.1　关键帧 hx-reveal　opacity, translate · from → to　同段样式含降动效条件
719.466　样式过渡 body #panel button:is(.hx-page-toggle,.hx-search-toggle,.hx-latest)　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),scale 130ms var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
725.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
725.68　样式动画 .hx-page-strip:not([hidden])　animation · none　此处停用或暂停
734.155　样式过渡 .hx-selection button,.hx-edit footer button　transition · background-color var(--ui-fast),scale var(--ui-fast)　同段样式含降动效条件
744.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
744.83　样式过渡 .hx-selection button,.hx-edit footer button　transition · none　此处停用或暂停
```

## glass-color.mjs

`核心/OS/Client/Desktop/ui/glass-color.mjs`

产品与共享层 · 原登记实现 ctrl.color-picker · 直接引用 library-preview.mjs、look.mjs

```text
72.56　逐帧调度 schedule · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
90.96　中断与停绘 release · win.cancelAnimationFrame　frame　需检查引用处或主题
```

## glass-select.mjs

`核心/OS/Client/Desktop/ui/glass-select.mjs`

产品与共享层 · 原登记实现 ctrl.glass-select · 直接引用 library-preview.mjs、contacts.mjs、app.mjs、computer.mjs、settings-controller.mjs

```text
51.5　动效偏好 close · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
238.39　逐帧调度 schedule · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
255.71　中断与停绘 stopTracking · win.cancelAnimationFrame　frame　同文件含动效偏好线索
266.3　逐帧调度 show · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
```

## glide.mjs

`核心/OS/Client/Desktop/ui/glide.mjs`

产品与共享层 · 原登记实现 motion.hover-glide · 直接引用 library-preview.mjs、composer-mention.mjs、groups.mjs、image-gallery.mjs、contacts.mjs

```text
18.31　中断与停绘 cancelFrame · view().cancelAnimationFrame　id　同文件含动效偏好线索
19.25　逐帧调度 requestFrame · view().requestAnimationFrame　fn · 帧调度，可能只做布局　同文件含动效偏好线索
24.29　动效偏好 place · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
```

## image-crop.css

`核心/OS/Client/Desktop/ui/image-crop.css`

产品与共享层 · 原清单未列入

```text
17.209　样式过渡 .image-crop input[type=range]::-webkit-slider-thumb　transition · transform var(--t1) var(--ease)　需检查引用处或主题
```

## image-gallery.css

`核心/OS/Client/Desktop/ui/image-gallery.css`

产品与共享层 · 原登记消费 token.glass

```text
14.174　样式过渡 .image-album　transition · translate var(--ui-move) var(--ui-ease)　同段样式含降动效条件
20.210　样式过渡 .al-icon　transition · color var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),scale var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
30.169　样式过渡 .al-art　transition · box-shadow var(--ui-fast) var(--ui-ease),scale var(--ui-enter) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
31.77　样式过渡 .al-art img　transition · opacity var(--ui-enter) var(--ui-ease),scale var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
37.272　样式过渡 .al-check　transition · opacity var(--ui-fast) var(--ui-ease),scale var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
53.252　样式动画 .al-select　animation · al-rise var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
56.197　样式过渡 .al-act　transition · background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
61.1　关键帧 al-rise　opacity, translate · from → to　同段样式含降动效条件
69.400　样式动画 .image-viewer[open]　animation · gallery-enter var(--t2,240ms) var(--ease,ease)　同段样式含降动效条件
70.1　关键帧 gallery-enter　opacity, transform · from → to　同段样式含降动效条件
73.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
73.94　样式动画 .al-art,.al-art img,.al-check,.al-select,.image-viewer　animation · none!important　此处停用或暂停
73.119　样式过渡 .al-art,.al-art img,.al-check,.al-select,.image-viewer　transition · none!important　此处停用或暂停
74.80　样式动画 body.reduce-motion :is(.al-art,.al-art img,.al-check,.al-select,.image-viewer)　animation · none!important　此处停用或暂停
74.105　样式过渡 body.reduce-motion :is(.al-art,.al-art img,.al-check,.al-select,.image-viewer)　transition · none!important　此处停用或暂停
95.33　样式过渡 body.reduce-motion .image-album　transition · none　此处停用或暂停
96.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
96.52　样式过渡 .image-album　transition · none　此处停用或暂停
```

## image-gallery.mjs

`核心/OS/Client/Desktop/ui/image-gallery.mjs`

产品与共享层 · 原登记消费 token.motion、motion.hover-glide · 直接引用 app.mjs

```text
66.3　共用动效 setOpen · moveWorkspace　工作区换位　共用动效入口
74.127　动效偏好 setOpen · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
75.11　逐帧调度 setOpen · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
157.3　共用动效 enter · animateUI　{kind:'enter',key:'enter'} · [{opacity:0,translate:(id?18:-18)+'px 0'},{opacity:1,translate:'0 0'}]　共用动效入口
216.23　共用动效 openMenu · animateUI　{kind:'fast',key:'pop'} · [{opacity:0,scale:.97},{opacity:1,scale:1}]　共用动效入口
```

## motion.mjs

`核心/OS/Client/Desktop/ui/motion.mjs`

产品与共享层 · 原登记实现 token.motion · 直接引用 library-preview.mjs、motion-samples.mjs、app-shell.mjs、ask-user.mjs、brief-projection.mjs 等 49 处

```text
30.14　动效偏好 setupMotion · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
34.14　动效偏好 update · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
50.57　动效偏好 observeMotion · setupMotion　系统或程序动效偏好　同文件含动效偏好线索
54.2　动效偏好 bindSurfaceVisibility · setupMotion　系统或程序动效偏好　同文件含动效偏好线索
62.38　动效偏好 animateUI · setupMotion　系统或程序动效偏好　同文件含动效偏好线索
64.53　动效偏好 animateUI · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
78.18　浏览器动画 animateUI · node.animate　{duration:motionDuration(node,kind),easing:MOTION.ease,...options} · keyframes　同文件含动效偏好线索
89.2　共用动效 setNavigationLabel · animateUI　{key:'navigation-label'} · [{opacity:.45,translate:'0 2px'},{opacity:1,translate:'0 0'}]　共用动效入口
105.26　中断与停绘 moveWorkspace · cancelMotion　node　同文件含动效偏好线索
107.6　动效偏好 moveWorkspace · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
114.19　共用动效 moveWorkspace · animateUI　{kind:'move',key:'workspace-layout'} · [{transformOrigin:'0 0',transform: ${base} translate(${dx}px,${dy}px) },{transformOrigin:'0 0',…　共用动效入口
```

## paste-blocks.mjs

`核心/OS/Client/Desktop/ui/paste-blocks.mjs`

产品与共享层 · 原登记实现 ctrl.paste-chip · 直接引用 send-queue.mjs、app.mjs

```text
148.39　逐帧调度 schedule · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
198.9　动效偏好 leave · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
262.17　中断与停绘 dispose · cancelAnimationFrame　frame　同文件含动效偏好线索
```

## popup-frame.mjs

`核心/OS/Client/Desktop/ui/popup-frame.mjs`

产品与共享层 · 原清单未列入 · 直接引用 surface-menu.mjs、tooltip-window.mjs

```text
6.23　中断与停绘 finish · cancelAnimationFrame　frame　需检查引用处或主题
15.9　逐帧调度 afterPopupLayout · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
15.42　逐帧调度 afterPopupLayout · requestAnimationFrame　finish · 帧调度，可能只做布局　需检查引用处或主题
17.44　中断与停绘 afterPopupLayout · cancelAnimationFrame　frame　需检查引用处或主题
```

## presence.mjs

`核心/OS/Client/Desktop/ui/presence.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 companion.mjs

```text
33.74　共用动效 paint · animateUI　{kind:'fast'} · [{opacity:0},{opacity:1}]　共用动效入口
```

## preview-card.mjs

`核心/OS/Client/Desktop/ui/preview-card.mjs`

产品与共享层 · 原清单未列入 · 直接引用 tip-window.cjs、tooltip-window.mjs、tooltip.mjs

```text
31.17　画布入口 renderPreviewCard · doc.createElement　创建画布　需检查引用处或主题
32.12　画布入口 renderPreviewCard · canvas.getContext　'2d'　需检查引用处或主题
```

## program-agent-overlay.mjs

`核心/OS/Client/Desktop/ui/program-agent-overlay.mjs`

产品与共享层 · 原登记消费 id.role-ring、id.empty-chat、ui.chat-stream · 直接引用 folded-overlay.mjs

```text
301.19　中断与停绘 layoutComposer · doc.defaultView.cancelAnimationFrame　layoutFrame　同文件含动效偏好线索
302.15　逐帧调度 layoutComposer · doc.defaultView.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
386.497　中断与停绘 close · doc.defaultView.cancelAnimationFrame　layoutFrame　同文件含动效偏好线索
```

## program-agent-surface.mjs

`核心/OS/Client/Desktop/ui/program-agent-surface.mjs`

产品与共享层 · 原清单未列入 · 直接引用 program-agent-window.mjs、session-status.mjs、app.mjs

```text
499.63　动效偏好 visual · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## program-agents.css

`核心/OS/Client/Desktop/ui/program-agents.css`

产品与共享层 · 原登记消费 token.glass

```text
12.35　样式动画 [data-agent-working=true] > svg　animation · program-agent-breathe 1.8s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
15.1　关键帧 program-agent-breathe　opacity, transform · 0%,100% → 50%　同段样式含降动效条件
16.50　样式动画 .reduce-motion [data-agent-working=true] > svg　animation · none　此处停用或暂停
17.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
17.75　样式动画 [data-agent-working=true] > svg　animation · none　此处停用或暂停
21.67　样式过渡 :is(#desktop-dock button,.module-mark[data-program-icon]) > svg　transition · opacity var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
22.244　样式过渡 :is(#desktop-dock button,.module-mark[data-program-icon]) > .dock-agent　transition · opacity var(--ui-enter) var(--ui-ease),scale var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
24.84　样式动画 :is(#desktop-dock button,.module-mark[data-program-icon])[data-agent-face] > svg　animation · none　此处停用或暂停
26.99　样式过渡 .reduce-motion :is(#desktop-dock button,.module-mark[data-program-icon]) > :is(svg,.dock-agent)　transition · none　此处停用或暂停
27.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
27.124　样式过渡 :is(#desktop-dock button,.module-mark[data-program-icon]) > :is(svg,.dock-agent)　transition · none　此处停用或暂停
30.74　样式过渡 #session-indicators[data-unconfigured=true] #model-display　transition · none　此处停用或暂停
```

## program-menu.css

`核心/OS/Client/Desktop/ui/program-menu.css`

产品与共享层 · 原登记消费 token.glass · 直接引用 browser-guard.html

```text
11.28　样式过渡 .program-menu::before　transition · clip-path var(--ui-enter,240ms) var(--ui-ease,ease)　同段样式含降动效条件　绘制变化，复核长帧
22.38　样式过渡 .program-icon-image　transition · transform var(--ui-fast,160ms) var(--ui-ease,ease)　同段样式含降动效条件
27.53　样式过渡 .program-icon-button::after　transition · transform var(--ui-enter,240ms) var(--ui-ease,ease),opacity var(--ui-fast,160ms) var(--ui-ease,ease)　同段样式含降动效条件
40.12　样式过渡 .program-menu>.program-readout　transition · opacity var(--ui-fast,160ms) var(--ui-ease,ease)　同段样式含降动效条件
42.57　样式过渡 .program-menu[data-expanded]>.program-readout　transition-delay · 0s　同段样式含降动效条件
47.2　样式过渡 .program-menu-panel　transition · clip-path var(--ui-enter,240ms) var(--ui-ease,ease),visibility 0s var(--ui-enter,240ms)　同段样式含降动效条件　绘制变化，复核长帧
49.108　样式过渡 .program-menu[data-expanded] .program-menu-panel　transition-delay · 0s　同段样式含降动效条件
62.157　样式过渡 .program-section::after　transition · opacity var(--ui-fast,160ms),transform var(--ui-fast,160ms)　同段样式含降动效条件
69.158　样式过渡 .reduce-motion .program-menu::before,.reduce-motion :is(.program-menu-panel,.program-icon-image,.program-readout),.reduce-motion .program-icon-b…　transition · none　此处停用或暂停
70.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
70.146　样式过渡 .program-menu::before,.program-menu-panel,.program-icon-image,.program-readout,.program-icon-button::after　transition · none　此处停用或暂停
```

## program-menu.mjs

`核心/OS/Client/Desktop/ui/program-menu.mjs`

产品与共享层 · 原清单未列入

```text
12.59　动效偏好 mountProgramStatus · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
24.14　浏览器动画 schedule · node.animate　{duration:180,easing:'ease-out'} · [{opacity:.35,translate:'0 3px'},{opacity:1,translate:'0 0'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
```

## reports.mjs

`核心/OS/Client/Desktop/ui/reports.mjs`

产品与共享层 · 原登记实现 fb.toast · 直接引用 companion.mjs、report-surface.mjs、app.mjs

```text
432.51　中断与停绘 finish · cancelAnimationFrame　frame　需检查引用处或主题
440.15　逐帧调度 onLoad · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
499.7　逐帧调度 open · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## reveal.mjs

`核心/OS/Client/Desktop/ui/reveal.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
47.47　逐帧调度 schedule · win.requestAnimationFrame　apply · 帧调度，可能只做布局　需检查引用处或主题
61.59　中断与停绘 close · win.cancelAnimationFrame　frame　需检查引用处或主题
```

## runtime-immune.mjs

`核心/OS/Client/Desktop/ui/runtime-immune.mjs`

产品与共享层 · 原登记实现 token.severity · 直接引用 library-preview.mjs、hub-window.mjs、reports.mjs、system-notices.mjs、app.mjs

```text
376.20　中断与停绘 stopSampling · win.cancelAnimationFrame　rafId　需检查引用处或主题
382.25　中断与停绘 cancelTransition · win.cancelAnimationFrame　switchFrame　需检查引用处或主题
383.24　中断与停绘 cancelTransition · win.cancelAnimationFrame　inputFrame　需检查引用处或主题
400.15　逐帧调度 afterRoute · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
403.16　逐帧调度 afterRoute · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
569.9　逐帧调度 sampleTick · win.requestAnimationFrame　sampleTick · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
575.9　逐帧调度 startBurst · win.requestAnimationFrame　sampleTick · 帧调度，可能只做布局　需检查引用处或主题
609.14　逐帧调度 onUse · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## scroll-edges.mjs

`核心/OS/Client/Desktop/ui/scroll-edges.mjs`

产品与共享层 · 原登记实现 motion.edge-trim · 直接引用 library-preview.mjs、conversation.mjs、prompts.mjs、reports.mjs、settings.mjs 等 7 处

```text
41.125　中断与停绘 retainNode · cancelMotion　node　同文件含动效偏好线索
44.22　动效偏好 retireNode · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
46.19　共用动效 retireNode · animateUI　{key:'retire',fill:'forwards'} · [{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-6px)'}]　共用动效入口
65.109　逐帧调度 schedule · win.requestAnimationFrame　flush · 帧调度，可能只做布局　同文件含动效偏好线索
66.62　逐帧调度 wake · win.requestAnimationFrame　flush · 帧调度，可能只做布局　同文件含动效偏好线索
72.34　逐帧调度 setupScrollEdges · win.requestAnimationFrame　flush · 帧调度，可能只做布局　同文件含动效偏好线索
100.101　中断与停绘 setupScrollEdges · win.cancelAnimationFrame　frame　同文件含动效偏好线索
```

## shell-workspace.mjs

`核心/OS/Client/Desktop/ui/shell-workspace.mjs`

产品与共享层 · 原登记实现 ctrl.pty-pill · 直接引用 companion.mjs、computer.mjs

```text
252.19　动效偏好 ensure · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
356.7　逐帧调度 ensure · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
464.14　逐帧调度 scheduleFit · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
469.37　中断与停绘 cancelFit · win.cancelAnimationFrame　fitFrame　同文件含动效偏好线索
901.7　逐帧调度 paintPtyPane · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
943.5　逐帧调度 setupShellWorkspace · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
958.5　逐帧调度 setupShellWorkspace · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
1065.18　动效偏好 update · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
1066.7　共用动效 update · animateUI　{duration:220,easing:'cubic-bezier(.2,.84,.24,1)',key:'shell-stage-enter'} · [{opacity:0,transform:'translateY(10px) scale(.985)'},{opacity:1,transform:'none'}]　共用动效入口
```

## stage.mjs

`核心/OS/Client/Desktop/ui/stage.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring · 直接引用 agent-view.mjs

```text
39.21　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
49.47　中断与停绘 cancelLayoutFrame · doc.defaultView.cancelAnimationFrame　layoutFrame　同文件含动效偏好线索
88.19　共用动效 leave · animateUI　{key:'leave'} · [{opacity:1,scale:'1'},{opacity:0,scale:'.97'}]　共用动效入口
179.97　中断与停绘 paint · cancelMotion　p.node　同文件含动效偏好线索
187.17　逐帧调度 paint · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
192.251　共用动效 paint · animateUI　{kind:'move',key:'layout'} · [{translate:dx+'px '+dy+'px'},{translate:'0 0'}]　共用动效入口
205.186　中断与停绘 close · doc.defaultView.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
209.74　逐帧调度 reflow · doc.defaultView.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
```

## subconscious.css

`核心/OS/Client/Desktop/ui/subconscious.css`

产品与共享层 · 原登记消费 token.glass

```text
17.356　样式动画 body .diary-ball　animation · diary-glow 3.6s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
17.404　样式过渡 body .diary-ball　transition · transform var(--t1) var(--ease)　同段样式含降动效条件
20.1　关键帧 diary-glow　box-shadow · 0%,100% → 50%　同段样式含降动效条件　绘制变化，复核长帧
22.415　样式过渡 body .diary-pill　transition · opacity 260ms ease,translate 300ms var(--ease),max-width 360ms var(--ease),padding 360ms var(--ease)　同段样式含降动效条件　布局变化，复核重排与命中
28.38　样式动画 body .diary-orb.arrive .diary-ball　animation · diary-arrive 900ms cubic-bezier(.34,1.56,.64,1),diary-glow 3.6s ease-in-out 900ms infinite　同段样式含降动效条件　循环，复核隐藏后停绘
29.1　关键帧 diary-arrive　scale, opacity, filter · 0% → 55% → 100%　同段样式含降动效条件　绘制变化，复核长帧
37.40　样式动画 body .diary-orb.dissolve .diary-ball　animation · diary-dissolve 900ms ease-out forwards　同段样式含降动效条件
38.41　样式过渡 body .diary-orb.dissolve .diary-glyph　transition · opacity 300ms ease　同段样式含降动效条件
39.43　样式动画 body .diary-orb.dissolve .diary-motes i　animation · diary-mote 900ms ease-out forwards　同段样式含降动效条件
40.1　关键帧 diary-dissolve　scale, opacity, filter · 0% → 100%　同段样式含降动效条件　绘制变化，复核长帧
41.1　关键帧 diary-mote　opacity, transform · 0% → 100%　同段样式含降动效条件
44.568　样式过渡 body #diary-pop　transition · opacity 220ms ease,translate 280ms var(--ease),display 280ms allow-discrete　同段样式含降动效条件
46.19　入场初态 body #diary-pop　opacity 0, translate 0 -8px　同段样式含降动效条件
78.247　样式动画 body.reduce-motion :is(#sub-orb,#diary-orb,#diary-pop), body.reduce-motion :is(#sub-orb,#diary-orb,#diary-pop) *, body.reduce-motion :is(#sub-or…　animation · none!important　此处停用或暂停
78.273　样式过渡 body.reduce-motion :is(#sub-orb,#diary-orb,#diary-pop), body.reduce-motion :is(#sub-orb,#diary-orb,#diary-pop) *, body.reduce-motion :is(#sub-or…　transition · none!important　此处停用或暂停
79.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
80.192　样式动画 body :is(#sub-orb,#diary-orb,#diary-pop), body :is(#sub-orb,#diary-orb,#diary-pop) *, body :is(#sub-orb,#diary-orb,#diary-pop) *::before, body :…　animation · none!important　此处停用或暂停
80.218　样式过渡 body :is(#sub-orb,#diary-orb,#diary-pop), body :is(#sub-orb,#diary-orb,#diary-pop) *, body :is(#sub-orb,#diary-orb,#diary-pop) *::before, body :…　transition · none!important　此处停用或暂停
```

## subconscious.mjs

`核心/OS/Client/Desktop/ui/subconscious.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
53.66　动效偏好 reduced · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
71.65　逐帧调度 scheduleLayout · win.requestAnimationFrame　layout · 帧调度，可能只做布局　同文件含动效偏好线索
120.18　中断与停绘 openDiary · win.cancelAnimationFrame　focusFrame　同文件含动效偏好线索
121.15　逐帧调度 openDiary · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
157.17　中断与停绘 close · win.cancelAnimationFrame　focusFrame　同文件含动效偏好线索
159.19　中断与停绘 close · win.cancelAnimationFrame　layoutFrame　同文件含动效偏好线索
```

## system-notices.mjs

`核心/OS/Client/Desktop/ui/system-notices.mjs`

产品与共享层 · 原登记实现 fb.immune-notices · 直接引用 library-preview.mjs、app-shell.mjs、browser.mjs、chat-column.mjs、chat-status.mjs 等 9 处

```text
162.36　共用动效 end · animateUI　{duration:190,easing:'cubic-bezier(.4,0,.6,1)',key:'notice-preview'} · [{opacity:1,transform:'translateX(-50%)'},{opacity:0,transform:'translate(-50%,4px)'}]　共用动效入口
164.11　中断与停绘 end · cancelMotion　node　同文件含动效偏好线索
241.3　样式动画 popover　animation · none　此处停用或暂停
290.37　中断与停绘 hide · cancelMotion　popover　同文件含动效偏好线索
291.168　共用动效 hide · animateUI　{kind:'fast',key:'notice-presence'} · [{opacity:from},{opacity:0}]　共用动效入口
400.101　中断与停绘 show · cancelMotion　popover　同文件含动效偏好线索
401.115　共用动效 show · animateUI　{kind:'fast',key:'notice-presence'} · [{opacity:from},{opacity:1}]　共用动效入口
516.58　样式过渡 row.node　transition-delay · (i*40)+'ms'　同文件含动效偏好线索
```

## system.css

`核心/OS/Client/Desktop/ui/system.css`

产品与共享层 · 原登记消费 token.glass

```text
21.21　样式动画 body .tv-title.in　animation · var(--thought-title-in,tv-title-in) var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
22.22　样式动画 body .tv-title.out　animation · var(--thought-title-out,tv-title-out) var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
23.1　关键帧 tv-title-in　opacity, transform, filter · from → to　同段样式含降动效条件　绘制变化，复核长帧
24.1　关键帧 tv-title-out　opacity, transform, filter · from → to　同段样式含降动效条件　绘制变化，复核长帧
26.197　样式动画 body .tv-title.idle　animation · tv-shimmer 2.6s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
27.26　样式动画 body .tv-title.idle.in　animation · var(--thought-title-in,tv-title-in) var(--ui-enter) var(--ui-ease) both,tv-shimmer 2.6s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
28.1　关键帧 tv-shimmer　background-position · from → to　同段样式含降动效条件
32.25　样式动画 body .tv-text .tv-new　animation · var(--thought-text-in,tv-emerge) var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
33.1　关键帧 tv-emerge　opacity, filter, transform · from → to　同段样式含降动效条件　绘制变化，复核长帧
34.45　样式动画 body.reduce-motion :is(.tv-title,.tv-new)　animation · none!important　此处停用或暂停
35.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
35.72　样式动画 body :is(.tv-title,.tv-new)　animation · none!important　此处停用或暂停
47.215　样式过渡 body #exit-ask button　transition · background var(--t1,160ms) ease,color var(--t1,160ms) ease　同段样式含降动效条件
59.122　样式动画 body .sub-orb[data-state=running] .sub-ring　animation · sub-spin 1.6s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
60.116　样式动画 body .sub-orb[data-waiting=true] .sub-ring　animation · sub-spin 1.6s linear infinite,sub-wait-white 1.6s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
61.1　关键帧 sub-wait-white　box-shadow · 0%,100% → 50%　同段样式含降动效条件　绘制变化，复核长帧
63.20　样式动画 body .diary-ball　animation · none　此处停用或暂停
64.38　样式动画 body .diary-orb.arrive .diary-ball　animation · diary-arrive 900ms cubic-bezier(.34,1.56,.64,1)　同段样式含降动效条件
181.117　样式过渡 body :is(#stage,.team-exec) .search-hit　transition · background-color 160ms ease　同段样式含降动效条件
208.227　样式过渡 body #desktop-dock #dock-situation　transition · max-width 420ms cubic-bezier(.2,.8,.2,1),margin-left 420ms cubic-bezier(.2,.8,.2,1),opacity 260ms ease　同段样式含降动效条件　布局变化，复核重排与命中
211.69　样式动画 body #desktop-dock #dock-link[data-alert=true] svg　animation · dock-heartbeat 1.6s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
218.179　样式动画 .dock-situation .st-dot　animation · dock-heartbeat 1.6s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
219.136　样式动画 .dock-situation .st-dot::after　animation · dock-pulse-ring 1.6s ease-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
220.109　样式动画 .dock-situation .st-line[data-tone=calm] .st-dot, .dock-situation .st-line[data-tone=calm] .st-dot::after　animation-duration · 2.6s　同段样式含降动效条件
221.31　样式动画 .dock-situation .st-line.in　animation · st-in var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
222.32　样式动画 .dock-situation .st-line.out　animation · st-out var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
223.1　关键帧 dock-heartbeat　scale · 0%,100% → 14% → 28% → 42% → 56%　同段样式含降动效条件
224.1　关键帧 dock-pulse-ring　opacity, scale · 0% → 70%,100%　同段样式含降动效条件
225.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
225.179　样式动画 .dock-situation .st-line, .dock-situation .st-dot, .dock-situation .st-dot::after, body #desktop-dock #dock-link[data-alert=true] svg　animation · none !important　此处停用或暂停
233.83　样式动画 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-head::before　animation · stage-heartbeat 1.25s cubic-bezier(.3,.7,.4,1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
236.84　样式动画 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-state::before　animation · stage-heartbeat 1.25s cubic-bezier(.3,.7,.4,1) infinite!important　同段样式含降动效条件　循环，复核隐藏后停绘
238.1　关键帧 stage-heartbeat　opacity · 0% → 9% → 18% → 27% → 45%,100%　同段样式含降动效条件
239.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
239.133　样式动画 body :is(#stage,.team-exec) .stage-pane, body :is(#stage,.team-exec) .stage-head::before　animation · none!important　此处停用或暂停
```

## tool-tray.css

`核心/OS/Client/Desktop/ui/tool-tray.css`

产品与共享层 · 原登记消费 token.glass

```text
13.433　样式过渡 body #tool-tray　transition · opacity var(--ui-fast) var(--ui-ease),translate var(--ui-enter) var(--ui-ease),scale var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
19.81　样式动画 body #tool-tray li　animation · tool-tray-in var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
22.112　样式动画 body #tool-tray li[data-state=running] > i　animation · stage-pulse 1.4s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
26.73　样式动画 body #tool-tray li[data-state=waiting] > i　animation · stage-pulse 2s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
27.253　样式过渡 body #tool-tray .tool-tray-action　transition · background var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
31.1　关键帧 tool-tray-in　opacity, translate · from　同段样式含降动效条件
32.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
32.104　样式过渡 body #tool-tray, body #tool-tray li, body #tool-tray li > i　transition · none　此处停用或暂停
32.121　样式动画 body #tool-tray, body #tool-tray li, body #tool-tray li > i　animation · none　此处停用或暂停
33.105　样式过渡 body.reduce-motion #tool-tray, body.reduce-motion #tool-tray li, body.reduce-motion #tool-tray li > i　transition · none　此处停用或暂停
33.122　样式动画 body.reduce-motion #tool-tray, body.reduce-motion #tool-tray li, body.reduce-motion #tool-tray li > i　animation · none　此处停用或暂停
```

## typewriter.mjs

`核心/OS/Client/Desktop/ui/typewriter.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 companion.mjs、work-transcript.mjs

```text
46.84　动效偏好 instant · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
46.102　动效偏好 instant · w?.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
47.35　中断与停绘 cancelFrame · win.cancelAnimationFrame　frame　同文件含动效偏好线索
62.58　逐帧调度 tick · win.requestAnimationFrame　tick · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
64.63　逐帧调度 start · win.requestAnimationFrame　tick · 帧调度，可能只做布局　同文件含动效偏好线索
70.52　动效偏好 show · observeMotion　系统或程序动效偏好　同文件含动效偏好线索
```

## ui-foundation.css

`核心/OS/Client/Desktop/ui/ui-foundation.css`

产品与共享层 · 原登记消费 token.glass · 直接引用 app-shell.css、extensions.css、module-shell.css、surface-menu.css、ui-system.css 等 6 处

```text
38.2　样式过渡 body :is(.ui-tabs,.theme-sorts,.ui-pages,.settings-actions,.ui-dialog-actions,.me-foot) button,body .ui-rail-button,body button.ui-round-control…　transition · background-color 150ms ease-out,color 150ms ease-out,box-shadow 150ms ease-out,scale 130ms ease-out,opacity 150ms ease-out　同段样式含降动效条件　绘制变化，复核长帧
40.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
42.84　样式过渡 body:not(.reduce-motion) :is(#minimize-window,#maximize-window,#close-window) svg　transition · scale 120ms ease-out　选择条件排除降动效
```

## ui-system.css

`核心/OS/Client/Desktop/ui/ui-system.css`

产品与共享层 · 原登记消费 token.glass

```text
23.27　样式过渡 .window-controls button　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
34.321　样式动画 body.native-eyra-overlay #emergence *,body.native-eyra-overlay #emergence *::before,body.native-eyra-overlay #emergence *::after, body:is([data-…　animation-play-state · paused!important　此处停用或暂停
75.190　样式过渡 body #onboarding :is(#user-ring-colors,#eyra-ring-colors) button::before　transition · transform var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
101.128　样式动画 body.settings-extension[data-visible=false] .role-ring::before,body.settings-extension[data-visible=false] .role-ring::after　animation-play-state · paused　此处停用或暂停
104.47　样式过渡 .chat-entry[data-streaming=true] .chat-text　transition · color var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
151.2　样式过渡 body :is(#plan-pop,#report-pop,#diary-pop,#system-popover,#exit-ask)　transition-duration · var(--ui-enter)　同段样式含降动效条件
151.38　样式过渡 body :is(#plan-pop,#report-pop,#diary-pop,#system-popover,#exit-ask)　transition-timing-function · var(--ui-ease)　同段样式含降动效条件
164.2　样式过渡 .account-status-avatar　transition · opacity var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
183.147　样式动画 body .stage-pane[data-state=running] .stage-head::after　animation · ui-status-breathe 2s var(--ui-ease) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
206.1　动效偏好 @media (prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
207.119　样式动画 body:not(.reduce-motion,[data-visible=false],[data-ui-hidden=true]) .chat-entry[data-streaming=true] .sub-tool-dot　animation · ui-status-breathe 1.8s var(--ui-ease,ease-in-out) infinite　选择条件排除降动效　循环，复核隐藏后停绘
222.189　样式动画 body:is([data-visible=false],[data-ui-hidden=true],.native-eyra-overlay,[data-view=browser-view],[data-view$=-module-view]) #screen #conversatio…　animation-play-state · paused!important　此处停用或暂停
223.316　样式动画 body.reduce-motion #screen #conversation :is(#eyra-trigger,.role-trigger),body.reduce-motion #screen #conversation :is(#eyra-trigger,.role-trigg…　animation · none!important　此处停用或暂停
223.341　样式过渡 body.reduce-motion #screen #conversation :is(#eyra-trigger,.role-trigger),body.reduce-motion #screen #conversation :is(#eyra-trigger,.role-trigg…　transition · none!important　此处停用或暂停
224.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
224.300　样式动画 body #screen #conversation :is(#eyra-trigger,.role-trigger),body #screen #conversation :is(#eyra-trigger,.role-trigger) *,body #screen #conversa…　animation · none!important　此处停用或暂停
224.325　样式过渡 body #screen #conversation :is(#eyra-trigger,.role-trigger),body #screen #conversation :is(#eyra-trigger,.role-trigger) *,body #screen #conversa…　transition · none!important　此处停用或暂停
239.125　样式过渡 .chat-entry.user .chat-actions　transition · opacity var(--ui-enter,160ms) var(--ui-ease,ease)　同段样式含降动效条件
241.247　样式过渡 .chat-action　transition · color var(--ui-enter,160ms) var(--ui-ease,ease),background var(--ui-enter,160ms) var(--ui-ease,ease)　同段样式含降动效条件
248.273　样式过渡 :is(#reconnect,#startup-retry,#startup-settings,#startup-skip,#control-retry)　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),transform var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
261.1　关键帧 ui-status-breathe　scale, opacity · 0%,100% → 45%　同段样式含降动效条件
269.310　样式过渡 body #status-anchor .topbar-icon　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
273.92　样式动画 .topbar-icon[data-active=true] .usage-meter　animation · status-meter 1.5s var(--ui-ease) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
274.96　样式动画 .model-readout[data-expanded=true] .model-orbit　animation · status-orbit 520ms cubic-bezier(.22,.78,.2,1)　同段样式含降动效条件
275.1　关键帧 status-meter　transform, opacity · 50%　同段样式含降动效条件
276.1　关键帧 status-orbit　transform · from → to　同段样式含降动效条件
277.89　样式动画 body.reduce-motion .topbar-icon svg path,body[data-visible=false] .topbar-icon svg path　animation · none　此处停用或暂停
278.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
278.61　样式动画 .topbar-icon svg path　animation · none!important　此处停用或暂停
295.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
296.92　样式过渡 .account-status-avatar,.model-slot,body #status-anchor .model-readout,.model-readout>span　transition · none!important　此处停用或暂停
298.95　样式过渡 body.reduce-motion :is(.account-status-avatar,.model-slot,.model-readout,.model-readout>span)　transition · none!important　此处停用或暂停
327.36　样式过渡 body #status-anchor .model-readout　transition · width 420ms cubic-bezier(.22,.82,.2,1),background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　布局变化，复核重排与命中
332.77　样式过渡 .model-slot　transition · width 420ms cubic-bezier(.22,.82,.2,1)　同段样式含降动效条件　布局变化，复核重排与命中
338.252　样式过渡 .model-readout>span　transition · opacity 240ms cubic-bezier(.22,.82,.2,1) 60ms,transform 320ms cubic-bezier(.22,.82,.2,1) 40ms　同段样式含降动效条件
346.46　样式过渡 body[data-visible=false] .model-readout>span　transition · none　此处停用或暂停
388.80　样式动画 body>#document-viewer[data-kind=usage]:popover-open:not([hidden])　animation · ui-float-in var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
```

## views.mjs

`核心/OS/Client/Desktop/ui/views.mjs`

产品与共享层 · 原登记消费 motion.edge-trim · 直接引用 browser.mjs、chat-column.mjs、companion.mjs、feedback.mjs、history-search.mjs 等 11 处

```text
279.24　中断与停绘 clearTerminal · cancelAnimationFrame　view.followFrame　同文件含动效偏好线索
291.108　逐帧调度 renderTerminal · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
385.63　动效偏好 renderTerminal · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
385.118　浏览器动画 renderTerminal · node.animate　{duration:160,easing:'ease-out'} · [{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
```

## wallpaper-motion.mjs

`核心/OS/Client/Desktop/ui/wallpaper-motion.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs

```text
36.14　画布入口 fitOpening · doc.createElement　创建画布　同文件含动效偏好线索
38.12　画布入口 fitOpening · probe.getContext　'2d'　同文件含动效偏好线索
49.3　样式过渡 video　transition · measured?'transform .55s ease-out':'none'　同文件含动效偏好线索
66.13　中断与停绘 finish · video.cancelVideoFrameCallback　callback　同文件含动效偏好线索
66.59　中断与停绘 finish · win.cancelAnimationFrame　callback　同文件含动效偏好线索
82.10　浏览器动画 frame · layer.animate　{duration:d*1000,fill:'both'} · [ {opacity:0,offset:0,easing:ease},{opacity:1,offset:fadeIn/d}, {opacity:1,offset:(d-fadeOut-en…　同文件含动效偏好线索　直接动画，核对打断与恢复
131.18　逐帧调度 playOnce · video.requestVideoFrameCallback　frame · 帧调度，可能只做布局　同文件含动效偏好线索
131.57　逐帧调度 playOnce · win.requestAnimationFrame　frame · 帧调度，可能只做布局　同文件含动效偏好线索
144.16　动效偏好 eligible · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
214.12　动效偏好 setupWallpaperMotion · observeMotion　系统或程序动效偏好　同文件含动效偏好线索
```

## window-shell.html

`核心/OS/Client/Desktop/ui/window-shell.html`

产品与共享层 · 原清单未列入

```text
5.702　样式过渡 .shell-bar button　transition · background-color 160ms cubic-bezier(.2,.8,.2,1),color 160ms cubic-bezier(.2,.8,.2,1)　需检查引用处或主题
5.1289　样式动画 .shell-spinner　animation · shell-spin .9s linear infinite　需检查引用处或主题　循环，复核隐藏后停绘
5.1366　关键帧 shell-spin　transform · to　需检查引用处或主题
```

## window-shell.mjs

`核心/OS/Client/Desktop/ui/window-shell.mjs`

产品与共享层 · 原清单未列入

```text
12.1　动效偏好 setupMotion　系统或程序动效偏好　同文件含动效偏好线索
```

## window-theme.mjs

`核心/OS/Client/Desktop/ui/window-theme.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app-shell.mjs、canvas-window.mjs、companion.mjs、conversation.mjs、extension.mjs 等 11 处

```text
11.1　动效偏好 setupMotion　系统或程序动效偏好　同文件含动效偏好线索
```

## work-surface.css

`核心/OS/Client/Desktop/ui/work-surface.css`

产品与共享层 · 原登记消费 token.glass、ctrl.pty-pill

```text
44.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
44.64　样式动画 .shared-work-surface　animation · none　此处停用或暂停
44.79　样式过渡 .shared-work-surface　transition · none　此处停用或暂停
59.5　样式过渡 body[data-view=home][data-chat-layer=true][data-shell-work=true] #screen #conversation.layered-chat-content　transition · left 360ms cubic-bezier(.2,.86,.24,1), width 360ms cubic-bezier(.2,.86,.24,1), max-width 360ms cubic-bezier(.2,.86,.24,1), opacity 220ms ease　同段样式含降动效条件　布局变化，复核重排与命中
66.5　样式过渡 body[data-view=home][data-chat-layer=true][data-shell-work=true] #bottom-bar.layered-chat-composer　transition · left 360ms cubic-bezier(.2,.86,.24,1), width 360ms cubic-bezier(.2,.86,.24,1), max-width 360ms cubic-bezier(.2,.86,.24,1), opacity 220ms ease　同段样式含降动效条件　布局变化，复核重排与命中
94.5　样式动画 body[data-shell-work=true] .work-transcript-block.turn-tool-round　animation · sw-brief-rise 280ms cubic-bezier(.2,.86,.24,1) both　同段样式含降动效条件
112.5　样式动画 body[data-shell-work=true] .work-transcript-block.turn-tool-round[data-active=true]::before　animation · sw-pulse 1.35s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
116.1　关键帧 sw-brief-rise　opacity, transform · from → to　同段样式含降动效条件
120.1　关键帧 sw-pulse　opacity, transform · 0%, 100% → 50%　同段样式含降动效条件
124.1　关键帧 sw-bar-sweep　transform · from → to　同段样式含降动效条件
143.3　样式过渡 #shell-work-stage.shell-work-stage　transition · left 360ms cubic-bezier(.2,.86,.24,1), inset 320ms cubic-bezier(.2,.86,.24,1)　同段样式含降动效条件　布局变化，复核重排与命中
176.3　样式过渡 #shell-work-stage.shell-work-stage[data-layout=pty-float], #shell-work-stage.shell-work-stage[data-layout=pty-pill]　transition · none　此处停用或暂停
199.3　样式过渡 #shell-work-stage.shell-work-stage[data-layout=pty-float] .sw-pty[data-dragging=true]　transition · none !important　此处停用或暂停
249.3　样式过渡 .shell-work-stage .sw-pane　transition · border-color 220ms ease, box-shadow 220ms ease　同段样式含降动效条件　绘制变化，复核长帧
287.3　样式过渡 .shell-work-stage .sw-dot　transition · background 200ms ease, box-shadow 200ms ease　同段样式含降动效条件　绘制变化，复核长帧
293.3　样式动画 .shell-work-stage .sw-pane[data-state=running] .sw-dot, .shell-work-stage .sw-pty-pill[data-state=running] .sw-dot　animation · sw-pulse 1.35s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
374.3　样式过渡 .shell-work-stage .sw-chip　transition · background 160ms ease, border-color 160ms ease　同段样式含降动效条件
482.3　样式动画 .shell-work-stage .sw-progress i　animation · sw-bar-sweep 1.5s cubic-bezier(.45, 0, .55, 1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
605.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
610.5　样式动画 #shell-work-stage.shell-work-stage, #shell-work-stage.shell-work-stage *, body[data-view=home][data-chat-layer=true][data-shell-work=true] #scre…　animation · none !important　此处停用或暂停
611.5　样式过渡 #shell-work-stage.shell-work-stage, #shell-work-stage.shell-work-stage *, body[data-view=home][data-chat-layer=true][data-shell-work=true] #scre…　transition · none !important　此处停用或暂停
```

## work-surface.mjs

`核心/OS/Client/Desktop/ui/work-surface.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring · 直接引用 companion.mjs、conversation.mjs、program-agent-overlay.mjs

```text
91.54　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
134.15　共用动效 update · animateUI　{key:'work-enter'} · [{opacity:0,transform:'translateX(20px)'},{opacity:1,transform:'translateX(0)'}]　共用动效入口
136.20　中断与停绘 resize · win.cancelAnimationFrame　frame　同文件含动效偏好线索
136.58　逐帧调度 resize · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
141.325　中断与停绘 close · win.cancelAnimationFrame　frame　同文件含动效偏好线索
167.30　动效偏好 advance · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
206.54　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
238.25　中断与停绘 settle · cancelMotion　root　同文件含动效偏好线索
251.31　共用动效 present · animateUI　{kind:'move',fill:'both',key:'projection-surface'} · [current,visible?{opacity:1,translate:'0 0'}:{opacity:0,translate:'0 8px'}]　共用动效入口
267.29　中断与停绘 stopPaneMotion · cancelMotion　p.node　同文件含动效偏好线索
267.70　中断与停绘 stopPaneMotion · cancelMotion　p.node　同文件含动效偏好线索
275.62　共用动效 enterPane · animateUI　{duration:360,delay,fill:'backwards',key:'projection-enter'} · [{opacity:0,transform: translateY(${shift}px) },{opacity:1,transform:'none'}]　共用动效入口
310.3　中断与停绘 restoreRecentPane · cancelMotion　p.node　同文件含动效偏好线索
322.8　动效偏好 transition · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
328.34　中断与停绘 transition · cancelMotion　panes.get(id).node　同文件含动效偏好线索
334.16　共用动效 transition · animateUI　{duration:180,key:'projection-exit'} · [{opacity,transform:'none'},{opacity:0,transform:'translateY(-18px)'}]　共用动效入口
347.50　共用动效 transition · animateUI　{kind:'move',key:'projection-layout'} · [{transform: translate(${dx}px,${dy}px) ,opacity:start},{transform:'none',opacity}]　共用动效入口
356.136　共用动效 transition · animateUI　{kind:'enter',key:'coding-fold'} · [{transform: translateY(${shift}px) ,opacity:.55},{transform:'none',opacity:1}]　共用动效入口
357.56　共用动效 transition · animateUI　{kind:'enter',key:'projection-enter'} · [{transform:'translateY(8px)',opacity:0},{transform:'none',opacity:1}]　共用动效入口
366.31　动效偏好 transition · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
380.44　共用动效 transition · animateUI　{duration,easing:'linear',key:'projection-layout'} · [{...start,offset:0,easing:MOTION.ease},{...start,opacity:0,offset:lead/duration},{...end,opaci…　共用动效入口
383.20　共用动效 transition · animateUI　{kind:'move',delay:lead,fill:'backwards',key:'projection-layout'} · [start,end]　共用动效入口
391.63　中断与停绘 disposePane · cancelMotion　p.node　同文件含动效偏好线索
393.137　中断与停绘 release · cancelMotion　node　同文件含动效偏好线索
396.66　中断与停绘 paintTrail · cancelMotion　node　同文件含动效偏好线索
453.64　动效偏好 paint · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
470.21　共用动效 paint · animateUI　{kind:'move',key:'coding-link'} · [{opacity:0,transform:'translateX(-7px)'},{opacity:1,transform:'translateX(6px)'},{opacity:0,tr…　共用动效入口
515.62　逐帧调度 reflow · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
519.56　中断与停绘 visibility · win.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
520.19　动效偏好 setupToolWorkSurface · observeMotion　系统或程序动效偏好　同文件含动效偏好线索
523.339　中断与停绘 close · cancelMotion　root　同文件含动效偏好线索
523.424　中断与停绘 close · win.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
```

## work-transcript.mjs

`核心/OS/Client/Desktop/ui/work-transcript.mjs`

产品与共享层 · 原登记消费 id.thought-view · 直接引用 chat-column.mjs、companion.mjs、conversation.mjs、layered-chat.mjs、partner-chat.mjs 等 6 处

```text
186.35　中断与停绘 cancelFrame · win.cancelAnimationFrame　frame　同文件含动效偏好线索
278.45　逐帧调度 scheduleRestore · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
```

## workspace-slide.mjs

`核心/OS/Client/Desktop/ui/workspace-slide.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 browser.mjs、conversation-surface.mjs、module-page.mjs、settings-page.mjs、contacts.mjs

```text
52.20　中断与停绘 finish · win.cancelAnimationFrame　frame　同文件含动效偏好线索
56.23　中断与停绘 to · win.cancelAnimationFrame　frame　同文件含动效偏好线索
57.16　动效偏好 to · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
62.62　逐帧调度 step · win.requestAnimationFrame　step · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
63.11　逐帧调度 to · win.requestAnimationFrame　step · 帧调度，可能只做布局　同文件含动效偏好线索
65.13　动效偏好 setupWorkspaceSlide · observeMotion　系统或程序动效偏好　同文件含动效偏好线索
71.58　中断与停绘 close · win.cancelAnimationFrame　frame　同文件含动效偏好线索
```

## workspace.css

`核心/OS/Client/Desktop/ui/workspace.css`

产品与共享层 · 原登记实现 ctrl.soft-scroll

```text
22.151　样式过渡 button　transition · background 0.16s, color 0.16s, border-color 0.16s　同段样式含降动效条件
129.20　样式动画 .reduce-motion *　animation · auto ease 0s 1 normal none running none !important　选择条件含降动效
129.83　样式过渡 .reduce-motion *　transition · none !important　此处停用或暂停
178.162　样式动画 :is(#voice,.team-voice-text).streaming::after　animation-timing-function · steps(2, jump-none)　同段样式含降动效条件
178.210　样式动画 :is(#voice,.team-voice-text).streaming::after　animation-delay · 0s　同段样式含降动效条件
178.231　样式动画 :is(#voice,.team-voice-text).streaming::after　animation-iteration-count · infinite　同段样式含降动效条件　循环，复核隐藏后停绘
178.268　样式动画 :is(#voice,.team-voice-text).streaming::after　animation-direction · normal　同段样式含降动效条件
178.297　样式动画 :is(#voice,.team-voice-text).streaming::after　animation-fill-mode · none　同段样式含降动效条件
178.324　样式动画 :is(#voice,.team-voice-text).streaming::after　animation-play-state · running　同段样式含降动效条件
178.355　样式动画 :is(#voice,.team-voice-text).streaming::after　animation-name · caret　同段样式含降动效条件
178.378　样式动画 :is(#voice,.team-voice-text).streaming::after　animation-timeline · auto　同段样式含降动效条件
178.404　样式动画 :is(#voice,.team-voice-text).streaming::after　animation-range · normal　同段样式含降动效条件
190.59　样式过渡 #send svg　transition · transform 0.2s　同段样式含降动效条件
193.125　样式动画 #input-caret　animation-timing-function · steps(2, jump-none)　同段样式含降动效条件
193.173　样式动画 #input-caret　animation-delay · 0s　同段样式含降动效条件
193.194　样式动画 #input-caret　animation-iteration-count · infinite　同段样式含降动效条件　循环，复核隐藏后停绘
193.231　样式动画 #input-caret　animation-direction · normal　同段样式含降动效条件
193.260　样式动画 #input-caret　animation-fill-mode · none　同段样式含降动效条件
193.287　样式动画 #input-caret　animation-play-state · running　同段样式含降动效条件
193.318　样式动画 #input-caret　animation-name · caret　同段样式含降动效条件
193.341　样式动画 #input-caret　animation-timeline · auto　同段样式含降动效条件
193.367　样式动画 #input-caret　animation-range · normal　同段样式含降动效条件
208.27　样式动画 #document-bubble.unread　animation · 2.5s ease-in-out 0s 4 normal none running document-glow　同段样式含降动效条件
246.25　样式过渡 .settings-tabs button　transition · border-color 0.16s　同段样式含降动效条件
266.1　关键帧 awaken　opacity, transform · 0% → 50% → 100%　同段样式含降动效条件
271.1　关键帧 respond　opacity · 0%, 100% → 50%　同段样式含降动效条件
275.1　关键帧 breathe　transform, opacity · 0%, 100% → 50%　同段样式含降动效条件
279.1　关键帧 caret　opacity · 50%　同段样式含降动效条件
282.1　关键帧 document-glow　opacity · 50%　同段样式含降动效条件
372.133　样式过渡 .markdown a　transition · color 140ms ease, text-decoration-color 140ms ease　同段样式含降动效条件
426.70　样式过渡 .markdown tbody tr　transition · background-color 120ms ease　同段样式含降动效条件
437.387　样式动画 :is(#voice,.team-voice-text).streaming > p:last-child::after, :is(#voice,.team-voice-text).streaming > ul:last-child > li:last-child > p:last-ch…　animation · 1.1s steps(2, jump-none) 0s infinite normal none running caret　同段样式含降动效条件　循环，复核隐藏后停绘
439.48　样式动画 #presence-glyphs span　animation-duration · 1.05s　同段样式含降动效条件
439.75　样式动画 #presence-glyphs span　animation-timing-function · ease-in-out　同段样式含降动效条件
439.115　样式动画 #presence-glyphs span　animation-iteration-count · infinite　同段样式含降动效条件　循环，复核隐藏后停绘
439.152　样式动画 #presence-glyphs span　animation-direction · normal　同段样式含降动效条件
439.181　样式动画 #presence-glyphs span　animation-fill-mode · none　同段样式含降动效条件
439.208　样式动画 #presence-glyphs span　animation-play-state · running　同段样式含降动效条件
439.239　样式动画 #presence-glyphs span　animation-name · glyph-breathe　同段样式含降动效条件
439.270　样式动画 #presence-glyphs span　animation-timeline · auto　同段样式含降动效条件
439.296　样式动画 #presence-glyphs span　animation-range · normal　同段样式含降动效条件
439.321　样式动画 #presence-glyphs span　animation-delay · calc(var(--phase) * -170ms)　同段样式含降动效条件
440.93　样式动画 #presence-glyphs[data-effect="reader"] span, #presence-glyphs[data-effect="browser"] span　animation-duration · 1.6s　同段样式含降动效条件
441.47　样式动画 #presence-glyphs[data-effect="editor"] span　animation-name · glyph-edit　同段样式含降动效条件
441.75　样式动画 #presence-glyphs[data-effect="editor"] span　animation-duration · 1.3s　同段样式含降动效条件
442.47　样式动画 #presence-glyphs[data-effect="search"] span　animation-duration · 0.8s　同段样式含降动效条件
443.1　关键帧 glyph-breathe　opacity · 0%, 100% → 50%　同段样式含降动效条件
447.1　关键帧 glyph-edit　opacity, transform · 0%, 100% → 50%　同段样式含降动效条件
458.106　样式动画 #eyra-name　animation · 0.24s ease-out 0s 1 normal none running identity-arrive　同段样式含降动效条件
459.1　关键帧 identity-arrive　opacity, transform · 0% → 100%　同段样式含降动效条件
482.138　样式动画 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status　animation-timing-function · ease-in-out　同段样式含降动效条件
482.178　样式动画 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status　animation-delay · 0s　同段样式含降动效条件
482.199　样式动画 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status　animation-iteration-count · infinite　同段样式含降动效条件　循环，复核隐藏后停绘
482.236　样式动画 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status　animation-direction · normal　同段样式含降动效条件
482.265　样式动画 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status　animation-fill-mode · none　同段样式含降动效条件
482.292　样式动画 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status　animation-play-state · running　同段样式含降动效条件
482.323　样式动画 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status　animation-name · brand-breathe　同段样式含降动效条件
482.354　样式动画 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status　animation-timeline · auto　同段样式含降动效条件
482.380　样式动画 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status　animation-range · normal　同段样式含降动效条件
483.1　关键帧 brand-breathe　opacity · 0%, 100% → 50%　同段样式含降动效条件
495.50　样式过渡 #toggle-parameters span　transition · transform 0.16s　同段样式含降动效条件
507.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
508.27　样式过渡 #toggle-parameters span　transition · none　此处停用或暂停
510.42　样式过渡 .reduce-motion #toggle-parameters span　transition · none　此处停用或暂停
515.10　样式过渡 dialog　transition · opacity 0.18s　同段样式含降动效条件
517.48　样式过渡 dialog::backdrop　transition · opacity 0.18s　同段样式含降动效条件
520.1　入场初态 dialog[open], dialog[open]::backdrop　opacity 0　同段样式含降动效条件
522.17　样式过渡 dialog button　transition · background-color 0.16s, border-color 0.16s, color 0.16s　同段样式含降动效条件
537.265　样式过渡 #connect-form input[role="switch"]　transition · background-color 0.16s　同段样式含降动效条件
538.164　样式过渡 input[role="switch"]::after　transition · transform 0.16s　同段样式含降动效条件
555.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
556.38　样式过渡 dialog, dialog::backdrop, dialog *　transition · none !important　此处停用或暂停
556.67　样式动画 dialog, dialog::backdrop, dialog *　animation · auto ease 0s 1 normal none running none !important　选择条件含降动效
558.83　样式过渡 .reduce-motion dialog, .reduce-motion dialog::backdrop, .reduce-motion dialog *　transition · none !important　此处停用或暂停
558.112　样式动画 .reduce-motion dialog, .reduce-motion dialog::backdrop, .reduce-motion dialog *　animation · auto ease 0s 1 normal none running none !important　选择条件含降动效
573.229　样式过渡 dialog select::picker-icon　transition · rotate 0.14s, translate 0.14s　同段样式含降动效条件
635.38　样式过渡 .bubble　transition · color 0.14s, background-color 0.14s　同段样式含降动效条件
636.88　样式过渡 .bubble .bubble-ring　transition · stroke 0.14s, fill 0.14s　同段样式含降动效条件
672.330　样式过渡 body #screen, body.composer-open #screen, body.panel-open #screen　transition · grid-template-columns 0.24s cubic-bezier(0.2, 0.8, 0.2, 1)　同段样式含降动效条件　布局变化，复核重排与命中
673.34　样式过渡 body.viewport-resizing #screen　transition · none　此处停用或暂停
682.27　样式动画 #input-caret　animation-duration · 0.8s　同段样式含降动效条件
684.49　样式动画 :is(#voice,.team-voice-text).streaming::after　animation-duration · 0.8s　同段样式含降动效条件
691.12　样式动画 #message　caret-animation · manual　此处停用或暂停
691.37　样式动画 #message　animation · 0.8s steps(2, jump-none) 0s infinite normal none running input-caret-blink　同段样式含降动效条件　循环，复核隐藏后停绘
692.1　关键帧 input-caret-blink　caret-color · 0% → 100%　同段样式含降动效条件
715.9　样式过渡 #work　transition · height 0.24s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.19s, transform 0.19s cubic-bezier(0.2, 0.8, 0.2, 1)　同段样式含降动效条件　布局变化，复核重排与命中
716.138　样式动画 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status　animation-duration · 1.5s　同段样式含降动效条件
726.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
727.24　样式动画 *, ::before, ::after　animation · auto ease 0s 1 normal none running none !important　选择条件含降动效
727.87　样式过渡 *, ::before, ::after　transition · none !important　此处停用或暂停
729.69　样式动画 .reduce-motion *, .reduce-motion ::before, .reduce-motion ::after　animation · auto ease 0s 1 normal none running none !important　选择条件含降动效
729.132　样式过渡 .reduce-motion *, .reduce-motion ::before, .reduce-motion ::after　transition · none !important　此处停用或暂停
730.16　样式过渡 body #screen　transition · grid-template-columns 0.24s　同段样式含降动效条件　布局变化，复核重排与命中
755.117　样式过渡 #restore-prompts-dialog　transition · none　此处停用或暂停
757.69　样式过渡 #restore-prompts-dialog::backdrop　transition · none　此处停用或暂停
774.32　样式过渡 .recent-action, .recent-body　transition · opacity 0.24s, transform 0.24s　同段样式含降动效条件
779.32　样式动画 #live-actions .recent-action　animation · 0.24s ease-out 0s 1 normal both running recent-enter　同段样式含降动效条件
781.103　样式动画 .recent-body　animation · 0.24s ease-out 0s 1 normal both running narration-enter　同段样式含降动效条件
783.1　关键帧 recent-enter　opacity · 0% → 100%　同段样式含降动效条件
787.1　关键帧 narration-enter　transform, opacity · 0% → 100%　同段样式含降动效条件
806.19　样式动画 body #eyra-name　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
810.100　样式过渡 #live-actions .recent-action　transition · height 0.24s, margin-bottom 0.24s, opacity 0.12s　同段样式含降动效条件　布局变化，复核重排与命中
811.88　样式动画 #live-actions .recent-action.retiring　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
829.74　样式过渡 body .brand #brand-title　transition · text-shadow 0.22s　同段样式含降动效条件　绘制变化，复核长帧
832.1　关键帧 eyra-emerge　opacity · 0% → 100%　同段样式含降动效条件
842.55　样式过渡 body #presence-label　transition · opacity 0.18s　同段样式含降动效条件
849.64　样式动画 body .recent-action, body .recent-body, body .canvas-message　animation · 0.18s ease-out 0s 1 normal both running eyra-emerge　同段样式含降动效条件
863.288　样式动画 .terminal-entry[data-typing="true"] .transcript-command::after, .terminal-entry[data-typing="false"][data-streaming="true"] .transcript-output::…　animation · 0.55s steps(2) 0s infinite normal none running eyra-caret　同段样式含降动效条件　循环，复核隐藏后停绘
864.101　样式动画 body .bubble .bubble-ring　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
866.23　样式动画 body .bubble.unread　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
895.21　样式动画 body dialog[open]　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
896.65　样式动画 body dialog[open]:modal :is(#document-content,#settings-body)　animation · 0.18s ease-out 0s 1 normal both running eyra-emerge　同段样式含降动效条件
905.67　样式动画 .startup-ripple　animation · 2s ease-out 0s infinite normal none running startup-ripple-motion　同段样式含降动效条件　循环，复核隐藏后停绘
906.50　样式动画 #startup[data-phase="offline"] .startup-ripple　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
915.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
916.130　样式动画 .startup-ripple, body :is(#presence,.role-instrument) .halo *, body .transcript-command::after, body .transcript-output::after　animation · auto ease 0s 1 normal none running none !important　选择条件含降动效
918.52　样式动画 body.reduce-motion *, body.reduce-motion ::after　animation · auto ease 0s 1 normal none running none !important　选择条件含降动效
918.115　样式过渡 body.reduce-motion *, body.reduce-motion ::after　transition · none !important　此处停用或暂停
926.53　样式动画 body #live-history .canvas-message　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
950.39　样式动画 body #live-current .current-thought　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
950.91　样式过渡 body #live-current .current-thought　transition · none　此处停用或暂停
963.58　样式过渡 body .terminal-entry　transition · opacity 160ms, transform 160ms　同段样式含降动效条件
969.43　样式过渡 body .terminal-entry .transcript-detail　transition · max-height 160ms, opacity 160ms　同段样式含降动效条件　布局变化，复核重排与命中
990.38　样式动画 body #document-slot .bubble.unread　animation · 1.8s ease-in-out 0s infinite normal none running message-unread　同段样式含降动效条件　循环，复核隐藏后停绘
991.1　关键帧 message-unread　opacity, box-shadow · 0%, 100% → 50%　同段样式含降动效条件　绘制变化，复核长帧
995.52　样式动画 body.reduce-motion #document-slot .bubble.unread　animation · auto ease 0s 1 normal none running none　选择条件含降动效
996.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
997.38　样式动画 body #document-slot .bubble.unread　animation · auto ease 0s 1 normal none running none　选择条件含降动效
998.19　样式过渡 .terminal-entry　transition · none !important　此处停用或暂停
1017.48　样式动画 body #document-slot .message-circle.retiring　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
1018.147　样式过渡 #eyra-avatar　transition · opacity 420ms ease, transform 420ms ease　同段样式含降动效条件
1050.35　样式过渡 body.reduce-motion #eyra-avatar　transition · none　此处停用或暂停
1075.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
1076.57　样式过渡 body .terminal-entry .transcript-detail, #eyra-avatar　transition · none !important　此处停用或暂停
1079.1　关键帧 startup-ripple-motion　opacity, transform · 0% → 18% → 78% → 100%　同段样式含降动效条件
```
