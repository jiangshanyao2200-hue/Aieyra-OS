# 界面 · 旧原型

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## controls.mjs

`中枢/库/controls.mjs`

旧原型 · 原清单未列入 · 直接引用 conversation.mjs、media.mjs、desktop.mjs、home.mjs、inbox.mjs 等 6 处

```text
4.16　创建或交互 document.createElement　tag
5.18　动态状态 node.className　className
12.15　创建或交互 document.createElementNS　'svg'
13.3　创建或交互 svg.setAttribute　'viewBox'
14.3　创建或交互 svg.setAttribute　'aria-hidden'
16.18　创建或交互 document.createElementNS　tag
17.56　创建或交互 node.setAttribute　key
24.16　创建或交互 el　'button'
26.11　动态状态 node.id　id
27.15　创建或交互 icon　glyph
33.3　创建或交互 node.setAttribute　'aria-label'
34.12　动态状态 node.dataset.tip　label
38.16　创建或交互 el　'button'
40.26　创建或交互 icon　glyph
41.15　创建或交互 el　'span'
46.3　创建或交互 root.setAttribute　'role'
47.17　创建或交互 root.setAttribute　'aria-orientation'
50.5　动态状态 tab.id　root.id + '-' + key
51.5　创建或交互 tab.setAttribute　'role'
52.5　创建或交互 tab.setAttribute　'aria-controls'
53.5　动态状态 tab.onclick　() => select(key)
61.7　创建或交互 tab.setAttribute　'aria-selected'
62.7　动态状态 tab.tabIndex　current ? 0 : -1
70.3　创建或交互 root.addEventListener　'keydown'
82.16　创建或交互 el　'label'
83.15　创建或交互 el　'span'
88.17　创建或交互 el　'input'
90.3　创建或交互 input.setAttribute　'aria-label'
91.19　创建或交互 el　'input'
93.3　创建或交互 numeric.setAttribute　'aria-label'
94.16　创建或交互 el　'div'
95.20　创建或交互 el　'div'
96.18　创建或交互 el　'span'
97.18　创建或交互 el　'span'
98.3　创建或交互 suffix.setAttribute　'aria-hidden'
101.15　创建或交互 el　'span'
105.5　创建或交互 input.style.setProperty　'--fill'
107.3　动态状态 input.oninput　() => { set(input.valueAsNumber); change?.(input.valueAsNumber); }
108.3　动态状态 numeric.onchange　() => { const value = numeric.valueAsNumber; set(Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : input.valueAsNu…
117.18　创建或交互 el　'dialog'
117.60　创建或交互 el　'h2'
118.18　创建或交互 el　'header'
118.62　创建或交互 el　'div'
120.3　创建或交互 dialog.setAttribute　'aria-label'
121.3　动态状态 close.onclick　() => dialog.close()
130.3　动态状态 dialog.onpointerdown　event => { outside = outsideBounds(event); }
131.3　动态状态 dialog.onclick　event => { if (outside && outsideBounds(event)) dialog.close(); outside = false; }
132.3　动态状态 dialog.onclose　() => { const active = document.activeElement; dialog.remove(); if (returnFocus && opener?.isConnected && opener.checkVisibilit…
138.83　创建或交互 dialog.showModal
147.3　动态状态 layer.style.maxHeight　Math.max(36, below ? down : up) + 'px'
148.3　动态状态 layer.style.left　left + 'px'
149.3　动态状态 layer.style.top　(below ? r.bottom + gap : Math.max(edge, r.top - gap - Math.min(up, box.height))) + 'px'
153.16　创建或交互 el　'div'
154.3　动态状态 list.id　trigger.id + '-menu'
156.3　创建或交互 list.setAttribute　'role'
157.3　创建或交互 list.setAttribute　'aria-label'
158.3　创建或交互 trigger.setAttribute　'aria-controls'
159.3　创建或交互 trigger.setAttribute　'aria-haspopup'
160.3　创建或交互 trigger.setAttribute　'aria-expanded'
164.29　创建或交互 list.querySelectorAll　'button'
165.3　创建或交互 list.addEventListener　'toggle'
165.41　创建或交互 trigger.setAttribute　'aria-expanded'
166.3　创建或交互 list.addEventListener　'keydown'
174.3　创建或交互 window.addEventListener　'resize'
179.7　动态状态 list.style.maxHeight　''
180.7　创建或交互 list.replaceChildren　...items.map(({ label, glyph, content, choose }) => { const item = actionButton(label, { glyph }); item.setAttribute('role', 'm…
182.9　创建或交互 item.setAttribute　'role'
184.9　动态状态 item.onclick　() => { hide(); trigger.focus({ preventScroll: true }); choose(); }
195.17　创建或交互 el　'div'
197.3　创建或交互 layer.setAttribute　'aria-hidden'
213.7　动态状态 layer.style.maxHeight　''
217.3　创建或交互 document.addEventListener　'pointerover'
220.3　创建或交互 document.addEventListener　'pointerout'
223.3　创建或交互 document.addEventListener　'focusin'
224.3　创建或交互 document.addEventListener　'focusout'
225.3　创建或交互 document.addEventListener　'pointerdown'
226.3　创建或交互 document.addEventListener　'keydown'
227.3　创建或交互 window.addEventListener　'blur'
228.3　创建或交互 window.addEventListener　'resize'
229.3　创建或交互 document.addEventListener　'scroll'
```

## conversation.mjs

`中枢/库/conversation.mjs`

旧原型 · 原清单未列入 · 直接引用 home.mjs、settings.mjs

```text
7.15　创建或交互 el　'article'
8.3　动态状态 row.dataset.author　author
9.27　创建或交互 el　'span'
10.18　创建或交互 el　'div'
11.19　创建或交互 el　'header'
12.18　创建或交互 el　'strong'
14.18　创建或交互 el　'time'
20.18　创建或交互 el　'div'
34.17　创建或交互 document.createTextNode　text.slice(start, token.index)
35.31　创建或交互 el　'code'
36.36　创建或交互 document.createTextNode　token[3] ? token[4] : token[4] + ' (' + token[5] + ')'
37.22　创建或交互 el　token[6] ? 'strong' : 'em'
40.15　创建或交互 document.createTextNode　text.slice(start)
60.19　创建或交互 el　'pre'
61.18　创建或交互 el　'code'
64.21　创建或交互 el　'h' + Math.min(6, heading[1].length + 2)
68.21　创建或交互 el　'div'
68.54　创建或交互 el　'table'
70.53　创建或交互 el　'th'
77.20　创建或交互 el　listRule === ordered ? 'ol' : 'ul'
80.20　创建或交互 el　'li'
87.21　创建或交互 el　'blockquote'
91.20　创建或交互 el　'p'
```

## identity.css

`中枢/库/identity.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
13.1　样式 .role-ring
14.1　样式 .role-ring .role-face
15.1　样式 .role-ring .role-face
16.1　样式 body #onboarding #avatar-eyra.halo-surface
18.1　样式 body #onboarding #avatar-eyra.halo-surface img
19.1　样式 body #onboarding #avatar-eyra.halo-surface img
```

## instrument.css

`中枢/库/instrument.css`

旧原型 · 原清单未列入 · 直接引用 identity.css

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
65.1　样式 body .halo-surface .halo-edge
66.1　样式 .halo-surface::before,.halo-surface::after
67.1　样式 .halo-surface::before
68.1　样式 .halo-surface::after
69.1　样式 .halo-surface:not([data-state=idle])
69.40　变量 --pulse　1.25s
70.1　样式 .halo-surface .halo-flow
71.1　样式 .halo-surface[data-state=idle] .halo-flow
72.1　样式 .halo-surface[data-state=idle] .halo-edge
73.1　样式 .halo-surface[data-state=waiting_user]
73.42　变量 --eyra-light　var(--ui-warn,#e0c37f)
73.78　变量 --pulse　1.8s
74.1　样式 .halo-surface:is([data-state=error],[data-state=offline])
74.61　变量 --eyra-light　var(--ui-error,#e6b4ac)
75.1　样式 .halo-surface:is([data-state=queued],[data-state=confirming],[data-state=boot]) .halo-wait
76.1　样式 .halo-surface:is([data-state=error],[data-state=offline])::before
77.1　样式 .halo-surface:is([data-state=error],[data-state=offline])::after
79.1　样式 [data-inner-animation=pulse]
79.30　变量 --eyra-flow　6 94
79.47　变量 --eyra-period　9s
79.64　变量 --eyra-edge　none
79.81　变量 --eyra-beat　var(--pulse)
80.1　样式 [data-inner-animation=orbit]
80.30　变量 --eyra-flow　18 82
80.48　变量 --eyra-period　2.8s
80.67　变量 --eyra-edge　none
80.84　变量 --eyra-beat　var(--pulse)
81.1　样式 [data-inner-animation=wave]
81.29　变量 --eyra-flow　6 94
81.46　变量 --eyra-period　9s
81.63　变量 --eyra-edge　none
81.80　变量 --eyra-beat　1.8s
82.1　样式 [data-inner-animation=spark]
82.30　变量 --eyra-flow　6 94
82.47　变量 --eyra-period　9s
82.64　变量 --eyra-edge　1 3
82.80　变量 --eyra-beat　var(--pulse)
83.1　样式 [data-inner-animation=vernier]
83.32　变量 --eyra-flow　1 3 1 3 9 83
83.57　变量 --eyra-period　4.2s
83.76　变量 --eyra-edge　1 9
83.92　变量 --eyra-beat　3.6s
84.1　样式 .halo-surface[data-state=idle] .halo-flow
85.1　样式 .halo-surface .halo-edge
86.1　样式 .halo-surface::before
87.1　样式 .halo-surface[data-state=idle][data-halo-live=false] *, .halo-surface[data-state=idle][data-halo-live=false]::before,.halo-surface[data-state=idle][data-halo-live=false]::after
88.1　样式 .halo-surface[data-state=idle][data-halo-live=false] .halo-flow
89.1　样式 .halo-surface[data-state=idle][data-halo-live=false]::after
90.1　条件或定义 @keyframes halo-flow
90.24　样式 to
91.1　条件或定义 @keyframes halo-spin
91.24　样式 to
92.1　条件或定义 @keyframes halo-idle
92.24　样式 0%,100%
92.56　样式 50%
93.1　条件或定义 @keyframes pulsar-beat
93.26　样式 0%
93.54　样式 9%
93.84　样式 18%
93.115　样式 27%
93.147　样式 40%,100%
94.1　条件或定义 @keyframes pulsar-wave
94.26　样式 0%,6%
94.55　样式 9%
94.86　样式 60%,100%
95.1　样式 body.reduce-motion .halo-surface *,body.reduce-motion .halo-surface::before,body.reduce-motion .halo-surface::after
96.1　条件或定义 @media(prefers-reduced-motion:reduce)
96.41　样式 .halo-surface *,.halo-surface::before,.halo-surface::after
98.1　样式 [data-spread-animation=ripple]
98.32　变量 --halo-spread　pulsar-wave
99.1　样式 [data-spread-animation=echo]
99.30　变量 --halo-spread　halo-echo
100.1　样式 [data-spread-animation=tide]
100.30　变量 --halo-spread　halo-tide
101.1　样式 [data-spread-animation=step]
101.30　变量 --halo-spread　halo-step
102.1　样式 [data-spread-animation=ellipse]
102.33　变量 --halo-spread　halo-ellipse
103.1　条件或定义 @keyframes halo-tide
103.22　样式 0%,100%
103.50　样式 35%
103.66　样式 72%
104.1　条件或定义 @keyframes halo-step
104.22　样式 0%,100%
104.48　样式 18%,32%
104.78　样式 58%,68%
104.108　样式 90%
105.1　条件或定义 @keyframes halo-ellipse
105.25　样式 0%
105.52　样式 24%
105.67　样式 100%
106.1　样式 [data-spread-animation=none]
106.30　变量 --halo-spread　none
107.1　样式 .halo-surface:not([data-halo-custom]):not([data-state=error],[data-state=offline],[data-halo-live=false])::after
108.1　条件或定义 @keyframes halo-echo
108.22　样式 0%,42%
108.49　样式 12%,55%
108.68　样式 40%,100%
109.1　样式 [data-work-animation=signal]
109.30　变量 --tool-period　2s
109.47　变量 --tool-easing　ease-in-out
110.1　样式 [data-work-animation=scan]
110.28　变量 --tool-period　1.8s
110.47　变量 --tool-easing　linear
111.1　样式 [data-work-animation=index]
111.29　变量 --tool-period　2.2s
111.48　变量 --tool-easing　steps(4,end)
112.1　样式 [data-work-animation=pivot]
112.29　变量 --tool-period　2.6s
112.48　变量 --tool-easing　cubic-bezier(.65,0,.35,1)
113.1　样式 [data-work-animation=press]
113.29　变量 --tool-period　1.5s
113.48　变量 --tool-easing　cubic-bezier(.16,.85,.28,1)
114.1　样式 [data-work-animation=still]
114.29　变量 --tool-play　paused
115.1　样式 .halo-tool
115.13　变量 --visible-tool-ink　none
116.1　样式 body .halo-surface[data-state=tool]:not([data-halo-custom]) :is(.halo-code,.halo-orbit,.halo-reader,.halo-cursor,.halo-wave)
117.1　样式 .halo-surface:is([data-state=tool][data-effect=terminal],[data-tool-mark=terminal]) .halo-tool[data-mark=terminal], .halo-surface:is([data-state=tool][data-effect=reader],[data-tool-mark=reader]) .halo-t…
124.229　变量 --visible-tool-ink　var(--tool-ink,halo-ink)
125.1　样式 .halo-tool .tool-ink
126.1　条件或定义 @keyframes halo-ink
126.21　样式 0%
126.57　样式 55%,84%
126.95　样式 100%
128.1　样式 .halo-tool[data-mark=terminal]
128.32　变量 --tool-ink　tool-command
129.1　样式 .halo-tool[data-mark=reader]
129.30　变量 --tool-ink　tool-read
130.1　样式 .halo-tool[data-mark=search]
130.30　变量 --tool-ink　tool-search
131.1　样式 .halo-tool[data-mark=editor]
131.30　变量 --tool-ink　tool-write
132.1　样式 .halo-tool[data-mark=typing]
132.30　变量 --tool-ink　tool-keys
133.1　样式 .halo-tool[data-mark=browser]
133.31　变量 --tool-ink　tool-scroll
134.1　样式 .halo-tool[data-mark=map]
134.27　变量 --tool-ink　tool-tree
135.1　样式 [data-work-animation=still] .halo-tool .tool-ink
136.1　条件或定义 @keyframes tool-command
136.25　样式 0%,100%
136.54　样式 26%
136.79　样式 52%,82%
137.1　条件或定义 @keyframes tool-read
137.22　样式 0%,100%
137.62　样式 34%
137.87　样式 68%,86%
138.1　条件或定义 @keyframes tool-search
138.24　样式 0%,100%
138.63　样式 50%
139.1　条件或定义 @keyframes tool-write
139.23　样式 0%,100%
139.82　样式 64%,82%
140.1　条件或定义 @keyframes tool-keys
140.22　样式 0%,100%
140.51　样式 23%
140.76　样式 46%
140.101　样式 69%,86%
141.1　条件或定义 @keyframes tool-scroll
141.24　样式 0%,100%
141.72　样式 65%
142.1　条件或定义 @keyframes tool-tree
142.22　样式 0%,100%
142.51　样式 36%
142.76　样式 68%,88%
145.1　样式 .halo-surface
145.17　变量 --halo-portrait-opacity　1
146.1　样式 .halo-surface:is([data-state=tool],[data-state=thinking],[data-state=compacting],[data-state=body],[data-state=waiting],[data-state=connecting],[data-state=preparing],[data-state=cancelling])
147.2　变量 --halo-portrait-opacity　0
148.2　样式 & ~ :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)
148.77　变量 --halo-portrait-opacity　0
150.1　样式 body.reduce-motion :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)
151.1　条件或定义 @media(prefers-reduced-motion:reduce)
151.41　样式 body :is(#presence-avatar,.role-instrument-avatar,.role-instrument-glyph)
152.1　样式 .halo-tool[data-mark=search] path:first-child,.halo-tool[data-mark=map] path:first-child,.halo-tool[data-mark=editor] path:first-child
154.1　样式 .pulsar-layer
155.1　样式 .pulsar-layer .pulsar-dot
156.1　样式 .pulsar-layer .pulsar-ring
158.1　样式 body.reduce-motion .halo-surface:is([data-state=thinking],[data-state=compacting],[data-state=waiting_user]) .halo-wave
159.1　条件或定义 @media(prefers-reduced-motion:reduce)
159.41　样式 .halo-surface:is([data-state=thinking],[data-state=compacting],[data-state=waiting_user]) .halo-wave
161.1　样式 body .received .halo-surface:not([data-halo-custom])::before,body .halo-surface.received:not([data-halo-custom])::before
162.1　条件或定义 @keyframes halo-received
162.28　样式 from
162.57　样式 to
163.1　样式 body.reduce-motion .received .halo-surface::before
164.1　条件或定义 @media(prefers-reduced-motion:reduce)
164.41　样式 body .received .halo-surface::before
```

## instrument.mjs

`中枢/库/instrument.mjs`

旧原型 · 原清单未列入 · 直接引用 media.mjs

```text
25.22　标记 svg.halo
25.79　标记 circle.halo-edge
25.131　标记 circle.halo-flow
25.200　标记 circle.halo-wave
25.250　标记 circle.halo-orbit
25.301　标记 path.halo-cursor
25.368　标记 g.halo-reader
25.391　标记 path
25.443　标记 path.halo-scan
25.486　标记 g.halo-wait
25.507　标记 circle
25.540　标记 circle
25.572　标记 circle
25.609　标记 g.halo-long
25.630　标记 circle
25.661　标记 circle
25.696　标记 text.halo-code
29.2　创建或交互 node.classList.add　'halo-surface'
30.6　创建或交互 node.querySelector　':scope > .halo'
30.69　创建或交互 node.insertAdjacentHTML　'afterbegin'
31.9　创建或交互 node.querySelector　':scope > .halo'
49.13　创建或交互 node.querySelector　'.halo-code'
```

## media.mjs

`中枢/库/media.mjs`

旧原型 · 原清单未列入 · 直接引用 conversation.mjs、desktop.mjs、home.mjs、inbox.mjs、settings.mjs

```text
11.3　创建或交互 node.classList.add　ring ? 'role-ring' : 'station-avatar'
14.5　动态状态 node.dataset.haloLive　String(live)
17.14　创建或交互 node.querySelector　'.role-face'
19.12　创建或交互 el　'span'
20.5　创建或交互 face.setAttribute　'aria-hidden'
25.3　动态状态 face.dataset.source　source
26.3　动态状态 face.dataset.initial　first
29.17　创建或交互 el　'img'
32.5　动态状态 img.onerror　() => img.remove()
47.54　创建或交互 node.style.setProperty　'--' + name
48.3　创建或交互 node.classList.toggle　'reduce-motion'
54.5　动态状态 picture.onerror　() => reject(Error('无法读取这张图片。'))
55.5　动态状态 picture.onload　() => { const { body, dialog, show, close } = createDialog('调整图片'); dialog.classList.add('station-crop'); const square = catego…
57.7　创建或交互 dialog.classList.add　'station-crop'
58.55　创建或交互 el　'canvas'
61.7　动态状态 preview.tabIndex　0
63.7　创建或交互 preview.setAttribute　'aria-label'
64.21　创建或交互 el　'div'
66.23　创建或交互 el　'div'
81.9　创建或交互 ctx.drawImage　picture
90.7　动态状态 preview.onpointerdown　event => { if (event.button !== 0) return; drag = [event.clientX, event.clientY]; preview.setPointerCapture(event.pointerId); }
95.7　动态状态 preview.onpointermove　event => { if (!drag) return; const ratio = frame.w / preview.getBoundingClientRect().width; x += (event.clientX - drag[0]) * r…
103.7　动态状态 preview.onlostpointercapture　() => { drag = null; }
104.7　创建或交互 preview.addEventListener　'wheel'
105.7　动态状态 preview.onkeydown　event => { const shifts = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] }; if (event.key in…
112.7　动态状态 apply.onclick　() => { chosen = preview.toDataURL('image/webp', .93); close(); }
116.7　动态状态 cancel.onclick　() => close()
117.7　创建或交互 dialog.addEventListener　'close'
127.16　创建或交互 el　'div'
127.57　创建或交互 el　'select'
127.96　创建或交互 el　'input'
132.3　动态状态 pick.options[pick.options.length - 1].hidden　true
133.3　动态状态 pick.options[pick.options.length - 1].disabled　true
135.20　创建或交互 el　'div'
136.17　创建或交互 el　'small'
137.3　创建或交互 error.setAttribute　'role'
138.3　动态状态 error.hidden　true
148.3　动态状态 pick.onchange　() => { set(pick.value); error.hidden = true; onChange?.(current); }
148.44　动态状态 error.hidden　true
149.3　动态状态 custom.onclick　() => input.click()
150.3　动态状态 input.onchange　async () => { const file = input.files[0]; input.value = ''; if (!file || live) return; error.hidden = true; let url; try { if …
154.5　动态状态 error.hidden　true
162.62　动态状态 error.hidden　false
```

## station.css

`中枢/库/station.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
1.1　条件或定义 @font-face
8.1　条件或定义 @font-face
15.1　样式 :root
17.3　变量 --station-base　#101317
18.3　变量 --station-font　"Aieyra Inter", "Aieyra Noto Sans SC", system-ui, sans-serif
19.3　变量 --station-input　#0d101654
20.3　变量 --station-line　#e2e8f21f
21.3　变量 --station-focus　#c7ddfa
22.3　变量 --station-muted　#b9c4d1
23.3　变量 --station-surface　#171b23ed
24.3　变量 --station-ink　#f3f6fb
25.3　变量 --station-selected　#c7ddff25
26.3　变量 --station-glass-edge　inset 0 1px #f0f4ff16, inset 0 0 0 1px #e6efff1a
27.3　变量 --station-glass-shadow　0 12px 38px #03050965
28.3　变量 --station-round　36px
30.1　样式 *, *::before, *::after
31.1　样式 button, input, textarea, select
32.1　样式 button
33.1　样式 body
34.1　样式 h1, h2, h3, p
35.1　样式 .sr-only
44.1　样式 .muted
45.1　样式 .station-error
46.1　样式 .station-action, .station-round
64.1　样式 .station-round
65.1　样式 .station-action > svg, .station-round > svg, .conversation-heading > svg
75.1　样式 .station-primary
76.1　样式 .station-primary:not(:disabled):hover
77.1　样式 .station-action:not(.station-primary):not(:disabled):hover, .station-round:not(:disabled):hover
78.1　样式 :is(.station-action, .station-round):not(:disabled):is([aria-current], [aria-expanded=true], [aria-pressed=true], [aria-selected=true])
83.1　样式 :is(.station-action, .station-round):active:not(:disabled)
84.1　样式 :is(.station-action, .station-round):disabled
85.1　样式 :is(.station-action, .station-round, .station-row-main, .station-input):focus-visible
89.1　样式 .station-input
101.1　样式 .station-input:not(:disabled):hover
102.1　样式 .station-input::placeholder
103.1　样式 select.station-input
104.1　样式 select.station-input option
105.1　样式 textarea.station-input
106.1　样式 body input[type=checkbox].station-switch
120.1　样式 body input[type=checkbox].station-switch::after
130.1　样式 body input[type=checkbox].station-switch:checked
131.1　样式 body input[type=checkbox].station-switch:checked::after
132.1　样式 body input[type=checkbox].station-switch:focus-visible
133.1　样式 .station-field
134.1　样式 .station-field-name
135.1　样式 .station-actions
136.1　样式 .station-media-controls
137.1　样式 .station-media-controls .station-round
138.1　样式 .station-media-field
139.1　样式 .station-media-field small:not([hidden])
140.1　样式 .station-range
141.1　样式 .station-range-controls
142.1　样式 .station-range-controls input[type=range]
151.1　样式 .station-range-controls input[type=range]::-webkit-slider-runnable-track
156.1　样式 .station-range-controls input[type=range]::-webkit-slider-thumb
166.1　样式 .station-range-controls input[type=range]:is(:hover, :focus-visible)::-webkit-slider-thumb
167.1　样式 .station-range-amount
177.1　样式 .station-range-amount input
187.1　样式 .station-range-amount input:hover, .station-range-amount input:focus
188.1　样式 .station-range-amount input::-webkit-inner-spin-button
189.1　样式 .station-row
198.1　样式 .station-row:is(:hover, :focus-within)
199.1　样式 .station-row[data-current=true]
200.1　样式 .station-row-main
212.1　样式 .station-row-main:focus-visible
213.1　样式 body dialog.station-dialog
226.1　样式 body dialog.station-dialog[open]
227.1　样式 body dialog.station-dialog::backdrop
228.1　样式 .station-dialog-head
235.1　样式 .station-dialog-head h2
236.1　样式 .station-dialog-head .station-round
236.39　变量 --station-round　32px
237.1　样式 .station-dialog-body
238.1　样式 .station-crop .station-dialog-body
239.1　样式 .crop-stage
240.1　样式 .crop-stage canvas
241.1　样式 .crop-stage canvas:active
242.1　样式 .crop-stage.crop-round canvas
243.1　样式 .station-menu, .station-tip
255.1　样式 .station-menu
256.1　样式 .station-menu:popover-open
257.1　样式 .station-menu button
258.1　样式 .station-menu button:focus-visible
259.1　样式 .station-tip
268.1　样式 .station-tip:popover-open, .station-menu:popover-open
269.1　条件或定义 @keyframes station-layer-in
269.31　样式 from
269.52　样式 to
270.1　样式 :is(.role-ring, .station-avatar) .role-face
271.1　样式 :is(.role-ring, .station-avatar) .role-face img
272.1　样式 .station-avatar .role-face
273.1　样式 .chat-entry
280.1　样式 .chat-portrait
280.18　变量 --eyra-avatar　var(--eyra-size, 86px)
281.1　样式 .chat-entry[data-author=user] .chat-portrait
281.48　变量 --eyra-avatar　var(--user-size, 72px)
282.1　样式 .chat-copy
283.1　样式 .chat-identity
284.1　样式 .chat-name
285.1　样式 .chat-identity time
286.1　样式 .chat-text
294.1　样式 .chat-text > * + *
295.1　样式 .chat-text :is(ul, ol)
296.1　样式 .chat-text h3, .chat-text h4
297.1　样式 .chat-text code
298.1　样式 .chat-text pre
299.1　样式 .chat-text blockquote
300.1　样式 .chat-table
301.1　样式 .chat-table table
302.1　样式 .chat-table :is(td, th)
303.1　条件或定义 @media (max-width: 575px)
304.3　样式 .chat-entry
305.3　样式 .chat-portrait
305.20　变量 --eyra-avatar　min(60px, var(--eyra-size, 86px))
306.3　样式 .chat-entry[data-author=user] .chat-portrait
306.50　变量 --eyra-avatar　min(52px, var(--user-size, 72px))
307.3　样式 .chat-copy
308.3　样式 .chat-name
```

## ui-foundation.css

`中枢/库/ui-foundation.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
2.1　样式 :root
3.3　变量 --ui-ease　cubic-bezier(.2,.8,.2,1)
4.3　变量 --ui-fast　160ms
5.3　变量 --ui-enter　240ms
6.3　变量 --ui-move　360ms
7.3　变量 --ui-radius-control　10px
8.3　变量 --ui-radius-pill　999px
9.3　变量 --ui-text　#fff
10.3　变量 --ui-accent　#a9c0ec
11.3　变量 --ui-error　#e3a29c
12.3　变量 --ui-warn　#e3c19c
13.3　变量 --ui-edge-hi　inset 0 0 0 1px #ffffff29
15.1　样式 [hidden]
16.1　样式 :where(button, input, textarea, select)
17.1　样式 :where(button, input, textarea, select, [tabindex]):focus-visible
18.1　样式 ::selection
19.1　样式 :where(input, textarea)
20.1　样式 :where(input[type=checkbox])
31.1　样式 :where(input[type=checkbox]:checked)
35.1　样式 :where(.reduce-motion, .reduce-motion *)
36.1　样式 :where(.reduce-motion, .reduce-motion *)::before, :where(.reduce-motion, .reduce-motion *)::after, :where(.reduce-motion, .reduce-motion *)::backdrop
38.1　样式 body[data-ui-hidden=true] *, body[data-ui-hidden=true] *::before, body[data-ui-hidden=true] *::after
40.1　条件或定义 @media (prefers-reduced-motion: reduce)
41.3　样式 *, *::before, *::after, *::backdrop
```

## inter-variable.woff2

`中枢/库/媒体/inter-variable.woff2`

旧原型 · 原清单未列入

```text
1.1　资源 inter-variable.woff2　350460 字节
```

## notosanssc-common.woff2

`中枢/库/媒体/notosanssc-common.woff2`

旧原型 · 原清单未列入

```text
1.1　资源 notosanssc-common.woff2　1066836 字节
```

## os.ico

`中枢/库/媒体/os.ico`

旧原型 · 原清单未列入

```text
1.1　资源 os.ico　16254 字节
```

## av-01.png

`中枢/库/媒体/官方/avatars/av-01.png`

旧原型 · 原清单未列入

```text
1.1　资源 av-01.png　121671 字节
```

## av-02.png

`中枢/库/媒体/官方/avatars/av-02.png`

旧原型 · 原清单未列入

```text
1.1　资源 av-02.png　97259 字节
```

## av-03.png

`中枢/库/媒体/官方/avatars/av-03.png`

旧原型 · 原清单未列入

```text
1.1　资源 av-03.png　113497 字节
```

## av-04.png

`中枢/库/媒体/官方/avatars/av-04.png`

旧原型 · 原清单未列入

```text
1.1　资源 av-04.png　124286 字节
```

## av-05.png

`中枢/库/媒体/官方/avatars/av-05.png`

旧原型 · 原清单未列入

```text
1.1　资源 av-05.png　120278 字节
```

## av-06.png

`中枢/库/媒体/官方/avatars/av-06.png`

旧原型 · 原清单未列入

```text
1.1　资源 av-06.png　113788 字节
```

## av-07.png

`中枢/库/媒体/官方/avatars/av-07.png`

旧原型 · 原清单未列入

```text
1.1　资源 av-07.png　113230 字节
```

## av-08.png

`中枢/库/媒体/官方/avatars/av-08.png`

旧原型 · 原清单未列入

```text
1.1　资源 av-08.png　97597 字节
```

## av-09.png

`中枢/库/媒体/官方/avatars/av-09.png`

旧原型 · 原清单未列入

```text
1.1　资源 av-09.png　109980 字节
```

## av-10.png

`中枢/库/媒体/官方/avatars/av-10.png`

旧原型 · 原清单未列入

```text
1.1　资源 av-10.png　123859 字节
```

## bg-01.jpg

`中枢/库/媒体/官方/backgrounds/bg-01.jpg`

旧原型 · 原清单未列入

```text
1.1　资源 bg-01.jpg　597033 字节
```

## bg-02.jpg

`中枢/库/媒体/官方/backgrounds/bg-02.jpg`

旧原型 · 原清单未列入

```text
1.1　资源 bg-02.jpg　307096 字节
```

## bg-03.jpg

`中枢/库/媒体/官方/backgrounds/bg-03.jpg`

旧原型 · 原清单未列入

```text
1.1　资源 bg-03.jpg　225070 字节
```

## bg-04.jpg

`中枢/库/媒体/官方/backgrounds/bg-04.jpg`

旧原型 · 原清单未列入

```text
1.1　资源 bg-04.jpg　384371 字节
```

## bg-05.jpg

`中枢/库/媒体/官方/backgrounds/bg-05.jpg`

旧原型 · 原清单未列入

```text
1.1　资源 bg-05.jpg　269990 字节
```

## bg-06.jpg

`中枢/库/媒体/官方/backgrounds/bg-06.jpg`

旧原型 · 原清单未列入

```text
1.1　资源 bg-06.jpg　246824 字节
```

## bg-07.jpg

`中枢/库/媒体/官方/backgrounds/bg-07.jpg`

旧原型 · 原清单未列入

```text
1.1　资源 bg-07.jpg　254622 字节
```

## bg-08.jpg

`中枢/库/媒体/官方/backgrounds/bg-08.jpg`

旧原型 · 原清单未列入

```text
1.1　资源 bg-08.jpg　329361 字节
```

## bg-09.jpg

`中枢/库/媒体/官方/backgrounds/bg-09.jpg`

旧原型 · 原清单未列入

```text
1.1　资源 bg-09.jpg　382687 字节
```

## bg-10.jpg

`中枢/库/媒体/官方/backgrounds/bg-10.jpg`

旧原型 · 原清单未列入

```text
1.1　资源 bg-10.jpg　374573 字节
```

## main.cjs

`核心/main.cjs`

旧原型 · 原清单未列入

```text
20.12　创建或交互 BrowserWindow　{ title: 'Aieyra OS', width: 1120, height: 760, minWidth: 380, minHeight: 470, frame: false, show: false, backgroundColor: '#12…
27.3　创建或交互 contents.setWindowOpenHandler　() => ({ action: 'deny' })
76.5　创建或交互 createWindow
```

## desktop.css

`程序/desktop.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
1.1　样式 html, body
2.1　样式 body
3.3　变量 --titlebar-height　56px
4.3　变量 --drawer-width　274px
5.3　变量 --topbar-base　#171b25de
10.1　样式 #desktop-background
17.1　样式 #desktop-background > div
23.1　样式 #desktop-background::after
29.1　样式 body #status-anchor.topbar
42.1　样式 #desktop-dock, .window-controls
43.1　样式 #desktop-dock .station-round
43.32　变量 --station-round　38px
44.1　样式 #desktop-dock .station-round > svg
45.1　样式 #desktop-dock #dock-sessions
46.1　样式 #dock-sessions::after
55.1　样式 #dock-sessions svg line
56.1　样式 body.session-drawer-open #dock-sessions svg line:nth-child(2)
57.1　样式 body.session-drawer-open #dock-sessions svg line:nth-child(3)
58.1　样式 .window-caption
59.1　样式 .window-caption b
60.1　样式 .window-drag-space
61.1　样式 #model-display
62.1　样式 #model-display span
63.1　样式 #model-display svg
64.1　样式 .window-controls
65.1　样式 .window-controls .station-round
65.35　变量 --station-round　29px
66.1　样式 .window-controls .station-round svg
67.1　样式 #close-window:hover, #close-window:focus-visible
68.1　样式 .workspace
76.1　样式 .workspace > main
77.1　样式 body.session-drawer-open .workspace > main
78.1　样式 #home-inbox
92.1　样式 body.session-drawer-open #home-inbox
93.1　样式 .session-drawer-head
102.1　样式 .session-drawer-head h2
103.1　样式 #drawer-tabs
104.1　样式 :is(#drawer-tabs, .session-drawer-head) .station-round
104.58　变量 --station-round　32px
105.1　样式 :is(#drawer-tabs, .session-drawer-head) .station-round svg
106.1　样式 .drawer-content
107.1　样式 .drawer-panel
108.1　样式 .drawer-list
109.1　样式 .drawer-empty
110.1　样式 .drawer-error
111.1　样式 .drawer-row
112.1　样式 .drawer-row .station-row-main
113.1　样式 .drawer-avatar
113.18　变量 --eyra-avatar　37px
114.1　样式 .drawer-avatar .role-face
115.1　样式 .drawer-label
116.1　样式 .drawer-label > *
117.1　样式 .drawer-label strong
118.1　样式 .drawer-detail
119.1　样式 .drawer-row-actions
120.1　样式 .drawer-row-actions .station-round
120.38　变量 --station-round　29px
121.1　样式 .drawer-row-actions .station-round svg
122.1　样式 .drawer-scrim
123.1　样式 .record-form, .record-fields
124.1　样式 .record-identity
125.1　样式 .record-avatar
125.18　变量 --eyra-avatar　68px
126.1　样式 .record-members
127.1　样式 .record-members legend
128.1　样式 .record-member
129.1　样式 .record-member > span:last-child
130.1　样式 #screen
137.1　样式 #screen::before
145.1　样式 .conversation-heading
155.1　样式 .conversation-heading > h1
156.1　样式 #conversation
167.1　样式 #conversation:focus-visible
168.1　样式 #conversation-content
175.1　样式 #conversation-content:has(.chat-empty)
176.1　样式 .chat-empty
177.1　样式 .empty-portrait
177.19　变量 --eyra-avatar　118px
178.1　样式 .chat-empty h1
179.1　样式 .chat-empty button
180.1　样式 .chat-turn
181.1　样式 .chat-turn .chat-text, .chat-turn .chat-identity
182.1　样式 .chat-status
183.1　样式 .chat-status[data-status=failed]
184.1　样式 .chat-status .station-action
185.1　样式 .reply-dot
186.1　条件或定义 @keyframes pulse
186.20　样式 50%
187.1　样式 #bottom-bar
188.1　样式 #chat-error
189.1　样式 .composer
201.1　样式 .composer:focus-within
202.1　样式 #message
212.1　样式 #composer-actions
213.1　样式 #composer-actions .station-round
213.36　变量 --station-round　32px
214.1　样式 #composer-actions .station-round:hover:not(:disabled)
215.1　样式 #composer-actions .station-round:disabled
216.1　样式 .chat-actions
224.1　样式 .chat-actions > button
225.1　样式 .chat-actions > .station-round
226.1　样式 .conversation-orb
226.21　变量 --eyra-avatar　54px
227.1　样式 .conversation-orb:hover
228.1　样式 .conversation-orb:active
229.1　样式 #screen.chat-folded .chat-actions
230.1　样式 #screen.chat-folded #conversation-content
231.1　样式 #startup-error
242.1　样式 #startup-error button
243.1　条件或定义 @media (max-width: 860px)
244.3　样式 body
244.10　变量 --drawer-width　min(274px, calc(100vw - 44px))
245.3　样式 body.session-drawer-open .workspace > main
246.3　样式 .drawer-scrim
248.1　条件或定义 @media (max-width: 575px)
249.3　样式 body
249.10　变量 --titlebar-height　51px
250.3　样式 .window-caption
251.3　样式 body #status-anchor.topbar
252.3　样式 #desktop-dock .station-round
252.34　变量 --station-round　34px
253.3　样式 #desktop-dock
254.3　样式 .window-controls .station-round
254.37　变量 --station-round　25px
255.3　样式 #conversation-content
256.3　样式 #bottom-bar
257.3　样式 .chat-actions
258.3　样式 .conversation-orb
258.23　变量 --eyra-avatar　46px
259.3　样式 .empty-portrait
259.21　变量 --eyra-avatar　108px
260.3　样式 .chat-empty h1
262.1　条件或定义 @media (max-width: 415px)
263.3　样式 #model-display
264.3　样式 #model-display span
```

## desktop.mjs

`程序/desktop.mjs`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
7.17　创建或交互 document.getElementById　id
19.16　创建或交互 icon　'plug'
19.30　创建或交互 document.createElement　'span'
20.21　创建或交互 document.querySelector　'.window-controls'
23.5　动态状态 button.onclick　() => void bridge.window(action)
42.5　创建或交互 wallpaper.style.setProperty　'--wallpaper'
43.5　创建或交互 wallpaper.style.setProperty　'--wallpaper-blur'
44.5　创建或交互 wallpaper.style.setProperty　'--wallpaper-shade'
45.5　创建或交互 document.body.style.setProperty　'--chat-blur'
46.5　创建或交互 document.body.style.setProperty　'--chat-shade'
48.5　动态状态 model.dataset.tip　state.connection.model ? '模型连接 · ' + state.connection.model : '模型连接'
64.7　动态状态 panel.inert　blocked
67.3　创建或交互 compact.addEventListener　'change'
71.5　动态状态 document.body.dataset.view　view
72.5　动态状态 $('screen').hidden　view !== 'home'
73.5　动态状态 $('onboarding').hidden　view !== 'settings'
75.5　创建或交互 (view === 'home' ? homeButton : settingsButton).setAttribute　'aria-current'
83.5　创建或交互 document.body.classList.toggle　'session-drawer-open'
84.5　动态状态 $('home-inbox').inert　!open
85.5　动态状态 $('drawer-scrim').hidden　!open
86.5　创建或交互 select.setAttribute　'aria-expanded'
99.3　创建或交互 select.setAttribute　'aria-controls'
100.3　创建或交互 select.setAttribute　'aria-expanded'
101.3　动态状态 select.onclick　event => setDrawer(!drawerOpen, event.detail === 0 || compact.matches)
102.3　动态状态 $('drawer-scrim').onclick　() => setDrawer(false, true)
103.3　动态状态 homeButton.onclick　() => setView('home')
104.3　动态状态 homeButton.ondblclick　() => { setDrawer(false); void act('select', { id: 'eyra' }).then(() => { setView('home'); home.focus(); }).catch(home.error); }
108.3　动态状态 settingsButton.onclick　() => setView('settings')
109.3　动态状态 model.onclick　() => setView('settings', 'connection')
110.3　动态状态 document.body.onkeydown　event => { if (event.defaultPrevented || event.key !== 'Escape' || document.querySelector('dialog:modal, .station-menu:popover-…
111.61　创建或交互 document.querySelector　'dialog:modal, .station-menu:popover-open'
116.34　动态状态 document.body.dataset.uiHidden　String(document.hidden)
117.3　创建或交互 document.addEventListener　'visibilitychange'
120.3　创建或交互 window.addEventListener　'pagehide'
135.3　动态状态 retry.onclick　() => location.reload()
137.3　动态状态 notice.hidden　false
```

## home.mjs

`程序/home.mjs`

旧原型 · 原清单未列入 · 直接引用 desktop.mjs、inbox.mjs

```text
5.17　创建或交互 document.getElementById　id
26.16　创建或交互 el　'button'
28.3　动态状态 face.id　'eyra-trigger'
29.3　创建或交互 face.setAttribute　'aria-controls'
30.17　创建或交互 el　'section'
30.60　创建或交互 el　'span'
30.102　创建或交互 el　'h1'
32.3　动态状态 connect.onclick　configure
41.5　动态状态 jump.hidden　true
45.5　动态状态 notice.hidden　!notice.textContent
49.5　动态状态 send.hidden　Boolean(pending)
50.5　动态状态 stop.hidden　!pending
51.5　动态状态 send.disabled　!input.value.trim() || submitting
52.5　动态状态 stop.disabled　submitting
55.5　动态状态 input.style.height　''
56.5　动态状态 input.style.height　Math.min(128, input.scrollHeight) + 'px'
60.5　创建或交互 screen.classList.toggle　'chat-folded'
61.5　动态状态 $('bottom-bar').hidden　value
62.5　创建或交互 face.setAttribute　'aria-expanded'
66.3　动态状态 face.onclick　() => { fold(!folded); if (!folded) input.focus(); }
68.3　动态状态 jump.hidden　true
69.3　动态状态 jump.onclick　() => { following = true; scrollBottom(); }
70.3　动态状态 send.onclick　() => composer.requestSubmit()
71.3　动态状态 stop.onclick　() => { input.focus({ preventScroll: true }); void act('stop', { id: current }).catch(error); }
76.3　动态状态 input.oninput　() => { if (current) drafts.set(current, input.value); resizeInput(); buttons(); if (following) scrollBottom(); }
80.3　动态状态 input.onkeydown　event => { if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return; event.preventDefa…
85.3　动态状态 composer.onsubmit　async event => { event.preventDefault(); if (submitting || currentTurns?.at(-1)?.status === 'pending' || !input.value.trim()) r…
103.3　动态状态 scroller.onscroll　() => { if (screen.hidden) return; following = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 46; jump.hi…
106.5　动态状态 jump.hidden　following
129.5　动态状态 heading.hidden　session.id === 'eyra'
131.7　动态状态 heading.dataset.label　id.label
132.7　创建或交互 heading.replaceChildren　icon(session.groupId ? 'users-round' : 'messages-square')
132.31　创建或交互 icon　session.groupId ? 'users-round' : 'messages-square'
132.90　创建或交互 el　'h1'
139.7　动态状态 connect.hidden　Boolean(state.connection.model)
140.48　创建或交互 content.replaceChildren　empty
142.76　创建或交互 content.replaceChildren
149.22　创建或交互 el　'section'
150.9　动态状态 pair.dataset.turn　turn.id
155.25　创建或交互 el　'div'
156.11　动态状态 extra.dataset.status　turn.status
158.26　创建或交互 el　'span'
158.51　创建或交互 el　'span'
159.13　创建或交互 extra.setAttribute　'role'
161.26　创建或交互 el　'span'
164.15　动态状态 retry.onclick　async () => { following = true; retry.disabled = true; error(); try { await act('retry', { id: session.id, turnId: turn.id }); …
165.35　动态状态 retry.disabled　true
167.51　动态状态 retry.disabled　false
186.7　动态状态 jump.hidden　scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 46
191.3　创建或交互 window.addEventListener　'resize'
```

## inbox.mjs

`程序/inbox.mjs`

旧原型 · 原清单未列入 · 直接引用 desktop.mjs

```text
5.17　创建或交互 document.getElementById　id
9.41　创建或交互 aside.querySelector　'.session-drawer-head'
14.18　创建或交互 el　'p'
14.64　创建或交互 el　'div'
15.3　动态状态 notice.hidden　true
16.3　创建或交互 notice.setAttribute　'role'
23.18　创建或交互 el　'section'
24.5　动态状态 pane.id　panelId
25.5　动态状态 pane.hidden　true
26.5　创建或交互 pane.setAttribute　'aria-label'
27.5　创建或交互 pane.setAttribute　'role'
28.5　动态状态 pane.tabIndex　-1
37.21　创建或交互 document.body.classList.contains　'reduce-motion'
44.5　动态状态 notice.hidden　!notice.textContent
50.5　创建或交互 add.setAttribute　'aria-label'
51.38　动态状态 pane.hidden　key !== id
53.5　创建或交互 active.setAttribute　'aria-labelledby'
58.39　创建或交互 bar.tab(key).addEventListener　'pointerenter'
61.3　创建或交互 tabs.addEventListener　'pointerleave'
62.50　创建或交互 el　'span'
70.3　动态状态 add.onclick　() => { const state = read(); if (tab === 'people') return editRecord('person'); if (tab === 'groups') return editRecord('group…
83.18　创建或交互 el　'form'
83.55　创建或交互 el　'span'
84.5　创建或交互 dialog.classList.add　'record-editor'
85.18　创建或交互 el　'input'
85.55　创建或交互 el　'textarea'
85.97　创建或交互 el　'div'
92.5　动态状态 name.oninput　updatePortrait
93.20　创建或交互 el　'div'
98.22　创建或交互 el　'fieldset'
99.21　创建或交互 el　'legend'
101.23　创建或交互 el　'input'
103.9　动态状态 input.onchange　() => input.checked ? selected.add(person.id) : selected.delete(person.id)
104.21　创建或交互 el　'label'
105.68　创建或交互 el　'span'
108.54　创建或交互 el　'p'
114.21　创建或交互 el　'p'
115.5　创建或交互 failure.setAttribute　'role'
116.5　动态状态 failure.hidden　true
117.21　创建或交互 el　'div'
118.5　动态状态 cancel.onclick　() => close()
122.5　动态状态 form.onsubmit　async event => { event.preventDefault(); if (save.disabled) return; save.disabled = true; try { await act(kind + '.save', { id:…
125.7　动态状态 save.disabled　true
131.32　创建或交互 document.querySelector　'dialog:modal'
132.13　创建或交互 tabs.querySelector　'[aria-selected=true]'
137.9　动态状态 failure.hidden　false
138.19　动态状态 save.disabled　false
144.19　创建或交互 el　'div'
145.18　动态状态 group.dataset.current　'true'
146.20　创建或交互 el　'button'
148.5　动态状态 button.dataset.focusKey　key
149.18　创建或交互 button.setAttribute　'aria-current'
150.18　创建或交互 el　'span'
151.17　创建或交互 el　'strong'
152.29　创建或交互 el　'span'
154.5　动态状态 button.onclick　open
157.23　创建或交互 el　'div'
159.7　动态状态 edit.dataset.focusKey　key + '-edit'
160.7　动态状态 edit.onclick　open
162.7　动态状态 chat.dataset.focusKey　key + '-chat'
163.7　动态状态 chat.onclick　conversation
183.23　创建或交互 el　'p'
184.7　创建或交互 list.replaceChildren　message
185.12　创建或交互 list.replaceChildren　...rows.map(([id, label, source, detail, selected, status]) => { const portrait = avatar(el('span', 'drawer-avatar'), { name: l…
186.31　创建或交互 el　'span'
193.20　创建或交互 list.querySelectorAll　'[data-focus-key]'
```

## index.html

`程序/index.html`

旧原型 · 原清单未列入

```text
15.1　标记 body
16.3　标记 div#desktop-background
16.51　标记 div
17.3　标记 header#status-anchor.topbar
18.5　标记 nav#desktop-dock　桌面导航
19.5　标记 span.window-caption
19.60　标记 b
20.5　标记 span.window-drag-space
21.5　标记 button#model-display.station-action　模型连接 · button
22.5　标记 nav.window-controls　窗口
24.3　标记 div#workspace.workspace
25.5　标记 button#drawer-scrim.drawer-scrim　收起会话菜单 · button
26.5　标记 aside#home-inbox　会话菜单
27.7　标记 div.session-drawer-head
28.9　标记 h2#drawer-title
29.9　标记 div#drawer-tabs　会话菜单分类
31.7　标记 div#drawer-content.drawer-content
33.5　标记 main#screen　OS 首页
34.7　标记 header#conversation-heading.conversation-heading
35.7　标记 div#conversation　聊天记录
36.9　标记 div#conversation-content
38.7　标记 div#chat-actions.chat-actions
39.7　标记 div#bottom-bar
40.9　标记 div#chat-error.station-error　status
41.9　标记 form#composer.composer　写消息
42.11　标记 textarea#message.station-input　消息
43.11　标记 div#composer-actions
46.7　标记 span#chat-announcement.sr-only　status
48.5　标记 main#onboarding　设置
50.3　标记 div#startup-error.station-error　alert
```

## settings.css

`程序/settings.css`

旧原型 · 原清单未列入 · 直接引用 index.html

```text
1.1　样式 #onboarding
6.1　样式 .settings-rail
13.1　样式 .settings-tabs
14.1　样式 .settings-tabs > button
15.1　样式 .settings-tabs > button:focus-visible
16.1　样式 .settings-main
17.1　样式 .setting-page
18.1　样式 .setting-page > h1
19.1　样式 .setting-page:not([hidden])
20.1　条件或定义 @keyframes settings-in
20.26　样式 from
20.49　样式 to
21.1　样式 .settings-form
22.1　样式 .setting-section
23.1　样式 .setting-section + .setting-section
24.1　样式 .setting-section > h2
25.1　样式 .setting-actions
26.1　样式 .setting-status
27.1　样式 .setting-status.station-error
28.1　样式 .profile-pair, .setting-grid
34.1　样式 .profile-identity
35.1　样式 .profile-portrait
35.21　变量 --eyra-avatar　69px
36.1　样式 .profile-fields, .background-fields, .connection-fields
37.1　样式 .profile-background
45.1　样式 .profile-background > div:first-child
51.1　样式 .profile-background::before
58.1　样式 .profile-background-chat
69.1　样式 .appearance-sample
79.1　样式 .appearance-sample > .chat-entry
80.1　样式 .setting-color
88.1　样式 .setting-color input
89.1　样式 .setting-color input::-webkit-color-swatch-wrapper
90.1　样式 .setting-color input::-webkit-color-swatch
91.1　样式 .setting-color:focus-within
92.1　样式 .setting-switch
93.1　样式 .connection-key
94.1　样式 .connection-fields
95.1　样式 .prompt-editor
96.1　样式 .request-list
97.1　样式 .request-list table
98.1　样式 .request-list :is(td, th)
99.1　样式 .request-list th
100.1　样式 .request-list td:nth-child(1), .request-list td:nth-child(4), .request-list td:nth-child(5)
101.1　样式 .request-list tr[data-status=failed] td:nth-child(4)
102.1　条件或定义 @media (max-width: 850px)
103.3　样式 .profile-pair
105.1　条件或定义 @media (max-width: 660px)
106.3　样式 #onboarding
107.3　样式 .settings-rail
108.3　样式 .settings-tabs
109.3　样式 .settings-tabs > button
110.3　样式 .settings-tabs > button svg
111.3　样式 .setting-page
113.1　条件或定义 @media (max-width: 465px)
114.3　样式 .setting-grid
115.3　样式 .settings-tabs > button
116.3　样式 .setting-section + .setting-section
```

## settings.mjs

`程序/settings.mjs`

旧原型 · 原清单未列入 · 直接引用 desktop.mjs

```text
14.24　创建或交互 el　'input'
18.19　创建或交互 el　'section'
19.29　创建或交互 el　'h2'
25.19　创建或交互 el　'footer'
25.77　创建或交互 el　'span'
26.3　创建或交互 status.setAttribute　'role'
31.3　创建或交互 form.addEventListener　'input'
31.67　创建或交互 status.classList.remove　'station-error'
32.3　动态状态 form.onsubmit　async event => { event.preventDefault(); if (button.disabled) return; status.textContent = ''; button.disabled = true; try { aw…
36.5　动态状态 button.disabled　true
38.57　创建或交互 status.classList.add　'station-error'
39.15　动态状态 button.disabled　false
45.16　创建或交互 el　'form'
45.87　创建或交互 el　'div'
49.19　创建或交互 el　'div'
50.22　创建或交互 el　'span'
50.63　创建或交互 el　'div'
56.5　创建或交互 name.addEventListener　'input'
62.51　创建或交互 el　'div'
63.24　创建或交互 el　'div'
63.49　创建或交互 el　'div'
65.3　创建或交互 preview.setAttribute　'aria-hidden'
66.22　创建或交互 el　'div'
66.69　创建或交互 el　'div'
80.5　创建或交互 preview.style.setProperty　'--sample-image'
81.5　创建或交互 preview.style.setProperty　'--sample-blur'
82.5　创建或交互 preview.style.setProperty　'--sample-shade'
83.5　创建或交互 preview.style.setProperty　'--sample-chat'
84.5　创建或交互 preview.style.setProperty　'--sample-chat-shade'
99.16　创建或交互 el　'form'
99.54　创建或交互 el　'div'
100.3　创建或交互 sample.setAttribute　'aria-hidden'
102.53　创建或交互 el　'div'
103.16　创建或交互 el　'select'
105.59　创建或交互 el　'span'
105.108　创建或交互 el　'span'
106.3　创建或交互 hex.setAttribute　'aria-hidden'
109.30　创建或交互 el　'div'
120.18　创建或交互 el　'input'
122.21　创建或交互 el　'label'
123.20　创建或交互 el　'span'
125.3　动态状态 font.onchange　color.oninput = motion.onchange = paint
125.19　动态状态 color.oninput　motion.onchange = paint
125.35　动态状态 motion.onchange　paint
143.5　创建或交互 sample.replaceChildren　messageRow({ name: profile.name, source: mediaSource(media, profile.userAvatar), text: '晚安，明天见。', author: 'user', preview: true…
150.3　动态状态 reset.onclick　() => { load(read().defaults.appearance); status.textContent = ''; }
158.16　创建或交互 el　'form'
162.18　创建或交互 el　'div'
162.60　创建或交互 el　'div'
171.5　动态状态 clear.hidden　!saved.hasKey
172.5　创建或交互 clear.setAttribute　'aria-pressed'
176.3　动态状态 clear.onclick　() => { clearKey = !clearKey; clear.setAttribute('aria-pressed', String(clearKey)); clear.firstElementChild.textContent = clear…
178.5　创建或交互 clear.setAttribute　'aria-pressed'
184.3　动态状态 key.id　'connection-secret'
185.20　创建或交互 el　'div'
185.59　创建或交互 el　'label'
199.16　创建或交互 el　'form'
199.79　创建或交互 el　'textarea'
212.3　动态状态 reset.onclick　() => { input.value = initial.defaults.prompt; input.focus(); status.textContent = ''; }
217.16　创建或交互 el　'div'
217.51　创建或交互 el　'p'
218.17　创建或交互 el　'table'
220.18　创建或交互 el　'th'
233.5　动态状态 empty.hidden　Boolean(requests.length)
233.46　动态状态 list.hidden　!requests.length
234.5　创建或交互 body.replaceChildren　...requests.map(request => { const row = el('tr'); row.dataset.status = request.status; const values = [time.format(request.at)…
235.19　创建或交互 el　'tr'
236.7　动态状态 row.dataset.status　request.status
239.46　创建或交互 el　'td'
248.16　创建或交互 el　'aside'
248.53　创建或交互 el　'div'
249.3　动态状态 tabs.id　'settings-tabs'
250.3　创建或交互 tabs.setAttribute　'aria-label'
252.16　创建或交互 el　'div'
253.3　动态状态 main.id　'settings-body'
256.19　创建或交互 el　'section'
257.5　动态状态 panel.id　'settings-' + id
258.5　动态状态 panel.hidden　true
259.5　动态状态 panel.tabIndex　-1
260.5　创建或交互 panel.setAttribute　'role'
261.18　创建或交互 el　'h1'
277.41　动态状态 panel.hidden　id !== name
278.5　创建或交互 panels.get(id).setAttribute　'aria-labelledby'
282.5　创建或交互 tabs.setAttribute　'aria-orientation'
284.3　创建或交互 window.addEventListener　'resize'
```
