# 复核 · 工具与执行

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## desktop.css

`核心/OS/Tool/base/official/terminal/presentation/desktop.css`

产品与共享层 · 原清单未列入

```text
21.214　循环，复核隐藏后停绘 .desktop-terminal-view .run-bar::after
```

## desktop.mjs

`核心/OS/Tool/base/official/terminal/presentation/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 terminal-view.mjs

```text
235.25　循环，复核隐藏后停绘 step · win.requestAnimationFrame
```

## card.css

`核心/OS/Tool/base/official/update_plan/presentation/card.css`

产品与共享层 · 原清单未列入 · 直接引用 workspace.css

```text
18.54　循环，复核隐藏后停绘 .in_progress .step-mark
```

## desktop.css

`核心/OS/Tool/base/official/update_plan/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 desktop-shell.css

```text
11.122　布局变化，复核重排与命中 .plan-meter span
20.122　循环，复核隐藏后停绘 .plan-step[data-state=in_progress] .plan-dot
```

## desktop.css

`核心/OS/Tool/base/official/view_image/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 forms.css

```text
12.89　循环，复核隐藏后停绘 body :is(#stage,.team-exec) .image-view[data-state=looking] .image-eye
17.338　循环，复核隐藏后停绘 body :is(#stage,.team-exec) .image-view.compact:not([data-state=looking]):not([data-state=failed]) .image-lens
```

## desktop.css

`核心/OS/Tool/base/official/web_search/presentation/desktop.css`

产品与共享层 · 原清单未列入 · 直接引用 forms.css

```text
15.120　循环，复核隐藏后停绘 body :is(#stage,.team-exec) .search-caret
22.1　绘制变化，复核长帧 hit-in
28.171　循环，复核隐藏后停绘 body :is(#stage,.team-exec) .search-skeleton
```

## projection.css

`核心/OS/Tool/presentation/projection.css`

产品与共享层 · 原清单未列入 · 直接引用 work-surface.css

```text
86.74　循环，复核隐藏后停绘 .tool-work-surface .projection-glyph
87.1　绘制变化，复核长帧 brief-signal
89.171　循环，复核隐藏后停绘 .brief-journal section[data-writing=true] pre::after
```
