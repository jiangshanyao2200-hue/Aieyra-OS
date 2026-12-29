# 动效 · Link 协同

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## desk-art.css

`核心/OS/Program/official/link/product/office/web/desk-art.css`

产品与共享层 · 原清单未列入

```text
4.66　时间与曲线令牌 --arrival　--arrival · 0ms　同段样式含降动效条件
5.70　时间与曲线令牌 --arrival　--arrival · 38ms　同段样式含降动效条件
6.69　时间与曲线令牌 --arrival　--arrival · 76ms　同段样式含降动效条件
7.66　时间与曲线令牌 --arrival　--arrival · 114ms　同段样式含降动效条件
8.68　时间与曲线令牌 --arrival　--arrival · 152ms　同段样式含降动效条件
9.70　时间与曲线令牌 --arrival　--arrival · 190ms　同段样式含降动效条件
10.72　时间与曲线令牌 --arrival　--arrival · 228ms　同段样式含降动效条件
11.72　时间与曲线令牌 --arrival　--arrival · 266ms　同段样式含降动效条件
12.67　时间与曲线令牌 --arrival　--arrival · 54ms　同段样式含降动效条件
27.1　关键帧 link-sweep　stroke-dashoffset, opacity · 0% → 14%,56% → 74%,100%　同段样式含降动效条件
32.1　关键帧 link-navigate　transform · 0%,100% → 43%,52%　同段样式含降动效条件
36.1　关键帧 link-connect　transform · 0%,100% → 45%,56%　同段样式含降动效条件
40.1　关键帧 link-spin　transform · to　同段样式含降动效条件
41.1　关键帧 link-shine　transform · 0%,100% → 44%　同段样式含降动效条件
45.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
49.16　样式动画 & .sweep　animation · link-sweep 2.45s cubic-bezier(.36,.1,.37,.96) infinite　选择条件排除降动效　循环，复核隐藏后停绘
50.17　样式动画 & .glider　animation · link-navigate 3.8s ease-in-out infinite　选择条件排除降动效　循环，复核隐藏后停绘
51.16　样式动画 & .weave　animation · link-connect 3.2s ease-in-out infinite　选择条件排除降动效　循环，复核隐藏后停绘
52.15　样式动画 & .iris　animation · link-spin 3.5s cubic-bezier(.45,.08,.28,1) infinite　选择条件排除降动效　循环，复核隐藏后停绘
53.16　样式动画 & .flare　animation · link-shine 3s ease-in-out infinite　选择条件排除降动效　循环，复核隐藏后停绘
55.82　样式动画 & .portrait:is(.face-workstation,.face-workspace)[data-state=working] .sweep　animation-delay · -1s　选择条件排除降动效
59.55　样式动画 #surface:is([data-moving],[data-arranging]) .studio *, .seat[data-offscreen] :is(.studio *,.status-signal i)　animation-play-state · paused!important　此处停用或暂停
```

## growth-office.css

`核心/OS/Program/official/link/product/office/web/growth-office.css`

产品与共享层 · 原清单未列入

```text
58.69　时间与曲线令牌 --pulse　--pulse · 2.4s　同段样式含降动效条件
68.69　样式动画 #growth-office .gl-desk:not([data-state=working]) .gl-emblem, #growth-office .gl-desk:not([data-state=working]) .gl-emblem :is(*), #growth-offic…　animation · none!important　此处停用或暂停
110.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
111.61　样式动画 body:not(.reduce-motion,[data-visible=false]) .gl-pop-body　animation · gl-reveal .18s ease-out both　选择条件排除降动效
112.2　关键帧 gl-reveal　opacity, transform · from → to　选择条件排除降动效
245.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
246.78　样式动画 body:not(.reduce-motion,[data-visible=false]) #growth-details:not([hidden])　animation · gl-appear .18s ease-out　选择条件排除降动效
247.2　关键帧 gl-appear　opacity, transform · from　选择条件排除降动效
```

## link.css

`核心/OS/Program/official/link/product/office/web/link.css`

产品与共享层 · 原登记消费 box.topbar-glass

```text
37.3　样式过渡 button　transition · background-color 160ms var(--ui-ease,ease),border-color 160ms var(--ui-ease,ease),color 160ms var(--ui-ease,ease)　同段样式含降动效条件
56.44　样式过渡 button.glass-select::after　transition · transform 160ms var(--ui-ease,ease)　同段样式含降动效条件
65.40　样式过渡 .glass-select-list　transition · opacity 140ms ease,transform 140ms ease　同段样式含降动效条件
112.102　样式过渡 #surface:is([data-dragging=true],[data-moving=true]) :is(.seat,.project-zone,#lines path,.seat .art)　transition · none!important　此处停用或暂停
162.40　样式过渡 #lines path　transition · stroke .3s,opacity .3s　同段样式含降动效条件
166.1　关键帧 link-receipt　opacity · from → 45% → to　同段样式含降动效条件
167.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
168.119　样式动画 body:not(.reduce-motion,[data-visible=false]) #surface[data-view=stations]:not([data-stale]) #lines path[data-phase]　animation · link-receipt 1.1s ease-out　选择条件排除降动效
170.32　样式过渡 body.reduce-motion #lines path　transition · none　此处停用或暂停
198.50　样式过渡 .seat .art　transition · opacity .18s ease　同段样式含降动效条件
234.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
236.5　样式过渡 body:not(.reduce-motion,[data-visible=false]) #surface[data-view=stations]:not(.large-team,[data-moving]) .seat:is([data-program],[data-public-s…　transition · opacity .26s,translate .38s cubic-bezier(.16,.76,.24,1) var(--arrival,0s)　选择条件排除降动效
237.5　入场初态 body:not(.reduce-motion,[data-visible=false]) #surface[data-view=stations]:not(.large-team,[data-moving]) .seat:is([data-program],[data-public-s…　opacity .32, translate 0 7px　选择条件排除降动效
263.1　关键帧 signal-flow　transform · 0%,100% → 42% → 68%　同段样式含降动效条件
264.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
265.151　样式动画 body:not(.reduce-motion,[data-visible=false]) #surface[data-view=stations]:not([data-moving]) .seat[data-state=working] .status-signal i　animation · signal-flow .94s ease-in-out infinite　选择条件排除降动效　循环，复核隐藏后停绘
266.32　样式动画 .status-signal i:nth-child(2)　animation-delay · -.35s!important　选择条件排除降动效
267.32　样式动画 .status-signal i:nth-child(3)　animation-delay · -.18s!important　选择条件排除降动效
275.1　关键帧 link-brief-arrive　clip-path, opacity · from → to　同段样式含降动效条件　绘制变化，复核长帧
276.1　关键帧 link-brief-read　transform · 0%,14%,100% → 50%,64%　同段样式含降动效条件
280.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
282.31　样式动画 & .seat-brief:not(:empty)　animation · link-brief-arrive .5s cubic-bezier(.2,.8,.38,1)　选择条件排除降动效
285.28　样式动画 &>span　animation · link-brief-read var(--read-time) ease-in-out infinite　选择条件排除降动效　循环，复核隐藏后停绘
287.66　样式动画 &:is(:hover,:focus-within,[data-offscreen]) .seat-brief>span　animation-play-state · paused　此处停用或暂停
289.64　样式动画 #surface:is([data-moving],[data-arranging]) .seat-brief>span　animation-play-state · paused!important　此处停用或暂停
292.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
316.70　样式动画 .seat:is([data-state=deferred],[data-state=paused]) .status-signal i　animation · none　此处停用或暂停
401.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
403.94　样式动画 body:not(.reduce-motion,[data-visible=false]) #station-note:not([hidden]) .status-signal i　animation · signal-flow .94s ease-in-out infinite　选择条件排除降动效　循环，复核隐藏后停绘
405.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
443.3　样式过渡 .project-zone　transition · transform .42s cubic-bezier(.22,.78,.25,1),width .42s cubic-bezier(.22,.78,.25,1)　同段样式含降动效条件　布局变化，复核重排与命中
520.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
521.95　样式动画 body:not(.reduce-motion):not([data-visible=false]) .feed-row[data-kind=working] [data-icon]　animation · link-signal 2.2s ease-in-out infinite　选择条件排除降动效　循环，复核隐藏后停绘
578.1　关键帧 link-signal　opacity, transform · 50%　同段样式含降动效条件
579.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
580.173　样式动画 body:not(.reduce-motion,[data-visible=false]) :is(.gl-sync:is([data-sync=retrying],[data-sync=loading],[data-sync=syncing]),#connection[data-sta…　animation · link-signal 1.65s ease-in-out infinite　选择条件排除降动效　循环，复核隐藏后停绘
592.29　样式动画 .speech　animation · speech-in .22s cubic-bezier(.2,.8,.3,1)　同段样式含降动效条件
602.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
603.82　样式过渡 body:not(.reduce-motion,[data-visible=false]) .speech[data-fading]　transition · opacity var(--speech-fade,600ms) linear　选择条件排除降动效
605.1　关键帧 speech-in　opacity, transform · from → to　同段样式含降动效条件
617.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
618.26　样式过渡 .seat .art,#lines path　transition · none　此处停用或暂停
619.37　样式动画 .speech,#station-note,.seat svg *　animation · none　此处停用或暂停
621.47　样式动画 body.reduce-motion :is(#station-note,.speech)　animation · none　此处停用或暂停
622.57　样式过渡 body:is(.reduce-motion,[data-visible=false]) .seat .art　transition · none　此处停用或暂停
630.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
631.16　样式过渡 .project-zone　transition-duration · .26s　选择条件排除降动效
642.79　样式动画 body[data-visible=false] :is(.seat,.seat *,.speech,#station-note,#lines path)　animation-play-state · paused!important　此处停用或暂停
642.117　样式过渡 body[data-visible=false] :is(.seat,.seat *,.speech,#station-note,#lines path)　transition · none!important　此处停用或暂停
687.28　样式过渡 .seat[data-pair] .portrait　transition · opacity .16s ease　同段样式含降动效条件
693.81　样式过渡 body.reduce-motion .seat[data-pair] .portrait,body.reduce-motion #surface .seat　transition · none　此处停用或暂停
694.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
694.66　样式过渡 .seat[data-pair] .portrait　transition · none　此处停用或暂停
696.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
697.36　样式过渡 #surface:not([data-moving]) .seat　transition · opacity .16s cubic-bezier(.2,.75,.24,1)　选择条件排除降动效
```

## link.mjs

`核心/OS/Program/official/link/product/office/web/link.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas

```text
101.16　逐帧调度 resized · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
131.15　动效偏好 matchMedia　系统或程序动效偏好　同文件含动效偏好线索
212.3　中断与停绘 flushPan · cancelAnimationFrame　panFrame　同文件含动效偏好线索
219.29　逐帧调度 paint · requestAnimationFrame　flushPan · 帧调度，可能只做布局　同文件含动效偏好线索
222.18　中断与停绘 paint · cancelAnimationFrame　panFrame　同文件含动效偏好线索
294.2　中断与停绘 finishSeat · cancelAnimationFrame　g.tick　同文件含动效偏好线索
355.21　逐帧调度 move · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
425.20　中断与停绘 cancelPortraitRead · cancelAnimationFrame　portraitFrame　同文件含动效偏好线索
446.35　逐帧调度 schedulePlaceTools · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
556.41　逐帧调度 requestAnimationFrame　applySurfaceResize · 帧调度，可能只做布局　同文件含动效偏好线索
570.3　中断与停绘 cancelAnimationFrame　publicFrame　同文件含动效偏好线索
573.20　中断与停绘 cancelAnimationFrame　toolSizeFrame　同文件含动效偏好线索
633.2　中断与停绘 finishArrangement · cancelAnimationFrame　movingLayout　同文件含动效偏好线索
643.18　中断与停绘 arrange · cancelAnimationFrame　movingLayout　同文件含动效偏好线索
664.31　逐帧调度 frame · requestAnimationFrame　frame · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
692.37　逐帧调度 requestAnimationFrame　applyRouteGaps · 帧调度，可能只做布局　同文件含动效偏好线索
885.39　逐帧调度 draw · requestAnimationFrame　applyRouteGaps · 帧调度，可能只做布局　同文件含动效偏好线索
1003.7　浏览器动画 showStationEvents · flash.animate　{duration:1050,easing:'cubic-bezier(.2,.75,.3,1)'} · [{opacity:.95,transform:'translateY(4px)'},{opacity:0,transform:'translateY(-28px)'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
1235.53　动效偏好 setupMotion　系统或程序动效偏好　同文件含动效偏好线索
1252.35　逐帧调度 requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
1276.152　中断与停绘 cancelAnimationFrame　toolSizeFrame　同文件含动效偏好线索
1276.226　中断与停绘 cancelAnimationFrame　surfaceSizeFrame　同文件含动效偏好线索
1276.304　中断与停绘 cancelAnimationFrame　routeGapsFrame　同文件含动效偏好线索
```

## partners.mjs

`核心/OS/Program/official/link/product/office/web/partners.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 link.mjs

```text
143.44　中断与停绘 cancelMeasure · cancelAnimationFrame　measureFrame　需检查引用处或主题
146.33　逐帧调度 scheduleMeasure · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## station-glance.mjs

`核心/OS/Program/official/link/product/office/web/station-glance.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
152.31　逐帧调度 schedule · requestAnimationFrame　flush · 帧调度，可能只做布局　需检查引用处或主题
180.20　中断与停绘 disconnect · cancelAnimationFrame　flushFrame　需检查引用处或主题
```

## station-proof.mjs

`核心/OS/Program/official/link/product/office/web/station-proof.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
118.14　中断与停绘 clear · win.cancelAnimationFrame　frame　需检查引用处或主题
141.11　逐帧调度 settled · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```
