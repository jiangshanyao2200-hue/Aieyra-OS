# 复核 · 模拟器

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## eyra-tool-stream.css

`中枢/AIDEBUG/simulator/eyra-tool-stream.css`

产品与共享层 · 原清单未列入

```text
139.1　绘制变化，复核长帧 eyraThoughtCalmIn
160.3　循环，复核隐藏后停绘 body[data-view="home"] #screen #conversation .typing > :is(p,h1,h2,h3,h4,blockquote):last-child::after, body[data-view="home"] #screen #conversa…
220.1　布局变化，复核重排与命中 eyraOldStatusFold
232.1　绘制变化，复核长帧 eyraOldRingShrink
271.1　绘制变化，复核长帧 eyraNewHaloSprout
326.1　绘制变化，复核长帧 eyraSigPop
414.1　绘制变化，复核长帧 eyraVoiceSwap
482.3　绘制变化，复核长帧 .eyra-t-icon
497.3　绘制变化，复核长帧 .eyra-t-icon .t-edge
527.3　绘制变化，复核长帧 .eyra-t-icon svg.t-glyph
536.3　循环，复核隐藏后停绘 .eyra-t-row[data-state="running"] .eyra-t-icon .t-flow
539.3　循环，复核隐藏后停绘 .eyra-t-row[data-state="running"] .eyra-t-icon::after
542.3　循环，复核隐藏后停绘 .eyra-t-row[data-state="running"] .eyra-t-icon svg.t-glyph
695.3　布局变化，复核重排与命中 .eyra-t-stream
807.3　循环，复核隐藏后停绘 .eyra-t-thumb-scan
810.1　布局变化，复核重排与命中 eyraScan
868.3　绘制变化，复核长帧 .eyra-ask-pill
954.3　绘制变化，复核长帧 .sim-btn
```

## eyra-tool-stream.mjs

`中枢/AIDEBUG/simulator/eyra-tool-stream.mjs`

工程工具 · 原清单未列入

```text
166.22　循环，复核隐藏后停绘 step · requestAnimationFrame
337.25　循环，复核隐藏后停绘 step · requestAnimationFrame
357.11　直接动画，核对打断与恢复 setCeilingLocked · emergence.animate
363.11　直接动画，核对打断与恢复 setCeilingLocked · streamViewport.animate
799.7　直接动画，核对打断与恢复 runFluidTurnHandoff · latestUser.animate
```
