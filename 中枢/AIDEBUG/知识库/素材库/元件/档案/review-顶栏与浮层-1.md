# 复核 · 顶栏与浮层

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## module-gestures.mjs

`核心/OS/Client/Desktop/ui/module-gestures.mjs`

产品与共享层 · 原清单未列入 · 直接引用 module-dock.mjs

```text
85.193　直接动画，核对打断与恢复 paint · host.animate
```

## module-shell.css

`核心/OS/Client/Desktop/ui/module-shell.css`

产品与共享层 · 原登记消费 token.glass

```text
50.2　复核入口隐藏条件 body #status-anchor.module-bar #usage-anchor :is(.usage-current,.status-readout)
68.181　绘制变化，复核长帧 .module-tabs button
101.171　循环，复核隐藏后停绘 #control-state::before
121.189　循环，复核隐藏后停绘 .module-situation .st-dot
122.144　循环，复核隐藏后停绘 .module-situation .st-dot::after
```

## module-surfaces.css

`核心/OS/Client/Desktop/ui/module-surfaces.css`

产品与共享层 · 原清单未列入

```text
26.1　复核入口隐藏条件 body[data-home-detached=true] #desktop-dock > :not(#dock-session-new):not(#dock-sessions), body[data-home-detached=true] :is(.window-controls,#brand-title,#account-status)
30.1　复核入口隐藏条件 body.module-container #usage-anchor
```

## session-status.mjs

`核心/OS/Client/Desktop/ui/session-status.mjs`

产品与共享层 · 原登记消费 token.motion、box.dialog、box.menu、box.native-tip · 直接引用 program-agent-window.mjs、app.mjs

```text
54.14　绘制变化，复核长帧 paint · animateUI
```

## surface-menu.css

`核心/OS/Client/Desktop/ui/surface-menu.css`

产品与共享层 · 原登记消费 token.glass

```text
100.324　绘制变化，复核长帧 .module-dock-menu .sm-seg-btn
126.1　复核键盘焦点替代标记 .module-dock-menu[data-menu-input=pointer] button:focus-visible
```

## surface.css

`核心/OS/Client/Desktop/ui/surface.css`

产品与共享层 · 原清单未列入

```text
97.79　复核入口隐藏条件 body #usage-anchor > span:first-child, body #usage-anchor .usage-separator
```
