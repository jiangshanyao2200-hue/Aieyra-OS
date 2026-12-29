# 复核 · 首页与工作电脑

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## launcher.css

`核心/OS/Program/os/launcher.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
2.1　复核键盘焦点替代标记 body #os-home
106.3　绘制变化，复核长帧 body:not(.reduce-motion) :is(#os-launcher button span,#os-time,#system-windows .os-caption-icon)
110.54　布局变化，复核重排与命中 body:not(.reduce-motion) #os-launcher button::after
```

## app-servers.css

`核心/OS/Program/os/servers/app-servers.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
13.34　绘制变化，复核长帧 .sv-cover-edit
46.318　绘制变化，复核长帧 .sv-add
120.261　绘制变化，复核长帧 .sv-name-field
```

## app-servers.mjs

`核心/OS/Program/os/servers/app-servers.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
137.98　直接动画，核对打断与恢复 paintChart · c.g.animate
```
