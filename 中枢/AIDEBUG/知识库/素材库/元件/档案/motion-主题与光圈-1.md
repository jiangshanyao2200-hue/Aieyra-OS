# 动效 · 主题与光圈

按行列定位定义、过渡、帧调度和停绘。局部降动效线索不能证明调用方实际停绘。

行号.列号　类型　源符号或目标　参数或注意事项

## identity.css

`核心/OS/Halo/official/identity.css`

产品与共享层 · 原清单未列入 · 直接引用 theme-library.css、ui-system.css

```text
14.196　样式过渡 .role-ring .role-face　transition · opacity var(--ui-enter,240ms) var(--ui-ease,ease)　需检查引用处或主题
18.50　样式过渡 body #onboarding #avatar-eyra.halo-surface img　transition · opacity var(--ui-enter,240ms) var(--ui-ease,ease)　需检查引用处或主题
```

## instrument.css

`核心/OS/Halo/official/instrument.css`

产品与共享层 · 原清单未列入 · 直接引用 work-surface.css、workspace.css、identity.css、desktop.css、code.css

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
72.38　样式动画 .halo-surface::before　animation · pulsar-beat var(--pulse) cubic-bezier(.3,.7,.4,1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
73.35　样式动画 .halo-surface::after　animation · pulsar-wave var(--pulse) cubic-bezier(.2,.6,.3,1) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
74.40　时间与曲线令牌 --pulse　--pulse · 1.25s　同段样式含降动效条件
76.56　样式动画 .halo-surface[data-state=idle] .halo-flow　animation · halo-flow 9s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
77.45　样式动画 .halo-surface[data-state=idle] .halo-edge　animation · halo-idle 5.2s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
78.78　时间与曲线令牌 --pulse　--pulse · 1.8s　同段样式含降动效条件
80.105　样式动画 .halo-surface:is([data-state=queued],[data-state=confirming],[data-state=boot]) .halo-wait　animation · halo-wait-breathe 3s ease-in-out infinite　同段样式含降动效条件　循环，复核隐藏后停绘
81.69　样式动画 .halo-surface:is([data-state=error],[data-state=offline])::before　animation · none　此处停用或暂停
82.68　样式动画 .halo-surface:is([data-state=error],[data-state=offline])::after　animation · none　此处停用或暂停
84.48　时间与曲线令牌 --eyra-period　--eyra-period · 6.2s　同段样式含降动效条件
85.48　时间与曲线令牌 --eyra-period　--eyra-period · 2.4s　同段样式含降动效条件
86.53　时间与曲线令牌 --eyra-period　--eyra-period · 4.6s　同段样式含降动效条件
86.89　时间与曲线令牌 --eyra-beat　--eyra-beat · 1.65s　同段样式含降动效条件
87.55　时间与曲线令牌 --eyra-period　--eyra-period · 5.2s　同段样式含降动效条件
88.58　时间与曲线令牌 --eyra-period　--eyra-period · 3.8s　同段样式含降动效条件
88.93　时间与曲线令牌 --eyra-beat　--eyra-beat · 3.2s　同段样式含降动效条件
89.48　时间与曲线令牌 --eyra-period　--eyra-period · 0s　同段样式含降动效条件
89.82　时间与曲线令牌 --eyra-beat　--eyra-beat · 0s　同段样式含降动效条件
94.2　样式动画 .halo-surface[data-state=idle] .halo-flow, .halo-surface:is([data-state=thinking],[data-state=body],[data-state=waiting],[data-state=tool]) .hal…　animation · halo-flow var(--eyra-period,6.2s) linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
95.2　样式动画 .halo-surface[data-state=idle] .halo-flow, .halo-surface:is([data-state=thinking],[data-state=body],[data-state=waiting],[data-state=tool]) .hal…　animation-play-state · var(--eyra-inner-play,running)　同段样式含降动效条件
97.51　样式动画 .halo-surface:not([data-state=idle]) .halo-flow　animation-duration · calc(var(--eyra-period,6.2s) * .58)　同段样式含降动效条件
99.23　样式动画 .halo-surface::before　animation-duration · var(--eyra-beat,var(--pulse))　同段样式含降动效条件
99.72　样式动画 .halo-surface::before　animation-play-state · var(--eyra-inner-play,running)　同段样式含降动效条件
100.92　样式动画 [data-inner-animation=still] .halo-surface::before,[data-inner-animation=still] .halo-edge　animation · none　此处停用或暂停
101.180　样式动画 .halo-surface[data-state=idle][data-halo-live=false] *, .halo-surface[data-state=idle][data-halo-live=false]::before,.halo-surface[data-state=id…　animation · none　此处停用或暂停
104.1　关键帧 halo-flow　stroke-dashoffset · to　同段样式含降动效条件
117.3　样式动画 .halo-surface[data-state=idle]:not([data-halo-live=false]) > svg.halo .halo-flow　animation-name · halo-flow-orbit　同段样式含降动效条件
119.2　关键帧 halo-flow-orbit　transform · to　同段样式含降动效条件
121.1　关键帧 halo-spin　transform · to　同段样式含降动效条件
122.1　关键帧 halo-idle　opacity · 0%,100% → 50%　同段样式含降动效条件
123.1　关键帧 pulsar-beat　scale, opacity · 0% → 12% → 24% → 36% → 52%,100%　同段样式含降动效条件
124.1　关键帧 pulsar-wave　scale, opacity · 0%,4% → 14% → 72%,100%　同段样式含降动效条件
125.119　样式动画 body.reduce-motion .halo-surface *,body.reduce-motion .halo-surface::before,body.reduce-motion .halo-surface::after　animation · none!important　此处停用或暂停
125.144　样式过渡 body.reduce-motion .halo-surface *,body.reduce-motion .halo-surface::before,body.reduce-motion .halo-surface::after　transition · none!important　此处停用或暂停
126.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
126.102　样式动画 .halo-surface *,.halo-surface::before,.halo-surface::after　animation · none!important　此处停用或暂停
126.127　样式过渡 .halo-surface *,.halo-surface::before,.halo-surface::after　transition · none!important　此处停用或暂停
134.1　关键帧 halo-tide　scale, opacity · 0% → 26% → 62% → 100%　同段样式含降动效条件
135.1　关键帧 halo-step　scale, opacity · 0% → 16%,28% → 46%,58% → 76%,88% → 100%　同段样式含降动效条件
136.1　关键帧 halo-ellipse　scale, opacity, rotate · 0% → 22% → 76% → 100%　同段样式含降动效条件
137.1　关键帧 halo-echo　scale, opacity · 0% → 12% → 38% → 44% → 58% → 92%,100%　同段样式含降动效条件
138.114　样式动画 .halo-surface:not([data-halo-custom]):not([data-state=error],[data-state=offline],[data-halo-live=false])::after　animation-name · var(--halo-spread,pulsar-wave)　同段样式含降动效条件
140.30　时间与曲线令牌 --tool-period　--tool-period · 1.45s　同段样式含降动效条件
140.50　时间与曲线令牌 --tool-easing　--tool-easing · cubic-bezier(.34,1.2,.4,1)　同段样式含降动效条件
141.28　时间与曲线令牌 --tool-period　--tool-period · 1.35s　同段样式含降动效条件
142.29　时间与曲线令牌 --tool-period　--tool-period · 1.6s　同段样式含降动效条件
142.48　时间与曲线令牌 --tool-easing　--tool-easing · steps(4,end)　同段样式含降动效条件
143.29　时间与曲线令牌 --tool-period　--tool-period · 1.75s　同段样式含降动效条件
143.49　时间与曲线令牌 --tool-easing　--tool-easing · cubic-bezier(.55,0,.35,1)　同段样式含降动效条件
144.29　时间与曲线令牌 --tool-period　--tool-period · 1.15s　同段样式含降动效条件
144.49　时间与曲线令牌 --tool-easing　--tool-easing · cubic-bezier(.16,.88,.26,1)　同段样式含降动效条件
146.245　样式动画 .halo-tool　animation · var(--tool-wrap-fx,none) var(--tool-period,1.45s) var(--tool-easing,ease-in-out) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
146.345　样式动画 .halo-tool　animation-play-state · var(--tool-play,running)　同段样式含降动效条件
147.1　关键帧 halo-work-signal　opacity, transform · 0%,100% → 42% → 70%　同段样式含降动效条件
148.1　关键帧 halo-work-scan　opacity, transform · 0% → 50% → 100%　同段样式含降动效条件
149.1　关键帧 halo-work-index　opacity, transform · 0% → 25% → 50% → 75% → 100%　同段样式含降动效条件
150.1　关键帧 halo-work-pivot　transform · 0%,100% → 50%　同段样式含降动效条件
151.1　关键帧 halo-work-press　transform · 0%,100% → 20% → 44% → 68%　同段样式含降动效条件
152.139　样式动画 body .halo-surface[data-state=tool]:not([data-halo-custom]) :is(.halo-code,.halo-orbit,.halo-reader,.halo-cursor,.halo-wave)　animation · none　此处停用或暂停
161.61　样式动画 .halo-tool .tool-ink　animation · var(--visible-tool-ink,none) var(--tool-period,1.8s) var(--tool-easing,ease-in-out) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
161.164　样式动画 .halo-tool .tool-ink　animation-play-state · var(--tool-play,running)　同段样式含降动效条件
162.1　关键帧 halo-ink　stroke-dashoffset, opacity · 0% → 55%,84% → 100%　同段样式含降动效条件
171.50　样式动画 [data-work-animation=still] .halo-tool .tool-ink　animation · none　此处停用或暂停
172.1　关键帧 tool-command　stroke-dashoffset · 0%,100% → 26% → 52%,82%　同段样式含降动效条件
173.1　关键帧 tool-read　stroke-dashoffset, opacity · 0%,100% → 34% → 68%,86%　同段样式含降动效条件
174.1　关键帧 tool-search　transform · 0%,100% → 50%　同段样式含降动效条件
175.1　关键帧 tool-write　stroke-dashoffset, transform · 0%,100% → 64%,82%　同段样式含降动效条件
176.1　关键帧 tool-keys　stroke-dashoffset · 0%,100% → 23% → 46% → 69%,86%　同段样式含降动效条件
177.1　关键帧 tool-scroll　transform, opacity · 0%,100% → 65%　同段样式含降动效条件
178.1　关键帧 tool-tree　stroke-dashoffset · 0%,100% → 36% → 68%,88%　同段样式含降动效条件
191.91　样式过渡 body.reduce-motion :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)　transition · none!important　此处停用或暂停
192.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
192.117　样式过渡 body :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)　transition · none!important　此处停用或暂停
200.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
202.124　样式动画 body .received .halo-surface:not([data-halo-custom])::before,body .halo-surface.received:not([data-halo-custom])::before　animation · halo-received 620ms var(--ui-ease,ease)　同段样式含降动效条件
203.1　关键帧 halo-received　scale, opacity · from → to　同段样式含降动效条件
204.54　样式动画 body.reduce-motion .received .halo-surface::before　animation · none　此处停用或暂停
205.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
205.80　样式动画 body .received .halo-surface::before　animation · none　此处停用或暂停
```

## pulsar-burst.mjs

`核心/OS/Halo/official/pulsar-burst.mjs`

产品与共享层 · 原清单未列入 · 直接引用 transition.mjs

```text
15.19　动效偏好 pulsarBurst · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
31.16　共用动效 ring · animateUI　{ duration: ringDuration ?? motionDuration(n,'move'), delay, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwa… · [{ opacity: 0.85, scale: grow ? 0.86 : 1 }, { opacity: 0, scale: g…　共用动效入口
47.7　共用动效 pulsarBurst · animateUI　{ duration, delay: (i % 4) * 14, fill: 'both' } · [ { transform: at(a), opacity: 0 }, { transform: at(a), opacity: 1, offset: 0.06 }, { transform…　共用动效入口
```

## desktop.css

`核心/OS/Halo/runtime/desktop.css`

产品与共享层 · 原清单未列入

```text
16.126　样式动画 [data-halo-custom]::before,[data-halo-custom]::after, body :is(#eyra-trigger,.role-trigger):has(:is(#presence,.role-instrument)[data-halo-custom…　animation · none!important　此处停用或暂停
19.147　样式动画 [data-halo-paused=true] *,[data-halo-paused=true]::before,[data-halo-paused=true]::after, body[data-halo-hidden=true] :is(.halo,.halo-custom) *,…　animation-play-state · paused!important　此处停用或暂停
20.37　样式动画 body.reduce-motion .halo-custom *　animation · none!important　此处停用或暂停
21.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
21.58　样式动画 .halo-custom *　animation · none!important　此处停用或暂停
27.94　样式动画 body[data-halo-rest=true] .halo-surface[data-state=idle]:not([data-halo-live=true]) :is(.halo,.halo-custom) *, body[data-halo-rest=true] .halo-s…　animation-play-state · paused!important　此处停用或暂停
30.88　样式动画 body[data-halo-hidden=true] .halo-surface *,body[data-visible=false] .halo-surface *　animation-play-state · paused!important　此处停用或暂停
34.179　样式动画 body:is([data-ui-hidden=true],.native-eyra-overlay,[data-view=browser-view],[data-view$=-module-view],[data-view=conversation-view]) #screen #co…　animation-play-state · paused!important　此处停用或暂停
```

## desktop.mjs

`核心/OS/Halo/runtime/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 entry.mjs、conversation.mjs、eyra-presence.mjs、folded-overlay.mjs

```text
98.63　动效偏好 tick · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
```

## transition.mjs

`核心/OS/Halo/runtime/transition.mjs`

产品与共享层 · 原清单未列入 · 直接引用 desktop-shell.mjs、layered-chat.mjs

```text
17.32　动效偏好 relocateHalo · motion.motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
29.3　共用动效 relocateHalo · animateUI　{kind:'enter',key:'ring-relocation'} · [{opacity:0,transform:'scale(.92)'},{opacity:1,transform:'none'}]　共用动效入口
30.3　共用动效 relocateHalo · animateUI　{duration,key:'ring-relocation',easing:'cubic-bezier(.24,.68,.24,1)',fill:'both'} · [pose(from),pose(to)]　共用动效入口
```

## appearance.css

`核心/OS/Theme/official/default/appearance.css`

产品与共享层 · 原清单未列入 · 直接引用 appearance.css

```text
56.61　时间与曲线令牌 --work-name-dur　--work-name-dur · 2.8s　同段样式含降动效条件
56.83　时间与曲线令牌 --work-name-ease　--work-name-ease · steps(1,end)　同段样式含降动效条件
57.62　时间与曲线令牌 --work-name-dur　--work-name-dur · 2.6s　同段样式含降动效条件
57.84　时间与曲线令牌 --work-name-ease　--work-name-ease · cubic-bezier(.22,.8,.28,1)　同段样式含降动效条件
58.64　时间与曲线令牌 --work-name-dur　--work-name-dur · 2.4s　同段样式含降动效条件
59.62　时间与曲线令牌 --work-name-dur　--work-name-dur · 3.2s　同段样式含降动效条件
59.84　时间与曲线令牌 --work-name-ease　--work-name-ease · cubic-bezier(.36,0,.22,1)　同段样式含降动效条件
60.60　时间与曲线令牌 --work-name-dur　--work-name-dur · 3.4s　同段样式含降动效条件
66.2　样式动画 :is([data-work=true],.chat-layer-mini[data-active=true],body[data-working=true]) :is(.presence-identity>.chat-name,.chat-layer-name,.work-name,.…　animation · var(--work-name-fx,eyra-fx-prism) var(--work-name-dur,3s) var(--work-name-ease,ease) infinite　同段样式含降动效条件　循环，复核隐藏后停绘
70.1　关键帧 eyra-fx-cyber　text-shadow, clip-path, filter · 0%,74%,100% → 76% → 79% → 82% → 86% → 90%　同段样式含降动效条件　绘制变化，复核长帧
79.1　关键帧 eyra-fx-decode　letter-spacing, text-shadow, color · 0%,100% → 18% → 38% → 65%　同段样式含降动效条件　绘制变化，复核长帧
94.1　关键帧 eyra-fx-scanline　background-position · 0% → 65%,100%　同段样式含降动效条件
99.1　关键帧 eyra-fx-prism　text-shadow · 0%,100% → 45% → 72%　同段样式含降动效条件　绘制变化，复核长帧
105.1　关键帧 eyra-fx-etch　text-shadow, filter · 0%,100% → 50%　同段样式含降动效条件　绘制变化，复核长帧
109.266　样式动画 :is(.presence-work-status,.chat-work-status,.presence-summary-state):not([hidden]):not(:empty)::before　animation · none　此处停用或暂停
110.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
110.117　样式动画 body :is(.presence-identity>.chat-name,.chat-layer-name,.work-name,.ce-name)　animation · none!important　此处停用或暂停
111.92　样式动画 body.reduce-motion :is(.presence-identity>.chat-name,.chat-layer-name,.work-name,.ce-name)　animation · none!important　此处停用或暂停
112.128　时间与曲线令牌 --thought-dur　--thought-dur · 420ms　同段样式含降动效条件
113.137　时间与曲线令牌 --thought-dur　--thought-dur · 360ms　同段样式含降动效条件
114.145　时间与曲线令牌 --thought-dur　--thought-dur · 360ms　同段样式含降动效条件
115.139　时间与曲线令牌 --thought-dur　--thought-dur · 400ms　同段样式含降动效条件
116.139　时间与曲线令牌 --thought-dur　--thought-dur · 380ms　同段样式含降动效条件
120.2　样式动画 .tv-new　animation · var(--thought-text-in,thought-flow) var(--thought-dur,400ms) cubic-bezier(.18,.84,.26,1) both　同段样式含降动效条件
122.1　关键帧 thought-flow　opacity, transform · 0% → 65% → 100%　同段样式含降动效条件
127.1　关键帧 thought-decode　opacity, letter-spacing, color, transform · 0% → 45% → 100%　同段样式含降动效条件
132.1　关键帧 thought-register　opacity, transform, clip-path · 0% → 62% → 100%　同段样式含降动效条件　绘制变化，复核长帧
137.1　关键帧 thought-unfold　opacity, transform, clip-path, transform-origin · 0% → 70% → 100%　同段样式含降动效条件　绘制变化，复核长帧
142.1　关键帧 thought-reveal　opacity, clip-path, text-shadow · 0% → 75% → 100%　同段样式含降动效条件　绘制变化，复核长帧
150.27　样式动画 :is(.tv-title,.tv-new)　animation · none!important　此处停用或暂停
153.1　关键帧 thought-fade　opacity · from → to　同段样式含降动效条件
154.1　关键帧 thought-fade-out　opacity · from → to　同段样式含降动效条件
```

## ui-foundation.css

`核心/OS/Theme/official/default/ui-foundation.css`

产品与共享层 · 原登记实现 token.glass、ctrl.capsule-button、ctrl.round-icon、ctrl.switch、ctrl.dialog-input、fb.save-result、fb.busy-control · 直接引用 ui-foundation.css

```text
13.2　时间与曲线令牌 --ui-ease　--ui-ease · cubic-bezier(.2,.8,.2,1)　同段样式含降动效条件
14.2　时间与曲线令牌 --ui-fast　--ui-fast · 160ms　同段样式含降动效条件
14.19　时间与曲线令牌 --ui-enter　--ui-enter · 240ms　同段样式含降动效条件
14.37　时间与曲线令牌 --ui-move　--ui-move · 360ms　同段样式含降动效条件
35.8　时间与曲线令牌 --ease　--ease · var(--ui-ease)　同段样式含降动效条件
46.305　样式过渡 body button.ui-icon-button　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
55.309　样式过渡 body button.ui-rail-button .ui-rail-icon　transition · opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
67.476　样式过渡 body :is(button.ui-outline,input.ui-outline,button.pill:not(.primary),button.sv-add,button.panel-more,.panel-notice button,.link-back,.channel-m…　transition · background-color var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
91.67　样式动画 body:is([data-visible=false],[data-ui-hidden=true]), body:is([data-visible=false],[data-ui-hidden=true]) *, body:is([data-visible=false],[data-u…　animation-play-state · paused!important　此处停用或暂停
91.105　样式过渡 body:is([data-visible=false],[data-ui-hidden=true]), body:is([data-visible=false],[data-ui-hidden=true]) *, body:is([data-visible=false],[data-u…　transition · none!important　此处停用或暂停
92.112　样式动画 body.reduce-motion *,body.reduce-motion *::before,body.reduce-motion *::after,body.reduce-motion *::backdrop　animation · none!important　此处停用或暂停
92.137　样式过渡 body.reduce-motion *,body.reduce-motion *::before,body.reduce-motion *::after,body.reduce-motion *::backdrop　transition · none!important　此处停用或暂停
93.1　动效偏好 @media(prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
93.76　样式动画 *,*::before,*::after,*::backdrop　animation · none!important　此处停用或暂停
93.101　样式过渡 *,*::before,*::after,*::backdrop　transition · none!important　此处停用或暂停
101.238　样式过渡 :where(input[type=checkbox],input[type=radio])　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
112.116　样式过渡 input:-webkit-autofill,input:-webkit-autofill:focus　transition · background-color 99999s　同段样式含降动效条件
113.214　样式过渡 .glass-color　transition · opacity var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
120.219　样式动画 .glass-color-panel　animation · glass-color-in var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
121.1　关键帧 glass-color-in　opacity, transform · from → to　同段样式含降动效条件
136.385　样式过渡 :is(.conversation-tool,.raw-receipt,.collaboration-row,.settings-area) > summary::before,.send-recovery summary::before,.group-original summary:…　transition · transform var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
140.534　样式动画 .ui-tip　animation · ui-float-in var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
141.92　样式动画 .ui-tip-native　animation · none　此处停用或暂停
170.1　关键帧 ui-float-in　opacity, transform · from → to　同段样式含降动效条件
189.66　样式动画 body :is(.ui-menu,.module-dock-menu)　animation · ui-float-in var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
195.285　样式过渡 :is(.ui-menu,.module-dock-menu) button　transition · background-color var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
204.2　样式过渡 body button.ui-menu-action　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
217.291　样式过渡 body dialog:not(#onboarding)　transition · opacity var(--ui-enter) var(--ui-ease),transform var(--ui-enter) var(--ui-ease),overlay var(--ui-enter) allow-discrete,display var(--ui-enter) allow-discrete　同段样式含降动效条件
218.61　样式动画 body dialog:not(#onboarding)[open]　animation · none　此处停用或暂停
220.105　样式过渡 body dialog:not(#onboarding)::backdrop　transition · opacity var(--ui-enter) var(--ui-ease),overlay var(--ui-enter) allow-discrete,display var(--ui-enter) allow-discrete　同段样式含降动效条件
221.56　样式动画 body dialog:not(#onboarding)[open]::backdrop　animation · none　此处停用或暂停
224.17　入场初态 body dialog:not(#onboarding)[open]　opacity 0, transform translateY(8px) scale(.985)　同段样式含降动效条件
224.100　入场初态 body dialog:not(#onboarding)[open]::backdrop　opacity 0　同段样式含降动效条件
226.1　关键帧 ui-topbar-in　opacity, transform · from → to　同段样式含降动效条件
227.280　样式动画 body .ui-topbar-menu　animation · ui-topbar-in var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
231.17　入场初态 body dialog.ui-topbar-menu:not(#onboarding)[open]　opacity 0, transform scaleY(.975)　同段样式含降动效条件
239.454　样式过渡 :is(.ui-dialog-actions,dialog .exit-actions,dialog .crop-actions) button　transition · transform var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
256.246　样式过渡 body :where(#onboarding,.ui-range-fields) input[type=range]::-webkit-slider-thumb　transition · transform var(--t1) var(--ease)　同段样式含降动效条件
260.124　样式过渡 body :where(#onboarding) button　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
264.570　样式过渡 body :is(.ui-tabs,.theme-sorts) button:not(.ui-outline)　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),transform 120ms var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
270.435　样式过渡 body :is(.settings-actions,.settings-head-actions) > button:not(.ui-outline,.ui-page-number)　transition · background-color var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
278.38　样式过渡 body button.role-ring　transition · filter var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
283.1　关键帧 ui-control-spin　transform · to　同段样式含降动效条件
293.428　样式过渡 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source)　transition · opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
294.428　样式过渡 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source)::after　transition · transform var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
303.226　样式动画 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source)[aria-busy=true]::after　animation · ui-control-spin 1s linear infinite　同段样式含降动效条件　循环，复核隐藏后停绘
311.115　样式动画 body .ui-topbar-menu[popover]:not(#system-popover)　animation · none　此处停用或暂停
311.130　样式过渡 body .ui-topbar-menu[popover]:not(#system-popover)　transition · opacity var(--ui-fast) var(--ui-ease),transform var(--ui-fast) var(--ui-ease),display var(--ui-fast) allow-discrete,overlay var(--ui-fast) allow-discrete　同段样式含降动效条件
313.19　入场初态 body .ui-topbar-menu[popover]:not(#system-popover):popover-open　opacity 0, transform scaleY(.985)　同段样式含降动效条件
348.2　样式过渡 body :is(.settings-head,.panel-head,.page-head,header) .ui-tabs button:not(.ui-icon-button), body #onboarding .settings-head :is(.ui-tabs,.setti…　transition · background-color var(--ui-fast) var(--ui-ease),box-shadow var(--ui-fast) var(--ui-ease),transform var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
361.145　样式过渡 .glass-select-list　transition · opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
363.199　样式过渡 .glass-select-option　transition · background-color var(--ui-fast) var(--ui-ease),color var(--ui-fast) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件
369.232　样式过渡 body :is(#onboarding,.ui-control-sample) .key-switch　transition · background-color var(--ui-enter) var(--ui-ease),box-shadow var(--ui-enter) var(--ui-ease),opacity var(--ui-fast) var(--ui-ease)　同段样式含降动效条件　绘制变化，复核长帧
373.156　样式过渡 body :is(#onboarding,.ui-control-sample) .key-switch-knob　transition · translate var(--ui-enter) var(--ui-ease),background-color var(--ui-enter) var(--ui-ease)　同段样式含降动效条件
376.148　样式动画 body :is(#onboarding,.ui-control-sample,.settings-actions) .settings-save[data-saved=true]　animation · save-pulse .5s cubic-bezier(.3,1.4,.5,1)　同段样式含降动效条件
379.186　样式动画 body :is(#onboarding,.ui-control-sample,.settings-actions) .settings-save[data-saved=false]　animation · save-shake .36s ease　同段样式含降动效条件
380.1　关键帧 save-pulse　scale, box-shadow · 0% → 45% → 100%　同段样式含降动效条件　绘制变化，复核长帧
381.1　关键帧 save-shake　translate · 25% → 75%　同段样式含降动效条件
385.1　动效偏好 @media(prefers-reduced-motion:no-preference)　系统动效偏好　选择条件排除降动效
388.3　样式动画 body:not(.reduce-motion):not(.settings-extension) #view-content>.workspace-view:not([hidden]), body:not(.reduce-motion) #onboarding #settings-bo…　animation · ui-page-arrive 160ms cubic-bezier(.2,.65,.3,1) both　选择条件排除降动效
391.1　关键帧 ui-page-arrive　opacity · from → to　同段样式含降动效条件
407.45　样式过渡 body :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast)　transition · opacity var(--ui-fast,160ms) ease,transform var(--ui-enter,240ms) var(--ui-ease,ease-out)　同段样式含降动效条件
414.2　样式动画 body :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast):not(:empty):not([hidden]):not(.away)　animation · ui-caption-in var(--ui-enter,240ms) var(--ui-ease,ease-out)　同段样式含降动效条件
416.1　关键帧 ui-caption-in　opacity, transform · from → to　同段样式含降动效条件
421.2　样式动画 body:is(.reduce-motion,[data-visible=false]) :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast)　animation · none!important　此处停用或暂停
421.28　样式过渡 body:is(.reduce-motion,[data-visible=false]) :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast)　transition · none!important　此处停用或暂停
423.1　动效偏好 @media (prefers-reduced-motion:reduce)　系统动效偏好　选择条件含降动效
425.3　样式动画 body :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast)　animation · none!important　此处停用或暂停
425.29　样式过渡 body :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast)　transition · none!important　此处停用或暂停
```

## appearance.mjs

`核心/OS/Theme/runtime/appearance.mjs`

产品与共享层 · 原清单未列入 · 直接引用 appearance.mjs

```text
100.19　动效偏好 bindNameScramble · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
217.19　动效偏好 bindStatusMotion · win?.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
235.19　浏览器动画 paint · node.animate　{duration:380,easing:'cubic-bezier(.2,.82,.24,1)'} · [...(frames[mode]||frames.fade),{opacity:1,transform:'none',clipPath:'inset(0)',letterSpacing:'…　同文件含动效偏好线索　直接动画，核对打断与恢复
```

## copy-feedback.mjs

`核心/OS/Theme/runtime/copy-feedback.mjs`

产品与共享层 · 原清单未列入

```text
17.6　动效偏好 copyFeedback · win.matchMedia　系统或程序动效偏好　同文件含动效偏好线索
17.132　浏览器动画 copyFeedback · button.querySelector('svg')?.animate　{duration:240,easing:'ease-out'} · [{transform:'scale(.75)',opacity:.4},{transform:'scale(1)',opacity:1}]　同文件含动效偏好线索　直接动画，核对打断与恢复
```

## program-toolbar.css

`核心/OS/Theme/runtime/program-toolbar.css`

产品与共享层 · 原清单未列入

```text
74.31　样式过渡 [data-program-action]:not([hidden])　transition · background-color 120ms ease,color 120ms ease　需检查引用处或主题
```

## thinking.mjs

`核心/OS/Theme/runtime/thinking.mjs`

产品与共享层 · 原清单未列入 · 直接引用 thought-view.mjs

```text
54.77　动效偏好 reduced · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
85.18　动效偏好 setTitle · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
97.50　动效偏好 slide · motionAllowed　系统或程序动效偏好　同文件含动效偏好线索
100.14　浏览器动画 slide · text.animate　{duration:Math.max(160,motionDuration(doc)),easing:'cubic-bezier(.2,.8,.2,1)',composite:'add'} · [{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}]　同文件含动效偏好线索　直接动画，核对打断与恢复
```
