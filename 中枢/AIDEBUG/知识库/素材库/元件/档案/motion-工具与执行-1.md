# 动效 · 工具与执行

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## desktop.css

`核心/OS/Tool/base/official/terminal/presentation/desktop.css`

产品与共享层 · 原清单未列入

```text
21.214　样式动画 .desktop-terminal-view .run-bar::after　animation · run-flow 1.6s cubic-bezier(.45,0,.55,1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
22.1　关键帧 run-flow　transform · from → to　同段样式含降动效条件
25.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
25.64　样式动画 .desktop-terminal-view *　animation · none!important　此处停用或暂停
25.89　样式过渡 .desktop-terminal-view *　transition · none!important　此处停用或暂停
26.55　样式动画 .reduce-motion .desktop-terminal-view .run-bar::after　animation · none　此处停用或暂停
```

## desktop.mjs

`核心/OS/Tool/base/official/terminal/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 terminal-view.mjs

```text
210.33　中断与停绘 syncPolling · win.cancelAnimationFrame　introFrame　同文件含动效偏好线索
216.67　动效偏好 reduced · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
229.24　中断与停绘 revealOutput · win.cancelAnimationFrame　introFrame　同文件含动效偏好线索
235.25　逐帧调度 step · win.requestAnimationFrame　step · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
236.43　逐帧调度 revealOutput · win.requestAnimationFrame　step · 帧调度，可能只做布局　同文件含动效偏好线索
347.77　中断与停绘 stopFollowing · win.cancelAnimationFrame　introFrame　同文件含动效偏好线索
349.78　逐帧调度 onWheel · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
365.88　中断与停绘 suspend · win.cancelAnimationFrame　introFrame　同文件含动效偏好线索
383.143　中断与停绘 close · win.cancelAnimationFrame　introFrame　同文件含动效偏好线索
```

## card.css

`核心/OS/Tool/base/official/update_plan/presentation/card.css`

产品与共享层 · 原清单未列入 · 直接引用 workspace.css

```text
18.54　样式动画 .in_progress .step-mark　animation · 1.2s ease-in-out 0s infinite normal none running step-breathe　需检查引用处或主题　循环，复核隐藏后停绘
19.1　关键帧 step-breathe　opacity · 50%　需检查引用处或主题
```

## desktop.css

`核心/OS/Tool/base/official/update_plan/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 desktop-shell.css

```text
11.122　样式过渡 .plan-meter span　transition · width var(--t3) var(--ease)　需检查引用处或主题　布局变化，复核重排与命中
20.122　样式动画 .plan-step[data-state=in_progress] .plan-dot　animation · pulse-dot 1.6s ease-in-out infinite　需检查引用处或主题　循环，复核隐藏后停绘
```

## desktop.css

`核心/OS/Tool/base/official/view_image/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 forms.css

```text
4.216　样式过渡 body :is(#stage,.team-exec) .image-frame img　transition · opacity 260ms ease　同段样式含降动效条件
6.220　样式动画 body :is(#stage,.team-exec) .image-view.arrived .image-frame::after　animation · image-scan 1.1s var(--ease) both　同段样式含降动效条件
7.1　关键帧 image-scan　background-position · from → to　同段样式含降动效条件
12.89　样式动画 body :is(#stage,.team-exec) .image-view[data-state=looking] .image-eye　animation · eye-look 1.6s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
13.1　关键帧 eye-look　opacity, scale · 0%,100% → 50%　同段样式含降动效条件
17.338　样式动画 body :is(#stage,.team-exec) .image-view.compact:not([data-state=looking]):not([data-state=failed]) .image-lens　animation · lens-pan 9s ease-in-out infinite alternate　同段样式含降动效条件　循环，复核隐藏后停绘
21.1　关键帧 lens-pan　background-position · 0% → 33% → 66% → 100%　同段样式含降动效条件
22.77　样式动画 body.reduce-motion #stage :is(.image-lens,.image-eye,.image-frame::after)　animation · none!important　此处停用或暂停
```

## desktop.mjs

`核心/OS/Tool/base/official/view_image/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 stage-tools.mjs

```text
40.39　逐帧调度 scheduleCompact · win.requestAnimationFrame　syncCompact · 帧调度，可能只做布局　需检查引用处或主题
44.48　中断与停绘 imageView · win.cancelAnimationFrame　p.view.frame　需检查引用处或主题
```

## desktop.css

`核心/OS/Tool/base/official/web_search/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 forms.css

```text
15.120　样式动画 body :is(#stage,.team-exec) .search-caret　animation · caret-blink 1s steps(1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
17.1　关键帧 caret-blink　opacity · 50%　同段样式含降动效条件
21.88　样式动画 body :is(#stage,.team-exec) .search-hit, body :is(#stage,.team-exec) .search-divider　animation · hit-in var(--ui-enter) var(--ease) both　同段样式含降动效条件
21.139　样式动画 body :is(#stage,.team-exec) .search-hit, body :is(#stage,.team-exec) .search-divider　animation-delay · calc(var(--i,0) * 55ms)　同段样式含降动效条件
22.1　关键帧 hit-in　opacity, translate, filter · from　同段样式含降动效条件　绘制变化，复核长帧
28.171　样式动画 body :is(#stage,.team-exec) .search-skeleton　animation · skeleton 1.3s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
28.217　样式动画 body :is(#stage,.team-exec) .search-skeleton　animation-delay · calc(var(--i,0) * 120ms)　同段样式含降动效条件
29.1　关键帧 skeleton　background-position · from → to　同段样式含降动效条件
36.93　样式动画 body.reduce-motion #stage :is(.search-hit,.search-divider,.search-skeleton,.search-caret)　animation · none!important　此处停用或暂停
```

## desktop.mjs

`核心/OS/Tool/base/official/web_search/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 brief-projection.mjs、stage-tools.mjs、work-surface.mjs

```text
16.16　动效偏好 typeInto · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
20.11　动效偏好 typeInto · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
62.43　逐帧调度 scheduleCompact · win.requestAnimationFrame　syncCompact · 帧调度，可能只做布局　同文件含动效偏好线索
66.52　中断与停绘 fillSearch · win.cancelAnimationFrame　p.searchFrame　同文件含动效偏好线索
```

## projection.css

`核心/OS/Tool/presentation/projection.css`

产品与共享层 · 原清单未列入 · 直接引用 work-surface.css

```text
76.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
76.60　样式动画 .tool-work-surface *　animation · none!important　此处停用或暂停
76.85　样式过渡 .tool-work-surface *　transition · none!important　此处停用或暂停
86.74　样式动画 .tool-work-surface .projection-glyph　animation · brief-signal 2s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
87.1　关键帧 brief-signal　transform, text-shadow · 0%,100% → 45%　同段样式含降动效条件　绘制变化，复核长帧
89.171　样式动画 .brief-journal section[data-writing=true] pre::after　animation · brief-caret .8s steps(2,end) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
90.1　关键帧 brief-caret　opacity · 50%　同段样式含降动效条件
95.57　样式动画 body.reduce-motion .tool-work-surface .projection-glyph　animation · none　此处停用或暂停
```
