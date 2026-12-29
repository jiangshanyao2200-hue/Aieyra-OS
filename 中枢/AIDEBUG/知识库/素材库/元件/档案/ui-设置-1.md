# 界面 · 设置

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## look-layout.mjs

`核心/OS/Program/settings/look-layout.mjs`

产品与共享层 · 原清单未列入 · 直接引用 look.mjs

```text
18.35　创建或交互 root.querySelectorAll　'[data-look-field]'
21.34　创建或交互 doc.createElement　'div'
34.2　动态状态 root.dataset.tab　tab
35.37　动态状态 grid.dataset.group　name
35.61　动态状态 grid.className　'look-grid '+name
```

## look.css

`核心/OS/Program/settings/look.css`

产品与共享层 · 原清单未列入 · 直接引用 look.css

```text
17.1　样式 body[data-os-appearance] .chat-text, body[data-os-appearance]:is([data-form=chat],[data-form=work]) #screen #voice
18.81　变量 --region-paragraph　var(--os-assistant-paragraph,12px)
19.1　样式 body[data-os-appearance][data-form=folded] #screen #voice
20.1　样式 body[data-os-appearance] .chat-entry.eyra .chat-text
21.1　样式 body[data-os-appearance] .chat-entry.user .chat-text
24.2　变量 --region-paragraph　var(--os-user-paragraph)
26.1　样式 body[data-os-appearance] :is(#message,.gv-composer textarea)
26.64　变量 --region-font　var(--os-assistant-font)
28.1　样式 body .chat-entry.user .chat-name
32.1　样式 body #onboarding .look-stage
32.32　变量 --chat-axis　max(var(--eyra-avatar,80px),var(--user-avatar,44px))
33.1　样式 body #onboarding .look-screen
34.1　条件或定义 @property --look-bg
35.1　样式 body #onboarding .look-screen::before
36.1　样式 body #onboarding .look-screen::after
43.1　样式 body #onboarding .look-stage:is([data-tab=text],[data-tab=people]) .look-screen
46.1　样式 body #onboarding .look-stage:is([data-tab=text],[data-tab=people]) .look-screen::before
49.1　样式 body #onboarding .look-stage:is([data-tab=text],[data-tab=people]) .look-screen::after
50.1　样式 body #onboarding .look-column
53.1　样式 body #onboarding .look-stage[data-tab=sidebar] .look-screen
54.1　样式 body #onboarding .look-stage[data-tab=sidebar] .look-screen::after
57.1　样式 body #onboarding .look-stage[data-tab=sidebar] .look-column
58.2　变量 --chat-veil　var(--look-chat-veil,.18)
58.40　变量 --chat-blur　var(--look-chat-blur,12px)
65.1　样式 body #onboarding .look-window
66.1　条件或定义 @media(max-width:760px),(max-height:560px)
67.2　样式 body.settings-extension #onboarding .look-window
68.2　样式 body.settings-extension #onboarding .look-window-column
72.1　样式 body #onboarding .look-window-inner
73.1　样式 body #onboarding .look-window-column
74.1　样式 body #onboarding .look-next
75.1　样式 body #onboarding .look-next .chat-avatar
76.1　样式 body #onboarding .look-guide
77.1　样式 body #onboarding .look-guide.top
78.1　样式 body #onboarding .look-guide.left
79.1　样式 body #onboarding .look-guide.right
80.1　样式 body #onboarding .look-guide.max
81.1　样式 body #onboarding .look-window-inner::before
82.1　样式 .theme-editor
83.1　样式 .theme-editor summary
84.1　样式 .theme-editor-version
85.1　样式 .theme-token-grid
86.1　样式 .theme-token-field
87.1　样式 .theme-token-field span
88.1　样式 .theme-token-field input
89.1　样式 .theme-definition-editor
90.1　样式 .theme-definition-editor label
91.1　样式 .theme-definition
92.1　样式 .theme-editor-actions
93.1　样式 .theme-preset-fields
94.1　样式 .theme-preset-fields select
95.1　样式 .theme-conflict
96.1　样式 .theme-conflict h4
97.1　样式 .theme-conflict-values
98.1　样式 .theme-conflict-values > div
99.1　样式 .theme-conflict pre
102.1　样式 body #onboarding .look-stage[data-tab=status] .look-state
103.1　样式 body #onboarding .look-state::after
104.1　样式 body #onboarding .look-state-main
105.1　样式 body #onboarding .look-state .presence-identity
106.1　样式 body #onboarding .look-state .chat-name
107.1　样式 body #onboarding .look-state .presence-work-status
108.1　样式 body #onboarding .look-state .thinking-content
108.50　变量 --thought-height　72px
109.1　样式 body #onboarding .look-state :is(.thinking-content,.look-work-example)
110.1　样式 body #onboarding .look-state .look-work-example
111.1　样式 body #onboarding .look-state .thinking-content .thought-view
112.1　样式 body #onboarding .look-stage .chat-name
114.1　样式 body.settings-extension :is(#appearance-settings,#profile-settings)
115.1　样式 body.settings-extension #appearance-settings .settings-head
116.1　样式 body.settings-extension #look-tabs
117.1　样式 body.settings-extension #onboarding #look-stage
118.1　样式 body.settings-extension #onboarding #look-fields
119.1　样式 body.settings-extension #onboarding #look-fields .look-grid
120.1　样式 body.settings-extension #onboarding #look-fields .look-fonts
124.1　样式 body.settings-extension #onboarding #look-fields .select-field
128.1　样式 body.settings-extension #onboarding #look-fields .select-field > span
129.1　样式 body.settings-extension #onboarding #look-fields .glass-select
133.1　样式 body.settings-extension #onboarding #look-fields .glass-select-value
136.1　样式 body.settings-extension #onboarding #look-fields .look-ranges
137.1　样式 body.settings-extension #onboarding #look-fields .look-people
138.1　样式 body.settings-extension #onboarding #look-fields .look-motions
139.1　样式 body.settings-extension #onboarding #look-fields .slider-field
143.1　样式 body.settings-extension #onboarding #look-fields .slider-field > span:first-of-type
144.1　样式 body.settings-extension #onboarding #look-fields .slider-field input[type=range]
145.1　样式 body.settings-extension #onboarding #look-fields .slider-field output
146.1　样式 body.settings-extension #onboarding #look-fields .range-value input.range-number
149.1　样式 body.settings-extension #appearance-settings .look-preview
150.1　样式 body.settings-extension #appearance-settings .look-preview > summary
151.1　样式 body.settings-extension #appearance-settings .look-preview::details-content
152.1　样式 body.settings-extension #onboarding #look-fields:has(> .look-group)
156.1　样式 body.settings-extension #onboarding #look-fields .look-group, body.settings-extension #onboarding #look-fields .look-group > .look-grid
158.1　样式 body.settings-extension #onboarding #look-fields .look-group-title
159.1　样式 body.settings-extension #onboarding #look-fields .look-group .slider-field
160.1　样式 body.settings-extension #onboarding #look-fields .look-group :is([data-look-field=textSize],[data-look-field=status_size])
161.1　样式 body.settings-extension #onboarding #look-fields .look-group :is([data-look-field=weight],[data-look-field=status_weight])
162.1　样式 body.settings-extension #onboarding #look-fields .look-group [data-look-field=letter_spacing]
163.1　样式 body.settings-extension #onboarding #look-fields .look-group [data-look-field$="font_cjk"]
164.1　样式 body.settings-extension #onboarding #look-fields .look-group [data-look-field$="font_latin"]
165.1　样式 body.settings-extension #onboarding #look-fields .look-group [data-look-field$="color"]
166.1　样式 body.settings-extension #onboarding #look-fields .look-group .select-field:has([data-motion-setting])
167.1　样式 body.settings-extension #onboarding #look-fields .look-group .range-recommended[aria-pressed=false]
169.1　样式 body.settings-extension #onboarding #look-fields .look-group .range-recommended[aria-pressed=true]
170.1　样式 body.settings-extension #appearance-settings .appearance-actions
171.1　样式 body.settings-extension #appearance-settings #look-status
173.1　样式 body.settings-extension #onboarding #profile-settings .settings-head
176.1　样式 body.settings-extension #onboarding #profile-settings .profile-actions
179.1　样式 body.settings-extension #onboarding #profile-settings .profile-pair
180.2　变量 --profile-avatar-size　clamp(74px,13vh,110px)
182.1　样式 body.settings-extension #onboarding .background-area
183.1　样式 body.settings-extension #onboarding .background-area .area-head
186.1　样式 body.settings-extension #onboarding .background-area h3
189.1　样式 body #onboarding .background-source
192.1　样式 body #onboarding .background-source .background-preview
193.1　样式 body #onboarding .background-tools
196.1　样式 body #onboarding .background-actions
200.1　样式 body #onboarding #profile-settings :is(.background-actions,#background-random-time)>button
207.1　样式 body #onboarding #profile-settings :is(.background-actions,#background-random-time)>button:hover:not(:disabled,[aria-pressed=true])
210.1　样式 body #onboarding #profile-settings .background-actions button[aria-pressed=true]
214.1　样式 body #onboarding #background-random-time
215.1　样式 body #onboarding #profile-settings #background-random-time>button
216.1　样式 body #onboarding #background-random-time[hidden]
217.1　样式 body.settings-extension #onboarding .background-grid
221.1　样式 body.settings-extension #onboarding .background-preview
222.1　样式 body.settings-extension #onboarding .background-controls
223.1　样式 body.settings-extension #onboarding .background-controls .range-value input.range-number
224.1　样式 body.settings-extension #onboarding .background-preview[data-empty=true] .bg-chat
225.1　样式 body.settings-extension #onboarding .background-controls .slider-field
229.1　样式 body.settings-extension #onboarding .slider-field .range-value
233.1　样式 body.settings-extension #onboarding .slider-field .range-value input.range-number
234.1　样式 body.settings-extension #onboarding .slider-field .range-value:hover
235.1　样式 body.settings-extension #onboarding .slider-field .range-value:focus-within
236.1　样式 body.settings-extension #onboarding .background-area
237.1　条件或定义 @container (max-width:640px)
238.2　样式 body #onboarding .look-stage:is([data-tab=text],[data-tab=people]) .look-screen
239.2　样式 body.settings-extension #onboarding #look-fields :is(.look-fonts,.look-people)
240.3　样式 body.settings-extension #onboarding #look-fields .look-people
242.1　条件或定义 @container (max-width:430px)
243.3　样式 body.settings-extension #onboarding #look-fields .look-motions
245.1　条件或定义 @container (max-width:610px)
246.3　样式 body.settings-extension #onboarding #profile-settings .profile-pair
247.5　变量 --profile-avatar-size　62px
249.3　样式 body.settings-extension #onboarding #profile-settings .profile-card
250.3　样式 body.settings-extension #onboarding #profile-settings .identity-controls
251.3　样式 body.settings-extension #onboarding #profile-settings .identity-controls input
252.3　样式 body.settings-extension #onboarding #profile-settings .identity-palette
253.3　样式 body.settings-extension #onboarding .background-grid
254.3　样式 body.settings-extension #onboarding .background-preview
257.1　条件或定义 @container (min-width:266px) and (max-width:610px)
258.3　样式 body.settings-extension #onboarding .background-controls
260.1　条件或定义 @container (max-width:330px)
261.3　样式 body.settings-extension #onboarding .background-preview
262.3　样式 body.settings-extension #onboarding .background-controls .slider-field
263.3　样式 body.settings-extension #onboarding .background-controls .range-value input.range-number
265.1　条件或定义 @container (max-width:246px)
266.2　样式 body #onboarding .background-actions
269.1　条件或定义 @container (min-width:620px)
270.2　样式 body.settings-extension #onboarding #look-fields[data-tab=text] .look-ranges
273.2　样式 body.settings-extension #onboarding #look-fields[data-tab=text] .slider-field
276.1　条件或定义 @container (min-width:620px)
277.2　样式 body.settings-extension #onboarding #look-fields[data-tab=status] .look-ranges
280.2　样式 body.settings-extension #onboarding #look-fields[data-tab=status] .slider-field
```

## look.mjs

`核心/OS/Program/settings/look.mjs`

产品与共享层 · 原登记消费 token.motion、ctrl.tabs、ctrl.color-picker、id.role-ring、id.thought-view、fb.inline-feedback · 直接引用 settings-controller.mjs

```text
65.14　创建或交互 document.getElementById　id
70.53　创建或交互 $('onboarding').querySelector　'.settings-tabs'
73.3　创建或交互 section.style.setProperty　'--look-layout-preview-height'
81.6　创建或交互 document.body.classList.contains　'settings-extension'
83.29　创建或交互 document.body.style.setProperty　'--settings-status-edge'
105.45　创建或交互 node.style.setProperty　'--os-assistant-'+k
105.91　创建或交互 node.style.setProperty　'--os-user-'+k
106.3　创建或交互 node.style.setProperty　'--os-first-indent'
107.77　创建或交互 node.style.setProperty　'--os-thinking-'+k
108.96　创建或交互 node.style.setProperty　'--os-status-'+k
110.47　创建或交互 node.style.setProperty　'--os-interface-'+k
111.3　创建或交互 node.style.setProperty　'--scale'
112.3　创建或交互 node.style.setProperty　'--os-scale'
113.3　动态状态 node.dataset.uiScale　'standard'
114.3　动态状态 node.dataset.uiCorners　'standard'
115.3　动态状态 node.dataset.thoughtAnimation　draft.thinkingAnimation
116.3　动态状态 node.dataset.statusAnimation　draft.statusAnimation
118.3　创建或交互 node.style.setProperty　'--os-identity-color'
120.3　创建或交互 node.style.setProperty　'--user-ring-color'
122.13　创建或交互 node.style.setProperty　'--look-bg'
123.3　创建或交互 node.style.setProperty　'--look-blur'
124.3　创建或交互 node.style.setProperty　'--look-veil'
125.3　创建或交互 node.style.setProperty　'--look-chat-blur'
126.3　创建或交互 node.style.setProperty　'--look-chat-veil'
130.14　创建或交互 el　'article'
130.62　创建或交互 el　'div'
130.99　创建或交互 el　'div'
132.15　创建或交互 el　'header'
137.13　创建或交互 el　'div'
137.51　创建或交互 el　'div'
139.4　创建或交互 box.classList.add　'chat-viewport'
140.4　创建或交互 col.classList.add　'chat-layer-material'
147.15　创建或交互 el　'div'
147.55　创建或交互 el　'div'
147.111　创建或交互 el　'div'
148.3　动态状态 frame.style.aspectRatio　W+' / '+H
148.37　动态状态 inner.style.width　W+'px'
148.62　动态状态 inner.style.height　H+'px'
149.14　创建或交互 el　'div'
151.16　创建或交互 el　'div'
151.108　创建或交互 el　'i'
159.4　动态状态 inner.style.transform　'scale('+scale+')'
160.4　创建或交互 col.style.setProperty　'--look-visible-height'
174.3　动态状态 stage.dataset.tab　tab
177.14　创建或交互 el　'div'
177.64　创建或交互 el　'div'
177.111　创建或交互 el　'div'
178.16　创建或交互 el　'span'
178.75　动态状态 state.id　'look-status-example'
179.20　创建或交互 el　'span'
180.18　创建或交互 el　'div'
180.57　动态状态 content.id　'look-thinking-example'
180.92　创建或交互 content.setAttribute　'aria-label'
181.15　创建或交互 el　'div'
182.134　创建或交互 stage.replaceChildren　box
183.9　创建或交互 stage.replaceChildren　tab==='layout'?windowReplica():conversation()
191.35　创建或交互 stage.querySelector　'.look-state'
191.75　创建或交互 stage.querySelector　'.role-ring'
191.114　创建或交互 stage.querySelector　'.look-work-example'
213.5　动态状态 work.dataset.rendered　'true'
214.5　动态状态 box.dataset.phase　state
214.29　动态状态 box.dataset.work　String(state!=='idle')
217.5　动态状态 node.hidden　state!=='thinking'
218.5　动态状态 work.hidden　!activity
225.45　创建或交互 document.addEventListener　'visibilitychange'
228.2　创建或交互 win?.addEventListener　'pagehide'
231.16　创建或交互 el　'label'
231.59　创建或交互 el　'input'
232.4　动态状态 label.dataset.lookField　key
232.54　动态状态 input.id　'confirm-terminal-close'
234.4　动态状态 input.onchange　()=>localStorage.setItem('os.terminal.confirm',input.checked?'1':'0')
235.17　创建或交互 el　'span'
239.16　创建或交互 el　'label'
239.60　创建或交互 el　'select'
241.4　动态状态 label.dataset.lookField　key
242.4　创建或交互 select.setAttribute　'aria-label'
242.43　动态状态 select.dataset.motionSetting　key
243.73　创建或交互 el　'option'
245.4　动态状态 select.onchange　()=>{if(key==='status_animation')draft.statusAnimation=select.value;else if(key==='thinking_animation')draft.thinkingAnimation=…
246.17　创建或交互 el　'span'
253.19　创建或交互 el　'div'
255.16　创建或交互 el　'label'
256.4　动态状态 label.dataset.lookField　key
262.11　创建或交互 el　'select'
263.52　创建或交互 el　'option'
264.5　创建或交互 input.setAttribute　'aria-label'
266.5　动态状态 input.onchange　()=>update(input.value)
268.17　创建或交互 el　'span'
277.3　动态状态 entry.label.dataset.lookField　key
290.13　创建或交互 el　'button'
290.59　动态状态 b.id　'look-tab-'+id
290.79　创建或交互 b.setAttribute　'role'
290.108　创建或交互 b.setAttribute　'aria-controls'
290.154　动态状态 b.onclick　()=>select(id)
291.4　创建或交互 b.setAttribute　'aria-selected'
291.53　动态状态 b.tabIndex　id===tab?0:-1
293.3　创建或交互 $('look-fields').setAttribute　'role'
293.52　创建或交互 $('look-fields').setAttribute　'aria-labelledby'
312.76　动态状态 $('look-theme-remove').hidden　!result.settings.theme_css&&!result.settings.layout_theme
331.2　动态状态 $('look-theme-remove').onclick　async()=>{ if(busy||!read)return;busy=true;refreshRevision++;report('正在移除主题…'); try{if(accept(await api.appearance({action:'os_…
336.2　动态状态 $('look-reset').onclick　()=>{ if(!read)return; if(tab==='sidebar')draft.sidebar=normalizeSidebarChatLayout(); else draft={motion:extraMotion(read.defau…
342.2　动态状态 $('look-save').onclick　async()=>{ if(busy||!read||!draft)return;busy=true;refreshRevision++;$('look-save').disabled=true;report('正在保存…'); const submit…
343.61　动态状态 $('look-save').disabled　true
372.93　动态状态 $('look-save').disabled　false
```

## memory-preferences.mjs

`核心/OS/Program/settings/memory-preferences.mjs`

产品与共享层 · 原清单未列入

```text
3.15　创建或交互 doc.getElementById　'memory-enabled'
3.59　创建或交互 doc.getElementById　'memory-budget'
4.15　创建或交互 doc.getElementById　'memory-state'
8.3　动态状态 toggle.disabled　!snapshot||saving
9.3　动态状态 budget.disabled　!on||saving
10.3　创建或交互 toggle.setAttribute　'aria-checked'
14.15　创建或交互 budget.querySelector　'[data-custom]'
17.17　创建或交互 doc.createElement　'option'
17.45　动态状态 entry.dataset.custom　''
61.5　动态状态 toggle.disabled　!snapshot
61.31　动态状态 budget.disabled　!snapshot?.settings.memory_enabled
69.2　动态状态 toggle.onclick　()=>snapshot&&load({memory_enabled:!snapshot.settings.memory_enabled})
70.2　动态状态 budget.onchange　()=>snapshot?.settings.memory_enabled&&load({memory_surface_tokens:Number(budget.value)})
80.52　动态状态 toggle.onclick　budget.onchange=null
80.67　动态状态 budget.onchange　null
```

## settings-canvas.css

`核心/OS/Program/settings/settings-canvas.css`

产品与共享层 · 原清单未列入 · 直接引用 settings-extension.css

```text
3.1　样式 body.settings-extension #view-content > #onboarding
6.1　样式 body.settings-extension #view-content > #onboarding #settings-body
11.1　样式 body.settings-extension #onboarding .settings-tabs
14.1　条件或定义 @media(min-width:761px)
15.2　样式 body.settings-extension #view-content > #onboarding
16.2　样式 body.settings-extension #onboarding .onboard-header .settings-tabs
18.1　样式 body.settings-extension #onboarding .model-page :is(.model-pool,.pool-chips)
21.1　样式 body.settings-extension #onboarding .pool-chips .pool-chip
22.1　样式 body.settings-extension #onboarding :is(.request-area,#prompt-settings textarea,#prompt-settings pre)
25.1　条件或定义 @layer selection
26.2　样式 body.settings-extension #onboarding :is(.request-area,.request-area *,#prompt-settings pre,#prompt-settings textarea)
```

## settings-canvas.mjs

`核心/OS/Program/settings/settings-canvas.mjs`

产品与共享层 · 原清单未列入 · 直接引用 settings.mjs

```text
4.17　创建或交互 doc.getElementById　'view-content'
6.2　动态状态 viewport.dataset.localZoom　''
10.2　创建或交互 viewport.addEventListener　'wheel'
14.8　动态状态 viewport.dataset.localZoom　previous
```

## settings-controller.mjs

`核心/OS/Program/settings/settings-controller.mjs`

产品与共享层 · 原登记消费 ctrl.tabs、ctrl.glass-select、fb.inline-feedback · 直接引用 settings-controller.mjs

```text
32.15　创建或交互 doc.getElementById　id
58.56　创建或交互 $(id).addEventListener　'input'
59.3　动态状态 $('save-profile').onclick　async()=>{ if(saving)return;saving=true; const controls=['display-name','eyra-display-name','save-profile'],submitted=draft(); …
62.30　动态状态 $(id).disabled　true
75.51　动态状态 $(id).disabled　false
91.50　动态状态 saveBtn.onclick　null
100.15　创建或交互 doc.getElementById　id
115.14　创建或交互 $('onboarding').querySelector　'.settings-tabs'
118.79　动态状态 doc.body.dataset.inputMode　'keys'
120.3　创建或交互 doc.addEventListener　'keydown'
121.3　创建或交互 doc.addEventListener　'pointerdown'
127.7　创建或交互 $(tab).setAttribute　'role'
127.41　创建或交互 $(tab).setAttribute　'aria-controls'
127.86　动态状态 $(tab).tabIndex　tab===id?0:-1
128.7　创建或交互 $(tab).setAttribute　'aria-selected'
128.61　创建或交互 $(section).setAttribute　'role'
128.104　创建或交互 $(section).setAttribute　'aria-labelledby'
128.151　动态状态 $(section).hidden　tab!==id
139.26　动态状态 $(tab).onclick　()=>selectTab(tab)
160.53　动态状态 el.onclick　null
```

## updates.mjs

`核心/OS/Program/settings/updates.mjs`

产品与共享层 · 原清单未列入 · 直接引用 settings-controller.mjs

```text
9.14　创建或交互 doc.getElementById　id
27.3　动态状态 button('check').disabled　s?!ready:!!busy
27.3　创建或交互 button　'check'
28.3　创建或交互 button　'check'
29.3　动态状态 button('review').hidden　!review
29.3　创建或交互 button　'review'
30.3　动态状态 button('review').disabled　!ready||!review
30.3　创建或交互 button　'review'
31.3　动态状态 button('quick').hidden　!!review
31.3　创建或交互 button　'quick'
32.3　动态状态 button('quick').disabled　!ready||(system? !eligible||!s.reviewDigest||!!s.conflicts||s.phase==='needs_build':!repo?.updates)
32.3　创建或交互 button　'quick'
34.3　创建或交互 button　'quick'
35.3　动态状态 button('assist').hidden　!s?.enabled||!signedIn(s)
35.3　创建或交互 button　'assist'
36.3　动态状态 button('defer').hidden　!system||!signedIn(s)||!['available','reviewed','needs_build','prepared','validated'].includes(s.phase)
36.3　创建或交互 button　'defer'
37.39　动态状态 button(key).disabled　!ready||button(key).hidden
37.39　创建或交互 button　key
37.68　创建或交互 button　key
38.3　动态状态 button('rollback').disabled　!ready||!repo?.backup
38.3　创建或交互 button　'rollback'
52.3　动态状态 $('release-account').dataset.signedIn　String(auth)
72.34　创建或交互 facts.replaceChildren
74.15　创建或交互 doc.createElement　'div'
74.43　创建或交互 doc.createElement　'dt'
74.70　创建或交互 doc.createElement　'dd'
109.17　创建或交互 button　action
155.5　创建或交互 $('release-facts').replaceChildren
158.5　动态状态 $('release-account').dataset.signedIn　'false'
174.3　创建或交互 $('release-facts').replaceChildren
178.3　动态状态 $('release-account').dataset.signedIn　'false'
188.37　动态状态 tab.dataset.available　'true'
191.2　动态状态 button('rollback').onclick　()=>{if(!button('rollback').disabled)repository?.confirmRollback();}
191.2　创建或交互 button　'rollback'
191.38　创建或交互 button　'rollback'
192.27　动态状态 button(key).onclick　()=>request(key==='check'&&!state?'status':key)
192.27　创建或交互 button　key
193.255　创建或交互 button　key
193.272　动态状态 b.onclick　null
200.13　创建或交互 doc.createElement　'pre'
200.59　动态状态 pre.tabIndex　0
201.3　创建或交互 pre.setAttribute　'aria-label'
204.2　创建或交互 content.replaceChildren
220.14　创建或交互 doc.createElement　'span'
221.3　动态状态 span.dataset.change　sign==='+'?'add':sign==='−'?'delete':'same'
244.14　创建或交互 doc.getElementById　'repo-'+id
245.6　创建或交互 doc.getElementById　'repository-update'
249.17　创建或交互 doc.getElementById　'update-advanced'
250.21　创建或交互 doc.getElementById　'rollback-'+id
255.21　动态状态 rollback('confirm').hidden　true
261.3　动态状态 rollback('confirm').hidden　false
273.3　动态状态 $('check').disabled　stop
274.3　动态状态 $('page').disabled　stop||!visible.some(updatable)
275.3　动态状态 $('page').hidden　!visible.some(updatable)
276.17　动态状态 $('clear').hidden　!chosen.size
277.17　动态状态 $('guide').hidden　!!data
279.3　动态状态 $('assist').hidden　!data?.files.some(r=>r.state==='conflict')
280.3　动态状态 $('apply').hidden　!data?.files.some(updatable)
281.3　动态状态 $('prev').hidden　$('next').hidden=matched<=size
281.20　动态状态 $('next').hidden　matched<=size
282.3　动态状态 $('assist').disabled　stop||!picked(true).length
283.3　动态状态 $('apply').disabled　stop||!picked(false).length
284.3　动态状态 $('files').inert　stop
293.3　动态状态 rollback('accept').disabled　stop||!confirmation
299.3　动态状态 $('view').hidden　true
299.25　创建或交互 $('files').replaceChildren
300.31　创建或交互 $('summary')?.replaceChildren
300.63　创建或交互 $('branches').querySelector('div').replaceChildren
300.63　创建或交互 $('branches').querySelector　'div'
304.17　创建或交互 doc.createElement　'details'
304.54　创建或交互 doc.createElement　'summary'
306.16　创建或交互 doc.createElement　'p'
313.4　动态状态 details.ontoggle　async()=>{ if(!details.open||loading||locked||!allowed||busy||!details.isConnected||turn!==epoch||data?.round!==round)return; l…
316.19　创建或交互 doc.createElement　'div'
329.3　动态状态 $('view').hidden　false
336.4　创建或交互 summary.replaceChildren
338.15　创建或交互 doc.createElement　'button'
338.49　创建或交互 doc.createElement　'strong'
338.85　创建或交互 doc.createElement　'span'
339.23　动态状态 btn.dataset.filter　key
339.46　创建或交互 btn.setAttribute　'aria-pressed'
342.5　动态状态 btn.onclick　()=>{$('filter').value=key;page=0;render();}
346.3　创建或交互 $('files').replaceChildren
349.15　创建或交互 doc.createElement　'label'
349.46　创建或交互 doc.createElement　'input'
349.78　创建或交互 doc.createElement　'span'
349.111　创建或交互 doc.createElement　'b'
349.141　创建或交互 doc.createElement　'small'
350.4　动态状态 line.dataset.status　item.state
352.27　创建或交互 doc.createElement　'small'
356.4　创建或交互 box.setAttribute　'aria-label'
357.58　动态状态 box.disabled　!updatable(item)&&item.state!=='conflict'
358.4　动态状态 box.onchange　()=>{ if(box.checked&&chosen.size>=32){note.textContent='每批最多选择 32 个文件。';box.checked=false;return;} if(box.checked)chosen.add(i…
367.3　动态状态 $('prev').disabled　page===0
367.31　动态状态 $('next').disabled　(page+1)*size>=all.length
396.39　创建或交互 branches.querySelector　'div'
396.69　创建或交互 list.replaceChildren
396.92　动态状态 branches.hidden　!data.branches?.length
398.16　创建或交互 doc.createElement　'p'
406.20　动态状态 $('view').hidden　true
406.63　创建或交互 $('files').replaceChildren
413.41　动态状态 $('view').hidden　true
413.63　创建或交互 $('files').replaceChildren
419.2　动态状态 $('query').oninput　$('filter').onchange=()=>{page=0;render();}
419.21　动态状态 $('filter').onchange　()=>{page=0;render();}
420.16　动态状态 $('clear').onclick　()=>{chosen.clear();render();}
421.2　动态状态 $('page').onclick　()=>{for(const item of visible)if(updatable(item)&&chosen.size<32)chosen.add(item.path);render();}
422.2　动态状态 $('next').onclick　()=>{page++;render();}
422.43　动态状态 $('prev').onclick　()=>{page--;render();}
423.46　动态状态 $(key).onclick　()=>request('repository_'+key)
424.2　动态状态 rollback('cancel').onclick　()=>{cancelRollback();controls();doc.getElementById('update-rollback').focus();}
424.62　创建或交互 doc.getElementById　'update-rollback'
425.2　动态状态 rollback('accept').onclick　()=>request('repository_rollback')
```
