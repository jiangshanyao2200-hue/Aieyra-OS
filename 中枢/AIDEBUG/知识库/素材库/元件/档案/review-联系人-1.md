# 复核 · 联系人

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## contacts.css

`核心/OS/Program/contacts/contacts.css`

产品与共享层 · 原登记消费 token.glass · 直接引用 contacts.css

```text
25.110　绘制变化，复核长帧 body #desktop-dock #dock-sessions
36.1　复核键盘焦点替代标记 :is(.sd-row,.cp-row,.sd-pick,.gv-pick):focus-visible
39.227　布局变化，复核重排与命中 .glide
96.2　布局变化，复核重排与命中 #home-inbox .sd-active-cursor
104.158　绘制变化，复核长帧 #home-inbox .sd-row
157.70　循环，复核隐藏后停绘 :is(.cp-row,.sd-pick) .role-ring:not([data-state=idle]) .role-face
205.217　绘制变化，复核长帧 .cp-search
209.238　绘制变化，复核长帧 :is(.cp-icon,.cp-tool)
215.1　复核键盘焦点替代标记 .cp-row
242.172　绘制变化，复核长帧 :is(.ce-primary,.ce-secondary)
255.1　复核键盘焦点替代标记 .ce-shell
276.265　绘制变化，复核长帧 :is(.ce-name,.ce-bio)
286.389　绘制变化，复核长帧 .ce-pick
292.465　绘制变化，复核长帧 .contact-editor .ce-row > .glass-select
304.250　绘制变化，复核长帧 .ce-add
335.1　复核键盘焦点替代标记 .contact-editor :is(.ce-shell,.ce-name,.ce-bio,.ce-prompt,.ce-option,.ce-seg,.ce-pick,.ce-add,.ce-avatar,.ce-close,.ce-delete,.ce-primary,.ce-secondary):focus-visible
345.1　复核键盘焦点替代标记 .contact-confirm :is(button):focus-visible
360.1　复核键盘焦点替代标记 .cp-search:focus-visible
392.463　绘制变化，复核长帧 .contact-editor .ce-effect-field > .glass-select
416.367　绘制变化，复核长帧 .session-drawer-head :is(.sd-tab,#sd-new)
```

## contacts.mjs

`核心/OS/Program/contacts/contacts.mjs`

产品与共享层 · 原登记实现 box.confirm、box.confirm · 直接引用 library-preview.mjs、app.mjs、contacts.mjs、contacts-module.mjs

```text
798.3　直接动画，核对打断与恢复 animateWorkspaceSwitch · target.animate
```
