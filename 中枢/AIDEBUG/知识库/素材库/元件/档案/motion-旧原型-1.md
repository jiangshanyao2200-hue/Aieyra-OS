# 动效 · 旧原型

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## identity.css

`中枢/库/identity.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
14.196　样式过渡 .role-ring .role-face　transition · opacity var(--ui-enter,240ms) var(--ui-ease,ease)　需检查引用处或主题
18.50　样式过渡 body #onboarding #avatar-eyra.halo-surface img　transition · opacity var(--ui-enter,240ms) var(--ui-ease,ease)　需检查引用处或主题
```

## instrument.css

`中枢/库/instrument.css`

旧原型 · 原清单未列入 · 直接引用 identity.css

```text
14.69　样式动画 body .halo-surface[data-state] .halo　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
14.159　样式过渡 body .halo-surface[data-state] .halo　transition · none　此处停用或暂停
18.112　样式动画 body .halo-surface[data-state="thinking"] .halo-wave, body .halo-surface[data-state="compacting"] .halo-wave　animation · 3.4s ease-out 0s infinite normal none running eyra-ripple　同段样式含降动效条件　循环，复核隐藏后停绘
19.58　样式动画 body .halo-surface[data-state="compacting"] .halo-wave　animation-duration · 2.8s　同段样式含降动效条件
20.210　样式动画 body .halo-surface[data-state="waiting"] .halo-orbit, body .halo-surface[data-state="connecting"] .halo-orbit, body .halo-surface[data-state="pr…　animation · 2.4s ease-in-out 0s infinite normal none running halo-wait-breathe　同段样式含降动效条件　循环，复核隐藏后停绘
21.81　样式动画 body .halo-surface[data-long-wait="true"] .halo-orbit　animation-duration · 4s　同段样式含降动效条件
22.93　样式动画 body .halo-surface[data-state="tool"] .halo-orbit　animation · 2.4s ease-in-out 0s infinite normal none running halo-wait-breathe　同段样式含降动效条件　循环，复核隐藏后停绘
25.88　样式动画 body .halo-surface[data-state="tool"][data-effect="terminal"] .halo-code　animation · 2s ease-in-out 0s infinite normal none running eyra-code　同段样式含降动效条件　循环，复核隐藏后停绘
26.89　样式动画 body .halo-surface[data-state="tool"][data-effect="terminal"] .halo-orbit　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
27.214　样式动画 body .halo-surface[data-state="tool"][data-effect="typing"] .halo-cursor, body .halo-surface[data-state="tool"][data-effect="editor"] .halo-curs…　animation · 1.8s ease-in-out 0s infinite normal none running eyra-caret　同段样式含降动效条件　循环，复核隐藏后停绘
28.60　样式动画 body .halo-surface[data-state="waiting_user"] .halo-wave　animation · 3.2s ease-out 0s infinite normal none running eyra-ripple　同段样式含降动效条件　循环，复核隐藏后停绘
29.124　样式动画 body .halo-surface[data-state="error"] .halo-cursor, body .halo-surface[data-state="offline"] .halo-cursor　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
31.1　关键帧 eyra-ripple　opacity, transform · 0% → 18% → 78% → 100%　同段样式含降动效条件
37.1　关键帧 halo-wait-breathe　opacity, transform · 0%, 100% → 50%　同段样式含降动效条件
41.1　关键帧 eyra-code　opacity · 0% → 50% → 100%　同段样式含降动效条件
46.1　关键帧 eyra-caret　opacity · 50%　同段样式含降动效条件
51.113　样式动画 body .halo-surface[data-state="waiting"] .halo-orbit, body .halo-surface[data-state="connecting"] .halo-orbit　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
52.125　样式动画 body .halo-surface[data-state="waiting"] .halo-wait, body .halo-surface[data-state="connecting"] .halo-wait　animation · 3s ease-in-out 0s infinite normal none running halo-wait-breathe　同段样式含降动效条件　循环，复核隐藏后停绘
53.68　样式动画 body .halo-surface[data-long-wait="true"] .halo-wait　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
56.159　样式动画 body .halo-surface[data-state="tool"][data-effect="reader"] .halo-wave, body .halo-surface[data-state="tool"][data-effect="browser"] .halo-wave　animation · auto ease 0s 1 normal none running none　同段样式含降动效条件
59.103　样式动画 body .halo-surface[data-state="tool"]:is([data-effect="reader"],[data-effect="browser"]) .halo-scan　animation · 1.8s ease-in-out 0s infinite normal none running eyra-caret　同段样式含降动效条件　循环，复核隐藏后停绘
62.54　时间与曲线令牌 --pulse　--pulse · 2.8s　同段样式含降动效条件
67.38　样式动画 .halo-surface::before　animation · pulsar-beat var(--pulse) cubic-bezier(.3,.7,.4,1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
68.35　样式动画 .halo-surface::after　animation · pulsar-wave var(--pulse) cubic-bezier(.2,.6,.3,1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
69.40　时间与曲线令牌 --pulse　--pulse · 1.25s　同段样式含降动效条件
71.56　样式动画 .halo-surface[data-state=idle] .halo-flow　animation · halo-flow 9s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
72.45　样式动画 .halo-surface[data-state=idle] .halo-edge　animation · halo-idle 5.2s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
73.78　时间与曲线令牌 --pulse　--pulse · 1.8s　同段样式含降动效条件
75.105　样式动画 .halo-surface:is([data-state=queued],[data-state=confirming],[data-state=boot]) .halo-wait　animation · halo-wait-breathe 3s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
76.69　样式动画 .halo-surface:is([data-state=error],[data-state=offline])::before　animation · none　此处停用或暂停
77.68　样式动画 .halo-surface:is([data-state=error],[data-state=offline])::after　animation · none　此处停用或暂停
79.47　时间与曲线令牌 --eyra-period　--eyra-period · 9s　同段样式含降动效条件
80.48　时间与曲线令牌 --eyra-period　--eyra-period · 2.8s　同段样式含降动效条件
81.46　时间与曲线令牌 --eyra-period　--eyra-period · 9s　同段样式含降动效条件
81.80　时间与曲线令牌 --eyra-beat　--eyra-beat · 1.8s　同段样式含降动效条件
82.47　时间与曲线令牌 --eyra-period　--eyra-period · 9s　同段样式含降动效条件
83.57　时间与曲线令牌 --eyra-period　--eyra-period · 4.2s　同段样式含降动效条件
83.92　时间与曲线令牌 --eyra-beat　--eyra-beat · 3.6s　同段样式含降动效条件
84.82　样式动画 .halo-surface[data-state=idle] .halo-flow　animation-duration · var(--eyra-period,9s)　同段样式含降动效条件
86.23　样式动画 .halo-surface::before　animation-duration · var(--eyra-beat,var(--pulse))　同段样式含降动效条件
87.180　样式动画 .halo-surface[data-state=idle][data-halo-live=false] *, .halo-surface[data-state=idle][data-halo-live=false]::before,.halo-surface[data-state=id…　animation · none　此处停用或暂停
90.1　关键帧 halo-flow　stroke-dashoffset · to　同段样式含降动效条件
91.1　关键帧 halo-spin　transform · to　同段样式含降动效条件
92.1　关键帧 halo-idle　stroke-opacity · 0%,100% → 50%　同段样式含降动效条件
93.1　关键帧 pulsar-beat　scale, opacity · 0% → 9% → 18% → 27% → 40%,100%　同段样式含降动效条件
94.1　关键帧 pulsar-wave　scale, opacity · 0%,6% → 9% → 60%,100%　同段样式含降动效条件
95.119　样式动画 body.reduce-motion .halo-surface *,body.reduce-motion .halo-surface::before,body.reduce-motion .halo-surface::after　animation · none!important　此处停用或暂停
95.144　样式过渡 body.reduce-motion .halo-surface *,body.reduce-motion .halo-surface::before,body.reduce-motion .halo-surface::after　transition · none!important　此处停用或暂停
96.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
96.102　样式动画 .halo-surface *,.halo-surface::before,.halo-surface::after　animation · none!important　此处停用或暂停
96.127　样式过渡 .halo-surface *,.halo-surface::before,.halo-surface::after　transition · none!important　此处停用或暂停
103.1　关键帧 halo-tide　scale, opacity · 0%,100% → 35% → 72%　同段样式含降动效条件
104.1　关键帧 halo-step　scale, opacity · 0%,100% → 18%,32% → 58%,68% → 90%　同段样式含降动效条件
105.1　关键帧 halo-ellipse　scale, opacity · 0% → 24% → 100%　同段样式含降动效条件
107.114　样式动画 .halo-surface:not([data-halo-custom]):not([data-state=error],[data-state=offline],[data-halo-live=false])::after　animation-name · var(--halo-spread,pulsar-wave)　同段样式含降动效条件
108.1　关键帧 halo-echo　scale, opacity · 0%,42% → 12%,55% → 40%,100%　同段样式含降动效条件
109.30　时间与曲线令牌 --tool-period　--tool-period · 2s　同段样式含降动效条件
110.28　时间与曲线令牌 --tool-period　--tool-period · 1.8s　同段样式含降动效条件
111.29　时间与曲线令牌 --tool-period　--tool-period · 2.2s　同段样式含降动效条件
111.48　时间与曲线令牌 --tool-easing　--tool-easing · steps(4,end)　同段样式含降动效条件
112.29　时间与曲线令牌 --tool-period　--tool-period · 2.6s　同段样式含降动效条件
112.48　时间与曲线令牌 --tool-easing　--tool-easing · cubic-bezier(.65,0,.35,1)　同段样式含降动效条件
113.29　时间与曲线令牌 --tool-period　--tool-period · 1.5s　同段样式含降动效条件
113.48　时间与曲线令牌 --tool-easing　--tool-easing · cubic-bezier(.16,.85,.28,1)　同段样式含降动效条件
116.139　样式动画 body .halo-surface[data-state=tool]:not([data-halo-custom]) :is(.halo-code,.halo-orbit,.halo-reader,.halo-cursor,.halo-wave)　animation · none　此处停用或暂停
125.61　样式动画 .halo-tool .tool-ink　animation · var(--visible-tool-ink,none) var(--tool-period,1.8s) var(--tool-easing,ease-in-out) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
125.164　样式动画 .halo-tool .tool-ink　animation-play-state · var(--tool-play,running)　同段样式含降动效条件
126.1　关键帧 halo-ink　stroke-dashoffset, opacity · 0% → 55%,84% → 100%　同段样式含降动效条件
135.50　样式动画 [data-work-animation=still] .halo-tool .tool-ink　animation · none　此处停用或暂停
136.1　关键帧 tool-command　stroke-dashoffset · 0%,100% → 26% → 52%,82%　同段样式含降动效条件
137.1　关键帧 tool-read　stroke-dashoffset, opacity · 0%,100% → 34% → 68%,86%　同段样式含降动效条件
138.1　关键帧 tool-search　transform · 0%,100% → 50%　同段样式含降动效条件
139.1　关键帧 tool-write　stroke-dashoffset, transform · 0%,100% → 64%,82%　同段样式含降动效条件
140.1　关键帧 tool-keys　stroke-dashoffset · 0%,100% → 23% → 46% → 69%,86%　同段样式含降动效条件
141.1　关键帧 tool-scroll　transform, opacity · 0%,100% → 65%　同段样式含降动效条件
142.1　关键帧 tool-tree　stroke-dashoffset · 0%,100% → 36% → 68%,88%　同段样式含降动效条件
150.91　样式过渡 body.reduce-motion :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)　transition · none!important　此处停用或暂停
151.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
151.117　样式过渡 body :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)　transition · none!important　此处停用或暂停
159.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
161.124　样式动画 body .received .halo-surface:not([data-halo-custom])::before,body .halo-surface.received:not([data-halo-custom])::before　animation · halo-received 620ms var(--ui-ease,ease)　同段样式含降动效条件
162.1　关键帧 halo-received　scale, opacity · from → to　同段样式含降动效条件
163.54　样式动画 body.reduce-motion .received .halo-surface::before　animation · none　此处停用或暂停
164.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
164.80　样式动画 body .received .halo-surface::before　animation · none　此处停用或暂停
```

## media.mjs

`中枢/库/media.mjs`

旧原型 · 原清单未列入 · 直接引用 conversation.mjs、desktop.mjs、home.mjs、inbox.mjs、settings.mjs

```text
71.19　画布入口 cropImage · preview.getContext　'2d'　同文件含动效偏好线索
```

## station.css

`中枢/库/station.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
61.3　样式过渡 .station-action, .station-round　transition · color var(--ui-fast) var(--ui-ease), background-color var(--ui-fast) var(--ui-ease), border-color var(--ui-fast) var(--ui-ease), box-shadow var(--ui-fast) var(--ui-ea…　需检查引用处或主题　绘制变化，复核长帧
99.3　样式过渡 .station-input　transition · border-color var(--ui-fast) ease, background-color var(--ui-fast) ease　需检查引用处或主题
118.3　样式过渡 body input[type=checkbox].station-switch　transition · background-color var(--ui-fast) var(--ui-ease), border-color var(--ui-fast) var(--ui-ease)　需检查引用处或主题
128.3　样式过渡 body input[type=checkbox].station-switch::after　transition · translate var(--ui-fast) var(--ui-ease)　需检查引用处或主题
164.3　样式过渡 .station-range-controls input[type=range]::-webkit-slider-thumb　transition · transform var(--ui-fast) var(--ui-ease)　需检查引用处或主题
196.3　样式过渡 .station-row　transition · background-color var(--ui-fast) var(--ui-ease), box-shadow var(--ui-fast) var(--ui-ease)　需检查引用处或主题　绘制变化，复核长帧
226.36　样式动画 body dialog.station-dialog[open]　animation · station-layer-in var(--ui-enter) var(--ui-ease) both　需检查引用处或主题
268.57　样式动画 .station-tip:popover-open, .station-menu:popover-open　animation · station-layer-in var(--ui-fast) var(--ui-ease) both　需检查引用处或主题
269.1　关键帧 station-layer-in　opacity · from → to　需检查引用处或主题
```

## ui-foundation.css

`中枢/库/ui-foundation.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
3.3　时间与曲线令牌 --ui-ease　--ui-ease · cubic-bezier(.2,.8,.2,1)　同段样式含降动效条件
4.3　时间与曲线令牌 --ui-fast　--ui-fast · 160ms　同段样式含降动效条件
5.3　时间与曲线令牌 --ui-enter　--ui-enter · 240ms　同段样式含降动效条件
6.3　时间与曲线令牌 --ui-move　--ui-move · 360ms　同段样式含降动效条件
35.44　样式动画 :where(.reduce-motion, .reduce-motion *)　animation · none !important　此处停用或暂停
35.72　样式过渡 :where(.reduce-motion, .reduce-motion *)　transition · none !important　此处停用或暂停
37.54　样式动画 :where(.reduce-motion, .reduce-motion *)::before, :where(.reduce-motion, .reduce-motion *)::after, :where(.reduce-motion, .reduce-motion *)::bac…　animation · none !important　此处停用或暂停
37.82　样式过渡 :where(.reduce-motion, .reduce-motion *)::before, :where(.reduce-motion, .reduce-motion *)::after, :where(.reduce-motion, .reduce-motion *)::bac…　transition · none !important　此处停用或暂停
39.38　样式动画 body[data-ui-hidden=true] *, body[data-ui-hidden=true] *::before, body[data-ui-hidden=true] *::after　animation-play-state · paused !important　此处停用或暂停
40.1　动效偏好 @media (prefers-reduced-motion: reduce)　系统动效偏好　选择条件含降动效
41.41　样式动画 *, *::before, *::after, *::backdrop　animation · none !important　此处停用或暂停
41.69　样式过渡 *, *::before, *::after, *::backdrop　transition · none !important　此处停用或暂停
```

## desktop.css

`程序/desktop.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
55.53　样式过渡 #dock-sessions svg line　transition · transform var(--ui-enter) var(--ui-ease)　需检查引用处或主题
76.78　样式过渡 .workspace > main　transition · margin-inline-start var(--ui-move) var(--ui-ease)　需检查引用处或主题
90.3　样式过渡 #home-inbox　transition · transform var(--ui-move) var(--ui-ease), visibility 0s linear var(--ui-move)　需检查引用处或主题
92.78　样式过渡 body.session-drawer-open #home-inbox　transition-delay · 0s　需检查引用处或主题
185.80　样式动画 .reply-dot　animation · pulse 1.7s ease-in-out infinite　需检查引用处或主题　循环，复核隐藏后停绘
186.1　关键帧 pulse　opacity · 50%　需检查引用处或主题
199.3　样式过渡 .composer　transition · border-color var(--ui-fast) ease　需检查引用处或主题
226.59　样式过渡 .conversation-orb　transition · scale var(--ui-fast) var(--ui-ease)　需检查引用处或主题
```

## desktop.mjs

`程序/desktop.mjs`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
94.46　逐帧调度 setDrawer · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## home.mjs

`程序/home.mjs`

旧原型 · 原清单未列入 · 直接引用 desktop.mjs、inbox.mjs

```text
180.5　中断与停绘 update · cancelAnimationFrame　frame　需检查引用处或主题
182.13　逐帧调度 update · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　需检查引用处或主题
```

## inbox.mjs

`程序/inbox.mjs`

旧原型 · 原清单未列入 · 直接引用 desktop.mjs

```text
37.75　动效偏好 paintTitle · matchMedia　系统或程序动效偏好　同文件含动效偏好线索
38.7　浏览器动画 paintTitle · title.animate　{ duration: 160, easing: 'ease-out' } · [{ opacity: .52, translate: '0 3px' }, { opacity: 1, translate: '0 0' }]　同文件含动效偏好线索　直接动画，核对打断与恢复
130.11　逐帧调度 editRecord · requestAnimationFrame　内联回调 · 帧调度，可能只做布局　同文件含动效偏好线索
```

## settings.css

`程序/settings.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
19.31　样式动画 .setting-page:not([hidden])　animation · settings-in var(--ui-fast) var(--ui-ease) both　需检查引用处或主题
20.1　关键帧 settings-in　opacity · from → to　需检查引用处或主题
```
