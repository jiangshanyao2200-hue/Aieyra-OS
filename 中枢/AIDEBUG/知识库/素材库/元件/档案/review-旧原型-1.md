# 复核 · 旧原型

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## instrument.css

`中枢/库/instrument.css`

旧原型 · 原清单未列入 · 直接引用 identity.css

```text
18.112　循环，复核隐藏后停绘 body .halo-surface[data-state="thinking"] .halo-wave, body .halo-surface[data-state="compacting"] .halo-wave
20.210　循环，复核隐藏后停绘 body .halo-surface[data-state="waiting"] .halo-orbit, body .halo-surface[data-state="connecting"] .halo-orbit, body .halo-surface[data-state="pr…
22.93　循环，复核隐藏后停绘 body .halo-surface[data-state="tool"] .halo-orbit
25.88　循环，复核隐藏后停绘 body .halo-surface[data-state="tool"][data-effect="terminal"] .halo-code
27.214　循环，复核隐藏后停绘 body .halo-surface[data-state="tool"][data-effect="typing"] .halo-cursor, body .halo-surface[data-state="tool"][data-effect="editor"] .halo-curs…
28.60　循环，复核隐藏后停绘 body .halo-surface[data-state="waiting_user"] .halo-wave
52.125　循环，复核隐藏后停绘 body .halo-surface[data-state="waiting"] .halo-wait, body .halo-surface[data-state="connecting"] .halo-wait
59.103　循环，复核隐藏后停绘 body .halo-surface[data-state="tool"]:is([data-effect="reader"],[data-effect="browser"]) .halo-scan
67.38　循环，复核隐藏后停绘 .halo-surface::before
68.35　循环，复核隐藏后停绘 .halo-surface::after
71.56　循环，复核隐藏后停绘 .halo-surface[data-state=idle] .halo-flow
72.45　循环，复核隐藏后停绘 .halo-surface[data-state=idle] .halo-edge
75.105　循环，复核隐藏后停绘 .halo-surface:is([data-state=queued],[data-state=confirming],[data-state=boot]) .halo-wait
125.61　循环，复核隐藏后停绘 .halo-tool .tool-ink
```

## station.css

`中枢/库/station.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
61.3　绘制变化，复核长帧 .station-action, .station-round
196.3　绘制变化，复核长帧 .station-row
```

## desktop.css

`程序/desktop.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
185.80　循环，复核隐藏后停绘 .reply-dot
264.3　复核入口隐藏条件 #model-display span
```

## inbox.mjs

`程序/inbox.mjs`

旧原型 · 原清单未列入 · 直接引用 desktop.mjs

```text
38.7　直接动画，核对打断与恢复 paintTitle · title.animate
```
