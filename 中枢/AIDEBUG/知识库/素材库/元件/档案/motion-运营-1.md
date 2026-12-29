# 动效 · 运营

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## operations.css

`核心/OS/Program/operations/operations.css`

产品与共享层 · 原清单未列入

```text
17.103　样式过渡 & :is(.ops-frame,.ops-inspector,.ops-empty,.ops-error,.canvas-actions) button　transition · background-color .15s,color .15s,transform .15s　同段样式含降动效条件
122.3　样式动画 & .ops-inspector　animation · ops-in .16s ease-out　同段样式含降动效条件
224.1　关键帧 ops-in　opacity, transform · from → to　同段样式含降动效条件
225.59　样式动画 body.reduce-motion #operations-module-view .ops-inspector　animation · none　此处停用或暂停
226.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
226.78　样式动画 #operations-module-view .ops-inspector　animation · none　此处停用或暂停
238.26　样式过渡 & button.ops-expand svg　transition · rotate .22s var(--canvas-ease)　同段样式含降动效条件
241.168　样式动画 & .ops-grid>.ops-inspector　animation · none　此处停用或暂停
```

## operations.mjs

`核心/OS/Program/operations/operations.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas

```text
45.66　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
159.7　动效偏好 change · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
162.5　浏览器动画 change · node.animate　{id:'ops-size',duration:240,easing:'cubic-bezier(.16,.82,.22,1)'} · [{scale:scale*before.width/after.width+' '+scale*before.height/after.height,opacity:.74},{scale…　同文件含动效偏好线索　直接动画，核对打断与恢复
183.6　动效偏好 inspect · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
183.25　浏览器动画 inspect · panel.animate　{duration:210} · [{opacity:0,translate:'0 -8px'},{opacity:1,translate:'0 0'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
272.15　动效偏好 refreshBoard · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
373.3　中断与停绘 setupOperations · win.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
375.15　逐帧调度 setupOperations · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
386.184　中断与停绘 close · win.cancelAnimationFrame　resizeFrame　同文件含动效偏好线索
```
