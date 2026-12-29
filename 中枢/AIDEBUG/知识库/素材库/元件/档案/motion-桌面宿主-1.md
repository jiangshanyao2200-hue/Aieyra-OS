# 动效 · 桌面宿主

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## chat-browser.cjs

`核心/OS/Client/Desktop/host/chat-browser.cjs`

产品与共享层 · 原清单未列入

```text
111.34　窗口动效 create · contents.setFrameRate　8　需检查引用处或主题
```

## desk-park.cjs

`核心/OS/Client/Desktop/host/desk-park.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
21.48　中断与停绘 watch · cancelMotion　previous.host　同文件含动效偏好线索
22.64　中断与停绘 closed · cancelMotion　host　同文件含动效偏好线索
27.3　中断与停绘 fly · cancelMotion　host　同文件含动效偏好线索
30.13　窗口动效 fly · host.setOpacity　0　同文件含动效偏好线索
30.32　窗口动效 fly · host.setBounds　窗口边界 · from　同文件含动效偏好线索
32.180　窗口动效 stop · host.setOpacity　1　同文件含动效偏好线索
33.15　逐帧调度 fly · setInterval　绘制间隔 · 16 ms　同文件含动效偏好线索　循环，复核隐藏后停绘
37.5　窗口动效 fly · host.setBounds　窗口边界 · Object.fromEntries(['x','y','width','height'].map(n=>[n,Math.round(from[n]+(to[n]-from[n])*k)]))　同文件含动效偏好线索
38.5　窗口动效 fly · host.setOpacity　fade?1-k:k　同文件含动效偏好线索
47.3　中断与停绘 take · cancelMotion　host　同文件含动效偏好线索
52.74　窗口动效 commit · host.setOpacity　1　同文件含动效偏好线索
61.3　中断与停绘 restore · cancelMotion　row.host　同文件含动效偏好线索
66.48　窗口动效 restore · host.setOpacity　1　同文件含动效偏好线索
67.67　窗口动效 restore · host.setOpacity　1　同文件含动效偏好线索
91.176　中断与停绘 forget · cancelMotion　row.host　同文件含动效偏好线索
```

## extensions.cjs

`核心/OS/Client/Desktop/host/extensions.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
815.93　中断与停绘 cleanup · cancelAnimationFrame　frame　需检查引用处或主题
846.36　逐帧调度 paint · requestAnimationFrame　finish · 帧调度，可能只做布局　需检查引用处或主题
```

## live-diagnostics.cjs

`核心/OS/Client/Desktop/host/live-diagnostics.cjs`

产品与共享层 · 原清单未列入 · 直接引用 replays.cjs、main.cjs

```text
200.18　动效偏好 readPage · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## module-drag-preview.cjs

`核心/OS/Client/Desktop/host/module-drag-preview.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
69.128　样式过渡 body::before,body::after　transition · transform 88ms ease-out,opacity 80ms ease-out　同段样式含降动效条件
73.98　样式过渡 img　transition · transform 78ms cubic-bezier(.16,.78,.26,1)　同段样式含降动效条件
75.15　样式动画 img.ready　animation · detach-ready 210ms ease-out　同段样式含降动效条件
76.5　关键帧 detach-ready　translate · 0% → 55% → 100%　同段样式含降动效条件
78.15　样式动画 body.drop　animation · land 140ms ease-out forwards　同段样式含降动效条件
79.5　关键帧 land　transform, opacity · to　同段样式含降动效条件
80.63　样式动画 body.reduced img,body.reduced::after,body.reduced::before　animation · none　此处停用或暂停
80.78　样式过渡 body.reduced img,body.reduced::after,body.reduced::before　transition · none　此处停用或暂停
82.5　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
82.92　样式动画 img,img.ready,body.drop,body::before,body::after　animation · none　此处停用或暂停
82.107　样式过渡 img,img.ready,body.drop,body::before,body::after　transition · none　此处停用或暂停
```

## theme-image-decoder.cjs

`核心/OS/Client/Desktop/host/theme-image-decoder.cjs`

产品与共享层 · 原清单未列入 · 直接引用 main.cjs

```text
49.18　画布入口 render · document.createElement　创建画布　需检查引用处或主题
53.40　画布入口 render · canvas.getContext　'2d'　需检查引用处或主题
56.6　画布入口 render · canvas.getContext　'2d'　需检查引用处或主题
```
