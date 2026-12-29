# 动效 · 中枢与诊断

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-observation.mjs

`中枢/AIDEBUG/agent-observation.mjs`

工程工具 · 原清单未列入 · 直接引用 agent-evidence.mjs

```text
132.134　样式过渡 button　transition · background .18s,color .18s　同段样式含降动效条件
142.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
142.41　样式过渡 *　transition · none!important　此处停用或暂停
```

## board-observer.mjs

`中枢/AIDEBUG/board-observer.mjs`

工程工具 · 原登记消费 box.os-window · 直接引用 map.mjs

```text
116.12　中断与停绘 cancel · win.cancelAnimationFrame　frame　同文件含动效偏好线索
123.19　逐帧调度 onMove · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
573.39　浏览器动画 show · look.animate　{duration:148,easing:'cubic-bezier(.19,.74,.26,1)'} · [{opacity:.32},{opacity:1}]　同文件含动效偏好线索　直接动画，核对打断与恢复
```

## browser-hints.cjs

`中枢/AIDEBUG/browser-hints.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
111.46　动效偏好 matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## browser-portrait.cjs

`中枢/AIDEBUG/browser-portrait.cjs`

工程工具 · 原清单未列入 · 直接引用 program-bars.cjs

```text
77.49　逐帧调度 cycle · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## capacity.cjs

`中枢/AIDEBUG/capacity.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
46.13　画布入口 document.createElement　创建画布　同文件含动效偏好线索
47.13　画布入口 c.getContext　'2d'　同文件含动效偏好线索
94.43　逐帧调度 tick · requestAnimationFrame　resolve · 帧调度，可能只做布局　同文件含动效偏好线索
119.138　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
119.170　逐帧调度 requestAnimationFrame　sample · 帧调度，可能只做布局　同文件含动效偏好线索
191.28　逐帧调度 requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
```

## contact-lab.cjs

`中枢/AIDEBUG/contact-lab.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs、main.cjs

```text
130.18　画布入口 selectPhoto · document.createElement　创建画布　需检查引用处或主题
131.15　画布入口 selectPhoto · canvas.getContext　'2d'　需检查引用处或主题
138.16　画布入口 exercise · canvas.getContext　'2d'　需检查引用处或主题
189.31　窗口动效 wc.setFrameRate　30　需检查引用处或主题
```

## desktop-probe.cjs

`中枢/AIDEBUG/desktop-probe.cjs`

工程工具 · 原清单未列入 · 直接引用 coverage.mjs、cockpit-actions.cjs、main.cjs

```text
134.14　逐帧调度 frame · requestAnimationFrame　frame · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
153.26　中断与停绘 stop · cancelAnimationFrame　id　需检查引用处或主题
156.43　逐帧调度 instrument · requestAnimationFrame　frame · 帧调度，可能只做布局　需检查引用处或主题
```

## foundation.cjs

`中枢/AIDEBUG/foundation.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
216.33　逐帧调度 frame · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
216.59　逐帧调度 frame · requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
```

## growth.css

`中枢/AIDEBUG/growth.css`

产品与共享层 · 原清单未列入 · 直接引用 map.css

```text
114.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
115.84　样式过渡 body:not(.reduce-motion,[data-visible=false]) #hub-view :is(.hg-person,.hg-group)　transition · opacity 140ms ease,box-shadow 140ms ease,outline-color 140ms ease　选择条件排除降动效　绘制变化，复核长帧
117.18　入场初态 body:not(.reduce-motion,[data-visible=false]) #hub-view :is(.hg-group,.hg-person)　opacity 0　选择条件排除降动效
154.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
156.25　样式动画 body:not(.reduce-motion,[data-visible=false]) #hub-view:not([hidden]) .hg-branches[data-motion=true] .hg-station-link[data-reporting=true]　animation · hg-report 2200ms linear infinite　选择条件排除降动效　循环，复核隐藏后停绘
158.84　样式动画 #hub-view .hub-stage:is([data-moving],[data-orbiting],[data-dragging]) .hg-branch　animation · none!important　此处停用或暂停
159.2　关键帧 hg-report　stroke-dashoffset · to　选择条件排除降动效
```

## growth.mjs

`中枢/AIDEBUG/growth.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
331.16　动效偏好 mountGrowth · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
805.14　逐帧调度 drawMarks · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
1251.13　逐帧调度 moreIfNeeded · win.requestAnimationFrame　moreIfNeeded · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
1270.17　中断与停绘 stop · win.cancelAnimationFrame　fillFrame　同文件含动效偏好线索
1304.13　逐帧调度 mount · win.requestAnimationFrame　moreIfNeeded · 帧调度，可能只做布局　同文件含动效偏好线索
```

## handover.cjs

`中枢/AIDEBUG/handover.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
89.56　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
91.49　逐帧调度 switched · requestAnimationFrame　sample · 帧调度，可能只做布局　需检查引用处或主题
103.20　中断与停绘 switched · cancelAnimationFrame　window.__handoverProbe.id　需检查引用处或主题
137.44　逐帧调度 settle · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
137.70　逐帧调度 settle · requestAnimationFrame　resolve · 帧调度，可能只做布局　需检查引用处或主题
```

## insights.css

`中枢/AIDEBUG/insights.css`

产品与共享层 · 原清单未列入 · 直接引用 map.css

```text
81.84　样式过渡 body.reduce-motion .hq *,body:is([data-visible=false],[data-ui-hidden=true]) .hq *　transition · none!important　此处停用或暂停
81.110　样式动画 body.reduce-motion .hq *,body:is([data-visible=false],[data-ui-hidden=true]) .hq *　animation · none!important　此处停用或暂停
82.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
82.46　样式过渡 .hq *　transition · none!important　此处停用或暂停
82.72　样式动画 .hq *　animation · none!important　此处停用或暂停
```

## launcher-check.cjs

`中枢/AIDEBUG/launcher-check.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
75.33　逐帧调度 tick · requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
85.97　逐帧调度 tick · requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
```

## library-preview.mjs

`中枢/AIDEBUG/library-preview.mjs`

工程工具 · 原登记消费 box.infinite-canvas、box.agent-conversation、box.agent-sidebar、box.session-return、box.spatial-domain、box.os-window · 直接引用 board-observer.mjs、map.mjs、visualizers.mjs

```text
136.3　共用动效 motionSample · animateUI　{kind:quick?'fast':'move'} · [{transform:'translateX(0)'},{transform: translateX(${end}px) },{transform:'translateX(0)'}]　共用动效入口
138.38　中断与停绘 motionSample · cancelMotion　mark　同文件含动效偏好线索
156.79　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
185.66　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
198.25　逐帧调度 scheduleFit · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
201.28　中断与停绘 domainSample · win.cancelAnimationFrame　fitFrame　同文件含动效偏好线索
219.27　逐帧调度 scheduleUpdate · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
223.17　中断与停绘 release · win.cancelAnimationFrame　sizeFrame　同文件含动效偏好线索
225.12　中断与停绘 release · cancelMotion　host.frame　同文件含动效偏好线索
248.27　共用动效 animate · animateUI　{key:'window-fit'} · frames　共用动效入口
248.86　中断与停绘 stopMotion · cancelMotion　node　同文件含动效偏好线索
252.4　共用动效 open · animateUI　{key:'window-show'} · [{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}]　共用动效入口
265.29　逐帧调度 windowSample · win.requestAnimationFrame　syncPlane · 帧调度，可能只做布局　同文件含动效偏好线索
268.42　中断与停绘 windowSample · win.cancelAnimationFrame　planeFrame　同文件含动效偏好线索
352.15　逐帧调度 id.thought-view · doc.defaultView.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
353.16　中断与停绘 id.thought-view · doc.defaultView.cancelAnimationFrame　frame　同文件含动效偏好线索
386.58　共用动效 fb.toast · animateUI　默认参数 · [{opacity:0},{opacity:1}]　共用动效入口
387.24　中断与停绘 fb.toast · cancelMotion　notice　同文件含动效偏好线索
```

## map.css

`中枢/AIDEBUG/map.css`

产品与共享层 · 原登记消费 token.glass、ctrl.composer、id.chat-column、box.topbar-glass · 直接引用 hub-window.html、index.html

```text
36.2　时间与曲线令牌 --hub-curve　--hub-curve · var(--ui-ease,cubic-bezier(.18,.76,.24,1))　同段样式含降动效条件
104.58　样式动画 .hub-live-links [data-tracked] .hub-arc-base　animation · hub-track var(--hub-duration,640ms) ease-out var(--hub-lag,0ms) both　同段样式含降动效条件
107.2　样式动画 .hub-circuits .hub-arc-beam　animation · hub-flow var(--hub-travel,480ms) linear var(--hub-lag,0ms) both　同段样式含降动效条件
109.49　样式动画 .hub-live-links [data-kind=order] .hub-arc-beam　animation-duration · 2.1s　同段样式含降动效条件
109.73　样式动画 .hub-live-links [data-kind=order] .hub-arc-beam　animation-iteration-count · infinite　同段样式含降动效条件　循环，复核隐藏后停绘
110.1　关键帧 hub-flow　stroke-dashoffset, opacity · 0% → 15%,78% → 100%　同段样式含降动效条件
113.1　关键帧 hub-track　opacity · 0%,100% → 12%,57%　同段样式含降动效条件
116.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
198.27　样式动画 #hub-view .hub-readout-demo :is(dialog.hv-dialog,.hv-menu)　animation · none　此处停用或暂停
198.42　样式过渡 #hub-view .hub-readout-demo :is(dialog.hv-dialog,.hv-menu)　transition · none　此处停用或暂停
219.47　样式动画 .hub-readout-demo .hv-ui-live[inert] *, .hub-readout-demo .hv-ui-live[inert] *::before, .hub-readout-demo .hv-ui-live[inert] *::after　animation · none!important　此处停用或暂停
219.72　样式过渡 .hub-readout-demo .hv-ui-live[inert] *, .hub-readout-demo .hv-ui-live[inert] *::before, .hub-readout-demo .hv-ui-live[inert] *::after　transition · none!important　此处停用或暂停
234.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
235.54　样式动画 body:not(.reduce-motion) .hub-readout:not([hidden])　animation · hub-read-in 140ms var(--hub-curve) both　选择条件排除降动效
236.108　样式动画 body:not(.reduce-motion) .hub-readout:not([hidden]) :is(.hub-flow,.hub-readout-moments,.hub-readout-demo)　animation · hub-graph-in 175ms var(--hub-curve) both　选择条件排除降动效
238.58　样式动画 body:not(.reduce-motion) #city-search:not([hidden]),body:not(.reduce-motion) .city-area:not([hidden]), body:not(.reduce-motion) .hub-metric-hint…　animation · hub-graph-in var(--ui-fast,160ms) var(--hub-curve) both　选择条件排除降动效
239.2　关键帧 hub-read-in　opacity, translate · from → to　选择条件排除降动效
240.2　关键帧 hub-graph-in　opacity, translate · from → to　选择条件排除降动效
279.30　样式过渡 .hub-network .hub-node-label　transition · none!important　此处停用或暂停
279.56　样式动画 .hub-network .hub-node-label　animation · none!important　此处停用或暂停
280.133　样式过渡 .hub-stage:is([data-dragging=true],[data-orbiting],[data-moving=true]) :is(.hub-neuron,.hub-synapse,.hub-node-ring,.hub-node-glyph)　transition · none!important　此处停用或暂停
285.2　样式过渡 .hub-synapse　transition · opacity 90ms ease-out,stroke-opacity 90ms ease-out,stroke-width 90ms ease-out,stroke 90ms ease-out　同段样式含降动效条件
358.2　样式过渡 .hub-map button.hub-back-fab　transition · color 140ms ease,background-color 140ms ease　同段样式含降动效条件
372.2　样式过渡 .hub-workbench　transition · opacity var(--ui-fast,160ms) var(--hub-curve),translate var(--ui-fast,160ms) var(--hub-curve)　同段样式含降动效条件
374.87　样式过渡 .hub-workbench[inert]　transition-duration · 82ms　同段样式含降动效条件
375.17　入场初态 .hub-workbench:not([inert])　opacity .65, translate var(--hub-arrive,0 4px)　同段样式含降动效条件
401.28　样式过渡 .hub-node-detail .hub-stat　transition · color var(--ui-fast,160ms) var(--hub-curve),background-color var(--ui-fast,160ms) var(--hub-curve)　同段样式含降动效条件
420.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
420.72　样式动画 .hub-workbench .hub-node-content　animation · none!important　此处停用或暂停
421.53　样式动画 body.reduce-motion .hub-workbench .hub-node-content　animation · none!important　此处停用或暂停
435.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
436.74　样式动画 body:not(.reduce-motion) .hub-workbench:not([hidden]) .hub-node-content　animation · hub-reveal .26s var(--hub-curve) both　选择条件排除降动效
437.2　关键帧 hub-reveal　opacity, transform · from → to　选择条件排除降动效
522.103　样式过渡 .hub-ring-fg,#hub-io-in,#hub-io-out　transition · stroke-dashoffset .4s var(--ui-ease,ease)　同段样式含降动效条件
567.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
567.55　样式过渡 .hub-stat svg *　transition · none!important　此处停用或暂停
568.32　样式过渡 .reduce-motion .hub-stat svg *　transition · none!important　此处停用或暂停
783.1　动效偏好 @media (prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
784.48　样式过渡 body:not(.reduce-motion) .hv-domain .hv-place　transition · translate .18s cubic-bezier(.4,0,.2,1),color .14s,border-color .14s,background-color .14s,scale .14s　选择条件排除降动效
785.97　样式过渡 body:not(.reduce-motion) .hv-domain:is([data-phase=expanding],[data-phase=expanded]) .hv-place　transition-duration · .22s　选择条件排除降动效
785.122　样式过渡 body:not(.reduce-motion) .hv-domain:is([data-phase=expanding],[data-phase=expanded]) .hv-place　transition-timing-function · cubic-bezier(.16,.78,.18,1)　选择条件排除降动效
843.144　样式过渡 .hv-glide-menu>.glide　transition · translate var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
845.34　样式过渡 .hv-glide-menu>.glide[data-jump]　transition · none　此处停用或暂停
854.177　样式动画 body.reduce-motion :is(.hub-synapse,.hub-neuron,.hub-node-glyph,.hub-node-ring,.hub-back-fab,.hub-network,.hub-workbench,.hub-readout,#city-sear…　animation · none!important　此处停用或暂停
854.202　样式过渡 body.reduce-motion :is(.hub-synapse,.hub-neuron,.hub-node-glyph,.hub-node-ring,.hub-back-fab,.hub-network,.hub-workbench,.hub-readout,#city-sear…　transition · none!important　此处停用或暂停
855.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
855.196　样式动画 :is(.hub-synapse,.hub-neuron,.hub-node-glyph,.hub-node-ring,.hub-back-fab,.hub-network,.hub-workbench,.hub-readout,#city-search,.city-area,.hub-…　animation · none!important　此处停用或暂停
855.221　样式过渡 :is(.hub-synapse,.hub-neuron,.hub-node-glyph,.hub-node-ring,.hub-back-fab,.hub-network,.hub-workbench,.hub-readout,#city-search,.city-area,.hub-…　transition · none!important　此处停用或暂停
960.154　样式过渡 .hv-demo-composer::after　transition · background-color 160ms ease,box-shadow 160ms ease　同段样式含降动效条件　绘制变化，复核长帧
962.163　样式动画 .hv-demo-composer .sub-input-caret　animation · caret-idle 1.2s steps(1,end) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
1079.47　样式过渡 .city-guide button,.city-relations button　transition · background-color var(--ui-fast,160ms) var(--hub-curve),color var(--ui-fast,160ms) var(--hub-curve)　同段样式含降动效条件
1295.38　样式动画 #hub-view .hub-scene .hv-ui-live[inert] :is(dialog.hv-dialog,.hv-menu)　animation · none　此处停用或暂停
1295.53　样式过渡 #hub-view .hub-scene .hv-ui-live[inert] :is(dialog.hv-dialog,.hv-menu)　transition · none　此处停用或暂停
```

## map.mjs

`中枢/AIDEBUG/map.mjs`

工程工具 · 原登记消费 box.infinite-canvas、box.spatial-domain、ctrl.composer、id.chat-column · 直接引用 hub-window.mjs、app.mjs

```text
419.19　动效偏好 setupHubProgram · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
937.58　逐帧调度 setupHubProgram · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
942.17　中断与停绘 detachBrief · win.cancelAnimationFrame　briefFrame　同文件含动效偏好线索
1393.16　中断与停绘 stopSignalLoop · win.cancelAnimationFrame　signalRaf　同文件含动效偏好线索
1417.56　逐帧调度 tick · win.requestAnimationFrame　tick · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
1420.27　逐帧调度 startSignal · win.requestAnimationFrame　tick · 帧调度，可能只做布局　同文件含动效偏好线索
1950.5　中断与停绘 cancel · win.cancelAnimationFrame　frame　同文件含动效偏好线索
1961.10　逐帧调度 clearPin · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
2134.18　浏览器动画 focusAndInspectNode · docViewEl.animate　{id:'hub-content',duration:115,easing:'cubic-bezier(.2,.74,.22,1)'} · [{opacity:.52},{opacity:1}]　同文件含动效偏好线索　直接动画，核对打断与恢复
2147.22　画布入口 measureWithFont · doc.createElement('canvas').getContext　'2d'　同文件含动效偏好线索
2147.22　画布入口 measureWithFont · doc.createElement　创建画布　同文件含动效偏好线索
2557.13　逐帧调度 setupHubProgram · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
2777.109　中断与停绘 stop · win.cancelAnimationFrame　reframeId　同文件含动效偏好线索
```

## menu-check.cjs

`中枢/AIDEBUG/menu-check.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
31.17　画布入口 measure · document.createElement('canvas').getContext　'2d'　同文件含动效偏好线索
31.17　画布入口 measure · document.createElement　创建画布　同文件含动效偏好线索
49.63　动效偏好 measure · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## motion-samples.mjs

`中枢/AIDEBUG/motion-samples.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
344.10　共用动效 play · animateUI　{ key:symbol, delay, iterations:1, fill:'backwards', easing:segmented?'linear':easing, ...(typeof duration===… · segmented ? frames.map(frame=>({...frame,easing})) : frames　共用动效入口
369.52　中断与停绘 stop · cancelMotion　target　同文件含动效偏好线索
373.38　动效偏好 start · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
```

## neural-audit.cjs

`中枢/AIDEBUG/neural-audit.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
16.73　逐帧调度 frame · requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
```

## neural-check.cjs

`中枢/AIDEBUG/neural-check.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
296.57　画布入口 probeGeometry · canvas.getContext　'2d'　需检查引用处或主题
383.7　画布入口 fallbackWhileReading · c.getContext　'2d'　需检查引用处或主题
432.4　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
434.3　逐帧调度 flightSample · requestAnimationFrame　sample · 帧调度，可能只做布局　需检查引用处或主题
```

## neural-chip.mjs

`中枢/AIDEBUG/neural-chip.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs、neural-labels.mjs

```text
73.16　浏览器动画 animate · element.animate　timing · frames　需检查引用处或主题　直接动画，核对打断与恢复
```

## neural-energy.cjs

`中枢/AIDEBUG/neural-energy.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
48.88　动效偏好 haloProbe · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## neural-load.cjs

`中枢/AIDEBUG/neural-load.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
36.17　画布入口 sampleRenderer · document.createElement　创建画布　需检查引用处或主题
53.15　画布入口 sampleRenderer · canvas.getContext　'2d'　需检查引用处或主题
58.35　逐帧调度 sampleRenderer · requestAnimationFrame　r · 帧调度，可能只做布局　需检查引用处或主题
```

## neural-renderer.mjs

`中枢/AIDEBUG/neural-renderer.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
638.37　画布入口 load · canvas.getContext　'2d'　需检查引用处或主题
647.7　画布入口 restore · canvas.getContext　'2d'　需检查引用处或主题
684.12　画布入口 paint · canvas.ownerDocument.createElement　创建画布　需检查引用处或主题
686.12　画布入口 paint · overlay.getContext　'2d'　需检查引用处或主题
```

## neural-scene.mjs

`中枢/AIDEBUG/neural-scene.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
73.19　逐帧调度 schedule · win.requestAnimationFrame　step · 帧调度，可能只做布局　需检查引用处或主题
104.13　中断与停绘 end · win.cancelAnimationFrame　frame　需检查引用处或主题
```

## partners.cjs

`中枢/AIDEBUG/partners.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
360.7　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
```

## reading-attachments.cjs

`中枢/AIDEBUG/reading-attachments.cjs`

工程工具 · 原清单未列入 · 直接引用 reading.cjs

```text
24.41　逐帧调度 frame · requestAnimationFrame　resolve · 帧调度，可能只做布局　需检查引用处或主题
```

## reading-history.cjs

`中枢/AIDEBUG/reading-history.cjs`

工程工具 · 原清单未列入 · 直接引用 reading.cjs

```text
9.32　逐帧调度 wait · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
9.58　逐帧调度 wait · requestAnimationFrame　r · 帧调度，可能只做布局　需检查引用处或主题
```

## reading-scales.cjs

`中枢/AIDEBUG/reading-scales.cjs`

工程工具 · 原清单未列入 · 直接引用 reading.cjs

```text
24.36　逐帧调度 frame · requestAnimationFrame　r · 帧调度，可能只做布局　需检查引用处或主题
```

## reading.cjs

`中枢/AIDEBUG/reading.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
44.44　逐帧调度 frame · requestAnimationFrame　resolve · 帧调度，可能只做布局　同文件含动效偏好线索
102.24　画布入口 document.createElement　创建画布　同文件含动效偏好线索
103.21　画布入口 source.getContext　'2d'　同文件含动效偏好线索
179.38　逐帧调度 settle · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
179.64　逐帧调度 settle · requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
234.37　逐帧调度 frame · requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
```

## replays.cjs

`中枢/AIDEBUG/replays.cjs`

工程工具 · 原清单未列入 · 直接引用 office.cjs

```text
589.19　画布入口 pagination · document.createElement　创建画布　同文件含动效偏好线索
590.16　画布入口 pagination · canvas.getContext　'2d'　同文件含动效偏好线索
954.141　动效偏好 topbar · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
1162.41　逐帧调度 topbar · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
1162.67　逐帧调度 topbar · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
1724.15　逐帧调度 frame · requestAnimationFrame　frame · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
1726.5　逐帧调度 observe · requestAnimationFrame　frame · 帧调度，可能只做布局　同文件含动效偏好线索
1971.64　动效偏好 appearance · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
1984.17　画布入口 appearance · document.createElement　创建画布　同文件含动效偏好线索
1985.12　画布入口 appearance · canvas.getContext　'2d'　同文件含动效偏好线索
2020.44　画布入口 appearance · c.getContext　'2d'　同文件含动效偏好线索
2563.57　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
2564.13　逐帧调度 onSend · requestAnimationFrame　sample · 帧调度，可能只做布局　同文件含动效偏好线索
2568.68　中断与停绘 watchEyraExecution · cancelAnimationFrame　trace.raf　同文件含动效偏好线索
3086.64　逐帧调度 step · requestAnimationFrame　step · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
3087.6　逐帧调度 eyra · requestAnimationFrame　step · 帧调度，可能只做布局　同文件含动效偏好线索
3193.18　动效偏好 eyra · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
3415.7　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
3416.8　逐帧调度 workspace · requestAnimationFrame　sample · 帧调度，可能只做布局　同文件含动效偏好线索
3447.6　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
3449.5　逐帧调度 workspace · requestAnimationFrame　sample · 帧调度，可能只做布局　同文件含动效偏好线索
3458.109　动效偏好 workspace · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
3640.39　逐帧调度 workspace · requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
4190.71　动效偏好 exercise · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
4193.33　逐帧调度 exercise · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
4193.59　逐帧调度 exercise · requestAnimationFrame　resolve · 帧调度，可能只做布局　同文件含动效偏好线索
4259.33　逐帧调度 exercise · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
4259.59　逐帧调度 exercise · requestAnimationFrame　resolve · 帧调度，可能只做布局　同文件含动效偏好线索
4445.52　逐帧调度 nextPaint · requestAnimationFrame　resolve · 帧调度，可能只做布局　同文件含动效偏好线索
5109.19　画布入口 center · sigCanvas.getContext　'2d'　同文件含动效偏好线索
5135.64　画布入口 center · canvas.getContext　'2d'　同文件含动效偏好线索
5704.32　逐帧调度 center · requestAnimationFrame　resolve · 帧调度，可能只做布局　同文件含动效偏好线索
5817.33　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
5819.5　逐帧调度 center · requestAnimationFrame　sample · 帧调度，可能只做布局　同文件含动效偏好线索
5852.23　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
5853.6　逐帧调度 center · requestAnimationFrame　sample · 帧调度，可能只做布局　同文件含动效偏好线索
6897.105　动效偏好 sample · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
6965.139　逐帧调度 frame · requestAnimationFrame　frame · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
6966.16　逐帧调度 sample · requestAnimationFrame　frame · 帧调度，可能只做布局　同文件含动效偏好线索
6971.29　中断与停绘 sample · cancelAnimationFrame　r.request　同文件含动效偏好线索
```

## studio-recovery.cjs

`中枢/AIDEBUG/studio-recovery.cjs`

工程工具 · 原清单未列入 · 直接引用 studio.cjs

```text
179.48　画布入口 document.createElement　创建画布　需检查引用处或主题
180.43　画布入口 canvas.getContext　'2d'　需检查引用处或主题
```

## studio.cjs

`中枢/AIDEBUG/studio.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
162.17　画布入口 document.createElement　创建画布　同文件含动效偏好线索
162.52　画布入口 canvas.getContext　'2d'　同文件含动效偏好线索
536.70　动效偏好 matchMedia　系统或程序动效偏好　同文件含动效偏好线索
747.37　逐帧调度 frame · requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
```

## visualizers.mjs

`中枢/AIDEBUG/visualizers.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
129.62　动效偏好 settings · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```
