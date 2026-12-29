# 复核 · 主题与光圈

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## instrument.css

`核心/OS/Halo/official/instrument.css`

产品与共享层 · 原清单未列入 · 直接引用 work-surface.css、workspace.css、identity.css、desktop.css、code.css

```text
18.112　循环，复核隐藏后停绘 body .halo-surface[data-state="thinking"] .halo-wave, body .halo-surface[data-state="compacting"] .halo-wave
20.210　循环，复核隐藏后停绘 body .halo-surface[data-state="waiting"] .halo-orbit, body .halo-surface[data-state="connecting"] .halo-orbit, body .halo-surface[data-state="pr…
22.93　循环，复核隐藏后停绘 body .halo-surface[data-state="tool"] .halo-orbit
25.88　循环，复核隐藏后停绘 body .halo-surface[data-state="tool"][data-effect="terminal"] .halo-code
27.214　循环，复核隐藏后停绘 body .halo-surface[data-state="tool"][data-effect="typing"] .halo-cursor, body .halo-surface[data-state="tool"][data-effect="editor"] .halo-curs…
28.60　循环，复核隐藏后停绘 body .halo-surface[data-state="waiting_user"] .halo-wave
52.125　循环，复核隐藏后停绘 body .halo-surface[data-state="waiting"] .halo-wait, body .halo-surface[data-state="connecting"] .halo-wait
59.103　循环，复核隐藏后停绘 body .halo-surface[data-state="tool"]:is([data-effect="reader"],[data-effect="browser"]) .halo-scan
72.38　循环，复核隐藏后停绘 .halo-surface::before
73.35　循环，复核隐藏后停绘 .halo-surface::after
76.56　循环，复核隐藏后停绘 .halo-surface[data-state=idle] .halo-flow
77.45　循环，复核隐藏后停绘 .halo-surface[data-state=idle] .halo-edge
80.105　循环，复核隐藏后停绘 .halo-surface:is([data-state=queued],[data-state=confirming],[data-state=boot]) .halo-wait
94.2　循环，复核隐藏后停绘 .halo-surface[data-state=idle] .halo-flow, .halo-surface:is([data-state=thinking],[data-state=body],[data-state=waiting],[data-state=tool]) .hal…
146.245　循环，复核隐藏后停绘 .halo-tool
161.61　循环，复核隐藏后停绘 .halo-tool .tool-ink
```

## appearance.css

`核心/OS/Theme/official/default/appearance.css`

产品与共享层 · 原清单未列入 · 直接引用 appearance.css

```text
66.2　循环，复核隐藏后停绘 :is([data-work=true],.chat-layer-mini[data-active=true],body[data-working=true]) :is(.presence-identity>.chat-name,.chat-layer-name,.work-name,.…
70.1　绘制变化，复核长帧 eyra-fx-cyber
79.1　绘制变化，复核长帧 eyra-fx-decode
99.1　绘制变化，复核长帧 eyra-fx-prism
105.1　绘制变化，复核长帧 eyra-fx-etch
132.1　绘制变化，复核长帧 thought-register
137.1　绘制变化，复核长帧 thought-unfold
142.1　绘制变化，复核长帧 thought-reveal
```

## ui-foundation.css

`核心/OS/Theme/official/default/ui-foundation.css`

产品与共享层 · 原登记实现 token.glass、ctrl.capsule-button、ctrl.round-icon、ctrl.switch、ctrl.dialog-input、fb.save-result、fb.busy-control · 直接引用 ui-foundation.css

```text
62.1　复核键盘焦点替代标记 body button.ui-rail-button:focus-visible
101.238　绘制变化，复核长帧 :where(input[type=checkbox],input[type=radio])
113.214　绘制变化，复核长帧 .glass-color
259.1　复核键盘焦点替代标记 body :where(#onboarding,.ui-range-fields) input[type=range]:focus:not(:focus-visible)
264.570　绘制变化，复核长帧 body :is(.ui-tabs,.theme-sorts) button:not(.ui-outline)
278.38　绘制变化，复核长帧 body button.role-ring
303.226　循环，复核隐藏后停绘 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source)[aria-busy=true]::after
348.2　绘制变化，复核长帧 body :is(.settings-head,.panel-head,.page-head,header) .ui-tabs button:not(.ui-icon-button), body #onboarding .settings-head :is(.ui-tabs,.setti…
369.232　绘制变化，复核长帧 body :is(#onboarding,.ui-control-sample) .key-switch
380.1　绘制变化，复核长帧 save-pulse
```

## appearance.mjs

`核心/OS/Theme/runtime/appearance.mjs`

产品与共享层 · 原清单未列入 · 直接引用 appearance.mjs

```text
235.19　直接动画，核对打断与恢复 paint · node.animate
```

## copy-feedback.mjs

`核心/OS/Theme/runtime/copy-feedback.mjs`

产品与共享层 · 原清单未列入

```text
17.132　直接动画，核对打断与恢复 copyFeedback · button.querySelector('svg')?.animate
```

## thinking.mjs

`核心/OS/Theme/runtime/thinking.mjs`

产品与共享层 · 原清单未列入 · 直接引用 thought-view.mjs

```text
100.14　直接动画，核对打断与恢复 slide · text.animate
```
