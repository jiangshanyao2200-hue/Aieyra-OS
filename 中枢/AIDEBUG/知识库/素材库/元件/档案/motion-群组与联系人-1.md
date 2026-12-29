# 动效 · 群组与联系人

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## contacts.css

`核心/OS/Client/Desktop/ui/contacts.css`

产品与共享层 · 原登记消费 token.glass

```text
12.312　样式过渡 .sd-name-input　transition · border-color var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease)　需检查引用处或主题　绘制变化，复核长帧
```

## groups.css

`核心/OS/Client/Desktop/ui/groups.css`

产品与共享层 · 原登记消费 token.glass

```text
21.65　样式动画 .group-face[data-active=true]::before　animation · role-orbit 8s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
22.42　样式动画 body.reduce-motion .group-face::before　animation · none!important　此处停用或暂停
23.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
23.63　样式动画 .group-face::before　animation · none!important　此处停用或暂停
49.2　样式过渡 .group-page .gv-icon　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast)　同段样式含降动效条件
113.2　样式过渡 .group-page .gv-send　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast)　同段样式含降动效条件
200.38　样式过渡 .group-editor .ge-face .group-face　transition · transform 180ms var(--ui-ease,cubic-bezier(.2,.8,.2,1))　同段样式含降动效条件
203.178　样式过渡 .group-editor .ge-face .ce-avatar-cue　transition · opacity 160ms ease　同段样式含降动效条件
211.251　样式过渡 .group-editor .ge-host　transition · background-color 160ms ease,box-shadow 160ms ease　同段样式含降动效条件　绘制变化，复核长帧
214.198　样式过渡 .group-editor .ge-host-menu　transition · opacity 150ms ease,transform 180ms var(--ui-ease,cubic-bezier(.2,.8,.2,1)),display 180ms allow-discrete,overlay 180ms allow-discrete　同段样式含降动效条件
216.19　入场初态 .group-editor .ge-host-menu:popover-open　opacity 0, transform translateY(-4px) scale(.98)　同段样式含降动效条件
217.166　样式过渡 .group-editor .ge-host-menu .ge-host-option　transition · background-color 140ms ease　同段样式含降动效条件
223.282　样式过渡 .ge-search　transition · background-color 160ms ease,box-shadow 160ms ease　同段样式含降动效条件　绘制变化，复核长帧
228.207　样式过渡 .group-editor .ge-pick　transition · background-color 160ms ease,box-shadow 160ms ease,transform 130ms var(--ui-ease,cubic-bezier(.2,.8,.2,1))　同段样式含降动效条件　绘制变化，复核长帧
228.325　样式动画 .group-editor .ge-pick　animation · ge-pick-in 170ms var(--ui-ease,cubic-bezier(.2,.8,.2,1)) var(--ge-delay,0ms) both　同段样式含降动效条件
234.135　样式过渡 .group-editor .ge-pick .ce-option-act　transition · background-color 160ms ease,transform 180ms cubic-bezier(.34,1.56,.64,1),box-shadow 160ms ease　同段样式含降动效条件　绘制变化，复核长帧
237.1　关键帧 ge-pick-in　opacity, transform · from → to　同段样式含降动效条件
242.27　样式过渡 .group-editor .ce-error　transition · opacity 180ms ease　同段样式含降动效条件
246.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
247.51　样式动画 .gv-working,.gv-station,.group-editor .ge-pick　animation · none!important　此处停用或暂停
248.128　样式过渡 .group-editor .ge-face .group-face,.group-editor .ge-host-menu,.group-editor .ge-pick,.group-editor .ge-pick .ce-option-act　transition · none!important　此处停用或暂停
250.45　样式动画 body.reduce-motion .group-editor .ge-pick　animation · none!important　此处停用或暂停
251.151　样式过渡 body.reduce-motion :is(.group-editor .ge-face .group-face,.group-editor .ge-host-menu,.group-editor .ge-pick,.group-editor .ge-pick .ce-option-a…　transition · none!important　此处停用或暂停
```
