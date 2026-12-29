# 动效 · Workspace 创作

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## artist.mjs

`核心/OS/Program/workspace/artist.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 board.mjs

```text
82.26　动效偏好 transition · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
86.14　浏览器动画 transition · avatar.animate　{duration:210,easing:'cubic-bezier(.2,.78,.24,1)'} · [{transform:'translate('+dx+'px,'+dy+'px) scale('+before.width/after.width+')'},{transform:'non…　同文件含动效偏好线索　直接动画，核对打断与恢复
122.43　动效偏好 wake · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
208.36　动效偏好 render · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
209.22　浏览器动画 render · avatar.animate　{duration:720} · [{outlineColor:'#62e3bc',outlineWidth:'3px'},{outlineColor:'transparent',outlineWidth:'0'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
```

## canvas-map.mjs

`核心/OS/Program/workspace/canvas-map.mjs`

产品与共享层 · 原清单未列入 · 直接引用 gallery.mjs

```text
72.13　画布入口 refresh · plane.getContext　'2d'　需检查引用处或主题
86.13　画布入口 paint · drawing.getContext　'2d'　需检查引用处或主题
```

## characters.css

`核心/OS/Program/workspace/characters.css`

产品与共享层 · 原清单未列入 · 直接引用 workspace.css

```text
193.1　动效偏好 @media (prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
194.46　样式过渡 body:not(.reduce-motion) .ws-cast-face img　transition · scale var(--ws-motion)　选择条件排除降动效
196.43　样式动画 body:not(.reduce-motion) .ws-cast-shelf　animation · ws-panel-in .22s ease-out　选择条件排除降动效
196.79　样式过渡 body:not(.reduce-motion) .ws-cast-shelf　transition · opacity .16s,visibility .16s　选择条件排除降动效
197.46　样式过渡 body:not(.reduce-motion) .ws-cast-part img　transition · scale var(--ws-motion)　选择条件排除降动效
199.80　样式动画 body:not(.reduce-motion) :is(.ws-cast-detail,.ws-cast-samples,.ws-cast-home)　animation · ws-panel-in var(--ws-motion)　选择条件排除降动效
200.72　样式动画 body:not(.reduce-motion) .ws-cast-shelf[data-expanded] .ws-cast-main　animation · ws-panel-in var(--ws-motion)　选择条件排除降动效
201.47　样式过渡 body:not(.reduce-motion) .ws-cast-count svg　transition · rotate var(--ws-motion)　选择条件排除降动效
```

## characters.mjs

`核心/OS/Program/workspace/characters.mjs`

产品与共享层 · 原清单未列入 · 直接引用 board.mjs

```text
356.32　逐帧调度 browse · ctx.win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
380.26　逐帧调度 display · ctx.win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## connections.mjs

`核心/OS/Program/workspace/connections.mjs`

产品与共享层 · 原清单未列入 · 直接引用 gallery.mjs

```text
344.34　逐帧调度 tick · requestAnimationFrame　tick · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
350.21　逐帧调度 schedule · requestAnimationFrame　tick · 帧调度，可能只做布局　需检查引用处或主题
608.43　中断与停绘 close · cancelAnimationFrame　frame　需检查引用处或主题
```

## coordinates.mjs

`核心/OS/Program/workspace/coordinates.mjs`

产品与共享层 · 原清单未列入

```text
8.15　画布入口 coordinates · doc.createElement　创建画布　需检查引用处或主题
11.13　画布入口 coordinates · layer.getContext　'2d'　需检查引用处或主题
```

## feedback.css

`核心/OS/Program/workspace/feedback.css`

产品与共享层 · 原清单未列入 · 直接引用 workspace.css

```text
180.53　样式过渡 #workspace-module-view .ws-card[data-wire-endpoint] .ws-card-tools button.ws-serial　transition · none　此处停用或暂停
197.1　关键帧 ws-wire-live　stroke-dashoffset, opacity · from → to　同段样式含降动效条件
198.1　关键帧 ws-opinion-in　opacity, transform · from　同段样式含降动效条件
199.1　关键帧 ws-dim　opacity · from　同段样式含降动效条件
200.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
201.38　样式过渡 body:not(.reduce-motion) .ws-wire　transition · color .14s,opacity .14s　选择条件排除降动效
202.60　样式动画 body:not(.reduce-motion) .ws-wire-bridge .ws-wire-pulse　animation · ws-wire-live 1.2s linear infinite　选择条件排除降动效　循环，复核隐藏后停绘
203.51　样式过渡 body:not(.reduce-motion) .ws-link-port::before　transition · box-shadow .18s,scale .18s　选择条件排除降动效　绘制变化，复核长帧
204.55　样式动画 body:not(.reduce-motion) .ws-feedback-editor[open]　animation · ws-opinion-in .17s ease-out　选择条件排除降动效
205.65　样式动画 body:not(.reduce-motion) .ws-feedback-editor[open]::backdrop　animation · ws-dim .16s ease-out　选择条件排除降动效
206.42　样式过渡 body:not(.reduce-motion) .ws-rate svg　transition · fill .18s,color .18s,scale .18s　选择条件排除降动效
357.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
358.72　样式动画 body:not(.reduce-motion) :is(.ws-library[open],.ws-feedback-editor)　animation · ws-flow-in .15s ease-out　选择条件排除降动效
359.22　样式过渡 .ws-grades button　transition · background-color .15s,color .15s　选择条件排除降动效
361.1　关键帧 ws-flow-in　opacity, translate · from　同段样式含降动效条件
374.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
375.50　样式动画 body:not(.reduce-motion) .ws-map:not([hidden])　animation · ws-flow-in .18s ease-out　选择条件排除降动效
376.55　样式过渡 body:not(.reduce-motion) .ws-folder:not(.is-moving)　transition · background-color .18s,border-color .18s,outline-color .18s　选择条件排除降动效
378.5　样式过渡 body:not(.reduce-motion) .workspace-world[data-group-zoom] > :is(.ws-folder,.ws-card[data-member]):not(.is-moving)　transition · scale .115s cubic-bezier(.25,.75,.25,1),translate .115s cubic-bezier(.25,.75,.25,1),background-color .16s,border-color .15s　选择条件排除降动效
```

## gallery.mjs

`核心/OS/Program/workspace/gallery.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 board.mjs

```text
123.15　逐帧调度 updateTools · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
374.24　中断与停绘 reset · cancelAnimationFrame　frame　同文件含动效偏好线索
378.11　中断与停绘 move · cancelAnimationFrame　frame　同文件含动效偏好线索
379.17　逐帧调度 move · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
486.82　动效偏好 present · ctx.win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
487.11　浏览器动画 present · img.animate　{duration:300,easing:'ease-out'} · [{opacity:0,filter:'blur(5px)'},{opacity:1,filter:'none'}]　同文件含动效偏好线索　绘制变化，复核长帧　直接动画，核对打断与恢复
502.135　动效偏好 present · ctx.win?.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
507.7　浏览器动画 present · node.animate　{duration:190,easing:'cubic-bezier(.2,.75,.23,1)'} · [{transform:from},{transform:'none'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
740.19　中断与停绘 suspend · cancelAnimationFrame　toolFrame　同文件含动效偏好线索
```

## model-picker.mjs

`核心/OS/Program/workspace/model-picker.mjs`

产品与共享层 · 原清单未列入 · 直接引用 studio.mjs

```text
101.7　中断与停绘 released · ctx.win.cancelAnimationFrame　frame　需检查引用处或主题
102.13　逐帧调度 released · ctx.win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
123.7　中断与停绘 openModelPicker · ctx.win.cancelAnimationFrame　frame　需检查引用处或主题
```

## surfaces.css

`核心/OS/Program/workspace/surfaces.css`

产品与共享层 · 原清单未列入 · 直接引用 workspace.css

```text
77.1　动效偏好 @media (prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
78.98　样式动画 body:not(.reduce-motion) #workspace-module-view :is(.ws-menu.ws-glass,dialog.ws-library[open])　animation · ws-panel-in .16s var(--ui-ease,ease-out)　选择条件排除降动效
79.75　样式动画 body:not(.reduce-motion) #workspace-module-view .ws-menu.ws-recycle-pop　animation · ws-bin-in .2s var(--ui-ease,ease-out)　选择条件排除降动效
81.1　关键帧 ws-panel-in　opacity, translate · from　同段样式含降动效条件
82.1　关键帧 ws-bin-in　opacity, translate, scale · from　同段样式含降动效条件
122.1　动效偏好 @media (prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
123.53　样式动画 body:not(.reduce-motion) .ws-iris-parameter-panel　animation · ws-panel-in .16s var(--ui-ease,ease-out)　选择条件排除降动效
```

## viewer.mjs

`核心/OS/Program/workspace/viewer.mjs`

产品与共享层 · 原登记消费 box.os-window · 直接引用 board.mjs

```text
98.51　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
```

## workspace.css

`核心/OS/Program/workspace/workspace.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
16.3　时间与曲线令牌 --ws-motion　--ws-motion · var(--ui-enter, 240ms) var(--ui-ease, cubic-bezier(.2,.8,.2,1))　同段样式含降动效条件
28.36　样式过渡 #workspace-module-view :where(button:not(.ui-icon-button,.paper-quick button,.ws-nav button,.os-caption-control))　transition · background-color var(--ws-motion),color var(--ws-motion),opacity var(--ws-motion),scale var(--ws-motion)　同段样式含降动效条件
166.51　样式过渡 #workspace-module-view .ws-artist　transition · scale var(--ws-motion)　同段样式含降动效条件
169.89　样式动画 .ws-artist[data-rest] *,.ws-artist[data-rest] *::before,.ws-artist[data-rest] *::after　animation-play-state · paused!important　此处停用或暂停
253.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
254.49　样式过渡 body:not(.reduce-motion) .ws-tools-toggle svg　transition · rotate .18s var(--ui-ease,ease-out)　选择条件排除降动效
260.3　样式过渡 #workspace-module-view .ws-model-row button　transition · background-color .16s ease　同段样式含降动效条件
271.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
272.56　样式过渡 body:not(.reduce-motion) .ws-model-row button::after　transition · transform .16s var(--ui-ease,ease)　选择条件排除降动效
273.83　样式动画 body:not(.reduce-motion) #workspace-module-view .ws-menu.ws-glass.ws-model-list　animation · ws-model-in .16s var(--ui-ease,ease-out)　选择条件排除降动效
275.1　关键帧 ws-model-in　opacity, translate, scale · from　同段样式含降动效条件
308.33　样式过渡 .ws-card,.ws-folder　transition · translate .2s cubic-bezier(.2,.8,.2,1),outline-color .18s,opacity .2s　同段样式含降动效条件
311.70　样式过渡 .workspace-world>:is(.ws-card,.ws-folder)[data-surface=artist-area]　transition-property · outline-color,opacity　同段样式含降动效条件
317.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
318.64　样式过渡 body:not(.reduce-motion) .ws-card:not(.is-moving) .ws-picture　transition · box-shadow .16s　选择条件排除降动效　绘制变化，复核长帧
327.100　样式动画 .ws-working.is-live::after　animation · ws-shift 1.8s ease-in-out infinite alternate　同段样式含降动效条件　循环，复核隐藏后停绘
328.1　关键帧 ws-shift　translate · to　同段样式含降动效条件
346.68　样式过渡 .ws-card.is-moving,.ws-folder.is-moving　transition · none　此处停用或暂停
360.1　关键帧 ws-drawing-pulse　translate, opacity · 0%,100% → 50%　同段样式含降动效条件
361.1　关键帧 ws-draw-turn　rotate · to　同段样式含降动效条件
362.1　动效偏好 @media (prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
363.75　样式动画 body:not(.reduce-motion,[data-visible=false]) .ws-queue.is-live::before　animation · ws-drawing-pulse 2.4s ease-in-out infinite　选择条件排除降动效　循环，复核隐藏后停绘
366.5　样式动画 body:not(.reduce-motion,[data-visible=false]) .ws-queue.is-live　animation · ws-generating 3.5s ease-in-out infinite alternate　选择条件排除降动效　循环，复核隐藏后停绘
369.1　关键帧 ws-generating　background-position · to　同段样式含降动效条件
370.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
370.79　样式动画 .ws-queue::before,.ws-working::after　animation · none!important　此处停用或暂停
371.77　样式动画 body.reduce-motion .ws-queue::before,body.reduce-motion .ws-working::after　animation · none!important　此处停用或暂停
376.45　样式动画 body[data-visible=false] .ws-queue::before　animation-play-state · paused　此处停用或暂停
411.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
412.93　样式动画 #workspace-module-view *,#workspace-module-view *::before,#workspace-module-view *::after　animation · none!important　此处停用或暂停
412.118　样式过渡 #workspace-module-view *,#workspace-module-view *::before,#workspace-module-view *::after　transition · none!important　此处停用或暂停
414.149　样式动画 body.reduce-motion #workspace-module-view *,body.reduce-motion #workspace-module-view *::before,body.reduce-motion #workspace-module-view *::aft…　animation · none!important　此处停用或暂停
414.174　样式过渡 body.reduce-motion #workspace-module-view *,body.reduce-motion #workspace-module-view *::before,body.reduce-motion #workspace-module-view *::aft…　transition · none!important　此处停用或暂停
417.95　样式动画 :is(#workspace-module-view[hidden],body[data-visible=false] #workspace-module-view) *, :is(#workspace-module-view[hidden],body[data-visible=fals…　animation-play-state · paused!important　此处停用或暂停
```

## workspace.mjs

`核心/OS/Program/workspace/workspace.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas · 直接引用 app.mjs、canvas-window.mjs

```text
97.54　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
257.5　中断与停绘 setupWorkspaceProgram · win.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
259.17　逐帧调度 setupWorkspaceProgram · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
297.34　中断与停绘 close · win.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
```
