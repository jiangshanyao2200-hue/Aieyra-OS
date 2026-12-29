# 界面 · 群组与联系人

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## contacts-module.mjs

`核心/OS/Client/Desktop/ui/contacts-module.mjs`

产品与共享层 · 原清单未列入 · 直接引用 entry.mjs

```text
1.1　界面模块 contacts-module.mjs
```

## contacts.css

`核心/OS/Client/Desktop/ui/contacts.css`

产品与共享层 · 原登记消费 token.glass

```text
3.1　样式 .sd-context
4.1　样式 .sd-list [data-pinned=true]
5.1　样式 body dialog.sd-name-dialog
6.1　样式 body dialog.sd-name-dialog::backdrop
7.1　样式 .sd-name-form
8.1　样式 .sd-name-head
9.1　样式 .sd-name-head h3
10.1　样式 body dialog.sd-name-dialog .sd-name-close
11.1　样式 body dialog.sd-name-dialog .sd-name-close:hover
12.1　样式 .sd-name-input
13.1　样式 .sd-name-input:focus
14.1　样式 .sd-name-input::placeholder
15.1　样式 .sd-name-actions
16.1　条件或定义 @media(max-width:480px),(max-height:260px)
17.2　样式 body dialog.sd-name-dialog
18.2　样式 .sd-name-form
19.2　样式 .sd-name-head h3
20.2　样式 .sd-name-input
21.2　样式 .sd-name-actions button
```

## contacts.mjs

`核心/OS/Client/Desktop/ui/contacts.mjs`

产品与共享层 · 原清单未列入 · 直接引用 canvas-window.mjs、connection.mjs、image-gallery.mjs、module-container.mjs、program-agent-window.mjs

```text
1.1　界面模块 contacts.mjs
```

## groups.css

`核心/OS/Client/Desktop/ui/groups.css`

产品与共享层 · 原登记消费 token.glass

```text
12.1　样式 .group-face
12.15　变量 --size　40px
13.1　样式 .group-face::before
14.1　样式 .group-face-grid
15.1　样式 .group-face-cell
16.1　样式 .group-face[data-tiles="3"] .group-face-grid
17.1　样式 .group-face[data-tiles="3"] .group-face-cell:first-child
18.1　样式 .group-face[data-tiles="3"] .group-face-cell
19.1　样式 .group-face-cell img
20.1　样式 .group-face-cell[data-loaded=true] img
21.1　样式 .group-face[data-active=true]::before
22.1　样式 body.reduce-motion .group-face::before
23.1　条件或定义 @media(prefers-reduced-motion:reduce)
23.41　样式 .group-face::before
25.1　样式 #group-view
26.1　样式 #group-view[hidden]
28.1　样式 .group-page.chat-viewport
30.2　变量 --gv-action-top　clamp(6px,1.7dvh,16px)
31.2　变量 --gv-menu-top　calc(var(--gv-action-top) + 46px)
33.1　样式 .group-page :is(.gv-head,.gv-scroll,.gv-composer,.gr-error,.gv-station)
34.2　变量 --gv-inset　clamp(12px,3.4cqi,30px)
35.2　变量 --gv-left　max(var(--gv-inset),var(--chat-left,0px))
36.2　变量 --gv-right　max(var(--gv-inset),var(--chat-right,0px))
37.2　变量 --gv-extra　max(0px,(100cqi - var(--gv-left) - var(--gv-right) - 900px)/2)
39.1　样式 .group-page .gv-head
45.1　样式 body:is([data-view=group-view],[data-view=growth-room-view]) .paper-quick
46.1　样式 .group-page .gv-icon
51.1　样式 .group-page .gv-head .gv-icon
55.1　样式 .group-page .gv-icon:is(:hover,:focus-visible,[aria-expanded=true])
58.1　样式 .group-page .gv-icon:focus-visible
59.1　样式 .gv-icon svg
60.1　样式 .gv-head .gv-icon svg
61.1　样式 .gv-station-count
62.1　样式 .gv-station-count:empty,.gv-working[hidden]
63.1　样式 .gv-chip
64.1　样式 .gs-member[data-state=working] .gv-chip
65.1　样式 body .group-page .gv-scroll.chat-viewport
70.2　变量 --chat-safe-gap　clamp(16px,calc(14px + var(--chat-gap,5px)),38px)
72.1　样式 .group-page :is(.gv-messages,.gr-messages) .chat-main
73.1　样式 .group-page :is(.gv-messages,.gr-messages) .chat-text
74.1　样式 .group-page :is(.gv-messages,.gr-messages) .chat-text pre
75.1　样式 .group-page :is(.gv-messages,.gr-messages) .chat-text img
76.1　样式 #group-view .gv-scroll
77.2　变量 --eyra-avatar　min(var(--work-avatar,80px),clamp(48px,14cqi,68px))
78.2　变量 --user-avatar　min(var(--work-user-avatar,58px),clamp(38px,12cqi,56px))
79.2　变量 --chat-axis　max(var(--eyra-avatar),var(--user-avatar))
81.1　样式 .group-page .gv-scroll .chat-entry
82.1　样式 .group-page .gv-scroll .chat-entry.user
83.1　样式 .group-page .gv-scroll .shared-chat-messages .chat-entry:not([data-system=true],[data-work=true]) .chat-main
86.1　样式 .group-page .gv-scroll .chat-entry .chat-name
90.1　样式 .group-page .gv-scroll .chat-entry.user .chat-name
95.1　样式 body .group-page .gv-composer
100.1　样式 body .group-page .gv-composer::after
103.1　样式 body .group-page .gv-composer:focus-within::after
104.1　样式 body .group-page .gv-composer textarea
109.1　样式 .group-page .gv-composer textarea::placeholder
110.1　样式 .group-page .gv-send
115.1　样式 .group-page .gv-send:is(:disabled),.group-page .gv-composer:has(textarea:placeholder-shown) .gv-send
118.1　样式 .group-page .gv-send:focus-visible
119.1　样式 .group-page .gv-send:hover:not(:disabled)
120.1　样式 .gv-send svg
121.1　样式 .gv-mention
122.1　样式 .gv-mention[hidden]
123.1　样式 .gv-pick
124.1　样式 .gv-pick
125.1　样式 .gv-pick[aria-selected]
126.1　样式 .gv-pick[aria-selected=true]
127.1　样式 .gv-mention .glide
127.22　变量 --glide-radius　10px
128.1　样式 .gv-pick .role-ring
129.1　样式 .gv-pick .role-ring .role-face
132.1　样式 .group-page .gv-station
139.1　样式 .group-page .gv-station[hidden]
140.1　样式 .gv-menu-tools
141.1　样式 .gv-menu-tools h3
145.1　样式 .gv-menu-tools .gv-icon
146.1　样式 #group-members .gv-menu-tools .gv-icon
147.1　样式 .gv-station .gv-manage
151.1　样式 .gv-manage:is(:hover,:focus-visible)
152.1　样式 .gv-station .gv-station-body
156.1　样式 #group-members
157.1　条件或定义 @container station (max-width:280px)
157.38　样式 .gv-station .gv-face
158.1　样式 #group-view .gs-text
159.1　样式 #group-view .gs-head
160.1　样式 #group-view .gs-head b
161.1　样式 #group-view .gs-head .gv-chip,#group-view .gs-actions
162.1　条件或定义 @container station (max-width:292px)
163.2　样式 #group-view .gs-member
164.2　样式 #group-view .gs-actions
165.2　样式 #group-view .gs-actions:empty
167.1　样式 .gv-station h4
168.1　样式 .gs-member
169.1　样式 .gs-member:hover
170.1　样式 .gs-member .role-ring
171.1　样式 .gs-member .role-ring .role-face
172.1　样式 .gs-text
173.1　样式 .gs-head
174.1　样式 .gs-text small
175.1　样式 .gs-actions
176.1　样式 .gs-action
177.1　样式 .gs-action:is(:hover,:focus-visible)
178.1　样式 .gs-note
179.1　样式 .gs-note time
180.1　样式 .gs-note b
181.1　样式 .gs-note[data-kind=system]
182.1　样式 .gs-empty
183.1　样式 .contact-editor.group-editor
183.32　变量 --ce-pad　clamp(14px,3.6vw,24px)
184.1　样式 .group-editor .ce-shell
185.1　样式 .group-editor .ce-id .ce-name,.group-editor .ge-count
186.1　样式 .group-editor .ge-members-head .ge-search
187.1　样式 .group-editor .ge-members-badge
188.1　样式 .group-editor .ge-pick .ce-option-text
189.1　样式 .group-editor .ge-pick .ce-option-act
190.1　样式 .group-editor .ge-pick:focus-visible
191.1　条件或定义 @media(min-width:600px)
191.25　样式 .group-editor .ge-picks
192.1　条件或定义 @media(max-height:500px)
193.2　样式 .contact-editor.group-editor .ce-shell
194.2　样式 .contact-editor.group-editor .ce-id
195.2　样式 .contact-editor.group-editor .ge-members
197.1　样式 .group-editor .ce-id
198.1　样式 .group-editor .ge-face.ce-avatar
199.1　样式 .group-editor .ge-face[data-drop=true]
200.1　样式 .group-editor .ge-face .group-face
201.1　样式 .group-editor .ge-face:is(:hover,:focus-visible) .group-face
202.1　样式 .group-editor .ge-face:active .group-face
203.1　样式 .group-editor .ge-face .ce-avatar-cue
204.1　样式 .group-editor .ge-face .ce-avatar-cue svg
205.1　样式 .group-editor .ge-face:is(:hover,:focus-visible,[data-drop=true]) .ce-avatar-cue
206.1　样式 .group-editor .ge-reset.ce-secondary
207.1　样式 .ge-reset[hidden]
208.1　样式 .ge-count
209.1　样式 .group-editor .ge-host-row
210.1　样式 .group-editor .ge-host-row .ce-label
211.1　样式 .group-editor .ge-host
212.1　样式 .group-editor .ge-host:hover:not(:disabled)
213.1　样式 .group-editor .ge-host:disabled
214.1　样式 .group-editor .ge-host-menu
215.1　样式 .group-editor .ge-host-menu:popover-open
216.1　条件或定义 @starting-style
216.19　样式 .group-editor .ge-host-menu:popover-open
217.1　样式 .group-editor .ge-host-menu .ge-host-option
218.1　样式 .group-editor .ge-host-menu .ge-host-option .ce-option-mark svg
219.1　样式 .group-editor .ge-host-option:disabled
220.1　样式 .group-editor .ge-members
221.1　样式 .ge-members-head
222.1　样式 .ge-members-badge
223.1　样式 .ge-search
224.1　样式 .ge-search:hover
225.1　样式 .ge-search:focus
226.1　样式 .ge-picks
227.1　样式 .ge-picks .glide
227.20　变量 --glide-radius　var(--ui-radius-control)
228.1　样式 .group-editor .ge-pick
229.1　样式 .group-editor .ge-pick:hover
230.1　样式 .group-editor .ge-pick:active
231.1　样式 .group-editor .ge-pick[aria-checked=true]
232.1　样式 .ge-pick .role-ring
233.1　样式 .ge-pick .role-ring .role-face
234.1　样式 .group-editor .ge-pick .ce-option-act
235.1　样式 .group-editor .ge-pick[aria-checked=true] .ce-option-act
236.1　样式 .group-editor .ge-pick .ce-option-act svg
237.1　条件或定义 @keyframes ge-pick-in
237.25　样式 from
237.72　样式 to
238.1　样式 .ge-empty
239.1　样式 .ge-foot-hint
240.1　样式 .group-editor .ce-foot
241.1　样式 .group-editor .ce-foot-actions
242.1　样式 .group-editor .ce-error
243.1　样式 .group-face
244.1　样式 .gv-face
245.1　样式 .gv-composer textarea:focus-visible
246.1　条件或定义 @media (prefers-reduced-motion:reduce)
247.2　样式 .gv-working,.gv-station,.group-editor .ge-pick
248.2　样式 .group-editor .ge-face .group-face,.group-editor .ge-host-menu,.group-editor .ge-pick,.group-editor .ge-pick .ce-option-act
250.1　样式 body.reduce-motion .group-editor .ge-pick
251.1　样式 body.reduce-motion :is(.group-editor .ge-face .group-face,.group-editor .ge-host-menu,.group-editor .ge-pick,.group-editor .ge-pick .ce-option-act)
252.1　条件或定义 @media(max-width:560px),(max-height:560px)
252.46　样式 .group-editor .ge-members
252.99　样式 .group-editor .ge-host-row
252.150　样式 .group-editor .ge-pick
253.1　条件或定义 @media(max-width:440px)
254.2　样式 .contact-editor.group-editor .ce-id
255.2　样式 .contact-editor.group-editor .ge-face.ce-avatar,.contact-editor.group-editor .ge-face .group-face
255.102　变量 --size　40px
256.2　样式 .contact-editor.group-editor .ce-idtext
257.2　样式 .contact-editor.group-editor .ce-name
258.2　样式 .contact-editor.group-editor .ge-host-row
259.2　样式 .contact-editor.group-editor .ge-members
260.2　样式 .contact-editor.group-editor .ce-shell > .ce-foot
261.2　样式 .contact-editor.group-editor .ge-foot-hint
262.2　样式 .contact-editor.group-editor .ce-foot-actions
263.2　样式 .contact-editor.group-editor .ce-foot-actions button
265.1　条件或定义 @media(max-height:260px)
266.2　样式 .contact-editor.group-editor
267.2　样式 .contact-editor.group-editor .ce-shell
268.2　样式 .contact-editor.group-editor .ce-id
269.2　样式 .contact-editor.group-editor .ge-face.ce-avatar,.contact-editor.group-editor .ge-face .group-face
269.102　变量 --size　30px
270.2　样式 .contact-editor.group-editor .ce-close
271.2　样式 .contact-editor.group-editor .ge-host-row
272.2　样式 .contact-editor.group-editor .ge-host
273.2　样式 .contact-editor.group-editor .ge-members
274.2　样式 .contact-editor.group-editor .ge-foot-hint
275.2　样式 .contact-editor.group-editor .ce-shell > .ce-foot
276.2　样式 .contact-editor.group-editor .ce-foot-actions button
```

## groups.mjs

`核心/OS/Client/Desktop/ui/groups.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon、box.menu、id.role-ring、id.image-crop、motion.hover-glide、ctrl.soft-scroll、box.choice-popover、ctrl.composer · 直接引用 contacts-module.mjs、contacts.mjs

```text
23.11　标记 svg
23.55　标记 circle
23.86　标记 path
24.8　标记 svg
24.52　标记 path
25.9　标记 svg
25.53　标记 path
28.42　创建或交互 doc.createElement　tag
28.72　动态状态 node.className　cls
29.49　创建或交互 el　doc
29.86　创建或交互 b.setAttribute　'aria-label'
29.135　动态状态 b.innerHTML　icon
34.13　创建或交互 el　doc
34.41　创建或交互 face.style.setProperty　'--size'
34.84　创建或交互 face.setAttribute　'aria-hidden'
44.29　动态状态 face.dataset.tiles　String(tiles.length)
45.36　创建或交互 el　doc
46.35　创建或交互 el　doc
47.25　创建或交互 el　doc
47.74　动态状态 image.onload　()=>cell.dataset.loaded='true'
47.91　动态状态 cell.dataset.loaded　'true'
47.118　动态状态 image.onerror　()=>image.remove()
50.2　创建或交互 face.replaceChildren　grid
55.14　创建或交互 doc.getElementById　id
57.13　创建或交互 el　doc
57.59　动态状态 page.id　'group-view'
57.80　创建或交互 page.setAttribute　'aria-label'
58.2　动态状态 page.innerHTML　 <div class="gv-head"><button type="button" class="gv-icon gv-members-button gv-station-button" aria-controls="group-members" a…
58.18　标记 div.gv-head
58.39　标记 button.gv-icon.gv-members-button.gv-station-button　群成员 · 群成员 · button
58.231　标记 span.gv-station-count
59.2　标记 main.gv-scroll.chat-viewport.soft-scroll　群聊记录
59.83　标记 div.gv-messages.shared-chat-messages　log
59.165　标记 section.gv-working　正在工作的成员
60.2　标记 footer.gv-composer
60.30　标记 div.gv-mention　listbox · 点名成员
60.100　标记 textarea　发到群里
60.172　标记 button.gv-send　发送 · 发送 (Enter) · button
61.2　标记 aside#group-members.gv-station　dialog · 群成员
61.85　标记 div.gv-menu-tools
61.112　标记 span.gv-face
61.141　标记 h3
61.150　标记 button.gv-manage　button
61.203　标记 button.gv-icon.gv-station-close　收起群成员 · button
61.304　标记 div.gv-station-body.soft-scroll
64.13　创建或交互 page.querySelector　s
71.3　动态状态 q('.gv-send').disabled　value||!current||draftState(current).sending
170.2　创建或交互 doc.addEventListener　'chat-profile-changed'
199.2　创建或交互 scroll.addEventListener　'wheel'
200.2　创建或交互 scroll.addEventListener　'pointerdown'
202.2　创建或交互 doc.addEventListener　'pointerup'
202.47　创建或交互 doc.addEventListener　'pointercancel'
203.2　创建或交互 scroll.addEventListener　'keydown'
204.2　创建或交互 scroll.addEventListener　'scroll'
274.3　动态状态 page.dataset.working　String(members.some(m=>workingState(m.state)))
280.3　创建或交互 page.setAttribute　'aria-label'
283.64　动态状态 q('.gv-station-button').dataset.busy　String(busy>0)
284.3　创建或交互 q('.gv-station-button').setAttribute　'aria-label'
296.121　创建或交互 body.replaceChildren
298.14　创建或交互 el　doc
298.40　动态状态 row.dataset.state　m.state
298.66　动态状态 row.dataset.key　m.key
299.15　创建或交互 el　doc
299.44　创建或交互 el　doc
299.80　创建或交互 el　doc
299.124　创建或交互 el　doc
302.49　创建或交互 el　doc
303.18　创建或交互 el　doc
304.84　创建或交互 el　doc
304.137　动态状态 stop.dataset.action　'stop'
304.164　动态状态 stop.onclick　async()=>{stop.disabled=true;try{await call({action:'group_stop',id:current,member:m.key});await poll();}catch(e){stop.disabled…
304.187　动态状态 stop.disabled　true
304.291　动态状态 stop.disabled　false
305.29　创建或交互 el　doc
305.82　动态状态 open.dataset.action　'open'
305.109　动态状态 open.onclick　()=>void store.open(m.session).catch(report)
306.63　创建或交互 el　doc
306.118　动态状态 assign.dataset.action　'assign'
306.149　动态状态 assign.onclick　()=>{showMembers(false);insertMention(m.name);}
309.31　创建或交互 el　doc
310.37　创建或交互 el　doc
310.61　动态状态 row.dataset.kind　msg.kind
310.98　创建或交互 el　doc
310.130　创建或交互 el　doc
310.154　创建或交互 el　doc
311.15　创建或交互 body.querySelector　'.gs-member[data-key="'+CSS.escape(focusKey)+'"] [data-action="'+focusAction+'"]'
372.116　动态状态 working.hidden　true
373.4　动态状态 mention.hidden　true
379.60　动态状态 doc.body.dataset.groupId　id
384.35　动态状态 doc.body.dataset.groupId　current
386.22　动态状态 mention.hidden　true
389.2　创建或交互 doc.addEventListener　'workspace-view-before-change'
390.2　创建或交互 doc.addEventListener　'workspace-view-change'
396.22　动态状态 q('.gv-send').disabled　true
431.39　动态状态 q('.gv-send').disabled　false
434.22　动态状态 input.style.height　'auto'
434.48　动态状态 input.style.height　Math.min(160,input.scrollHeight)+'px'
441.3　动态状态 mention.hidden　true
444.47　创建或交互 n.classList.contains　'gv-pick'
447.4　创建或交互 b.setAttribute　'aria-selected'
453.21　动态状态 mention.hidden　true
455.21　动态状态 mention.hidden　true
456.3　创建或交互 mention.replaceChildren　...picks.map((p,i)=>{const b=el(doc,'button','gv-pick');b.type='button';b.setAttribute('role','option');b.setAttribute('aria-se…
456.56　创建或交互 el　doc
456.99　创建或交互 b.setAttribute　'role'
456.131　创建或交互 b.setAttribute　'aria-selected'
456.251　创建或交互 el　doc
456.278　动态状态 b.onpointerdown　e=>e.preventDefault()
456.316　动态状态 b.onclick　()=>insertMention(p.name)
456.365　动态状态 mention.hidden　false
458.2　创建或交互 input.addEventListener　'input'
459.2　创建或交互 input.addEventListener　'compositionstart'
459.64　创建或交互 input.addEventListener　'compositionend'
460.2　创建或交互 input.addEventListener　'blur'
460.52　动态状态 mention.hidden　true
461.2　创建或交互 input.addEventListener　'keydown'
465.92　动态状态 mention.hidden　true
468.2　动态状态 q('.gv-send').onclick　()=>void send()
471.3　动态状态 station.hidden　!open
472.3　创建或交互 membersButton.setAttribute　'aria-expanded'
474.4　动态状态 mention.hidden　true
478.2　动态状态 membersButton.onclick　()=>showMembers(station.hidden)
479.2　动态状态 q('.gv-station-close').onclick　()=>showMembers(false,true)
483.2　创建或交互 page.addEventListener　'pointerdown'
484.2　创建或交互 page.addEventListener　'focusin'
486.2　创建或交互 page.addEventListener　'keydown'
494.2　动态状态 q('.gv-manage').onclick　()=>{showMembers(false,true);edit(view);}
518.15　创建或交互 el　doc
518.62　创建或交互 dialog.setAttribute　'aria-label'
519.14　创建或交互 el　doc
519.39　动态状态 shell.tabIndex　-1
520.13　创建或交互 el　doc
520.47　创建或交互 el　doc
520.91　创建或交互 el　doc
521.57　创建或交互 faceHost.setAttribute　'aria-label'
522.18　创建或交互 el　doc
523.2　动态状态 avatarCue.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H9l1.3-1.8a1.5 1.5 0 0 1 1.2-.6h1a1.5 1.5 0 0 1…
523.23　标记 svg
523.67　标记 path
523.238　标记 circle
524.15　创建或交互 el　doc
524.118　动态状态 picker.hidden　true
525.14　创建或交互 el　doc
527.13　创建或交互 el　doc
527.133　创建或交互 name.setAttribute　'aria-label'
528.14　创建或交互 el　doc
534.18　创建或交互 el　doc
534.64　创建或交互 el　doc
534.108　创建或交互 el　doc
534.163　创建或交互 hostButton.setAttribute　'aria-label'
534.208　创建或交互 hostButton.setAttribute　'aria-haspopup'
534.259　创建或交互 hostButton.setAttribute　'aria-expanded'
535.2　创建或交互 hostButton.insertAdjacentHTML　'beforeend'
535.45　标记 svg
535.89　标记 path
535.140　创建或交互 el　doc
536.17　创建或交互 el　doc
536.66　动态状态 hostMenu.id　'group-host-'+crypto.randomUUID()
536.136　创建或交互 hostMenu.setAttribute　'role'
536.176　创建或交互 hostMenu.setAttribute　'aria-label'
537.13　创建或交互 el　doc
537.46　创建或交互 el　doc
537.83　创建或交互 picks.setAttribute　'role'
537.118　创建或交互 picks.setAttribute　'aria-label'
538.15　创建或交互 el　doc
538.91　创建或交互 search.setAttribute　'aria-label'
539.14　创建或交互 el　doc
539.48　动态状态 empty.hidden　true
540.19　创建或交互 el　doc
540.63　创建或交互 el　doc
541.2　创建或交互 memberBadge.setAttribute　'role'
544.14　创建或交互 el　doc
544.37　动态状态 error.hidden　true
544.55　创建或交互 error.setAttribute　'role'
545.43　动态状态 error.hidden　!text
546.15　标记 svg
546.59　标记 path
548.11　创建或交互 el　doc
548.71　动态状态 b.dataset.contact　id
548.92　创建或交互 b.setAttribute　'role'
548.124　创建或交互 b.setAttribute　'aria-selected'
548.181　动态状态 b.disabled　!available
548.203　创建或交互 b.setAttribute　'aria-disabled'
549.14　创建或交互 el　doc
549.58　创建或交互 el　doc
549.102　创建或交互 el　doc
550.14　创建或交互 el　doc
550.46　动态状态 mark.innerHTML　id===hostContact?CHECK:''
551.3　动态状态 b.onclick　()=>{if(b.disabled||ok.disabled||!dialog.open)return;hostMenu.hidePopover();hostContact=id;fail('');paintHead();hostButton.focu…
555.18　创建或交互 faceHost.querySelector　'.group-face'
558.3　动态状态 reset.hidden　!(draftPhoto===undefined?group?.has_avatar:draftPhoto)
565.3　创建或交互 hostMenu.replaceChildren　...options
565.40　动态状态 hostButton.disabled　!options.some(option=>!option.disabled)
565.100　动态状态 hostButton.dataset.empty　String(!options.length)
573.11　创建或交互 el　doc
573.64　创建或交互 b.setAttribute　'role'
573.98　动态状态 b.dataset.contact　c.id
573.121　动态状态 b.dataset.search　(c.name+' '+(c.description||'')).toLowerCase()
574.3　创建或交互 b.style.setProperty　'--ge-delay'
576.14　创建或交互 el　doc
576.58　创建或交互 el　doc
576.80　创建或交互 el　doc
577.13　创建或交互 el　doc
578.46　创建或交互 b.setAttribute　'aria-checked'
578.88　动态状态 act.innerHTML　on?CHECK:''
579.3　动态状态 b.onclick　()=>{if(ok.disabled||!dialog.open)return;if(group?.initial_host_contact===c.id)return fail('初始主持的群内会话需要保留');if(!creating&&hostC…
582.33　创建或交互 el　doc
583.2　动态状态 search.onkeydown　event=>{ if(event.isComposing)return; if(event.key==='ArrowDown'){event.preventDefault();picks.querySelector('.ge-pick:not([hid…
585.54　创建或交互 picks.querySelector　'.ge-pick:not([hidden])'
588.2　动态状态 search.oninput　()=>{const query=search.value.trim().toLowerCase();let count=0;for(const row of picks.querySelectorAll('.ge-pick')){row.hidden=…
588.97　创建或交互 picks.querySelectorAll　'.ge-pick'
588.133　动态状态 row.hidden　!row.dataset.search.includes(query)
588.204　动态状态 empty.hidden　!people.length||count>0
590.2　创建或交互 picks.addEventListener　'keydown'
592.17　创建或交互 picks.querySelectorAll　'.ge-pick:not([hidden])'
600.13　创建或交互 el　doc
600.52　创建或交互 el　doc
602.23　创建或交互 el　doc
602.77　动态状态 del.onclick　async()=>{if(deleting||ok.disabled||!dialog.open)return;deleting=true;del.disabled=ok.disabled=true;try{if(await confirm({doc,t…
602.159　动态状态 del.disabled　ok.disabled=true
602.172　动态状态 ok.disabled　true
602.410　动态状态 del.disabled　false
602.429　动态状态 ok.disabled　false
603.19　创建或交互 el　doc
604.15　创建或交互 el　doc
604.83　动态状态 cancel.dataset.aidebug　'group.cancel'
604.130　创建或交互 el　doc
607.2　动态状态 hostButton.onclick　()=>{if(hostButton.disabled||ok.disabled||!dialog.open)return;if(hostMenu.matches(':popover-open'))return hostMenu.hidePopover(…
607.207　创建或交互 hostMenu.querySelector　'[aria-selected=true]:not(:disabled),button:not(:disabled)'
608.2　创建或交互 shell.addEventListener　'scroll'
610.2　创建或交互 name.addEventListener　'focus'
610.37　动态状态 name.dataset.before　name.value
611.2　创建或交互 name.addEventListener　'input'
612.2　创建或交互 name.addEventListener　'blur'
613.2　创建或交互 name.addEventListener　'keydown'
626.2　动态状态 close.onclick　cancel.onclick=()=>void leave()
626.16　动态状态 cancel.onclick　()=>void leave()
627.2　动态状态 faceHost.onclick　()=>{if(!busyAvatar)picker.click();}
631.19　创建或交互 faceHost.setAttribute　'aria-busy'
638.2　创建或交互 faceHost.addEventListener　'dragover'
638.107　动态状态 faceHost.dataset.drop　'true'
639.2　创建或交互 faceHost.addEventListener　'dragleave'
640.2　创建或交互 faceHost.addEventListener　'drop'
641.2　动态状态 reset.onclick　()=>{++ticket;busyAvatar=false;faceHost.removeAttribute('aria-busy');draftPhoto=group?.has_avatar?'':undefined;paintFace();fail…
642.2　动态状态 picker.onchange　()=>{const file=picker.files?.[0];picker.value='';void importAvatarFile(file);}
643.2　创建或交互 dialog.addEventListener　'cancel'
644.2　创建或交互 dialog.addEventListener　'keydown'
645.2　动态状态 ok.onclick　async()=>{ if(ok.disabled||busyAvatar||!dialog.open)return; const n=name.value.trim()||'群聊';if(!chosen.size)return fail('至少选一位成…
649.22　创建或交互 dialog.querySelectorAll　'button,input,select'
649.141　动态状态 node.disabled　true
655.192　动态状态 node.disabled　disabled
657.2　创建或交互 dialog.addEventListener　'close'
658.14　创建或交互 dialog.showModal
```

## member-avatars.mjs

`核心/OS/Client/Desktop/ui/member-avatars.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs、conversation.mjs、program-agent-surface.mjs

```text
1.1　界面模块 member-avatars.mjs
```

## team.mjs

`核心/OS/Client/Desktop/ui/team.mjs`

产品与共享层 · 原清单未列入 · 直接引用 usage-view.mjs

```text
1.1　界面模块 team.mjs
```
