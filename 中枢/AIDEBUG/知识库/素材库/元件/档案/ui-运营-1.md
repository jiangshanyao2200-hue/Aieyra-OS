# 界面 · 运营

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## editor.mjs

`核心/OS/Program/operations/editor.mjs`

产品与共享层 · 原清单未列入 · 直接引用 operations.mjs

```text
9.3　动态状态 panel.hidden　true
9.21　动态状态 panel.style.width　''
9.42　动态状态 panel.style.height　''
9.97　创建或交互 panel.replaceChildren
20.3　动态状态 panel.hidden　false
20.22　创建或交互 panel.setAttribute　'aria-label'
21.11　创建或交互 el　'div'
21.47　创建或交互 el　'strong'
22.15　创建或交互 el　'div'
22.35　动态状态 error.hidden　true
22.53　创建或交互 error.setAttribute　'role'
23.14　创建或交互 el　'div'
23.64　创建或交互 el　'p'
24.3　创建或交互 panel.replaceChildren　h
30.39　动态状态 b.disabled　true
30.55　动态状态 s.error.hidden　true
31.47　动态状态 s.error.hidden　false
32.12　动态状态 b.disabled　false
36.13　创建或交互 el　'label'
36.42　创建或交互 el　options?'select':type==='textarea'?'textarea':'input'
37.75　创建或交互 el　'option'
41.14　创建或交互 el　'span'
43.39　创建或交互 el　'div'
55.88　创建或交互 el　'small'
55.127　创建或交互 icon　'open'
68.21　动态状态 name.onkeydown　e=>{if(e.key==='Enter'&&!e.isComposing)submit.click();}
70.33　创建或交互 el　'small'
70.66　创建或交互 el　'code'
73.18　创建或交互 el　'p'
79.14　创建或交互 el　'div'
80.14　创建或交互 el　'div'
87.55　创建或交互 el　'small'
92.28　创建或交互 el　'h3'
97.12　创建或交互 el　'details'
97.35　创建或交互 el　'summary'
106.17　创建或交互 el　'p'
113.18　创建或交互 el　'p'
113.59　创建或交互 el　'small'
119.15　创建或交互 el　'div'
121.18　创建或交互 el　'h3'
124.14　创建或交互 el　'div'
124.43　创建或交互 el　'div'
126.35　创建或交互 form.querySelectorAll　'[name]'
147.8　创建或交互 preview.replaceChildren　view(p,collect(),{...context(p),preview:true})
148.10　创建或交互 preview.replaceChildren　el('p','ops-muted','填写完整后显示预览')
148.34　创建或交互 el　'p'
151.34　动态状态 s.error.hidden　true
152.13　动态状态 s.error.hidden　false
155.4　创建或交互 form.replaceChildren
158.39　动态状态 json.className　'ops-code'
159.17　创建或交互 el　'small'
167.6　动态状态 source.onchange　()=>{spec={kind:k,title:name.value,source:source.value,wide:form.querySelector('[name=width]').value==='full',accent:form.query…
167.82　创建或交互 form.querySelector　'[name=width]'
167.139　创建或交互 form.querySelector　'[name=accent]'
203.3　动态状态 form.oninput　redraw
211.4　动态状态 up.disabled　idx===0
211.24　动态状态 down.disabled　idx===p.widgets.length-1
230.3　动态状态 auth.onchange　()=>{secret.value='';key='';pick.textContent='选择私钥文件';pick.hidden=auth.value!=='key';secret.parentElement.hidden=auth.value==='…
230.71　动态状态 pick.hidden　auth.value!=='key'
230.102　动态状态 secret.parentElement.hidden　auth.value==='agent'
231.70　创建或交互 el　'p'
251.17　创建或交互 el　'div'
252.18　创建或交互 el　'strong'
259.17　创建或交互 el　'p'
284.32　创建或交互 el　'div'
285.4　创建或交互 progress.setAttribute　'role'
286.28　动态状态 t.body.inert　true
296.23　创建或交互 el　'strong'
296.51　创建或交互 el　'code'
314.5　动态状态 t.error.hidden　false
319.36　动态状态 t.body.inert　!!t.needsReview
323.18　创建或交互 el　'strong'
323.46　创建或交互 el　'p'
325.30　创建或交互 el　'p'
329.18　创建或交互 el　'p'
332.17　创建或交互 el　'h3'
334.83　创建或交互 el　'small'
337.17　创建或交互 el　'div'
341.4　创建或交互 aliases.replaceChildren
346.49　创建或交互 el　'p'
350.17　创建或交互 el　'p'
354.15　创建或交互 el　'dl'
355.34　创建或交互 el　'dt'
355.48　创建或交互 el　'dd'
362.15　创建或交互 el　'div'
363.44　创建或交互 el　'p'
364.42　创建或交互 el　'p'
365.16　创建或交互 el　'p'
370.17　创建或交互 el　'p'
```

## module-editor.mjs

`核心/OS/Program/operations/module-editor.mjs`

产品与共享层 · 原清单未列入 · 直接引用 editor.mjs

```text
3.20　标记 div.row
3.37　标记 strong
3.58　标记 b.number
3.98　标记 div.row.line
3.137　标记 b
3.150　标记 span.chip
3.182　标记 button
16.15　创建或交互 el　'input'
16.87　动态状态 input.hidden　true
18.28　创建或交互 el　'small'
22.17　创建或交互 el　'div'
31.4　创建或交互 preview.replaceChildren
31.30　动态状态 s.error.hidden　true
33.27　创建或交互 el　'table'
33.58　创建或交互 el　'div'
35.15　创建或交互 el　'tr'
35.57　创建或交互 el　i?'td':'th'
37.41　创建或交互 el　'small'
38.29　创建或交互 el　'small'
40.3　动态状态 source.oninput　()=>{format='';previewRows();}
52.46　动态状态 s.error.hidden　false
54.3　动态状态 input.onchange　()=>void read(input.files[0])
55.66　创建或交互 drop.addEventListener　event
56.43　创建或交互 drop.classList.toggle　'is-over'
59.22　创建或交互 el　'p'
75.17　创建或交互 el　'p'
93.36　动态状态 html.className　'ops-code'
96.36　动态状态 code.className　'ops-code'
97.14　创建或交互 el　'details'
97.40　创建或交互 el　'summary'
97.67　创建或交互 el　'p'
97.142　标记 button
98.17　创建或交互 el　'div'
108.5　创建或交互 preview.replaceChildren　el('small','ops-muted',m.rows?.length?'已有数据预览':'字段占位预览 · 不写入数据')
108.29　创建或交互 el　'small'
109.14　创建或交互 preview.replaceChildren　el('p','is-warn',e.message)
109.38　创建或交互 el　'p'
111.41　动态状态 n.oninput　render
137.59　创建或交互 el　'p'
141.17　创建或交互 el　'strong'
141.41　创建或交互 el　'code'
145.19　创建或交互 el　'p'
148.18　创建或交互 el　'p'
149.23　创建或交互 el　'p'
164.26　创建或交互 el　'p'
164.52　创建或交互 el　'code'
```

## module-view.mjs

`核心/OS/Program/operations/module-view.mjs`

产品与共享层 · 原清单未列入 · 直接引用 widgets.mjs

```text
13.62　标记 section
36.40　创建或交互 doc.createTextNode　fill(node.nodeValue,item)
44.15　创建或交互 el　tag
49.7　创建或交互 dest.classList.add　'opv-'+c
57.24　动态状态 dest.disabled　preview
58.5　创建或交互 dest.addEventListener　'click'
66.17　创建或交互 el　'div'
66.46　创建或交互 el　'table'
66.75　创建或交互 el　'thead'
66.90　创建或交互 el　'tr'
66.104　创建或交互 el　'tbody'
68.40　创建或交互 el　'th'
69.28　创建或交互 el　'th'
72.15　创建或交互 el　'tr'
74.16　创建或交互 el　'td'
77.16　创建或交互 el　'td'
79.60　动态状态 b.disabled　preview
96.13　创建或交互 el　'div'
96.50　创建或交互 el　'div'
96.76　创建或交互 el　'div'
97.16　创建或交互 el　'input'
97.88　创建或交互 search.setAttribute　'aria-label'
116.4　创建或交互 content.replaceChildren
116.30　创建或交互 foot.replaceChildren
119.35　创建或交互 el　'p'
120.16　创建或交互 el　'small'
124.6　动态状态 prev.disabled　!state.page
124.32　动态状态 next.disabled　state.page===pages-1
129.3　创建或交互 search.addEventListener　'input'
130.84　创建或交互 el　'small'
```

## operations.css

`核心/OS/Program/operations/operations.css`

产品与共享层 · 原清单未列入

```text
2.1　样式 #desktop-dock #dock-operations
3.1　样式 #view-content > #operations-module-view
4.2　变量 --op-fg　#f1f5fb
4.18　变量 --op-sub　#acbbcf
4.35　变量 --op-dim　#8597af
4.52　变量 --op-line　#e8f2ff20
5.2　变量 --op-tint　#ffffff0a
5.22　变量 --op-mint　#79dec6
5.40　变量 --op-warn　#ffc277
5.58　变量 --op-rose　#ff9990
11.1　样式 #operations-module-view
12.2　样式 & [hidden]
13.2　样式 & *,& *::before,& *::after
14.2　样式 & :is(button,input,textarea,select)
15.2　样式 & :is(.ops-frame,.ops-inspector,.ops-empty,.ops-error,.canvas-actions) button
19.2　样式 & :is(.ops-frame,.ops-inspector,.ops-empty,.ops-error,.canvas-actions) button:hover:not(:disabled)
20.2　样式 & button:focus-visible,& summary:focus-visible
21.2　样式 & button:disabled
22.2　样式 & :is(.ops-frame,.ops-inspector,.canvas-actions) button.ops-icon-btn
23.2　样式 & :is(.ops-frame,.ops-inspector,.ops-empty,.ops-error) button.ops-primary
24.2　样式 & :is(.ops-frame,.ops-inspector,.ops-empty,.ops-error) button.ops-primary:hover:not(:disabled)
25.2　样式 & button.ops-danger
26.2　样式 & button.ops-inline
27.2　样式 & .ops-icon
28.2　样式 & .ops-viewport
29.2　样式 & .ops-viewport[data-moving]
30.2　样式 & .ops-world
31.2　样式 & .ops-frame
37.2　样式 & .ops-project-head,& .ops-widget-head,& .ops-project-actions,& .ops-side-title,& .ops-toolbar,& .ops-buttons,& .ops-group-head,& .ops-row
40.2　样式 & [data-handle]
41.2　样式 & [data-dragging]
42.2　样式 & .ops-frame[data-dragging]
43.2　样式 & .ops-frame[data-dragging] *
44.2　样式 & [data-drop]
45.2　样式 & .ops-project-head
46.2　样式 & .ops-project-head>.ops-icon
47.2　样式 & .ops-project-head>strong
48.2　样式 & .ops-project-actions
49.2　样式 & .ops-project-actions .ops-add
50.2　样式 & .ops-grid
51.2　样式 & .ops-tile
52.3　变量 --accent　var(--op-mint)
55.2　样式 & [data-accent=blue]
55.23　变量 --accent　#89baff
56.2　样式 & [data-accent=amber]
56.24　变量 --accent　var(--op-warn)
57.2　样式 & [data-accent=lilac]
57.24　变量 --accent　#c8b2ff
58.2　样式 & [data-accent=rose]
58.23　变量 --accent　var(--op-rose)
59.2　样式 & .ops-grid>.ops-tile:only-child,& .ops-grid>.ops-tile[data-wide]
60.2　样式 & .ops-tile:is([data-kind=new_api],[data-kind=groups])
61.2　样式 & .ops-widget-head
62.2　样式 & .ops-widget-head>strong
63.2　样式 & .ops-widget-head>.ops-icon
64.2　样式 & .ops-widget-head .ops-icon-btn
65.2　样式 & .ops-widget-head button.ops-bonus
66.2　样式 & .ops-widget-head button.ops-bonus[aria-pressed=true]
67.2　样式 & .ops-tile-body
68.2　样式 & .ops-tile-body>.ops-inline
69.2　样式 & .ops-metrics
70.2　样式 & .ops-kpi
71.2　样式 & .ops-kpi+.ops-kpi
72.2　样式 & .ops-kpi strong
73.2　样式 & .ops-kpi:first-child strong
74.2　样式 & small
75.2　样式 & .ops-muted,& .ops-notes p
76.2　样式 & .ops-toolbar
77.2　样式 & .ops-frame.ops-received
78.2　样式 & .ops-plot.ops-history
79.2　样式 & .ops-sampled[data-stale]
80.2　样式 & .ops-sampled
81.2　样式 & .ops-aliases
82.2　样式 & .ops-servers
83.2　样式 & .ops-usage
84.2　样式 & .ops-usage b
85.2　样式 & .ops-track
86.2　样式 & .ops-track>i
87.2　样式 & .ops-track>i.is-alert
88.2　样式 & .ops-plot
89.2　样式 & .ops-groups
90.2　样式 & .ops-groups button.ops-group
91.2　样式 & .ops-group-head b
92.2　样式 & .ops-group-head .ops-icon
93.2　样式 & .ops-group-head .ops-flag
94.2　样式 & .ops-row
95.2　样式 & .ops-row strong
96.2　样式 & .ops-spark
97.2　样式 & .ops-spark i
98.2　样式 & .ops-number
99.2　样式 & .ops-number strong
100.2　样式 & .ops-note,& .ops-list
101.2　样式 & .ops-list
102.2　样式 & .ops-list li::marker
103.2　样式 & .is-warn
104.2　样式 & .ops-grid button.ops-placeholder
105.2　样式 & .ops-zoom
106.2　样式 & .canvas-actions .ops-icon-btn
107.2　样式 & .ops-level
108.2　样式 & button.ops-locate
109.2　样式 & button.ops-locate:hover
110.2　样式 & button.ops-locate svg
111.2　样式 & .ops-side-body[inert] button
112.2　样式 & .ops-probe-progress
113.2　样式 & .ops-probe-progress::before
114.2　样式 & .ops-msg button.ops-inline
115.2　样式 & .ops-toast
116.2　条件或定义 @container (max-width:410px)
116.31　样式 & button.ops-locate
117.2　样式 & .ops-zoom .ui-icon-button svg
118.2　样式 & .ops-module-tools .ops-filter
119.2　样式 & .ops-filter::placeholder
120.2　样式 & .ops-inspector
123.2　样式 & .ops-side-title
124.2　样式 & .ops-side-title strong
125.2　样式 & .ops-side-body,& .ops-form
126.2　样式 & .ops-side-body
127.2　样式 & .ops-side-body>.ops-buttons:has(.ops-primary)
128.2　样式 & .ops-side-body>.ops-buttons:has(.ops-primary):not(:last-child)
129.2　样式 & .ops-side-body .ops-preview+.ops-buttons:has(.ops-primary)
130.2　样式 & .ops-preview .ops-tile
131.2　样式 & .ops-side-body h3
132.2　样式 & .ops-library
133.2　样式 & .ops-inspector button:is(.ops-choice,.ops-pick)
134.2　样式 & .ops-inspector button.ops-pick
135.2　样式 & .ops-inspector button.ops-pick svg
136.2　样式 & .ops-choice small
137.2　样式 & .ops-inspector details summary
138.2　样式 & .ops-buttons
139.2　样式 & .ops-field
140.2　样式 & .ops-field :is(input,select,textarea)
141.2　样式 & .ops-field :is(input,select,textarea):focus
142.2　样式 & .ops-field textarea.ops-code
143.2　样式 & .ops-preview .ops-metrics
144.2　样式 & .ops-preview .ops-kpi+.ops-kpi
145.2　样式 & .ops-preview .ops-kpi strong
146.2　样式 & .ops-preview
147.2　样式 & .ops-preview .ops-widget-head
148.2　样式 & .ops-facts
149.2　样式 & .ops-facts dt
150.2　样式 & .ops-facts dd
151.2　样式 & .ops-msg
153.2　条件或定义 @container (min-width:1150px)
154.3　样式 & .ops-viewport:has(~ .ops-inspector:not([hidden]))
155.3　样式 & .ops-zoom:has(~ .ops-inspector:not([hidden]))
156.3　样式 & .ops-inspector:not([hidden])~.ops-toast
156.45　变量 --caption-center　calc(50% - 200px)
156.80　变量 --caption-width　calc(100% - 438px)
158.2　样式 & .ops-toast
158.15　变量 --caption-position　absolute
158.43　变量 --caption-bottom　66px
159.2　样式 & :is(.ops-empty,.ops-error)
161.1　样式 #operations-module-view
162.2　样式 & .ops-empty
163.2　样式 & .ops-empty>.ops-icon
164.2　样式 & .ops-empty strong
165.2　样式 & .ops-empty p
166.2　样式 & .ops-start,& .ops-connect
167.2　样式 & .ops-start
168.2　样式 & .ops-start button.ops-choice,& .ops-connect button.ops-way,& .ops-inspector button.ops-drop
172.2　样式 & .ops-connect button.ops-way
173.2　样式 & .ops-way .ops-icon,& .ops-start .ops-icon,& .ops-drop .ops-icon
174.2　样式 & .ops-way small
175.2　样式 & .ops-inspector button.ops-drop
176.2　样式 & .ops-inspector button.ops-drop.is-over
177.2　样式 & .ops-folder
178.2　样式 & .ops-module-tools,& .ops-module-foot
179.2　样式 & .ops-module-tools:not(:empty)
180.2　样式 & .ops-module-tools .ops-filter
181.2　样式 & .ops-module-foot
182.2　样式 & .ops-module-foot small,& .ops-source
183.2　样式 & .ops-frame button.ops-review,& .ops-inspector button.ops-review
184.2　样式 & .ops-table-wrap
185.2　样式 & .ops-sheet-preview
186.2　样式 & .ops-sheet-preview .ops-table-wrap
187.2　样式 & .ops-html
188.2　样式 & .ops-html :is(h2,h3,h4,p,ul,ol)
189.2　样式 & .ops-table,& .ops-html table
190.2　样式 & :is(.ops-html,.ops-table) :is(th,td)
191.2　样式 & :is(.ops-html,.ops-table) th
192.2　样式 & .ops-table td:has(button)
193.2　样式 & .ops-numeric
194.2　样式 & .ops-html .opv-row
195.2　样式 & .ops-html .opv-stack
196.2　样式 & .ops-html .opv-grid
197.2　样式 & .ops-html .opv-card
198.2　样式 & .ops-html .opv-line
199.2　样式 & .ops-html .opv-number
200.2　样式 & .ops-html .opv-muted
201.2　样式 & .ops-html .opv-good
202.2　样式 & .ops-html .opv-warn
203.2　样式 & .ops-html .opv-chip
204.2　样式 & .ops-tile .ops-html button
205.2　样式 & .ops-html button:disabled
207.1　条件或定义 @container (max-width:730px)
208.2　样式 #operations-module-view
209.3　样式 & .ops-frame
210.3　样式 & .ops-grid
211.3　样式 & .ops-groups
212.3　样式 & .ops-metrics
213.3　样式 & .ops-kpi:nth-child(3)
214.3　样式 & .ops-inspector
215.3　样式 & .ops-zoom
218.1　条件或定义 @container (min-width:550px) and (max-width:730px)
219.2　样式 #operations-module-view .ops-frame.ops-monitor
220.2　样式 #operations-module-view .ops-monitor .ops-grid
221.2　样式 #operations-module-view .ops-monitor .ops-usage
222.2　样式 #operations-module-view .ops-monitor .ops-tile
224.1　条件或定义 @keyframes ops-in
224.19　样式 from
224.60　样式 to
225.1　样式 body.reduce-motion #operations-module-view .ops-inspector
226.1　条件或定义 @media(prefers-reduced-motion:reduce)
226.39　样式 #operations-module-view .ops-inspector
227.1　样式 #operations-module-view
228.2　样式 & .ops-frame
228.15　变量 --panel-accent　var(--op-mint)
229.2　样式 & .ops-frame[data-expanded=false]
230.2　样式 & .ops-frame:is(:focus-within,:has(.ops-inspector:not([hidden])),[data-resizing])
231.2　样式 & .ops-frame[data-canvas-focus]
232.2　样式 & :is(.ops-project-head,.ops-widget-head)
233.2　样式 & .ops-grid
234.2　样式 & .ops-tile
235.2　样式 & .ops-grid>.ops-tile[data-expanded=true]
235.93　变量 --panel-accent　var(--accent)
236.2　样式 & .ops-tile[data-expanded=true]>.ops-tile-body
237.2　样式 & button.ops-expand
238.2　样式 & button.ops-expand svg
239.2　样式 & button.ops-expand[aria-expanded=true] svg
240.2　样式 & button.canvas-resize
241.2　样式 & .ops-grid>.ops-inspector
242.2　样式 & .ops-inspector .ops-side-body
244.1　条件或定义 @container op-project (max-width:620px)
244.41　样式 #operations-module-view .ops-frame:not(.ops-monitor) .ops-grid
```

## operations.mjs

`核心/OS/Program/operations/operations.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas

```text
13.33　创建或交互 doc.getElementById　'operations-module-view'
13.85　创建或交互 doc.getElementById　'dock-operations'
18.17　创建或交互 el　'div'
18.48　创建或交互 el　'div'
18.76　创建或交互 el　'aside'
19.14　创建或交互 el　'div'
19.40　创建或交互 el　'div'
20.2　动态状态 viewport.dataset.localZoom　''
20.32　动态状态 viewport.tabIndex　0
20.52　创建或交互 viewport.setAttribute　'aria-label'
21.2　动态状态 panel.hidden　hint.hidden=true
21.15　动态状态 hint.hidden　true
21.32　创建或交互 hint.setAttribute　'role'
21.67　创建或交互 panel.setAttribute　'role'
22.25　创建或交互 root.replaceChildren　viewport
27.3　动态状态 changedHint.hidden　true
29.2　动态状态 changedHint.hidden　true
36.35　动态状态 panel.style.width　''
36.56　动态状态 panel.style.height　''
44.2　动态状态 bar.controls.scale.className　'ops-level'
44.43　动态状态 bar.controls.scale.onclick　()=>focus()
46.3　动态状态 world.style.transform　'translate3d('+x+'px,'+y+'px,0) scale('+scale+')'
50.82　动态状态 viewport.dataset.moving　'true'
53.32　创建或交互 doc.querySelector　'dialog:modal'
64.46　动态状态 hint.hidden　false
64.130　动态状态 hint.hidden　true
77.62　动态状态 changedHint.hidden　true
115.4　动态状态 node.style.width　value?.width?value.width+'px':''
116.4　动态状态 node.style.height　value?.height?value.height+'px':''
128.6　动态状态 frame.style.width　extra?width+'px':start.width
138.23　动态状态 grip.grip.hidden　!open
146.22　创建或交互 toggle.setAttribute　'aria-expanded'
147.4　创建或交互 toggle.setAttribute　'aria-label'
148.4　动态状态 node.dataset.expanded　String(on)
150.17　动态状态 node.querySelector('.ops-grid').hidden　!on
150.17　创建或交互 node.querySelector　'.ops-grid'
166.47　创建或交互 toggle.classList.add　'ops-expand'
167.14　创建或交互 head.querySelector　'.ops-project-actions'
175.21　动态状态 panel.dataset.spatialCard　''
199.16　创建或交互 el　'section'
199.42　动态状态 frame.dataset.project　p.id
199.69　创建或交互 frame.setAttribute　'aria-label'
200.12　创建或交互 el　'div'
201.15　创建或交互 el　'strong'
202.18　创建或交互 el　'div'
207.13　创建或交互 icon　'folder'
208.15　创建或交互 el　'div'
210.71　动态状态 tile.dataset.index　index
210.96　动态状态 tile.dataset.widget　w.id
212.24　创建或交互 tile.querySelector　'.ops-widget-head'
214.37　创建或交互 el　'p'
215.168　创建或交互 frame.classList.add　'ops-monitor'
216.25　动态状态 frame.dataset.spatialCard　''
220.4　动态状态 frame.style.translate　p.x+'px '+p.y+'px'
222.3　创建或交互 world.replaceChildren　tree
223.47　动态状态 changedHint.hidden　true
224.3　创建或交互 root.querySelector　'.ops-empty'
226.16　创建或交互 el　'div'
227.17　创建或交互 el　'p'
266.5　动态状态 changedHint.hidden　false
266.30　动态状态 changedHint.dataset.project　changed.id
273.6　创建或交互 frame.classList.add　'ops-received'
274.25　创建或交互 frame.classList.remove　'ops-received'
301.4　创建或交互 root.querySelector　'.ops-error'
306.5　创建或交互 root.querySelector　'.ops-error'
307.17　创建或交互 el　'div'
307.52　创建或交互 el　'p'
311.2　创建或交互 button.addEventListener　'click'
315.3　创建或交互 button.setAttribute　'aria-expanded'
318.4　创建或交互 button.setAttribute　'aria-current'
322.26　创建或交互 world.querySelectorAll　'.ops-sampled[data-at]'
330.2　创建或交互 doc.addEventListener　'aieyra-operations-receipt'
334.2　创建或交互 doc.addEventListener　'workspace-view-change'
335.2　创建或交互 doc.addEventListener　'visibilitychange'
337.2　创建或交互 viewport.addEventListener　'focusin'
348.2　创建或交互 viewport.addEventListener　'wheel'
349.37　创建或交互 doc.querySelector　'dialog:modal'
360.2　创建或交互 root.addEventListener　'keydown'
361.84　创建或交互 doc.querySelector　'dialog:modal'
```

## widgets.mjs

`核心/OS/Program/operations/widgets.mjs`

产品与共享层 · 原清单未列入 · 直接引用 operations.mjs

```text
17.36　创建或交互 doc.createElement　t
17.57　动态状态 a.className　c
18.34　创建或交互 doc.createElementNS　tag
18.129　创建或交互 a.setAttribute　k
20.11　创建或交互 svg　'svg'
21.12　创建或交互 svg　'path'
24.11　创建或交互 el　'button'
25.22　创建或交互 icon　symbol
25.54　创建或交互 el　'span'
26.12　创建或交互 b.addEventListener　'click'
28.94　创建或交互 b.setAttribute　'aria-label'
37.2　创建或交互 node.toggleAttribute　'data-stale'
45.11　创建或交互 el　'div'
45.40　创建或交互 el　'span'
45.60　创建或交互 el　'strong'
46.20　创建或交互 el　'small'
49.59　创建或交互 svg　'svg'
50.41　创建或交互 svg　'line'
53.17　创建或交互 svg　'path'
54.5　创建或交互 svg　'path'
58.20　创建或交互 svg　'rect'
59.5　创建或交互 svg　'circle'
60.16　创建或交互 svg　'title'
66.14　创建或交互 el　'article'
66.39　动态状态 tile.dataset.kind　w.kind
66.64　动态状态 tile.dataset.accent　w.accent||'mint'
66.111　动态状态 tile.dataset.wide　''
67.11　创建或交互 el　'div'
67.45　创建或交互 el　'strong'
68.12　创建或交互 icon　w.kind
70.4　动态状态 h.dataset.handle　'widget'
73.28　创建或交互 sim.setAttribute　'aria-pressed'
77.14　创建或交互 el　'div'
78.36　创建或交互 el　'p'
83.64　创建或交互 el　'div'
84.15　创建或交互 el　'small'
85.34　创建或交互 time.classList.add　'is-warn'
86.24　创建或交互 h.querySelector　'button'
92.26　创建或交互 el　'div'
94.16　创建或交互 el　'div'
94.44　创建或交互 el　'div'
94.71　创建或交互 el　'i'
95.5　动态状态 fill.style.width　(v||0)+'%'
95.42　动态状态 fill.className　'is-alert'
96.17　创建或交互 el　'span'
96.42　创建或交互 el　'b'
98.12　创建或交互 el　'div'
98.45　创建或交互 el　'small'
104.16　创建或交互 el　'div'
107.5　创建或交互 card.setAttribute　'aria-label'
108.16　创建或交互 el　'span'
108.49　创建或交互 el　'span'
109.17　创建或交互 el　'b'
110.31　创建或交互 el　'small'
111.17　创建或交互 icon　'open'
112.17　创建或交互 el　'strong'
112.63　创建或交互 el　'span'
113.16　创建或交互 el　'small'
114.16　创建或交互 el　'span'
115.41　创建或交互 el　'i'
115.49　动态状态 bar.style.height　(n?Math.max(10,n/max*100):4)+'%'
120.16　创建或交互 el　'p'
122.15　创建或交互 el　'ol'
122.78　创建或交互 el　'li'
126.13　创建或交互 el　'div'
126.45　创建或交互 el　'strong'
126.72　创建或交互 el　'span'
133.7　创建或交互 graph.classList.add　'ops-history'
136.20　创建或交互 el　'small'
139.7　动态状态 reading.dataset.at　String(at)
139.37　动态状态 reading.dataset.count　String(Math.max(1,points.length))
145.18　创建或交互 el　'div'
145.44　创建或交互 el　'i'
145.52　动态状态 bar.style.width　Math.max(0,Math.min(100,100*(value||0)/w.goal))+'%'
146.24　创建或交互 el　'small'
151.38　创建或交互 el　'small'
153.23　创建或交互 el　'small'
157.13　创建或交互 el　'div'
157.46　创建或交互 el　'small'
157.82　创建或交互 el　'small'
157.137　创建或交互 el　'small'
166.16　创建或交互 el　'small'
```
