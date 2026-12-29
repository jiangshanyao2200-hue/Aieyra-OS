# 界面 · 联系人

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## contacts-module.mjs

`核心/OS/Program/contacts/contacts-module.mjs`

产品与共享层 · 原清单未列入 · 直接引用 contacts-module.mjs

```text
21.2　动态状态 document.body.dataset.roomWindow　target.kind
35.3　动态状态 body.inert　closing.wasInert
40.70　动态状态 body.inert　true
53.2　创建或交互 document.body.classList.add　'contacts-module'
55.2　创建或交互 document.addEventListener　'workspace-modal-change'
56.15　创建或交互 document.getElementById　'notice'
61.3　动态状态 banner.hidden　true
64.44　动态状态 banner.hidden　false
66.41　动态状态 banner.hidden　true
72.16　动态状态 banner.dataset.groupGone　'true'
105.3　动态状态 document.body.dataset.visible　String(visible)
117.100　创建或交互 document.getElementById　id
118.2　创建或交互 document.addEventListener　'workspace-view-change'
122.2　动态状态 document.body.dataset.placement　descriptor.placement
123.36　动态状态 document.body.dataset.placement　s.placement
124.2　创建或交互 window.addEventListener　'beforeunload'
```

## contacts.css

`核心/OS/Program/contacts/contacts.css`

产品与共享层 · 原登记消费 token.glass · 直接引用 contacts.css

```text
16.1　样式 body
16.8　变量 --panel-alpha　calc((100 - var(--panel-clear,100)) / 100 * .86)
16.72　变量 --panel-blur　calc((100 - var(--panel-clear,100)) * .26px)
18.1　条件或定义 @property --workspace-x
19.1　样式 body
19.8　变量 --sd-push　0px
19.23　变量 --al-push　0px
19.38　变量 --ui-workspace-inset-left　var(--sd-push)
19.80　变量 --ui-workspace-inset-right　var(--al-push)
22.1　样式 body #desktop-dock #dock-sessions
23.1　样式 body:not([data-land=core]) #desktop-dock #dock-home
24.1　样式 body #desktop-dock #dock-contacts
25.1　样式 body #desktop-dock #dock-sessions
26.1　样式 body :is(#dock-sessions,#sd-new) svg
27.1　样式 body #desktop-dock #dock-sessions::after
30.1　样式 #dock-sessions svg path
31.1　样式 body.session-drawer-open #dock-sessions .m1
32.1　样式 body.session-drawer-open #dock-sessions .m3
34.1　样式 .contact-ring
34.17　变量 --role-tone　214,220,232
36.1　样式 :is(.sd-row,.cp-row,.sd-pick,.gv-pick):focus-visible
39.1　样式 .glide
40.1　样式 .glide[data-show=true]
41.1　样式 .glide[data-jump=true]
42.1　样式 .glide:is(:has(~ :focus-visible),:has(~ * :focus-visible))
45.1　条件或定义 @layer aieyra-workspace
46.1　样式 body:is(.sd-geom,.al-geom) :is(#screen,#os-home,#view-surface)
49.1　样式 .home-inbox
50.1　样式 .home-inbox[hidden]
51.1　样式 .home-inbox #sd-new
52.1　样式 body:is(.sd-geom,.al-geom):not([data-eyra-placement=compact],[data-form=folded]) #bottom-bar
53.1　样式 body[data-eyra-placement=compact]:is(.sd-geom,.al-geom):not([data-form=folded]) #bottom-bar
54.1　样式 body[data-form=folded][data-eyra-placement]:is(.sd-geom,.al-geom) #bottom-bar
56.1　样式 .session-drawer
57.1　样式 .session-drawer[hidden]
59.1　样式 body.contacts-module .session-drawer
60.1　样式 body.contacts-module #notice[data-group-gone]
61.1　样式 .sd-list
62.1　样式 .sd-row
63.1　样式 :is(.sd-row,.cp-session,.cp-group) img
64.1　样式 :is(.sd-row,.cp-row)[data-pulling=true]
65.1　样式 .sd-list,.cp-list
66.1　样式 .sd-row,.cp-row
67.2　变量 --contact-axis　min(var(--chat-small-avatar,46px),clamp(40px,24cqi,72px))
69.1　样式 :is(.sd-row,.cp-row) .role-ring
70.2　变量 --contact-face　min(var(--contact-axis),var(--public-size,var(--contact-axis)))
74.1　样式 :is(.sd-row,.cp-row) .role-ring .role-face
75.1　样式 :is(.sd-row,.cp-row) .group-face
75.35　变量 --size　var(--contact-axis)!important
76.1　样式 .sd-text
77.1　样式 .sd-line
78.1　样式 body .sd-name
79.1　样式 .sd-last
80.1　样式 .sd-eyra
81.1　样式 .sd-toggle
82.1　样式 .sd-toggle svg,.sd-pick-new svg
83.1　样式 .sd-toggle[aria-expanded=true] svg
84.1　样式 .sd-toggle:is(:hover,:focus-visible)
86.1　样式 .sd-toggle::before
87.1　样式 .sd-sessions
88.1　条件或定义 @keyframes sd-expand
88.24　样式 from
88.62　样式 to
89.1　样式 .sd-session
90.1　样式 #home-inbox
91.1　样式 #home-inbox .sd-list
93.1　样式 #home-inbox .sd-active-cursor
99.1　样式 #home-inbox .sd-active-cursor::before
103.1　样式 #home-inbox .sd-active-cursor.no-motion
104.1　样式 #home-inbox .sd-row
105.1　样式 #home-inbox .sd-row:is(:hover,:focus-within)
106.1　样式 #home-inbox .sd-row[aria-current=true]
107.1　样式 #home-inbox .sd-row:not(.sd-person):active
108.1　样式 #home-inbox .sd-row:focus-visible
109.1　样式 :is(#home-inbox .sd-folder,#contacts-view .cp-team)
115.1　样式 :is(.sd-folder,.cp-team) .sd-folder-chevron
116.1　样式 .sd-folder-chevron svg
117.1　样式 [aria-expanded=true]>.sd-folder-chevron
118.1　样式 .sd-folder-name
119.1　样式 :is(#home-inbox .sd-folder,#contacts-view .cp-team):enabled:is(:hover,:focus-visible)
120.1　样式 :is(#home-inbox .sd-folder,#contacts-view .cp-team):focus-visible
121.1　样式 :is(#home-inbox .sd-folder,#contacts-view .cp-team):enabled:active
122.1　样式 #contacts-view .cp-team:disabled
123.1　样式 .cp-team:disabled .sd-folder-chevron
124.1　样式 #home-inbox .sd-row[data-grouped=true]
125.1　样式 #home-inbox .sd-person[data-grouped=true] .sd-person-open
126.1　样式 #home-inbox .sd-person .sd-last:not([hidden])
127.1　样式 #home-inbox .sd-person .sd-person-actions
128.1　样式 #home-inbox .sd-person .sd-person-actions button
129.1　样式 #home-inbox .sd-person .sd-person-actions svg
130.1　样式 #home-inbox .sd-person .sd-person-open
131.1　样式 #home-inbox [data-drop=before]
132.1　样式 #home-inbox [data-drop=after]
133.1　样式 #home-inbox :is([data-drop=merge],[data-drop=into])
134.1　样式 #home-inbox [data-dragging=true]
135.1　样式 #home-inbox .sd-row[aria-current=true]::before
136.1　样式 #home-inbox .sd-line
137.1　样式 #home-inbox .sd-name
138.1　样式 #home-inbox .sd-last
139.1　样式 #home-inbox .sd-last[hidden]
140.1　样式 #os-home > #home-inbox
141.1　样式 body > #home-inbox
142.1　样式 #home-resume-session
143.1　样式 #home-resume-session[hidden]
144.1　样式 #home-resume-session:is(:hover,:focus-visible)
145.1　样式 #home-resume-session :is(.role-ring,.group-face)
145.52　变量 --size　var(--chat-small-avatar,42px)!important
146.1　样式 #home-resume-session > span:last-child
147.1　样式 .sd-picker
149.1　样式 .sd-picker[hidden],.sd-picker[popover]:not(:popover-open)
150.1　样式 body .sd-picker .sd-pick
151.1　样式 body .sd-picker .sd-pick:focus-visible
152.1　样式 .sd-picker .glide
152.21　变量 --glide-radius　var(--ui-radius-control,5px)
153.1　样式 .sd-pick-new
154.1　样式 .sd-pick-new svg
157.1　样式 :is(.cp-row,.sd-pick) .role-ring:not([data-state=idle]) .role-face
158.1　条件或定义 @keyframes face-work
158.24　样式 0%,100%
158.45　样式 45%
161.1　样式 .contact-bio
162.1　样式 .contact-bio[data-show=true]
163.1　样式 .contact-bio[hidden]
164.1　样式 .contact-bio strong
165.1　样式 .contact-bio-tag
166.1　样式 .contact-bio p
169.1　样式 #contacts-view
170.1　样式 #contacts-view[hidden]
171.1　样式 .cp-column
172.1　样式 #contacts-view .cp-column
173.1　样式 .cp-section-head
174.1　样式 .cp-section-head .cp-section-title
175.1　样式 .cp-section-head .cp-icon
176.1　样式 .cp-section-head .cp-icon:last-child
177.1　样式 .cp-section .cp-search
178.1　样式 .cp-title
179.1　样式 .cp-columns
180.1　样式 .cp-section
181.1　样式 .cp-section[data-column=sessions]
182.1　样式 .cp-section[data-column=people]
183.1　样式 .cp-section[data-column=groups]
184.1　样式 .cp-section[hidden]
185.1　样式 .cp-narrow-head[hidden]
186.1　样式 .contacts-module .cp-columns
187.1　样式 .contacts-module .cp-section
188.1　样式 .contacts-module .cp-section-head
189.1　样式 .contacts-module #contacts-view .cp-column
190.1　样式 .cp-narrow-head
191.1　样式 .cp-tabs
192.1　样式 .cp-tab
193.1　样式 .cp-tab:hover
194.1　样式 .cp-tabs .cp-tab[aria-selected=true],.cp-icon[aria-expanded=true]
195.1　样式 .cp-tab:focus-visible
196.1　样式 .cp-narrow-head .cp-icon
197.1　样式 .cp-column > .cp-search
198.1　样式 .cp-section-title
199.1　样式 .cp-empty
200.1　条件或定义 @media(max-width:760px)
201.2　样式 .cp-columns
202.2　样式 .cp-section
203.2　样式 .cp-section-head
205.1　样式 .cp-search
206.1　样式 .cp-search::placeholder
207.1　样式 .cp-search:focus
208.1　样式 .cp-search::-webkit-search-cancel-button
209.1　样式 :is(.cp-icon,.cp-tool)
210.1　样式 :is(.cp-icon,.cp-tool):is(:hover,:focus-visible)
211.1　样式 :is(.cp-icon,.cp-tool):active
212.1　样式 :is(.cp-icon,.cp-tool) svg
213.1　样式 .cp-list
214.1　样式 .cp-list .glide
214.19　变量 --glide-radius　var(--ui-radius-menu,7px)
215.1　样式 .cp-row
216.1　样式 #contacts-view .cp-row:focus-visible
217.1　样式 .cp-row+.cp-team
218.1　样式 .cp-text
219.1　样式 body .cp-name
220.1　样式 #contacts-view .cp-row:not(.cp-session) .cp-name
221.1　样式 .cp-more,.cp-hint
222.1　样式 .cp-more
223.1　样式 .cp-more:hover
224.1　样式 #home-inbox .sd-person:is([data-role-state],[data-growth-seat])
225.1　样式 #home-inbox .sd-community-hint
226.1　样式 :is(#home-inbox,#contacts-view) [data-growth-self=true] :is(.sd-name,.cp-name)
227.1　样式 :is(#home-inbox,#contacts-view) [data-public-room] :is(.sd-last,.cp-desc)
228.1　样式 .cp-desc
229.1　样式 .cp-row:not(.cp-session) .cp-desc
230.1　样式 .cp-tools
231.1　条件或定义 @container (max-width:340px)
231.30　样式 .cp-tools
232.1　样式 .cp-row:is(:hover,:focus-within) .cp-tools
233.1　样式 .cp-tool
234.1　样式 .cp-gap
239.1　样式 :is(.ce-primary,.ce-secondary,.ce-delete,.ce-mode-btn,.ce-seg)
242.1　样式 :is(.ce-primary,.ce-secondary)
243.1　样式 .ce-primary
244.1　样式 .ce-primary:hover:not(:disabled)
245.1　样式 .ce-secondary
246.1　样式 .ce-secondary:hover:not(:disabled)
247.1　样式 :is(.ce-primary,.ce-secondary):active:not(:disabled)
248.1　样式 :is(.ce-primary,.ce-secondary):disabled
249.1　样式 .ce-delete
250.1　样式 .ce-delete:is(:hover,:focus-visible)
251.1　样式 .ce-delete[hidden]
252.1　样式 .contact-editor
253.1　样式 .contact-editor svg
255.1　样式 .ce-shell
258.1　样式 .ce-id
259.1　样式 .ce-id .ce-close
260.1　样式 .ce-face-wrap
261.1　样式 .ce-avatar
262.1　样式 .ce-avatar .role-ring
263.1　样式 .cp-self-face
264.1　样式 .cp-self-face img
265.1　样式 .cp-self-face::before,.cp-self-face::after
266.1　样式 .cp-self-face::before
267.1　样式 .cp-self-face::after
268.1　样式 .ce-avatar .cp-self-face
269.1　样式 .contact-editor .ce-user-color-row[hidden]
270.1　样式 .ce-avatar .role-ring .role-face
271.1　样式 .ce-avatar-cue
272.1　样式 .ce-avatar-cue svg
273.1　样式 .ce-avatar:is(:hover,:focus-visible,[data-drop=true]) .ce-avatar-cue
274.1　样式 .ce-avatar:focus-visible
275.1　样式 .ce-idtext
276.1　样式 :is(.ce-name,.ce-bio)
277.1　样式 .ce-name
278.1　样式 .ce-bio
279.1　样式 .ce-bio::placeholder
280.1　样式 :is(.ce-name,.ce-bio):hover
281.1　样式 :is(.ce-name,.ce-bio):focus
283.1　样式 .ce-label
284.1　样式 .ce-row
285.1　样式 .ce-row[hidden]
286.1　样式 .ce-pick
287.1　样式 .ce-pick:hover
288.1　样式 .ce-pick[data-empty=true]
289.1　样式 .ce-pick-text
290.1　样式 .ce-pick svg
291.1　样式 .ce-pick[aria-expanded=true] svg
292.1　样式 .contact-editor .ce-row > .glass-select
293.1　样式 .contact-editor .ce-row > .glass-select:hover:not(:disabled)
294.1　样式 .contact-editor .ce-row > .glass-select .glass-select-value
295.1　样式 .contact-editor .ce-row > .glass-select::after
296.1　样式 .contact-editor .ce-row > .glass-select[aria-expanded=true]::after
297.1　样式 .contact-editor .ce-row > .glass-select:focus-visible
298.1　样式 .ce-think
299.1　样式 .ce-seg
300.1　样式 .ce-seg:hover
301.1　样式 .ce-seg[aria-checked=true]
302.1　样式 .ce-chips
303.1　样式 .ce-chip
304.1　样式 .ce-add
305.1　样式 .ce-add:hover
306.1　样式 .ce-add[aria-expanded=true]
307.1　样式 .ce-add svg
308.1　样式 :is(.ce-pick,.ce-seg,.ce-add,.ce-close):focus-visible
311.1　样式 .ce-menu
312.1　样式 .ce-menu[hidden]
313.1　样式 .ce-menu-viewport
314.1　样式 .ce-option
315.1　样式 .contact-editor .ce-option
316.1　样式 .ce-option[aria-disabled=true]
317.1　样式 .ce-option-text
318.1　样式 .ce-option-text b
319.1　样式 .ce-option-text small
320.1　样式 .ce-option-mark
321.1　样式 .ce-option-mark svg
322.1　样式 .ce-option-act
323.1　样式 .ce-option-act svg
324.1　样式 .ce-tool-option:not([aria-disabled=true]) .ce-option-act
325.1　样式 .ce-tool-option[aria-selected=false] .ce-option-act svg
326.1　样式 .ce-menu[aria-multiselectable=true] .ce-menu-viewport
327.1　样式 .ce-option[aria-disabled=true] .ce-option-act
328.1　样式 .ce-option[aria-selected=true]:not([aria-disabled=true]) .ce-option-act
329.1　样式 .ce-option:not([aria-disabled=true]):hover .ce-option-act
330.1　样式 .ce-error
331.1　样式 .ce-error[hidden]
332.1　样式 .ce-foot
333.1　样式 .ce-foot > .ce-error
334.1　样式 .contact-editor .ce-shell > .ce-foot
335.1　样式 .contact-editor :is(.ce-shell,.ce-name,.ce-bio,.ce-prompt,.ce-option,.ce-seg,.ce-pick,.ce-add,.ce-avatar,.ce-close,.ce-delete,.ce-primary,.ce-secondary):focus-visible
336.1　样式 :is(.ce-primary,.ce-secondary):focus-visible
338.1　样式 .contact-confirm
339.1　样式 .cc-shell
340.1　样式 .cc-shell h2
341.1　样式 .cc-shell p
342.1　样式 .cc-shell .ce-foot
343.1　样式 .ce-primary.cc-danger
344.1　样式 .ce-primary.cc-danger:hover:not(:disabled)
345.1　样式 .contact-confirm :is(button):focus-visible
346.1　条件或定义 @media (max-width:440px),(max-height:260px)
347.2　样式 .contact-confirm
348.2　样式 .cc-shell
349.2　样式 .cc-shell h2
350.2　样式 .cc-shell p
351.2　样式 .cc-shell .ce-foot
352.2　样式 .cc-shell .ce-foot :is(.ce-primary,.ce-secondary)
355.1　条件或定义 @media (prefers-reduced-motion:reduce)
356.2　样式 .sd-sessions,:is(.sd-row,.cp-row,.sd-pick) .role-ring .role-face
```

## contacts.css

`核心/OS/Program/contacts/contacts.css`

产品与共享层 · 原登记消费 token.glass · 直接引用 contacts.css

```text
357.2　样式 .contact-bio,.cp-tools,.sd-toggle svg,.ce-pick svg,.ce-add,.ce-avatar-cue,#dock-sessions svg path,body #desktop-dock #dock-sessions,.sd-row
358.2　样式 .glide
360.1　样式 .cp-search:focus-visible
361.1　样式 body.reduce-motion :is(.sd-row,.cp-row,.sd-pick) .role-ring .role-face
364.1　样式 body .contact-editor
365.1　样式 .contact-editor .ce-id
366.1　样式 .contact-editor .ce-face-wrap,.contact-editor .ce-avatar,.contact-editor .ce-avatar .role-ring
367.1　样式 .contact-editor .ce-name-line
368.1　样式 .contact-editor .ce-name-line .ce-name
369.1　样式 .contact-editor .ce-preview-status
370.1　样式 .contact-editor .ce-preview-status[hidden]
371.1　样式 .contact-editor .ce-preview-status.ce-status-bump
372.1　条件或定义 @keyframes ce-preview-fade
372.30　样式 from
372.67　样式 to
373.1　样式 .contact-editor .ce-live-strip
374.1　样式 .contact-editor .ce-live-strip[hidden]
375.1　样式 .contact-editor .ce-preview-modes
376.1　样式 .contact-editor .ce-mode-btn
377.1　样式 .contact-editor .ce-mode-btn:hover
378.1　样式 .contact-editor .ce-mode-btn:active
379.1　样式 .contact-editor .ce-mode-btn[aria-checked=true]
380.1　样式 .contact-editor .ce-preview-thought
381.1　样式 .contact-editor .ce-preview-thought[hidden]
382.1　样式 .contact-editor .ce-preview-thought .thought-view
383.1　样式 .contact-editor .ce-preview-thought .tv-titles
384.1　样式 .contact-editor .ce-preview-thought .tv-flow
385.1　样式 .contact-editor .ce-name
386.1　样式 .contact-editor .ce-label
387.1　样式 .contact-editor .ce-shell > .ce-foot
388.1　样式 .contact-editor .ce-foot-actions
389.1　样式 .contact-editor .ce-effects-grid[hidden]
390.1　样式 .contact-editor .ce-effect-field
391.1　样式 .contact-editor .ce-effect-label
392.1　样式 .contact-editor .ce-effect-field > .glass-select
393.1　样式 .contact-editor .ce-effect-field > .glass-select:hover:not(:disabled)
394.1　样式 .contact-editor .ce-effect-field > .glass-select .glass-select-value
395.1　样式 .contact-editor .ce-effect-field > .glass-select::after
396.1　样式 .contact-editor .ce-effect-field > .glass-select[aria-expanded=true]::after
397.1　样式 .contact-editor .ce-effect-field > .glass-select:focus-visible
399.1　样式 .contact-editor .ce-effect-field > button.glass-select
400.1　样式 .contact-editor :is(button,input,textarea):focus-visible
401.1　条件或定义 @media(max-width:560px),(max-height:560px)
402.2　样式 .contact-editor .ce-id
402.61　样式 .contact-editor .ce-name
403.2　样式 .contact-editor .ce-face-wrap,.contact-editor .ce-avatar,.contact-editor .ce-avatar .role-ring
406.1　样式 .cp-create:hover,.cp-create:focus-visible
408.1　样式 .session-drawer
408.19　变量 --sd-head-bottom　44px
411.1　样式 .session-drawer-head
412.1　样式 .session-drawer-head[hidden],.session-drawer-head #sd-new[hidden]
413.1　样式 .sd-person[data-role-state=busy] .sd-name
414.1　样式 .session-drawer-head .sd-tabs
415.1　样式 .sd-title
416.1　样式 .session-drawer-head :is(.sd-tab,#sd-new)
417.1　样式 .session-drawer-head :is(.sd-tab,#sd-new):active
418.1　样式 .session-drawer-head :is(.sd-tab,#sd-new) svg
419.1　样式 .session-drawer-head button:is(:hover,:focus-visible)
420.1　样式 .session-drawer-head button:is(:active,[aria-selected=true],[aria-expanded=true])
421.1　样式 body .session-drawer-head :is(.sd-tab,#sd-new)[aria-selected=true],body #desktop-dock #dock-sessions[aria-expanded=true]
422.1　样式 .session-drawer-head button:focus-visible,.sd-person button:focus-visible
423.1　样式 #home-inbox .sd-person
424.1　样式 #home-inbox .sd-person:is(:hover,:focus-within)
425.1　样式 #home-inbox .sd-person:active
426.1　样式 .sd-person-open
427.1　样式 .sd-person-open:is(:hover,:focus-visible,:active)
428.1　样式 .sd-person-actions
429.1　样式 .sd-person-actions button
430.1　样式 .sd-person-actions button svg
431.1　样式 #home-inbox .sd-person:is(:hover,:focus-within) .sd-person-actions button
432.1　样式 .sd-person-actions button:hover:not(:disabled),.sd-person-actions button:focus-visible
433.1　样式 .sd-person-actions button:active:not(:disabled)
434.1　样式 .sd-person-actions .sd-person-talk
435.1　样式 .sd-notice:not([hidden])
436.1　样式 body.reduce-motion :is(.cp-tab,.cp-team,.sd-folder,.sd-folder-chevron)
437.1　条件或定义 @media(prefers-reduced-motion:reduce)
437.39　样式 :is(.cp-tab,.cp-team,.sd-folder,.sd-folder-chevron)
440.1　样式 body #desktop-dock
443.1　样式 body.reduce-motion .session-drawer
444.1　条件或定义 @media(prefers-reduced-motion:reduce)
444.39　样式 .session-drawer
447.1　样式 body.workspace-slide-host > :is(#screen,#view-surface,#bottom-bar,#status-rail,#activity-orbits,#task-tabs,#notice,#plan-pop,#diary-pop,#terminal-pop)
448.1　样式 body.workspace-sliding :is(#status-anchor,.session-drawer-head,#screen,#view-surface,#bottom-bar,#home-inbox)
451.1　样式 .cp-embedded .cp-name,.cp-embedded .cp-desc
452.1　样式 .cp-embedded > .role-ring
453.1　样式 .cp-embedded .cp-tools
456.1　样式 .ce-profile
457.2　变量 --ce-pad　clamp(16px,3.8vw,30px)
458.2　变量 --ce-portrait　132px
459.2　变量 --ce-muted　var(--ui-text-3)
460.2　变量 --ce-tint　color-mix(in srgb,var(--ui-text) 6%,transparent)
461.2　变量 --ce-strong　color-mix(in srgb,var(--ui-accent) 16%,transparent)
462.2　变量 --ce-edge　color-mix(in srgb,var(--ui-text) 10%,transparent)
465.1　样式 .ce-profile[data-self=true]
465.82　变量 --ce-portrait　106px
466.1　样式 .ce-profile[data-builtin=true][data-page=appearance]:not([data-self=true])
467.1　样式 .ce-profile [hidden],.group-editor .ge-pick[hidden]
468.1　样式 .ce-profile .ce-shell
469.1　样式 .ce-top,.ce-pages,.ce-pages button
470.1　样式 .ce-top
471.1　样式 .ce-pages
472.1　样式 body dialog.ce-profile .ce-pages button
478.1　样式 .ce-pages button svg
479.1　样式 body dialog.ce-profile .ce-pages button:is(:hover,:focus-visible,[aria-selected=true])
480.1　样式 body dialog.ce-profile .ce-pages button[aria-selected=true] svg
481.1　样式 .ce-pages button span
482.1　样式 .ce-pages button span::after
487.1　样式 .ce-pages button[aria-selected=true] span::after
488.1　样式 body dialog.ce-profile .ce-close
492.1　样式 body dialog.ce-profile .ce-close:not(:hover,:focus-visible)
493.1　样式 .ce-page
496.1　样式 .ce-profile .ce-appearance
497.1　样式 .ce-profile .ce-id
498.1　样式 .ce-profile :is(.ce-face-wrap,.ce-avatar,.ce-avatar .role-ring)
499.1　样式 .ce-profile .ce-avatar .role-ring .role-face
500.1　样式 .ce-profile .ce-avatar .cp-self-face
501.1　样式 .ce-profile[data-creating=true] .ce-avatar-cue
505.1　样式 .ce-profile[data-creating=true] .ce-avatar-cue svg
506.1　样式 .ce-profile .ce-idtext
507.1　样式 body dialog.ce-profile .ce-id :is(.ce-name,.ce-bio)
510.1　样式 body dialog.ce-profile .ce-id :is(.ce-name,.ce-bio):focus-visible
513.1　样式 body dialog.ce-profile .ce-id .ce-name
514.1　样式 body dialog.ce-profile .ce-id .ce-bio
515.1　样式 .ce-profile .ce-live-strip
516.1　样式 .ce-profile .ce-preview-modes
517.1　样式 body dialog.ce-profile .ce-mode-btn
522.1　样式 body dialog.ce-profile .ce-mode-btn:is(:hover,:focus-visible)
523.1　样式 body dialog.ce-profile .ce-mode-btn[aria-checked=true]
524.1　样式 .ce-profile .ce-effects-grid
525.1　样式 .ce-profile .ce-effect-field
526.1　样式 .ce-profile .ce-effect-label,.ce-profile .ce-label
527.1　样式 body dialog.ce-profile .ce-effect-field > button.glass-select
531.1　样式 body dialog.ce-profile .ce-effect-field > button.glass-select:is(:hover,:focus-visible,[aria-expanded=true])
534.1　样式 .ce-profile .ce-user-color-row
535.1　样式 .ce-profile[data-page=appearance] .ce-subject
536.1　样式 .ce-profile .ce-prompt-wrap
537.1　样式 .ce-profile .ce-prompt-layer
538.1　样式 body dialog.ce-profile .ce-prompt-layer button
542.1　样式 body dialog.ce-profile .ce-prompt-layer button:hover
543.1　样式 body dialog.ce-profile .ce-prompt-layer button[aria-selected=true]
544.1　样式 body dialog.ce-profile .ce-prompt
548.1　样式 body dialog.ce-profile .ce-prompt:focus-visible
549.1　样式 .ce-profile .ce-prompt::placeholder
552.1　样式 .ce-profile .ce-rows
552.24　变量 --ce-label　94px
553.1　样式 .ce-profile .ce-row
554.1　样式 .ce-profile .ce-model,.ce-profile .ce-rows button.glass-select
558.1　样式 body dialog.ce-profile .ce-rows :is(.ce-model,button.glass-select)
561.1　样式 body dialog.ce-profile .ce-rows :is(.ce-model,button.glass-select):is(:hover:not(:disabled),[aria-expanded=true])
562.1　样式 body dialog.ce-profile .ce-rows button.glass-select:disabled
563.1　样式 .ce-profile .ce-model svg
564.1　样式 .ce-profile .ce-model[aria-expanded=true] svg
565.1　样式 .ce-profile .ce-rows .glass-select-value
566.1　样式 .ce-profile .ce-api-note
567.1　样式 .ce-profile .ce-api-note:empty
568.1　样式 .ce-profile .ce-think
569.1　样式 .ce-profile .ce-think>*
570.1　样式 body dialog.ce-profile .ce-think .ce-seg
571.1　样式 body dialog.ce-profile .ce-think .ce-seg:hover
572.1　样式 body dialog.ce-profile .ce-think .ce-seg[aria-checked=true]
573.1　样式 .ce-profile .ce-unavailable
574.1　样式 .ce-profile .ce-budget
575.1　样式 body dialog.ce-profile .ce-budget input[type=range]
576.1　样式 .ce-profile .ce-budget input[type=range]::-webkit-slider-runnable-track
580.1　样式 .ce-profile .ce-budget input[type=range]::-webkit-slider-thumb
583.1　样式 .ce-profile .ce-budget input[type=range]:focus-visible::-webkit-slider-thumb
584.1　样式 .ce-profile .ce-budget input[type=range]:disabled
585.1　样式 body dialog.ce-profile :is(#ce-budget,.ce-integer)
586.1　条件或定义 @media(max-width:510px)
587.2　样式 .ce-profile .ce-rows
588.2　样式 .ce-profile .ce-rows .ce-row
589.2　样式 .ce-profile .ce-api-note
590.2　样式 body dialog.ce-profile .ce-think .ce-seg
592.1　样式 .ce-profile .ce-shell > .ce-foot,.contact-editor.group-editor .ce-shell > .ce-foot
593.1　样式 .ce-profile .ce-shell > .ce-foot
594.1　样式 body dialog.ce-profile .ce-cancel:not(:hover,:focus-visible)
595.1　样式 .ce-profile .ce-subject
596.1　样式 .ce-profile .ce-foot-actions
597.1　样式 .ce-foot-actions button
598.1　样式 .ce-profile .ce-foot-actions button,.group-editor .ce-foot-actions button
599.1　样式 .ce-profile .ce-model .ce-pick-text
600.1　样式 .ce-profile .ce-menu
602.1　样式 dialog.ce-public
603.1　样式 .ce-public .ce-close
604.1　样式 .ce-public .ce-appearance
605.1　样式 .ce-public .ce-id
606.1　样式 .ce-public .ce-avatar
607.1　样式 .ce-public .ce-idtext :is(.ce-name,.ce-bio)
608.1　样式 .ce-public .ce-presence
609.1　样式 .ce-public .ce-presence::before
610.1　样式 .ce-public[data-online=true] .ce-presence
611.1　样式 [data-profile-open=true]
612.1　条件或定义 @media(max-width:555px)
613.2　样式 .ce-profile
613.14　变量 --ce-portrait　clamp(84px,25vw,112px)
614.2　样式 .ce-profile .ce-effects-grid
615.2　样式 .ce-profile .ce-id
616.2　样式 .ce-profile .ce-appearance
617.2　样式 .ce-profile .ce-preview-modes
618.2　样式 .ce-profile .ce-row
619.2　样式 body dialog.ce-profile .ce-mode-btn
620.2　样式 body dialog.ce-profile .ce-pages button
621.2　样式 body dialog.ce-profile .ce-id .ce-name
622.2　样式 body dialog.ce-profile .ce-prompt-layer button
624.1　条件或定义 @media(max-width:384px)
625.2　样式 .ce-profile .ce-pages button svg,.ce-profile .ce-preview-thought
626.2　样式 .ce-profile .ce-id
627.2　样式 .ce-profile .ce-preview-status
628.2　样式 body dialog.ce-profile .ce-prompt-layer button
629.2　样式 .ce-profile .ce-preview-status
630.2　样式 .ce-profile .ce-pages
631.2　样式 .ce-profile .ce-shell > .ce-foot
632.2　样式 .ce-profile .ce-foot-actions
633.2　样式 .ce-profile .ce-foot-actions button
634.2　样式 .contact-editor.group-editor .ce-id
635.2　样式 .contact-editor.group-editor .ce-face-wrap,.contact-editor.group-editor .ce-avatar
636.2　样式 .contact-editor.group-editor .ce-shell > .ce-foot
637.2　样式 .contact-editor.group-editor .ce-foot-actions
638.2　样式 .contact-editor.group-editor .ce-foot-actions button
640.1　条件或定义 @media(max-height:510px)
641.2　样式 body dialog.ce-profile .ce-pages button
642.2　样式 .ce-profile .ce-shell > .ce-foot,.contact-editor.group-editor .ce-shell > .ce-foot
643.2　样式 .ce-page
644.2　样式 .ce-profile .ce-appearance
645.2　样式 .ce-profile .ce-effects-grid
647.1　条件或定义 @media(max-height:260px)
648.2　样式 .ce-profile
649.2　样式 body dialog.ce-profile .ce-pages button
650.2　样式 .ce-profile .ce-close
651.2　样式 .ce-profile .ce-page
652.2　样式 .ce-profile .ce-id
652.31　变量 --ce-portrait　72px
653.2　样式 body dialog.ce-profile .ce-id .ce-name
654.2　样式 .ce-profile .ce-shell > .ce-foot,.contact-editor.group-editor .ce-shell > .ce-foot
655.2　样式 .ce-profile .ce-foot-actions button,.ce-profile .ce-delete,.contact-editor.group-editor .ce-foot-actions button
656.2　样式 .contact-editor.group-editor .ce-face-wrap,.contact-editor.group-editor .ce-avatar
658.1　条件或定义 @media(prefers-reduced-motion:reduce)
659.2　样式 .ce-profile *,.ce-profile *::after,.ce-profile *::before
661.1　样式 body.reduce-motion .ce-profile *,body.reduce-motion .ce-profile *::after,body.reduce-motion .ce-profile *::before
```

## contacts.mjs

`核心/OS/Program/contacts/contacts.mjs`

产品与共享层 · 原登记实现 box.confirm、box.confirm · 直接引用 library-preview.mjs、app.mjs、contacts.mjs、contacts-module.mjs

```text
32.8　标记 svg
32.52　标记 path.m1
32.84　标记 path.m2
32.115　标记 path.m3
33.10　标记 svg
33.54　标记 circle
33.89　标记 path
33.131　标记 path
34.8　标记 svg
34.52　标记 path
35.9　标记 svg
35.53　标记 path
36.11　标记 svg
36.55　标记 path
37.8　标记 svg
37.52　标记 path
37.125　标记 path
38.8　标记 svg
38.52　标记 path
38.107　标记 path
39.8　标记 svg
39.52　标记 path
40.10　标记 svg
40.54　标记 circle
40.91　标记 path
41.9　标记 svg
41.53　标记 circle
41.84　标记 path
41.120　标记 path
57.32　动态状态 reader.onerror　()=>reject(Error('无法读取这张图片'))
58.2　动态状态 reader.onload　()=>{const image=new Image();image.onerror=()=>reject(Error('无法读取这张图片'));image.onload=()=>{ const side=Math.min(image.naturalWi…
58.45　动态状态 image.onerror　()=>reject(Error('无法读取这张图片'))
58.89　动态状态 image.onload　()=>{ const side=Math.min(image.naturalWidth,image.naturalHeight),canvas=doc.createElement('canvas');canvas.width=canvas.height…
59.70　创建或交互 doc.createElement　'canvas'
61.3　创建或交互 context.drawImage　image
165.56　创建或交互 doc.addEventListener　'visibilitychange'
210.38　创建或交互 dialog.addEventListener　'keydown'
211.90　创建或交互 node.classList.add　'contact-ring'
214.13　创建或交互 el　doc
214.43　创建或交互 face.style.setProperty　'--user-ring-color'
215.23　创建或交互 doc.createElement　'img'
219.42　创建或交互 doc.createElement　tag
219.72　动态状态 node.className　cls
220.59　创建或交互 el　doc
220.86　动态状态 b.id　id
220.110　创建或交互 b.setAttribute　'aria-label'
220.159　动态状态 b.innerHTML　icon
226.17　创建或交互 event.currentTarget.parentElement.closest('[role=list]')?.querySelectorAll　selector
232.13　创建或交互 el　doc
232.41　动态状态 card.hidden　true
232.58　创建或交互 card.setAttribute　'role'
234.16　创建或交互 card.replaceChildren　el(doc,'strong','',contact.name||'智能体')
234.37　创建或交互 el　doc
235.127　创建或交互 el　doc
236.61　创建或交互 el　doc
236.82　动态状态 card.hidden　false
238.3　动态状态 card.style.left　Math.min(innerWidth-w-12,r.right+10)+'px'
238.61　动态状态 card.style.top　Math.max(8,Math.min(innerHeight-h-8,r.top+r.height/2-h/2))+'px'
238.140　动态状态 card.dataset.show　'true'
240.88　动态状态 card.dataset.show　'false'
240.136　动态状态 card.hidden　true
241.96　创建或交互 anchor.addEventListener　'pointerenter'
241.169　创建或交互 anchor.addEventListener　'pointerleave'
241.226　创建或交互 anchor.addEventListener　'focus'
241.292　创建或交互 anchor.addEventListener　'blur'
248.14　创建或交互 doc.getElementById　id
257.2　创建或交互 menuButton?.setAttribute　'aria-controls'
257.57　创建或交互 menuButton?.setAttribute　'aria-expanded'
258.77　创建或交互 peopleButton.insertAdjacentHTML　'beforeend'
258.122　标记 span.dock-label
258.160　创建或交互 peopleButton.setAttribute　'aria-current'
259.10　创建或交互 peopleButton.setAttribute　'data-domain-child'
263.15　创建或交互 el　doc
263.48　动态状态 drawer.id　'home-inbox'
263.71　创建或交互 drawer.setAttribute　'aria-label'
263.110　动态状态 drawer.hidden　true
263.129　动态状态 drawer.inert　true
264.13　创建或交互 el　doc
264.49　动态状态 list.dataset.aidebug　'drawer.list'
264.84　创建或交互 list.setAttribute　'role'
266.73　创建或交互 el　doc
267.2　动态状态 newButton.hidden　true
267.24　动态状态 newButton.inert　true
267.45　创建或交互 newButton.setAttribute　'aria-haspopup'
267.92　创建或交互 newButton.setAttribute　'aria-expanded'
267.140　创建或交互 picker.setAttribute　'role'
267.175　动态状态 picker.hidden　true
269.19　创建或交互 el　doc
269.56　创建或交互 el　doc
269.94　创建或交互 el　doc
270.35　标记 svg
270.79　标记 path
270.152　标记 path
270.210　标记 svg
270.254　标记 circle
270.286　标记 path
275.2　创建或交互 drawerTitle.setAttribute　'aria-hidden'
276.2　创建或交互 drawerTabs.setAttribute　'role'
277.2　创建或交互 drawerTabs.setAttribute　'aria-label'
278.2　动态状态 drawerNotice.hidden　true
278.27　创建或交互 drawerNotice.setAttribute　'role'
279.30　创建或交互 el　doc
283.4　动态状态 button.dataset.tab　id
283.58　创建或交互 button.setAttribute　'role'
283.92　创建或交互 button.setAttribute　'aria-controls'
284.4　创建或交互 button.setAttribute　'aria-selected'
284.64　动态状态 button.tabIndex　id===drawerTab?0:-1
285.4　动态状态 button.onclick　()=>selectDrawerTab(id)
285.43　动态状态 button.onpointerenter　button.onfocus=()=>showDrawerTitle(id)
285.65　动态状态 button.onfocus　()=>showDrawerTitle(id)
287.3　动态状态 drawerTabs.onpointerleave　()=>showDrawerTitle()
288.3　动态状态 drawerTabs.onfocusout　e=>{if(!drawerTabs.contains(e.relatedTarget))showDrawerTitle();}
289.3　创建或交互 drawer.setAttribute　'role'
289.42　创建或交互 drawer.setAttribute　'aria-labelledby'
289.99　创建或交互 list.setAttribute　'aria-label'
290.3　动态状态 drawerHead.hidden　true
295.105　动态状态 picker.hidden　true
295.124　创建或交互 newButton.setAttribute　'aria-expanded'
299.2　创建或交互 doc.addEventListener　'workspace-view-request'
300.2　创建或交互 doc.addEventListener　'visibilitychange'
324.26　创建或交互 el　doc
324.69　创建或交互 b.setAttribute　'role'
324.103　创建或交互 b.setAttribute　'aria-label'
324.139　动态状态 b.dataset.contact　c.id
324.206　创建或交互 el　doc
324.232　动态状态 b.onclick　()=>void startSession(c)
325.16　创建或交互 el　doc
325.85　创建或交互 create.setAttribute　'role'
325.124　动态状态 create.onclick　()=>{closePicker();void editor.open();}
326.20　创建或交互 el　doc
326.67　动态状态 startGroup.id　'sd-new-group'
326.121　创建或交互 startGroup.setAttribute　'role'
326.164　动态状态 startGroup.onclick　()=>{closePicker();groups.create();}
327.3　创建或交互 picker.replaceChildren　...people.map(pick)
328.74　创建或交互 picker.querySelector　'.sd-pick'
335.3　动态状态 picker.hidden　false
335.92　创建或交互 newButton.setAttribute　'aria-expanded'
335.139　创建或交互 picker.querySelector　'.sd-pick'
337.2　创建或交互 picker.addEventListener　'toggle'
338.2　创建或交互 win.addEventListener　'resize'
339.54　创建或交互 picker.querySelectorAll　'[role=menuitem]'
340.2　动态状态 newButton.onclick　event=>{event.stopPropagation();picker.hidden?openPicker():closePicker();}
342.2　创建或交互 doc.addEventListener　'pointerdown'
343.2　创建或交互 picker.addEventListener　'keydown'
365.21　创建或交互 el　doc
365.60　动态状态 resumeButton.id　'home-resume-session'
365.125　动态状态 resumeButton.hidden　true
367.2　动态状态 resumeButton.onclick　()=>{setDrawer(false);navigation.resume();}
396.2　创建或交互 win.addEventListener　'storage'
397.19　创建或交互 el　doc
397.90　创建或交互 folderMenu.setAttribute　'role'
404.58　创建或交互 folderMenu.querySelectorAll　'button'
405.2　创建或交互 folderMenu.addEventListener　'keydown'
411.2　创建或交互 folderMenu.addEventListener　'toggle'
413.33　创建或交互 folderMenu.replaceChildren
417.3　创建或交互 folderMenu.setAttribute　'aria-label'
419.4　创建或交互 folderMenu.replaceChildren　...rows.map(([id,name,icon,action])=>{ const b=el(doc,'button','sd-pick'); b.dataset.aidebug=id;if(id==='folder.new')b.dataset.…
420.13　创建或交互 el　doc
421.5　动态状态 b.dataset.aidebug　id
421.47　动态状态 b.dataset.action　'create-folder'
422.21　创建或交互 b.setAttribute　'role'
424.6　创建或交互 b.setAttribute　'aria-haspopup'
425.6　动态状态 b.onclick　()=>{ parentMenu=()=>menuAt(x,y,options,id); folderMenu.setAttribute('aria-label',name); paint([['folder.back','返回','back',pare…
427.7　创建或交互 folderMenu.setAttribute　'aria-label'
430.11　动态状态 b.onclick　()=>{if(id!=='folder.back')closeContext();action();}
441.11　创建或交互 el　doc
442.3　创建或交互 d.setAttribute　'aria-label'
443.14　创建或交互 el　doc
443.49　创建或交互 el　doc
444.15　创建或交互 el　doc
446.3　动态状态 close.onclick　()=>d.close()
448.15　创建或交互 el　doc
449.135　创建或交互 input.setAttribute　'aria-label'
450.14　创建或交互 el　doc
451.16　创建或交互 el　doc
451.56　创建或交互 el　doc
452.3　动态状态 cancel.dataset.aidebug　'folder.cancel'
452.42　动态状态 ok.dataset.aidebug　'folder.save'
452.96　动态状态 cancel.onclick　()=>d.close()
453.3　动态状态 form.onsubmit　ev=>{ev.preventDefault();if(input.value.trim()){save(input.value.trim());d.close();}}
456.3　动态状态 d.onclose　()=>d.remove()
456.28　创建或交互 d.showModal
475.14　创建或交互 el　doc
475.54　动态状态 node.dataset.key　key
476.14　创建或交互 el　doc
476.49　动态状态 chev.innerHTML　SVG.chevron
476.76　创建或交互 chev.setAttribute　'aria-hidden'
477.14　创建或交互 el　doc
515.4　动态状态 entry.node.dataset.folder　f.id
521.5　动态状态 entry.node.dataset.growthTeam　'true'
523.32　创建或交互 el　doc
529.4　动态状态 entry.node.onclick　()=>{ const setting=fixedTeams.find(t=>t.id===f.id)?.setting; const wasClosed=!!(setting?l[setting]:f.closed); if(wasClosed){ i…
541.5　创建或交互 entry.node.setAttribute　'aria-expanded'
542.92　创建或交互 entry.node.setAttribute　'aria-expanded'
600.2　创建或交互 drawer.addEventListener　'contextmenu'
601.2　创建或交互 drawer.addEventListener　'keydown'
608.2　创建或交互 list.addEventListener　'dragstart'
611.25　动态状态 n.dataset.dragging　'true'
611.51　动态状态 body.dataset.drawerDragging　'true'
620.2　创建或交互 drawer.addEventListener　'dragover'
627.50　动态状态 n.dataset.drop　'into'
635.49　动态状态 n.dataset.drop　dropSide
636.110　动态状态 n.dataset.drop　'merge'
640.109　动态状态 n.dataset.drop　dropSide
644.32　动态状态 n.dataset.drop　dropSide
645.94　动态状态 n.dataset.drop　'merge'
648.2　创建或交互 drawer.addEventListener　'dragleave'
649.2　创建或交互 drawer.addEventListener　'drop'
668.2　创建或交互 list.addEventListener　'dragend'
686.3　创建或交互 drawer.style.setProperty　'--sd-width'
687.3　创建或交互 drawerHead.style.setProperty　'--sd-width'
696.40　创建或交互 tab.setAttribute　'aria-selected'
696.91　动态状态 tab.tabIndex　selected?0:-1
697.17　创建或交互 drawer.setAttribute　'aria-labelledby'
697.63　创建或交互 list.setAttribute　'aria-label'
705.3　动态状态 drawer.hidden　true
705.22　动态状态 newButton.hidden　true
705.44　动态状态 drawerHead.hidden　true
719.133　创建或交互 doc.querySelector　'dialog:modal'
749.18　动态状态 resumeButton.hidden　true
751.4　动态状态 drawer.hidden　false
751.24　动态状态 newButton.hidden　false
751.47　动态状态 drawerHead.hidden　false
753.15　动态状态 drawer.inert　!open
753.34　动态状态 drawerHead.inert　!open
753.57　动态状态 newButton.inert　!open
754.3　创建或交互 body.classList.toggle　'session-drawer-open'
755.3　创建或交互 menuButton.setAttribute　'aria-expanded'
756.3　创建或交互 menuButton.setAttribute　'aria-label'
763.10　创建或交互 doc.addEventListener　'workspace-close-sessions'
767.3　创建或交互 menuButton.setAttribute　'aria-description'
768.3　动态状态 menuButton.onclick　()=>setDrawer(!isOpen)
769.3　创建或交互 doc.addEventListener　'keydown'
770.3　创建或交互 doc.addEventListener　'workspace-slide-settled'
771.3　创建或交互 doc.addEventListener　'workspace-chat-layer-change'
772.3　创建或交互 doc.addEventListener　'workspace-view-change'
773.3　创建或交互 win.addEventListener　'resize'
774.3　创建或交互 win.addEventListener　'os-scale'
780.55　创建或交互 el　doc
780.133　动态状态 node.dataset.author　from==='user'?'user':'assistant'
782.17　创建或交互 el　doc
782.51　创建或交互 sdCursor.setAttribute　'aria-hidden'
785.33　动态状态 sdCursor.style.opacity　'0'
787.3　动态状态 sdCursor.style.opacity　'1'
788.3　动态状态 sdCursor.style.height　height+'px'
789.3　动态状态 sdCursor.style.transform　 translate3d(0,${top}px,0)
790.15　创建或交互 sdCursor.classList.add　'no-motion'
791.8　创建或交互 sdCursor.classList.remove　'no-motion'
829.3　创建或交互 node.setAttribute　'aria-description'
841.3　动态状态 node.onpointerdown　event=>{ if(event.button!==0||event.isPrimary===false||event.target.closest('button'))return; if(inDrawer)cancelChatActivation(…
849.3　动态状态 node.onpointermove　event=>{ if(gesture?.id!==event.pointerId)return; if(event.type==='pointermove'&&!(event.buttons&1)){cancel();return;} const dx…
854.31　动态状态 node.dataset.pulling　'true'
857.3　动态状态 node.onpointerup　event=>{ if(gesture?.id!==event.pointerId)return; node.onpointermove(event);gesture=null;cancelPull=null; if(node.hasPointerCap…
864.3　动态状态 node.onpointercancel　node.onlostpointercapture=event=>{if(gesture?.id===event.pointerId)cancel();}
864.24　动态状态 node.onlostpointercapture　event=>{if(gesture?.id===event.pointerId)cancel();}
865.3　动态状态 node.onclick　event=>{ const skip=dragged&&event.detail>0;dragged=false; if(skip||event.detail>=2||event.target.closest('button'))return; if(…
874.3　动态状态 node.ondblclick　event=>{ if(!alreadyDetached&&!event.target.closest('button')){event.preventDefault();cancelChatActivation();void detachChat(ke…
877.3　创建或交互 node.addEventListener　'keydown'
884.14　创建或交互 el　doc
884.37　动态状态 node.dataset.key　key
884.58　动态状态 node.tabIndex　0
884.74　创建或交互 node.setAttribute　'role'
885.14　创建或交互 el　doc
885.43　创建或交互 el　doc
885.72　创建或交互 el　doc
898.8　动态状态 node.onclick　select
899.3　动态状态 node.onkeydown　event=>{ if(event.target!==node)return; if(event.key==='Enter'||event.key===' '){event.preventDefault();select();} else arrowWa…
904.3　创建或交互 face.setAttribute　'aria-hidden'
915.14　创建或交互 el　doc
916.14　创建或交互 el　doc
917.3　动态状态 icon.innerHTML　'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="3"…
917.19　标记 svg
917.116　标记 circle
917.181　标记 ellipse
917.256　标记 path
917.338　标记 circle
921.14　创建或交互 el　doc
922.24　创建或交互 node.setAttribute　'role'
922.58　动态状态 node.dataset.groupError　'true'
922.101　创建或交互 el　doc
922.158　创建或交互 retry.setAttribute　'aria-label'
922.200　动态状态 retry.onclick　()=>void store.refresh()
972.16　创建或交互 el　doc
974.5　动态状态 open.onclick　activate
975.5　动态状态 open.onkeydown　event=>arrowWalk(event,'.sd-person-open')
976.5　动态状态 entry.node.onclick　null
976.29　动态状态 entry.node.tabIndex　-1
976.52　创建或交互 entry.node.classList.add　'sd-person'
986.21　创建或交互 el　doc
989.7　动态状态 edit.onclick　ev=>{ev.stopPropagation();configure();}
990.7　动态状态 talk.onclick　ev=>{ev.stopPropagation();void startSession(entry.contact);}
1013.7　创建或交互 entry.openButton.setAttribute　'aria-haspopup'
1024.18　创建或交互 el　doc
1025.26　动态状态 node.dataset.key　key
1025.47　动态状态 node.dataset.growthMore　'true'
1025.78　动态状态 node.onclick　directory.expand
1044.4　动态状态 entry.node.dataset.publicRoom　'eyra'
1052.21　创建或交互 entry.node.classList.add　'sd-groupchat'
1052.62　动态状态 entry.node.dataset.group　g.id
1069.4　动态状态 drawerNotice.dataset.state　noticeKey
```

## contacts.mjs

`核心/OS/Program/contacts/contacts.mjs`

产品与共享层 · 原登记实现 box.confirm、box.confirm · 直接引用 library-preview.mjs、app.mjs、contacts.mjs、contacts-module.mjs

```text
1069.41　动态状态 drawerNotice.hidden　!notice
1070.4　创建或交互 drawerNotice.replaceChildren　...(notice==='group-status'?[groupNotice('cp-empty')]:[notice])
1140.3　动态状态 resumeButton.hidden　drawerTab!=='sessions'||!saved||body.dataset.chatExpanded==='true'
1144.5　创建或交互 resumeButton.replaceChildren　saved.face.cloneNode(true)
1144.61　创建或交互 el　doc
1145.5　创建或交互 resumeButton.setAttribute　'aria-label'
1152.13　创建或交互 el　doc
1152.62　动态状态 page.id　'contacts-view'
1152.86　创建或交互 page.setAttribute　'aria-label'
1153.2　创建或交互 page.addEventListener　'pointerdown'
1154.2　创建或交互 page.addEventListener　'keydown'
1157.2　创建或交互 win.addEventListener　'blur'
1158.2　创建或交互 doc.addEventListener　'keydown'
1159.15　创建或交互 el　doc
1159.48　创建或交互 el　doc
1159.130　创建或交互 search.setAttribute　'aria-label'
1159.172　动态状态 search.hidden　true
1161.2　创建或交互 searchButton.setAttribute　'aria-expanded'
1161.53　动态状态 searchButton.onclick　()=>{search.hidden=!search.hidden;searchButton.setAttribute('aria-expanded',String(!search.hidden));if(!search.hidden)search.fo…
1161.79　动态状态 search.hidden　!search.hidden
1161.108　创建或交互 searchButton.setAttribute　'aria-expanded'
1162.13　创建或交互 el　doc
1162.61　创建或交互 el　doc
1163.21　创建或交互 el　doc
1164.24　创建或交互 body.classList.contains　'contacts-module'
1166.2　创建或交互 tabs.setAttribute　'aria-label'
1169.17　创建或交互 el　doc
1169.55　创建或交互 el　doc
1169.95　创建或交互 el　doc
1170.3　动态状态 section.dataset.column　id
1170.29　动态状态 section.id　'cp-panel-'+id
1171.13　创建或交互 el　doc
1172.21　动态状态 tab.dataset.column　id
1172.43　动态状态 tab.id　'cp-tab-'+id
1172.63　创建或交互 tab.setAttribute　'role'
1173.3　创建或交互 tab.setAttribute　'aria-controls'
1174.3　动态状态 tab.onclick　()=>{ if(selectedColumn===id)return; leaveSessionIntent();cancelChatActivation(); selectedColumn=id;onColumnChange?.(id);pagePa…
1180.17　创建或交互 el　doc
1184.3　创建或交互 list.setAttribute　'role'
1184.36　创建或交互 list.setAttribute　'aria-label'
1193.42　创建或交互 section.querySelector　'header'
1197.3　动态状态 narrowHeader.hidden　!singleColumn()
1199.23　创建或交互 list.parentElement.setAttribute　'role'
1199.74　创建或交互 list.parentElement.setAttribute　'aria-labelledby'
1204.52　创建或交互 lists.get(selectedColumn).querySelector　'.cp-row'
1206.2　动态状态 peopleButton.onclick　()=>home?openPeople():navigation.open('contacts-view','联系人',{toggle:true})
1216.2　创建或交互 doc.addEventListener　'workspace-view-before-change'
1218.3　创建或交互 peopleButton.setAttribute　'aria-current'
1220.42　创建或交互 grid.querySelectorAll　'.cp-row'
1222.57　创建或交互 node.classList.contains　'cp-row'
1223.11　创建或交互 lists.get('groups').querySelector　'.cp-row'
1227.2　创建或交互 doc.addEventListener　'workspace-view-change'
1228.2　动态状态 search.oninput　()=>paintPage()
1229.2　动态状态 search.onkeydown　event=>{if(event.key==='ArrowDown'){event.preventDefault();grid.querySelector('.cp-section:not([hidden]) .cp-row')?.focus();}if…
1229.78　创建或交互 grid.querySelector　'.cp-section:not([hidden]) .cp-row'
1236.14　创建或交互 el　doc
1236.42　动态状态 node.tabIndex　0
1236.58　创建或交互 node.setAttribute　'role'
1236.95　动态状态 node.dataset.key　key
1237.14　创建或交互 el　doc
1237.50　创建或交互 el　doc
1237.127　创建或交互 el　doc
1238.15　创建或交互 el　doc
1238.125　动态状态 b.onclick　event=>{event.stopPropagation();fn();}
1242.8　动态状态 node.onclick　activate
1243.3　动态状态 node.onkeydown　event=>{if(event.target!==node)return;if(event.key==='Enter'){event.preventDefault();onOpen();}else if(!arrowWalk(event,'.cp-ro…
1262.2　创建或交互 grid.addEventListener　'pointerdown'
1263.2　创建或交互 doc.addEventListener　'pointerup'
1264.2　创建或交互 doc.addEventListener　'pointercancel'
1265.2　创建或交互 win.addEventListener　'blur'
1275.15　创建或交互 node.querySelector　'.cp-name'
1276.22　创建或交互 el　doc
1277.4　创建或交互 node.querySelector　'.cp-text'
1278.4　创建或交互 node.addEventListener　'keydown'
1300.4　动态状态 node.dataset.session　s.id
1301.56　创建或交互 node.querySelector　'.cp-text'
1302.25　创建或交互 node.querySelector　'.cp-name'
1303.4　动态状态 node.oncontextmenu　event=>sessionMenu(event,item.session,item.contact)
1321.22　创建或交互 el　doc
1321.47　创建或交互 node.querySelector　'.cp-text'
1322.25　创建或交互 node.querySelector　'.cp-name'
1332.17　创建或交互 list.querySelectorAll　'.cp-row'
1347.7　创建或交互 item.face?.classList.contains　'growth-face'
1350.63　创建或交互 child.classList.contains　'glide'
1351.16　创建或交互 list.querySelector　':scope > .glide'
1365.4　创建或交互 (next||visible.find(n=>n.classList.contains('cp-row'))||searchButton).focus　{preventScroll:true}
1365.27　创建或交互 n.classList.contains　'cp-row'
1379.27　动态状态 item.node.dataset.growthTeam　'true'
1386.4　动态状态 node.disabled　!!q
1387.4　动态状态 node.onclick　()=>{ if(team.setting)peopleLayout[team.setting]=!closed; else team.closed=!closed; commitLayout(); }
1406.6　创建或交互 item.node.setAttribute　'aria-haspopup'
1410.18　创建或交互 item.node.querySelector　'.cp-name'
1411.18　创建或交互 item.node.querySelector　'.cp-desc'
1416.16　创建或交互 el　doc
1416.71　动态状态 more.onclick　directory.expand
1418.15　创建或交互 el　doc
1438.5　动态状态 card.node.dataset.publicRoom　'eyra'
1440.17　创建或交互 card.node.querySelector　'.cp-desc'
1450.39　创建或交互 tabs.querySelector　'[data-column="'+id+'"]'
1451.48　动态状态 tab.tabIndex　selected?0:-1
1454.5　动态状态 panel.hidden　true
1456.4　动态状态 panel.hidden　!singleColumn()&&!present
1458.52　创建或交互 el　doc
1469.2　创建或交互 narrow.addEventListener　'change'
1484.54　创建或交互 body.classList.remove　'session-drawer-open'
1492.15　创建或交互 el　doc
1492.65　创建或交互 dialog.setAttribute　'aria-label'
1493.13　创建或交互 el　doc
1493.72　创建或交互 el　doc
1493.94　创建或交互 el　doc
1494.13　创建或交互 el　doc
1494.43　创建或交互 el　doc
1494.84　创建或交互 el　doc
1495.2　创建或交互 dialog.addEventListener　'close'
1495.168　创建或交互 dialog.showModal
1503.10　标记 svg
1503.54　标记 path
1503.180　标记 circle
1504.8　标记 svg
1504.52　标记 path
1505.9　标记 svg
1505.53　标记 path
1510.15　创建或交互 el　doc
1511.2　创建或交互 dialog.setAttribute　'aria-label'
1512.2　动态状态 dialog.innerHTML　 <button type="button" class="ce-close ui-icon-button" aria-label="关闭" autofocus>${SVG.close}</button> <section class="ce-page …
1512.20　标记 button.ce-close.ui-icon-button　关闭 · button
1513.2　标记 section.ce-page.ce-appearance.soft-scroll
1514.3　标记 div.ce-id
1515.4　标记 div.ce-face-wrap
1515.30　标记 div.ce-avatar
1516.4　标记 div.ce-idtext
1517.5　标记 h2.ce-name
1517.30　标记 small.ce-presence
1518.5　标记 p.ce-bio
1522.13　创建或交互 dialog.querySelector　s
1533.3　动态状态 q('.ce-bio').hidden　!bio.length
1542.28　创建或交互 doc.querySelector　'dialog:modal'
1545.2　动态状态 q('.ce-close').onclick　close
1546.2　创建或交互 dialog.addEventListener　'keydown'
1549.2　创建或交互 dialog.addEventListener　'close'
1550.2　创建或交互 dialog.addEventListener　'click'
1556.2　创建或交互 opener?.setAttribute　'data-profile-open'
1557.2　创建或交互 dialog.showModal
1564.15　创建或交互 el　doc
1564.60　创建或交互 dialog.setAttribute　'aria-label'
1565.89　标记 svg
1565.133　标记 path
1566.149　标记 span
1567.110　标记 span.ce-effect-label
1568.2　动态状态 dialog.innerHTML　 <div class="ce-shell" tabindex="-1"> <header class="ce-top"> <nav class="ce-pages" role="tablist" aria-label="角色卡">${tabs}</na…
1568.20　标记 div.ce-shell
1569.2　标记 header.ce-top
1570.3　标记 nav.ce-pages　tablist · 角色卡
1571.3　标记 button.ce-close.ui-icon-button　关闭 · 关闭 · button
1573.2　标记 section#ce-page-appearance.ce-page.ce-appearance.soft-scroll　tabpanel
1574.2　标记 div.ce-id
1575.3　标记 div.ce-face-wrap
1575.29　标记 button.ce-avatar　更换头像 · 更换头像 · button
1575.146　标记 span.ce-avatar-cue
1576.3　标记 div.ce-idtext
1577.4　标记 div.ce-name-line
1577.30　标记 input.ce-name　名字
1577.123　标记 span.ce-preview-status.presence-work-status
1578.4　标记 textarea.ce-bio　简介
1579.4　标记 div.ce-live-strip　动效实时预览
1580.5　标记 div.ce-preview-modes　radiogroup · 预览状态
1581.6　标记 button.ce-mode-btn　radio · button
1582.6　标记 button.ce-mode-btn　radio · button
1583.6　标记 button.ce-mode-btn　radio · button
1585.5　标记 div.ce-preview-thought.thinking-content
1589.2　标记 div.ce-effects-grid　光圈动效
1590.2　标记 label.ce-row.ce-user-color-row
1590.49　标记 span.ce-label
1590.83　标记 select.ce-user-color　用户头像边框颜色
1592.2　标记 section#ce-page-prompt.ce-page.ce-prompt-wrap　tabpanel
1593.3　标记 div.ce-prompt-head
1594.4　标记 nav.ce-prompt-layer.ui-tabs　tablist · 提示词分区
1595.4　标记 div.ce-prompt-tools
1596.5　标记 button.ce-secondary.ce-prompt-history　button
1597.5　标记 button.ce-secondary.ce-prompt-templates　button
1600.3　标记 textarea.ce-prompt.soft-scroll　当前分区提示词
1602.2　标记 section#ce-page-api.ce-page.ce-rows.soft-scroll　tabpanel
1603.3　标记 div.ce-row.ce-api-choice
1604.4　标记 span.ce-label
1605.4　标记 button.ce-secondary.ce-model　对话模型 · button
1605.120　标记 span.ce-pick-text
1607.3　标记 p.ce-api-note　status
1608.3　标记 div.ce-row.ce-think-row
1608.43　标记 span.ce-label
1608.77　标记 div.ce-think　radiogroup · 思考
1609.3　标记 div.ce-row.ce-budget-row
1610.4　标记 label.ce-label
1611.4　标记 div.ce-budget
1611.27　标记 input　上下文压缩目标 · range
1611.96　标记 input#ce-budget　压缩目标，输入 0 关闭 · text
1613.3　标记 label.ce-row
1613.25　标记 span.ce-label
1613.59　标记 select.ce-image　生图模型
1614.3　标记 label.ce-row
1614.25　标记 span.ce-label
1614.59　标记 select.ce-video　视频模型
1616.2　标记 footer.ce-foot
1616.26　标记 p.ce-error　alert
1616.70　标记 span.ce-subject
1616.102　标记 div.ce-foot-actions
1616.131　标记 button.ce-secondary.ce-cancel　button
1616.195　标记 button.ce-primary.ce-save　button
1618.2　标记 div.ce-menu.ui-popup　listbox
1618.54　标记 div.ce-menu-viewport.soft-scroll　presentation
1619.2　标记 input　file
1621.13　创建或交互 dialog.querySelector　s
1625.136　创建或交互 dialog.querySelectorAll　'.ce-mode-btn'
1636.4　创建或交互 b.setAttribute　'aria-checked'
1637.4　动态状态 b.tabIndex　on?0:-1
1643.3　动态状态 previewHeader.dataset.phase　previewMode
1644.3　动态状态 previewHeader.dataset.work　String(previewMode!=='idle')
1646.3　动态状态 previewStatusEl.hidden　previewMode==='idle'&&kind!=='status_animation'
1653.4　动态状态 previewHeader.dataset.work　'true'
1654.4　动态状态 nameInput.style.animation　'none'
1656.4　动态状态 nameInput.style.animation　''
1661.4　动态状态 previewThoughtEl.hidden　false
1674.4　动态状态 previewThoughtEl.hidden　true
1684.4　动态状态 previewThoughtEl.hidden　true
1694.3　动态状态 btn.onclick　()=>setPreviewMode(btn.dataset.mode)
1695.3　动态状态 btn.onkeydown　event=>{ const step=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0; if(!step)return; event.preventDefault();const next…
1704.3　创建或交互 sel.replaceChildren　...field.options.map(([value,label])=>{const opt=el(doc,'option','',label);opt.value=value;return opt;})
1704.72　创建或交互 el　doc
1705.3　动态状态 sel.onchange　()=>{ if(!state||state.saving)return; if(sel.value)state.effects[field.key]=sel.value;else delete state.effects[field.key]; if(…
1716.2　动态状态 userColor.onchange　()=>{if(state&&!state.saving){state.userColor=userColor.value;paintFace();}}
1719.57　动态状态 q('.ce-error').hidden　!text
1729.234　创建或交互 button.setAttribute　'aria-selected'
1729.289　动态状态 button.tabIndex　i===index?0:-1
1731.2　创建或交互 promptInput.addEventListener　'input'
1758.2　动态状态 q('.ce-prompt-history').onclick　()=>managePrompt('history')
1759.2　动态状态 q('.ce-prompt-templates').onclick　()=>managePrompt('templates')
1781.21　创建或交互 dialog.querySelectorAll　'input,textarea,button,select'
1782.37　动态状态 node.disabled　true
1783.133　动态状态 node.inert　true
1786.60　动态状态 node.disabled　disabled
1787.48　动态状态 node.inert　inert
1795.34　创建或交互 host.querySelector　'.role-ring'
1796.3　创建或交互 host.querySelector　'.cp-self-face'
1824.74　动态状态 bioInput.style.height　'auto'
1824.103　动态状态 bioInput.style.height　Math.min(bioInput.scrollHeight,64)+'px'
1827.3　创建或交互 input.addEventListener　'focus'
1827.39　动态状态 input.dataset.before　input.value
1828.3　创建或交互 input.addEventListener　'keydown'
1834.2　创建或交互 nameInput.addEventListener　'blur'
1835.2　创建或交互 nameInput.addEventListener　'input'
1836.2　创建或交互 bioInput.addEventListener　'input'
1836.44　创建或交互 bioInput.addEventListener　'blur'
1839.35　创建或交互 q('.ce-avatar').setAttribute　'aria-busy'
1848.35　创建或交互 q('.ce-avatar').setAttribute　'aria-busy'
1868.67　创建或交互 el　doc
1868.118　创建或交互 b.setAttribute　'role'
1868.174　创建或交互 b.setAttribute　'aria-selected'
1868.223　动态状态 b.onclick　()=>{closeMenu(true);if(state===mine&&!mine.saving)action();}
1870.2　动态状态 q('.ce-avatar').onclick　()=>menuOwner===q('.ce-avatar')?closeMenu(true):avatarOptions()
1871.2　动态状态 file.onchange　()=>{const f=file.files?.[0];file.value='';void takeAvatar(f);}
1873.2　创建或交互 q('.ce-avatar').addEventListener　'dragover'
1873.202　动态状态 q('.ce-avatar').dataset.drop　'true'
1874.2　创建或交互 q('.ce-avatar').addEventListener　'dragleave'
1875.2　创建或交互 q('.ce-avatar').addEventListener　'drop'
1878.78　动态状态 menu.hidden　true
1878.110　创建或交互 owner?.setAttribute　'aria-expanded'
1880.32　创建或交互 anchor.setAttribute　'aria-expanded'
1880.76　创建或交互 menu.setAttribute　'aria-label'
1881.3　创建或交互 menuViewport.replaceChildren　...items
1881.42　动态状态 menu.hidden　false
1884.3　动态状态 menu.style.top　top+'px'
1884.27　动态状态 menu.style.left　Math.max(12,Math.min(r.left-box.left,box.width-w-12))+'px'
1887.17　创建或交互 menu.querySelector　enabled+'[aria-selected=true]'
1887.69　创建或交互 menu.querySelector　enabled
1891.21　创建或交互 dialog.querySelectorAll　'.ce-page'
1891.57　创建或交互 panel.addEventListener　'scroll'
1892.50　创建或交互 menu.querySelectorAll　'button.ce-option'
1893.2　创建或交互 menu.addEventListener　'keydown'
1894.2　创建或交互 dialog.addEventListener　'pointerdown'
1897.43　创建或交互 nav.querySelectorAll　'button'
1897.86　创建或交互 dialog.querySelectorAll　'.ce-page'
1906.16　动态状态 dialog.dataset.page　id
1908.4　动态状态 b.tabIndex　i===next?0:-1
1909.4　创建或交互 b.setAttribute　'aria-selected'
1910.4　动态状态 panels[i].hidden　i!==next
1920.29　动态状态 b.onclick　()=>selectPage(b.dataset.page)
1926.2　创建或交互 doc.addEventListener　'visibilitychange'
1930.3　动态状态 q('.ce-model').disabled　true
1939.78　动态状态 q('.ce-model').disabled　false
1949.3　动态状态 amount.disabled　slider.disabled=!model
1949.19　动态状态 slider.disabled　!model
1951.39　创建或交互 slider.setAttribute　'aria-valuetext'
1952.3　创建或交互 slider.style.setProperty　'--ce-fill'
1961.2　动态状态 slider.oninput　()=>setBudget(compactValue(slider.value))
1962.2　动态状态 amount.onfocus　()=>amount.select()
1963.2　动态状态 amount.onchange　()=>{ const value=parseCompact(amount.value); if(value==null){paintBudget();error('压缩目标可输入 10K 至 1M，输入 0 关闭。');return;} setBudg…
1968.2　动态状态 amount.onkeydown　e=>{if(e.key==='Enter'){e.preventDefault();amount.blur();}}
1974.38　创建或交互 el　doc
1975.4　创建或交互 control.replaceChildren　...(main?[]:[option('默认','follow')])
1982.47　动态状态 missing.disabled　true
1984.24　动态状态 control.disabled　!pool?.version||!!s.contact&&!owner
```

## contacts.mjs

`核心/OS/Program/contacts/contacts.mjs`

产品与共享层 · 原登记实现 box.confirm、box.confirm · 直接引用 library-preview.mjs、app.mjs、contacts.mjs、contacts-module.mjs

```text
1985.4　动态状态 control.onchange　()=>{ if(state!==s||s.saving)return; const value=control.value; if(value===encode(initial))delete s.media[kind]; else s.media[k…
1997.3　动态状态 button.disabled　!!state.saving
1999.3　动态状态 button.dataset.empty　String(!state.model)
2005.2　动态状态 q('.ce-model').onclick　()=>{ if(menuOwner===q('.ce-model'))return closeMenu(true); if(!state.modelsLoaded){error('');void ensureModels(state);return;}…
2010.12　创建或交互 el　doc
2010.57　创建或交互 b.setAttribute　'role'
2010.89　创建或交互 b.setAttribute　'aria-selected'
2011.15　创建或交互 el　doc
2011.59　创建或交互 el　doc
2011.121　创建或交互 el　doc
2012.15　创建或交互 el　doc
2012.69　动态状态 mark.innerHTML　EDITOR_SVG.check
2013.25　动态状态 b.onclick　()=>{closeMenu(true);if(m.id===state.model)return;state.model=m.id;state.params=null;state.compact=state.builtinThinking=undefi…
2035.3　动态状态 row.hidden　false
2037.16　创建或交互 el　doc
2038.57　创建或交互 input.setAttribute　'aria-label'
2039.4　动态状态 input.onchange　()=>{if(!input.checkValidity()){error('思考预算超出范围');input.value=t.value??'';return;} state.thinkingChange=loadThinking({key:t.key…
2041.4　创建或交互 host.replaceChildren　input
2043.26　创建或交互 host.replaceChildren　el(doc,'span','ce-unavailable',currentModel(state)?.thinking_always?'始终思考':'由模型自动决定')
2043.47　创建或交互 el　doc
2045.3　创建或交互 host.replaceChildren　...options.map(([value,label])=>{const b=el(doc,'button','ce-seg',label);b.type='button';b.setAttribute('role','radio');b.setAt…
2045.65　创建或交互 el　doc
2045.113　创建或交互 b.setAttribute　'role'
2045.144　创建或交互 b.setAttribute　'aria-checked'
2045.199　动态状态 b.tabIndex　value===current?0:-1
2046.4　动态状态 b.onclick　()=>{if(value!==current)state.thinkingChange=loadThinking({key:t.key,value});}
2047.4　动态状态 b.onkeydown　event=>{const d=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0;if(!d)return;event.preventDefault();const all=[...host.…
2058.2　动态状态 q('.ce-close').onclick　q('.ce-cancel').onclick=()=>void leave()
2058.25　动态状态 q('.ce-cancel').onclick　()=>void leave()
2059.2　创建或交互 dialog.addEventListener　'cancel'
2060.2　创建或交互 dialog.addEventListener　'keydown'
2154.2　动态状态 q('.ce-save').onclick　()=>void save()
2155.2　创建或交互 dialog.addEventListener　'close'
2190.36　动态状态 button.hidden　self&&button.dataset.page!=='appearance'
2191.4　动态状态 dialog.dataset.builtin　String(!!detail?.builtin)
2192.4　动态状态 dialog.dataset.creating　String(!detail)
2193.4　动态状态 dialog.dataset.self　String(self)
2193.37　创建或交互 dialog.setAttribute　'aria-label'
2194.28　动态状态 q('.ce-user-color-row').hidden　!self
2195.4　动态状态 effectsGrid.hidden　self||!!detail?.builtin
2196.75　创建或交互 sel.nextElementSibling?.querySelector　'.glass-select-value'
2196.138　创建或交互 sel.nextElementSibling.querySelector　'.glass-select-value'
2197.4　动态状态 q('.ce-model').hidden　self
2200.5　创建或交互 userColor.replaceChildren　...roleEdit.palette.map(row=>{const option=el(doc,'option','',row.name);option.value=row.color;return option;})
2200.74　创建或交互 el　doc
2204.105　动态状态 n.disabled　true
2204.145　创建或交互 n.replaceChildren
2209.4　创建或交互 q('.ce-prompt-layer').replaceChildren　...state.promptRows.map((row,index)=>{const b=el(doc,'button','',row.section.title);b.type='button';b.setAttribute('role','tab'…
2209.88　创建或交互 el　doc
2209.142　创建或交互 b.setAttribute　'role'
2209.171　创建或交互 b.setAttribute　'aria-selected'
2209.221　动态状态 b.tabIndex　index===0?0:-1
2209.247　动态状态 b.onclick　()=>displayPrompt(index)
2210.47　动态状态 q('.ce-save').disabled　false
2212.4　动态状态 q('.ce-live-strip').hidden　self
2214.4　动态状态 q('.ce-think-row').hidden　true
2214.35　创建或交互 q('.ce-think').replaceChildren
2220.4　创建或交互 dialog.showModal
```

## grant-hints.mjs

`核心/OS/Program/contacts/grant-hints.mjs`

产品与共享层 · 原清单未列入

```text
19.35　创建或交互 doc.createElement　'p'
20.2　动态状态 notice.className　'ce-grant-info'
20.35　动态状态 notice.hidden　true
20.54　创建或交互 notice.setAttribute　'role'
28.22　创建或交互 grantList.querySelectorAll　'input'
46.14　动态状态 base.dataset.restricted　off.length===names.length?'all':'part'
47.5　创建或交互 input.setAttribute　'aria-description'
58.3　动态状态 notice.hidden　!text
59.3　创建或交互 notice.toggleAttribute　'data-blocked'
60.3　动态状态 roleTools.dataset.directory　String(report?.revision??'')
71.2　创建或交互 win?.addEventListener　'os-tool-policy-changed'
72.42　动态状态 notice.hidden　true
```

## growth-people.mjs

`核心/OS/Program/contacts/growth-people.mjs`

产品与共享层 · 原清单未列入 · 直接引用 growth.mjs、contacts.mjs、growth-room.mjs

```text
134.2　创建或交互 doc.addEventListener　'visibilitychange'
173.3　创建或交互 node.classList.add　'growth-face'
175.3　创建或交互 node.style.setProperty　'--public-size'
177.4　创建或交互 node.style.setProperty　'--public-ratio'
178.14　创建或交互 node.style.setProperty　'--public-avatar'
191.3　动态状态 node.dataset.growthSeat　member.id
192.3　动态状态 node.dataset.growthSelf　String(seat>0&&member.id===seat)
193.3　动态状态 node.dataset.online　member.online==null?'unknown':String(!!member.online)
212.4　创建或交互 button?.setAttribute　'aria-expanded'
215.3　创建或交互 button?.setAttribute　'aria-expanded'
```

## growth-room.css

`核心/OS/Program/contacts/growth-room.css`

产品与共享层 · 原清单未列入 · 直接引用 contacts.css

```text
2.1　样式 .gr-room-icon svg
3.1　样式 .group-face .gr-room-icon
8.1　样式 #growth-room-view
11.2　变量 --gr-line　color-mix(in srgb,var(--ui-text,#edf4ff) 11%,transparent)
12.2　变量 --gr-accent　var(--ui-accent,#86cfff)
14.1　样式 #growth-room-view[hidden],#growth-room-view [hidden]
15.1　样式 #growth-room-view.gr-standalone
16.1　样式 .gr-error
17.1　样式 .gr-conflict
18.1　样式 .gr-conflict button
19.1　样式 .gr-stage
20.1　样式 .gr-main
21.1　样式 .gr-empty
22.1　样式 .gr-empty,.gr-error,.gr-history
23.1　样式 .gr-retry,.gr-history
24.1　样式 .gr-login-btn
25.1　样式 .gr-login-btn:hover
26.1　样式 #growth-room-view .chat-name .gr-badge
27.1　样式 #growth-room-view [data-growth-self=true][data-voice=owner] .gr-badge
28.1　样式 .gr-history
29.1　样式 .gr-error:empty,.gr-drawer-sub:empty
32.1　样式 #growth-room-view .gr-scroll
33.2　变量 --chat-axis　clamp(48px,14cqi,68px)
35.1　条件或定义 @container group-room (max-width:760px)
36.2　样式 #growth-room-view .gr-messages .chat-entry
38.1　样式 #growth-room-view .gr-messages .growth-face
39.2　变量 --gr-size　clamp(min(42px,var(--chat-axis)),calc(var(--chat-axis) * var(--public-ratio,1)),var(--public-avatar,var(--eyra-avatar)))
42.1　样式 #growth-room-view .growth-face .role-face
43.1　样式 .gr-dismiss
44.1　样式 .gr-drawer-sub
45.1　样式 #growth-members .gr-member
51.1　样式 #growth-members .gr-member:is(:hover,:focus-visible,[aria-expanded=true])
54.1　样式 .gr-member .role-ring
55.1　样式 #growth-members .gr-member .chat-name
56.1　样式 .gr-member small
57.1　样式 .gr-member[data-growth-self=true] .chat-name
58.1　样式 .gr-member small::before,[data-growth-seat] :is(.sd-last,.cp-desc)::before
59.1　样式 [data-growth-seat][data-online=true] :is(.sd-last,.cp-desc)::before,.gr-member[data-online=true] small
60.1　样式 .gr-member:focus
61.1　条件或定义 @container group-room (max-width:380px)
62.2　样式 #growth-room-view .gr-scroll
62.31　变量 --chat-axis　clamp(38px,13cqi,48px)
63.2　样式 .gr-member
```

## growth-room.mjs

`核心/OS/Program/contacts/growth-room.mjs`

产品与共享层 · 原清单未列入 · 直接引用 contacts-module.mjs、contacts.mjs

```text
10.11　标记 svg
10.55　标记 circle
10.86　标记 path
11.8　标记 svg
11.52　标记 path
12.9　标记 svg
12.53　标记 path
26.37　创建或交互 doc.getElementById　'view-content'
33.13　创建或交互 doc.createElement　'section'
34.2　动态状态 page.id　'growth-room-view'
35.2　动态状态 page.className　'gr-room group-page embedded-panel'+(embedded?'':' gr-standalone')
36.2　创建或交互 page.setAttribute　'aria-label'
37.2　动态状态 page.hidden　true
39.2　动态状态 page.innerHTML　  <div class="gv-head gr-head"> <button type="button" class="gv-icon" data-members aria-haspopup="dialog" aria-expanded="false"…
40.3　标记 div.gv-head.gr-head
41.4　标记 button.gv-icon　群成员 · 群成员 · button
43.3　标记 div.gr-stage
44.4　标记 div.gr-main
45.5　标记 div.gr-empty　status
46.6　标记 span
47.6　标记 button.gr-login-btn　button
48.6　标记 button.gr-retry　button
50.5　标记 main.gv-scroll.chat-viewport.soft-scroll.gr-scroll　共创消息
51.6　标记 button.gr-history.quiet　button
52.6　标记 div.shared-chat-messages.gr-messages　log · 共创消息
54.5　标记 small.gr-error　status
55.5　标记 div.gr-conflict
56.6　标记 span
57.6　标记 button　button
58.6　标记 button　button
60.5　标记 form.gv-composer
61.6　标记 textarea　消息正文
62.6　标记 button.gv-send　发送 · 发送 (Enter) · submit
65.4　标记 div.gr-dismiss
66.4　标记 aside#growth-members.gv-station.gr-drawer　dialog · 群成员
67.5　标记 div.gv-menu-tools
68.6　标记 h3.gr-drawer-title
69.6　标记 small.gr-drawer-sub
70.6　标记 button.gv-icon　收起群成员 · button
72.5　标记 div.gv-station-body.soft-scroll.gr-directory
73.6　标记 div.gr-members　group · 共创成员
74.6　标记 button.gr-history.quiet　button
80.3　创建或交互 doc.getElementById　'view-content'
86.13　创建或交互 page.querySelector　s
89.37　创建或交互 form.querySelector　'textarea'
89.73　创建或交互 form.querySelector　'button'
96.54　创建或交互 scroll.addEventListener　type
97.2　创建或交互 scroll.addEventListener　'scroll'
114.47　创建或交互 doc.createElement　tag
114.77　动态状态 node.className　cls
126.3　动态状态 input.style.height　'auto'
127.3　动态状态 input.style.height　Math.min(160,Math.max(26,input.scrollHeight))+'px'
135.3　动态状态 send.disabled　input.readOnly||!seat||!!conflict||!input.value.trim()
136.3　动态状态 conflictBar.hidden　!conflict
231.2　动态状态 $('[data-keep]').onclick　()=>{ revision=conflict.revision;conflict=null;syncControls();persist();input.focus(); }
234.2　动态状态 $('[data-restore]').onclick　()=>{ const draft=conflict;conflict=null;dirty=false;receiveDraft(draft);clearConflictNotice();input.focus(); }
241.3　动态状态 page.dataset.roomState　state
243.3　动态状态 empty.hidden　ready
243.22　动态状态 scroll.hidden　!ready
243.43　动态状态 form.hidden　!ready
244.3　动态状态 memberBtn.hidden　!ready
246.4　动态状态 conflictBar.hidden　true
248.11　动态状态 send.disabled　true
249.4　创建或交互 empty.querySelector　'span'
252.4　动态状态 loginBtn.hidden　state!=='signedOut'||typeof api.account!=='function'
253.4　动态状态 retry.hidden　state!=='offline'
278.5　创建或交互 node.setAttribute　'aria-haspopup'
279.5　创建或交互 node.setAttribute　'aria-expanded'
281.5　动态状态 node.onclick　()=>directory.openPerson(id,node)
294.3　动态状态 more.hidden　!directory.more
298.3　动态状态 main.inert　show
299.3　动态状态 drawer.hidden　dismiss.hidden=!show
299.17　动态状态 dismiss.hidden　!show
300.3　创建或交互 memberBtn.setAttribute　'aria-expanded'
307.2　动态状态 memberBtn.onclick　()=>setDrawer(drawer.hidden)
308.2　动态状态 more.onclick　()=>directory.expand()
309.2　动态状态 dismiss.onclick　$('[data-drawer-close]').onclick=()=>{setDrawer(false);memberBtn.focus({preventScroll:true});}
309.18　动态状态 $('[data-drawer-close]').onclick　()=>{setDrawer(false);memberBtn.focus({preventScroll:true});}
310.2　动态状态 loginBtn.onclick　()=>{const stamp=account;void api.account?.({action:'login'}).catch(e=>{if(!dead&&stamp===account)paintStatus(e.message);});}
311.2　动态状态 retry.onclick　()=>void load()
312.2　动态状态 historyBtn.onclick　()=>{intent.reset(false);void load(true);}
314.2　动态状态 page.onkeydown　e=>{ if(e.isComposing||e.keyCode===229)return; if(e.key==='Escape'){ e.preventDefault();e.stopPropagation(); if(!drawer.hidden)…
343.39　创建或交互 entry.querySelector　'.role-ring'
351.4　动态状态 entry.dataset.voice　msg.voice
352.4　动态状态 entry.dataset.kind　msg.kind
356.17　创建或交互 entry.querySelector　'.chat-name'
359.12　创建或交互 header.querySelector　'.gr-badge'
361.18　创建或交互 doc.createElement　'small'
361.45　动态状态 tag.className　'gr-badge'
364.4　创建或交互 entry.setAttribute　'aria-description'
411.51　动态状态 historyBtn.hidden　!data.more
440.2　动态状态 input.oninput　()=>{ cancelSelection(); dirty=true;syncComposerHeight();syncControls();persist(); }
444.2　动态状态 form.onsubmit　async event=>{ event.preventDefault(); if(!visible()||busy||elsewhere||conflict||!seat||!input.value.trim())return; const stamp…
476.47　动态状态 historyBtn.hidden　true
479.40　创建或交互 roster.replaceChildren
493.4　动态状态 page.hidden　true
502.4　动态状态 page.hidden　false
536.14　创建或交互 doc.addEventListener　'workspace-view-change'
537.2　创建或交互 doc.addEventListener　'focusin'
538.2　创建或交互 doc.addEventListener　'visibilitychange'
539.2　创建或交互 doc.addEventListener　'chat-profile-changed'
```

## inbox-reading.mjs

`核心/OS/Program/contacts/inbox-reading.mjs`

产品与共享层 · 原清单未列入 · 直接引用 contacts.mjs

```text
74.57　创建或交互 list.addEventListener　type
75.3　创建或交互 list.addEventListener　'scroll'
```
