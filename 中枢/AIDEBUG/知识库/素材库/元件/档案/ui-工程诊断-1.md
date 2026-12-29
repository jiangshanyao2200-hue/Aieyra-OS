# 界面 · 工程诊断

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## appearance-review.cjs

`核心/OS/AIDEBUG/appearance-review.cjs`

工程工具 · 原清单未列入

```text
12.73　创建或交互 document.getElementById　'api-bubble'
13.29　创建或交互 document.getElementById　'api-bubble'
24.20　创建或交互 document.querySelector　'#look-fields input[type=range]'
26.20　创建或交互 document.getElementById　'settings-body'
36.7　创建或交互 document.querySelector　'#appearance-tab'
37.16　创建或交互 document.querySelector　'#look-tab-people'
51.41　创建或交互 document.getElementById　id
54.48　创建或交互 document.querySelectorAll　'.identity-controls input'
56.33　创建或交互 document.getElementById　id
57.19　创建或交互 document.getElementById　'avatar-user'
57.66　创建或交互 document.getElementById　'user-ring-colors'
57.116　创建或交互 palette.querySelector　'[aria-pressed=true]'
57.167　创建或交互 palette.querySelector　'[aria-pressed=false]'
63.20　创建或交互 document.querySelector　'#request-summary .metric-unreported'
63.90　创建或交互 document.querySelector　'#request-summary dd'
71.31　创建或交互 document.querySelector　'.look-fonts .glass-select'
72.45　创建或交互 document.querySelector　'.glass-select[aria-expanded=true]'
86.11　创建或交互 document.querySelectorAll　'#look-stage > :not([data-sampled-tool])'
86.92　动态状态 n.style.opacity　'0'
86.112　动态状态 n.style.pointerEvents　'none'
87.23　创建或交互 document.getElementById　'look-stage'
88.11　创建或交互 stage.querySelector　'[data-sampled-tool]'
88.64　动态状态 ring.dataset.sampledTool　effect
88.115　动态状态 ring.style.cssText　'position:absolute;top:4px;left:4px;width:140px;height:140px;z-index:4'
88.206　动态状态 stage.style.position　'relative'
91.53　创建或交互 ring.querySelector　'.halo-tool[data-mark="'+effect+'"]'
92.95　创建或交互 mark.querySelector　'.tool-ink'
92.153　创建或交互 mark.querySelector　'.tool-ink'
100.8　创建或交互 document.body.classList.add　'reduce-motion'
102.19　创建或交互 document.querySelector　'[data-sampled-tool] .halo-tool[data-mark=typing]'
102.98　创建或交互 mark.querySelector　'.tool-ink'
114.17　创建或交互 document.getElementById　id
123.41　创建或交互 document.getElementById　'status-anchor'
132.40　创建或交互 document.getElementById　id
142.57　创建或交互 document.getElementById　id
147.44　创建或交互 document.getElementById　'dock-servers'
152.31　创建或交互 document.getElementById　'dock-servers'
155.97　创建或交互 document.querySelector　'#ask-add'
156.17　创建或交互 document.querySelector　'#rail'
156.57　创建或交互 document.querySelector　'#v-vault,#vault-dialog'
156.131　创建或交互 document.querySelector　'#ask-add'
165.31　创建或交互 document.getElementById　'api-bubble'
167.90　创建或交互 document.getElementById　id
176.31　创建或交互 document.getElementById　'dock-servers'
188.11　创建或交互 document.getElementById　'look-tab-text'
190.21　创建或交互 document.querySelector　'[data-look-field="'+key+'"] input[type=range]'
192.22　创建或交互 document.querySelector　'#look-stage .eyra-text'
192.76　创建或交互 root.querySelector　'p'
193.22　创建或交互 document.getElementById　'type-sample'
194.30　创建或交互 document.createElement　'div'
194.60　动态状态 sample.id　'type-sample'
195.11　动态状态 sample.style.cssText　'position:fixed;left:32px;top:32px;z-index:10000;box-sizing:border-box;padding:20px;width:340px;height:64px;display:flex;align-…
196.146　创建或交互 sample.style.setProperty　prop
197.11　动态状态 sample.style.backgroundColor　tone
210.9　创建或交互 document.getElementById　'look-tab-people'
211.22　创建或交互 document.querySelector　'[data-look-field="eyraAvatar"] input[type=range]'
213.9　创建或交互 document.getElementById　'look-save'
217.22　创建或交互 document.getElementById　'look-status'
230.8　创建或交互 document.getElementById　'look-tab-people'
231.21　创建或交互 document.querySelector　'[data-look-field="eyraAvatar"] input[type=range]'
233.8　创建或交互 document.getElementById　'look-save'
247.33　创建或交互 document.getElementById　'look-tab-people'
249.21　创建或交互 document.querySelector　'[data-look-field="userName"]'
249.82　创建或交互 row.querySelector　'.range-number'
251.18　创建或交互 row.querySelector　'[type=range]'
253.53　创建或交互 document.querySelector　'[data-look-field="userName"]'
254.19　创建或交互 row.querySelector　'input[type=range]'
254.64　创建或交互 row.querySelector　'.range-number'
271.7　创建或交互 document.querySelector　'#look-tab-people'
272.24　创建或交互 document.querySelector　'[data-look-field="'+key+'"] input[type=range]'
281.21　创建或交互 document.querySelector　'[data-look-field="eyraAvatar"] .range-number'
291.21　创建或交互 document.querySelector　'[data-look-field="eyraAvatar"] .range-number'
301.7　创建或交互 document.querySelector　'#look-tab-text'
303.19　创建或交互 document.getElementById　'look-stage'
303.64　创建或交互 document.getElementById　'look-fields'
304.21　创建或交互 document.createElement　'details'
304.63　创建或交互 document.createElement　'summary'
305.7　动态状态 details.className　'look-preview'
307.21　创建或交互 document.createElement　'div'
307.51　动态状态 group.className　'settings-area look-group'
311.27　创建或交互 fields.querySelectorAll　'.look-fonts button'
320.7　创建或交互 document.querySelector　'#look-tab-text'
322.17　创建或交互 document.querySelector　'[data-look-field="'+key+'"] input[type=range]'
324.7　创建或交互 document.querySelector　'#look-save'
326.56　创建或交互 document.querySelector　'#look-status'
340.10　创建或交互 document.querySelector　'#status-anchor'
341.7　创建或交互 document.querySelector　'#appearance-tab'
342.7　创建或交互 document.querySelector　'#look-tab-people'
343.17　创建或交互 document.querySelector　'[data-look-field="eyraAvatar"]'
344.20　创建或交互 row.querySelector　'.range-recommended'
345.9　创建或交互 row.querySelector　'input[type=range]'
345.63　创建或交互 document.querySelector　'[data-look-field="userAvatar"] input[type=range]'
351.9　创建或交互 document.getElementById　'look-tab-'+tab
352.29　创建或交互 document.querySelectorAll　'#look-fields input[type=range]'
354.14　创建或交互 row.querySelector　'button'
354.43　创建或交互 document.getElementById　'look-stage'
364.7　创建或交互 document.getElementById　'look-tab-people'
371.22　创建或交互 document.querySelector　'[data-look-field="'+field+'"] select'
379.7　创建或交互 document.querySelector　'#look-tab-text'
382.23　创建或交互 document.querySelector　'#look-stage .eyra .chat-text p'
384.7　创建或交互 document.querySelector　'#look-tab-status'
386.20　创建或交互 document.querySelector　'[data-look-field="status_shadow_blur"] input[type=range]'
389.26　创建或交互 document.querySelector　'#look-status-example'
396.76　创建或交互 document.querySelector　'#module-bell'
397.30　创建或交互 document.querySelector　'#prompts-tab'
397.77　创建或交互 document.querySelector　'#task-tab'
398.61　创建或交互 document.querySelector　'#task-prompt-editor'
404.19　创建或交互 document.querySelector　'#task-prompt-editor'
404.144　创建或交互 document.querySelector　'#save-task-prompt'
409.58　创建或交互 document.querySelector　'.notice-preview-text'
416.60　创建或交互 document.querySelector　'#task-prompt-editor'
416.119　创建或交互 document.querySelector　'#task-prompt-status'
416.185　创建或交互 document.querySelector　'#task-prompt-rebase'
418.42　创建或交互 document.querySelector　'#module-bell'
419.84　创建或交互 document.querySelectorAll　'.notice-list article'
```

## chat-layout-scoped.cjs

`核心/OS/AIDEBUG/chat-layout-scoped.cjs`

工程工具 · 原清单未列入

```text
15.27　创建或交互 document.querySelectorAll　selector
16.13　创建或交互 document.querySelector　'.chat-entry[data-work=true]'
17.15　创建或交互 work?.querySelector　'.chat-text'
17.67　创建或交互 work?.querySelector　'.chat-work-status'
18.69　创建或交互 document.querySelectorAll　'#stage .projection-pane'
20.14　创建或交互 document.querySelector　'#stage.recent-projections .projection-grid[inert]'
21.59　创建或交互 document.querySelector　'.chat-layer-veil'
22.48　创建或交互 document.getElementById　'message'
91.18　创建或交互 document.getElementById　'display-name'
92.13　创建或交互 document.querySelector　'#profile-tab[aria-selected="true"]'
103.27　创建或交互 document.querySelector　'.work-documents button'
106.27　创建或交互 document.getElementById　'minimize-document'
121.56　创建或交互 document.getElementById　'profile-tab'
122.33　创建或交互 document.getElementById　'profile-tab'
124.5　动态状态 current.id　(await core('workspace.conversation',{action:'program_open',program:'settings'})).session.id
129.5　动态状态 current.id　person.sessions[0].id
134.81　创建或交互 document.getElementById　'message'
134.137　创建或交互 document.getElementById　'message'
136.60　创建或交互 document.getElementById　'send'
137.26　创建或交互 document.getElementById　'send'
```

## contact-new-session.cjs

`核心/OS/AIDEBUG/contact-new-session.cjs`

工程工具 · 原清单未列入

```text
21.12　创建或交互 document.querySelector　selector
25.47　创建或交互 document.querySelector　selector
29.71　创建或交互 document.getElementById　id
29.137　创建或交互 document.getElementById　id
33.55　创建或交互 document.getElementById　'dock-home'
34.32　创建或交互 document.getElementById　'sd-new'
35.62　创建或交互 document.getElementById　'sd-new'
45.59　创建或交互 document.querySelector　'#contacts-view'
60.20　创建或交互 document.querySelectorAll　'.cp-section[data-column="people"] .cp-row[data-key]'
62.52　创建或交互 row.querySelector　'.cp-name'
63.10　创建或交互 row.querySelector　'.cp-desc'
63.96　创建或交互 row.querySelectorAll　'button'
83.36　创建或交互 document.querySelector　'[aria-label="Workspace"]'
115.6　创建或交互 document.querySelector　'.cp-row[data-key="'+id+'"] .cp-name'
119.14　创建或交互 document.querySelector　s
122.47　创建或交互 document.querySelector　s
125.14　创建或交互 document.querySelector　s
128.44　创建或交互 document.querySelector　s
132.56　创建或交互 document.addEventListener　name
142.14　创建或交互 document.querySelector　s
146.60　创建或交互 document.querySelector　'.contact-editor[open]'
147.51　创建或交互 document.querySelector　'.contact-editor[open]'
147.104　创建或交互 document.querySelector　'.contact-editor .ce-name'
152.20　创建或交互 document.querySelector　s
160.60　创建或交互 document.querySelector　s
166.44　创建或交互 document.querySelectorAll　'.contact-editor[open]'
228.43　创建或交互 document.querySelector　'#group-view textarea'
```

## desktop-wire.cjs

`核心/OS/AIDEBUG/desktop-wire.cjs`

工程工具 · 原清单未列入 · 直接引用 browser-hints.cjs、browser-portrait.cjs、capacity.cjs、choose-session-model.cjs、environment.cjs 等 65 处

```text
126.59　创建或交互 document.getElementById　'dock-home'
127.77　创建或交互 document.getElementById　'dock-home'
129.15　创建或交互 document.querySelector　'#home-inbox:not([hidden]) [data-key="eyra"]'
131.21　创建或交互 n.querySelector　'.sd-last'
132.18　创建或交互 n.querySelector　'time'
134.34　创建或交互 n.querySelector　'.role-ring'
136.29　创建或交互 document.querySelector　'#home-inbox [data-key="eyra"]'
142.19　创建或交互 document.getElementById　'prompts-tab'
144.14　创建或交互 document.querySelector　'#task-tab'
147.7　创建或交互 document.getElementById　'task-tab'
150.19　创建或交互 document.getElementById　'task-prompt-editor'
162.20　创建或交互 document.getElementById　'task-prompt-editor'
165.20　创建或交互 document.getElementById　'save-task-prompt'
174.19　创建或交互 document.getElementById　'task-prompt-editor'
174.70　创建或交互 document.getElementById　'save-task-prompt'
183.46　创建或交互 document.querySelector　'#home-inbox [data-key="eyra"]'
184.63　创建或交互 document.querySelector　'#message'
184.121　创建或交互 document.querySelector　'#message'
190.34　创建或交互 document.getElementById　'add-attachment'
192.9　创建或交互 document.querySelector　'#composer-menu[data-state="open"] [data-action="file"]'
193.34　创建或交互 document.querySelector　'#composer-menu [data-action="file"]'
195.22　创建或交互 document.querySelector　'#composer-attachments .composer-attachment'
197.11　创建或交互 card.querySelector　'.attachment-name'
203.21　创建或交互 document.querySelector　'#message'
206.22　创建或交互 document.querySelector　'#send'
211.51　创建或交互 document.querySelector　'.send-recovery:not([hidden]) .ui-feedback-diagnostic'
232.25　创建或交互 document.querySelectorAll　'.chat-entry.user'
233.22　创建或交互 row?.querySelector　'.attachment-card-name'
235.12　创建或交互 document.querySelector　'#composer-attachments .composer-attachment'
239.25　创建或交互 document.querySelectorAll　'.chat-entry'
261.59　创建或交互 document.getElementById　'eyra-situation'
269.15　创建或交互 document.querySelector　'#eyra-receipt-fields'
269.69　创建或交互 document.querySelector　'#eyra-delivery'
283.17　创建或交互 document.getElementById　'prompts-tab'
285.20　创建或交互 document.getElementById　'prompt-editor'
293.19　创建或交互 document.getElementById　'prompt-editor'
294.7　创建或交互 document.getElementById　'save-prompt'
296.59　创建或交互 document.getElementById　'prompt-status'
331.136　创建或交互 document.querySelector　'#message'
331.198　创建或交互 document.querySelector　'[role=status]'
335.24　创建或交互 document.getElementById　id
```

## home-inbox-reading.cjs

`核心/OS/AIDEBUG/home-inbox-reading.cjs`

工程工具 · 原清单未列入 · 直接引用 home-inbox.cjs

```text
7.16　创建或交互 document.querySelector　'#home-inbox .sd-list'
8.20　创建或交互 list.querySelectorAll　'.sd-row'
26.7　创建或交互 document.querySelector　'#home-inbox [data-key="'+key+'"]'
28.52　创建或交互 document.querySelectorAll　'#home-inbox .sd-row'
50.18　创建或交互 document.querySelector　'#home-inbox .sd-list'
51.25　创建或交互 list.querySelectorAll　'.sd-row'
```

## home-inbox.cjs

`核心/OS/AIDEBUG/home-inbox.cjs`

工程工具 · 原清单未列入

```text
29.39　创建或交互 document.getElementById　'dock-home'
30.77　创建或交互 document.querySelector　'#screen .chat-layer-fold'
31.141　创建或交互 document.querySelector　'#os-home #home-inbox [data-key="eyra"]'
100.43　创建或交互 document.querySelector　'#home-inbox [data-key="'+id+'"] .sd-name'
102.17　创建或交互 document.querySelector　'#home-inbox [data-key="'+id+'"]'
104.37　创建或交互 row.querySelector　'.sd-status'
110.20　创建或交互 document.querySelector　'#home-inbox [data-key="'+id+'"]'
111.10　创建或交互 actual.querySelector　'.sd-name'
112.56　创建或交互 actual.querySelector　'.sd-status'
113.63　创建或交互 row.querySelector　'time'
118.74　创建或交互 document.querySelector　'[data-key="'+id+'"] .sd-last'
122.73　创建或交互 document.querySelector　'#os-home .sd-row[data-key="'+key+'"]'
131.24　创建或交互 document.querySelectorAll　'#home-inbox .sd-row'
133.73　创建或交互 row.querySelector　'.sd-text'
136.22　创建或交互 document.getElementById　'sd-new'
137.51　创建或交互 document.getElementById　'os-home'
138.27　创建或交互 document.querySelectorAll　'#screen :is(#home-inbox,#sd-new,.sd-picker)'
153.31　创建或交互 document.getElementById　'sd-new'
155.20　创建或交互 document.querySelector　'.sd-picker:popover-open'
157.17　创建或交互 document.getElementById　'sd-new'
158.71　创建或交互 menu.querySelectorAll　'[role=menuitem]'
161.31　创建或交互 document.querySelector　'.sd-picker [role=menuitem]'
162.79　创建或交互 document.getElementById　'sd-new'
162.115　创建或交互 document.querySelector　'.sd-picker:popover-open'
165.20　创建或交互 document.querySelector　'#os-home .sd-list'
166.20　创建或交互 list.querySelector　'[data-key="eyra"]'
175.24　创建或交互 list.querySelectorAll　'.sd-row'
176.24　创建或交互 document.querySelector　'#screen .chat-layer-veil'
182.16　创建或交互 document.getElementById　'sd-new'
191.29　创建或交互 document.querySelector　'#home-inbox [data-key="eyra"]'
192.37　创建或交互 document.getElementById　'message'
194.19　创建或交互 document.getElementById　'message'
195.62　创建或交互 document.getElementById　'send'
200.17　创建或交互 document.querySelector　'#home-inbox [data-key="eyra"]'
201.19　创建或交互 row.querySelector　'.role-ring'
204.28　创建或交互 row.querySelector　'.sd-last'
204.78　创建或交互 row.querySelector　'.sd-last'
208.17　创建或交互 document.querySelector　'#home-inbox [data-key="'+key+'"]'
209.18　创建或交互 row.querySelector　'.sd-name'
209.55　创建或交互 row.querySelector　'.sd-status'
209.92　创建或交互 row.querySelector　'.sd-last'
209.127　创建或交互 row.querySelector　'.role-ring'
212.38　创建或交互 face.querySelector　'.role-face'
232.17　创建或交互 document.querySelector　'#home-inbox [data-key="eyra"]'
233.18　创建或交互 row.querySelector　'.sd-last'
233.66　创建或交互 row.querySelector　'.role-ring'
235.59　创建或交互 row.querySelector　'.sd-last'
252.17　创建或交互 document.querySelector　'#home-inbox [data-key="'+id+'"]'
253.14　创建或交互 row.querySelector　'.sd-last'
258.17　创建或交互 document.querySelector　'#home-inbox [data-key="'+key+'"]'
259.42　创建或交互 row.querySelector　'.sd-status'
264.17　创建或交互 document.querySelector　'#home-inbox [data-key="'+key+'"]'
265.43　创建或交互 row.querySelector　'.sd-last'
271.31　创建或交互 document.querySelector　'#home-inbox [data-key="'+key+'"]'
273.91　创建或交互 document.getElementById　'conversation-view'
275.29　创建或交互 document.getElementById　'dock-home'
278.18　创建或交互 document.querySelector　'#os-home .sd-list'
279.17　创建或交互 list.querySelector　'[data-key="'+key+'"]'
285.7　创建或交互 document.getElementById　'sd-new'
286.7　创建或交互 document.querySelector　'.sd-picker [data-contact="'+id+'"]'
290.30　创建或交互 document.querySelector　'#conversation-view'
```

## settings-background.cjs

`核心/OS/AIDEBUG/settings-background.cjs`

工程工具 · 原清单未列入

```text
14.69　创建或交互 document.querySelector　'#api-bubble'
15.32　创建或交互 document.querySelector　'#api-bubble'
20.64　创建或交互 document.querySelector　'#status-anchor'
22.22　创建或交互 document.createElement　'canvas'
32.59　创建或交互 document.body.classList.contains　'has-space-background'
38.9　创建或交互 shell.setBounds　{...shell.getBounds(),width,height}
43.15　创建或交互 document.querySelectorAll　'.settings-tabs > button[id$="-tab"]'
46.40　创建或交互 document.getElementById　name+'-tab'
48.13　创建或交互 document.getElementById　name+'-tab'
51.31　创建或交互 document.querySelector　'#background-preview'
54.32　创建或交互 document.getElementById　'settings-body'
65.26　创建或交互 document.getElementById　'settings-body'
66.45　创建或交互 document.getElementById　'onboarding'
71.31　创建或交互 document.querySelector　'#background-preview'
72.28　创建或交互 document.querySelector　'#background-random-time button'
74.28　创建或交互 document.querySelector　'#background-random-time-choices'
75.15　创建或交互 document.querySelector　'#background-random-time-choices'
76.29　创建或交互 document.querySelector　'#chat-blur'
77.30　创建或交互 document.querySelector　'#chat-blur-value input'
83.29　创建或交互 document.querySelectorAll　'.background-controls input[type=range]'
97.46　创建或交互 document.querySelector　selector
111.58　创建或交互 document.querySelector　selector
113.30　创建或交互 document.querySelector　selector
```

## settings-clearance.cjs

`核心/OS/AIDEBUG/settings-clearance.cjs`

工程工具 · 原清单未列入 · 直接引用 appearance-review.cjs、run.cjs

```text
11.15　创建或交互 document.querySelector　'.chat-layer-avatar'
35.6　创建或交互 document.getElementById　tab+'-tab'
36.28　创建或交互 document.getElementById　'look-tab-layout'
37.6　创建或交互 document.getElementById　'settings-body'
44.17　创建或交互 document.getElementById　'settings-body'
60.18　创建或交互 document.querySelector　'#avatar-eyra'
60.62　创建或交互 slot?.querySelector　'img'
60.94　创建或交互 slot?.querySelector　'svg'
65.18　创建或交互 document.querySelector　'#avatar-eyra'
65.62　创建或交互 slot.querySelector　'svg'
65.92　创建或交互 slot.querySelector　'img'
68.30　创建或交互 halo.querySelector　'.halo-edge'
68.118　创建或交互 document.querySelectorAll　'.identity-controls input'
77.18　创建或交互 document.getElementById　'settings-body'
78.23　创建或交互 document.querySelectorAll　'#look-fields input[type=range]'
79.20　创建或交互 document.getElementById　'look-stage'
86.20　创建或交互 document.querySelector　'[data-look-field="horizontal"] input[type=range]'
87.8　创建或交互 [...document.querySelectorAll('#look-fields .slider-field')].find(l=>l.textContent.includes('水平位置')).querySelector　'input[type=range]'
87.12　创建或交互 document.querySelectorAll　'#look-fields .slider-field'
101.43　创建或交互 document.querySelector　'[data-look-field="'+key+'"] input[type=range]'
105.20　创建或交互 document.querySelector　'[data-look-field="'+key+'"] input[type=range]'
113.28　创建或交互 document.getElementById　'appearance-tab'
116.6　创建或交互 document.getElementById　'look-tab-people'
117.19　创建或交互 document.querySelector　'[data-look-field="eyraAvatar"] input[type=range]'
119.6　创建或交互 document.getElementById　'look-save'
131.66　创建或交互 document.getElementById　'look-stage'
131.124　创建或交互 document.querySelector　'#appearance-settings summary'
```

## account.cjs

`核心/OS/AIDEBUG/settings-controls/account.cjs`

工程工具 · 原清单未列入

```text
12.18　创建或交互 document.getElementById　'aieyra-login'
14.102　创建或交互 document.querySelector　'#close'
15.40　创建或交互 document.querySelector　'#close'
33.14　创建或交互 document.getElementById　'aieyra-keys'
34.23　创建或交互 keys.querySelector　'[data-key-id="account:11"] .key-switch'
35.22　创建或交互 keys.querySelector　'[data-key-id="account:12"] .key-switch'
37.55　创建或交互 document.getElementById　'aieyra-'+id
38.3　创建或交互 document.getElementById　'aieyra-sync'
38.66　创建或交互 document.getElementById　'aieyra-status'
38.136　创建或交互 document.getElementById　'aieyra-sync'
45.17　创建或交互 document.getElementById　'aieyra-logout'
46.42　创建或交互 document.getElementById　'aieyra-account'
46.112　创建或交互 document.getElementById　'aieyra-login'
49.62　创建或交互 document.getElementById　'status-anchor'
```

## actions.cjs

`核心/OS/AIDEBUG/settings-controls/actions.cjs`

工程工具 · 原清单未列入

```text
5.11　创建或交互 document.getElementById　id
7.41　创建或交互 document.querySelector　s
15.35　创建或交互 document.querySelectorAll　'#user-ring-colors button'
18.31　创建或交互 document.querySelector　'#user-ring-colors [aria-pressed=true]'
36.34　创建或交互 document.querySelector　'#request-sources [aria-selected=true]'
36.123　创建或交互 document.querySelector　'#request-range [aria-selected=true]'
39.50　创建或交互 document.getElementById　'request-pages'
40.38　创建或交互 document.getElementById　'request-prev'
40.92　创建或交互 document.getElementById　'request-next'
40.147　创建或交互 document.getElementById　'request-empty'
40.203　创建或交互 document.querySelectorAll　'#request-rows tr'
45.22　创建或交互 document.querySelector　'#links-body button'
48.21　创建或交互 document.getElementById　id
51.19　创建或交互 document.querySelector　s
52.45　创建或交互 document.querySelector　s
57.42　创建或交互 document.querySelectorAll　'#prompt-modes button'
60.49　创建或交互 document.getElementById　id
61.34　创建或交互 document.getElementById　id
63.20　创建或交互 document.getElementById　id
65.32　创建或交互 document.getElementById　id
67.20　创建或交互 document.getElementById　id
```

## appearance.cjs

`核心/OS/AIDEBUG/settings-controls/appearance.cjs`

工程工具 · 原清单未列入

```text
7.18　创建或交互 document.querySelectorAll　'#look-tabs button'
11.15　创建或交互 document.querySelector　'#look-fields'
11.54　创建或交互 document.querySelector　'#look-tab-'+tab
16.21　创建或交互 root.querySelectorAll　'[data-look-field]'
17.43　创建或交互 row.querySelector　'[type=range]'
19.20　创建或交互 row.querySelector　'[type=number]'
20.9　创建或交互 row.querySelector　'.range-recommended'
28.17　创建或交互 row.querySelector　'button.glass-color'
29.30　创建或交互 document.querySelector　'input[aria-label="十六进制颜色"]'
32.25　创建或交互 dialog.querySelectorAll　'input[type=range]'
32.83　创建或交互 dialog.querySelectorAll　'.glass-color-presets button'
41.19　创建或交互 root.querySelectorAll　'select'
43.19　创建或交互 s.parentElement.querySelector　'button.glass-select'
44.32　创建或交互 document.getElementById　trigger.getAttribute('aria-controls')
45.23　创建或交互 list.querySelectorAll　'[role=option]'
56.17　创建或交互 document.getElementById　'look-save'
56.79　创建或交互 document.getElementById　'look-status'
58.18　创建或交互 document.getElementById　'status-anchor'
61.4　创建或交互 document.getElementById　'look-tab-'+tab
62.21　创建或交互 document.querySelectorAll　'#look-fields [data-look-field]'
63.13　创建或交互 row.querySelector　'input[type=range],select'
63.65　创建或交互 row.querySelector　'button.glass-color'
66.19　创建或交互 document.querySelectorAll　'#look-fields [data-motion-setting]'
70.18　创建或交互 document.getElementById　'look-reset'
70.64　创建或交互 document.getElementById　'look-save'
71.18　创建或交互 document.getElementById　'look-status'
```

## artifact-preview.cjs

`核心/OS/AIDEBUG/settings-controls/artifact-preview.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
12.87　标记 h1
12.105　标记 button
15.4　创建或交互 document.querySelector　'#fixture-artifact'
16.72　动态状态 chip.id　'fixture-artifact'
17.4　创建或交互 chip.querySelector　'.artifact-open'
22.39　创建或交互 document.querySelector　'#fixture-artifact .missing'
29.113　创建或交互 document.querySelector　'#fixture-artifact .artifact-chip'
29.191　创建或交互 document.querySelector　'#browser-error'
32.49　创建或交互 document.querySelector　'button'
32.106　创建或交互 document.querySelector　'h1'
```

## branches.cjs

`核心/OS/AIDEBUG/settings-controls/branches.cjs`

工程工具 · 原清单未列入

```text
6.34　创建或交互 document.querySelector　s
8.54　创建或交互 document.getElementById　id
13.16　创建或交互 document.getElementById　key
13.52　创建或交互 range.closest('label').querySelector　'input[type=number]'
16.3　创建或交互 document.querySelector　'#save-profile'
22.18　创建或交互 document.querySelectorAll　'#links-body button'
23.24　创建或交互 document.querySelectorAll　'#links-body button'
24.18　创建或交互 document.getElementById　id+'-tab'
32.73　创建或交互 document.querySelectorAll　'#request-rows tr'
33.46　创建或交互 document.querySelectorAll　'#request-rows tr'
34.46　创建或交互 document.querySelectorAll　'#request-rows tr'
35.68　创建或交互 document.querySelectorAll　'#request-rows tr'
36.68　创建或交互 document.querySelectorAll　'#request-rows tr'
37.35　创建或交互 document.querySelectorAll　'#request-breakdown button'
39.32　创建或交互 document.querySelectorAll　'#request-breakdown button'
40.33　创建或交互 document.querySelectorAll　'#request-rows tr'
40.90　创建或交互 document.querySelectorAll　'#request-rows tr'
41.33　创建或交互 document.querySelectorAll　'#request-rows tr'
44.68　创建或交互 document.getElementById　'prompt-editor'
51.46　创建或交互 document.querySelector　'#prompt-conflict'
52.21　创建或交互 document.querySelector　'#prompt-conflict details'
53.17　创建或交互 document.querySelector　'#prompt-latest'
54.60　创建或交互 document.querySelector　'#prompt-editor'
55.45　创建或交互 document.getElementById　'prompt-status'
```

## browser-link.cjs

`核心/OS/AIDEBUG/settings-controls/browser-link.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
28.14　创建或交互 document.querySelector　selector
40.16　创建或交互 document.querySelector　'.program-icon-button'
58.23　创建或交互 document.getElementById　id
62.135　标记 body
62.200　标记 input#note　Page note
71.15　创建或交互 document.getElementById　'browser-menu'
72.83　创建或交互 document.querySelector　'#browser-panel'
74.51　创建或交互 document.querySelectorAll　'.program-icon-button'
81.81　创建或交互 document.querySelector　'#note'
83.79　创建或交互 document.querySelector　'#note'
88.15　创建或交互 document.querySelector　'.program-readout'
94.31　创建或交互 document.querySelector　'.program-icon-button'
98.72　创建或交互 document.getElementById　'chrome'
108.17　创建或交互 document.querySelector　'#address'
109.51　创建或交互 document.querySelector　'.browser-navigation'
111.18　创建或交互 document.querySelector　'#address-track'
112.16　创建或交互 document.querySelector　"#tabs"
113.8　创建或交互 document.querySelector　'#chrome'
118.145　创建或交互 document.querySelector　'#tabs'
119.11　创建或交互 document.querySelector　'#address'
119.86　创建或交互 document.querySelector　'#address-track'
120.11　创建或交互 document.querySelector　'#chrome'
127.36　创建或交互 document.querySelector　'#chrome'
127.159　创建或交互 document.querySelector　'.browser-navigation'
131.46　创建或交互 document.querySelector　'#status-anchor'
135.133　创建或交互 document.querySelector　'#address-track'
143.18　创建或交互 document.querySelector　'#browser-panel'
143.65　创建或交互 document.querySelector　'#panel-close'
143.106　创建或交互 document.querySelector　'#panel-backdrop'
144.35　创建或交互 document.querySelector　'#bookmarks-button'
149.90　创建或交互 document.querySelector　'#note'
152.42　创建或交互 document.querySelectorAll　'#browser-panel,#address-track,#panel-backdrop,#bookmarks-button'
156.25　创建或交互 document.querySelector　'#panel-close'
157.103　创建或交互 document.querySelector　'#browser-panel'
159.36　创建或交互 document.querySelector　'#note'
172.16　创建或交互 document.querySelector　'.module-mark'
184.56　创建或交互 document.querySelector　'#chrome'
184.103　创建或交互 document.querySelector　'.browser-navigation'
186.45　创建或交互 document.querySelectorAll　'.nav-actions button'
191.3　创建或交互 standalone.setBounds　wide
194.36　创建或交互 document.getElementById　'note'
201.22　创建或交互 document.getElementById　'api-bubble'
203.55　创建或交互 document.getElementById　'status-anchor'
207.12　创建或交互 document.createElement　'canvas'
235.21　创建或交互 document.querySelectorAll　'.seat[data-program]'
235.79　创建或交互 document.querySelector　'#surface'
237.9　创建或交互 document.querySelector　'#canvas'
250.28　创建或交互 document.querySelectorAll　'.paper-quick [data-wall]'
251.90　创建或交互 document.querySelector　'#world>#growth-office'
286.59　创建或交互 document.querySelector　'[data-wall="blur"]'
```

## browser-multiview.cjs

`核心/OS/AIDEBUG/settings-controls/browser-multiview.cjs`

工程工具 · 原清单未列入

```text
11.579　标记 header
11.587　标记 small
11.661　标记 h1
11.688　标记 main
11.694　标记 input　站点
11.717　标记 button
11.798　标记 li
11.802　标记 b
56.27　创建或交互 document.getElementById　'browser-bubble'
77.13　创建或交互 document.querySelector　'.overview-chip'
84.78　创建或交互 document.querySelector　'button'
85.73　创建或交互 document.querySelector　'button'
87.41　创建或交互 document.querySelector　'.overview-head[aria-current=true] small'
91.27　创建或交互 document.querySelector　'.overview-focus'
100.53　创建或交互 document.querySelectorAll　'.overview-chip'
107.50　创建或交互 document.querySelector　'button'
130.27　创建或交互 document.querySelectorAll　'.overview-chip'
132.50　创建或交互 document.querySelector　'button'
```

## browser-server-action.cjs

`核心/OS/AIDEBUG/settings-controls/browser-server-action.cjs`

工程工具 · 原清单未列入

```text
13.118　标记 p
62.55　创建或交互 document.querySelector　'.module-mark'
68.141　创建或交互 document.querySelector　'#notice'
72.46　创建或交互 document.querySelectorAll　'#rows .sv-row strong'
```

## center-bell.cjs

`核心/OS/AIDEBUG/settings-controls/center-bell.cjs`

工程工具 · 原清单未列入

```text
10.14　创建或交互 document.querySelector　s
49.34　创建或交互 document.querySelector　s
49.61　创建或交互 document.getElementById　'system-bubble'
53.43　创建或交互 document.querySelector　bell+' .system-content'
54.38　创建或交互 document.querySelector　s
61.33　创建或交互 document.getElementById　'system-popover'
65.32　创建或交互 document.querySelector　'.program-icon-button'
69.75　创建或交互 document.getElementById　'alarm-headline'
70.53　创建或交互 document.getElementById　'center-alarm-title'
70.115　创建或交互 document.getElementById　'center-error-count'
71.10　创建或交互 document.getElementById　'center-error-count'
71.79　创建或交互 document.querySelector　'.center-situation'
71.144　创建或交互 document.getElementById　'center-situation-message'
75.36　创建或交互 document.querySelector　s
75.94　创建或交互 document.querySelector　s+' summary'
76.49　创建或交互 document.querySelector　s+' pre'
76.99　创建或交互 document.querySelector　s
77.12　创建或交互 document.getElementById　'center-incident-items'
77.87　创建或交互 document.querySelectorAll　'#center-incident-items strong'
78.13　创建或交互 document.getElementById　'error-record-title'
79.14　创建或交互 document.getElementById('center-resolved-items')?.closest('details')?.querySelector　'summary'
79.14　创建或交互 document.getElementById　'center-resolved-items'
88.39　创建或交互 document.getElementById　'error-refresh'
88.90　创建或交互 document.querySelector　s
89.50　创建或交互 document.getElementById　'center-overview'
95.9　创建或交互 document.getElementById　'center-selection'
95.72　创建或交互 document.getElementById　'center-active-name'
96.17　创建或交互 document.getElementById　'center-active-state'
97.66　创建或交互 document.getElementById　'center-active-detail'
101.52　创建或交互 document.getElementById　'field-details'
107.32　创建或交互 document.querySelector　s+' .system-content'
107.101　创建或交互 document.querySelectorAll　s+' button'
108.28　创建或交互 document.addEventListener　'click'
110.32　创建或交互 document.querySelector　s+' .system-read-status'
113.31　创建或交互 document.getElementById　'overview-source'
115.34　创建或交互 document.querySelector　s
116.30　创建或交互 document.querySelector　s
117.41　创建或交互 document.querySelector　s+' pre'
124.9　创建或交互 document.getElementById　'system-bubble'
124.64　创建或交互 document.getElementById　'system-popover'
125.16　创建或交互 document.querySelectorAll　s+' button'
```

## center-browser-recovery.cjs

`核心/OS/AIDEBUG/settings-controls/center-browser-recovery.cjs`

工程工具 · 原清单未列入

```text
17.132　标记 h1
42.33　创建或交互 document.getElementById　'address'
44.49　创建或交互 document.querySelector　'#retry-page'
44.107　创建或交互 document.getElementById　'page-placeholder'
53.18　创建或交互 document.querySelectorAll　'#center-incident-items li'
53.82　创建或交互 n.querySelector　'strong'
54.16　创建或交互 row?.querySelector　'time'
54.60　创建或交互 row?.querySelector　'p'
66.53　创建或交互 document.querySelector　'h1'
72.44　创建或交互 document.getElementById　'center-incidents'
75.34　创建或交互 document.getElementById　'overview-source'
80.26　创建或交互 document.querySelectorAll　'#center-resolved-items li'
80.92　创建或交互 n.querySelector　'strong'
81.22　创建或交互 document.querySelectorAll　'#center-incident-items strong'
83.34　创建或交互 row.querySelector　'time'
84.38　创建或交互 row.querySelector　'p'
```

## coding-portrait.cjs

`核心/OS/AIDEBUG/settings-controls/coding-portrait.cjs`

工程工具 · 原清单未列入 · 直接引用 coding-team.cjs

```text
11.15　创建或交互 document.querySelector　s
27.16　创建或交互 document.querySelector　'#message'
32.15　创建或交互 document.querySelector　'.chat-layer-avatar .role-ring'
36.4　创建或交互 document.addEventListener　'pointerup'
59.16　创建或交互 document.querySelector　'#panel'
60.37　创建或交互 panel.querySelector　'h2'
62.35　创建或交互 document.querySelector　'#panel'
64.50　创建或交互 document.querySelector　'#message'
64.99　创建或交互 document.activeElement?.classList.contains　'chat-layer-avatar'
```

## coding-team.cjs

`核心/OS/AIDEBUG/settings-controls/coding-team.cjs`

工程工具 · 原清单未列入

```text
41.28　创建或交互 document.querySelector　'.chat-layer-fold'
45.19　创建或交互 document.querySelectorAll　'#stage .projection-pane'
46.17　创建或交互 pane?.querySelector　'.stage-head'
47.15　创建或交互 header?.querySelector　'.role-ring'
49.49　创建或交互 document.querySelector　'#bottom-bar'
50.67　创建或交互 document.querySelector　'.chat-layer-mini'
60.41　创建或交互 document.querySelector　'.chat-layer-avatar'
116.11　创建或交互 document.getElementById　'stage'
116.74　创建或交互 document.getElementById　'chat'
128.52　创建或交互 document.querySelector　'.chat-layer-avatar'
129.11　创建或交互 document.getElementById　'message'
129.67　创建或交互 document.getElementById　'send'
132.16　创建或交互 document.getElementById　'message'
132.137　创建或交互 document.getElementById　'send'
144.46　创建或交互 document.getElementById　'dock-coding'
145.27　创建或交互 document.getElementById　'dock-coding'
148.57　创建或交互 document.getElementById　'message'
148.113　创建或交互 document.getElementById　'message'
171.41　创建或交互 document.querySelector　'#message'
202.15　创建或交互 document.getElementById　'chat'
202.53　创建或交互 document.getElementById　'stage'
```

## contact-action.cjs

`核心/OS/AIDEBUG/settings-controls/contact-action.cjs`

工程工具 · 原清单未列入

```text
41.52　创建或交互 document.querySelector　'#dock-sessions'
41.113　创建或交互 document.querySelector　'#dock-sessions'
42.31　创建或交互 document.querySelector　'#dock-sessions'
50.14　创建或交互 document.querySelector　'.session-drawer-head'
51.15　创建或交互 document.querySelector　'#home-inbox .sd-list'
59.45　创建或交互 document.querySelectorAll　'.sd-person .sd-name'
70.96　创建或交互 document.querySelector　'#stage:not([hidden]) .stage-pane'
```

## desktop-review.cjs

`核心/OS/AIDEBUG/settings-controls/desktop-review.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
14.9　创建或交互 button　home
17.40　创建或交互 document.getElementById　id
34.33　创建或交互 document.getElementById　'account-status'
36.10　创建或交互 button　home
40.43　创建或交互 document.getElementById　'status-anchor'
42.50　创建或交互 document.getElementById　'account-status'
49.28　创建或交互 document.getElementById　'account-status'
52.16　创建或交互 document.querySelector　'.account-panel'
54.21　创建或交互 root.querySelectorAll　'button,footer,a'
54.80　创建或交互 root.querySelectorAll　'dd'
78.29　创建或交互 document.getElementById　id
81.62　创建或交互 document.getElementById　'tip'
81.155　创建或交互 n.classList.contains　'program-preview'
81.217　创建或交互 n.querySelector　'dl'
81.240　创建或交互 n.querySelector　'dl'
85.51　创建或交互 document.getElementById　'tip'
92.11　创建或交互 button　home
94.78　创建或交互 document.querySelector　'.ui-topbar-menu [role=menuitemradio],.ui-topbar-menu button'
98.60　创建或交互 document.querySelectorAll　'[role=menuitemradio]'
101.47　创建或交互 document.querySelectorAll　'[role=menuitemradio]'
104.62　创建或交互 document.querySelector　'#tip[data-topbar-tip=menu].model-hover'
112.11　创建或交互 button　home
114.78　创建或交互 document.querySelector　'.apps-panel .apps-open'
118.56　创建或交互 document.querySelectorAll　'.apps-text small'
141.30　创建或交互 document.getElementById　'system-bubble'
142.9　创建或交互 button　home
143.68　创建或交互 document.getElementById　'system-popover'
143.181　创建或交互 document.getElementById　'status-anchor'
149.16　创建或交互 document.getElementById　'dock-sessions'
149.62　创建或交互 document.getElementById　'status-rail'
149.108　创建或交互 document.getElementById　'screen'
156.40　创建或交互 document.body.classList.contains　'workspace-sliding'
166.18　创建或交互 document.querySelectorAll　'.chat-layer-avatar,#eyra-trigger,#chat-scroll .role-ring'
171.37　创建或交互 document.querySelector　'section#panel'
171.98　创建或交互 document.querySelector　'dialog[open]'
172.40　创建或交互 button　home
194.21　创建或交互 document.querySelectorAll　'.chat-layer-avatar .role-ring,#chat-scroll .role-ring'
200.43　创建或交互 document.querySelector　'.project-start-actions,.project-tree,.project-view'
206.39　创建或交互 document.querySelector　'.agent-history-page'
206.105　创建或交互 document.querySelector　'.agent-history-page h2'
208.64　创建或交互 document.querySelector　'.agent-history-page button'
213.29　创建或交互 document.querySelector　'#dock-sessions'
215.41　创建或交互 document.querySelector　'.sd-person-open'
216.49　创建或交互 document.querySelectorAll　'button'
230.64　创建或交互 document.querySelector　'.agent-history-page'
230.147　创建或交互 el.querySelector　'h2'
232.28　创建或交互 document.querySelector　'.agent-history-page button'
243.49　创建或交互 document.querySelector　'#message'
243.86　创建或交互 document.querySelector　'#message'
244.43　创建或交互 document.querySelector　'#message'
247.66　创建或交互 document.querySelectorAll　'#conversation-messages .chat-entry:not(.user) .role-ring,.chat-layer-avatar'
248.39　创建或交互 document.querySelectorAll　'#conversation-messages .chat-entry:not(.user) .role-ring,.chat-layer-avatar'
249.75　创建或交互 document.querySelector　'.agent-history-page'
249.224　创建或交互 page.querySelector　'h2'
250.65　创建或交互 document.querySelector　'.agent-history-page button'
250.171　创建或交互 document.querySelector　'#message'
```

## detached-programs.cjs

`核心/OS/AIDEBUG/settings-controls/detached-programs.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
13.12　创建或交互 document.querySelector　selector
26.14　创建或交互 document.getElementById　id+'-module-view'
50.5　创建或交互 window.addEventListener　name
55.50　创建或交互 document.querySelector　s
57.50　创建或交互 document.querySelector(s)?.classList.contains　'module-drag-out'
57.50　创建或交互 document.querySelector　s
70.33　创建或交互 document.querySelector　s
71.40　创建或交互 document.querySelector　'#screen,#os-home,#desktop-dock'
76.16　创建或交互 document.querySelector　'.module-mark'
78.48　创建或交互 document.querySelector　'#module-title'
85.16　创建或交互 document.querySelector　'.module-mark'
86.81　创建或交互 document.querySelector　'#module-title'
105.28　创建或交互 document.getElementById　'dock-'+id
112.49　创建或交互 document.querySelector　'.ws-artist'
113.29　创建或交互 document.querySelector　'.ws-artist-text'
114.48　创建或交互 document.querySelector　'.ws-artist-text'
116.19　创建或交互 document.querySelector　'.ws-artist[data-phase=expanded]'
119.30　创建或交互 document.querySelector　'.ws-tools-toggle[aria-expanded=false]'
120.50　创建或交互 document.querySelector　'.agent-sidebar-tray[data-open=true]'
122.15　创建或交互 document.querySelector　'.agent-sidebar'
123.15　创建或交互 document.querySelector　'.workspace-viewport'
124.49　创建或交互 dock.querySelector　'.ws-fold'
125.17　创建或交互 dock.querySelector　'.ws-write'
136.16　创建或交互 document.querySelector　'.ws-artist-text'
164.50　创建或交互 document.getElementById　'dock-'+id
```

## drawer-context.cjs

`核心/OS/AIDEBUG/settings-controls/drawer-context.cjs`

工程工具 · 原清单未列入

```text
12.12　创建或交互 document.querySelector　selector
25.10　创建或交互 document.querySelector　'#dock-sessions'
26.59　创建或交互 document.body.classList.contains　'workspace-sliding'
26.114　创建或交互 document.querySelector　'#home-inbox'
34.34　创建或交互 document.getElementById　'dock-sessions'
35.29　创建或交互 document.getElementById　'dock-sessions'
38.16　创建或交互 document.querySelector　'#dock-sessions'
38.64　创建或交互 document.querySelector　'#home-inbox'
39.16　创建或交互 document.querySelector　'#screen'
39.56　创建或交互 document.querySelector　'#message'
39.95　创建或交互 document.querySelector　'#bottom-bar'
40.15　创建或交互 document.querySelector　'#status-anchor'
40.63　创建或交互 document.querySelector　'#conversation'
44.20　创建或交互 document.querySelector　'.session-drawer-head'
46.33　创建或交互 document.addEventListener　'workspace-inset-change'
61.31　创建或交互 document.body.classList.contains　'workspace-sliding'
64.100　创建或交互 document.querySelector　'#message'
73.39　创建或交互 document.getElementById　'status-anchor'
76.40　创建或交互 document.querySelector　s
81.48　创建或交互 document.getElementById　'settings-surface'
87.18　创建或交互 document.querySelector　'#settings-body'
87.65　创建或交互 document.querySelector　selector
90.57　创建或交互 addEventListener　'resize'
101.45　创建或交互 document.querySelector　'#home-inbox'
111.15　创建或交互 document.querySelector　'.session-drawer-head'
111.90　创建或交互 document.querySelector　'#status-anchor'
111.160　创建或交互 document.querySelector　'#home-inbox'
124.43　变量 --ui-glass　rgba(26,30,39,.94)
124.73　变量 --glass-filter　blur(9px)
126.65　创建或交互 document.querySelector　'#status-anchor'
133.34　创建或交互 document.querySelector　'#home-inbox'
146.31　创建或交互 document.querySelector　selector
157.70　创建或交互 document.querySelector　s
167.40　创建或交互 document.querySelector　s
182.47　创建或交互 document.querySelector　s
189.60　创建或交互 document.querySelector　s
194.12　创建或交互 document.querySelector　s
194.129　创建或交互 n.closest('.context-slider').querySelector　'input[type=range]'
201.43　创建或交互 document.getElementById　'status-anchor'
202.41　创建或交互 document.querySelector　s
```

## gallery-pages.cjs

`核心/OS/AIDEBUG/settings-controls/gallery-pages.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
24.34　创建或交互 document.querySelector　s
26.25　创建或交互 document.querySelector　'.theme-page-numbers [aria-current=page]'
26.117　创建或交互 document.querySelector　'.theme-grid'
27.53　创建或交互 document.querySelectorAll　s
29.17　创建或交互 document.querySelector　'.theme-page-numbers [aria-label="第 2 页"]'
29.86　创建或交互 document.querySelector　'.theme-pages'
31.32　创建或交互 document.querySelectorAll　'.theme-title'
37.18　创建或交互 document.querySelector　'.theme-page-jump'
39.17　创建或交互 document.querySelector　'.theme-viewer[open] h2'
40.51　创建或交互 document.querySelector　'.theme-viewer h2'
40.120　创建或交互 document.querySelector　'.theme-large img'
41.51　创建或交互 document.querySelector　'.theme-viewer h2'
41.120　创建或交互 document.querySelector　'.theme-large img'
43.35　创建或交互 document.querySelector　'.theme-viewer .theme-like'
44.35　创建或交互 document.querySelector　'.theme-viewer .theme-like'
48.17　创建或交互 document.querySelectorAll　'.theme-review'
49.59　创建或交互 document.querySelector　'.theme-viewer[open] .theme-large img'
50.26　创建或交互 document.querySelector　'.theme-viewer'
51.85　创建或交互 document.querySelector　'.theme-viewer .theme-primary'
```

## gallery.cjs

`核心/OS/AIDEBUG/settings-controls/gallery.cjs`

工程工具 · 原清单未列入

```text
8.34　创建或交互 document.querySelector　s
9.53　创建或交互 document.querySelectorAll　s
12.38　创建或交互 document.querySelector　'.theme-search'
13.32　创建或交互 document.querySelectorAll　'.theme-title'
14.24　创建或交互 document.querySelector　'.theme-page-numbers [aria-current=page]'
20.18　创建或交互 document.querySelector　'.theme-grid'
20.96　创建或交互 document.querySelector　'.theme-title'
22.61　创建或交互 document.querySelector　'.theme-content > .theme-status'
23.59　创建或交互 document.querySelector　'.theme-title'
24.60　创建或交互 document.querySelector　'.theme-grid'
25.59　创建或交互 document.querySelector　'.theme-title'
26.54　创建或交互 document.querySelector　'.theme-grid'
27.35　创建或交互 document.querySelectorAll　'.theme-page-numbers button'
31.21　创建或交互 document.querySelector　'.theme-page-jump'
32.42　创建或交互 document.querySelectorAll　'.theme-pages button'
36.55　创建或交互 document.querySelector　'.theme-content > .theme-status'
37.42　创建或交互 document.querySelectorAll　'.theme-title'
37.96　创建或交互 document.querySelector　'.theme-title'
38.35　创建或交互 document.querySelectorAll　'.theme-title'
39.45　创建或交互 document.querySelectorAll　'.theme-picker-head [role=tab]'
39.176　创建或交互 document.querySelector　'.theme-picker[open] .theme-search,.theme-picker[open] [aria-label="刷新主题"]'
40.48　创建或交互 document.querySelector　'.theme-viewer[open] .theme-large img'
41.51　创建或交互 document.querySelector　'.theme-viewer[open] h2'
41.119　创建或交互 document.querySelector　'.theme-large img'
42.51　创建或交互 document.querySelector　'.theme-viewer h2'
43.51　创建或交互 document.querySelector　'.theme-viewer h2'
43.113　创建或交互 document.querySelector　'.theme-large img'
44.53　创建或交互 document.querySelector　'.theme-large'
45.37　创建或交互 document.querySelectorAll　'.theme-viewer[open] .ui-round-control'
46.40　创建或交互 b.querySelector　'svg'
51.53　创建或交互 document.querySelector　'.theme-large'
52.88　创建或交互 document.querySelector　'.theme-large'
54.36　创建或交互 document.querySelector　'.theme-viewer .theme-like'
55.36　创建或交互 document.querySelector　'.theme-viewer .theme-like'
58.68　创建或交互 document.querySelector　'.theme-viewer[open]'
61.19　创建或交互 document.querySelector　'.theme-picker[open]'
61.111　创建或交互 document.querySelector　'.theme-picker'
66.54　创建或交互 document.querySelector　'#background-preview'
```

## gateway-work.cjs

`核心/OS/AIDEBUG/settings-controls/gateway-work.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
65.54　创建或交互 document.getElementById　'message'
65.110　创建或交互 document.getElementById　'message'
66.42　创建或交互 document.getElementById　'message'
67.55　创建或交互 document.getElementById　'send'
68.26　创建或交互 document.getElementById　'send'
93.44　创建或交互 document.getElementById　'dock-home'
95.15　创建或交互 document.querySelector　'#home-inbox [data-key="eyra"]'
96.51　创建或交互 document.querySelector　'.chat-layer-avatar'
96.115　创建或交互 document.querySelector　'.chat-layer-avatar'
99.58　创建或交互 document.getElementById　'status-anchor'
99.124　创建或交互 document.getElementById　'message'
122.20　创建或交互 document.querySelectorAll　'.chat-entry'
123.15　创建或交互 (entry||document.querySelector('#conversation')).querySelectorAll　'.artifact-chip[data-kind="html"] .artifact-open'
123.23　创建或交互 document.querySelector　'#conversation'
129.40　创建或交互 document.querySelector　'.artifact-chip.missing'
135.18　创建或交互 document.querySelector　'h1'
135.58　创建或交互 document.querySelectorAll　'button'
148.26　创建或交互 document.getElementById　'dock-coding'
150.54　创建或交互 document.getElementById　'message'
150.91　创建或交互 document.getElementById　'message'
150.138　创建或交互 document.getElementById　'send'
155.52　创建或交互 document.querySelector　'.chat-layer-avatar'
156.10　创建或交互 document.querySelector　'#message'
204.116　创建或交互 document.getElementById　'status-anchor'
205.11　创建或交互 document.getElementById　'message'
205.72　创建或交互 document.querySelectorAll　'dialog[open]'
206.12　创建或交互 document.querySelector　'.send-recovery:not([hidden]),#toast:not([hidden])'
```

## keyboard.cjs

`核心/OS/AIDEBUG/settings-controls/keyboard.cjs`

工程工具 · 原清单未列入

```text
6.45　创建或交互 document.querySelector　'#provider-preset + .glass-select'
11.36　创建或交互 document.querySelector　'#provider-preset + .glass-select'
18.84　创建或交互 document.querySelector　'.glass-select-list.shown'
19.28　创建或交互 document.getElementById　document.activeElement.getAttribute('aria-activedescendant')
20.45　创建或交互 document.querySelector　'#provider-preset + .glass-select'
29.37　创建或交互 document.querySelector　'#provider-preset + .glass-select'
35.59　创建或交互 document.querySelector　'#provider-preset + .glass-select'
43.28　创建或交互 document.querySelector　'#fixed-tab'
48.20　创建或交互 document.getElementById　'prompt-editor'
```

## media.cjs

`核心/OS/AIDEBUG/settings-controls/media.cjs`

工程工具 · 原清单未列入

```text
15.34　创建或交互 document.querySelector　s
16.52　创建或交互 document.querySelectorAll　s+' button'
26.18　创建或交互 document.getElementById　'profile-settings'
27.7　创建或交互 profile.querySelector　'.memory-preferences,#memory-enabled,#memory-budget'
28.18　创建或交互 profile.querySelector　'#background-preview'
29.16　创建或交互 profile.querySelector　'#background-choose'
32.15　创建或交互 document.getElementById　'background-random-time'
35.14　创建或交互 document.getElementById　id
46.100　创建或交互 document.querySelector　'.image-crop[open]'
48.20　创建或交互 document.querySelector　'.image-crop[open]'
51.18　创建或交互 document.querySelector　'.image-crop[open] canvas'
59.58　创建或交互 document.querySelector　'.image-crop[open]'
65.22　创建或交互 document.querySelector　'.theme-picker[open]'
66.40　创建或交互 document.querySelector　'.theme-picker-head strong'
66.113　创建或交互 document.querySelector　'.theme-picker .theme-search'
70.56　创建或交互 document.querySelector　'.theme-picker[open]'
77.52　创建或交互 document.getElementById　'background-random'
78.18　创建或交互 document.querySelector　'#background-random'
79.4　创建或交互 document.querySelector　'#background-random-time > button'
82.34　创建或交互 document.querySelectorAll　'#background-random-time-choices button'
84.22　创建或交互 document.querySelectorAll　'#background-random-time-choices button'
85.18　创建或交互 document.querySelector　'#background-random-time > button'
90.18　创建或交互 document.querySelector　'#background-random'
```

## model-editor.cjs

`核心/OS/AIDEBUG/settings-controls/model-editor.cjs`

工程工具 · 原清单未列入

```text
48.34　创建或交互 document.getElementById　'status-anchor'
49.41　创建或交互 document.querySelector　s
50.60　创建或交互 document.querySelector　'.model-editor[open] [aria-label="'+label+'"]'
53.45　创建或交互 document.querySelector　s
55.43　创建或交互 document.querySelector　'.model-editor[open] input[type=range]'
57.84　创建或交互 document.querySelector　'.model-editor[open]'
63.12　创建或交互 document.querySelector　'.model-editor[open]'
63.60　创建或交互 d.querySelector　'.me-panel'
63.122　创建或交互 d.querySelector　'[type=submit]'
76.78　创建或交互 document.querySelector　'.model-editor [aria-label="'+label+'"]'
79.30　创建或交互 document.querySelector　'.model-editor[open] [aria-label="显示名称"]'
83.30　创建或交互 document.querySelector　'#me-connection select'
85.28　创建或交互 document.querySelector　'.me-url'
85.104　创建或交互 document.querySelector　'.me-url'
85.181　创建或交互 document.querySelector　'.me-foot [type=submit]'
88.30　创建或交互 document.querySelector　'[aria-label="请求路径"]'
95.37　创建或交互 document.querySelector　'.model-editor[open] .me-foot .text-button'
97.45　创建或交互 document.querySelector　'.model-editor[open] [type=submit]'
99.31　创建或交互 document.querySelector　'.model-editor[open] [aria-label="显示名称"]'
111.30　创建或交互 document.querySelector　'.model-editor .me-ends:last-of-type'
112.44　创建或交互 document.querySelector　'[aria-label="上下文长度"]'
116.30　创建或交互 document.querySelector　'[aria-label="思考强度"]'
117.30　创建或交互 document.querySelector　'[aria-label="上下文长度"]'
122.30　创建或交互 document.querySelector　'.model-editor .me-url'
123.30　创建或交互 document.querySelectorAll　'#me-connection select,#me-connection input'
125.24　创建或交互 document.querySelector　'.me-facts'
125.95　创建或交互 document.querySelector　'.me-facts'
126.38　创建或交互 document.querySelectorAll　'.me-prices tbody tr'
131.44　创建或交互 document.querySelector　s+' + .glass-select'
133.35　创建或交互 document.querySelector　'.glass-select-list.shown'
135.21　创建或交互 document.querySelector　selector
136.16　创建或交互 document.querySelector　'.glass-select-list.shown [role=option][data-index="'+index+'"]'
142.36　创建或交互 document.querySelector　'#link-matrix'
142.89　创建或交互 document.querySelector　'.template-toggle'
144.37　创建或交互 document.querySelector　'#link-template-matrix'
144.99　创建或交互 document.querySelector　'.template-toggle'
146.31　创建或交互 document.querySelector　'[aria-label="思考强度"]'
149.31　创建或交互 document.querySelector　'[aria-label="思考强度"]'
```

## model-parameters.cjs

`核心/OS/AIDEBUG/settings-controls/model-parameters.cjs`

工程工具 · 原清单未列入 · 直接引用 models.cjs

```text
9.17　创建或交互 document.querySelector　s+' + .glass-select'
11.47　创建或交互 document.querySelector　s
14.17　创建或交互 document.querySelector　s
16.23　创建或交互 document.querySelector　s
16.62　创建或交互 document.querySelector　s
22.37　创建或交互 document.querySelector　s+' + .glass-select'
24.14　创建或交互 document.querySelector　toggle
24.84　创建或交互 document.querySelector　slot+' + .glass-select'
27.38　创建或交互 document.querySelector　s
38.49　创建或交互 document.querySelector　'#link-matrix'
40.34　创建或交互 document.querySelectorAll　'#links-body [role=radiogroup]'
53.44　创建或交互 document.querySelector　s
58.35　创建或交互 document.querySelectorAll　'.context-presets button'
65.17　创建或交互 document.querySelector　s
68.17　创建或交互 document.querySelector　s
70.59　创建或交互 document.querySelector　'[data-save="links-status"]'
72.17　创建或交互 document.getElementById　'status-anchor'
73.47　创建或交互 document.querySelector　'.context-slider .range-number'
```

## models.cjs

`核心/OS/AIDEBUG/settings-controls/models.cjs`

工程工具 · 原清单未列入

```text
17.50　创建或交互 document.querySelector　s
18.73　创建或交互 document.querySelectorAll　s+' button'
20.46　创建或交互 document.querySelector　s
24.46　创建或交互 document.querySelector　'#provider-preset'
27.27　创建或交互 document.getElementById　'provider-preset'
29.20　创建或交互 document.querySelector　'.key-line-edit'
29.63　创建或交互 document.querySelector　'.key-line-edit'
32.45　创建或交互 document.querySelector　'.key-switch'
33.45　创建或交互 document.querySelector　'.key-switch'
36.18　创建或交互 document.querySelector　'.provider-edit-note'
37.93　创建或交互 document.querySelector　'.provider-edit-save'
39.51　创建或交互 document.querySelector　'.model-picker[open] .picker-check'
40.83　创建或交互 document.querySelectorAll　'.picker-check'
42.22　创建或交互 document.querySelectorAll　'.log-text'
45.58　创建或交互 document.querySelector　'.model-picker[open]'
46.47　创建或交互 document.getElementById　'link-matrix'
47.27　创建或交互 document.getElementById　'link-matrix'
48.19　创建或交互 document.querySelector　'[data-save="links-status"]'
49.60　创建或交互 document.querySelector　'[data-save="links-status"]'
50.31　创建或交互 document.getElementById　'link-matrix'
58.37　创建或交互 document.querySelectorAll　'dialog[open]'
60.19　创建或交互 document.getElementById　'model-metadata-sync'
61.19　创建或交互 document.getElementById　'model-metadata-sync'
62.132　创建或交互 document.querySelectorAll　'dialog[open]'
63.19　创建或交互 document.getElementById　'model-metadata-sync'
69.46　创建或交互 document.querySelector　'.provider-row'
70.21　创建或交互 document.querySelector　'.provider-row'
71.51　创建或交互 document.querySelector　'.model-picker[open] .picker-all'
73.58　创建或交互 document.querySelector　'.model-picker[open]'
78.18　创建或交互 document.querySelectorAll　'.key-line'
79.89　创建或交互 document.querySelectorAll　'.key-line'
80.100　创建或交互 document.querySelector　'.provider-card'
```

## navi-lab-page.cjs

`核心/OS/AIDEBUG/settings-controls/navi-lab-page.cjs`

工程工具 · 原清单未列入 · 直接引用 navi-workbench.cjs

```text
3.41　样式 <html lang="zh"><meta charset="utf-8"><title>舟记 · 运营台</title> <style> *
5.26　样式 body
6.1　样式 main
6.47　样式 h1
7.1　样式 small
7.56　样式 header
8.1　样式 form,article
9.1　样式 article
9.25　样式 button,input
10.1　样式 button
10.23　样式 button:hover,button:focus
11.1　样式 #load
11.38　样式 button:focus,input:focus
12.1　样式 label
12.40　样式 output
13.1　样式 .row
13.62　样式 input
14.1　样式 #track
15.1　样式 #knob
16.1　样式 canvas
16.43　样式 table
17.1　样式 th,td
17.53　样式 caption
19.1　标记 main
19.7　标记 header
19.15　标记 img
19.200　标记 small
19.224　标记 h1
20.1　标记 form　查找货单
21.1　标记 label
22.1　标记 div.row
22.18　标记 input#name
22.65　标记 button#load　button
23.1　标记 button#open　button
23.46　标记 button#broken　button
24.1　标记 output#receipt　status
25.1　标记 article　调度
25.26　标记 div.row
25.43　标记 span
26.1　标记 div#track　slider · 配送进度
26.62　标记 div#knob
27.1　标记 span#progress
27.30　标记 canvas　路径图
28.1　标记 div#more
29.1　标记 article
29.10　标记 table
29.17　标记 caption
29.38　标记 thead
29.45　标记 tr
29.49　标记 th
29.60　标记 th
29.71　标记 th
30.1　标记 tbody#orders
37.1　样式 $('load').onclick=async()=>
44.1　样式 $('broken').onclick=async()=>
46.1　样式 t.onpointermove=e=>
53.1　样式 map.onclick=e=>
55.19　标记 button
```

## navi-page.cjs

`核心/OS/AIDEBUG/settings-controls/navi-page.cjs`

工程工具 · 原清单未列入 · 直接引用 navi-plugins.cjs

```text
3.16　样式 <!doctype html><html lang="zh"><meta charset=utf-8><title>Navi · 读表验证</title> <style>body
5.1　样式 [role=grid]
5.75　样式 #range
6.1　样式 #visible
6.44　样式 [role=row],header
7.1　样式 [role=row]:nth-child(odd)
7.46　样式 header
8.1　样式 [role=columnheader]
9.1　标记 h1
9.14　标记 p
10.1　标记 header
10.9　标记 span
10.24　标记 span
10.39　标记 span
11.1　标记 div　grid · 账目
11.54　标记 div　columnheader
12.1　标记 div　columnheader
12.34　标记 div　columnheader
13.1　标记 div#range
13.17　标记 div#visible
13.53　标记 p#receipt
17.1　样式 for(let i=0;i<20;i++)
19.2　样式 for(let j=0;j<3;j++)
22.1　样式 function paint()
```

## navi-plugins.cjs

`核心/OS/AIDEBUG/settings-controls/navi-plugins.cjs`

工程工具 · 原清单未列入 · 直接引用 program-bars.cjs

```text
16.31　创建或交互 document.querySelector　'#browser-view:not([hidden])'
17.28　创建或交互 document.getElementById　'browser-bubble'
21.33　创建或交互 document.querySelector　'nav'
21.94　创建或交互 document.querySelector　'.program-icon-button'
22.58　创建或交互 document.querySelector　'nav'
23.30　创建或交互 document.getElementById　'browser-menu'
25.58　创建或交互 document.querySelector　s
26.60　创建或交互 document.getElementById　'browser-panel'
29.29　创建或交互 document.querySelector　s
34.12　创建或交互 document.querySelector　'.address-track'
35.16　创建或交互 document.getElementById　'address-toggle'
39.25　创建或交互 document.getElementById　'address-toggle'
```

## navi-workbench.cjs

`核心/OS/AIDEBUG/settings-controls/navi-workbench.cjs`

工程工具 · 原清单未列入 · 直接引用 program-bars.cjs

```text
21.37　创建或交互 document.getElementById　'receipt'
45.6　创建或交互 document.querySelector　open?'.chat-layer-mini .chat-layer-avatar':'.chat-layer-fold'
52.6　创建或交互 document.querySelector　'.program-tool-review,.aieyra-tool-stream:not([hidden]) .aieyra-t-row'
53.7　创建或交互 document.querySelector　'.program-recent .chat-entry.eyra:not([data-work=true])'
58.14　创建或交互 document.querySelector　'.aieyra-tool-stream'
59.19　创建或交互 document.querySelectorAll　'.aieyra-t-row'
67.24　创建或交互 n.querySelector　'.aieyra-t-icon[data-kind="web"]'
81.14　创建或交互 document.querySelector　'.aieyra-tool-stream'
98.31　创建或交互 document.querySelector　'#browser-view:not([hidden])'
99.28　创建或交互 document.getElementById　'browser-bubble'
111.12　创建或交互 document.querySelector　'.program-icon-button'
116.53　创建或交互 document.querySelector　'main'
117.44　创建或交互 document.querySelectorAll　'#desktop-dock button[data-program-icon]'
118.14　创建或交互 b.querySelector　':scope>svg'
124.15　创建或交互 document.querySelector　'.compass svg'
124.56　创建或交互 document.querySelector　'.program-readout'
142.13　创建或交互 document.querySelector　'.program-icon-button'
142.65　创建或交互 b.querySelector　'.compass'
166.49　创建或交互 document.querySelector　'nav'
198.43　创建或交互 document.getElementById　'progress'
203.12　创建或交互 document.querySelector　'canvas'
231.74　创建或交互 document.querySelector　'tbody'
264.40　创建或交互 document.getElementById　'name'
299.40　创建或交互 document.getElementById　'name'
304.4　创建或交互 window.addEventListener　'pointermove'
316.12　创建或交互 document.createElement　'input'
317.35　创建或交互 e.setAttribute　'aria-label'
318.4　创建或交互 document.querySelector　'main'
325.40　创建或交互 document.querySelector　'[autocomplete=one-time-code]'
326.27　创建或交互 document.querySelector　'[autocomplete=one-time-code]'
330.12　创建或交互 document.createElement　'button'
331.25　动态状态 q.id　'corner'
331.39　动态状态 q.style.cssText　'position:fixed;top:4px;left:5px'
332.4　动态状态 q.onclick　()=>document.getElementById('receipt').textContent='已触及角落'
332.18　创建或交互 document.getElementById　'receipt'
333.4　创建或交互 document.querySelector　'main'
334.4　动态状态 document.body.style.minHeight　'1650px'
335.17　创建或交互 document.createElement　'select'
336.4　创建或交互 select.setAttribute　'aria-label'
338.4　创建或交互 document.getElementById　'more'
347.4　创建或交互 document.getElementById('corner').addEventListener　'pointerdown'
347.4　创建或交互 document.getElementById　'corner'
352.49　创建或交互 document.querySelector　'nav'
354.40　创建或交互 document.querySelector　'select'
382.14　创建或交互 document.createElement　'div'
382.44　动态状态 lab.id　'lab'
383.4　动态状态 lab.innerHTML　'<button style="position:absolute;top:780px;left:360px;z-index:70">吸顶下方按钮</button>'+ '<div style="position:fixed;inset:0 0 auto…
383.19　标记 button
384.6　标记 div
385.6　标记 button
386.6　标记 button
387.6　标记 a
388.30　动态状态 lab.dataset.clicks　'0'
389.4　动态状态 lab.onclick　()=>{lab.dataset.clicks=String(+lab.dataset.clicks+1);}
389.21　动态状态 lab.dataset.clicks　String(+lab.dataset.clicks+1)
408.45　创建或交互 document.getElementById　'lab'
413.14　创建或交互 document.getElementById　'lab'
413.45　创建或交互 lab.replaceChildren
415.13　创建或交互 document.createElement　'button'
415.89　动态状态 b.style.display　'block'
431.28　创建或交互 document.getElementById　'lab'
432.28　创建或交互 document.getElementById　'corner'
432.71　动态状态 document.body.style.minHeight　''
488.27　创建或交互 document.getElementById　'browser-bubble'
495.15　创建或交互 document.querySelector　'.program-readout'
496.64　创建或交互 document.querySelector　'.compass svg'
499.13　创建或交互 document.querySelector　'#browser-bubble>svg'
```

## options.cjs

`核心/OS/AIDEBUG/settings-controls/options.cjs`

工程工具 · 原清单未列入

```text
7.34　创建或交互 document.querySelector　s
11.11　创建或交互 document.getElementById　id
13.29　创建或交互 document.getElementById　trigger.getAttribute('aria-controls')
14.14　创建或交互 box.querySelector　'[role=option][data-index="'+index+'"]'
16.28　创建或交互 document.getElementById　id
17.19　创建或交互 document.getElementById　id
22.22　创建或交互 document.querySelectorAll　'.media-choice:popover-open button'
23.22　创建或交互 document.querySelectorAll　'.media-choice:popover-open button'
24.18　创建或交互 document.getElementById　id
28.51　创建或交互 document.getElementById　'background-random'
30.33　创建或交互 document.querySelectorAll　'#background-random-time-choices button'
32.21　创建或交互 document.querySelectorAll　'#background-random-time-choices button'
33.17　创建或交互 document.querySelector　'#background-random-time > button'
38.43　创建或交互 document.getElementById　'provider-preset'
39.30　创建或交互 document.getElementById　'provider-preset'
45.18　创建或交互 document.getElementById　id
45.66　创建或交互 document.getElementById　id
50.70　创建或交互 document.querySelector　'#look-theme-remove'
51.51　创建或交互 document.querySelector　'#look-theme-remove'
51.104　创建或交互 document.querySelector　'#look-status'
55.25　创建或交互 document.getElementById　'look-stage'
55.83　创建或交互 document.querySelector　'#appearance-settings summary'
58.17　创建或交互 document.getElementById　'look-stage'
59.27　创建或交互 document.querySelector　'.look-state'
61.39　创建或交互 document.querySelector　'.look-state'
```

## program-bars.cjs

`核心/OS/AIDEBUG/settings-controls/program-bars.cjs`

工程工具 · 原清单未列入

```text
11.13　创建或交互 document.querySelector　isBrowser?'.browser-navigation':'.program-menu'
14.20　创建或交互 root.querySelectorAll　'button'
20.21　创建或交互 root.querySelectorAll　'[data-program-section]'
21.19　创建或交互 root.querySelectorAll　'img'
23.43　创建或交互 document.querySelector　'#chrome'
28.13　创建或交互 document.querySelector　isBrowser?'.browser-bar-track':'.program-menu-panel'
39.14　创建或交互 document.querySelector　native?'.browser-bar-track':'.program-menu-panel'
54.56　创建或交互 document.querySelector　b?'.browser-bar-track':'.program-menu-panel'
80.346　标记 main
80.352　标记 h1
80.367　标记 ul
80.371　标记 li
80.386　标记 li
92.38　变量 --ui-glass　rgba(26,30,39,.94)
92.68　变量 --glass-filter　blur(9px)
94.70　创建或交互 document.getElementById　'status-anchor'
104.47　创建或交互 document.querySelector　'.onboard-header .settings-tabs'
105.15　创建或交互 document.querySelector　'.program-menu'
105.64　创建或交互 document.querySelector　'#appearance-tab'
113.118　创建或交互 document.querySelector　'main h1'
114.60　创建或交互 document.getElementById　'tabs'
124.69　创建或交互 document.querySelector　'#status-anchor'
133.15　创建或交互 document.querySelector　s
135.17　创建或交互 box.querySelector　'#browser-menu'
139.19　创建或交互 box.querySelectorAll　'button'
146.103　创建或交互 document.body.classList.contains　'reduce-motion'
147.70　创建或交互 document.querySelector　'.program-icon-button'
```

## program-launchers.cjs

`核心/OS/AIDEBUG/settings-controls/program-launchers.cjs`

工程工具 · 原清单未列入

```text
43.15　创建或交互 document.getElementById　'appearance-tab'
44.16　创建或交互 document.getElementById　tab.getAttribute('aria-controls')
47.35　创建或交互 document.querySelector　'.onboard-header .settings-tabs'
47.113　创建或交互 document.querySelector　'.program-menu'
48.41　创建或交互 document.getElementById　'appearance-tab'
58.15　创建或交互 document.querySelector　id==='browser'?'.browser-navigation':'.program-menu-panel'
63.50　创建或交互 document.getElementById　'status-anchor'
64.47　创建或交互 document.querySelector　'.program-icon-button'
64.98　创建或交互 b.querySelector　'img'
69.55　创建或交互 document.querySelector　'.program-icon-button,.program-menu-orbit'
73.18　创建或交互 document.querySelector　'.program-icon-button'
78.28　创建或交互 document.querySelector　'.program-icon-button'
101.45　创建或交互 document.querySelector　'.program-icon-button'
```

## program-switch.cjs

`核心/OS/AIDEBUG/settings-controls/program-switch.cjs`

工程工具 · 原清单未列入

```text
43.16　创建或交互 document.querySelector　'.program-icon-button'
78.42　创建或交互 document.querySelector　'#dock-coding'
89.14　创建或交互 document.querySelector　'.program-icon-button'
97.96　创建或交互 document.getElementById　'dock-coding'
98.41　创建或交互 document.querySelectorAll　'#desktop-dock button'
108.16　创建或交互 document.getElementById　id
123.88　创建或交互 document.getElementById　'system-alert-text'
125.5　创建或交互 document.addEventListener　'workspace-view-request'
126.5　创建或交互 document.addEventListener　'workspace-view-change'
127.5　创建或交互 entry.addEventListener　'click'
```

## project-navigation.cjs

`核心/OS/AIDEBUG/settings-controls/project-navigation.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
15.123　创建或交互 document.querySelector　'#dock-apps'
28.36　创建或交互 document.body.classList.contains　'workspace-sliding'
29.30　创建或交互 document.querySelector　'#dock-sessions'
30.31　创建或交互 document.querySelector　'#home-inbox'
30.90　创建或交互 document.body.classList.contains　'workspace-sliding'
35.32　创建或交互 document.querySelector　s+' .sd-name'
37.86　创建或交互 document.querySelector　'#dock-sessions'
37.145　创建或交互 document.querySelector　'.sd-tab[aria-selected=true]'
37.210　创建或交互 document.querySelector　'.sd-notice'
37.267　创建或交互 document.querySelectorAll　'#home-inbox .sd-name'
41.86　创建或交互 document.querySelector　'#group-view'
44.29　创建或交互 document.querySelector　'[data-key="person:'+id+'"] .sd-name'
46.26　创建或交互 document.querySelector　'#sd-tab-people'
53.19　创建或交互 document.querySelectorAll　'.program-menu-sections [data-program-section]'
73.39　创建或交互 document.body.classList.contains　'workspace-sliding'
73.98　创建或交互 document.querySelectorAll　'.sd-tabs button'
80.87　创建或交互 document.querySelector　s
86.26　创建或交互 document.addEventListener　'click'
90.35　创建或交互 document.querySelectorAll　'.sd-person'
90.87　创建或交互 document.querySelector　s
93.16　创建或交互 document.querySelector　'#sd-filter'
93.60　创建或交互 document.querySelector　'#sd-find'
96.9　创建或交互 document.querySelector　'.sd-tab[aria-selected=true]'
101.25　创建或交互 document.querySelector　s
104.25　创建或交互 document.querySelector　s
105.33　创建或交互 document.querySelector　'.contact-editor:modal .ce-name'
106.39　创建或交互 document.querySelector　'.contact-editor:modal .ce-name'
108.32　创建或交互 document.querySelector　'.contact-editor:modal'
109.34　创建或交互 document.querySelector　s+' .sd-name'
113.35　创建或交互 document.querySelector　'#dock-sessions'
113.116　创建或交互 document.querySelector　'#sd-tab-people'
113.198　创建或交互 document.body.classList.contains　'workspace-sliding'
114.60　创建或交互 document.querySelector　'#dock-sessions'
127.37　创建或交互 document.querySelector　'#appearance-tab'
127.120　创建或交互 document.querySelector　'.program-menu'
136.54　创建或交互 document.querySelector　'#workbench'
136.98　创建或交互 f?.contentDocument?.querySelector　'.workflow-canvas'
138.16　创建或交互 document.querySelector　'#workbench'
140.12　创建或交互 document.querySelector　'#app-notice'
148.91　创建或交互 document.querySelector　'#canvas-note'
149.28　创建或交互 document.querySelector　'#canvas-text'
149.75　创建或交互 document.querySelector　'#canvas-note'
150.140　创建或交互 document.querySelector('#workbench').contentDocument.querySelector　'[data-node-id="'+id+'"]'
150.140　创建或交互 document.querySelector　'#workbench'
151.28　创建或交互 document.querySelector('#workbench').contentDocument.querySelector　'[data-node-id="'+id+'"] .coding-reference'
151.28　创建或交互 document.querySelector　'#workbench'
152.34　创建或交互 document.querySelector　'#message'
154.55　创建或交互 document.querySelector　'#workbench'
161.31　创建或交互 document.querySelector　'#canvas-project span'
163.35　创建或交互 document.querySelector　'#workbench'
169.41　创建或交互 document.querySelector　'#workbench'
```

## routing-states.cjs

`核心/OS/AIDEBUG/settings-controls/routing-states.cjs`

工程工具 · 原清单未列入 · 直接引用 models.cjs

```text
20.19　创建或交互 document.querySelector　'[data-save="links-status"]'
20.96　创建或交互 document.querySelector　'[data-save="links-status"]'
24.18　创建或交互 document.getElementById　'status-anchor'
29.17　创建或交互 document.querySelector　'.link-pool-empty'
32.36　创建或交互 document.querySelectorAll　'.link-pool-actions button'
33.60　创建或交互 document.getElementById　'model-metadata-sync'
34.31　创建或交互 document.querySelectorAll　'#links-body .role-box'
41.32　创建或交互 document.querySelectorAll　'#links-body .link-pool-empty'
42.38　创建或交互 document.querySelectorAll　'#links-body select'
57.37　创建或交互 document.querySelector　'#link-matrix'
```

## run.cjs

`核心/OS/AIDEBUG/settings-controls/run.cjs`

工程工具 · 原清单未列入 · 直接引用 main.cjs

```text
41.13　创建或交互 document.getElementById　panel
43.13　创建或交互 root.querySelectorAll　selector
60.66　创建或交互 document.getElementById　'api-bubble'
84.24　创建或交互 document.querySelector　'#message'
122.117　创建或交互 document.getElementById　'dock-sessions'
123.27　创建或交互 document.getElementById　'api-bubble'
130.53　创建或交互 document.getElementById　'status-anchor'
140.18　创建或交互 document.getElementById　n+'-tab'
142.18　创建或交互 document.getElementById　n+'-tab'
143.59　创建或交互 document.getElementById　panel
163.58　创建或交互 document.querySelectorAll　'#look-tabs button'
166.31　创建或交互 document.getElementById　id
```

## sera.cjs

`核心/OS/AIDEBUG/settings-controls/sera.cjs`

工程工具 · 原清单未列入

```text
17.35　创建或交互 document.querySelector　s
19.17　创建或交互 document.querySelector　s+' + .glass-select'
21.46　创建或交互 document.querySelector　s
24.17　创建或交互 document.querySelector　s
26.24　创建或交互 document.querySelector　q
26.64　创建或交互 document.getElementById　'links-body'
29.19　创建或交互 document.querySelector　'#link-matrix + .glass-select'
37.19　创建或交互 document.querySelector　'#link-role-image + .glass-select'
42.36　创建或交互 document.querySelectorAll　'#links-page .glass-select'
49.19　创建或交互 document.querySelector　'#link-matrix + .glass-select'
50.30　创建或交互 document.querySelector　'#link-image-default'
```

## snow.cjs

`核心/OS/AIDEBUG/settings-controls/snow.cjs`

工程工具 · 原清单未列入

```text
8.36　创建或交互 document.getElementById　id
15.32　创建或交互 document.querySelectorAll　'#prompt-modes button'
19.19　创建或交互 document.getElementById　id
20.43　创建或交互 document.getElementById　id
22.18　创建或交互 document.getElementById　id
24.31　创建或交互 document.getElementById　id
26.18　创建或交互 document.getElementById　id
30.19　创建或交互 document.getElementById　'release-phase'
31.39　创建或交互 document.getElementById　'release-phase'
31.100　创建或交互 document.getElementById　'release-version'
31.164　创建或交互 document.getElementById　'update-check'
34.18　创建或交互 document.querySelector　'#update-check'
35.31　创建或交互 document.getElementById　'release-message'
47.17　创建或交互 document.querySelector　'.settings-tabs button[aria-selected=true]'
47.90　创建或交互 document.querySelector　'#settings-body'
49.24　创建或交互 document.querySelectorAll　'#onboarding canvas,#onboarding [role=tabpanel] textarea,#release-phase'
```

## topbar-material.cjs

`核心/OS/AIDEBUG/settings-controls/topbar-material.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs、desktop-review.cjs、drawer-context.cjs

```text
12.13　创建或交互 document.querySelector　selector
13.12　创建或交互 document.createElement　'canvas'
18.24　创建或交互 root.querySelectorAll　'*'
59.15　创建或交互 document.querySelector　s
78.16　创建或交互 document.createElement　'div'
79.4　动态状态 layer.id　'aidebug-text-backdrop'
79.37　动态状态 layer.inert　true
86.32　动态状态 document.getElementById('aidebug-text-backdrop').style.zIndex　'-1'
86.32　创建或交互 document.getElementById　'aidebug-text-backdrop'
96.36　创建或交互 document.getElementById　'aidebug-text-backdrop'
```

## window-resize.cjs

`核心/OS/AIDEBUG/settings-controls/window-resize.cjs`

工程工具 · 原清单未列入

```text
36.4　创建或交互 addEventListener　'resize'
81.94　创建或交互 document.querySelector　'#dock-sessions'
88.26　创建或交互 document.getElementById　'api-bubble'
92.67　创建或交互 document.getElementById　'status-anchor'
93.26　创建或交互 document.getElementById　'appearance-tab'
94.60　创建或交互 document.querySelector　'#look-fields input[type=range]'
112.26　创建或交互 document.getElementById　'dock-link'
115.117　创建或交互 document.getElementById　'canvas'
```

## workspace-canvas.cjs

`核心/OS/AIDEBUG/settings-controls/workspace-canvas.cjs`

工程工具 · 原清单未列入

```text
15.36　创建或交互 document.querySelector　'.zoom-button'
28.20　创建或交互 document.querySelectorAll　'[role=menuitem] .ui-menu-item-label'
34.62　创建或交互 document.querySelector　'.workflow-canvas'
58.49　创建或交互 document.getElementById　'dock-apps'
```

## workspace-mentions.cjs

`核心/OS/AIDEBUG/settings-controls/workspace-mentions.cjs`

工程工具 · 原清单未列入

```text
30.15　创建或交互 document.querySelector　'.flow-node[data-node-id="'+CSS.escape(id)+'"]'
32.53　创建或交互 node.querySelector　'.node-image-preview'
44.108　创建或交互 document.querySelector('[data-node-id="'+id+'"]')?.classList.contains　'asset-drop-target'
44.108　创建或交互 document.querySelector　'[data-node-id="'+id+'"]'
53.69　创建或交互 document.getElementById　'message'
54.79　创建或交互 document.querySelectorAll　'#canvas-mentions button'
55.37　创建或交互 document.getElementById　'message'
```

## workspace-wires.cjs

`核心/OS/AIDEBUG/settings-controls/workspace-wires.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
31.18　创建或交互 document.querySelectorAll　selector
42.12　创建或交互 document.createElement　'canvas'
65.38　创建或交互 document.querySelector　'#workspace-module-view'
66.7　创建或交互 document.querySelectorAll　'.workspace-world .ws-card img'
69.33　创建或交互 document.querySelectorAll　'.ws-wire:not(.is-draft)'
85.26　创建或交互 document.querySelector(s)?.classList.contains　'is-link-source'
85.26　创建或交互 document.querySelector　s
91.47　创建或交互 document.querySelector(s)?.classList.contains　'is-link-target'
91.47　创建或交互 document.querySelector　s
92.5　创建或交互 document.querySelector　'.ws-wire.is-draft .ws-wire-line'
94.57　创建或交互 [...document.querySelectorAll('.ws-wire')].find(n=>n.dataset.from===from&&n.dataset.to===to)?.querySelector　'.ws-wire-line'
94.61　创建或交互 document.querySelectorAll　'.ws-wire'
98.18　创建或交互 document.querySelector　'.workspace-viewport'
103.19　创建或交互 document.querySelectorAll　'.ws-wire'
104.15　创建或交互 edge.querySelector　'.ws-wire-hit'
115.48　创建或交互 document.querySelectorAll　'.ws-card[data-wire-endpoint]'
116.5　创建或交互 document.querySelector　'.ws-card[data-wire-endpoint=from]'
117.5　创建或交互 document.querySelector　'.ws-card[data-wire-endpoint=to]'
122.32　创建或交互 document.querySelector　'.ws-wire-line'
125.14　创建或交互 document.querySelector　'.ws-wire-line'
131.30　创建或交互 document.querySelector　'.ws-bridge-line'
154.35　创建或交互 document.querySelectorAll　'.workspace-world .ws-card[data-placement]'
155.8　创建或交互 n.querySelectorAll　'.ws-link-port'
161.37　创建或交互 document.querySelector(s)?.classList.contains　'is-link-source'
161.37　创建或交互 document.querySelector　s
163.39　创建或交互 document.querySelector　'.workspace-world[data-linking]'
164.31　创建或交互 document.querySelector　'.workspace-world [data-canvas-focus]'
174.45　创建或交互 document.querySelector　s
179.42　创建或交互 document.querySelector　'.ws-note:not([hidden]) button'
180.26　创建或交互 document.querySelector　'.ws-menu:not([hidden]),.workspace-world[data-linking]'
189.43　创建或交互 document.querySelector　'.workspace-world[data-linking]'
192.25　创建或交互 document.querySelector　'.workspace-world[data-linking]'
202.35　创建或交互 document.querySelectorAll　'.ws-menu button'
210.47　创建或交互 document.querySelectorAll　'.ws-wire:not(.is-draft)'
215.15　创建或交互 document.querySelector　'.workspace-world'
216.18　创建或交互 world.querySelectorAll　'.ws-wire'
217.16　创建或交互 g.querySelector　'.ws-wire-end'
217.53　创建或交互 g.querySelector　'.ws-wire-line'
219.21　创建或交互 world.querySelectorAll　'.ws-card'
224.11　创建或交互 document.querySelector　'.workspace-viewport'
227.32　创建或交互 document.querySelector　'.workspace-world [data-canvas-focus]'
258.30　创建或交互 document.querySelectorAll　s+' .ws-link-port'
262.37　创建或交互 document.querySelector(s).classList.contains　'is-link-source'
262.37　创建或交互 document.querySelector　s
272.43　创建或交互 document.querySelector　'.workspace-world[data-linking]'
290.40　创建或交互 document.querySelector　'.workspace-world[data-reconnecting=to]'
315.42　创建或交互 document.querySelector　'#workspace-module-view'
317.37　创建或交互 document.querySelectorAll　'.workspace-world .ws-card[data-placement]'
318.8　创建或交互 n.querySelectorAll　'.ws-link-port'
```

## settings-form-alignment.cjs

`核心/OS/AIDEBUG/settings-form-alignment.cjs`

工程工具 · 原清单未列入 · 直接引用 appearance-review.cjs

```text
10.36　创建或交互 document.getElementById　id
18.62　创建或交互 document.querySelector　'#provider-add-area .glass-select'
19.43　创建或交互 document.getElementById　'provider-preset'
22.17　创建或交互 document.getElementById　'provider-preset'
24.6　创建或交互 document.getElementById　'settings-body'
27.16　创建或交互 document.getElementById　'api-key'
28.18　创建或交互 document.querySelector　'.provider-add'
29.20　创建或交互 group.querySelector　'.glass-select'
32.78　创建或交互 document.querySelector　'#providers-page h2'
33.19　创建或交互 document.querySelector　'.add-preset'
41.29　创建或交互 document.querySelector　'#provider-add-area .glass-select'
42.65　创建或交互 document.querySelector　'.glass-select-option[role=option]'
45.19　创建或交互 document.getElementById　'provider-preset'
46.6　创建或交互 document.querySelector　'.glass-select-option[data-index="'+i+'"]'
50.37　创建或交互 document.getElementById　id
52.18　创建或交互 document.getElementById　'api-key'
53.201　创建或交互 document.querySelector　'.provider-add'
53.253　创建或交互 document.querySelector　'.provider-add'
58.18　创建或交互 document.querySelector　'#providers-status.error'
59.20　创建或交互 document.querySelectorAll　'.provider-card'
59.73　创建或交互 n.querySelector　'.provider-row strong'
60.17　创建或交互 row?.querySelector　'.key-line-edit'
60.59　创建或交互 row?.querySelector　'.key-line-mask'
64.42　创建或交互 document.getElementById　'api-key'
67.16　创建或交互 document.querySelector　'.provider-edit-save'
68.17　创建或交互 document.querySelector　'[aria-label="编辑服务商名称"]'
72.77　创建或交互 document.querySelectorAll　'.provider-row strong'
78.45　创建或交互 document.querySelectorAll　'#settings-body input,#settings-body textarea'
91.20　创建或交互 document.querySelector　'[data-look-field="'+key+'"] input[type=range]'
97.19　创建或交互 document.querySelector　'#look-stage .chat-entry.'+role
97.77　创建或交互 entry.querySelector　'.chat-name'
97.113　创建或交互 entry.querySelector　'.chat-text'
```

## contacts-layout.cjs

`核心/OS/AIDEBUG/ui-probe/contacts-layout.cjs`

工程工具 · 原清单未列入 · 直接引用 run.cjs

```text
12.11　创建或交互 document.querySelector　s
13.51　创建或交互 document.body.classList.contains　'workspace-sliding'
51.77　创建或交互 document.querySelector　s
60.38　创建或交互 document.querySelector　'#dock-sessions'
63.36　创建或交互 document.querySelector　'#dock-sessions'
66.11　创建或交互 document.querySelector　s
91.12　创建或交互 document.querySelector　'.gr-messages .chat-main'
91.64　创建或交互 document.querySelector　'.gr-scroll'
92.88　创建或交互 document.querySelectorAll　'.gr-messages [data-halo-live=true]'
94.33　创建或交互 document.querySelector　'.gr-messages [data-halo-live=true]'
96.38　创建或交互 document.querySelectorAll　'.paper-quick'
98.30　创建或交互 document.querySelectorAll　'.gr-member'
104.15　创建或交互 document.querySelector　'dialog.ce-public[open]'
105.13　创建或交互 card?.querySelector　'.ce-name'
105.60　创建或交互 card.querySelector　'input,textarea,select,[contenteditable],button:not(.ce-close)'
109.39　创建或交互 document.querySelector　'dialog.ce-public[open]'
109.89　创建或交互 document.querySelector　'#growth-members'
118.37　创建或交互 document.querySelector　'.gr-room textarea'
121.37　创建或交互 document.querySelector　'.gr-room textarea'
126.58　创建或交互 document.querySelector　'#group-view textarea'
129.37　创建或交互 document.querySelector　'#group-view textarea'
136.44　创建或交互 document.querySelector　'#dock-sessions'
139.42　创建或交互 document.querySelector　'#dock-sessions'
148.19　创建或交互 document.querySelectorAll　'#contacts-view .cp-row .cp-name'
149.23　创建或交互 document.querySelector　'#contacts-view [data-growth-team]'
161.57　创建或交互 document.querySelector　s+' textarea'
165.16　创建或交互 document.querySelector　s
166.13　创建或交互 page.querySelector　'.gv-back,.gr-back'
166.71　创建或交互 page.querySelector　'.gv-head'
172.73　创建或交互 document.querySelector　'#cp-tab-groups'
178.39　创建或交互 document.querySelector　'#contacts-view'
193.31　创建或交互 document.querySelector　'.aieyra-tool-stream .aieyra-t-row'
193.112　创建或交互 document.querySelector　'#message'
195.28　创建或交互 document.querySelector　'#message'
200.16　创建或交互 document.querySelector　'#message'
200.58　创建或交互 document.querySelector　'#conversation-scroll'
```

## dom.cjs

`核心/OS/AIDEBUG/ui-probe/dom.cjs`

工程工具 · 原清单未列入 · 直接引用 session.cjs

```text
7.3　动态状态 state.id　n=>{ if(!(n instanceof Element))return null; if(!state.ids.has(n)){const id=state.prefix+(++state.next);state.ids.set(n,id);sta…
13.4　创建或交互 window.addEventListener　type
29.18　创建或交互 root.querySelectorAll　'*'
36.57　创建或交互 n.getRootNode().getElementById　id
45.113　创建或交互 root.querySelectorAll　s
101.36　创建或交互 document.querySelectorAll　'iframe,frame'
115.3　创建或交互 window.addEventListener　'message'
```

## home-cold.cjs

`核心/OS/AIDEBUG/ui-probe/home-cold.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
31.17　创建或交互 document.getElementById　'message'
39.17　创建或交互 document.getElementById　'message'
41.3　创建或交互 document.addEventListener　'keydown'
43.4　创建或交互 message.addEventListener　'input'
64.15　创建或交互 document.querySelector　'#message'
66.4　创建或交互 document.querySelector　'#conversation'
69.13　创建或交互 document.querySelector　'#conversation'
73.19　创建或交互 box.querySelectorAll　'.chat-text,#voice'
87.14　创建或交互 document.querySelector　'#panel .hx-list'
88.74　创建或交互 document.querySelector　'.hx-top'
99.39　创建或交互 document.querySelector　'#message'
102.11　创建或交互 document.getElementById　'add-attachment'
104.4　创建或交互 document.getElementById　'panel'
107.51　创建或交互 document.querySelector　'#composer-menu [data-action=album]'
109.48　创建或交互 document.querySelector　'#image-album'
112.15　创建或交互 document.querySelector　'#image-album'
113.39　创建或交互 document.body.classList.contains　'album-open'
115.46　创建或交互 document.querySelector　'#image-orb,#image-ball'
116.11　创建或交互 document.querySelector　'#image-album'
116.75　创建或交互 document.querySelector　'#message'
146.15　创建或交互 document.getElementById　'message'
146.56　创建或交互 document.querySelector　'.recovered-sends'
150.13　创建或交互 panel.querySelectorAll　'.recovered-send textarea'
199.16　创建或交互 document.getElementById　'message'
```

## link-board-window.cjs

`核心/OS/AIDEBUG/ui-probe/link-board-window.cjs`

工程工具 · 原清单未列入

```text
14.13　创建或交互 BrowserWindow　{show:false,width:1190,height:775,useContentSize:true, webPreferences:{backgroundThrottling:false,paintWhenInitiallyHidden:true…
20.54　创建或交互 document.querySelector　'#station-board'
32.18　创建或交互 document.querySelectorAll　'.seat'
33.17　创建或交互 document.getElementById　'open-share'
34.18　创建或交互 document.querySelector　'#station-board:popover-open [data-feed="scope:1"]'
36.16　创建或交互 document.getElementById　'share-list'
37.12　创建或交互 list.querySelector　'[data-feed="issue:2"]'
38.7　创建或交互 list.querySelector　'[data-feed="scope:1"] .feed-author'
40.8　创建或交互 list.querySelector　'time,details,button,input,select,form'
43.17　创建或交互 document.getElementById　'inbox-view'
44.28　创建或交互 document.querySelector　'#collaboration-inbox .inbox-row[data-kind=owned]'
47.18　创建或交互 document.getElementById　'share-project'
51.17　创建或交互 document.getElementById　'collaboration-inbox'
52.12　创建或交互 document.getElementById　'share-project'
53.9　创建或交互 inbox.querySelector　'.inbox-empty,.inbox-row'
54.8　创建或交互 document.getElementById('share-list').querySelector　'[data-feed="scope:1"]'
54.8　创建或交互 document.getElementById　'share-list'
57.18　创建或交互 document.getElementById　'share-project'
62.34　创建或交互 document.querySelector　'#collaboration-inbox'
64.13　创建或交互 document.getElementById　'station-board'
65.16　创建或交互 document.getElementById　'collaboration-inbox'
68.51　创建或交互 list.querySelector　'time,details,button,input,select,form'
```

## link.cjs

`核心/OS/AIDEBUG/ui-probe/link.cjs`

工程工具 · 原清单未列入 · 直接引用 link-coordination.cjs

```text
35.17　创建或交互 document.querySelectorAll　'.seat[aria-expanded=true]'
36.14　创建或交互 document.getElementById　'pair-detail'
38.39　创建或交互 document.getElementById　'world'
48.50　创建或交互 document.getElementById　'world'
49.38　创建或交互 document.querySelectorAll　'#nodes .seat'
54.12　创建或交互 document.querySelector　s
59.43　创建或交互 document.querySelector　'#surface[data-pair-phase=expanded] > #pair-detail:not([hidden])'
61.15　创建或交互 document.getElementById　'pair-detail'
65.13　创建或交互 document.querySelectorAll　'.seat[aria-controls=pair-detail][aria-expanded=true]'
110.21　创建或交互 document.getElementById　'surface'
114.14　创建或交互 document.querySelector　q
115.48　创建或交互 node.querySelector　'.seat-state-label'
116.10　创建或交互 node.querySelector　'.seat-brief'
116.83　创建或交互 node.querySelector　'.status-signal i'
122.17　创建或交互 document.getElementById　'fit'
131.18　创建或交互 document.querySelectorAll　'#nodes .seat[data-project="os"]'
137.11　创建或交互 document.getElementById　'surface'
189.12　创建或交互 document.querySelector　'#growth-office'
189.58　创建或交互 a.querySelectorAll　'.gl-desk[data-self=true]'
190.11　创建或交互 a.querySelector　'.gl-sync'
191.5　创建或交互 a.querySelectorAll　'.gl-desk'
199.16　创建或交互 document.querySelector　'.gl-desk[data-self=true]'
199.73　创建或交互 document.querySelector　q
200.18　创建或交互 self.querySelector　'.name small'
203.44　创建或交互 document.querySelector　'.gl-desk[data-self=true] img.role-face'
204.52　创建或交互 document.querySelectorAll　'.gl-desk'
204.114　创建或交互 n.querySelector　'.name span'
210.16　创建或交互 document.querySelector　'#pair-detail .gl-seat-popover'
212.7　创建或交互 pane.querySelector　'input,textarea,form'
218.43　创建或交互 document.querySelector　'.gl-sync'
219.5　创建或交互 document.querySelectorAll　'.gl-desk[data-online=true]'
222.36　创建或交互 document.getElementById　'surface'
224.13　创建或交互 document.querySelector　'#project-names [data-kind=community]'
231.27　创建或交互 document.querySelector　'.gl-desk[data-seat="71"] img.role-face'
232.35　创建或交互 document.querySelector　'#growth-office'
260.15　创建或交互 document.querySelector　a
260.46　创建或交互 document.querySelector　b
261.29　创建或交互 document.querySelectorAll　'.hg-person'
269.18　创建或交互 document.querySelector　'#hub-growth'
272.19　创建或交互 panel?.querySelector　'.hg-member-info > strong'
274.19　创建或交互 document.querySelectorAll　'.hg-branch[data-reporting=true]'
278.17　创建或交互 document.querySelector　'.hg-sprout,.hg-beam[data-state=working]'
279.24　创建或交互 panel.querySelector　'textarea,input,[contenteditable=true]'
285.46　创建或交互 document.getElementById　'hub-node-card'
302.18　创建或交互 document.getElementById　id
303.19　创建或交互 el　'release-phase'
303.59　创建或交互 el　'release-account'
304.14　创建或交互 el　'release-version'
304.55　创建或交互 el　'update-check'
304.93　创建或交互 el　'update-rollback'
328.57　创建或交互 document.querySelector　'#repo-files details'
333.16　创建或交互 document.querySelector　'#repo-files'
338.31　创建或交互 document.querySelector　q
340.14　创建或交互 document.querySelector　q
349.40　创建或交互 document.querySelector　'#repo-files [data-change=add]:last-child'
382.19　创建或交互 document.querySelectorAll　'#home-inbox [data-growth-seat]'
393.16　创建或交互 document.querySelector　area
395.18　创建或交互 root.querySelector　'[data-growth-seat="'+n+'"]'
396.19　创建或交互 row(n)?.querySelector　'.chat-name'
400.31　创建或交互 me.querySelector　'.gr-badge'
401.20　创建或交互 row(71).querySelector　'img.role-face'
403.18　创建或交互 root.querySelectorAll　'[data-growth-self=true]'
404.14　创建或交互 row(91).querySelector　'img.role-face'
419.19　创建或交互 document.querySelector　'.gr-room textarea'
420.22　创建或交互 document.querySelector　'#dock-sessions'
459.46　创建或交互 document.querySelectorAll　'.seat[data-program]'
461.46　创建或交互 document.querySelector　'#surface[data-moving]'
462.55　创建或交互 document.querySelectorAll　'.seat[data-program]'
463.7　创建或交互 n.querySelector　'.name span'
463.49　创建或交互 n.querySelector　'.name small'
472.14　创建或交互 document.querySelector　'#surface > #world > #growth-office'
473.35　创建或交互 el.querySelector　'h2.project-zone.team-zone'
474.27　创建或交互 document.querySelector　'#nodes'
476.42　创建或交互 document.querySelector　'#growth-office'
478.14　创建或交互 document.querySelector　'#growth-office'
479.17　创建或交互 el.querySelector　'h2 .gl-title'
479.57　创建或交互 title?.querySelector　'.gl-sync[role=status]'
480.13　创建或交互 document.querySelector　'#growth-open, #growth-office .gl-surface, dialog#growth-office'
481.54　创建或交互 el.querySelector　'button:not([hidden]),.gl-desk'
482.40　创建或交互 title?.querySelector　'.gl-heading'
484.9　创建或交互 el.querySelector　'.gl-peer-form'
487.46　创建或交互 document.querySelector　'.gl-sync'
487.111　创建或交互 document.querySelector　'.gl-desk'
500.21　创建或交互 document.querySelectorAll　'.seat[data-program]'
501.17　创建或交互 document.querySelector　'#surface'
508.26　创建或交互 document.querySelector　'.team-zone'
509.7　创建或交互 document.querySelector　'.seat[data-permanent],.seat .work-orbit,.seat .seat-art img,.seat .seat-art canvas,.seat .seat-art image'
510.10　创建或交互 document.querySelectorAll　'.seat[data-program]'
511.7　创建或交互 n.querySelector　'.studio path'
511.57　创建或交互 n.querySelector　'.seat-art'
514.21　创建或交互 document.querySelectorAll　'.seat[data-program]'
516.22　创建或交互 n.querySelector　q
521.67　创建或交互 n.querySelector　'.studio'
523.39　创建或交互 document.querySelector　sel
524.18　创建或交互 document.querySelector　'#studio-light,.studio .aura,.studio radialGradient,.studio filter'
525.26　创建或交互 el.querySelector　'.seat-art'
529.35　创建或交互 document.querySelectorAll　'.seat[data-program]'
541.37　创建或交互 document.querySelector　'.seat[data-target=selected]'
545.28　创建或交互 document.querySelector　'[data-lifting],.seat[data-target]'
545.89　创建或交互 document.querySelector　'#pair-detail'
557.26　创建或交互 document.querySelector　'#station-note'
557.74　创建或交互 document.querySelector　'#pair-detail'
561.31　创建或交互 document.getElementById　'pair-detail'
563.32　创建或交互 document.querySelector　'#pair-detail'
565.19　创建或交互 document.querySelector　'#pair-detail .canvas-resize'
573.26　创建或交互 document.querySelector　'#pair-detail'
576.26　创建或交互 document.querySelectorAll　'.seat[data-pair] .portrait'
576.94　创建或交互 document.querySelectorAll　'.seat .member-state'
579.41　创建或交互 document.querySelector　'#surface[data-pair-phase=expanded] .pair-detail:not([hidden])'
581.50　创建或交互 document.getElementById　id
590.26　创建或交互 document.querySelectorAll　'.pair-person'
592.40　创建或交互 document.querySelector　'#pair-detail'
597.16　创建或交互 document.querySelector　'.seat[data-pair=executor]'
597.74　创建或交互 document.querySelector　'.seat[data-pair=core]'
598.16　创建或交互 document.getElementById　'pair-detail'
598.63　创建或交互 document.getElementById　'surface'
613.22　创建或交互 document.querySelectorAll　'.seat'
620.17　创建或交互 document.getElementById　'access-fallback'
620.62　创建或交互 document.getElementById　'access-command'
622.5　动态状态 panel.hidden　false
630.14　创建或交互 document.getElementById　'access-command'
634.21　创建或交互 document.getElementById　'access-command'
634.72　动态状态 document.getElementById('access-fallback').hidden　true
634.72　创建或交互 document.getElementById　'access-fallback'
638.9　创建或交互 document.querySelector　'#find-station,#station-search,#station-query,#station-results'
639.17　创建或交互 document.querySelector　'.seat[data-program=executor]'
643.69　创建或交互 document.querySelector　'#station-search:popover-open'
648.14　创建或交互 document.querySelector　q+' .art'
655.17　创建或交互 document.querySelector　'.seat[data-program=executor]'
667.16　创建或交互 document.querySelector　'.seat[data-program=executor] .studio'
668.14　创建或交互 document.getElementById　'world'
670.14　创建或交互 svg.querySelectorAll　'path'
679.19　创建或交互 document.getElementById　'surface'
679.60　创建或交互 document.getElementById　'world'
690.13　创建或交互 surface.querySelector　'.desk-group[data-kind=whole]'
692.23　创建或交互 surface.querySelectorAll　'.seat .art'
704.46　创建或交互 document.querySelector　q+'.seat'
707.36　创建或交互 document.querySelectorAll　'#nodes .seat'
708.5　创建或交互 seat.querySelector　'.seat-state'
719.18　创建或交互 document.querySelector　selector+' .speech'
724.13　创建或交互 document.querySelectorAll　selector+' .speech'
727.50　创建或交互 document.querySelector　'#surface[data-moving],#surface[data-arranging]'
733.17　创建或交互 document.querySelector　'#station-note:not([hidden]) .note-exchange'
742.22　创建或交互 document.querySelectorAll　'#zones h2'
742.67　创建或交互 document.querySelector　'#route-labels path'
748.21　创建或交互 document.querySelectorAll　'#lines path'
753.8　创建或交互 document.querySelector　'#delivery-lines,#speech-lines,#lines marker,#lines circle'
754.9　创建或交互 document.querySelector　'#nodes .seat .seat-arrival'
772.63　创建或交互 document.querySelector　'#board > header'
774.11　创建或交互 document.querySelector　'.zoom-tools'
775.33　创建或交互 document.getElementById　'canvas'
792.20　创建或交互 document.querySelectorAll　'.seat'
793.17　创建或交互 seat?.querySelector　'.seat-brief[data-scroll]'
794.17　创建或交互 seat.querySelector　'.studio[data-mark=custom]'
795.17　创建或交互 seat.querySelector　'.seat-state'
801.10　创建或交互 document.querySelectorAll　'.seat[data-program]'
802.25　创建或交互 document.querySelectorAll　'.seat[data-program]'
802.105　创建或交互 n.querySelectorAll　'.member-state'
803.24　创建或交互 document.querySelectorAll　'.seat[data-program]'
804.13　创建或交互 document.querySelectorAll　'.seat:not([data-program]):not([data-project=eyra-team])'
805.13　创建或交互 document.querySelectorAll　'.seat:not([data-program]) .studio[data-mark]:has(.sweep)'
806.12　创建或交互 document.querySelectorAll　'.seat[data-state=working] .status-signal'
807.11　创建或交互 document.querySelector　'.work-orbit,#inspector,[data-permanent=archive],.studio .emitter,.studio .readout'
828.16　创建或交互 document.querySelector　'.chat-layer-mini:not([hidden]) .chat-layer-avatar .role-ring'
829.16　创建或交互 ring?.querySelector　'.halo-flow'
841.32　创建或交互 document.getElementById　'link-chat'
843.62　创建或交互 document.querySelector　'.zoom-tools'
857.15　创建或交互 document.querySelector　'.zoom-tools'
858.20　创建或交互 document.getElementById　'portrait-space'
860.7　创建或交互 document.getElementById　'copy-access'
870.19　创建或交互 document.getElementById　'surface'
871.52　创建或交互 document.getElementById　'world'
883.15　创建或交互 document.querySelector　'.zoom-tools.canvas-toolbar'
884.19　创建或交互 bar.querySelector　'.canvas-zoom output'
884.80　创建或交互 document.getElementById　'copy-access'
884.133　创建或交互 document.getElementById　'map-more'
884.176　创建或交互 bar.querySelectorAll　'.paper-quick button,.canvas-zoom button,.canvas-fit'
884.305　创建或交互 bar.querySelector　'.link-corner-actions #'+id
884.355　创建或交互 document.querySelector　'.station-actions'
884.411　创建或交互 bar.querySelectorAll　'button:not([hidden])'
886.88　创建或交互 button.querySelector　'svg path,i[data-icon]'
922.18　创建或交互 document.getElementById　'canvas'
922.60　创建或交互 document.getElementById　'surface'
924.15　创建或交互 document.getElementById　'copy-access'
924.68　创建或交互 document.getElementById　'map-more'
932.17　创建或交互 document.getElementById　'canvas'
933.6　动态状态 node.style.maxWidth　'440px'
933.34　动态状态 node.style.marginLeft　'auto'
937.19　创建或交互 document.getElementById　'copy-access'
938.13　创建或交互 document.getElementById　'surface'
938.131　创建或交互 document.querySelector　'#map-more,#map-options'
943.17　创建或交互 document.getElementById　'canvas'
944.6　动态状态 node.style.maxWidth　prev.max
944.35　动态状态 node.style.marginLeft　prev.margin
947.41　创建或交互 document.getElementById　'surface'
956.21　创建或交互 document.querySelectorAll　'#nodes .seat'
957.16　创建或交互 document.querySelectorAll　'.seat .speech'
965.45　创建或交互 document.getElementById　'copy-access'
965.93　创建或交互 document.getElementById　'map-more'
1003.16　创建或交互 document.querySelector　q
1004.29　创建或交互 node.querySelector　'.art'
1005.24　创建或交互 node.querySelector　'.name'
1005.87　创建或交互 node.querySelector　'.speech'
1022.33　创建或交互 document.querySelector　q+' .studio'
1045.16　创建或交互 document.querySelector　q
1047.58　创建或交互 node.querySelector　'.seat-brief'
1050.46　创建或交互 node.querySelector　'.seat-state-label'
1073.16　创建或交互 document.querySelector　q
1074.23　创建或交互 document.querySelector　'.seat:not([role=button][aria-expanded=false]),#inspector,#roster-view,.archive-entry,#station-note:not([hidden])'
1082.26　创建或交互 document.querySelector　'#pair-detail'
1092.16　创建或交互 document.querySelector　'#station-note:not([hidden])'
1095.28　创建或交互 document.getElementById　'station-note'
1099.14　创建或交互 document.getElementById　'station-note'
1100.21　创建或交互 el.querySelector　cls
1102.14　创建或交互 el.querySelector　'.note-mark svg'
1103.17　创建或交互 el.querySelector　'.note-caption .note-document svg'
1103.72　创建或交互 el.querySelector　'.note-channel'
1104.9　创建或交互 el.querySelector　'.note-caption'
1104.75　创建或交互 el.querySelector　'.note-brief'
1113.16　创建或交互 document.getElementById　'station-note'
1113.85　创建或交互 document.querySelector　q
1122.26　创建或交互 document.getElementById　'station-note'
1125.18　创建或交互 document.querySelector　q
1127.26　创建或交互 document.getElementById　'station-note'
1134.24　创建或交互 document.querySelectorAll　'#zones .project-zone>span'
1146.52　创建或交互 document.querySelector　'#surface[data-dragging]'
1147.9　创建或交互 document.querySelectorAll　'#zones .project-zone>span'
1149.36　创建或交互 document.getElementById　'surface'
1151.39　创建或交互 document.getElementById　'project-names'
1152.13　创建或交互 document.querySelector　'#project-names .desk-group .group-art'
1153.13　创建或交互 document.querySelector　'#nodes .seat'
1154.12　创建或交互 document.querySelectorAll　'#project-names .desk-group'
1154.83　创建或交互 document.querySelectorAll　'#project-names button'
1162.36　创建或交互 document.getElementById　'surface'
1165.14　创建或交互 document.querySelector　'#project-names .desk-group[data-kind=whole]'
1166.16　创建或交互 n?.querySelector　'svg'
1167.20　创建或交互 document.querySelectorAll　'#project-names article'
1167.84　创建或交互 n?.querySelector　'strong'
1180.32　创建或交互 document.querySelector　'#seat-tools,.office-sections,.archive-entry,.archive-library,#chat-scroll'
1196.14　创建或交互 document.querySelector　'#station-note:not([hidden])'
1202.26　创建或交互 document.getElementById　'station-note'
1239.20　创建或交互 document.querySelector　q
1252.56　创建或交互 document.querySelector　'#model-display'
1256.21　创建或交互 document.querySelectorAll　'button[role=menuitemradio]'
1288.79　创建或交互 document.querySelector　q
1300.57　创建或交互 document.querySelector　'#account-status'
1330.16　创建或交互 document.querySelector　'#station-note:not([hidden])'
1334.14　创建或交互 document.querySelector　'#station-note'
1347.27　创建或交互 document.querySelector　'#inspector,#roster-view,.seat[aria-pressed]'
1356.21　创建或交互 document.querySelectorAll　'#nodes .seat[data-project="os"]'
1360.7　创建或交互 chief.querySelector　'.name span'
1361.7　创建或交互 chief.querySelector　'.name small'
1362.8　创建或交互 document.querySelector　'.seat[data-permanent=maintainer]'
1365.30　创建或交互 document.querySelectorAll　'.seat[data-permanent=core] .name > :is(span,small)'
1370.21　创建或交互 document.querySelectorAll　'#nodes .seat'
1373.7　创建或交互 desk.querySelector　'.name span'
1375.11　创建或交互 desk.querySelectorAll　'.name span,.name small'
1381.16　创建或交互 document.querySelector　'#activity'
1382.21　创建或交互 document.querySelectorAll　'.seat'
1383.32　创建或交互 s.querySelector　'.seat-arrival'
1390.16　创建或交互 document.querySelector　'#activity'
1398.29　创建或交互 document.querySelector　'.seat[data-permanent=core]:not([data-duty])'
1400.16　创建或交互 document.querySelector　'.seat[data-duties~='+duty+']'
1401.41　创建或交互 seat.querySelector　'.name span'
1401.98　创建或交互 seat.querySelector　'.name small'
1402.7　创建或交互 seat.querySelector　'.seat-state-label'
1402.68　创建或交互 seat.querySelector　'.seat-brief'
1408.20　创建或交互 document.querySelector　'#surface[data-view=stations]:not([data-arranging]):not([data-moving])'
1409.17　创建或交互 surface?.querySelector　'.seat[data-duties~=center][data-state=working]:not([data-offscreen])'
1410.16　创建或交互 seat?.querySelector　'.status-signal i'
1416.89　创建或交互 document.getElementById　'world'
1431.27　创建或交互 document.querySelector　'.work-orbit'
1432.7　创建或交互 document.querySelector　'.seat[data-duties~=center] .art svg path'
1446.17　创建或交互 document.querySelector　'.seat[data-duties~=center]'
1446.75　创建或交互 seat.querySelector　'.status-signal i'
1457.16　创建或交互 document.getElementById　'activity'
1458.19　创建或交互 node.querySelector　':scope > .delivery-activity[data-phase]'
1459.13　创建或交互 node.classList.contains　'away'
1460.67　创建或交互 receipt.querySelector　'.delivery-stage'
1469.72　创建或交互 document.getElementById　'dock-link'
1472.71　创建或交互 document.getElementById　'dock-link'
1511.15　创建或交互 document.querySelector　'#station-board:popover-open'
1511.74　创建或交互 document.querySelector　'#share-list'
1512.17　创建或交互 list.querySelector　'article[data-feed="issue:2"]'
1513.7　创建或交互 list.querySelector　'article[data-feed="scope:1"]'
1516.17　创建或交互 document.querySelector　'#station-board'
1516.63　创建或交互 document.querySelector　'#share-list'
1518.8　创建或交互 board.querySelector　'form,input,textarea,[contenteditable=true],#share-issue,#share-compose,#share-send,#share-brief,#share-nav'
1519.50　创建或交互 list.querySelector　'button,details,time'
1521.11　创建或交互 list.querySelectorAll　'.feed-row'
1521.58　创建或交互 row.querySelector　'i[data-icon][aria-label]'
1522.9　创建或交互 row.querySelector　'.feed-author'
1522.64　创建或交互 row.querySelector　'.feed-headline'
1523.8　创建或交互 document.querySelector　'#open-share'
1529.16　创建或交互 document.querySelector　'#collaboration-inbox'
1529.67　创建或交互 list.querySelector　'.inbox-row[data-kind=owned]'
1530.36　创建或交互 document.querySelector　'#share-list'
1531.7　创建或交互 row?.querySelector　'.feed-author'
1533.8　创建或交互 list.querySelector　'button,select,details,form,input,textarea,[contenteditable=true],time'
1540.41　创建或交互 document.querySelector　'#station-board:popover-open'
```

## link.cjs

`核心/OS/AIDEBUG/ui-probe/link.cjs`

工程工具 · 原清单未列入 · 直接引用 link-coordination.cjs

```text
1548.18　创建或交互 document.querySelector　'#hub-view .hub-network'
1553.18　创建或交互 document.querySelector　'#hub-doc-view'
1553.64　创建或交互 panel?.querySelector　'.hv-stage'
1555.23　创建或交互 stage.querySelectorAll　'.hv-kpi strong'
1557.13　创建或交互 document.querySelector　'#hub-node-name'
1558.15　创建或交互 panel.querySelectorAll　'button,a[href],summary,[role=button]'
```

## lino-search.cjs

`核心/OS/AIDEBUG/ui-probe/lino-search.cjs`

工程工具 · 原清单未列入

```text
18.14　标记 section#station-search　查找工位
18.69　标记 div.station-query
18.96　标记 input#station-query　combobox · text
18.264　标记 div#station-results　listbox
18.311　标记 p#station-count　status
19.15　标记 button#find-station　button
20.19　样式 #station-search
20.142　样式 #station-search:popover-open
20.206　样式 #station-results
20.275　样式 #station-results [role=option]
22.1　样式 import
25.1　样式 document.querySelector('#refresh').onclick=()=>
27.149　标记 body
27.163　标记 div.zoom-tools
27.202　标记 button#refresh
40.12　创建或交互 BrowserWindow　{show:false,frame:false,width:360,height:440,useContentSize:true, webPreferences:{partition,sandbox:true,nodeIntegration:false,…
43.2　创建或交互 wc.setWindowOpenHandler　()=>({action:'deny'})
```

## parity.cjs

`核心/OS/AIDEBUG/ui-probe/parity.cjs`

工程工具 · 原清单未列入 · 直接引用 office.cjs

```text
80.13　创建或交互 document.querySelector　'#dock-home'
92.17　创建或交互 document.querySelector　'#home-inbox'
105.19　创建或交互 document.getElementById　id
108.6　创建或交互 document.getElementById　'update-check'
108.56　创建或交互 document.getElementById　'update-rollback'
120.15　创建或交互 document.getElementById　'code-module-view'
121.16　创建或交互 view.querySelector　'.map-network'
122.51　创建或交互 graph?.querySelector　'.map-step[data-author="'+role+'"]'
124.16　创建或交互 seat?.querySelector　'.map-agent-avatar'
124.62　创建或交互 seat?.querySelector　'.map-who b'
130.16　创建或交互 graph?.querySelector　'.map-project .map-name h2'
131.52　创建或交互 graph.querySelector　'.map-connect'
132.8　创建或交互 graph.querySelector　'.map-project .map-link-mark svg'
134.16　创建或交互 graph?.querySelectorAll　'.map-file'
135.66　创建或交互 view.querySelector　'.code-world [role=button],.code-world button'
137.50　创建或交互 view.querySelector　'.flow-feed'
159.15　创建或交互 document.querySelector　'#hub-view [data-node="hub.growth"] .hg-caption'
172.18　创建或交互 document.querySelector　'#activity'
174.16　创建或交互 document.querySelectorAll　'.seat[data-program]'
```
