# 复核 · 浏览器

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## browser-semantics.cjs

`核心/OS/Program/official/browser/service/browser-semantics.cjs`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
119.2　直接动画，核对打断与恢复 revealReference · record.node.animate
```

## browser-guard.css

`核心/OS/Program/official/browser/ui/browser-guard.css`

产品与共享层 · 原清单未列入

```text
10.1　复核键盘焦点替代标记 button.program-icon-button[data-folded=true]
```

## browser-guard.js

`核心/OS/Program/official/browser/ui/browser-guard.js`

产品与共享层 · 原清单未列入

```text
23.9　直接动画，核对打断与恢复 place · compass.animate
25.17　直接动画，核对打断与恢复 place · readout.animate
```

## browser-overview.css

`核心/OS/Program/official/browser/ui/browser-overview.css`

产品与共享层 · 原清单未列入

```text
31.1　绘制变化，复核长帧 overview-pulse
32.108　循环，复核隐藏后停绘 body:not(.reduce-motion) .overview-head.running small::before
```

## browser-panels.js

`核心/OS/Program/official/browser/ui/browser-panels.js`

产品与共享层 · 原清单未列入

```text
56.4　直接动画，核对打断与恢复 open · content.animate
```

## browser-presence.js

`核心/OS/Program/official/browser/ui/browser-presence.js`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
42.9　直接动画，核对打断与恢复 show · pulse.animate
47.9　直接动画，核对打断与恢复 show · host.animate
```

## browser-shell.css

`核心/OS/Program/official/browser/ui/browser-shell.css`

产品与共享层 · 原清单未列入

```text
29.2　绘制变化，复核长帧 button
81.102　绘制变化，复核长帧 #tabs .tab
96.102　循环，复核隐藏后停绘 .tab.loading .tab-icon
110.153　循环，复核隐藏后停绘 body.loading #loading-track::after
122.2　绘制变化，复核长帧 .address-track,#find-bar
128.1　复核键盘焦点替代标记 #address,#find-query
```

## browser-shell.html

`核心/OS/Program/official/browser/ui/browser-shell.html`

产品与共享层 · 原清单未列入

```text
7.104　复核图标按钮名称 button#tab-stack.icon-button.tab-stack
22.3　复核图标按钮名称 button.overview-focus
```

## browser-shell.js

`核心/OS/Program/official/browser/ui/browser-shell.js`

产品与共享层 · 原清单未列入

```text
57.21　布局变化，复核重排与命中，直接动画，核对打断与恢复 showBar · track.animate
106.10　直接动画，核对打断与恢复 present · node.animate
```
