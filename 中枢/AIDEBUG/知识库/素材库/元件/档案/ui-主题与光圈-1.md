# 界面 · 主题与光圈

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## identity.css

`核心/OS/Halo/official/identity.css`

产品与共享层 · 原清单未列入 · 直接引用 theme-library.css、ui-system.css

```text
13.1　样式 .role-ring
14.1　样式 .role-ring .role-face
15.1　样式 .role-ring .role-face
16.1　样式 body #onboarding #avatar-eyra.halo-surface
18.1　样式 body #onboarding #avatar-eyra.halo-surface img
19.1　样式 body #onboarding #avatar-eyra.halo-surface img
```

## instrument.css

`核心/OS/Halo/official/instrument.css`

产品与共享层 · 原清单未列入 · 直接引用 work-surface.css、workspace.css、identity.css、desktop.css、code.css

```text
11.1　样式 .halo
12.1　样式 .halo-soft
13.1　样式 .halo-edge
14.1　样式 body .halo-surface[data-state] .halo
15.1　样式 body .halo-surface .halo-edge
16.1　样式 .halo-wave, .halo-orbit, .halo-cursor
17.1　样式 .halo-code
18.1　样式 body .halo-surface[data-state="thinking"] .halo-wave, body .halo-surface[data-state="compacting"] .halo-wave
19.1　样式 body .halo-surface[data-state="compacting"] .halo-wave
20.1　样式 body .halo-surface[data-state="waiting"] .halo-orbit, body .halo-surface[data-state="connecting"] .halo-orbit, body .halo-surface[data-state="preparing"] .halo-orbit
21.1　样式 body .halo-surface[data-long-wait="true"] .halo-orbit
22.1　样式 body .halo-surface[data-state="tool"] .halo-orbit
23.1　样式 body .halo-surface[data-state="preparing"] .halo-orbit
24.1　样式 body .halo-surface[data-state="tool"][data-effect="search"] .halo-orbit
25.1　样式 body .halo-surface[data-state="tool"][data-effect="terminal"] .halo-code
26.1　样式 body .halo-surface[data-state="tool"][data-effect="terminal"] .halo-orbit
27.1　样式 body .halo-surface[data-state="tool"][data-effect="typing"] .halo-cursor, body .halo-surface[data-state="tool"][data-effect="editor"] .halo-cursor, body .halo-surface[data-state="body"] .halo-cursor
28.1　样式 body .halo-surface[data-state="waiting_user"] .halo-wave
29.1　样式 body .halo-surface[data-state="error"] .halo-cursor, body .halo-surface[data-state="offline"] .halo-cursor
30.1　样式 body .halo-surface[data-state="cancelling"] .halo-orbit
31.1　条件或定义 @keyframes eyra-ripple
32.3　样式 0%
33.3　样式 18%
34.3　样式 78%
35.3　样式 100%
37.1　条件或定义 @keyframes halo-wait-breathe
38.3　样式 0%, 100%
39.3　样式 50%
41.1　条件或定义 @keyframes eyra-code
42.3　样式 0%
43.3　样式 50%
44.3　样式 100%
46.1　条件或定义 @keyframes eyra-caret
47.3　样式 50%
49.1　样式 body .halo-surface .halo-reader, body .halo-surface .halo-long
50.1　样式 body .halo-surface .halo-wait
51.1　样式 body .halo-surface[data-state="waiting"] .halo-orbit, body .halo-surface[data-state="connecting"] .halo-orbit
52.1　样式 body .halo-surface[data-state="waiting"] .halo-wait, body .halo-surface[data-state="connecting"] .halo-wait
53.1　样式 body .halo-surface[data-long-wait="true"] .halo-wait
54.1　样式 body .halo-surface[data-long-wait="true"] .halo-long
55.1　样式 body .halo-surface[data-state="tool"][data-effect="reader"] .halo-reader, body .halo-surface[data-state="tool"][data-effect="browser"] .halo-reader
56.1　样式 body .halo-surface[data-state="tool"][data-effect="reader"] .halo-wave, body .halo-surface[data-state="tool"][data-effect="browser"] .halo-wave
57.1　样式 .halo-scan
59.1　样式 body .halo-surface[data-state="tool"]:is([data-effect="reader"],[data-effect="browser"]) .halo-scan
62.1　样式 .halo-surface
62.17　变量 --eyra-light　var(--ui-text,#e6e9f0)
62.54　变量 --pulse　2.8s
63.1　样式 .halo-surface > .halo
64.1　样式 .halo-surface .halo :is(circle,path,polygon,polyline)
67.1　样式 body .halo-surface .halo-edge
68.1　样式 body .halo-surface:not(:is([data-state=waiting_user],[data-state=error],[data-state=offline])) .halo-edge
71.1　样式 .halo-surface::before,.halo-surface::after
72.1　样式 .halo-surface::before
73.1　样式 .halo-surface::after
74.1　样式 .halo-surface:not([data-state=idle])
74.40　变量 --pulse　1.25s
75.1　样式 .halo-surface .halo-flow
76.1　样式 .halo-surface[data-state=idle] .halo-flow
77.1　样式 .halo-surface[data-state=idle] .halo-edge
78.1　样式 .halo-surface[data-state=waiting_user]
78.42　变量 --eyra-light　var(--ui-warn,#e0c37f)
78.78　变量 --pulse　1.8s
79.1　样式 .halo-surface:is([data-state=error],[data-state=offline])
79.61　变量 --eyra-light　var(--ui-error,#e6b4ac)
80.1　样式 .halo-surface:is([data-state=queued],[data-state=confirming],[data-state=boot]) .halo-wait
81.1　样式 .halo-surface:is([data-state=error],[data-state=offline])::before
82.1　样式 .halo-surface:is([data-state=error],[data-state=offline])::after
84.1　样式 [data-inner-animation=pulse]
84.30　变量 --eyra-flow　10 90
84.48　变量 --eyra-period　6.2s
84.67　变量 --eyra-edge　none
84.84　变量 --eyra-beat　var(--pulse)
84.109　变量 --eyra-flow-op　.82
84.128　变量 --eyra-inner-play　running
85.1　样式 [data-inner-animation=orbit]
85.30　变量 --eyra-flow　22 78
85.48　变量 --eyra-period　2.4s
85.67　变量 --eyra-edge　none
85.84　变量 --eyra-beat　var(--pulse)
85.109　变量 --eyra-flow-op　.94
85.128　变量 --eyra-inner-play　running
86.1　样式 [data-inner-animation=wave]
86.29　变量 --eyra-flow　14 36 14 36
86.53　变量 --eyra-period　4.6s
86.72　变量 --eyra-edge　none
86.89　变量 --eyra-beat　1.65s
86.107　变量 --eyra-flow-op　.88
86.126　变量 --eyra-inner-play　running
87.1　样式 [data-inner-animation=spark]
87.30　变量 --eyra-flow　3 9 3 9 6 70
87.55　变量 --eyra-period　5.2s
87.74　变量 --eyra-edge　1.5 4.5
87.94　变量 --eyra-beat　var(--pulse)
87.119　变量 --eyra-flow-op　.92
87.138　变量 --eyra-inner-play　running
88.1　样式 [data-inner-animation=vernier]
88.32　变量 --eyra-flow　1 4 1 4 12 78
88.58　变量 --eyra-period　3.8s
88.77　变量 --eyra-edge　1 8
88.93　变量 --eyra-beat　3.2s
88.110　变量 --eyra-flow-op　.95
88.129　变量 --eyra-inner-play　running
89.1　样式 [data-inner-animation=still]
89.30　变量 --eyra-flow　100 0
89.48　变量 --eyra-period　0s
89.65　变量 --eyra-edge　none
89.82　变量 --eyra-beat　0s
89.97　变量 --eyra-flow-op　0
89.114　变量 --eyra-inner-play　paused
90.1　样式 .halo-surface[data-state=idle] .halo-flow, .halo-surface:is([data-state=thinking],[data-state=body],[data-state=waiting],[data-state=tool]) .halo-flow
97.1　样式 .halo-surface:not([data-state=idle]) .halo-flow
98.1　样式 .halo-surface .halo-edge
99.1　样式 .halo-surface::before
100.1　样式 [data-inner-animation=still] .halo-surface::before,[data-inner-animation=still] .halo-edge
101.1　样式 .halo-surface[data-state=idle][data-halo-live=false] *, .halo-surface[data-state=idle][data-halo-live=false]::before,.halo-surface[data-state=idle][data-halo-live=false]::after
102.1　样式 .halo-surface[data-state=idle][data-halo-live=false] .halo-flow
103.1　样式 .halo-surface[data-state=idle][data-halo-live=false]::after
104.1　条件或定义 @keyframes halo-flow
104.24　样式 to
111.1　条件或定义 @supports (container-type:size) and (stroke-width:calc(2.6px * (40px / 100cqmin)))
112.2　样式 .halo-surface[data-state=idle]:not([data-halo-live=false]) > svg.halo
113.2　样式 .halo-surface[data-state=idle]:not([data-halo-live=false]) > svg.halo .halo-flow
119.2　条件或定义 @keyframes halo-flow-orbit
119.31　样式 to
121.1　条件或定义 @keyframes halo-spin
121.24　样式 to
122.1　条件或定义 @keyframes halo-idle
122.24　样式 0%,100%
122.49　样式 50%
123.1　条件或定义 @keyframes pulsar-beat
123.26　样式 0%
123.54　样式 12%
123.85　样式 24%
123.117　样式 36%
123.150　样式 52%,100%
124.1　条件或定义 @keyframes pulsar-wave
124.26　样式 0%,4%
124.55　样式 14%
124.87　样式 72%,100%
125.1　样式 body.reduce-motion .halo-surface *,body.reduce-motion .halo-surface::before,body.reduce-motion .halo-surface::after
126.1　条件或定义 @media(prefers-reduced-motion:reduce)
126.41　样式 .halo-surface *,.halo-surface::before,.halo-surface::after
128.1　样式 [data-spread-animation=ripple]
128.32　变量 --halo-spread　pulsar-wave
129.1　样式 [data-spread-animation=echo]
129.30　变量 --halo-spread　halo-echo
130.1　样式 [data-spread-animation=tide]
130.30　变量 --halo-spread　halo-tide
131.1　样式 [data-spread-animation=step]
131.30　变量 --halo-spread　halo-step
132.1　样式 [data-spread-animation=ellipse]
132.33　变量 --halo-spread　halo-ellipse
133.1　样式 [data-spread-animation=none]
133.30　变量 --halo-spread　none
134.1　条件或定义 @keyframes halo-tide
134.22　样式 0%
134.45　样式 26%
134.72　样式 62%
134.99　样式 100%
135.1　条件或定义 @keyframes halo-step
135.22　样式 0%
135.43　样式 16%,28%
135.74　样式 46%,58%
135.105　样式 76%,88%
135.136　样式 100%
136.1　条件或定义 @keyframes halo-ellipse
136.25　样式 0%
136.65　样式 22%
136.96　样式 76%
136.141　样式 100%
137.1　条件或定义 @keyframes halo-echo
137.22　样式 0%
137.43　样式 12%
137.70　样式 38%
137.95　样式 44%
137.120　样式 58%
137.147　样式 92%,100%
138.1　样式 .halo-surface:not([data-halo-custom]):not([data-state=error],[data-state=offline],[data-halo-live=false])::after
139.31　变量 --tool-play　running，兼具轮廓节奏与工具线条律动） */ [data-work-animation=signal]
140.1　样式 [data-work-animation=signal]
140.30　变量 --tool-period　1.45s
140.50　变量 --tool-easing　cubic-bezier(.34,1.2,.4,1)
140.91　变量 --tool-play　running
140.111　变量 --tool-wrap-fx　halo-work-signal
141.1　样式 [data-work-animation=scan]
141.28　变量 --tool-period　1.35s
141.48　变量 --tool-easing　linear
141.69　变量 --tool-play　running
141.89　变量 --tool-wrap-fx　halo-work-scan
142.1　样式 [data-work-animation=index]
142.29　变量 --tool-period　1.6s
142.48　变量 --tool-easing　steps(4,end)
142.75　变量 --tool-play　running
142.95　变量 --tool-wrap-fx　halo-work-index
143.1　样式 [data-work-animation=pivot]
143.29　变量 --tool-period　1.75s
143.49　变量 --tool-easing　cubic-bezier(.55,0,.35,1)
143.89　变量 --tool-play　running
143.109　变量 --tool-wrap-fx　halo-work-pivot
144.1　样式 [data-work-animation=press]
144.29　变量 --tool-period　1.15s
144.49　变量 --tool-easing　cubic-bezier(.16,.88,.26,1)
144.91　变量 --tool-play　running
144.111　变量 --tool-wrap-fx　halo-work-press
145.1　样式 [data-work-animation=still]
145.29　变量 --tool-play　paused
145.48　变量 --tool-wrap-fx　none
146.1　样式 .halo-tool
146.13　变量 --visible-tool-ink　none
147.1　条件或定义 @keyframes halo-work-signal
147.29　样式 0%,100%
147.70　样式 42%
147.106　样式 70%
148.1　条件或定义 @keyframes halo-work-scan
148.27　样式 0%
148.71　样式 50%
148.113　样式 100%
149.1　条件或定义 @keyframes halo-work-index
149.28　样式 0%
149.77　样式 25%
149.126　样式 50%
149.176　样式 75%
149.225　样式 100%
150.1　条件或定义 @keyframes halo-work-pivot
150.28　样式 0%,100%
150.72　样式 50%
151.1　条件或定义 @keyframes halo-work-press
151.28　样式 0%,100%
151.69　样式 20%
151.110　样式 44%
151.155　样式 68%
152.1　样式 body .halo-surface[data-state=tool]:not([data-halo-custom]) :is(.halo-code,.halo-orbit,.halo-reader,.halo-cursor,.halo-wave)
153.1　样式 .halo-surface:is([data-state=tool][data-effect=terminal],[data-tool-mark=terminal]) .halo-tool[data-mark=terminal], .halo-surface:is([data-state=tool][data-effect=reader],[data-tool-mark=reader]) .halo-t…
160.229　变量 --visible-tool-ink　var(--tool-ink,halo-ink)
161.1　样式 .halo-tool .tool-ink
162.1　条件或定义 @keyframes halo-ink
162.21　样式 0%
162.57　样式 55%,84%
162.95　样式 100%
164.1　样式 .halo-tool[data-mark=terminal]
164.32　变量 --tool-ink　tool-command
165.1　样式 .halo-tool[data-mark=reader]
165.30　变量 --tool-ink　tool-read
166.1　样式 .halo-tool[data-mark=search]
166.30　变量 --tool-ink　tool-search
167.1　样式 .halo-tool[data-mark=editor]
167.30　变量 --tool-ink　tool-write
168.1　样式 .halo-tool[data-mark=typing]
168.30　变量 --tool-ink　tool-keys
169.1　样式 .halo-tool[data-mark=browser]
169.31　变量 --tool-ink　tool-scroll
170.1　样式 .halo-tool[data-mark=map]
170.27　变量 --tool-ink　tool-tree
171.1　样式 [data-work-animation=still] .halo-tool .tool-ink
172.1　条件或定义 @keyframes tool-command
172.25　样式 0%,100%
172.54　样式 26%
172.79　样式 52%,82%
173.1　条件或定义 @keyframes tool-read
173.22　样式 0%,100%
173.62　样式 34%
173.87　样式 68%,86%
174.1　条件或定义 @keyframes tool-search
174.24　样式 0%,100%
174.63　样式 50%
175.1　条件或定义 @keyframes tool-write
175.23　样式 0%,100%
175.82　样式 64%,82%
176.1　条件或定义 @keyframes tool-keys
176.22　样式 0%,100%
176.51　样式 23%
176.76　样式 46%
176.101　样式 69%,86%
177.1　条件或定义 @keyframes tool-scroll
177.24　样式 0%,100%
177.72　样式 65%
178.1　条件或定义 @keyframes tool-tree
178.22　样式 0%,100%
178.51　样式 36%
178.76　样式 68%,88%
182.1　样式 .halo-surface
182.17　变量 --halo-portrait-opacity　1
183.1　样式 .halo-surface:is([data-state=thinking],[data-state=compacting],[data-state=body],[data-state=waiting],[data-state=connecting],[data-state=preparing],[data-state=cancelling])
184.2　变量 --halo-portrait-opacity　.52
185.2　样式 & ~ :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)
185.77　变量 --halo-portrait-opacity　.52
187.1　样式 .halo-surface[data-state=tool]
188.2　变量 --halo-portrait-opacity　.34
189.2　样式 & ~ :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)
189.77　变量 --halo-portrait-opacity　.34
191.1　样式 body.reduce-motion :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)
192.1　条件或定义 @media(prefers-reduced-motion:reduce)
192.41　样式 body :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)
193.1　样式 .halo-tool[data-mark=search] path:first-child,.halo-tool[data-mark=map] path:first-child,.halo-tool[data-mark=editor] path:first-child
195.1　样式 .pulsar-layer
196.1　样式 .pulsar-layer .pulsar-dot
197.1　样式 .pulsar-layer .pulsar-ring
199.1　样式 body.reduce-motion .halo-surface:is([data-state=thinking],[data-state=compacting],[data-state=waiting_user]) .halo-wave
200.1　条件或定义 @media(prefers-reduced-motion:reduce)
200.41　样式 .halo-surface:is([data-state=thinking],[data-state=compacting],[data-state=waiting_user]) .halo-wave
```

## instrument.css

`核心/OS/Halo/official/instrument.css`

产品与共享层 · 原清单未列入 · 直接引用 work-surface.css、workspace.css、identity.css、desktop.css、code.css

```text
202.1　样式 body .received .halo-surface:not([data-halo-custom])::before,body .halo-surface.received:not([data-halo-custom])::before
203.1　条件或定义 @keyframes halo-received
203.28　样式 from
203.57　样式 to
204.1　样式 body.reduce-motion .received .halo-surface::before
205.1　条件或定义 @media(prefers-reduced-motion:reduce)
205.41　样式 body .received .halo-surface::before
```

## instrument.mjs

`核心/OS/Halo/official/instrument.mjs`

产品与共享层 · 原清单未列入 · 直接引用 role-identity.mjs、eyra-instrument.mjs、presence.mjs、role-settings.mjs、work-surface.mjs 等 7 处

```text
25.12　标记 svg.halo
25.69　标记 circle.halo-edge
25.121　标记 circle.halo-flow
26.22　标记 circle.halo-wave
26.72　标记 circle.halo-orbit
26.123　标记 path.halo-cursor
26.190　标记 g.halo-reader
26.213　标记 path
26.265　标记 path.halo-scan
26.308　标记 g.halo-wait
26.329　标记 circle
26.362　标记 circle
26.394　标记 circle
26.431　标记 g.halo-long
26.452　标记 circle
26.483　标记 circle
26.518　标记 text.halo-code
36.6　创建或交互 node.classList.contains　'halo-surface'
36.46　创建或交互 node.classList.add　'halo-surface'
37.10　创建或交互 node.querySelector　':scope > .halo'
39.3　创建或交互 node.insertAdjacentHTML　'afterbegin'
40.7　创建或交互 node.querySelector　':scope > .halo'
48.2　创建或交互 svg.insertAdjacentHTML　'beforeend'
68.13　创建或交互 node.querySelector　'.halo-code'
```

## pulsar-burst.mjs

`核心/OS/Halo/official/pulsar-burst.mjs`

产品与共享层 · 原清单未列入 · 直接引用 transition.mjs

```text
16.17　创建或交互 doc.createElement　'div'
17.3　动态状态 layer.className　'pulsar-layer'
18.3　创建或交互 layer.setAttribute　'aria-hidden'
25.15　创建或交互 doc.createElement　'i'
26.5　动态状态 n.className　'pulsar-ring'
39.17　创建或交互 doc.createElement　'i'
40.5　动态状态 dot.className　'pulsar-dot'
```

## desktop.css

`核心/OS/Halo/runtime/desktop.css`

产品与共享层 · 原清单未列入

```text
13.1　样式 .halo-custom
14.1　样式 [data-halo-custom]::before,[data-halo-custom]::after, body :is(#eyra-trigger,.role-trigger):has(:is(#presence,.role-instrument)[data-halo-custom])::before, body :is(#eyra-trigger,.role-trigger):has(:is(#…
17.1　样式 [data-halo-paused=true] *,[data-halo-paused=true]::before,[data-halo-paused=true]::after, body[data-halo-hidden=true] :is(.halo,.halo-custom) *,body[data-halo-hidden=true] .halo-surface::before,body[data…
20.1　样式 body.reduce-motion .halo-custom *
21.1　条件或定义 @media(prefers-reduced-motion:reduce)
21.41　样式 .halo-custom *
25.1　样式 body[data-halo-rest=true] .halo-surface[data-state=idle]:not([data-halo-live=true]) :is(.halo,.halo-custom) *, body[data-halo-rest=true] .halo-surface[data-state=idle]:not([data-halo-live=true])::before,…
30.1　样式 body[data-halo-hidden=true] .halo-surface *,body[data-visible=false] .halo-surface *
32.1　样式 body:is([data-ui-hidden=true],.native-eyra-overlay,[data-view=browser-view],[data-view$=-module-view],[data-view=conversation-view]) #screen #conversation .halo-surface *, body:is([data-ui-hidden=true],.…
```

## desktop.mjs

`核心/OS/Halo/runtime/desktop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 entry.mjs、conversation.mjs、eyra-presence.mjs、folded-overlay.mjs

```text
31.12　创建或交互 doc.createElementNS　'svg'
31.49　创建或交互 svg.setAttribute　'class'
31.89　创建或交互 svg.setAttribute　'viewBox'
31.131　创建或交互 svg.setAttribute　'aria-hidden'
33.15　创建或交互 doc.createElementNS　layer.shape
33.58　动态状态 shape.dataset.layer　String(i)
34.69　创建或交互 shape.setAttribute　key
35.8　创建或交互 shape.setAttribute　'points'
36.3　创建或交互 shape.setAttribute　'fill'
36.49　创建或交互 shape.setAttribute　'stroke'
36.107　创建或交互 shape.setAttribute　'stroke-width'
46.14　创建或交互 doc.createElement　'style'
46.41　动态状态 style.dataset.haloStyle　'mod'
47.13　创建或交互 doc.createElement　'link'
47.117　动态状态 link.dataset.haloStyle　'runtime'
55.4　动态状态 target.dataset.haloPaused　value
65.26　动态状态 node.dataset.state　'idle'
66.57　创建或交互 node.querySelector　':scope > .halo'
72.19　创建或交互 node.querySelector　':scope > .halo'
73.65　动态状态 node.dataset.haloCustom　selected.id
75.117　创建或交互 root.querySelectorAll　surfaces
98.17　创建或交互 doc.body.classList.contains　'reduce-motion'
104.42　动态状态 doc.body.dataset.haloHidden　String(doc.hidden)
105.2　创建或交互 doc.addEventListener　'visibilitychange'
127.2　创建或交互 doc.defaultView.addEventListener　'pagehide'
```

## idle.mjs

`核心/OS/Halo/runtime/idle.mjs`

产品与共享层 · 原清单未列入 · 直接引用 desktop.mjs

```text
17.22　动态状态 root.dataset.haloRest　'true'
31.60　创建或交互 doc.addEventListener　name
```

## transition.mjs

`核心/OS/Halo/runtime/transition.mjs`

产品与共享层 · 原清单未列入 · 直接引用 desktop-shell.mjs、layered-chat.mjs

```text
19.124　创建或交互 surface.querySelector　'[data-halo-custom]'
```

## inter.woff2

`核心/OS/Theme/examples/theme-assets/assets/inter.woff2`

产品与共享层 · 原清单未列入

```text
1.1　资源 inter.woff2　350460 字节
```

## paper.png

`核心/OS/Theme/examples/theme-assets/assets/paper.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 paper.png　237 字节
```

## attention.wav

`核心/OS/Theme/examples/theme-sounds/assets/attention.wav`

产品与共享层 · 原清单未列入

```text
1.1　资源 attention.wav　6444 字节
```

## complete.wav

`核心/OS/Theme/examples/theme-sounds/assets/complete.wav`

产品与共享层 · 原清单未列入

```text
1.1　资源 complete.wav　6444 字节
```

## failure.wav

`核心/OS/Theme/examples/theme-sounds/assets/failure.wav`

产品与共享层 · 原清单未列入

```text
1.1　资源 failure.wav　6444 字节
```

## appearance.css

`核心/OS/Theme/official/default/appearance.css`

产品与共享层 · 原清单未列入 · 直接引用 appearance.css

```text
12.1　样式 body[data-os-appearance]
13.1　样式 body[data-os-appearance] :is(button,input,select,textarea,label,h1,h2,h3,h4,dt,dd,th,td,li,p,span):not(code):not(pre):not(.markdown-code-caption)
14.1　样式 body[data-os-appearance] :is(.module-bar,.extension-titlebar,.shell-bar,#tip,.module-dock-menu)
15.1　样式 body[data-os-appearance] :is(.agent-body,.agent-message,.extension-markdown)
16.1　样式 body[data-os-appearance] :is(.agent-thought,.agent-state,.agent-stage)
17.1　样式 body[data-os-appearance] :is(.eyra-text,#voice,#document-content,.history-message,.chat-entry.eyra:not([data-thought=true]) .chat-text,.hx-entry.eyra .hx-message .chat-text)
17.177　变量 --region-font　var(--os-assistant-font)
17.217　变量 --region-size　var(--os-assistant-size)
17.257　变量 --region-weight　var(--os-assistant-weight)
17.301　变量 --region-line　var(--os-assistant-line)
17.341　变量 --region-letter　var(--os-assistant-letter)
17.385　变量 --region-paragraph　var(--os-assistant-paragraph)
17.435　变量 --region-stroke　var(--os-assistant-stroke)
17.479　变量 --region-stroke-color　var(--os-assistant-strokeColor)
17.534　变量 --region-shadow　var(--os-assistant-shadow)
18.1　样式 body[data-os-appearance] :is(.user-text,.chat-history-entry[data-author="user"] .history-message,.chat-entry.user .chat-text,.hx-entry.user .hx-message .chat-text)
18.167　变量 --region-font　var(--os-user-font)
18.202　变量 --region-size　var(--os-user-size)
18.237　变量 --region-weight　var(--os-user-weight)
18.276　变量 --region-line　var(--os-user-line)
18.311　变量 --region-letter　var(--os-user-letter)
18.350　变量 --region-paragraph　var(--os-user-paragraph)
18.395　变量 --region-stroke　var(--os-user-stroke)
18.434　变量 --region-stroke-color　var(--os-user-strokeColor)
18.484　变量 --region-shadow　var(--os-user-shadow)
19.1　样式 body[data-os-appearance] :is(#terminal-content,#scene,#thought,#background-terminal-output,#task-plan,.recent-action)
19.121　变量 --region-font　var(--os-tools-font)
19.157　变量 --region-size　var(--os-tools-size)
19.193　变量 --region-weight　var(--os-tools-weight)
19.233　变量 --region-line　var(--os-tools-line)
19.269　变量 --region-letter　var(--os-tools-letter)
19.309　变量 --region-paragraph　var(--os-tools-paragraph)
19.355　变量 --region-stroke　var(--os-tools-stroke)
19.395　变量 --region-stroke-color　var(--os-tools-strokeColor)
19.446　变量 --region-shadow　var(--os-tools-shadow)
20.1　样式 body[data-os-appearance] :is(#message,.gv-composer textarea,.agent-sidebar .agent-conversation-input)
20.105　变量 --region-font　var(--os-composer-font)
20.144　变量 --region-size　var(--os-composer-size)
20.183　变量 --region-weight　var(--os-composer-weight)
20.226　变量 --region-line　var(--os-composer-line)
20.265　变量 --region-letter　var(--os-composer-letter)
20.308　变量 --region-paragraph　var(--os-composer-paragraph)
20.357　变量 --region-stroke　var(--os-composer-stroke)
20.400　变量 --region-stroke-color　var(--os-composer-strokeColor)
20.454　变量 --region-shadow　var(--os-composer-shadow)
21.1　样式 body[data-os-appearance] :is(.message-identity,.history-heading,#eyra-name)
21.79　变量 --region-font　var(--os-identity-font)
21.118　变量 --region-size　var(--os-identity-size)
21.157　变量 --region-weight　var(--os-identity-weight)
21.200　变量 --region-line　var(--os-identity-line)
21.239　变量 --region-letter　var(--os-identity-letter)
21.282　变量 --region-paragraph　var(--os-identity-paragraph)
21.331　变量 --region-stroke　var(--os-identity-stroke)
21.374　变量 --region-stroke-color　var(--os-identity-strokeColor)
21.428　变量 --region-shadow　var(--os-identity-shadow)
22.1　样式 body[data-os-appearance] :is(#side-menu,#status-anchor,#view-heading,#system-popover,#onboarding,.terminal-page-actions)
22.124　变量 --region-font　var(--os-interface-font)
22.164　变量 --region-size　var(--os-interface-size)
22.204　变量 --region-weight　var(--os-interface-weight)
22.248　变量 --region-line　var(--os-interface-line)
22.288　变量 --region-letter　var(--os-interface-letter)
22.332　变量 --region-paragraph　var(--os-interface-paragraph)
22.382　变量 --region-stroke　var(--os-interface-stroke)
22.426　变量 --region-stroke-color　var(--os-interface-strokeColor)
22.481　变量 --region-shadow　var(--os-interface-shadow)
23.1　样式 body[data-os-appearance] :is(.eyra-text,.user-text,.chat-entry:not([data-thought=true]) .chat-text,.hx-message .chat-text,#voice,#document-content,.history-message,#terminal-content,#scene,#thought,#back…
24.1　样式 body[data-os-appearance] :is(.eyra-text,.user-text,.chat-entry:not([data-thought=true]) .chat-text,.hx-message .chat-text,#voice,#document-content,.history-message) .markdown
25.1　样式 body[data-os-appearance] :is(#terminal-content,#scene,#thought,#task-plan) :is(pre,.tool-heading,.terminal-output,.code-line)
26.1　样式 body[data-os-appearance] :is(#side-menu,#onboarding,#view-heading) :is(button,input,select,label):not(:where(.ui-tabs button,.theme-sorts button)),body[data-os-appearance] :is(.message-name,#view-title)
27.1　样式 body[data-os-appearance] .message-meta
28.1　样式 body[data-os-appearance] .markdown p
29.1　样式 body[data-os-appearance] :is(#voice,#live-body-history,.eyra-text,.user-text,#document-content,.history-message).markdown > p
30.1　样式 body[data-os-appearance] .markdown > p.cjk-paragraph,body[data-os-appearance] :is(#voice,#live-body-history,.eyra-text,.user-text,#document-content,.history-message).markdown > p.cjk-paragraph
31.1　样式 body[data-os-appearance] .markdown :is(pre,code,table,li,blockquote,h1,h2,h3,h4,h5,h6)
32.1　样式 #appearance-settings
33.1　样式 #appearance-fields
34.1　样式 #appearance-settings :is(input,select)
35.1　样式 .appearance-window
36.1　样式 #appearance-preview
36.108　变量 --region-paragraph　var(--sample-paragraph)
37.1　样式 #appearance-preview .markdown
38.1　样式 #appearance-preview .markdown>p.cjk-paragraph
39.1　样式 .appearance-actions
40.1　样式 #appearance-status
41.1　样式 body #onboarding .settings-tabs
43.1　样式 body[data-os-appearance] :is(.usage-page,.stage-pane,.document-header,#status-anchor,#side-menu,#system-popover,code,pre,table),body[data-os-appearance] :is(.usage-page,.stage-pane,.document-header,#stat…
46.1　样式 body[data-os-appearance] :is(.thinking-content,.tv-title,.tv-flow,.tv-text),body[data-os-appearance] .work-transcript-block[data-kind=thinking] .work-transcript-text
49.1　样式 body[data-os-appearance] .tv-title
50.1　样式 body .thinking-content
50.26　变量 --thought-height　88px
51.1　样式 body .thinking-content .markdown p
52.1　样式 body[data-os-appearance] :is(.presence-work-status,.chat-work-status,.chat-layer-status,.presence-summary-state)
56.1　样式 [data-name-animation=trace]
56.31　变量 --work-name-fx　eyra-fx-cyber
56.61　变量 --work-name-dur　2.8s
56.83　变量 --work-name-ease　steps(1,end)
57.1　样式 [data-name-animation=relay]
57.31　变量 --work-name-fx　eyra-fx-decode
57.62　变量 --work-name-dur　2.6s
57.84　变量 --work-name-ease　cubic-bezier(.22,.8,.28,1)
58.1　样式 [data-name-animation=hinge]
58.31　变量 --work-name-fx　eyra-fx-scanline
58.64　变量 --work-name-dur　2.4s
58.86　变量 --work-name-ease　linear
59.1　样式 [data-name-animation=stride]
59.32　变量 --work-name-fx　eyra-fx-prism
59.62　变量 --work-name-dur　3.2s
59.84　变量 --work-name-ease　cubic-bezier(.36,0,.22,1)
60.1　样式 [data-name-animation=press]
60.31　变量 --work-name-fx　eyra-fx-etch
60.60　变量 --work-name-dur　3.4s
60.82　变量 --work-name-ease　ease-in-out
61.1　样式 [data-name-animation=none]
61.30　变量 --work-name-fx　none
62.1　样式 :is([data-work=true],.chat-layer-mini[data-active=true],body[data-working=true]) :is(.presence-identity>.chat-name,.chat-layer-name,.work-name,.ce-name)
68.1　样式 :is([data-work=true],.chat-layer-mini[data-active=true],body[data-working=true]) input.ce-name
70.1　条件或定义 @keyframes eyra-fx-cyber
71.2　样式 0%,74%,100%
72.2　样式 76%
73.2　样式 79%
74.2　样式 82%
75.2　样式 86%
76.2　样式 90%
79.1　条件或定义 @keyframes eyra-fx-decode
80.2　样式 0%,100%
81.2　样式 18%
82.2　样式 38%
83.2　样式 65%
86.1　样式 [data-name-animation=hinge] :is([data-work=true],.chat-layer-mini[data-active=true],body[data-working=true]) :is(.presence-identity>.chat-name,.chat-layer-name,.work-name), :is([data-work=true],.chat-lay…
94.1　条件或定义 @keyframes eyra-fx-scanline
95.2　样式 0%
96.2　样式 65%,100%
99.1　条件或定义 @keyframes eyra-fx-prism
100.2　样式 0%,100%
101.2　样式 45%
102.2　样式 72%
105.1　条件或定义 @keyframes eyra-fx-etch
106.2　样式 0%,100%
107.2　样式 50%
109.1　样式 :is(.presence-work-status,.chat-work-status,.presence-summary-state):not([hidden]):not(:empty)::before
110.1　条件或定义 @media(prefers-reduced-motion:reduce)
110.40　样式 body :is(.presence-identity>.chat-name,.chat-layer-name,.work-name,.ce-name)
111.1　样式 body.reduce-motion :is(.presence-identity>.chat-name,.chat-layer-name,.work-name,.ce-name)
112.1　样式 [data-thought-animation=flow]
112.33　变量 --thought-text-in　thought-flow
112.64　变量 --thought-title-in　tv-title-in
112.95　变量 --thought-title-out　tv-title-out
112.128　变量 --thought-dur　420ms
113.1　样式 [data-thought-animation=fade]
113.33　变量 --thought-text-in　thought-decode
113.66　变量 --thought-title-in　thought-decode
113.100　变量 --thought-title-out　thought-fade-out
113.137　变量 --thought-dur　360ms
114.1　样式 [data-thought-animation=register]
114.37　变量 --thought-text-in　thought-register
114.72　变量 --thought-title-in　thought-register
114.108　变量 --thought-title-out　thought-fade-out
114.145　变量 --thought-dur　360ms
115.1　样式 [data-thought-animation=unfold]
115.35　变量 --thought-text-in　thought-unfold
115.68　变量 --thought-title-in　thought-unfold
115.102　变量 --thought-title-out　thought-fade-out
115.139　变量 --thought-dur　400ms
116.1　样式 [data-thought-animation=reveal]
116.35　变量 --thought-text-in　thought-reveal
116.68　变量 --thought-title-in　thought-reveal
116.102　变量 --thought-title-out　thought-fade-out
116.139　变量 --thought-dur　380ms
118.1　样式 .tv-new
122.1　条件或定义 @keyframes thought-flow
123.2　样式 0%
124.2　样式 65%
125.2　样式 100%
127.1　条件或定义 @keyframes thought-decode
128.2　样式 0%
129.2　样式 45%
130.2　样式 100%
132.1　条件或定义 @keyframes thought-register
133.2　样式 0%
134.2　样式 62%
135.2　样式 100%
137.1　条件或定义 @keyframes thought-unfold
138.2　样式 0%
139.2　样式 70%
140.2　样式 100%
142.1　条件或定义 @keyframes thought-reveal
143.2　样式 0%
144.2　样式 75%
145.2　样式 100%
147.1　样式 [data-thought-animation=none]
147.33　变量 --thought-text-in　none
147.56　变量 --thought-title-in　none
147.80　变量 --thought-title-out　none
149.1　条件或定义 @scope ([data-thought-animation=none]) to ([data-thought-animation])
150.2　样式 :is(.tv-title,.tv-new)
151.2　样式 .tv-title.idle
153.1　条件或定义 @keyframes thought-fade
153.27　样式 from
153.47　样式 to
154.1　条件或定义 @keyframes thought-fade-out
154.31　样式 from
154.51　样式 to
155.1　样式 .chat-failure-detail
156.1　样式 .chat-failure-retry
```

## av-01.png

`核心/OS/Theme/official/default/library/avatars/av-01.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-01.png　124897 字节
```

## av-02.png

`核心/OS/Theme/official/default/library/avatars/av-02.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-02.png　89601 字节
```

## av-03.png

`核心/OS/Theme/official/default/library/avatars/av-03.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-03.png　119689 字节
```

## av-04.png

`核心/OS/Theme/official/default/library/avatars/av-04.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-04.png　110472 字节
```

## av-05.png

`核心/OS/Theme/official/default/library/avatars/av-05.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-05.png　116263 字节
```

## av-06.png

`核心/OS/Theme/official/default/library/avatars/av-06.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-06.png　101320 字节
```

## av-07.png

`核心/OS/Theme/official/default/library/avatars/av-07.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-07.png　114074 字节
```

## av-08.png

`核心/OS/Theme/official/default/library/avatars/av-08.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-08.png　103547 字节
```

## av-09.png

`核心/OS/Theme/official/default/library/avatars/av-09.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-09.png　103716 字节
```

## av-10.png

`核心/OS/Theme/official/default/library/avatars/av-10.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-10.png　123466 字节
```

## av-11.png

`核心/OS/Theme/official/default/library/avatars/av-11.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-11.png　251862 字节
```

## av-12.png

`核心/OS/Theme/official/default/library/avatars/av-12.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-12.png　258231 字节
```

## av-13.png

`核心/OS/Theme/official/default/library/avatars/av-13.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 av-13.png　259184 字节
```

## bg-01.jpg

`核心/OS/Theme/official/default/library/backgrounds/bg-01.jpg`

产品与共享层 · 原清单未列入

```text
1.1　资源 bg-01.jpg　390182 字节
```

## bg-02.jpg

`核心/OS/Theme/official/default/library/backgrounds/bg-02.jpg`

产品与共享层 · 原清单未列入

```text
1.1　资源 bg-02.jpg　189053 字节
```

## bg-03.jpg

`核心/OS/Theme/official/default/library/backgrounds/bg-03.jpg`

产品与共享层 · 原清单未列入

```text
1.1　资源 bg-03.jpg　269732 字节
```

## bg-04.jpg

`核心/OS/Theme/official/default/library/backgrounds/bg-04.jpg`

产品与共享层 · 原清单未列入

```text
1.1　资源 bg-04.jpg　374398 字节
```

## bg-05.jpg

`核心/OS/Theme/official/default/library/backgrounds/bg-05.jpg`

产品与共享层 · 原清单未列入

```text
1.1　资源 bg-05.jpg　274263 字节
```

## bg-06.jpg

`核心/OS/Theme/official/default/library/backgrounds/bg-06.jpg`

产品与共享层 · 原清单未列入

```text
1.1　资源 bg-06.jpg　298124 字节
```

## bg-07.jpg

`核心/OS/Theme/official/default/library/backgrounds/bg-07.jpg`

产品与共享层 · 原清单未列入

```text
1.1　资源 bg-07.jpg　261549 字节
```

## bg-08.jpg

`核心/OS/Theme/official/default/library/backgrounds/bg-08.jpg`

产品与共享层 · 原清单未列入

```text
1.1　资源 bg-08.jpg　271295 字节
```

## bg-09.jpg

`核心/OS/Theme/official/default/library/backgrounds/bg-09.jpg`

产品与共享层 · 原清单未列入

```text
1.1　资源 bg-09.jpg　234211 字节
```

## bg-10.jpg

`核心/OS/Theme/official/default/library/backgrounds/bg-10.jpg`

产品与共享层 · 原清单未列入

```text
1.1　资源 bg-10.jpg　338241 字节
```

## media.css

`核心/OS/Theme/official/default/media.css`

产品与共享层 · 原清单未列入 · 直接引用 conversation.html、folded-overlay.html、index.html

```text
11.1　样式 .media-viewer
12.1　样式 .media-viewer[open]
13.1　样式 .media-viewer:is([data-media-kind=audio],[data-media-kind=error],[data-media-kind=pending])
14.1　样式 .media-viewer[data-media-kind=audio] .media-content
15.1　样式 .media-viewer[data-media-kind=audio] .media-content:has(.media-status:not(:empty))
16.1　样式 .media-viewer::backdrop
17.1　样式 .media-heading,.media-controls
18.1　样式 .media-title
19.1　样式 .media-content
20.1　样式 .media-player
21.1　样式 audio.media-player
22.1　样式 .media-status
23.1　样式 .media-status:empty
24.1　样式 .media-viewer button
25.1　样式 .media-viewer button:disabled
26.1　样式 .media-viewer :focus-visible
27.1　样式 .media-seek
28.1　样式 .media-time
29.1　条件或定义 @media(max-width:600px)
29.25　样式 .media-controls
29.64　样式 .media-seek
29.92　样式 .media-time
```

## ui-foundation.css

`核心/OS/Theme/official/default/ui-foundation.css`

产品与共享层 · 原登记实现 token.glass、ctrl.capsule-button、ctrl.round-icon、ctrl.switch、ctrl.dialog-input、fb.save-result、fb.busy-control · 直接引用 ui-foundation.css

```text
12.1　样式 :root
13.2　变量 --ui-ease　cubic-bezier(.2,.8,.2,1)
14.2　变量 --ui-fast　160ms
14.19　变量 --ui-enter　240ms
14.37　变量 --ui-move　360ms
15.2　变量 --ui-radius-small　3px
15.25　变量 --ui-radius-control　5px
15.50　变量 --ui-radius-menu　7px
15.72　变量 --ui-radius　9px
16.2　变量 --ui-text　#fff
16.18　变量 --ui-text-2　#eff7ff
16.39　变量 --ui-text-3　#d6edff
17.2　变量 --ui-accent　#a9c0ec
17.23　变量 --ui-error　#e3a29c
17.43　变量 --ui-ok　#9fd8b4
17.60　变量 --ui-warn　#e3c19c
18.2　变量 --ui-radius-pill　999px
18.26　变量 --ui-pop-gap　16px
19.2　变量 --ui-icon-size　16px
19.23　变量 --ui-icon-stroke　1.5
20.2　变量 --ui-range-height　28px
21.2　变量 --ui-hairline　1px
22.2　变量 --ui-glass　rgba(18,23,34,.82)
22.33　变量 --ui-glass-soft　rgba(22,29,40,.38)
23.2　变量 --ui-blur　var(--glass-filter)
24.2　变量 --ui-edge　inset 0 0 0 1px #ffffff14
24.39　变量 --ui-edge-hi　inset 0 0 0 1px #ffffff29
25.2　变量 --ui-shadow　0 18px 54px #0007
26.2　变量 --glass-tint　rgba(22,29,40,.32)
27.2　变量 --glass-sheen　linear-gradient(135deg,rgba(255,255,255,.14),rgba(255,255,255,.025) 36%,rgba(255,255,255,.01) 65%,rgba(216,231,255,.07))
28.2　变量 --glass-surface　var(--glass-sheen),var(--glass-tint)
29.2　变量 --glass-filter　blur(20px) saturate(1.5)
29.43　变量 --glass-edge　inset 0 1px 0 #ffffff52,inset 0 0 0 1px #ffffff21,inset 0 -1px 0 #ffffff0c
29.132　变量 --glass-shadow　0 2px 6px #00000018,0 18px 44px -18px #00000070
29.196　变量 --glass-veil　rgba(5,6,10,.2)
30.2　变量 --ui-topbar-surface　color-mix(in srgb,var(--glass-tint) 6%,var(--ui-glass))
30.79　变量 --ui-topbar-filter　var(--glass-filter)
31.2　变量 --ui-topbar-shadow　inset 0 -1px 0 #ffffff0a,0 3px 12px #0003
32.2　变量 --ui-panel-seam　inset -1px 0 color-mix(in srgb,var(--ui-text) 9%,transparent),6px 0 16px -10px #000a
33.2　变量 --ui-topbar-menu-shadow　inset 1px 0 0 #ffffff14,inset -1px 0 0 #ffffff14,inset 0 -1px 0 #ffffff14,0 12px 28px #0004
35.1　样式 body
35.8　变量 --ease　var(--ui-ease)
35.31　变量 --t1　var(--ui-fast)
35.52　变量 --t2　var(--ui-enter)
35.74　变量 --t3　var(--ui-move)
38.1　样式 [data-ui-corners=sharp]
38.25　变量 --ui-radius-small　2px
38.47　变量 --ui-radius-control　3px
38.71　变量 --ui-radius-menu　5px
38.92　变量 --ui-radius　7px
39.1　样式 [data-ui-corners=soft]
39.24　变量 --ui-radius-small　4px
39.46　变量 --ui-radius-control　7px
39.70　变量 --ui-radius-menu　9px
39.91　变量 --ui-radius　12px
40.1　样式 :where(button,input,textarea,select)
41.1　样式 :where(button,textarea)
42.1　样式 :where(button,[role=button],summary,a[href],input,textarea,select,[tabindex]):focus-visible
43.1　样式 :where(button):disabled
44.1　样式 body :is(button,input,textarea,select)[aria-busy=true]
46.1　样式 body button.ui-icon-button
47.1　样式 body button.ui-icon-button>svg
48.1　样式 body button.ui-icon-button:hover:not(:disabled,[aria-disabled=true])
49.1　样式 body button.ui-icon-button:active:not(:disabled,[aria-disabled=true])
50.1　样式 body button.ui-icon-button:is(:disabled,[aria-disabled=true])
51.1　样式 body button.ui-icon-button:is(:disabled,[aria-disabled=true]):not([aria-busy=true])
52.1　样式 [hidden]
54.1　样式 body button.ui-rail-button
55.1　样式 body button.ui-rail-button .ui-rail-icon
56.1　样式 body button.ui-rail-button .ui-rail-icon svg
57.1　样式 body button.ui-rail-button .ui-rail-label
58.1　样式 body button.ui-rail-button:is([aria-current=page],[aria-selected=true])
59.1　样式 body button.ui-rail-button:is([aria-current=page],[aria-selected=true]) .ui-rail-icon
60.1　样式 body button.ui-rail-button:hover:not(:disabled,[aria-disabled=true]) .ui-rail-icon
61.1　样式 body button.ui-rail-button:active:not(:disabled,[aria-disabled=true]) .ui-rail-icon
62.1　样式 body button.ui-rail-button:focus-visible
63.1　样式 body button.ui-rail-button:focus-visible .ui-rail-icon
64.1　样式 body button.ui-rail-button:is(:disabled,[aria-disabled=true])
66.1　样式 :root
66.9　变量 --ui-control-edge　color-mix(in srgb,var(--ui-text) 42%,transparent)
66.78　变量 --ui-control-edge-active　color-mix(in srgb,var(--ui-text) 80%,transparent)
66.154　变量 --ui-control-fill　color-mix(in srgb,var(--ui-text) 3%,transparent)
66.222　变量 --ui-control-hover　color-mix(in srgb,var(--ui-text) 8%,transparent)
66.291　变量 --ui-control-active　color-mix(in srgb,var(--ui-text) 14%,transparent)
67.1　样式 body :is(button.ui-outline,input.ui-outline,button.pill:not(.primary),button.sv-add,button.panel-more,.panel-notice button,.link-back,.channel-mode button,.link-guide-actions button)
68.1　样式 body :is(button.ui-outline,button.pill:not(.primary),button.sv-add,button.panel-more,.panel-notice button,.link-back,.channel-mode button,.link-guide-actions button):hover:not(:disabled,[aria-disabled=tr…
69.1　样式 body :is(button.ui-outline,.channel-mode button):is([aria-selected=true],[aria-current=page],[aria-checked=true])
70.1　样式 body :is(button.ui-outline,button.pill:not(.primary),button.sv-add,button.panel-more,.panel-notice button,.link-back,.channel-mode button,.link-guide-actions button):active:not(:disabled,[aria-disabled=t…
71.1　样式 body :is(.ui-outline,button.pill:not(.primary),button.sv-add,button.panel-more,.panel-notice button,.link-back,.channel-mode button,.link-guide-actions button):is(:disabled,[aria-disabled=true])
72.1　样式 body :is(.ui-outline,button.pill:not(.primary),button.sv-add,button.panel-more,.panel-notice button,.link-back,.channel-mode button,.link-guide-actions button):is(:disabled,[aria-disabled=true]):not([ari…
73.1　样式 body input.ui-outline:is([aria-invalid=true],:user-invalid)
74.1　样式 body .ui-pages
75.1　样式 body .ui-page-numbers
76.1　样式 body .ui-page-numbers[data-pending=true]
79.1　样式 body .ui-pages button.ui-page-number
80.1　样式 body .ui-pages button.ui-page-number[aria-current=page]
81.1　样式 body .ui-pages input.ui-outline[type=number]
82.1　样式 body .ui-pages button.ui-page-number:is([aria-current=page],:hover:not(:disabled,[aria-disabled=true]))
83.1　样式 body .ui-pages button.ui-page-number[aria-disabled=true]
84.1　样式 body .channel-mode
87.1　样式 body:is([data-visible=false],[data-ui-hidden=true]), body:is([data-visible=false],[data-ui-hidden=true]) *, body:is([data-visible=false],[data-ui-hidden=true]) *::before, body:is([data-visible=false],[da…
92.1　样式 body.reduce-motion *,body.reduce-motion *::before,body.reduce-motion *::after,body.reduce-motion *::backdrop
93.1　条件或定义 @media(prefers-reduced-motion:reduce)
93.41　样式 *,*::before,*::after,*::backdrop
95.1　样式 ::selection
96.1　样式 :where(input,textarea,[contenteditable])
97.1　样式 ::-webkit-scrollbar
98.1　样式 ::-webkit-scrollbar-thumb
99.1　样式 ::-webkit-scrollbar-thumb:hover
100.1　样式 ::-webkit-scrollbar-track,::-webkit-scrollbar-corner
101.1　样式 :where(input[type=checkbox],input[type=radio])
102.1　样式 :where(input[type=checkbox])
103.1　样式 :where(input[type=radio])
104.1　样式 :where(input[type=checkbox],input[type=radio]):hover:not(:disabled,:checked)
105.1　样式 :where(input[type=checkbox],input[type=radio]):active:not(:disabled)
106.1　样式 :where(input[type=checkbox],input[type=radio]):disabled
107.1　样式 :where(input[type=checkbox],input[type=radio])[aria-invalid=true]
108.1　样式 :where(input[type=checkbox]:checked)
109.1　样式 :where(input[type=radio]:checked)
110.1　样式 input[type=search]::-webkit-search-cancel-button,input[type=search]::-webkit-search-decoration
111.1　样式 input::-webkit-outer-spin-button,input::-webkit-inner-spin-button
112.1　样式 input:-webkit-autofill,input:-webkit-autofill:focus
113.1　样式 .glass-color
114.1　样式 .glass-color:hover:not(:disabled)
115.1　样式 .glass-color:active:not(:disabled)
116.1　样式 .glass-color:disabled
117.1　样式 .glass-color.glass-color-dropdown
118.1　样式 .glass-color-dropdown .glass-color-dot
119.1　样式 .glass-color-dropdown .glass-select-value
120.1　样式 .glass-color-panel
121.1　条件或定义 @keyframes glass-color-in
121.29　样式 from
121.77　样式 to
122.1　样式 .glass-color-hue
123.1　样式 .glass-color-hue::-webkit-slider-thumb
124.1　样式 .glass-color-presets
125.1　样式 .glass-color-channel
126.1　样式 .glass-color-channel input
127.1　样式 .glass-color-presets button[aria-pressed=true]
128.1　样式 .glass-color-presets button
129.1　样式 .glass-color-panel input[type=text]
130.1　样式 .glass-color-panel input[type=text]:focus
131.1　样式 .glass-color-panel input[type=text][aria-invalid=true]
132.1　样式 .glass-color-error
134.1　样式 summary
135.1　样式 summary::-webkit-details-marker
136.1　样式 :is(.conversation-tool,.raw-receipt,.collaboration-row,.settings-area) > summary::before,.send-recovery summary::before,.group-original summary::before,.transcript-command::before
137.1　样式 :is(.conversation-tool,.raw-receipt,.collaboration-row,.settings-area)[open] > summary::before,.send-recovery details[open] > summary::before,.group-original[open] summary::before,details[open] > .transc…
140.1　样式 .ui-tip
141.1　样式 .ui-tip-native
142.1　样式 .ui-tip-facts
143.1　样式 .ui-tip-facts strong
144.1　样式 .ui-tip-facts span
145.1　样式 .ui-tip-rows
146.1　样式 .ui-tip-rows dt
147.1　样式 .ui-tip-rows dd
148.1　样式 .ui-tip-accessible
149.1　样式 .ui-tip.model-hover
150.1　样式 .ui-tip-native.model-hover
151.1　样式 .mh-head
152.1　样式 .mh-head strong
153.1　样式 .mh-head small
154.1　样式 .mh-text
155.1　样式 .mh-price
156.1　样式 .mh-price>div
157.1　样式 .mh-price span,.mh-unit
158.1　样式 .mh-price b
159.1　样式 .mh-unit
160.1　样式 .mh-note
161.1　样式 .mh-field
162.1　样式 .mh-field b
163.1　样式 .mh-price-none
164.1　样式 .mh-facts
165.1　样式 .mh-facts b
166.1　样式 .mh-caps
167.1　样式 .mh-cap
168.1　样式 .mh-cap[data-on=true]
169.1　样式 .mh-cap[data-on=false]
170.1　条件或定义 @keyframes ui-float-in
170.24　样式 from
170.66　样式 to
173.1　样式 body
174.2　变量 --ui-popup-glass　var(--glass-sheen),color-mix(in srgb,var(--ui-glass) 90%,var(--glass-tint))
175.2　变量 --ui-popup-filter　var(--glass-filter)
176.2　变量 --ui-popup-shadow　var(--glass-edge),var(--glass-shadow)
177.2　变量 --ui-popup-gap　10px
177.22　变量 --ui-popup-pad　6px
177.41　变量 --ui-popup-row　36px
178.2　变量 --ui-popup-hover　color-mix(in srgb,var(--ui-text) 9%,transparent)
179.2　变量 --ui-popup-pressed　color-mix(in srgb,var(--ui-text) 15%,transparent)
181.1　条件或定义 @media(prefers-reduced-transparency:reduce)
182.2　样式 body
182.7　变量 --ui-popup-glass　rgb(from var(--ui-glass) r g b / 1)
182.60　变量 --ui-popup-filter　none
184.1　样式 body :is(.ui-menu,.glass-select-list,.glass-color-panel,.module-dock-menu,.ui-popup)
189.1　样式 body :is(.ui-menu,.module-dock-menu)
190.1　样式 body :is(.ui-menu,.ui-popup)[popover]:not(:popover-open)
191.1　样式 body :is(.ui-menu,.ui-popup,.glass-select-list,.glass-color-panel)
194.1　样式 body .ui-menu-native
195.1　样式 :is(.ui-menu,.module-dock-menu) button
196.1　样式 :is(.ui-menu,.module-dock-menu) button:not(:disabled,[aria-disabled=true]):is(:hover,[aria-pressed=true],[aria-selected=true],[aria-checked=true]),.glass-select-option.active:not([aria-disabled=true])
197.1　样式 :is(.ui-menu,.module-dock-menu) button:active:not(:disabled,[aria-disabled=true])
198.1　样式 :is(.ui-menu,.module-dock-menu) button:is(:disabled,[aria-disabled=true])
199.1　样式 :is(.ui-menu,.ui-popup,.module-dock-menu) button:focus-visible,.glass-select-option:focus-visible
200.1　样式 body button.ui-menu-action
206.1　样式 body button.ui-menu-action>.ui-menu-icon
210.1　样式 body button.ui-menu-action>span
211.1　样式 body button.ui-menu-action[hidden]
212.1　样式 body button.ui-menu-action[aria-haspopup=menu]::after
214.1　样式 body button.ui-menu-action[data-destructive]
215.1　样式 body button.ui-menu-action:not(:disabled,[aria-disabled=true]):is(:hover,:focus-visible)
216.1　样式 body button.ui-menu-action:not(:disabled,[aria-disabled=true]):active
217.1　样式 body dialog:not(#onboarding)
218.1　样式 body dialog:not(#onboarding)[open]
219.1　样式 body dialog:not(#onboarding):not([open])
220.1　样式 body dialog:not(#onboarding)::backdrop
221.1　样式 body dialog:not(#onboarding)[open]::backdrop
222.1　样式 body dialog.ui-menu:not(#onboarding)
223.1　样式 body dialog.ui-menu:not(#onboarding)::backdrop
224.1　条件或定义 @starting-style
224.17　样式 body dialog:not(#onboarding)[open]
224.100　样式 body dialog:not(#onboarding)[open]::backdrop
226.1　条件或定义 @keyframes ui-topbar-in
226.25　样式 from
226.63　样式 to
227.1　样式 body .ui-topbar-menu
228.1　条件或定义 @media(prefers-reduced-transparency:reduce)
228.45　样式 :root
228.51　变量 --ui-topbar-surface　rgb(from var(--ui-glass) r g b / 1)
228.107　变量 --ui-topbar-filter　none
229.1　样式 body dialog.ui-topbar-menu:not(#onboarding)
230.1　样式 body dialog.ui-topbar-menu:not(#onboarding)[open]
231.1　条件或定义 @starting-style
231.17　样式 body dialog.ui-topbar-menu:not(#onboarding)[open]
232.1　样式 body .ui-topbar-menu .system-heading
233.1　样式 body .ui-topbar-menu :is(button,.system-title)
234.1　样式 .ui-native-dialog
235.1　样式 .ui-dialog-input
236.1　样式 .ui-dialog-input:is([aria-invalid=true],:user-invalid),.glass-color-panel input[type=text][aria-invalid=true]
237.1　样式 :is(.ui-dialog-input,input.ui-outline,.glass-select):is([aria-invalid=true],:user-invalid):focus-visible
238.1　样式 :is(.ui-dialog-actions,dialog .exit-actions,dialog .crop-actions)
239.1　样式 :is(.ui-dialog-actions,dialog .exit-actions,dialog .crop-actions) button
240.1　样式 :is(.ui-dialog-actions,dialog .exit-actions,dialog .crop-actions) button:hover:not(:disabled)
241.1　样式 :is(.ui-dialog-actions .ui-primary,dialog .exit-actions button:last-child,dialog .crop-actions button:last-child),:is(.ui-dialog-actions .ui-primary,dialog .exit-actions button:last-child,dialog .crop-ac…
242.1　样式 :is(.ui-dialog-actions,dialog .exit-actions,dialog .crop-actions) button:active:not(:disabled)
243.1　样式 :is(.ui-dialog-actions,dialog .exit-actions,dialog .crop-actions) button:disabled
246.1　样式 .ui-tip.program-preview
247.1　样式 .program-preview img
248.1　样式 .program-preview img[hidden]
250.1　样式 .ui-tip-native.program-preview
253.1　样式 body :where(#onboarding,.ui-range-fields) input[type=range]
254.1　样式 body :where(#onboarding,.ui-range-fields) input[type=range]:disabled
255.1　样式 body :where(#onboarding,.ui-range-fields) input[type=range]::-webkit-slider-runnable-track
256.1　样式 body :where(#onboarding,.ui-range-fields) input[type=range]::-webkit-slider-thumb
257.1　样式 body :where(#onboarding,.ui-range-fields) input[type=range]:enabled:hover::-webkit-slider-thumb,body :where(#onboarding,.ui-range-fields) input[type=range]:focus-visible::-webkit-slider-thumb
258.1　样式 body :where(#onboarding,.ui-range-fields) input[type=range]:enabled:active::-webkit-slider-thumb
259.1　样式 body :where(#onboarding,.ui-range-fields) input[type=range]:focus:not(:focus-visible)
260.1　样式 body :where(#onboarding) button
263.1　样式 body .ui-tabs
264.1　样式 body :is(.ui-tabs,.theme-sorts) button:not(.ui-outline)
265.1　样式 body :is(.ui-tabs,.theme-sorts) button:not(.ui-outline):is(:hover:not(:disabled,[aria-disabled=true]),[aria-selected=true])
266.1　样式 body :is(.ui-tabs,.theme-sorts) button:not(.ui-outline):active:not(:disabled,[aria-disabled=true])
267.1　样式 body :is(.ui-tabs,.theme-sorts) button:not(.ui-outline):is(:disabled,[aria-disabled=true])
268.1　样式 body :is(.ui-tabs,.theme-sorts) button:not(.ui-outline)::before,body :is(.ui-tabs,.theme-sorts) button:not(.ui-outline)::after
269.1　样式 body :is(.ui-tabs,.theme-sorts) button:not(.ui-outline)[data-dirty=true]
270.1　样式 body :is(.settings-actions,.settings-head-actions) > button:not(.ui-outline,.ui-page-number)
271.1　样式 body .settings-actions > button:not(.quiet,.secondary,.glass-pill,.text-button,.ui-outline,.ui-page-number)
272.1　样式 body :is(.settings-actions,.settings-head-actions) > button:is(:hover,:focus-visible):not(:disabled)
273.1　样式 body :is(.settings-actions,.settings-head-actions) > button:active:not(:disabled)
274.1　样式 body .settings-head-actions
275.1　样式 body .settings-head-actions svg
276.1　样式 body .media-choice
277.1　样式 body .media-choice button[aria-selected=true]
278.1　样式 body button.role-ring
279.1　样式 body button.role-ring:is(:hover,:focus-visible)
280.1　样式 body button.role-ring:active
283.1　条件或定义 @keyframes ui-control-spin
283.28　样式 to
286.1　样式 body .topbar
286.16　变量 --ui-control-icon-size　round(18px * var(--os-scale,1),2px)
286.76　变量 --ui-icon-stroke　2
287.1　样式 body .topbar :is(#desktop-dock button,.topbar-icon)>svg
288.1　样式 body .topbar :is(#desktop-dock button,.topbar-icon):focus-visible
289.1　样式 body .topbar :is(#desktop-dock button,.topbar-icon):active:not(:disabled)
290.1　样式 body .topbar .ui-topbar-trigger[aria-expanded=true]
293.1　样式 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source)
294.1　样式 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source)::after
295.1　样式 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source)[aria-expanded=true]::after
296.1　样式 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source):is(:hover,[aria-expanded=true]):not(:disabled,[aria-disabled=true])
297.1　样式 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source):focus-visible
298.1　样式 body :is(#onboarding,.ui-select-fields) button.glass-select:active:not(:disabled)
299.1　样式 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source):is(:disabled,[aria-disabled=true])
300.1　样式 body :is(#onboarding,.ui-select-fields) :is(button.glass-select,.media-source)[aria-busy=true], body :is(#onboarding,.ui-select-fields) button.glass-select[aria-busy=true]
302.1　样式 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source)[aria-invalid=true]
303.1　样式 body :is(#onboarding,.ui-select-fields) :is(.glass-select,.media-source)[aria-busy=true]::after
304.1　样式 body #onboarding .settings-head
305.1　样式 body #onboarding .settings-head h2
306.1　样式 .role-tabs
307.1　样式 body #onboarding .role-tab
307.28　变量 --eyra-avatar　36px
```

## ui-foundation.css

`核心/OS/Theme/official/default/ui-foundation.css`

产品与共享层 · 原登记实现 token.glass、ctrl.capsule-button、ctrl.round-icon、ctrl.switch、ctrl.dialog-input、fb.save-result、fb.busy-control · 直接引用 ui-foundation.css

```text
308.1　样式 body #onboarding .role-tab[aria-selected=true]
311.1　样式 body .ui-topbar-menu[popover]:not(#system-popover)
312.1　样式 body .ui-topbar-menu[popover]:not(#system-popover):popover-open
313.1　条件或定义 @starting-style
313.19　样式 body .ui-topbar-menu[popover]:not(#system-popover):popover-open
317.1　样式 body :is(button.ui-outline,input.ui-outline,button.ui-page-number,button.pill,.ui-rail-icon,.glass-select,.glass-select-list,.ui-menu,.ui-topbar-menu,.ui-tip,.ui-feedback)
318.1　样式 body .ui-page-numbers
320.1　样式 body .ui-feedback
321.1　样式 body .ui-feedback-heading
322.1　样式 body .ui-feedback-body,body .ui-feedback-content
323.1　样式 body .ui-feedback-heading > .ui-feedback-content
324.1　样式 body .ui-feedback-message
325.1　样式 body .ui-feedback-details
326.1　样式 body .ui-feedback-details > summary
327.1　样式 body .ui-feedback-details > summary:focus-visible
328.1　样式 body .ui-feedback-diagnostic
329.1　样式 body .ui-feedback-close
331.1　样式 :root
332.2　变量 --s-glass-face　linear-gradient(128deg,rgb(204 241 246 / .07),transparent 46%,rgb(123 183 200 / .035)),rgb(17 35 45 / .22)
333.2　变量 --s-glass-edge　inset 0 0 0 1px rgb(195 228 237 / .16)
334.2　变量 --s-glass-popup　linear-gradient(140deg,rgb(194 230 237 / .075),transparent 58%),rgb(21 36 45 / .94)
335.2　变量 --s-glass-depth　0 3px 12px -11px rgb(0 17 25 / .32)
338.1　样式 body :is(.settings-head,.panel-head,.page-head,header) .ui-tabs
341.1　样式 body :is(.settings-head,.panel-head,.page-head,header) .ui-tabs button:not(.ui-icon-button), body #onboarding .settings-head :is(.ui-tabs,.settings-head-actions) button:not(.ui-icon-button)
350.1　样式 body #onboarding .settings-head :is(.ui-tabs,.settings-head-actions) button:not(.ui-icon-button), body :is(.settings-head,.panel-head,.page-head,header) .ui-tabs button:not(.ui-icon-button)
352.2　样式 &:hover:not(:disabled,[aria-disabled=true])
353.2　样式 &[aria-selected=true]
354.2　样式 &:active:not(:disabled,[aria-disabled=true])
355.2　样式 &:is(:disabled,[aria-disabled=true])
356.2　样式 &:focus-visible
359.1　样式 .glass-select-native
360.1　样式 .glass-select-value
361.1　样式 .glass-select-list
362.1　样式 .glass-select-list.shown
363.1　样式 .glass-select-option
364.1　样式 .glass-select-option:is(:hover,.active):not([aria-disabled=true])
365.1　样式 .glass-select-option:active:not([aria-disabled=true])
366.1　样式 .glass-select-option[aria-selected=true]
367.1　样式 .glass-select-option[aria-disabled=true]
368.1　样式 .glass-select-option[hidden]
369.1　样式 body :is(#onboarding,.ui-control-sample) .key-switch
370.1　样式 body :is(#onboarding,.ui-control-sample) .key-switch:hover:not(:disabled,[aria-disabled=true])
371.1　样式 body :is(#onboarding,.ui-control-sample) .key-switch:active:not(:disabled,[aria-disabled=true])
372.1　样式 body :is(#onboarding,.ui-control-sample) .key-switch:is(:disabled,[aria-disabled=true])
373.1　样式 body :is(#onboarding,.ui-control-sample) .key-switch-knob
374.1　样式 body :is(#onboarding,.ui-control-sample) .key-switch[aria-checked=true]
375.1　样式 body :is(#onboarding,.ui-control-sample) .key-switch[aria-checked=true] .key-switch-knob
376.1　样式 body :is(#onboarding,.ui-control-sample,.settings-actions) .settings-save[data-saved=true]
377.1　样式 body :is(#onboarding,.ui-control-sample,.settings-actions) .settings-save[data-saved=true]::before
378.1　样式 body :is(#onboarding,.ui-control-sample,.settings-actions) .settings-save:is([data-saved=saving],[aria-busy=true])
379.1　样式 body :is(#onboarding,.ui-control-sample,.settings-actions) .settings-save[data-saved=false]
380.1　条件或定义 @keyframes save-pulse
380.25　样式 0%
380.81　样式 45%
380.101　样式 100%
381.1　条件或定义 @keyframes save-shake
381.25　样式 25%
381.51　样式 75%
382.1　样式 body .glass-select-option[aria-selected=true]
385.1　条件或定义 @media(prefers-reduced-motion:no-preference)
386.2　样式 body:not(.reduce-motion):not(.settings-extension) #view-content>.workspace-view:not([hidden]), body:not(.reduce-motion) #onboarding #settings-body>[role=tabpanel]:not([hidden])
391.1　条件或定义 @keyframes ui-page-arrive
391.28　样式 from
391.47　样式 to
392.1　样式 body :where(button,dialog[open],.ui-dialog,.ui-menu)
393.1　样式 body button:focus-visible
394.1　样式 .ui-tip.program-preview[data-topbar-tip]
398.1　样式 body :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast)
409.1　样式 body :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast):empty
410.1　样式 body :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast).away
413.1　样式 body :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast):not(:empty):not([hidden]):not(.away)
416.1　条件或定义 @keyframes ui-caption-in
417.2　样式 from
418.2　样式 to
420.1　样式 body:is(.reduce-motion,[data-visible=false]) :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast)
423.1　条件或定义 @media (prefers-reduced-motion:reduce)
424.2　样式 body :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast)
428.1　条件或定义 @media (forced-colors:active)
429.2　样式 body :is(.ui-transient,#board #activity,#toast.ui-feedback,#notice[role=status],.app-notice,.ops-toast)
```

## window-theme.css

`核心/OS/Theme/official/default/window-theme.css`

产品与共享层 · 原登记消费 box.topbar-glass · 直接引用 window-theme.css

```text
13.1　条件或定义 @property --space-background
14.1　样式 html:has(body.has-space-background)
15.1　样式 html:has(body.settings-extension[data-placement=attached])
16.1　样式 body.has-space-background
17.1　样式 :is(body,.space-background-surface).has-space-background::before
19.2　变量 --space-mask　rgb(8 9 11 / var(--space-veil,0))
23.1　样式 body.settings-extension[data-placement=attached]::before,body.settings-extension[data-placement=attached]::after
24.1　样式 body.settings-extension[data-placement=attached]
```

## appearance.mjs

`核心/OS/Theme/runtime/appearance.mjs`

产品与共享层 · 原清单未列入 · 直接引用 appearance.mjs

```text
32.12　创建或交互 doc.getElementById　'aieyra-resource-theme'
32.117　创建或交互 doc.createElement　'style'
32.144　动态状态 theme.id　'aieyra-resource-theme'
36.11　创建或交互 doc.getElementById　'aieyra-user-text'
48.17　创建或交互 doc.createElement　'style'
48.44　动态状态 node.id　'aieyra-user-text'
66.64　创建或交互 root.style.setProperty　 --os-${region}-${key}
70.19　创建或交互 root.style.setProperty　'--os-tools-font'
72.2　创建或交互 doc.documentElement.style.setProperty　'--scale'
73.2　创建或交互 root.style.setProperty　'--scale'
74.2　创建或交互 root.style.setProperty　'--os-scale'
75.2　动态状态 root.dataset.uiScale　scaleId
76.2　动态状态 root.dataset.uiCorners　'standard'
77.2　创建或交互 root.style.setProperty　'--os-first-indent'
79.2　动态状态 root.dataset.osAppearance　'true'
84.2　动态状态 root.dataset.thoughtAnimation　settings.thinking_animation||'flow'
85.2　动态状态 root.dataset.statusAnimation　settings.status_animation||'fade'
86.2　动态状态 root.dataset.nameAnimation　settings.name_animation||'trace'
87.2　动态状态 root.dataset.workAnimation　settings.work_animation||'signal'
88.2　动态状态 root.dataset.spreadAnimation　settings.spread_animation||'ripple'
89.2　动态状态 root.dataset.innerAnimation　settings.inner_animation==='profile'?'pulse':settings.inner_animation||'pulse'
101.66　创建或交互 root.classList.contains　'reduce-motion'
157.15　创建或交互 root.querySelectorAll　selector
174.61　创建或交互 root.querySelector　'[data-name-animation="relay"]'
198.2　创建或交互 doc.addEventListener　'visibilitychange'
199.2　创建或交互 preference?.addEventListener　'change'
200.2　创建或交互 win.addEventListener　'pagehide'
218.66　创建或交互 root.classList.contains　'reduce-motion'
252.23　创建或交互 target.querySelectorAll　selector
259.156　创建或交互 added.querySelectorAll　selector
263.20　创建或交互 root.querySelectorAll　selector
266.2　创建或交互 doc.addEventListener　'visibilitychange'
266.53　创建或交互 preference?.addEventListener　'change'
267.2　创建或交互 win?.addEventListener　'pagehide'
```

## control-geometry.mjs

`核心/OS/Theme/runtime/control-geometry.mjs`

产品与共享层 · 原清单未列入 · 直接引用 motion.mjs、browser-shell.html

```text
20.3　创建或交互 doc.documentElement.style.setProperty　'--ui-hairline'
21.56　创建或交互 media?.addEventListener　'change'
24.27　创建或交互 win.addEventListener　'resize'
24.65　创建或交互 win.addEventListener　'pagehide'
```

## copy-feedback.mjs

`核心/OS/Theme/runtime/copy-feedback.mjs`

产品与共享层 · 原清单未列入

```text
15.53　动态状态 button.innerHTML　original
15.189　创建或交互 button.setAttribute　name
16.2　动态状态 button.innerHTML　'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" …
16.20　标记 svg
16.165　标记 path
16.199　动态状态 button.dataset.copied　'true'
16.228　创建或交互 button.setAttribute　'aria-label'
16.300　创建或交互 button.setAttribute　'data-tip'
17.70　创建或交互 button.ownerDocument.body.classList.contains　'reduce-motion'
17.132　创建或交互 button.querySelector　'svg'
```

## layout.mjs

`核心/OS/Theme/runtime/layout.mjs`

产品与共享层 · 原清单未列入 · 直接引用 attachments.mjs、chat-column.mjs、image-viewer.mjs、stage.mjs、tool-digest.mjs 等 11 处

```text
28.17　创建或交互 doc.querySelectorAll　'*'
54.40　创建或交互 doc.createElement　n.tag||'div'
55.29　动态状态 element.dataset.themeNode　id
56.14　创建或交互 element.setAttribute　'aria-label'
61.14　创建或交互 doc.createElement　b.kind==='renderers'&&catalog.renderers[b.surface]?.inline?'span':'div'
61.181　动态状态 frame.style.display　'contents'
98.23　创建或交互 doc.createElement　'style'
98.50　动态状态 s.style.id　'aieyra-layout-theme'
98.109　动态状态 s.style.textContent　'@layer aieyra-user, aieyra-theme;@layer aieyra-theme{'+css.join('\n')+'}'
148.53　创建或交互 doc.querySelector　spec.requires
149.15　创建或交互 doc.querySelector　spec.root
149.112　创建或交互 root?.querySelector　v
154.26　动态状态 doc.body.dataset.layoutTheme　definition?(selection.id||'custom'):'default'
156.180　动态状态 doc.body.dataset.layoutTheme　'default'
```

## markdown.mjs

`核心/OS/Theme/runtime/markdown.mjs`

产品与共享层 · 原清单未列入 · 直接引用 map.mjs、markdown.mjs

```text
13.39　创建或交互 root.setAttribute　'data-content-schema'
14.34　界面构造 element　element(doc,'div')
14.53　动态状态 root.style.display　'contents'
15.44　创建或交互 doc.createElement　name
49.35　创建或交互 doc.createTextNode　src.slice(last,match.index)
60.12　创建或交互 doc.createElement　'span'
61.4　动态状态 s.className　cls
65.16　创建或交互 doc.createTextNode　full
69.33　创建或交互 doc.createTextNode　src.slice(last)
74.26　创建或交互 doc.createTextNode　text
80.15　创建或交互 doc.createTextNode　text.slice(start,match.index)
81.20　界面构造 element　element(doc,'code',match[2].replace(/\n/g,' '))
82.37　界面构造 element　element(doc,'span',match[3]||'图片')
83.61　界面构造 element　element(doc,'a')
83.102　界面构造 element　element(doc,'span')
84.26　界面构造 element　element(doc,'mark')
84.46　动态状态 node.className　'md-mark'
86.27　界面构造 element　element(doc,'em')
87.13　创建或交互 doc.createTextNode　match[13]
90.14　创建或交互 doc.createTextNode　text.slice(start)
97.26　界面构造 element　element(doc,'p',lines.join('\n'))
114.14　界面构造 element　element(doc,'pre')
114.38　界面构造 element　element(doc,'code')
115.12　动态状态 code.dataset.lang　lang.toLowerCase()
118.15　界面构造 element　element(doc,'div')
118.34　动态状态 wrap.className　'md-code-block'
119.18　界面构造 element　element(doc,'span',lang||'代码')
119.49　动态状态 caption.className　'markdown-code-caption'
126.99　界面构造 element　element(doc,'hr')
129.15　界面构造 element　element(doc,'blockquote')
134.5　动态状态 node.dataset.callout　kind
135.15　界面构造 element　element(doc,'span',labelMap[kind]||callout[1])
135.62　动态状态 tag.className　'md-callout-tag'
143.15　界面构造 element　element(doc,'div')
143.40　界面构造 element　element(doc,'table')
143.66　界面构造 element　element(doc,'thead')
143.90　界面构造 element　element(doc,'tr')
143.113　界面构造 element　element(doc,'tbody')
143.134　动态状态 wrap.className　'markdown-table'
145.47　界面构造 element　element(doc,'th')
145.123　动态状态 th.style.textAlign　colAligns[idx]
148.15　界面构造 element　element(doc,'tr')
149.54　界面构造 element　element(doc,'td')
149.115　动态状态 td.style.textAlign　colAligns[idx]
157.32　界面构造 element　element(doc,'li')
158.76　界面构造 element　element(doc,'span',task[1]===' '?'☐':'☑')
158.118　动态状态 box.className　'task-mark'
158.144　创建或交互 box.setAttribute　'aria-label'
158.235　动态状态 li.className　'task-item'
164.11　界面构造 element　element(doc,'p')
164.87　创建或交互 p.classList.add　'cjk-paragraph'
184.84　创建或交互 current.setAttribute　attr.name
196.15　创建或交互 root.classList.add　'markdown'
202.13　界面构造 element　element(doc,'div')
```

## media.mjs

`核心/OS/Theme/runtime/media.mjs`

产品与共享层 · 原清单未列入 · 直接引用 attachments.mjs、chat-attachment-viewer.mjs、conversation.mjs、app.mjs

```text
16.35　创建或交互 doc.createElement　'dialog'
16.63　动态状态 viewer.className　'media-viewer'
16.95　创建或交互 viewer.setAttribute　'aria-label'
17.2　动态状态 viewer.innerHTML　'<header class="media-heading"><strong class="media-title"></strong><button type="button" class="media-close" aria-label="关闭音视频…
17.20　标记 header.media-heading
17.50　标记 strong.media-title
17.87　标记 button.media-close　关闭音视频预览 · button
17.169　标记 div.media-content
17.196　标记 p.media-status　status
17.244　标记 footer.media-controls
17.275　标记 button.media-play　button
17.327　标记 input.media-seek　播放位置 · range
17.421　标记 output.media-time
17.468　标记 button.media-mute　button
18.2　动态状态 viewer.dataset.contentSchema　'aieyra.content.media/1'
19.20　创建或交互 viewer.querySelector　selector
24.3　动态状态 play.disabled　mute.disabled=!ready
24.17　动态状态 mute.disabled　!ready
24.38　动态状态 seek.disabled　!ready||!Number.isFinite(media.duration)||media.duration<=0
25.93　创建或交互 mute.setAttribute　'aria-pressed'
36.58　创建或交互 status.replaceChildren
41.12　动态状态 viewer.dataset.mediaKind　'error'
41.84　创建或交互 doc.createElement　'button'
41.132　动态状态 retry.className　'media-retry'
41.185　动态状态 retry.onclick　()=>load()
44.30　动态状态 viewer.dataset.mediaKind　'pending'
50.71　创建或交互 doc.createElement　kind
50.108　动态状态 viewer.dataset.mediaKind　kind
50.138　动态状态 player.className　'media-player'
50.220　创建或交互 player.setAttribute　'aria-label'
53.110　创建或交互 player.addEventListener　event
54.4　创建或交互 player.addEventListener　'play'
55.4　创建或交互 player.addEventListener　'error'
61.177　创建或交互 viewer.showModal
64.2　动态状态 play.onclick　async()=>{const player=media,own=epoch;if(!player)return;if(!player.paused){pause();return;}try{await player.play();}catch(erro…
65.2　动态状态 seek.oninput　()=>{if(media&&!seek.disabled)media.currentTime=Number(seek.value);paint();}
66.2　动态状态 mute.onclick　()=>{if(media)media.muted=!media.muted;paint();}
67.2　动态状态 $('.media-close').onclick　close
68.2　创建或交互 viewer.addEventListener　'cancel'
69.2　创建或交互 viewer.addEventListener　'close'
70.48　创建或交互 doc.addEventListener　'visibilitychange'
73.2　创建或交互 win.addEventListener　'pagehide'
```

## program-toolbar.css

`核心/OS/Theme/runtime/program-toolbar.css`

产品与共享层 · 原清单未列入

```text
11.1　样式 :root
12.2　变量 --program-toolbar-height　44px
13.2　变量 --program-toolbar-ink　var(--ui-text,#eef0f2)
14.2　变量 --program-toolbar-muted　var(--ui-text-2,#bdc5cc)
15.2　变量 --program-toolbar-selection　var(--ui-control-hover,#ffffff1a)
17.1　样式 .os-program-toolbar
22.1　样式 .module-command-bar.os-program-toolbar
23.1　样式 .module-command-bar strong
24.1　样式 .module-command-bar .program-context
25.1　样式 .module-command-bar button
26.1　样式 #rail.module-command-bar .ui-rail-button
30.1　条件或定义 @layer program-chrome
31.2　样式 [data-program-row]
54.2　样式 [data-program-title]
60.2　样式 [data-program-actions]:not([hidden])
65.2　样式 [data-program-action]:not([hidden])
76.2　样式 [data-program-action]:hover:not(:disabled)
76.46　变量 --program-action-fill　var(--program-toolbar-selection)
76.101　变量 --program-action-ink　var(--program-toolbar-ink)
77.2　样式 [data-program-action]:is([aria-selected=true],[aria-current=page],[aria-pressed=true],[aria-expanded=true])
78.3　变量 --program-action-fill　var(--program-toolbar-selection)
79.3　变量 --program-action-ink　var(--program-toolbar-ink)
81.2　样式 [data-program-action]:focus-visible
82.2　样式 [data-program-action]:disabled
83.2　样式 [data-program-action] svg
84.2　样式 [data-program-action] span:not([hidden])
85.2　样式 [data-program-action] :is(i,.ui-rail-icon)
86.2　样式 [data-program-action] .ui-rail-label
87.2　样式 [data-program-row] [hidden]
88.2　条件或定义 @media (max-width:560px)
89.3　样式 [data-program-row]
90.3　样式 [data-program-title]
```

## program-toolbar.mjs

`核心/OS/Theme/runtime/program-toolbar.mjs`

产品与共享层 · 原清单未列入

```text
17.21　创建或交互 doc.querySelector　'link[data-program-toolbar-style]'
18.17　创建或交互 doc.createElement　'link'
21.3　动态状态 style.dataset.programToolbarStyle　''
24.2　创建或交互 bar.classList.add　'os-program-toolbar'
25.2　创建或交互 row.setAttribute　'data-program-row'
27.3　创建或交互 row.querySelector(title)?.setAttribute　'data-program-title'
27.3　创建或交互 row.querySelector　title
28.24　创建或交互 row.querySelectorAll　actions
28.55　创建或交互 button.setAttribute　'data-program-action'
29.35　创建或交互 row.querySelectorAll　groups
29.65　创建或交互 group.setAttribute　'data-program-actions'
46.2　创建或交互 win.addEventListener　'pagehide'
```

## sounds.mjs

`核心/OS/Theme/runtime/sounds.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
20.55　动态状态 old.onended　null
20.72　动态状态 old.onerror　null
33.53　动态状态 audio.onended　finish
33.74　动态状态 audio.onerror　finish
73.2　创建或交互 doc.addEventListener　'visibilitychange'
75.2　创建或交互 doc.defaultView?.addEventListener　'pagehide'
```

## thinking.mjs

`核心/OS/Theme/runtime/thinking.mjs`

产品与共享层 · 原清单未列入 · 直接引用 thought-view.mjs

```text
57.39　创建或交互 doc.createElement　tag
57.62　动态状态 n.className　cls
72.48　创建或交互 node.replaceChildren　root
77.3　动态状态 titleBox.hidden　!title
81.4　创建或交互 titleBox.replaceChildren
83.14　界面构造 make　make('tv-title','span')
85.51　创建或交互 titleBox.replaceChildren　next
87.4　创建或交互 o.classList.add　'out'
90.4　创建或交互 o.addEventListener　'animationend'
93.3　创建或交互 next.classList.add　'in'
108.4　创建或交互 text.replaceChildren
109.24　界面构造 make　make(reduced()?'':'tv-new','span')
114.29　创建或交互 doc.createTextNode　added
127.28　创建或交互 doc.createTextNode　added
129.15　界面构造 make　make('tv-new','span')
148.4　创建或交互 span.addEventListener　'animationend'
151.42　创建或交互 doc.createTextNode　finalText
```
