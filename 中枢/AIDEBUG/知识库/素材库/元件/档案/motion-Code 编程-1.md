# 动效 · Code 编程

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## activity-flow.mjs

`核心/OS/Program/code/activity-flow.mjs`

产品与共享层 · 原清单未列入 · 直接引用 code.mjs

```text
499.6　浏览器动画 update · row.node.animate　{duration:210,easing:'ease-out'} · [{opacity:.4},{opacity:1}]　需检查引用处或主题　直接动画，核对打断与恢复
```

## code.css

`核心/OS/Program/code/code.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
39.39　样式过渡 .map-edge　transition · opacity .16s　同段样式含降动效条件
45.19　样式过渡 .map-network [data-node]　transition · opacity .18s　同段样式含降动效条件
152.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
270.91　样式过渡 .map-network[data-band] .map-kind　transition · background .3s,box-shadow .3s　同段样式含降动效条件　绘制变化，复核长帧
329.75　样式动画 .map-network[data-scene] .map-step .map-halo[data-halo-live=false] :is(.halo-orbit,.halo-wave,.halo-wait,.halo-flow), .map-network[data-scene] .…　animation · none　此处停用或暂停
385.19　样式过渡 .flow-entry　transition · opacity .15s　同段样式含降动效条件
452.100　样式过渡 body:is(.reduce-motion,[data-visible=false]) .code-viewport :is(.map-edge,[data-node],.flow-entry)　transition · none　此处停用或暂停
453.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
453.93　样式过渡 .code-viewport :is(.map-edge,[data-node],.flow-entry)　transition · none　此处停用或暂停
```

## code.mjs

`核心/OS/Program/code/code.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs、canvas-window.mjs

```text
22.20　动效偏好 motion · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
57.5　中断与停绘 resize · win.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
58.17　逐帧调度 resize · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
125.55　中断与停绘 clear · win.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
292.3　动效偏好 setupCodeProgram · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## project-map.mjs

`核心/OS/Program/code/project-map.mjs`

产品与共享层 · 原清单未列入 · 直接引用 code.mjs

```text
404.3　浏览器动画 showReceipt · flow.animate　{duration:640,easing:'ease-out'} · [{strokeDashoffset:13,opacity:0},{opacity:.95,offset:.17}, {opacity:.9,offset:.69},{strokeDasho…　同文件含动效偏好线索　直接动画，核对打断与恢复
601.54　动效偏好 setLive · doc.defaultView?.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```
