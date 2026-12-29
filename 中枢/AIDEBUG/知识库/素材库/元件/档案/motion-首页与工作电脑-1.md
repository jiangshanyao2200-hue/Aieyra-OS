# 动效 · 首页与工作电脑

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## app.mjs

`核心/OS/Program/os/app.mjs`

产品与共享层 · 原登记消费 ctrl.glass-select、motion.edge-trim · 直接引用 app.mjs

```text
12.1　动效偏好 setupMotion　系统或程序动效偏好　同文件含动效偏好线索
410.5　逐帧调度 toggleComposer · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
```

## computer.css

`核心/OS/Program/os/computer.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
350.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
351.45　样式动画 body:not(.reduce-motion) .pc-prompt::after　animation · pc-prompt-ready 420ms var(--ui-ease,ease) both　选择条件排除降动效
353.1　关键帧 pc-prompt-ready　opacity, transform · from → to　同段样式含降动效条件
373.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
374.58　样式过渡 body:not(.reduce-motion) .pc-frame .glass-select::after　transition · transform var(--ui-fast)　选择条件排除降动效
375.56　样式过渡 body:not(.reduce-motion) .pc-frame :is(button,select)　transition · background var(--ui-fast),border-color var(--ui-fast)　选择条件排除降动效
376.111　样式动画 body:not(.reduce-motion) .pc-frame .pc-main:not([data-page=terminal])>:is(.pc-summary,.pc-stats,.pc-actions)　animation · desktop-enter var(--ui-enter,220ms) var(--ui-ease,ease)　选择条件排除降动效
381.93　样式过渡 .pc-main summary::after　transition · transform .16s ease　同段样式含降动效条件
```

## computer.mjs

`核心/OS/Program/os/computer.mjs`

产品与共享层 · 原登记消费 ctrl.pty-pill · 直接引用 app.mjs

```text
174.31　逐帧调度 scheduleSizing · window.requestAnimationFrame　flushSizing · 帧调度，可能只做布局　需检查引用处或主题
178.50　中断与停绘 close · window.cancelAnimationFrame　sizingFrame　需检查引用处或主题
1046.4　逐帧调度 terminalPage · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## launcher.css

`核心/OS/Program/os/launcher.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
104.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
106.3　样式过渡 body:not(.reduce-motion) :is(#os-launcher button span,#os-time,#system-windows .os-caption-icon)　transition · background-color .16s,box-shadow .16s,scale .16s,color .16s　选择条件排除降动效　绘制变化，复核长帧
108.55　样式过渡 body:not(.reduce-motion) #os-launcher button::before　transition · opacity .12s　选择条件排除降动效
109.81　样式过渡 body:not(.reduce-motion) #os-launcher button:is(:hover,:focus-visible)::before　transition-delay · .38s　选择条件排除降动效
110.54　样式过渡 body:not(.reduce-motion) #os-launcher button::after　transition · opacity .18s,width .2s　选择条件排除降动效　布局变化，复核重排与命中
111.47　样式动画 body:not(.reduce-motion) .task-confirm[open]　animation · desktop-enter .19s var(--ui-ease,ease)　选择条件排除降动效
113.1　关键帧 desktop-enter　opacity, transform · from → to　同段样式含降动效条件
238.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
238.64　样式过渡 #os-launcher button span　transition · none!important　此处停用或暂停
```

## launcher.mjs

`核心/OS/Program/os/launcher.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas · 直接引用 app.mjs、computer.mjs、system-tasks.mjs

```text
78.69　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
132.3　中断与停绘 clockVisible · cancelMotion　clock　同文件含动效偏好线索
141.4　共用动效 clockVisible · animateUI　{key:'clock',duration:210} · [{opacity:first?0:existing,translate:'0 -9px'},{opacity:1,translate:'0 0'}]　共用动效入口
143.12　共用动效 clockVisible · animateUI　{key:'clock',duration:155} · [{opacity:existing},{opacity:0,translate:'0 -7px'}]　共用动效入口
167.19　中断与停绘 desktopCanvas · cancelMotion　clock　同文件含动效偏好线索
238.12　共用动效 update · animateUI　{key:'desktop-enter',duration:190} · [{opacity:0},{opacity:1}]　共用动效入口
```

## library.css

`核心/OS/Program/os/library.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
133.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
134.43　样式过渡 body:not(.reduce-motion) .lib-department　transition · background-color .16s ease,border-color .16s ease　选择条件排除降动效
144.14　样式过渡 .lib-capability　transition · background-color var(--ui-fast,150ms),border-color var(--ui-fast,150ms)　同段样式含降动效条件
```

## app-servers.css

`核心/OS/Program/os/servers/app-servers.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
6.77　样式过渡 .sv-cover .sv-art .lamp　transition · fill var(--ui-fast) var(--ui-ease),fill-opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
10.208　样式过渡 .sv-cover::after　transition · background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
13.34　样式过渡 .sv-cover-edit　transition · box-shadow var(--ui-fast) var(--ui-ease),transform var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
23.2　样式过渡 .sv-row　transition · background-color var(--ui-fast) var(--ui-ease),border-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
39.103　样式过渡 .sv-bar i　transition · transform 900ms var(--ui-ease),background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
46.318　样式过渡 .sv-add　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
105.64　样式动画 .sv-terminal　animation · dialog-in var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
118.169　样式过渡 .sv-manage-row　transition · background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
120.261　样式过渡 .sv-name-field　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
124.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
124.141　样式过渡 .sv-cover::after,.sv-row,.sv-bar i,.sv-manage-row,.sv-add,.sv-switch,.sv-switch i,.sv-name-field　transition · none　此处停用或暂停
124.175　样式动画 .sv-terminal　animation · none　此处停用或暂停
142.166　样式过渡 button:not(.sv-row,.sv-add,.sv-cover,.sv-link,.sv-back)　transition · background .16s,transform .2s var(--ui-ease)　同段样式含降动效条件
188.2　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
189.69　样式动画 .app-main>:is(section,form):not([hidden]),#sv-trust:not([hidden])　animation · sv-appear .22s var(--ui-ease)　选择条件排除降动效
190.3　关键帧 sv-appear　opacity, transform · from　选择条件排除降动效
```

## app-servers.mjs

`核心/OS/Program/os/servers/app-servers.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
137.43　动效偏好 paintChart · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
137.98　浏览器动画 paintChart · c.g.animate　{duration:SAMPLE_MS,easing:'linear'} · [{transform: translateX(${STEP}px) },{transform:'translateX(0)'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
456.56　逐帧调度 openTerminal · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
463.18　中断与停绘 closeTerminal · cancelAnimationFrame　fitFrame　同文件含动效偏好线索
```

## system-tasks.mjs

`核心/OS/Program/os/system-tasks.mjs`

产品与共享层 · 原登记消费 box.os-window · 直接引用 app.mjs

```text
66.31　共用动效 animate · animateUI　{key:'os-task',duration:215,easing:'cubic-bezier(.2,.75,.25,1)'} · steps　共用动效入口
112.22　逐帧调度 layout · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
119.3　逐帧调度 raise · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
153.33　中断与停绘 stopMotion · cancelMotion　frame　同文件含动效偏好线索
153.74　中断与停绘 stopMotion · cancelMotion　surface　同文件含动效偏好线索
196.3　中断与停绘 travel · cancelMotion　frame　同文件含动效偏好线索
199.11　共用动效 travel · animateUI　{key:'os-task',duration:back?164:220,easing:back?'cubic-bezier(.35,0,.35,1)':'cubic-bezier(.16,.84,.25,1)'} · [origin||(back?shown:hidden),back?hidden:shown]　共用动效入口
221.3　逐帧调度 open · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
274.66　中断与停绘 showDesktop · cancelMotion　t.shell.frame　同文件含动效偏好线索
301.3　中断与停绘 setupSystemTasks · cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
305.43　逐帧调度 setupSystemTasks · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
314.3　中断与停绘 dispose · cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
316.38　中断与停绘 dispose · cancelMotion　t.shell.frame　同文件含动效偏好线索
```

## terminal-enhance.mjs

`核心/OS/Program/os/terminal-enhance.mjs`

产品与共享层 · 原清单未列入 · 直接引用 computer.mjs

```text
123.13　画布入口 createTerminalEnhancer · getContext　需检查引用处或主题
268.15　画布入口 refreshCompletions · getContext　需检查引用处或主题
```
