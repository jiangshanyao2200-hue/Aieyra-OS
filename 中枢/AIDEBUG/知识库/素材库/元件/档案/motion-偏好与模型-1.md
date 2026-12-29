# 动效 · 偏好与模型

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## appearance.css

`核心/OS/Client/Desktop/ui/appearance.css`

产品与共享层 · 原清单未列入

```text
14.1　关键帧 st-in　opacity, transform, filter, letter-spacing · from → to　需检查引用处或主题　绘制变化，复核长帧
15.1　关键帧 st-out　opacity, transform, filter, letter-spacing · to　需检查引用处或主题　绘制变化，复核长帧
16.1　关键帧 link-state-breathe　opacity, transform · 0%,100% → 50%　需检查引用处或主题
17.1　关键帧 link-state-in　opacity, translate · from　需检查引用处或主题
```

## prompt-library.css

`核心/OS/Client/Desktop/ui/prompt-library.css`

产品与共享层 · 原清单未列入

```text
19.3　样式过渡 body :is(.ce-profile .ce-prompt-tools,#onboarding #prompt-settings .prompt-actions)>button[aria-haspopup=dialog]　transition · color var(--ui-fast),background-color var(--ui-fast)　同段样式含降动效条件
68.3　样式过渡 body .prompt-library button　transition · background-color var(--ui-fast),color var(--ui-fast)　同段样式含降动效条件
157.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
157.67　样式过渡 body .prompt-library button　transition · none　此处停用或暂停
```

## prompts.mjs

`核心/OS/Client/Desktop/ui/prompts.mjs`

产品与共享层 · 原登记消费 ctrl.tabs、fb.inline-feedback · 直接引用 settings-controller.mjs

```text
67.9　逐帧调度 load · globalThis.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## settings-extension.css

`核心/OS/Client/Desktop/ui/settings-extension.css`

产品与共享层 · 原清单未列入

```text
62.49　样式动画 body.settings-extension[data-visible=false] *　animation-play-state · paused!important　此处停用或暂停
165.372　样式过渡 body.settings-extension #onboarding .role-box .glass-select　transition · border-color 150ms var(--ui-ease),background-color 150ms var(--ui-ease),box-shadow 150ms var(--ui-ease),color 150ms var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
175.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
175.106　样式过渡 body.settings-extension #onboarding .settings-head .ui-tabs button　transition · none　此处停用或暂停
193.2　样式过渡 body.settings-extension #onboarding .model-editor input[type=text].me-length, body #onboarding .model-editor input[type=text].me-length　transition · background-color 140ms var(--ui-ease),border-color 140ms var(--ui-ease),box-shadow 140ms var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
208.86　样式过渡 body.settings-extension #onboarding [data-loading=true] #request-rows, body.settings-extension #onboarding [data-loading=true] #request-summary　transition · opacity 120ms ease-out　同段样式含降动效条件
218.117　样式过渡 body.settings-extension #onboarding :is(.media-source,.primary-pill,.glass-pill,.role-tab,.look-tab,.settings-save)　transition · background-color 150ms ease-out,box-shadow 150ms ease-out,border-color 150ms ease-out,scale 120ms ease-out,color 150ms ease-out　同段样式含降动效条件　绘制变化，复核长帧
219.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
221.80　样式动画 body.settings-extension:not(.reduce-motion) .me-details[open] .me-detail-body　animation · settings-reveal 160ms ease-out　选择条件排除降动效
223.1　关键帧 settings-reveal　opacity, translate · from → to　同段样式含降动效条件
```

## settings-page.mjs

`核心/OS/Client/Desktop/ui/settings-page.mjs`

产品与共享层 · 原清单未列入 · 直接引用 browser.mjs、conversation-surface.mjs、module-container.mjs、module-page.mjs、app.mjs

```text
91.102　逐帧调度 schedule · win.requestAnimationFrame　surface · 帧调度，可能只做布局　需检查引用处或主题
108.3　中断与停绘 open · win.cancelAnimationFrame　frame　需检查引用处或主题
109.3　中断与停绘 open · win.cancelAnimationFrame　leaveFrame　需检查引用处或主题
157.3　中断与停绘 switched · win.cancelAnimationFrame　frame　需检查引用处或主题
158.3　中断与停绘 switched · win.cancelAnimationFrame　leaveFrame　需检查引用处或主题
166.112　中断与停绘 close · win.cancelAnimationFrame　frame　需检查引用处或主题
166.144　中断与停绘 close · win.cancelAnimationFrame　leaveFrame　需检查引用处或主题
```

## settings.css

`核心/OS/Client/Desktop/ui/settings.css`

产品与共享层 · 原登记消费 token.glass

```text
34.253　样式过渡 body #onboarding .settings-tabs button　transition · color var(--t1) var(--ease),background-color var(--t1) var(--ease),box-shadow var(--t1) var(--ease),transform 120ms var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
35.194　样式过渡 body #onboarding .settings-tabs button svg　transition · transform 160ms var(--ease),opacity 160ms var(--ease)　同段样式含降动效条件
46.354　样式过渡 body #onboarding :is(.settings-actions button:not(.quiet,.text-button),.primary-pill,.picker-save,.picker-toggle[data-added=true],.picker-check[…　transition · background-color 160ms var(--ease),box-shadow 160ms var(--ease),transform 120ms var(--ease),opacity 160ms var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
87.271　样式过渡 body #onboarding :is(input:not([type=checkbox]):not([type=color]):not([type=range]),select)　transition · border-color var(--t1) var(--ease)　同段样式含降动效条件
99.248　样式过渡 body #onboarding .range-recommended　transition · background-color var(--ui-fast) var(--ui-ease),border-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
255.41　样式过渡 body.reduce-motion .glass-select-list　transition · none　此处停用或暂停
267.303　样式过渡 body #onboarding .account-menu .account-avatar　transition · box-shadow var(--t1) ease　同段样式含降动效条件　绘制变化，复核长帧
270.319　样式过渡 body #onboarding .account-pop　transition · opacity 160ms ease,translate 220ms var(--ease),visibility 0s linear 220ms　同段样式含降动效条件
272.118　样式过渡 body #onboarding .account-menu:is(:hover,:focus-within) .account-pop　transition-delay · 0s　同段样式含降动效条件
329.459　样式过渡 .glass-select-list.catalog button.glass-select-group::after　transition · transform 160ms ease　同段样式含降动效条件
396.53　样式动画 body #onboarding #aieyra-sync[aria-busy=true] svg　animation · account-sync-turn 1.1s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
397.1　关键帧 account-sync-turn　transform · to　同段样式含降动效条件
398.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
398.94　样式动画 body #onboarding #aieyra-sync[aria-busy=true] svg　animation · none　此处停用或暂停
411.186　样式过渡 body #onboarding .catalog-row　transition · background-color var(--t1) var(--ease)　同段样式含降动效条件
418.271　样式动画 body #onboarding .catalog-add[data-state=busy]　animation · catalog-spin 900ms linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
419.1　关键帧 catalog-spin　rotate · to　同段样式含降动效条件
420.64　样式动画 body.reduce-motion #onboarding .catalog-add[data-state=busy]　animation · none　此处停用或暂停
430.351　样式过渡 body #onboarding .pool-chip　transition · background-color 150ms var(--ease),box-shadow 150ms var(--ease),transform 120ms var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
434.242　样式过渡 body #onboarding .pool-chip-x　transition · background-color 140ms var(--ease),color 140ms var(--ease),transform 120ms var(--ease)　同段样式含降动效条件
468.204　样式过渡 body #onboarding .link-switch　transition · background-color var(--t1) var(--ease),box-shadow var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
469.140　样式过渡 body #onboarding .link-switch-knob　transition · translate var(--t2) var(--ease),background-color var(--t1) var(--ease)　同段样式含降动效条件
491.205　样式过渡 body #onboarding .key-line　transition · opacity var(--t2) var(--ease)　同段样式含降动效条件
515.118　样式过渡 body #onboarding .provider-chevron　transition · rotate var(--t2) var(--ease)　同段样式含降动效条件
518.61　样式动画 body #onboarding .provider-keys　animation · keys-in 220ms var(--ease) both　同段样式含降动效条件
519.1　关键帧 keys-in　opacity, translate · from　同段样式含降动效条件
549.251　样式过渡 body #onboarding .role-box　transition · background-color 180ms var(--ui-ease),box-shadow 180ms var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
562.233　样式过渡 body #onboarding .model-template　transition · grid-template-columns 260ms var(--ui-ease,cubic-bezier(.2,.8,.2,1)),opacity 180ms ease,transform 260ms var(--ui-ease,cubic-bezier(.2,.8,.2,1)),margin-inline-end 260ms…　同段样式含降动效条件　布局变化，复核重排与命中
568.487　样式过渡 body #onboarding .model-role-controls .template-toggle　transition · color 180ms var(--ui-ease),background-color 180ms var(--ui-ease),box-shadow 180ms var(--ui-ease),transform 120ms var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
575.329　样式过渡 body #onboarding .template-switch-track　transition · background-color 220ms var(--ui-ease),box-shadow 220ms var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
576.262　样式过渡 body #onboarding .template-switch-thumb　transition · transform 240ms cubic-bezier(.34,1.35,.64,1),background-color 180ms ease,width 140ms ease　同段样式含降动效条件　布局变化，复核重排与命中
602.57　样式过渡 body.reduce-motion #onboarding .model-template, body.reduce-motion #onboarding .template-toggle, body.reduce-motion #onboarding .template-switch…　transition · none　此处停用或暂停
603.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
607.44　样式过渡 body #onboarding .model-template, body #onboarding .template-toggle, body #onboarding .template-switch-track, body #onboarding .template-switch-…　transition · none　此处停用或暂停
610.49　样式动画 body #onboarding .link-params　animation · keys-in 220ms var(--ease) both　同段样式含降动效条件
623.34　样式动画 body dialog.model-picker[open]　animation · picker-in 240ms cubic-bezier(.2,.8,.2,1) both　同段样式含降动效条件
624.38　样式动画 body dialog.model-picker::backdrop　animation · picker-fade 240ms ease both　同段样式含降动效条件
625.1　关键帧 picker-in　opacity · from　同段样式含降动效条件
626.1　关键帧 picker-fade　opacity · from　同段样式含降动效条件
638.267　样式过渡 body .picker-bulk　transition · background-color 160ms ease,color 160ms ease,opacity 160ms ease　同段样式含降动效条件
643.198　样式过渡 body .picker-row　transition · background-color 120ms ease　同段样式含降动效条件
651.174　样式过渡 body .picker-icon　transition · background-color 140ms ease,color 140ms ease　同段样式含降动效条件
653.126　样式动画 body .picker-icon[data-state=testing]　animation · picker-spin 900ms linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
661.1　关键帧 picker-spin　rotate · to　同段样式含降动效条件
662.55　样式动画 body.reduce-motion .picker-icon[data-state=testing]　animation · none　此处停用或暂停
688.393　样式过渡 body #onboarding .param-seg .param-seg-item　transition · background-color var(--t1) var(--ease),color var(--t1) var(--ease),box-shadow var(--t1) var(--ease),transform 120ms var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
706.424　样式过渡 body #onboarding .context-slider .range-value, body #onboarding .context-slider .range-value-btn　transition · background-color 140ms ease,box-shadow 140ms ease　同段样式含降动效条件　绘制变化，复核长帧
723.361　样式过渡 body #onboarding dialog.model-picker label.picker-search, body dialog.model-picker label.picker-search　transition · box-shadow var(--t1) var(--ease),background-color var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
729.401　样式过渡 body dialog.model-picker .picker-tool　transition · background-color var(--t1) var(--ease),color var(--t1) var(--ease),box-shadow var(--t1) var(--ease),opacity var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
740.307　样式过渡 body dialog.model-picker .picker-check　transition · box-shadow var(--t1) var(--ease),background-color var(--t1) var(--ease),color var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
753.98　样式动画 body .picker-dots i　animation · picker-dot 1s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
754.36　样式动画 body .picker-dots i:nth-child(2)　animation-delay · .15s　同段样式含降动效条件
755.36　样式动画 body .picker-dots i:nth-child(3)　animation-delay · .3s　同段样式含降动效条件
756.1　关键帧 picker-dot　opacity, translate · 40%　同段样式含降动效条件
757.255　样式动画 body dialog.model-picker .picker-icon　animation · none!important　此处停用或暂停
757.281　样式过渡 body dialog.model-picker .picker-icon　transition · background-color var(--t1) var(--ease),color var(--t1) var(--ease),box-shadow var(--t1) var(--ease)　同段样式含降动效条件　绘制变化，复核长帧
771.37　样式动画 body.reduce-motion .picker-dots i　animation · none　此处停用或暂停
802.353　样式过渡 body #onboarding .key-eye-btn　transition · color 140ms ease,background-color 140ms ease　同段样式含降动效条件
807.280　样式动画 body #onboarding .key-line-x[data-armed=true]　animation · arm-pop .32s cubic-bezier(.3,1.4,.5,1)　同段样式含降动效条件
811.273　样式动画 body #onboarding .key-line-x[data-armed=true]::after, body #onboarding .provider-remove[data-armed=true]::after　animation · arm-countdown 6s linear var(--arm-delay,0s) forwards　同段样式含降动效条件
813.211　样式动画 body #onboarding .provider-remove[data-armed=true]　animation · arm-pop .32s cubic-bezier(.3,1.4,.5,1)　同段样式含降动效条件
814.1　关键帧 arm-pop　scale · 0% → 60% → 100%　同段样式含降动效条件
815.1　关键帧 arm-countdown　transform · from → to　同段样式含降动效条件
828.37　样式动画 body .picker-log[data-fresh=true]　animation · log-in .3s cubic-bezier(.2,.8,.2,1)　同段样式含降动效条件
829.57　样式动画 body .picker-log[data-fresh=true] .log-sent .log-text　animation · log-type .5s steps(24,end)　同段样式含降动效条件
830.126　样式动画 body .picker-log[data-fresh=true][data-state=ok] .log-reply, body .picker-log[data-fresh=true][data-state=fail] .log-reply　animation · log-reply .42s cubic-bezier(.2,.8,.2,1)　同段样式含降动效条件
831.1　关键帧 log-in　opacity, translate · from　同段样式含降动效条件
832.1　关键帧 log-type　clip-path · from → to　同段样式含降动效条件　绘制变化，复核长帧
833.1　关键帧 log-reply　opacity, translate · 0% → 100%　同段样式含降动效条件
837.71　样式动画 body .picker-mark[data-state=testing]　animation · mark-beat 1.25s cubic-bezier(.3,.7,.4,1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
838.1　关键帧 mark-beat　scale, opacity · 0%,100% → 12% → 24% → 36% → 50%　同段样式含降动效条件
867.240　样式过渡 body #onboarding .request-chip　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
```

## settings.mjs

`核心/OS/Client/Desktop/ui/settings.mjs`

产品与共享层 · 原登记消费 motion.edge-trim · 直接引用 entry.mjs

```text
48.20　逐帧调度 scheduleOverlay · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
53.36　中断与停绘 setupSettingsWindow · doc.defaultView?.cancelAnimationFrame　overlayFrame　需检查引用处或主题
```

## theme-library-viewer.mjs

`核心/OS/Client/Desktop/ui/theme-library-viewer.mjs`

产品与共享层 · 原清单未列入 · 直接引用 theme-library.mjs

```text
51.31　逐帧调度 scheduleRefresh · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
75.39　中断与停绘 destroy · win?.cancelAnimationFrame　resizeFrame　需检查引用处或主题
```

## theme-library.css

`核心/OS/Client/Desktop/ui/theme-library.css`

产品与共享层 · 原登记消费 token.glass

```text
33.128　样式过渡 .theme-card-open　transition · opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
111.224　样式动画 body .theme-library[data-visible=false] .role-ring,body .theme-library[data-visible=false] .role-ring *,body .theme-library[data-visible=false] …　animation-play-state · paused　此处停用或暂停
132.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
132.78　样式过渡 .theme-category i,.theme-card-open　transition · none　此处停用或暂停
150.2　样式过渡 body .theme-grid[data-category=avatar] .theme-picture　transition · transform 200ms var(--ui-ease,cubic-bezier(.2,.8,.2,1)),box-shadow 200ms var(--ui-ease,cubic-bezier(.2,.8,.2,1))　同段样式含降动效条件　绘制变化，复核长帧
155.2　样式过渡 body .theme-grid[data-category=avatar] .theme-picture::after　transition · box-shadow 200ms var(--ui-ease,cubic-bezier(.2,.8,.2,1))　同段样式含降动效条件　绘制变化，复核长帧
166.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
```

## theme-library.mjs

`核心/OS/Client/Desktop/ui/theme-library.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button、ctrl.tabs、ctrl.pagination、box.dialog、id.role-ring、ctrl.control-icon · 直接引用 profile-media.mjs、contacts.mjs

```text
249.14　逐帧调度 scheduleGridResize · win.requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
254.396　中断与停绘 close · host.ownerDocument?.defaultView?.cancelAnimationFrame　gridFrame　需检查引用处或主题
```
