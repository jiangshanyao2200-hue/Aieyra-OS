# 复核 · 桌面界面

静态复核线索，尚不能认定为缺陷。请在真实入口复验继承样式、动态名称、焦点、命中与停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## app-shell.css

`核心/OS/Client/Desktop/ui/app-shell.css`

产品与共享层 · 原登记消费 token.glass

```text
26.1　复核键盘焦点替代标记 .orb:focus-visible
45.192　绘制变化，复核长帧 .field
```

## ask-user.css

`核心/OS/Client/Desktop/ui/ask-user.css`

产品与共享层 · 原登记消费 token.glass、box.ask-user

```text
33.333　绘制变化，复核长帧 body #ask-user .ask-option
47.337　绘制变化，复核长帧 .ask-custom-input
```

## copy-gesture.mjs

`核心/OS/Client/Desktop/ui/copy-gesture.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 conversation.mjs、history-selection.mjs、app.mjs、character-editor.mjs、image-library.mjs 等 6 处

```text
25.27　直接动画，核对打断与恢复 bling · node.animate
27.2　绘制变化，复核长帧，直接动画，核对打断与恢复 bling · node.animate
```

## desktop-shell.css

`核心/OS/Client/Desktop/ui/desktop-shell.css`

产品与共享层 · 原登记实现 box.topbar-glass

```text
53.344　绘制变化，复核长帧 #desktop-dock button
59.1　复核入口隐藏条件 body #usage-anchor .usage-separator, body #usage-anchor > span:first-child
64.1　复核入口隐藏条件 body #usage-anchor .model-separator[hidden]
66.1　复核入口隐藏条件 body #usage-anchor .model-display[hidden]
141.329　绘制变化，复核长帧 body #composer,body.composer-open #composer
209.179　循环，复核隐藏后停绘 .activity-orbit[data-active=true] .orbit-trigger::after
240.263　绘制变化，复核长帧 body #onboarding :is(input:not([type=checkbox]):not([type=color]):not([type=range]),select,textarea)
289.73　循环，复核隐藏后停绘 body .history-entry[data-state=running] .tool-dot
322.27　复核入口隐藏条件 body #usage-anchor .model-separator
369.173　绘制变化，复核长帧 body #system-popover .system-entry
454.224　绘制变化，复核长帧 body :is(#composer,.gv-composer,.agent-sidebar .agent-conversation-composer)::after
461.205　绘制变化，复核长帧 body #composer .composer-actions button
465.250　绘制变化，复核长帧 body #composer.has-text #send, body #composer:has(#composer-attachments:not([hidden])) #send
473.456　绘制变化，复核长帧 body #composer .paste-block
509.209　绘制变化，复核长帧 body #composer .paste-ink .paste-token
514.500　绘制变化，复核长帧 body #composer .composer-attachment
529.1　绘制变化，复核长帧 paste-token-in
540.171　循环，复核隐藏后停绘 body #control-state-box .link-state-mark
591.213　绘制变化，复核长帧 body #composer .composer-menu-icon
594.1　复核键盘焦点替代标记 body #composer .composer-menu-item:is(:hover,:focus-visible)
```

## extensions.css

`核心/OS/Client/Desktop/ui/extensions.css`

产品与共享层 · 原清单未列入

```text
27.500　循环，复核隐藏后停绘 .extension-orb .orb-flow
27.617　循环，复核隐藏后停绘 .extension-orb .orb-heart
```

## forms.css

`核心/OS/Client/Desktop/ui/forms.css`

产品与共享层 · 原登记消费 token.glass

```text
107.2　循环，复核隐藏后停绘 body .typing > :is(p,h1,h2,h3,h4,blockquote):last-child::after, body .typing > [data-content-schema="aieyra.content.quote/1"]:last-child > block…
128.132　循环，复核隐藏后停绘 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-state::before
179.53　循环，复核隐藏后停绘 body .rail-orb[data-active=true] .plan-glyph path
185.204　布局变化，复核重排与命中 body .plan-pill
201.1　绘制变化，复核长帧 plan-ripple
277.2　绘制变化，复核长帧 body .hx .chat-entry
497.240　绘制变化，复核长帧 body .artifact-chip
672.202　布局变化，复核重排与命中 body #panel > .hx-search .hx-search-input
686.2　绘制变化，复核长帧 body button.hx-hit
719.466　绘制变化，复核长帧 body #panel button:is(.hx-page-toggle,.hx-search-toggle,.hx-latest)
```

## image-crop.css

`核心/OS/Client/Desktop/ui/image-crop.css`

产品与共享层 · 原清单未列入

```text
19.1　复核键盘焦点替代标记 .image-crop input[type=range]:focus
```

## image-gallery.css

`核心/OS/Client/Desktop/ui/image-gallery.css`

产品与共享层 · 原登记消费 token.glass

```text
20.210　绘制变化，复核长帧 .al-icon
29.1　复核键盘焦点替代标记 .al-tile
30.169　绘制变化，复核长帧 .al-art
66.1　复核键盘焦点替代标记 .al-tile:focus-visible
```

## index.html

`核心/OS/Client/Desktop/ui/index.html`

产品与共享层 · 原登记消费 ctrl.capsule-button、ctrl.round-icon、box.topbar-glass

```text
248.97　复核图标按钮名称 button#profile-tab
248.303　复核图标按钮名称 button#appearance-tab
248.479　复核图标按钮名称 button#aieyra-tab
248.669　复核图标按钮名称 button#providers-tab
248.899　复核图标按钮名称 button#connection-tab
248.1092　复核图标按钮名称 button#requests-tab
248.1304　复核图标按钮名称 button#prompts-tab
248.1488　复核图标按钮名称 button#updates-tab
```

## program-agents.css

`核心/OS/Client/Desktop/ui/program-agents.css`

产品与共享层 · 原登记消费 token.glass

```text
12.35　循环，复核隐藏后停绘 [data-agent-working=true] > svg
```

## program-menu.css

`核心/OS/Client/Desktop/ui/program-menu.css`

产品与共享层 · 原登记消费 token.glass · 直接引用 browser-guard.html

```text
11.28　绘制变化，复核长帧 .program-menu::before
47.2　绘制变化，复核长帧 .program-menu-panel
```

## program-menu.mjs

`核心/OS/Client/Desktop/ui/program-menu.mjs`

产品与共享层 · 原清单未列入

```text
24.14　直接动画，核对打断与恢复 schedule · node.animate
```

## runtime-immune.mjs

`核心/OS/Client/Desktop/ui/runtime-immune.mjs`

产品与共享层 · 原登记实现 token.severity · 直接引用 library-preview.mjs、hub-window.mjs、reports.mjs、system-notices.mjs、app.mjs

```text
569.9　循环，复核隐藏后停绘 sampleTick · win.requestAnimationFrame
```

## subconscious.css

`核心/OS/Client/Desktop/ui/subconscious.css`

产品与共享层 · 原登记消费 token.glass

```text
17.356　循环，复核隐藏后停绘 body .diary-ball
20.1　绘制变化，复核长帧 diary-glow
22.415　布局变化，复核重排与命中 body .diary-pill
28.38　循环，复核隐藏后停绘 body .diary-orb.arrive .diary-ball
29.1　绘制变化，复核长帧 diary-arrive
40.1　绘制变化，复核长帧 diary-dissolve
```

## system.css

`核心/OS/Client/Desktop/ui/system.css`

产品与共享层 · 原登记消费 token.glass

```text
23.1　绘制变化，复核长帧 tv-title-in
24.1　绘制变化，复核长帧 tv-title-out
26.197　循环，复核隐藏后停绘 body .tv-title.idle
27.26　循环，复核隐藏后停绘 body .tv-title.idle.in
33.1　绘制变化，复核长帧 tv-emerge
59.122　循环，复核隐藏后停绘 body .sub-orb[data-state=running] .sub-ring
60.116　循环，复核隐藏后停绘 body .sub-orb[data-waiting=true] .sub-ring
61.1　绘制变化，复核长帧 sub-wait-white
208.227　布局变化，复核重排与命中 body #desktop-dock #dock-situation
211.69　循环，复核隐藏后停绘 body #desktop-dock #dock-link[data-alert=true] svg
218.179　循环，复核隐藏后停绘 .dock-situation .st-dot
219.136　循环，复核隐藏后停绘 .dock-situation .st-dot::after
233.83　循环，复核隐藏后停绘 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-head::before
236.84　循环，复核隐藏后停绘 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-state::before
```

## tool-tray.css

`核心/OS/Client/Desktop/ui/tool-tray.css`

产品与共享层 · 原登记消费 token.glass

```text
22.112　循环，复核隐藏后停绘 body #tool-tray li[data-state=running] > i
26.73　循环，复核隐藏后停绘 body #tool-tray li[data-state=waiting] > i
```

## typewriter.mjs

`核心/OS/Client/Desktop/ui/typewriter.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 companion.mjs、work-transcript.mjs

```text
62.58　循环，复核隐藏后停绘 tick · win.requestAnimationFrame
```

## ui-foundation.css

`核心/OS/Client/Desktop/ui/ui-foundation.css`

产品与共享层 · 原登记消费 token.glass · 直接引用 app-shell.css、extensions.css、module-shell.css、surface-menu.css、ui-system.css 等 6 处

```text
38.2　绘制变化，复核长帧 body :is(.ui-tabs,.theme-sorts,.ui-pages,.settings-actions,.ui-dialog-actions,.me-foot) button,body .ui-rail-button,body button.ui-round-control…
```

## ui-system.css

`核心/OS/Client/Desktop/ui/ui-system.css`

产品与共享层 · 原登记消费 token.glass

```text
52.1　复核键盘焦点替代标记 body #onboarding .identity-controls input:focus
159.1　复核入口隐藏条件 .account-status[hidden]
183.147　循环，复核隐藏后停绘 body .stage-pane[data-state=running] .stage-head::after
207.119　循环，复核隐藏后停绘 body:not(.reduce-motion,[data-visible=false],[data-ui-hidden=true]) .chat-entry[data-streaming=true] .sub-tool-dot
273.92　循环，复核隐藏后停绘 .topbar-icon[data-active=true] .usage-meter
280.1　复核入口隐藏条件 body #status-anchor .session-indicators[hidden]
284.1　复核入口隐藏条件 body #status-anchor [data-usage-only=true] .model-slot
309.1　复核入口隐藏条件 body.session-drawer-open #session-indicators[data-unconfigured=true] #model-name, body #session-indicators[data-icons-only=true][data-unconfigured=true] #model-name
327.36　布局变化，复核重排与命中 body #status-anchor .model-readout
332.77　布局变化，复核重排与命中 .model-slot
354.1　复核键盘焦点替代标记 body .session-model-menu[data-menu-input=pointer] button:focus-visible
400.1　复核入口隐藏条件 body #session-indicators[data-usage-only=true] #model-display
```

## views.mjs

`核心/OS/Client/Desktop/ui/views.mjs`

产品与共享层 · 原登记消费 motion.edge-trim · 直接引用 browser.mjs、chat-column.mjs、companion.mjs、feedback.mjs、history-search.mjs 等 11 处

```text
385.118　直接动画，核对打断与恢复 renderTerminal · node.animate
```

## wallpaper-motion.mjs

`核心/OS/Client/Desktop/ui/wallpaper-motion.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs

```text
82.10　直接动画，核对打断与恢复 frame · layer.animate
```

## window-shell.html

`核心/OS/Client/Desktop/ui/window-shell.html`

产品与共享层 · 原清单未列入

```text
5.1289　循环，复核隐藏后停绘 .shell-spinner
```

## work-surface.css

`核心/OS/Client/Desktop/ui/work-surface.css`

产品与共享层 · 原登记消费 token.glass、ctrl.pty-pill

```text
59.5　布局变化，复核重排与命中 body[data-view=home][data-chat-layer=true][data-shell-work=true] #screen #conversation.layered-chat-content
66.5　布局变化，复核重排与命中 body[data-view=home][data-chat-layer=true][data-shell-work=true] #bottom-bar.layered-chat-composer
112.5　循环，复核隐藏后停绘 body[data-shell-work=true] .work-transcript-block.turn-tool-round[data-active=true]::before
143.3　布局变化，复核重排与命中 #shell-work-stage.shell-work-stage
249.3　绘制变化，复核长帧 .shell-work-stage .sw-pane
287.3　绘制变化，复核长帧 .shell-work-stage .sw-dot
293.3　循环，复核隐藏后停绘 .shell-work-stage .sw-pane[data-state=running] .sw-dot, .shell-work-stage .sw-pty-pill[data-state=running] .sw-dot
482.3　循环，复核隐藏后停绘 .shell-work-stage .sw-progress i
```

## workspace-slide.mjs

`核心/OS/Client/Desktop/ui/workspace-slide.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 browser.mjs、conversation-surface.mjs、module-page.mjs、settings-page.mjs、contacts.mjs

```text
62.62　循环，复核隐藏后停绘 step · win.requestAnimationFrame
```

## workspace.css

`核心/OS/Client/Desktop/ui/workspace.css`

产品与共享层 · 原登记实现 ctrl.soft-scroll

```text
158.1　复核键盘焦点替代标记 #conversation
178.231　循环，复核隐藏后停绘 :is(#voice,.team-voice-text).streaming::after
193.194　循环，复核隐藏后停绘 #input-caret
437.387　循环，复核隐藏后停绘 :is(#voice,.team-voice-text).streaming > p:last-child::after, :is(#voice,.team-voice-text).streaming > ul:last-child > li:last-child > p:last-ch…
439.115　循环，复核隐藏后停绘 #presence-glyphs span
482.199　循环，复核隐藏后停绘 .brand[data-state="thinking"] #brand-status, .brand[data-state="connecting"] #brand-status, .brand[data-state="waiting"] #brand-status
608.1　复核入口隐藏条件 #account-pane #account-status:empty
672.330　布局变化，复核重排与命中 body #screen, body.composer-open #screen, body.panel-open #screen
691.37　循环，复核隐藏后停绘 #message
715.9　布局变化，复核重排与命中 #work
730.16　布局变化，复核重排与命中 body #screen
810.100　布局变化，复核重排与命中 #live-actions .recent-action
829.74　绘制变化，复核长帧 body .brand #brand-title
863.288　循环，复核隐藏后停绘 .terminal-entry[data-typing="true"] .transcript-command::after, .terminal-entry[data-typing="false"][data-streaming="true"] .transcript-output::…
886.1　复核入口隐藏条件 body #usage-anchor
905.67　循环，复核隐藏后停绘 .startup-ripple
969.43　布局变化，复核重排与命中 body .terminal-entry .transcript-detail
990.38　循环，复核隐藏后停绘 body #document-slot .bubble.unread
991.1　绘制变化，复核长帧 message-unread
```
