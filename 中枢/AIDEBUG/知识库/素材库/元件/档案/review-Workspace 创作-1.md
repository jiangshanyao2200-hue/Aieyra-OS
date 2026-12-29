# 复核 · Workspace 创作

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## artist.mjs

`核心/OS/Program/workspace/artist.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 board.mjs

```text
86.14　直接动画，核对打断与恢复 transition · avatar.animate
209.22　直接动画，核对打断与恢复 render · avatar.animate
```

## connections.mjs

`核心/OS/Program/workspace/connections.mjs`

产品与共享层 · 原清单未列入 · 直接引用 gallery.mjs

```text
344.34　循环，复核隐藏后停绘 tick · requestAnimationFrame
```

## feedback.css

`核心/OS/Program/workspace/feedback.css`

产品与共享层 · 原清单未列入 · 直接引用 workspace.css

```text
182.1　复核键盘焦点替代标记 #workspace-module-view .ws-wire:focus
202.60　循环，复核隐藏后停绘 body:not(.reduce-motion) .ws-wire-bridge .ws-wire-pulse
203.51　绘制变化，复核长帧 body:not(.reduce-motion) .ws-link-port::before
```

## gallery.mjs

`核心/OS/Program/workspace/gallery.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 board.mjs

```text
487.11　绘制变化，复核长帧，直接动画，核对打断与恢复 present · img.animate
507.7　直接动画，核对打断与恢复 present · node.animate
```

## workspace.css

`核心/OS/Program/workspace/workspace.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
35.1　复核键盘焦点替代标记 #workspace-module-view .ws-artist-text:focus-visible
46.1　复核键盘焦点替代标记 #workspace-module-view .workspace-viewport:focus-visible
318.64　绘制变化，复核长帧 body:not(.reduce-motion) .ws-card:not(.is-moving) .ws-picture
327.100　循环，复核隐藏后停绘 .ws-working.is-live::after
339.1　复核键盘焦点替代标记 #workspace-module-view .ws-card[data-placement]:focus-visible
363.75　循环，复核隐藏后停绘 body:not(.reduce-motion,[data-visible=false]) .ws-queue.is-live::before
366.5　循环，复核隐藏后停绘 body:not(.reduce-motion,[data-visible=false]) .ws-queue.is-live
```
