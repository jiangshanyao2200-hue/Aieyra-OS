# 动效 · 共用界面

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-conversation.css

`中枢/UI/agent-conversation.css`

产品与共享层 · 原清单未列入 · 直接引用 hub-window.html、workspace.css

```text
25.3　样式过渡 .agent-conversation .agent-conversation-collapse　transition · background-color .16s ease,opacity .16s ease　同段样式含降动效条件
57.3　样式过渡 .agent-conversation-composer　transition · border-color .16s ease,background-color .16s ease　同段样式含降动效条件
93.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
93.61　样式过渡 .agent-conversation *　transition · none!important　此处停用或暂停
94.42　样式过渡 body.reduce-motion .agent-conversation *　transition · none!important　此处停用或暂停
118.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
119.48　样式过渡 body:not(.reduce-motion) .agent-sidebar-tray　transition · grid-template-rows .18s var(--ui-ease,ease-out),opacity .14s ease　选择条件排除降动效　布局变化，复核重排与命中
143.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
144.57　样式过渡 body:not(.reduce-motion) .agent-sidebar-resize::after　transition · height .16s ease,opacity .16s ease,background-color .16s ease　选择条件排除降动效　布局变化，复核重排与命中
145.43　样式动画 body:not(.reduce-motion) .agent-sidebar　animation · agent-sidebar-in var(--ui-enter,220ms) var(--ui-ease,ease-out)　选择条件排除降动效
147.1　关键帧 agent-sidebar-in　opacity, translate · from　同段样式含降动效条件
```

## agent-sidebar.mjs

`中枢/UI/agent-sidebar.mjs`

产品与共享层 · 原登记实现 box.agent-sidebar · 直接引用 library-preview.mjs、model-picker.mjs、studio.mjs

```text
96.21　逐帧调度 move · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
102.5　中断与停绘 cancel · win.cancelAnimationFrame　frame　需检查引用处或主题
```

## chat-tool-stream.css

`中枢/UI/chat-tool-stream.css`

产品与共享层 · 原清单未列入 · 直接引用 conversation.html、folded-overlay.html、index.html

```text
122.3　样式动画 body .thought-view .tv-new　animation · aieyraThoughtCalmIn 260ms ease-out both　同段样式含降动效条件
124.1　关键帧 aieyraThoughtCalmIn　opacity, filter · 0% → 100%　同段样式含降动效条件　绘制变化，复核长帧
144.3　样式动画 body .typing > :is(p,h1,h2,h3,h4,blockquote):last-child::after, body .typing > [data-content-schema="aieyra.content.quote/1"]:last-child > block…　animation · aieyraStreamCaret 820ms ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
150.1　关键帧 aieyraStreamCaret　opacity · 0%, 100% → 50%　同段样式含降动效条件
303.3　样式动画 .aieyra-t-row　animation · aieyraToolIn 340ms cubic-bezier(0.2, 0.94, 0.28, 1) backwards　同段样式含降动效条件
305.1　关键帧 aieyraToolIn　opacity, transform · 0% → 100%　同段样式含降动效条件
336.3　样式过渡 .aieyra-t-icon .t-edge　transition · stroke 240ms ease　同段样式含降动效条件
345.3　样式过渡 .aieyra-t-icon .t-flow　transition · opacity 280ms ease　同段样式含降动效条件
370.3　样式动画 .aieyra-t-row[data-state="running"] .aieyra-t-icon .t-flow　animation · aieyraWhiteFlow 1.45s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
373.3　样式动画 .aieyra-t-row[data-state="running"] .aieyra-t-icon::after　animation · aieyraWhitePulse 1.9s cubic-bezier(0.2, 0.72, 0.3, 1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
376.3　样式动画 .aieyra-t-row[data-state="running"] .aieyra-t-icon svg.t-glyph　animation · aieyraGlyphAlive 1.55s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
379.3　样式动画 .aieyra-t-row[data-state="running"][data-kind="search"] .aieyra-t-icon svg.t-glyph　animation · aieyraGlyphSearch 1.6s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
382.3　样式动画 .aieyra-t-row[data-state="running"][data-kind="patch"] .aieyra-t-icon svg.t-glyph　animation · aieyraGlyphPatch 1.2s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
385.3　样式动画 .aieyra-t-row[data-state="running"][data-kind="plan"] .aieyra-t-icon svg.t-glyph　animation · aieyraGlyphPlan 1.5s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
388.3　样式动画 .aieyra-t-row[data-state="running"][data-kind="web"] .aieyra-t-icon svg.t-glyph　animation · aieyraWhiteFlow 3.2s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
391.3　样式动画 .aieyra-t-row[data-state="running"][data-kind="batch"] .aieyra-t-icon svg.t-glyph　animation · aieyraGlyphBatch 1.3s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
393.1　关键帧 aieyraGlyphSearch　transform · 0%, 100% → 35% → 70%　同段样式含降动效条件
398.1　关键帧 aieyraGlyphPatch　transform · 0%, 100% → 50%　同段样式含降动效条件
402.1　关键帧 aieyraGlyphPlan　opacity, transform · 0%, 100% → 50%　同段样式含降动效条件
406.1　关键帧 aieyraGlyphBatch　transform · 0%, 100% → 50%　同段样式含降动效条件
416.3　样式动画 .aieyra-t-row:not([data-state="running"]) .aieyra-t-icon .t-flow, .aieyra-t-row[data-state="done"] .aieyra-t-icon::after　animation · none　此处停用或暂停
420.3　样式动画 .aieyra-t-row[data-state="done"] .aieyra-t-icon svg.t-glyph　animation · none　此处停用或暂停
450.3　样式过渡 .aieyra-t-node-pill　transition · background 160ms ease, border-color 160ms ease　同段样式含降动效条件
478.1　关键帧 aieyraWhiteFlow　transform · to　同段样式含降动效条件
479.1　关键帧 aieyraWhitePulse　opacity, transform · 0% → 22% → 100%　同段样式含降动效条件
484.1　关键帧 aieyraGlyphAlive　opacity, transform · 0%, 100% → 50%　同段样式含降动效条件
533.3　样式动画 .aieyra-t-reaction　animation · aieyraToolIn 240ms ease-out both　同段样式含降动效条件
570.3　样式过渡 .aieyra-t-detail　transition · max-height 280ms cubic-bezier(0.22, 0.84, 0.28, 1), opacity 220ms ease, margin-top 240ms ease　同段样式含降动效条件　布局变化，复核重排与命中
642.3　样式过渡 .aieyra-t-stream　transition · max-height 240ms cubic-bezier(0.22, 0.84, 0.28, 1)　同段样式含降动效条件　布局变化，复核重排与命中
716.3　样式动画 .aieyra-t-thumb-scan　animation · aieyraScan 1.7s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
719.1　关键帧 aieyraScan　top, opacity · 0% → 50% → 100%　同段样式含降动效条件　布局变化，复核重排与命中
778.3　样式动画 .aieyra-t-batch-item　animation · aieyraToolIn 220ms ease-out both　同段样式含降动效条件
789.3　样式动画 .aieyra-t-batch-item[data-state="running"] .aieyra-t-batch-dot　animation · aieyraGlyphAlive 1.1s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
827.3　样式动画 .aieyra-delegate-panel　animation · aieyraDelegateEnter 320ms cubic-bezier(0.22, 0.88, 0.28, 1) both　同段样式含降动效条件
836.1　关键帧 aieyraDelegateEnter　opacity, transform · 0% → 100%　同段样式含降动效条件
890.3　样式动画 .aieyra-delegate-panel[data-state="running"] .aieyra-delegate-dot　animation · aieyraGlyphAlive 1.3s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
990.3　样式动画 .aieyra-delegate-step　animation · aieyraToolIn 200ms ease-out both　同段样式含降动效条件
1018.3　样式动画 .aieyra-delegate-step[data-state="running"] .aieyra-delegate-step-glyph　animation · aieyraGlyphAlive 1.3s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
1096.3　样式过渡 .aieyra-t-plan-bar > i　transition · width 320ms cubic-bezier(0.22, 0.84, 0.28, 1)　同段样式含降动效条件　布局变化，复核重排与命中
1123.3　样式动画 .aieyra-t-plan-change-tag　animation · aieyraPlanFlash 900ms ease-out both　同段样式含降动效条件
1134.3　样式动画 .aieyra-t-plan-step[data-changed="true"]　animation · aieyraPlanFlash 1100ms ease-out both　同段样式含降动效条件
1136.1　关键帧 aieyraPlanFlash　opacity, transform · 0% → 100%　同段样式含降动效条件
1171.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
1177.65　样式动画 .aieyra-tool-stream,.aieyra-tool-stream *,.aieyra-tool-stream *::after,.aieyra-tool-stream *::before, body .thought-view .tv-new, body .typing >…　animation · none!important　此处停用或暂停
1177.90　样式过渡 .aieyra-tool-stream,.aieyra-tool-stream *,.aieyra-tool-stream *::after,.aieyra-tool-stream *::before, body .thought-view .tv-new, body .typing >…　transition · none!important　此处停用或暂停
1185.77　样式动画 body.reduce-motion .aieyra-tool-stream,body.reduce-motion .aieyra-tool-stream *, body.reduce-motion .aieyra-tool-stream *::before,body.reduce-mo…　animation · none!important　此处停用或暂停
1185.102　样式过渡 body.reduce-motion .aieyra-tool-stream,body.reduce-motion .aieyra-tool-stream *, body.reduce-motion .aieyra-tool-stream *::before,body.reduce-mo…　transition · none!important　此处停用或暂停
1194.3　样式动画 body:is([data-visible="false"],[data-ui-hidden="true"]) .aieyra-tool-stream *, body:is([data-visible="false"],[data-ui-hidden="true"]) .aieyra-t…　animation-play-state · paused!important　此处停用或暂停
1195.3　样式过渡 body:is([data-visible="false"],[data-ui-hidden="true"]) .aieyra-tool-stream *, body:is([data-visible="false"],[data-ui-hidden="true"]) .aieyra-t…　transition · none!important　此处停用或暂停
1247.3　样式动画 .chat-layer-tool-ticker[data-state="running"] .chat-layer-tool-ticker-dot　animation · aieyraGlyphAlive 1.3s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
1265.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
1266.61　样式动画 .chat-layer-tool-ticker *, .chat-layer-tool-ticker-line　animation · none !important　此处停用或暂停
1266.89　样式过渡 .chat-layer-tool-ticker *, .chat-layer-tool-ticker-line　transition · none !important　此处停用或暂停
1270.3　样式动画 body.reduce-motion .chat-layer-tool-ticker *, body:is([data-visible="false"],[data-ui-hidden="true"]) .chat-layer-tool-ticker *　animation-play-state · paused !important　此处停用或暂停
1271.3　样式过渡 body.reduce-motion .chat-layer-tool-ticker *, body:is([data-visible="false"],[data-ui-hidden="true"]) .chat-layer-tool-ticker *　transition · none !important　此处停用或暂停
```

## chat-tool-stream.mjs

`中枢/UI/chat-tool-stream.mjs`

产品与共享层 · 原登记实现 ui.chat-stream · 直接引用 companion.mjs、conversation.mjs、folded-overlay.mjs、folded-surface.mjs、layered-chat.mjs 等 8 处

```text
1462.17　动效偏好 createChatToolStream · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
1520.18　中断与停绘 queueLayout · win.cancelAnimationFrame　layoutRaf　同文件含动效偏好线索
1521.15　逐帧调度 queueLayout · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
1569.19　逐帧调度 step · win.requestAnimationFrame　step · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
1571.17　逐帧调度 smoothScrollToEnd · win.requestAnimationFrame　step · 帧调度，可能只做布局　同文件含动效偏好线索
1594.24　中断与停绘 setCeilingLocked · win.cancelAnimationFrame　scrollRaf　同文件含动效偏好线索
1604.30　浏览器动画 setCeilingLocked · anchor.animate　{duration: 300, easing: 'cubic-bezier(0.22, 0.92, 0.28, 1)'} · [{transform:  translateY(${dy}px) }, {transform: 'translateY(0)'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
1609.28　浏览器动画 setCeilingLocked · viewport.animate　{duration: 300, easing: 'cubic-bezier(0.22, 0.92, 0.28, 1)'} · [{transform:  translateY(${stDy}px) }, {transform: 'translateY(0)'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
1776.22　中断与停绘 suspendBackgroundWork · win.cancelAnimationFrame　layoutRaf　同文件含动效偏好线索
1777.22　中断与停绘 suspendBackgroundWork · win.cancelAnimationFrame　scrollRaf　同文件含动效偏好线索
1808.28　中断与停绘 clearEntryTimers · win.cancelAnimationFrame　entry.glanceRaf　同文件含动效偏好线索
1813.28　中断与停绘 runGlanceScroll · win.cancelAnimationFrame　entry.glanceRaf　同文件含动效偏好线索
1834.36　逐帧调度 tick · win.requestAnimationFrame　tick · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
1836.23　逐帧调度 runGlanceScroll · win.requestAnimationFrame　tick · 帧调度，可能只做布局　同文件含动效偏好线索
1879.24　中断与停绘 queueGlance · win.cancelAnimationFrame　entry.glanceRaf　同文件含动效偏好线索
1881.21　逐帧调度 queueGlance · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
2150.5　中断与停绘 clear · win.cancelAnimationFrame　layoutRaf　同文件含动效偏好线索
2153.5　中断与停绘 clear · win.cancelAnimationFrame　scrollRaf　同文件含动效偏好线索
2273.9　样式过渡 viewport　transition · opacity 260ms ease, transform 260ms ease　同文件含动效偏好线索
```

## image-crop.mjs

`中枢/UI/image-crop.mjs`

产品与共享层 · 原登记实现 id.image-crop · 直接引用 library-preview.mjs、groups.mjs、profile-media.mjs、contacts.mjs、app-servers.mjs

```text
44.16　画布入口 cropImage · doc.createElement　创建画布　需检查引用处或主题
51.13　画布入口 cropImage · canvas.getContext　'2d'　需检查引用处或主题
98.15　画布入口 cropImage · doc.createElement　创建画布　需检查引用处或主题
99.18　画布入口 cropImage · out.getContext　'2d'　需检查引用处或主题
```

## infinite-canvas.css

`中枢/UI/infinite-canvas.css`

产品与共享层 · 原清单未列入 · 直接引用 map.css、index.html

```text
37.3　样式过渡 body .canvas-toolbar button.ui-icon-button　transition · color var(--ui-fast,140ms) ease,background-color var(--ui-fast,140ms) ease　同段样式含降动效条件
42.3　样式过渡 body .canvas-toolbar button.ui-icon-button>:is(svg,[data-icon])　transition · transform var(--ui-fast,140ms) var(--ui-ease,ease)　同段样式含降动效条件
59.61　样式过渡 body.reduce-motion .canvas-toolbar button.ui-icon-button, body.reduce-motion .canvas-toolbar button.ui-icon-button>*　transition · none　此处停用或暂停
60.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
61.92　样式过渡 body .canvas-toolbar button.ui-icon-button,body .canvas-toolbar button.ui-icon-button>*　transition · none　此处停用或暂停
64.44　时间与曲线令牌 --canvas-ease　--canvas-ease · cubic-bezier(.16,.82,.22,1)　同段样式含降动效条件
73.17　样式过渡 [data-resizing]　transition · none!important　此处停用或暂停
79.40　样式过渡 body.reduce-motion [data-spatial-card]　transition · none!important　此处停用或暂停
79.66　样式动画 body.reduce-motion [data-spatial-card]　animation · none!important　此处停用或暂停
80.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
80.59　样式过渡 [data-spatial-card]　transition · none!important　此处停用或暂停
80.85　样式动画 [data-spatial-card]　animation · none!important　此处停用或暂停
```

## infinite-canvas.mjs

`中枢/UI/infinite-canvas.mjs`

产品与共享层 · 原登记实现 box.infinite-canvas · 直接引用 library-preview.mjs、map.mjs、code.mjs、operations.mjs、launcher.mjs 等 11 处

```text
130.22　浏览器动画 enter · element.animate　{id: 'canvas-level-reveal', duration: projected ? 180 : 320, delay: projected ? 0 : Math.min(index++, 4) * 22… · [ from, {opacity: 1, scale: '1', translate: '0 0'} ]　同文件含动效偏好线索　直接动画，核对打断与恢复
262.5　中断与停绘 cancel · clock.cancelAnimationFrame　motion.frame　同文件含动效偏好线索
273.23　逐帧调度 schedule · clock.requestAnimationFrame　animation.tick · 帧调度，可能只做布局　同文件含动效偏好线索
```

## os-window-shell.css

`中枢/UI/os-window-shell.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
75.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
76.47　样式过渡 body:not(.reduce-motion) .os-caption-control　transition · background-color .14s,color .14s,opacity .14s　选择条件排除降动效
77.56　样式过渡 body:not(.reduce-motion) .os-float:not([data-moving])　transition · box-shadow .16s,border-color .16s　选择条件排除降动效　绘制变化，复核长帧
79.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
80.32　样式过渡 .os-caption-control,.os-float　transition · none!important　此处停用或暂停
80.58　样式动画 .os-caption-control,.os-float　animation · none!important　此处停用或暂停
82.69　样式过渡 body.reduce-motion .os-caption-control,body.reduce-motion .os-float　transition · none!important　此处停用或暂停
82.95　样式动画 body.reduce-motion .os-caption-control,body.reduce-motion .os-float　animation · none!important　此处停用或暂停
```

## os-window-shell.mjs

`中枢/UI/os-window-shell.mjs`

产品与共享层 · 原登记实现 box.os-window · 直接引用 board-observer.mjs、library-preview.mjs、system-tasks.mjs、viewer.mjs

```text
91.7　浏览器动画 show · frame.animate　{duration:180,easing:'cubic-bezier(.16,.78,.18,1)'} · [{scale:'.91'},{scale:'1'}]　需检查引用处或主题　直接动画，核对打断与恢复
299.3　中断与停绘 finish · win.cancelAnimationFrame　render　需检查引用处或主题
368.22　逐帧调度 start · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
404.3　中断与停绘 destroy · win.cancelAnimationFrame　render　需检查引用处或主题
```

## program-wallpaper.css

`中枢/UI/program-wallpaper.css`

产品与共享层 · 原清单未列入 · 直接引用 folded-overlay.html、window-theme.css

```text
4.2　时间与曲线令牌 --paper-ease　--paper-ease · cubic-bezier(.2,.78,.2,1)　同段样式含降动效条件
6.2　样式过渡 .paper-quick,body .canvas-toolbar[data-corner]　transition · opacity 160ms ease,translate 195ms var(--paper-ease)　同段样式含降动效条件
18.102　样式过渡 body .canvas-toolbar[data-corner]>.paper-quick　transition · none　此处停用或暂停
38.15　样式过渡 .paper-quick button　transition · background-color .15s,color .15s　同段样式含降动效条件
51.2　样式动画 .paper-quick .paper-range　animation · paper-rise 185ms var(--paper-ease)　同段样式含降动效条件
54.17　入场初态 .paper-quick[data-shown],body .canvas-toolbar[data-corner="shown"]　opacity 0, translate 0 6px　同段样式含降动效条件
55.1　关键帧 paper-rise　opacity, transform · from　同段样式含降动效条件
68.80　样式过渡 body.reduce-motion :is(.paper-quick,.canvas-toolbar[data-corner],.paper-range)　transition · none　此处停用或暂停
68.96　样式动画 body.reduce-motion :is(.paper-quick,.canvas-toolbar[data-corner],.paper-range)　animation · none　此处停用或暂停
69.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
69.104　样式过渡 body :is(.paper-quick,.canvas-toolbar[data-corner],.paper-range)　transition · none　此处停用或暂停
69.120　样式动画 body :is(.paper-quick,.canvas-toolbar[data-corner],.paper-range)　animation · none　此处停用或暂停
```

## program-wallpaper.mjs

`中枢/UI/program-wallpaper.mjs`

产品与共享层 · 原清单未列入 · 直接引用 chat-material.mjs、window-theme.mjs

```text
98.15　逐帧调度 scheduleLayout · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
197.33　逐帧调度 preview · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
204.19　中断与停绘 endPreview · win.cancelAnimationFrame　previewFrame　需检查引用处或主题
304.5　逐帧调度 switchTo · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
332.50　中断与停绘 destroy · win.cancelAnimationFrame　layoutFrame　需检查引用处或主题
```

## role-identity.mjs

`中枢/UI/role-identity.mjs`

产品与共享层 · 原登记实现 id.role-ring、id.empty-chat · 直接引用 growth.mjs、library-preview.mjs、chat-tool-stream.mjs、chat-column.mjs、companion.mjs 等 29 处

```text
107.122　动效偏好 paintRoleRing · doc?.defaultView?.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## spatial-domain.mjs

`中枢/UI/spatial-domain.mjs`

产品与共享层 · 原登记实现 box.spatial-domain · 直接引用 library-preview.mjs、map.mjs、operations.mjs、board.mjs、toolbar-point.mjs

```text
32.41　浏览器动画 set · node.animate　{ duration:revealMotion?.duration(open)??(revealRight?(open?285:210):(open?220:180)),fill:'both', easing:reve… · [start,revealRight?{opacity:open?1:0,clipPath:edge(open)}:{opacity…　同文件含动效偏好线索　直接动画，核对打断与恢复
167.24　中断与停绘 finish · win.cancelAnimationFrame　tick　同文件含动效偏好线索
177.19　逐帧调度 move · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
```
