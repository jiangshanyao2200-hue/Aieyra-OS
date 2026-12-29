# 动效 · 顶栏与浮层

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## dock-agents.mjs

`核心/OS/Client/Desktop/ui/dock-agents.mjs`

产品与共享层 · 原登记消费 id.role-ring · 直接引用 brief-projection.mjs、program-agent-window.mjs、app.mjs

```text
46.68　动效偏好 reduced · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## module-gestures.mjs

`核心/OS/Client/Desktop/ui/module-gestures.mjs`

产品与共享层 · 原清单未列入 · 直接引用 module-dock.mjs

```text
17.17　画布入口 moduleDragArt · doc.createElement　创建画布　同文件含动效偏好线索
19.4　画布入口 moduleDragArt · canvas.getContext　'2d'　同文件含动效偏好线索
76.42　逐帧调度 raf · win.requestAnimationFrame　fn · 帧调度，可能只做布局　同文件含动效偏好线索
76.123　中断与停绘 caf · win.cancelAnimationFrame　id　同文件含动效偏好线索
84.15　动效偏好 paint · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
85.193　浏览器动画 paint · host.animate　{duration:160,easing:'cubic-bezier(.2,.8,.2,1)'} · [{transform: translateX(${dx}px) },{transform:'translateX(0)'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
101.22　动效偏好 feedback · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## module-page.mjs

`核心/OS/Client/Desktop/ui/module-page.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app-pages.mjs、module-container.mjs

```text
79.71　逐帧调度 schedule · requestAnimationFrame　layout · 帧调度，可能只做布局　需检查引用处或主题
82.21　中断与停绘 changed · cancelAnimationFrame　frame　需检查引用处或主题
112.3　中断与停绘 close · cancelAnimationFrame　frame　需检查引用处或主题
```

## module-shell.css

`核心/OS/Client/Desktop/ui/module-shell.css`

产品与共享层 · 原登记消费 token.glass

```text
45.79　样式过渡 body #status-anchor.module-bar :is(.model-slot,#model-display)　transition · none　此处停用或暂停
68.181　样式过渡 .module-tabs button　transition · color .16s ease, background-color .16s ease, box-shadow .16s ease　同段样式含降动效条件　绘制变化，复核长帧
100.160　样式动画 #control-state　animation · link-state-in .32s cubic-bezier(.2,.8,.2,1) both　同段样式含降动效条件
101.171　样式动画 #control-state::before　animation · link-state-breathe 2.4s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
102.60　样式动画 #control-state:has(#control-retry:not([hidden]))::before　animation · none　此处停用或暂停
108.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
108.47　样式过渡 *　transition · none !important　此处停用或暂停
108.76　样式动画 *　animation · none !important　此处停用或暂停
121.189　样式动画 .module-situation .st-dot　animation · st-heartbeat 1.6s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
122.144　样式动画 .module-situation .st-dot::after　animation · st-ring 1.6s ease-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
123.113　样式动画 .module-situation .st-line[data-tone=calm] .st-dot, .module-situation .st-line[data-tone=calm] .st-dot::after　animation-duration · 2.6s　同段样式含降动效条件
124.33　样式动画 .module-situation .st-line.in　animation · st-in var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
125.34　样式动画 .module-situation .st-line.out　animation · st-out var(--ui-enter) var(--ui-ease) both　同段样式含降动效条件
126.1　关键帧 st-heartbeat　scale · 0%, 100% → 14% → 28% → 42% → 56%　同段样式含降动效条件
127.1　关键帧 st-ring　opacity, scale · 0% → 70%, 100%　同段样式含降动效条件
128.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
128.133　样式动画 .module-situation .st-line, .module-situation .st-dot, .module-situation .st-dot::after　animation · none !important　此处停用或暂停
```

## module-surfaces.css

`核心/OS/Client/Desktop/ui/module-surfaces.css`

产品与共享层 · 原清单未列入

```text
39.214　样式过渡 #module-placeholder button　transition · background var(--ui-fast) var(--ui-ease)　需检查引用处或主题
```

## session-status.mjs

`核心/OS/Client/Desktop/ui/session-status.mjs`

产品与共享层 · 原登记消费 token.motion、box.dialog、box.menu、box.native-tip · 直接引用 program-agent-window.mjs、app.mjs

```text
54.14　共用动效 paint · animateUI　{duration:300,easing:'cubic-bezier(.22,.82,.2,1)',key:'usage-readout'} · [{opacity:0,transform:'translateY(7px)',filter:'blur(1.5px)'},{opacity:1,transform:'translateY(…　共用动效入口　绘制变化，复核长帧
56.50　中断与停绘 stop · cancelMotion　current　同文件含动效偏好线索
58.58　动效偏好 schedule · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
60.54　动效偏好 schedule · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
91.55　逐帧调度 requestFit · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
92.23　中断与停绘 cancelFit · win.cancelAnimationFrame　fitFrame　同文件含动效偏好线索
102.217　动效偏好 setupStatusIndicators · observeMotion　系统或程序动效偏好　同文件含动效偏好线索
299.14　逐帧调度 scheduleModels · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
485.193　中断与停绘 close · win.cancelAnimationFrame　menuFrame　同文件含动效偏好线索
```

## surface-menu.css

`核心/OS/Client/Desktop/ui/surface-menu.css`

产品与共享层 · 原登记消费 token.glass

```text
17.39　样式动画 body .module-dock-menu.ui-menu-native　animation · none!important　此处停用或暂停
69.138　样式过渡 .apps-row　transition · background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
74.141　样式过渡 .apps-icon　transition · transform var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
80.198　样式过渡 .module-dock-menu .apps-pin　transition · background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
81.152　样式过渡 .module-dock-menu .apps-pin::after　transition · transform var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
84.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
84.128　样式过渡 .apps-row,.apps-icon,.module-dock-menu .apps-pin,.module-dock-menu .apps-pin::after　transition · none　此处停用或暂停
89.95　样式过渡 .surface-model-item　transition · background-color 140ms ease　同段样式含降动效条件
100.324　样式过渡 .module-dock-menu .sm-seg-btn　transition · background-color 140ms ease,color 140ms ease,box-shadow 140ms ease　同段样式含降动效条件　绘制变化，复核长帧
```

## surface-menu.mjs

`核心/OS/Client/Desktop/ui/surface-menu.mjs`

产品与共享层 · 原登记消费 token.glass、token.motion、ctrl.round-icon、box.native-tip

```text
16.1　动效偏好 setupMotion　系统或程序动效偏好　同文件含动效偏好线索
30.50　共用动效 present · animateUI　{key:'menu-presence',duration:145} · [{opacity:.85,translate:'0 -3px'},{opacity:1,translate:'0 0'}]　共用动效入口
365.19　共用动效 animateUI　{kind:'fast',key:'menu-presence'} · [{opacity:from},{opacity:0}]　共用动效入口
369.75　中断与停绘 cancelMotion　menu　同文件含动效偏好线索
370.20　中断与停绘 cancelMotion　menu　同文件含动效偏好线索
```

## surface.css

`核心/OS/Client/Desktop/ui/surface.css`

产品与共享层 · 原清单未列入

```text
72.301　样式过渡 body #view-content > .workspace-view　transition · none　此处停用或暂停
81.3　样式过渡 body #view-content > :is(#panel,#plan-view,#browser-view,#document-viewer)　transition · none　此处停用或暂停
99.1　动效偏好 @media (prefers-reduced-motion: no-preference)　系统动效偏好　选择条件排除降动效
99.87　样式动画 body:not(.reduce-motion) #composer　animation · composer-enter 180ms ease-out　选择条件排除降动效
99.131　关键帧 composer-enter　opacity, transform · from → to　选择条件排除降动效
```

## titlebar-controls.css

`核心/OS/Client/Desktop/ui/titlebar-controls.css`

产品与共享层 · 原清单未列入 · 直接引用 ui-system.css

```text
11.215　样式过渡 body #status-anchor .window-controls button　transition · color var(--t1) var(--ease),background-color var(--t1) var(--ease)　需检查引用处或主题
```

## tooltip-window.mjs

`核心/OS/Client/Desktop/ui/tooltip-window.mjs`

产品与共享层 · 原登记消费 token.motion

```text
20.86　共用动效 present · animateUI　{kind:'fast',key:'tip-presence'} · [{opacity:from},{opacity:1}]　共用动效入口
40.80　中断与停绘 cancelMotion　tip　同文件含动效偏好线索
43.19　共用动效 animateUI　{kind:'fast',key:'tip-presence'} · [{opacity:from},{opacity:0}]　共用动效入口
47.57　中断与停绘 cancelMotion　tip　同文件含动效偏好线索
```

## tooltip.mjs

`核心/OS/Client/Desktop/ui/tooltip.mjs`

产品与共享层 · 原登记实现 box.native-tip · 直接引用 library-preview.mjs、tips.mjs、account.mjs、composer-surface.mjs、eyra-presence.mjs 等 16 处

```text
86.55　中断与停绘 hide · cancelMotion　old　同文件含动效偏好线索
87.113　共用动效 hide · animateUI　{kind:'fast',key:'tip-presence'} · [{opacity:from},{opacity:0}]　共用动效入口
```
