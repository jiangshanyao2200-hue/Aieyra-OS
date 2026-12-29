# 动效 · 工程诊断

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## appearance-review.cjs

`核心/OS/AIDEBUG/appearance-review.cjs`

工程工具 · 原清单未列入

```text
90.38　逐帧调度 run · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
90.64　逐帧调度 run · requestAnimationFrame　resolve · 帧调度，可能只做布局　同文件含动效偏好线索
101.35　逐帧调度 run · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
101.61　逐帧调度 run · requestAnimationFrame　resolve · 帧调度，可能只做布局　同文件含动效偏好线索
```

## chat-layout-scoped.cjs

`核心/OS/AIDEBUG/chat-layout-scoped.cjs`

工程工具 · 原清单未列入

```text
42.46　逐帧调度 screenshot · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
42.72　逐帧调度 screenshot · requestAnimationFrame　resolve · 帧调度，可能只做布局　需检查引用处或主题
```

## desktop-wire.cjs

`核心/OS/AIDEBUG/desktop-wire.cjs`

工程工具 · 原清单未列入 · 直接引用 browser-hints.cjs、browser-portrait.cjs、capacity.cjs、choose-session-model.cjs、environment.cjs 等 65 处

```text
75.52　逐帧调度 captureReceipt · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
75.78　逐帧调度 captureReceipt · requestAnimationFrame　resolve · 帧调度，可能只做布局　需检查引用处或主题
```

## home-inbox.cjs

`核心/OS/AIDEBUG/home-inbox.cjs`

工程工具 · 原清单未列入

```text
24.50　逐帧调度 capture · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
24.76　逐帧调度 capture · requestAnimationFrame　resolve · 帧调度，可能只做布局　同文件含动效偏好线索
```

## settings-background.cjs

`核心/OS/AIDEBUG/settings-background.cjs`

工程工具 · 原清单未列入

```text
22.22　画布入口 run · document.createElement　创建画布　需检查引用处或主题
24.19　画布入口 run · canvas.getContext　'2d'　需检查引用处或主题
```

## appearance.cjs

`核心/OS/AIDEBUG/settings-controls/appearance.cjs`

工程工具 · 原清单未列入

```text
12.35　逐帧调度 pause · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
12.61　逐帧调度 pause · requestAnimationFrame　r · 帧调度，可能只做布局　需检查引用处或主题
61.74　逐帧调度 requestAnimationFrame　r · 帧调度，可能只做布局　需检查引用处或主题
```

## browser-link.cjs

`核心/OS/AIDEBUG/settings-controls/browser-link.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
207.12　画布入口 personal · document.createElement　创建画布　需检查引用处或主题
207.76　画布入口 personal · c.getContext　'2d'　需检查引用处或主题
```

## coding-portrait.cjs

`核心/OS/AIDEBUG/settings-controls/coding-portrait.cjs`

工程工具 · 原清单未列入 · 直接引用 coding-team.cjs

```text
42.38　逐帧调度 frame · requestAnimationFrame　frame · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
44.5　逐帧调度 codingPortrait · requestAnimationFrame　frame · 帧调度，可能只做布局　需检查引用处或主题
```

## coding-team.cjs

`核心/OS/AIDEBUG/settings-controls/coding-team.cjs`

工程工具 · 原清单未列入

```text
191.50　逐帧调度 requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
191.76　逐帧调度 requestAnimationFrame　resolve · 帧调度，可能只做布局　需检查引用处或主题
```

## desktop-review.cjs

`核心/OS/AIDEBUG/settings-controls/desktop-review.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
150.82　逐帧调度 step · requestAnimationFrame　step · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
150.111　逐帧调度 frames · requestAnimationFrame　step · 帧调度，可能只做布局　需检查引用处或主题
```

## drawer-context.cjs

`核心/OS/AIDEBUG/settings-controls/drawer-context.cjs`

工程工具 · 原清单未列入

```text
47.40　逐帧调度 frame · requestAnimationFrame　resolve · 帧调度，可能只做布局　需检查引用处或主题
```

## media.cjs

`核心/OS/AIDEBUG/settings-controls/media.cjs`

工程工具 · 原清单未列入

```text
25.25　逐帧调度 requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
25.51　逐帧调度 requestAnimationFrame　r · 帧调度，可能只做布局　需检查引用处或主题
```

## model-editor.cjs

`核心/OS/AIDEBUG/settings-controls/model-editor.cjs`

工程工具 · 原清单未列入

```text
60.39　逐帧调度 shot · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
60.65　逐帧调度 shot · requestAnimationFrame　resolve · 帧调度，可能只做布局　需检查引用处或主题
```

## navi-lab-page.cjs

`核心/OS/AIDEBUG/settings-controls/navi-lab-page.cjs`

工程工具 · 原清单未列入 · 直接引用 navi-workbench.cjs

```text
27.30　画布入口 canvas　画布元素　需检查引用处或主题
```

## navi-workbench.cjs

`核心/OS/AIDEBUG/settings-controls/navi-workbench.cjs`

工程工具 · 原清单未列入 · 直接引用 program-bars.cjs

```text
151.33　逐帧调度 dock · requestAnimationFrame　resolve · 帧调度，可能只做布局　需检查引用处或主题
```

## options.cjs

`核心/OS/AIDEBUG/settings-controls/options.cjs`

工程工具 · 原清单未列入

```text
65.18　动效偏好 matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## program-bars.cjs

`核心/OS/AIDEBUG/settings-controls/program-bars.cjs`

工程工具 · 原清单未列入

```text
32.74　逐帧调度 tick · requestAnimationFrame　tick · 循环调度　同文件含动效偏好线索　循环，复核隐藏后停绘
33.2　逐帧调度 collectMotion · requestAnimationFrame　tick · 帧调度，可能只做布局　同文件含动效偏好线索
146.47　动效偏好 matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## program-switch.cjs

`核心/OS/AIDEBUG/settings-controls/program-switch.cjs`

工程工具 · 原清单未列入

```text
45.75　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
50.4　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
115.71　逐帧调度 clicked · requestAnimationFrame　presented · 帧调度，可能只做布局　需检查引用处或主题
119.54　中断与停绘 clean · cancelAnimationFrame　frame　需检查引用处或主题
129.26　逐帧调度 presented · requestAnimationFrame　presented · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
131.12　逐帧调度 presented · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## topbar-material.cjs

`核心/OS/AIDEBUG/settings-controls/topbar-material.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs、desktop-review.cjs、drawer-context.cjs

```text
13.12　画布入口 material · document.createElement('canvas').getContext　'2d'　需检查引用处或主题
13.12　画布入口 material · document.createElement　创建画布　需检查引用处或主题
66.84　逐帧调度 sample · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
66.110　逐帧调度 sample · requestAnimationFrame　r · 帧调度，可能只做布局　需检查引用处或主题
```

## window-resize.cjs

`核心/OS/AIDEBUG/settings-controls/window-resize.cjs`

工程工具 · 原清单未列入

```text
32.48　逐帧调度 measureResize · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
37.66　逐帧调度 frame · requestAnimationFrame　frame · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
38.7　逐帧调度 measureResize · requestAnimationFrame　frame · 帧调度，可能只做布局　需检查引用处或主题
40.5　中断与停绘 measureResize · cancelAnimationFrame　id　需检查引用处或主题
52.82　逐帧调度 finish · requestAnimationFrame　finish · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
53.4　逐帧调度 measureResize · requestAnimationFrame　finish · 帧调度，可能只做布局　需检查引用处或主题
```

## workspace-wires.cjs

`核心/OS/AIDEBUG/settings-controls/workspace-wires.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
42.12　画布入口 document.createElement　创建画布　需检查引用处或主题
43.12　画布入口 c.getContext　'2d'　需检查引用处或主题
```

## settings-form-alignment.cjs

`核心/OS/AIDEBUG/settings-form-alignment.cjs`

工程工具 · 原清单未列入 · 直接引用 appearance-review.cjs

```text
94.27　逐帧调度 requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
94.53　逐帧调度 requestAnimationFrame　r · 帧调度，可能只做布局　需检查引用处或主题
```

## dom.cjs

`核心/OS/AIDEBUG/ui-probe/dom.cjs`

工程工具 · 原清单未列入 · 直接引用 session.cjs

```text
131.35　逐帧调度 sample · requestAnimationFrame　sample · 循环调度　需检查引用处或主题　循环，复核隐藏后停绘
```

## home-cold.cjs

`核心/OS/AIDEBUG/ui-probe/home-cold.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
45.5　逐帧调度 homeCold · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
45.31　逐帧调度 homeCold · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## link.cjs

`核心/OS/AIDEBUG/ui-probe/link.cjs`

工程工具 · 原清单未列入 · 直接引用 link-coordination.cjs

```text
124.25　逐帧调度 fit · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
124.51　逐帧调度 fit · requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
599.36　逐帧调度 frame · requestAnimationFrame　r · 帧调度，可能只做布局　同文件含动效偏好线索
1423.33　逐帧调度 sample · requestAnimationFrame　resolve · 帧调度，可能只做布局　同文件含动效偏好线索
```
