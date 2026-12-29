# 复核 · 共用界面

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-conversation.css

`中枢/UI/agent-conversation.css`

产品与共享层 · 原清单未列入 · 直接引用 hub-window.html、workspace.css

```text
119.48　布局变化，复核重排与命中 body:not(.reduce-motion) .agent-sidebar-tray
121.1　复核键盘焦点替代标记 .agent-sidebar .agent-sidebar-resize
144.57　布局变化，复核重排与命中 body:not(.reduce-motion) .agent-sidebar-resize::after
```

## chat-tool-stream.css

`中枢/UI/chat-tool-stream.css`

产品与共享层 · 原清单未列入 · 直接引用 conversation.html、folded-overlay.html、index.html

```text
124.1　绘制变化，复核长帧 aieyraThoughtCalmIn
144.3　循环，复核隐藏后停绘 body .typing > :is(p,h1,h2,h3,h4,blockquote):last-child::after, body .typing > [data-content-schema="aieyra.content.quote/1"]:last-child > block…
370.3　循环，复核隐藏后停绘 .aieyra-t-row[data-state="running"] .aieyra-t-icon .t-flow
373.3　循环，复核隐藏后停绘 .aieyra-t-row[data-state="running"] .aieyra-t-icon::after
376.3　循环，复核隐藏后停绘 .aieyra-t-row[data-state="running"] .aieyra-t-icon svg.t-glyph
379.3　循环，复核隐藏后停绘 .aieyra-t-row[data-state="running"][data-kind="search"] .aieyra-t-icon svg.t-glyph
382.3　循环，复核隐藏后停绘 .aieyra-t-row[data-state="running"][data-kind="patch"] .aieyra-t-icon svg.t-glyph
385.3　循环，复核隐藏后停绘 .aieyra-t-row[data-state="running"][data-kind="plan"] .aieyra-t-icon svg.t-glyph
388.3　循环，复核隐藏后停绘 .aieyra-t-row[data-state="running"][data-kind="web"] .aieyra-t-icon svg.t-glyph
391.3　循环，复核隐藏后停绘 .aieyra-t-row[data-state="running"][data-kind="batch"] .aieyra-t-icon svg.t-glyph
570.3　布局变化，复核重排与命中 .aieyra-t-detail
642.3　布局变化，复核重排与命中 .aieyra-t-stream
716.3　循环，复核隐藏后停绘 .aieyra-t-thumb-scan
719.1　布局变化，复核重排与命中 aieyraScan
789.3　循环，复核隐藏后停绘 .aieyra-t-batch-item[data-state="running"] .aieyra-t-batch-dot
890.3　循环，复核隐藏后停绘 .aieyra-delegate-panel[data-state="running"] .aieyra-delegate-dot
1018.3　循环，复核隐藏后停绘 .aieyra-delegate-step[data-state="running"] .aieyra-delegate-step-glyph
1096.3　布局变化，复核重排与命中 .aieyra-t-plan-bar > i
1247.3　循环，复核隐藏后停绘 .chat-layer-tool-ticker[data-state="running"] .chat-layer-tool-ticker-dot
```

## chat-tool-stream.mjs

`中枢/UI/chat-tool-stream.mjs`

产品与共享层 · 原登记实现 ui.chat-stream · 直接引用 companion.mjs、conversation.mjs、folded-overlay.mjs、folded-surface.mjs、layered-chat.mjs 等 8 处

```text
1569.19　循环，复核隐藏后停绘 step · win.requestAnimationFrame
1604.30　直接动画，核对打断与恢复 setCeilingLocked · anchor.animate
1609.28　直接动画，核对打断与恢复 setCeilingLocked · viewport.animate
1834.36　循环，复核隐藏后停绘 tick · win.requestAnimationFrame
```

## infinite-canvas.mjs

`中枢/UI/infinite-canvas.mjs`

产品与共享层 · 原登记实现 box.infinite-canvas · 直接引用 library-preview.mjs、map.mjs、code.mjs、operations.mjs、launcher.mjs 等 11 处

```text
130.22　直接动画，核对打断与恢复 enter · element.animate
```

## os-window-shell.css

`中枢/UI/os-window-shell.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
77.56　绘制变化，复核长帧 body:not(.reduce-motion) .os-float:not([data-moving])
```

## os-window-shell.mjs

`中枢/UI/os-window-shell.mjs`

产品与共享层 · 原登记实现 box.os-window · 直接引用 board-observer.mjs、library-preview.mjs、system-tasks.mjs、viewer.mjs

```text
91.7　直接动画，核对打断与恢复 show · frame.animate
```

## spatial-domain.mjs

`中枢/UI/spatial-domain.mjs`

产品与共享层 · 原登记实现 box.spatial-domain · 直接引用 library-preview.mjs、map.mjs、operations.mjs、board.mjs、toolbar-point.mjs

```text
32.41　直接动画，核对打断与恢复 set · node.animate
```
