# 动效 · 窗口与资源

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## activity-view.css

`核心/OS/Client/Desktop/renderer/activity-view.css`

产品与共享层 · 原清单未列入

```text
11.1644　样式动画 .operation[data-state=running] .operation-mark,.operation[data-state=queued] .operation-mark　animation · orbit 1.6s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
11.1727　样式动画 .operation[data-state=queued] .operation-mark　animation · none　此处停用或暂停
12.1　关键帧 orbit　transform · to　同段样式含降动效条件
13.521　样式动画 .operation[data-state=running] .operation-mark　animation · work-pulse .7s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
14.1　关键帧 work-pulse　opacity, box-shadow · 0%,100% → 50%　同段样式含降动效条件　绘制变化，复核长帧
15.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
15.55　样式动画 .operation-mark　animation · none!important　此处停用或暂停
```

## matrix-window.css

`核心/OS/Client/Desktop/renderer/matrix-window.css`

产品与共享层 · 原清单未列入

```text
12.4047　关键帧 orbit　transform · to　同段样式含降动效条件
12.4600　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
12.4640　样式过渡 *　transition · none!important　此处停用或暂停
12.4666　样式动画 *　animation · none!important　此处停用或暂停
```

## styled-dialog.css

`核心/OS/Client/Desktop/renderer/styled-dialog.css`

产品与共享层 · 原清单未列入

```text
13.297　样式过渡 .actions button　transition · background-color .16s,border-color .16s　同段样式含降动效条件
13.348　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
13.398　样式动画 main　animation · dialog-reveal .16s ease-out　选择条件排除降动效
13.437　关键帧 dialog-reveal　opacity · from → to　同段样式含降动效条件
```

## styles.css

`核心/OS/Client/Desktop/renderer/styles.css`

产品与共享层 · 原清单未列入

```text
16.492　样式过渡 .input　transition · border-color .15s,background .15s　同段样式含降动效条件
18.289　样式过渡 .btn　transition · background .15s,border-color .15s　同段样式含降动效条件
23.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
23.41　样式过渡 *　transition · none!important　此处停用或暂停
```
