# 动效 · 联系人

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## contacts.css

`核心/OS/Program/contacts/contacts.css`

产品与共享层 · 原登记消费 token.glass · 直接引用 contacts.css

```text
25.110　样式过渡 body #desktop-dock #dock-sessions　transition · color var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),opacity var(--ui-enter) var(--ui-ease),sca…　同段样式含降动效条件　绘制变化，复核长帧
30.75　样式过渡 #dock-sessions svg path　transition · transform var(--ui-move) var(--ui-ease)　同段样式含降动效条件
39.227　样式过渡 .glide　transition · translate 320ms cubic-bezier(.3,1.14,.4,1),width 320ms cubic-bezier(.3,1.14,.4,1),height 320ms cubic-bezier(.3,1.14,.4,1),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　布局变化，复核重排与命中
41.26　样式过渡 .glide[data-jump=true]　transition · opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
81.244　样式过渡 .sd-toggle　transition · color var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
82.155　样式过渡 .sd-toggle svg,.sd-pick-new svg　transition · transform var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
87.114　样式动画 .sd-sessions　animation · sd-expand var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
88.1　关键帧 sd-expand　opacity, translate · from → to　同段样式含降动效条件
96.2　样式过渡 #home-inbox .sd-active-cursor　transition · transform 260ms cubic-bezier(.22,.92,.28,1),height 220ms cubic-bezier(.22,.92,.28,1),opacity 180ms ease　同段样式含降动效条件　布局变化，复核重排与命中
103.43　样式过渡 #home-inbox .sd-active-cursor.no-motion　transition · none　此处停用或暂停
104.158　样式过渡 #home-inbox .sd-row　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),transform 140ms var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
113.34　样式过渡 :is(#home-inbox .sd-folder,#contacts-view .cp-team)　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),transform 120ms var(--ui-ease)　同段样式含降动效条件
115.134　样式过渡 :is(.sd-folder,.cp-team) .sd-folder-chevron　transition · transform var(--ui-enter,240ms) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
157.70　样式动画 :is(.cp-row,.sd-pick) .role-ring:not([data-state=idle]) .role-face　animation · face-work 2.2s var(--ui-ease) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
158.1　关键帧 face-work　scale · 0%,100% → 45%　同段样式含降动效条件
161.297　样式过渡 .contact-bio　transition · opacity var(--ui-fast) var(--ui-ease),translate var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
192.214　样式过渡 .cp-tab　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
205.217　样式过渡 .cp-search　transition · box-shadow var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
209.238　样式过渡 :is(.cp-icon,.cp-tool)　transition · color var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),scale var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
230.79　样式过渡 .cp-tools　transition · opacity var(--ui-fast) var(--ui-ease),translate var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
242.172　样式过渡 :is(.ce-primary,.ce-secondary)　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease),scal…　同段样式含降动效条件　绘制变化，复核长帧
249.210　样式过渡 .ce-delete　transition · color var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
271.165　样式过渡 .ce-avatar-cue　transition · opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
276.265　样式过渡 :is(.ce-name,.ce-bio)　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
286.389　样式过渡 .ce-pick　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
290.76　样式过渡 .ce-pick svg　transition · transform var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
292.465　样式过渡 .contact-editor .ce-row > .glass-select　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
295.386　样式过渡 .contact-editor .ce-row > .glass-select::after　transition · transform var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
299.190　样式过渡 .ce-seg　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
304.250　样式过渡 .ce-add　transition · color var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),rotate var(--ui-enter) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
322.185　样式过渡 .ce-option-act　transition · color var(--ui-fast) var(--ui-ease),background-color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
355.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
356.69　样式动画 .sd-sessions,:is(.sd-row,.cp-row,.sd-pick) .role-ring .role-face　animation · none!important　此处停用或暂停
357.144　样式过渡 .contact-bio,.cp-tools,.sd-toggle svg,.ce-pick svg,.ce-add,.ce-avatar-cue,#dock-sessions svg path,body #desktop-dock #dock-sessions,.sd-row　transition · none!important　此处停用或暂停
358.11　样式过渡 .glide　transition · opacity var(--ui-fast) var(--ui-ease)　选择条件含降动效
361.74　样式动画 body.reduce-motion :is(.sd-row,.cp-row,.sd-pick) .role-ring .role-face　animation · none!important　此处停用或暂停
371.53　样式动画 .contact-editor .ce-preview-status.ce-status-bump　animation · ce-preview-fade 240ms var(--ui-ease) both　同段样式含降动效条件
372.1　关键帧 ce-preview-fade　opacity, translate · from → to　同段样式含降动效条件
376.213　样式过渡 .contact-editor .ce-mode-btn　transition · background-color 150ms var(--ui-ease),color 150ms var(--ui-ease),transform 110ms var(--ui-ease)　同段样式含降动效条件
392.463　样式过渡 .contact-editor .ce-effect-field > .glass-select　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
395.668　样式过渡 .contact-editor .ce-effect-field > .glass-select::after　transition · transform var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
416.367　样式过渡 .session-drawer-head :is(.sd-tab,#sd-new)　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),transform 120ms var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
429.277　样式过渡 .sd-person-actions button　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease),transform 120ms var(--ui-ease)　同段样式含降动效条件
436.72　样式过渡 body.reduce-motion :is(.cp-tab,.cp-team,.sd-folder,.sd-folder-chevron)　transition · none　此处停用或暂停
437.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
437.91　样式过渡 :is(.cp-tab,.cp-team,.sd-folder,.sd-folder-chevron)　transition · none　此处停用或暂停
443.36　样式过渡 body.reduce-motion .session-drawer　transition · none　此处停用或暂停
444.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
444.55　样式过渡 .session-drawer　transition · none　此处停用或暂停
475.36　样式过渡 body dialog.ce-profile .ce-pages button　transition · color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
485.2　样式过渡 .ce-pages button span::after　transition · transform var(--ui-enter) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
563.62　样式过渡 .ce-profile .ce-model svg　transition · transform var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
658.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
659.61　样式动画 .ce-profile *,.ce-profile *::after,.ce-profile *::before　animation · none!important　此处停用或暂停
659.86　样式过渡 .ce-profile *,.ce-profile *::after,.ce-profile *::before　transition · none!important　此处停用或暂停
661.117　样式动画 body.reduce-motion .ce-profile *,body.reduce-motion .ce-profile *::after,body.reduce-motion .ce-profile *::before　animation · none!important　此处停用或暂停
661.142　样式过渡 body.reduce-motion .ce-profile *,body.reduce-motion .ce-profile *::after,body.reduce-motion .ce-profile *::before　transition · none!important　此处停用或暂停
```

## contacts.mjs

`核心/OS/Program/contacts/contacts.mjs`

产品与共享层 · 原登记实现 box.confirm、box.confirm · 直接引用 library-preview.mjs、app.mjs、contacts.mjs、contacts-module.mjs

```text
59.70　画布入口 avatarFromFile · doc.createElement　创建画布　同文件含动效偏好线索
60.17　画布入口 avatarFromFile · canvas.getContext　'2d'　同文件含动效偏好线索
79.16　逐帧调度 avatarsChanged · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
82.19　中断与停绘 cancelPictures · doc.defaultView.cancelAnimationFrame　pictureFrame　同文件含动效偏好线索
222.74　共用动效 stagger · animateUI　{kind:'enter',key:'stagger',delay:i*22,fill:'backwards'} · [{opacity:0,translate:x+'px '+y+'px'},{opacity:1,translate:'0 0'}]　共用动效入口
540.30　动效偏好 organize · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
544.64　共用动效 organize · animateUI　{kind:'fast',key:'folder-fold',delay:i*12,fill:'forwards'} · [{opacity:1,translate:'0 0'},{opacity:0,translate:'0 -8px'}]　共用动效入口
736.78　逐帧调度 syncInbox · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
746.4　中断与停绘 syncInbox · win.cancelAnimationFrame　drawerFrame　同文件含动效偏好线索
794.28　动效偏好 animateWorkspaceSwitch · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
798.3　浏览器动画 animateWorkspaceSwitch · target.animate　{duration:260,easing:'cubic-bezier(0.22,0.92,0.28,1)'} · [{opacity:.45,transform: translate3d(0,${dy}px,0) },{opacity:1,transform:'translate3d(0,0,0)'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
895.4　逐帧调度 select · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
926.39　逐帧调度 scheduleDrawer · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
1095.19　动效偏好 paintDrawer · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
1120.7　共用动效 paintDrawer · animateUI　{kind:'enter',key:'folder-expand',delay:Math.min(expandIdx++,12)*20,fill:'backwards'} · [{opacity:0,translate:'0 -10px'},{opacity:1,translate:'0 0'}]　共用动效入口
1123.43　共用动效 paintDrawer · animateUI　{kind:'enter',key:'drawer-shift'} · [{translate: 0 ${dy}px },{translate:'0 0'}]　共用动效入口
1178.4　共用动效 setupContacts · animateUI　{kind:'fast',key:'contact-column'} · [{opacity:.35,translate:'0 5px'},{opacity:1,translate:'0 0'}]　共用动效入口
1473.3　中断与停绘 close · win.cancelAnimationFrame　drawerFrame　同文件含动效偏好线索
1495.77　动效偏好 confirmDialog · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
1654.4　样式动画 nameInput　animation · none　此处停用或暂停
1659.18　动效偏好 triggerPreviewPulse · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
1885.23　共用动效 openMenu · animateUI　{kind:'fast',key:'pop'} · [{opacity:0,translate:'0 '+(top<r.top-box.top?6:-6)+'px',scale:.98},{opacity:1,translate:'0 0',…　共用动效入口
1917.7　动效偏好 selectPage · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
1917.26　共用动效 selectPage · animateUI　{kind:'fast',key:'page'} · [{opacity:.4,translate:(previous<next?9:-9)+'px 0'},{opacity:1,translate:'0 0'}]　共用动效入口
```

## growth-room.css

`核心/OS/Program/contacts/growth-room.css`

产品与共享层 · 原清单未列入 · 直接引用 contacts.css

```text
24.272　样式过渡 .gr-login-btn　transition · background-color .16s ease,border-color .16s ease　需检查引用处或主题
```

## growth-room.mjs

`核心/OS/Program/contacts/growth-room.mjs`

产品与共享层 · 原清单未列入 · 直接引用 contacts-module.mjs、contacts.mjs

```text
304.4　共用动效 setDrawer · animateUI　{key:'members'} · [{opacity:0,translate:'0 -8px'},{opacity:1,translate:'0 0'}]　共用动效入口
```

## inbox-reading.mjs

`核心/OS/Program/contacts/inbox-reading.mjs`

产品与共享层 · 原清单未列入 · 直接引用 contacts.mjs

```text
6.58　中断与停绘 cancelRestoreFrame · win.cancelAnimationFrame　restoreFrame　需检查引用处或主题
10.39　逐帧调度 scheduleRestore · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```
