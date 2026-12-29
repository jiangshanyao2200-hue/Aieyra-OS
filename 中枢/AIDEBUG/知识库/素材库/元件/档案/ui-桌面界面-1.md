# 界面 · 桌面界面 · 1

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## activity.mjs

`核心/OS/Client/Desktop/ui/activity.mjs`

产品与共享层 · 原清单未列入 · 直接引用 brief-projection.mjs、chat-status.mjs、companion.mjs、current-work.mjs、groups.mjs 等 16 处

```text
1.1　界面模块 activity.mjs
```

## app-pages.mjs

`核心/OS/Client/Desktop/ui/app-pages.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs、module-container.mjs

```text
18.37　创建或交互 doc.getElementById　app.tab
19.57　创建或交互 doc.getElementById　app.tab
25.52　动态状态 tab.onclick　()=>void open(key).catch(e=>onError(e.message))
35.16　创建或交互 doc.getElementById　app.tab
36.53　创建或交互 node.toggleAttribute　'data-unpinned'
46.2　创建或交互 doc.addEventListener　'workspace-view-change'
```

## app-shell.css

`核心/OS/Client/Desktop/ui/app-shell.css`

产品与共享层 · 原登记消费 token.glass

```text
13.1　样式 html,body
14.1　样式 body
15.1　样式 *
16.1　样式 button
19.1　样式 .app-rail,.package-manager-rail
20.1　样式 .orb
21.1　样式 .orb i
22.1　样式 .orb svg
23.1　样式 .orb span
24.1　样式 .orb:hover:not(:disabled)
25.1　样式 .orb:hover:not(:disabled) i
26.1　样式 .orb:focus-visible
27.1　样式 .orb:focus-visible i
28.1　样式 .orb[aria-current=page]
29.1　样式 .orb[aria-current=page] i
30.1　样式 .orb:disabled
31.1　样式 .orb[data-danger=true]:hover:not(:disabled)
32.1　样式 .orb[data-danger=true]:hover:not(:disabled) i
34.1　样式 .app-main,.package-manager-main
35.1　样式 .app-empty
36.1　样式 .app-empty p
38.1　样式 .pill
39.1　样式 .pill:hover:not(:disabled)
40.1　样式 .pill:active:not(:disabled)
41.1　样式 .pill:disabled
42.1　样式 .pill.primary
43.1　样式 .pill.primary:hover:not(:disabled)
44.1　样式 .pill.danger:hover:not(:disabled)
45.1　样式 .field
46.1　样式 .field:focus
47.1　样式 .field::placeholder
48.1　样式 .segments
49.1　样式 .segments button
50.1　样式 .segments button:hover
51.1　样式 .segments button[aria-selected=true]
52.1　样式 .app-notice
53.1　样式 .app-notice:has(details,button,a)
53.37　变量 --caption-events　auto
54.1　样式 body .ui-feedback[data-error]
55.1　条件或定义 @keyframes notice-in
55.24　样式 from
55.75　样式 to
56.1　样式 dialog
57.1　样式 dialog::backdrop
58.1　条件或定义 @keyframes dialog-in
58.24　样式 from
58.83　样式 to
59.1　样式 .sr-only
60.1　条件或定义 @media (prefers-reduced-motion:reduce)
60.42　样式 .orb i,.orb span,.pill,.field,.segments button
60.110　样式 .app-notice,dialog
```

## app-shell.mjs

`核心/OS/Client/Desktop/ui/app-shell.mjs`

产品与共享层 · 原登记消费 fb.inline-feedback

```text
19.20　创建或交互 document.getElementById　id
30.23　动态状态 n.dataset.error　String(!!error)
31.94　动态状态 n.hidden　true
37.53　动态状态 document.body.dataset.visible　String(visible===true)
40.2　创建或交互 window.addEventListener　'pagehide'
42.48　创建或交互 document.createElement　tag
42.89　动态状态 n.className　className
43.37　标记 svg
46.10　创建或交互 el　'button'
46.45　创建或交互 b.setAttribute　'aria-label'
47.13　创建或交互 el　'i'
47.21　动态状态 face.innerHTML　icon(paths)
47.36　创建或交互 icon　paths
47.62　创建或交互 el　'span'
47.83　动态状态 b.onclick　onClick
50.96　动态状态 button.className　'ui-rail-button'
50.130　动态状态 button.querySelector('i').className　'ui-rail-icon'
50.130　创建或交互 button.querySelector　'i'
50.181　动态状态 button.querySelector('span').className　'ui-rail-label'
50.181　创建或交互 button.querySelector　'span'
51.2　创建或交互 root.replaceChildren　...nodes.values()
52.66　动态状态 node.hidden　!visible
52.130　创建或交互 node.setAttribute　'aria-current'
```

## app.mjs

`核心/OS/Client/Desktop/ui/app.mjs`

产品与共享层 · 原清单未列入 · 直接引用 entry.mjs

```text
1.1　界面模块 app.mjs
```

## apps-menu.css

`核心/OS/Client/Desktop/ui/apps-menu.css`

产品与共享层 · 原清单未列入

```text
12.1　样式 #desktop-dock [data-unpinned]
13.1　样式 #desktop-dock [data-domain-child]
14.1　样式 #dock-pinned-apps
15.1　样式 #dock-pinned-apps > button
16.1　样式 #desktop-dock #dock-apps
19.1　样式 body #desktop-dock
20.1　样式 #desktop-dock [data-dock-overflow]
23.1　条件或定义 @media(max-width:390px)
24.2　样式 body #status-anchor #desktop-dock
26.1　条件或定义 @media(max-width:340px)
27.2　样式 body #status-anchor:not(.module-bar) #window-drag-region
28.2　样式 body #status-anchor.topbar:not(.module-bar) .window-controls button[id]
```

## ask-user.css

`核心/OS/Client/Desktop/ui/ask-user.css`

产品与共享层 · 原登记消费 token.glass、box.ask-user

```text
13.1　样式 body #ask-user.ask-modal-backdrop
14.1　样式 body #ask-user.ask-inline-panel
15.1　样式 .ask-user[hidden],.ask-orb[hidden],.pending-supplements[hidden],#attachment-drop-hint[hidden]
17.1　样式 body #ask-user .ask-modal-card
18.1　样式 body #ask-user.ask-inline-panel .ask-modal-card
20.1　样式 .ask-head
21.1　样式 .ask-badge
22.1　样式 .ask-pages
23.1　样式 .ask-pages[hidden]
24.1　样式 .ask-head .ask-later-btn
25.1　样式 .ask-pages:not([hidden]) + .ask-later-btn
27.1　样式 .ask-content
28.1　样式 .ask-question
29.1　样式 .ask-recommendation
30.1　样式 .ask-recommendation[hidden],.ask-options[hidden],.ask-context[hidden],.ask-error[hidden]
32.1　样式 .ask-options
33.1　样式 body #ask-user .ask-option
34.1　样式 body #ask-user .ask-option:hover:not(:disabled)
35.1　样式 body #ask-user .ask-option:active:not(:disabled)
36.1　样式 body #ask-user .ask-option[aria-pressed=true]
37.1　样式 .ask-option-head
38.1　样式 .ask-option-key
39.1　样式 body #ask-user .ask-option[aria-pressed=true] .ask-option-key
40.1　样式 .ask-option-rec
41.1　样式 .ask-option-detail
43.1　样式 .ask-context
44.1　样式 .ask-error
46.1　样式 .ask-foot
47.1　样式 .ask-custom-input
48.1　样式 .ask-custom-input::placeholder
49.1　样式 .ask-custom-input:focus
50.1　样式 .ask-foot-actions
52.1　样式 body #ask-user button
53.1　样式 .ask-head button,.ask-skip-btn
54.1　样式 .ask-head button:hover:not(:disabled),.ask-skip-btn:hover:not(:disabled)
55.1　样式 .ask-send-btn
56.1　样式 .ask-send-btn:hover:not(:disabled)
57.1　样式 .ask-send-btn:active:not(:disabled)
58.1　样式 body #ask-user button:disabled
59.1　样式 #ask-user button:focus-visible,.ask-orb:focus-visible
60.1　条件或定义 @media(max-width:600px)
60.25　样式 body #ask-user.ask-modal-backdrop
60.72　样式 body #ask-user .ask-modal-card
60.144　样式 .ask-head,.ask-content,.ask-foot
60.197　样式 .ask-head
60.251　样式 .ask-head button
60.313　样式 .ask-badge
61.1　条件或定义 @media(max-height:420px)
62.2　样式 body #ask-user.ask-modal-backdrop
63.2　样式 body #ask-user .ask-modal-card
64.2　样式 .ask-head
65.2　样式 .ask-content
66.2　样式 .ask-foot
67.2　样式 .ask-custom-input
68.2　样式 .ask-send-btn
70.1　条件或定义 @media(max-height:240px)
71.2　样式 body #ask-user .ask-modal-card
72.2　样式 .ask-custom-input
74.1　条件或定义 @media(max-height:240px) and (max-width:300px)
75.2　样式 .ask-badge
77.1　样式 .ask-orb
78.1　样式 .ask-orb::after
80.1　样式 .pending-supplements
80.360　样式 .supplement-title
80.502　样式 .pending-supplement
80.721　样式 .supplement-text
80.803　样式 .supplement-dot
80.949　样式 .pending-supplement button
80.1133　样式 .pending-supplement button:hover
80.1228　样式 .pending-supplement.delivered .supplement-dot
80.1293　样式 .pending-supplement.delivered
81.1　样式 body #pending-supplements
82.1　样式 body #pending-supplements .supplement-toggle
83.1　样式 .attachment-cards
83.90　样式 .attachment-card
83.477　样式 .attachment-card .attachment-card-name
83.574　样式 .attachment-card .attachment-card-meta,.attachment-meta
83.721　样式 .attachment-card .attachment-card-meta
84.1　样式 .attachment-card .attachment-card-meta>span,.attachment-meta>span
85.1　样式 button.attachment-card
85.39　样式 button.attachment-card:is(:hover,:focus-visible)
86.1　样式 .attachment-card[data-kind=image]
87.1　样式 #attachment-drop-hint
88.1　条件或定义 @media(max-height:480px)
91.2　样式 body #bottom-bar
92.2　样式 body #bottom-bar>#pending-supplements
93.2　样式 body #bottom-bar #input-dock
94.2　样式 body #pending-supplements .supplement-title
95.2　样式 body #pending-supplements .supplement-toggle
96.2　样式 body #pending-supplements .supplement-list
97.2　样式 body #pending-supplements[data-expanded=false] .supplement-list
98.2　样式 body #composer
100.1　条件或定义 @media(max-height:480px) and (max-width:380px)
102.2　样式 body #bottom-bar
103.2　样式 body #bottom-bar>#pending-supplements
104.2　样式 body #bottom-bar #input-dock
106.1　条件或定义 @keyframes supplement-delivered
106.33　样式 0%,55%
106.50　样式 100%
107.1　条件或定义 @media(prefers-reduced-motion:reduce)
107.39　样式 .pending-supplement.delivered
108.1　样式 .reduce-motion .pending-supplement.delivered
```

## ask-user.mjs

`核心/OS/Client/Desktop/ui/ask-user.mjs`

产品与共享层 · 原登记实现 box.ask-user · 直接引用 conversation.mjs、folded-overlay.mjs、program-agent-surface.mjs、app.mjs

```text
14.37　创建或交互 document.createElement　tag
14.72　动态状态 n.className　cls
29.38　创建或交互 doc.createElement　tag
29.68　动态状态 n.className　cls
31.14　界面构造 make　make('section',modal?'ask-user ask-modal-backdrop':'ask-user ask-inline-panel')
32.2　动态状态 panel.id　'ask-user'
32.22　动态状态 panel.hidden　true
32.40　创建或交互 panel.setAttribute　'aria-label'
33.12　创建或交互 panel.setAttribute　'role'
33.48　创建或交互 panel.setAttribute　'aria-modal'
34.13　界面构造 make　make('div','ask-modal-card')
35.13　界面构造 make　make('nav','ask-head')
35.42　界面构造 make　make('span','ask-pages')
35.73　界面构造 make　make('span','ask-count')
36.14　界面构造 make　make('span','ask-badge','需要你确认')
37.14　界面构造 make　make('h3','ask-question')
37.44　界面构造 make　make('p','ask-recommendation')
37.86　界面构造 make　make('div','ask-options')
37.118　界面构造 make　make('div','ask-context')
37.150　界面构造 make　make('p','ask-error')
38.2　动态状态 title.id　'ask-question'
38.26　创建或交互 error.setAttribute　'role'
39.52　界面构造 make　make('button',cls,label)
39.93　动态状态 b.onclick　()=>onAction(action,'',current?.key)
40.13　创建或交互 button　'‹'
40.51　创建或交互 button　'›'
41.2　创建或交互 prev.setAttribute　'aria-label'
41.42　创建或交互 next.setAttribute　'aria-label'
42.14　创建或交互 button　'稍后'
44.16　界面构造 make　make('div','ask-content')
48.13　界面构造 make　make('div','ask-foot')
49.19　创建或交互 doc.createElement　'textarea'
50.2　动态状态 replyInput.className　'ask-custom-input'
51.2　动态状态 replyInput.id　'ask-custom-input'
54.2　创建或交互 replyInput.setAttribute　'aria-label'
55.16　界面构造 make　make('div','ask-foot-actions')
56.16　创建或交互 button　'跳过'
57.16　界面构造 make　make('button','ask-send-btn','发送回复')
59.2　动态状态 sendBtn.onclick　()=>onAction('submit',replyInput.value,current?.key)
68.2　创建或交互 replyInput.addEventListener　'compositionstart'
69.2　创建或交互 replyInput.addEventListener　'compositionend'
70.2　创建或交互 replyInput.addEventListener　'input'
73.2　创建或交互 replyInput.addEventListener　'keydown'
80.2　创建或交互 panel.addEventListener　'keydown'
89.25　创建或交互 card.querySelectorAll　'button,input,select,textarea,a[href],[tabindex]'
100.3　创建或交互 panel.addEventListener　'pointerdown'
110.3　创建或交互 optionsBox.replaceChildren
111.3　动态状态 optionsBox.hidden　!opts.length
113.14　界面构造 make　make('button','ask-option')
116.4　创建或交互 btn.setAttribute　'aria-pressed'
117.4　动态状态 btn.disabled　!!value.busy||!!value.locked
118.4　动态状态 btn.dataset.optionId　String(o.id)
119.18　界面构造 make　make('div','ask-option-head')
120.17　界面构造 make　make('span','ask-option-key',String.fromCharCode(65+i))
121.16　界面构造 make　make('strong','',String(o.label||'').trim())
123.36　界面构造 make　make('span','ask-option-rec','推荐')
126.18　界面构造 make　make('span','ask-option-detail',String(o.detail).trim())
129.4　动态状态 btn.onclick　()=>onAction('choose',String(o.id),value.key)
130.4　动态状态 btn.ondblclick　()=>onAction('choose_submit',String(o.id),value.key)
154.4　动态状态 panel.dataset.questionKey　value.key
159.4　动态状态 rec.hidden　!recText
163.4　动态状态 extra.hidden　!extraText
165.4　动态状态 pages.hidden　value.count<2
166.4　动态状态 prev.disabled　!!value.busy||value.index===0
167.4　动态状态 next.disabled　!!value.busy||value.index===value.count-1
168.4　动态状态 later.disabled　!!value.busy
169.4　动态状态 skipBtn.hidden　value.kind==='human'
170.4　动态状态 skipBtn.disabled　!!value.busy
177.4　动态状态 sendBtn.disabled　!canSend
180.4　动态状态 error.hidden　!value.error
369.12　创建或交互 doc.createElement　'button'
369.40　动态状态 orb.className　'ask-orb'
369.84　动态状态 orb.id　'ask-orb'
369.119　动态状态 orb.hidden　true
369.135　创建或交互 orb.setAttribute　'aria-controls'
369.181　创建或交互 doc.getElementById　'status-rail'
371.33　创建或交互 doc.getElementById　'input-dock'
381.4　创建或交互 doc.body.classList.toggle　'has-pending-ask'
382.54　动态状态 doc.body.dataset.decisionActive　String(show)
390.2　动态状态 orb.onclick　()=>session.reveal()
392.2　创建或交互 doc.addEventListener　'eyra:decision-open'
392.52　创建或交互 doc.addEventListener　'workspace-view-change'
392.104　创建或交互 doc.addEventListener　'workspace-chat-layer-change'
395.2　创建或交互 doc.defaultView?.addEventListener　'pagehide'
400.13　界面构造 node　node('section','pending-supplements')
400.51　动态状态 root.id　'pending-supplements'
400.81　动态状态 root.hidden　true
400.98　创建或交互 root.setAttribute　'aria-label'
401.14　界面构造 node　node('small','supplement-title')
401.54　界面构造 node　node('button','supplement-toggle')
401.94　界面构造 node　node('div','supplement-list')
402.2　动态状态 list.id　'supplement-list'
402.49　创建或交互 toggle.setAttribute　'aria-controls'
402.94　创建或交互 toggle.setAttribute　'aria-expanded'
403.2　动态状态 root.dataset.expanded　'false'
404.18　动态状态 root.dataset.expanded　'false'
404.48　创建或交互 toggle.setAttribute　'aria-expanded'
405.2　动态状态 toggle.onclick　()=>{const open=root.dataset.expanded!=='true';root.dataset.expanded=String(open);toggle.setAttribute('aria-expanded',String(op…
405.64　动态状态 root.dataset.expanded　String(open)
405.99　创建或交互 toggle.setAttribute　'aria-expanded'
406.49　创建或交互 compact.addEventListener　'change'
407.2　创建或交互 document.getElementById　'bottom-bar'
413.195　创建或交互 list.replaceChildren
421.45　界面构造 node　node('div','pending-supplement')
421.82　界面构造 node　node('i','supplement-dot')
421.114　界面构造 node　node('span','supplement-text')
421.152　界面构造 node　node('button','','×')
421.174　创建或交互 dot.setAttribute　'aria-hidden'
421.234　创建或交互 button.setAttribute　'aria-label'
422.186　动态状态 row.button.disabled　!!m.transport||withdrawing.has(m.id)
423.4　动态状态 row.button.onclick　async()=>{ if(closed||withdrawing.has(m.id))return; const ticket=scope,keyboard=document.activeElement===row.button; withdrawin…
426.27　动态状态 row.button.disabled　true
433.33　创建或交互 near?.querySelector　'button:not([hidden]):not(:disabled)'
433.93　创建或交互 document.getElementById　'message'
437.87　动态状态 row.button.disabled　false
449.2　创建或交互 window.addEventListener　'pagehide'
```

## attachments.mjs

`核心/OS/Client/Desktop/ui/attachments.mjs`

产品与共享层 · 原登记消费 box.dialog · 直接引用 agent-dock.mjs、chat-attachment-viewer.mjs、companion.mjs、conversation.mjs、folded-overlay.mjs 等 10 处

```text
19.15　创建或交互 document.createElement　'dialog'
19.48　动态状态 dialog.className　'web-reference-preview ui-dialog'
19.99　创建或交互 dialog.setAttribute　'aria-label'
20.14　创建或交互 document.createElement　'h2'
20.50　创建或交互 document.createElement　'p'
20.83　创建或交互 document.createElement　'pre'
20.120　创建或交互 document.createElement　'p'
20.153　创建或交互 document.createElement　'footer'
20.191　创建或交互 document.createElement　'button'
20.230　创建或交互 document.createElement　'button'
21.13　创建或交互 document.createElement　'time'
24.39　创建或交互 status.setAttribute　'role'
26.2　动态状态 back.onclick　async()=>{back.disabled=true;try{const result=await locate(r);if(result?.ok===false)throw Error(result.error);dialog.close();}c…
26.25　动态状态 back.disabled　true
26.188　动态状态 back.disabled　false
27.2　动态状态 close.onclick　()=>dialog.close()
58.14　创建或交互 document.createElement　'span'
63.191　创建或交互 active?.classList.contains　'attachment-remove'
64.26　创建或交互 list.replaceChildren
64.49　动态状态 list.hidden　!entries.length
67.14　创建或交互 document.createElement　'span'
67.50　创建或交互 document.createElement　'span'
67.86　创建或交互 document.createElement　'span'
67.122　创建或交互 document.createElement　'span'
67.160　创建或交互 document.createElement　'button'
67.198　创建或交互 document.createElement　'button'
67.238　创建或交互 document.createElement　'span'
68.4　动态状态 row.className　'composer-attachment'
68.40　动态状态 row.dataset.kind　a.kind
68.64　动态状态 row.dataset.sha　a.sha256
68.89　动态状态 icon.className　'attachment-icon'
68.122　创建或交互 icon.setAttribute　'aria-hidden'
69.4　动态状态 name.className　'attachment-name'
70.4　动态状态 meta.className　'attachment-meta'
71.25　动态状态 remove.className　'attachment-remove'
71.62　创建或交互 remove.setAttribute　'aria-label'
72.23　动态状态 body.className　'attachment-preview'
72.151　创建或交互 body.setAttribute　'aria-label'
72.194　动态状态 body.disabled　a.kind!=='image'&&!a.web_reference&&!(media&&canPreviewMedia(a))
73.4　动态状态 labels.className　'attachment-labels'
73.66　动态状态 labels.dataset.contentSchema　'aieyra.content.attachment/1'
73.227　动态状态 body.onclick　()=>preview?.(a,entries)
74.46　创建或交互 document.createElement　'img'
74.124　创建或交互 Promise.resolve(thumbnail(a)).then(r=>{if(img.isConnected&&r?.data){img.src=r.data;icon.classList.add('has-thumbnail');}}).catch　()=>{body.title='图片暂时无法预览：'+a.name;}
74.207　创建或交互 icon.classList.add　'has-thumbnail'
75.4　动态状态 remove.onclick　()=>onRemove(a,index)
77.137　创建或交互 row?.querySelector　'.'+action+':not(:disabled)'
77.187　创建或交互 row?.querySelector　'button:not(:disabled)'
77.232　创建或交互 list.ownerDocument.getElementById　'message'
93.43　创建或交互 list.setAttribute　'aria-busy'
93.82　动态状态 button.disabled　false
98.22　创建或交互 list.setAttribute　'aria-busy'
119.15　创建或交互 list.setAttribute　'aria-busy'
119.69　动态状态 button.disabled　false
165.4　创建或交互 doc.addEventListener　'workspace-view-request'
212.15　创建或交互 document.createElement　'div'
212.45　动态状态 cards.className　'chat-attachments attachment-cards'
215.15　创建或交互 document.createElement　preview?'button':'span'
215.68　创建或交互 document.createElement　'span'
215.104　创建或交互 document.createElement　'small'
216.4　动态状态 card.className　'attachment-card'
216.37　动态状态 name.className　'attachment-card-name'
216.75　动态状态 size.className　'attachment-card-meta'
217.4　动态状态 card.dataset.kind　a.kind
220.24　动态状态 card.onclick　()=>document.dispatchEvent(new CustomEvent(event,{detail:{attachment:a,attachments:entries}}))
222.27　动态状态 card.dataset.contentSchema　'aieyra.content.attachment/1'
229.13　创建或交互 document.createElement　'div'
229.43　动态状态 hint.id　'attachment-drop-hint'
229.74　动态状态 hint.hidden　true
247.2　创建或交互 input.addEventListener　'paste'
257.20　创建或交互 document.querySelector　'dialog:modal'
258.92　动态状态 hint.hidden　false
259.110　动态状态 hint.hidden　true
259.168　动态状态 hint.hidden　false
260.48　动态状态 hint.hidden　true
261.27　动态状态 hint.hidden　true
262.28　动态状态 hint.hidden　true
263.2　创建或交互 window.addEventListener　'dragenter'
264.2　创建或交互 window.addEventListener　'dragover'
265.2　创建或交互 window.addEventListener　'dragleave'
266.2　创建或交互 window.addEventListener　'drop'
267.20　创建或交互 document.getElementById　'document-html'
270.107　动态状态 hint.hidden　true
280.4　创建或交互 doc.addEventListener　'dragover'
281.4　创建或交互 doc.addEventListener　'drop'
284.2　创建或交互 reportFrame?.addEventListener　'load'
285.2　创建或交互 window.addEventListener　'blur'
```

## background.mjs

`核心/OS/Client/Desktop/ui/background.mjs`

产品与共享层 · 原清单未列入 · 直接引用 profile-media.mjs、window-theme.mjs

```text
7.5　创建或交互 doc.getElementById　'space-detail-still'
9.12　创建或交互 doc.createElementNS　name
10.49　创建或交互 el.setAttribute　k
13.18　创建或交互 svg　'svg'
14.2　动态状态 container.style.cssText　'position:absolute;pointer-events:none;overflow:hidden'
16.16　创建或交互 svg　'filter'
17.17　创建或交互 svg　'feConvolveMatrix'
33.2　创建或交互 body.style.setProperty　'--user-ring-color'
35.2　创建或交互 body.classList.toggle　'has-space-background'
36.11　创建或交互 body.style.setProperty　'--space-background'
38.2　创建或交互 body.style.setProperty　'--chat-blur'
38.68　创建或交互 body.style.setProperty　'--chat-veil'
43.51　创建或交互 body.classList.contains　'has-space-background'
48.2　创建或交互 body.style.setProperty　'--space-blur'
49.2　创建或交互 body.style.setProperty　'--space-bleed'
51.2　创建或交互 body.style.setProperty　'--space-veil'
52.2　创建或交互 body.style.setProperty　'--space-still-filter'
53.2　创建或交互 body.style.setProperty　'--space-video-filter'
54.2　创建或交互 body.style.setProperty　'--space-film-blur'
```

## browser.css

`核心/OS/Client/Desktop/ui/browser.css`

产品与共享层 · 原清单未列入

```text
12.1　样式 body[data-view=browser-view] #view-content
13.1　样式 body[data-view=browser-view] #status-anchor.topbar
14.1　样式 body[data-view=browser-view] #view-content>#browser-view
15.1　样式 body[data-view=browser-view] :is(#screen,#bottom-bar,#status-rail)
16.1　样式 #browser-view
17.1　样式 #browser-surface
18.1　样式 #browser-error:empty
18.35　样式 #browser-error
19.1　样式 #browser-empty
20.1　样式 #browser-empty [hidden]
21.1　样式 #browser-detached
22.1　样式 .browser-empty-actions
22.62　样式 .browser-empty-actions button
22.373　样式 .browser-empty-actions button:hover
22.430　样式 #browser-placement
23.1　样式 #browser-groups
23.92　样式 #browser-groups button
```

## browser.mjs

`核心/OS/Client/Desktop/ui/browser.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
22.14　创建或交互 doc.getElementById　id
33.28　动态状态 $('browser-empty').hidden　false
33.60　动态状态 $('browser-retry').hidden　false
35.71　动态状态 $('browser-retry').hidden　true
41.2　创建或交互 doc.addEventListener　'keydown'
85.48　创建或交互 doc.body.classList.contains　'reduce-motion'
98.37　创建或交互 $('browser-groups').replaceChildren　...rows.map(g=>{const b=el('button',(g.profile==='default'?'默认身份':g.profile_label||g.profile)+' · '+g.count,'quiet');b.dataset.…
98.97　创建或交互 el　'button'
98.190　动态状态 b.dataset.group　g.id
98.211　动态状态 b.onclick　()=>{selected=g.id;pendingSelection=g.id;state.selected=g.id;paint(state);schedule();}
99.45　动态状态 $('browser-groups').hidden　rows.length<2
99.86　动态状态 $('browser-empty').hidden　!group?.detached
100.3　动态状态 $('browser-detached').hidden　!group?.detached
100.49　动态状态 $('browser-placement').hidden　!group?.detached
124.2　动态状态 $('browser-retry').onclick　()=>{if(known)return act(openDefault);clearError();return poll();}
125.2　动态状态 $('browser-placement').onclick　()=>act(async()=>{const group=state.groups.find(g=>g.id===selected);if(group)paint(await command({action:'placement',group_id:g…
132.2　动态状态 button.onclick　()=>{ const group=state.groups.find(row=>row.id===selected); if(button.dataset.moduleState==='detached'&&api.moduleAction){ voi…
147.2　创建或交互 doc.addEventListener　'workspace-view-change'
147.55　创建或交互 doc.addEventListener　'workspace-modal-change'
148.2　创建或交互 doc.addEventListener　'visibilitychange'
151.2　创建或交互 win?.addEventListener　'resize'
151.46　创建或交互 win?.addEventListener　'focus'
```

## canvas-handoff.mjs

`核心/OS/Client/Desktop/ui/canvas-handoff.mjs`

产品与共享层 · 原清单未列入 · 直接引用 canvas-window.mjs、app.mjs

```text
1.1　界面模块 canvas-handoff.mjs
```

## canvas-mentions.mjs

`核心/OS/Client/Desktop/ui/canvas-mentions.mjs`

产品与共享层 · 原清单未列入 · 直接引用 program-agent-overlay.mjs

```text
9.2　创建或交互 button.setAttribute　'aria-controls'
10.2　创建或交互 button.setAttribute　'aria-expanded'
16.3　动态状态 picker.hidden　true
16.22　创建或交互 picker.replaceChildren
16.47　创建或交互 button.setAttribute　'aria-expanded'
47.3　创建或交互 picker.replaceChildren
55.34　创建或交互 doc.createElement　'button'
55.97　动态状态 b.onclick　()=>{active=to;render();}
58.26　创建或交互 doc.createElement　'button'
58.59　创建或交互 doc.createElement　'span'
58.90　创建或交互 doc.createElement　'small'
59.4　动态状态 row.id　'canvas-option-'+i
59.48　创建或交互 row.setAttribute　'role'
60.4　创建或交互 row.setAttribute　'aria-selected'
62.17　创建或交互 doc.createElement　'img'
65.26　动态状态 row.onclick　()=>void pick(ref)
68.13　创建或交互 doc.getElementById　'canvas-option-'+active
69.3　创建或交互 input.setAttribute　'aria-activedescendant'
74.33　动态状态 picker.hidden　false
76.3　创建或交互 button.setAttribute　'aria-expanded'
98.2　动态状态 button.onclick　()=>mode?dismiss():void open('button')
99.2　创建或交互 input.addEventListener　'input'
99.39　创建或交互 input.addEventListener　'compositionend'
99.85　创建或交互 input.addEventListener　'keydown'
100.2　创建或交互 doc.addEventListener　'pointerdown'
101.30　动态状态 button.onclick　null
```

## canvas-window.mjs

`核心/OS/Client/Desktop/ui/canvas-window.mjs`

产品与共享层 · 原清单未列入 · 直接引用 entry.mjs

```text
8.47　创建或交互 doc.getElementById　kind+'-module-view'
9.14　创建或交互 doc.getElementById　'dock-'+kind
9.55　创建或交互 doc.getElementById　'view-content'
12.2　动态状态 entry.hidden　true
13.2　创建或交互 content.replaceChildren　root
13.32　创建或交互 body.replaceChildren　entry
14.2　创建或交互 body.classList.add　'canvas-window'
23.14　创建或交互 root.classList.add　'workspace-view'
44.3　动态状态 body.dataset.visible　String(visible)
48.16　动态状态 root.hidden　!visible
53.2　创建或交互 win.addEventListener　'beforeunload'
```

## code-operation.mjs

`核心/OS/Client/Desktop/ui/code-operation.mjs`

产品与共享层 · 原清单未列入 · 直接引用 program-agent-surface.mjs、activity-flow.mjs

```text
1.1　界面模块 code-operation.mjs
```

## companion.mjs

`核心/OS/Client/Desktop/ui/companion.mjs`

产品与共享层 · 原登记消费 token.motion、ctrl.round-icon、id.thought-view、fb.immune-notices、fb.toast、ctrl.composer、ctrl.paste-chip、id.chat-column、box.ask-user、ctrl.pty-pill、ui.chat-stream · 直接引用 app.mjs

```text
46.13　创建或交互 document.getElementById　id
47.19　创建或交互 document.body.classList.contains　'reduce-motion'
504.39　动态状态 caption.hidden　true
506.25　创建或交互 el　'small'
506.69　动态状态 stoppedProgress.hidden　true
518.49　创建或交互 $('screen').querySelector　'.chat-layer-veil'
521.3　创建或交互 document.addEventListener　'workspace-eyra-layer'
523.3　创建或交互 document.addEventListener　'workspace-view-change'
529.20　创建或交互 document.createElement　'section'
530.3　动态状态 shellStage.id　'shell-work-stage'
536.7　动态状态 document.body.dataset.shellWork　visible?'true':'false'
541.19　创建或交互 document.createElement　'section'
541.53　动态状态 documents.id　'home-work-documents'
541.88　动态状态 documents.hidden　true
554.18　创建或交互 document.createElement　'div'
554.48　动态状态 trailing.id　'conversation-queued'
554.82　动态状态 trailing.className　'shared-chat-messages'
554.124　动态状态 trailing.hidden　true
557.21　创建或交互 document.createElement　'div'
557.51　动态状态 partnerLine.className　'turn-assistant'
557.90　动态状态 partnerLine.hidden　true
558.22　创建或交互 document.createElement　'span'
558.53　动态状态 thinkingTime.className　'presence-thinking-time'
558.101　动态状态 thinkingTime.hidden　true
585.3　创建或交互 document.addEventListener　'workspace-view-before-change'
586.3　创建或交互 document.addEventListener　'workspace-form-before-change'
601.3　创建或交互 document.addEventListener　'workspace-form-settle'
602.3　创建或交互 $('answer-stage').addEventListener　'scroll'
607.16　创建或交互 el　'button'
607.50　动态状态 latest.id　'home-return-bottom'
607.102　动态状态 latest.hidden　true
607.141　创建或交互 latest.setAttribute　'aria-label'
608.28　动态状态 latest.hidden　!chatLayer.expanded||!!navigation.current||followChat||chatScroller.scrollHeight-chatScroller.scrollTop-chatScroller.clientHeig…
609.3　动态状态 latest.onclick　()=>{ followChat=true;readingIntent.reset();readerAnchor=null; chatScroller.scrollTo({top:chatScroller.scrollHeight,behavior:re…
616.5　创建或交互 latest.toggleAttribute　'data-unread'
616.51　创建或交互 latest.setAttribute　'aria-label'
629.3　创建或交互 chatScroller.addEventListener　'aieyra:brief-reading'
630.3　创建或交互 chatScroller.addEventListener　'wheel'
631.3　创建或交互 chatScroller.addEventListener　'pointerdown'
632.3　创建或交互 chatScroller.addEventListener　'touchstart'
633.3　创建或交互 chatScroller.addEventListener　'keydown'
634.3　创建或交互 chatScroller.addEventListener　'scroll'
646.90　创建或交互 document.querySelector　'.brand'
665.3　动态状态 $('live-details').onclick　()=>openHistory()
667.56　创建或交互 b.setAttribute　'aria-pressed'
667.149　创建或交互 b.setAttribute　'aria-label'
668.27　创建或交互 document.body.classList.remove　'strip-dismissed'
669.3　动态状态 $('strip-hide').onclick　event=>{event.stopPropagation();if(document.body.classList.contains('strip-dismissed')){restoreStrip();return;} document.body.c…
669.62　创建或交互 document.body.classList.contains　'strip-dismissed'
670.5　创建或交互 document.body.classList.add　'strip-dismissed'
671.3　动态状态 $('startup-settings').onclick　openSettings
675.3　创建或交互 window.addEventListener　'os-scale'
682.5　创建或交互 node.style.setProperty　'--eyra-inner-color'
683.5　动态状态 node.dataset.name　id.name
683.31　动态状态 node.dataset.haloLive　'true'
683.109　动态状态 node.dataset.role　role
684.40　动态状态 document.body.dataset.ringEffect　id.ring
684.81　动态状态 node.dataset.ringEffect　id.ring
688.74　动态状态 avatar.hidden　!id.avatar
689.79　动态状态 glyph.hidden　!face
693.5　动态状态 document.body.dataset.ringEffect　profile.roles?.matrix?.ring||'pulse'
706.82　创建或交互 $('composer').classList.contains　'first-input'
722.47　创建或交互 $('message').addEventListener　event
722.98　创建或交互 window.addEventListener　'resize'
723.98　创建或交互 document.addEventListener　event
724.3　创建或交互 document.fonts?.addEventListener　'loadingdone'
769.5　动态状态 stage.dataset.exposed　Number(viewProfile().chatLayout?.position??25)>50?'left':'right'
782.5　动态状态 document.body.dataset.conversationMode　flow.mode
782.54　动态状态 document.body.dataset.eyraCompact　String(flow.compact)
782.109　动态状态 document.body.dataset.canvasMode　flow.active?'live':'settled'
805.70　动态状态 workStatus.hidden　!byline
809.5　动态状态 thinkingTime.hidden　!duration
810.5　动态状态 workStatus.dataset.settledLabel　settledDone&&statusText==='说完了'?'true':'false'
811.48　动态状态 $('eyra-trigger').dataset.tip　'单击收放对话，双击查看历史'
812.32　动态状态 caption.hidden　true
823.5　动态状态 $('answer-stage').dataset.name　voiceName
824.5　动态状态 $('answer-stage').dataset.identity　String(next.session_id===next.root_id&&next.identity?.phase==='active')
836.5　动态状态 trailing.hidden　!columnShown||!tailIds.size
916.35　动态状态 problem.id　responseRows.get(shownFlow.turnID)||workEntryId
949.5　动态状态 chatScroller.dataset.working　'false'
950.5　动态状态 partnerLine.hidden　!(working&&member)
958.53　动态状态 emergence.dataset.paired　String(paired)
959.5　动态状态 emergence.dataset.work　String(!!stableWork&&!paired)
960.5　动态状态 emergence.dataset.response　String(!!stableWork||!!held&&responseRows.has(held.turnID))
961.5　动态状态 emergence.dataset.readingId　stableWork?workEntryId:responseRows.get(held?.turnID)||held?.id||workEntryId
974.5　动态状态 stoppedProgress.hidden　true
974.33　创建或交互 $('answer-stage').classList.toggle　'interrupted-progress'
978.5　动态状态 $('answer-stage').hidden　(navigation.current||!['unconfigured','offline'].includes(flow.state))&&!preview&&!question&&!thought&&!flow.active&&!flow.subm…
980.21　创建或交互 document.body.classList.contains　'strip-dismissed'
981.5　动态状态 $('strip-hide').hidden　!(foldedForm&&(dismissed||flow.active||!!preview||!!thoughtText||!!question))
987.7　动态状态 $('voice').hidden　false
987.74　创建或交互 $('voice').replaceChildren
998.27　创建或交互 $('voice').replaceChildren
1001.7　动态状态 $('voice').dataset.signature　'work:'+workKey
1002.7　动态状态 $('voice').hidden　!workValue.journal.rows.length
1007.7　动态状态 $('answer-stage').dataset.kind　'work'
1007.45　动态状态 $('answer-stage').hidden　false
1008.7　创建或交互 $('answer-stage').setAttribute　'aria-label'
1012.62　动态状态 voice.dataset.signature　signature
1013.7　动态状态 $('answer-stage').dataset.kind　'question'
1013.49　创建或交互 $('answer-stage').setAttribute　'aria-label'
1018.86　动态状态 voice.dataset.signature　'thinking'
1020.7　动态状态 $('answer-stage').dataset.kind　'thinking'
1020.49　创建或交互 $('answer-stage').setAttribute　'aria-label'
1028.7　动态状态 voice.dataset.signature　preview.signature
1029.7　动态状态 voice.dataset.bodyId　preview.originId||preview.id
1029.57　动态状态 $('answer-stage').dataset.kind　preview.kind
1029.101　创建或交互 $('answer-stage').setAttribute　'aria-label'
1030.7　动态状态 $('live-details').hidden　true
1035.7　动态状态 voice.dataset.signature　'state:'+flow.state
1036.7　动态状态 $('answer-stage').dataset.kind　'status'
1036.47　创建或交互 $('answer-stage').setAttribute　'aria-label'
1046.26　动态状态 root.hidden　!columnShown
1051.89　创建或交互 root.querySelector　'.chat-entry[data-id="'+CSS.escape(reply.id)+'"] .chat-text'
1055.5　动态状态 $('live-current').hidden　true
1055.35　动态状态 $('live-actions').hidden　true
1055.65　动态状态 $('live-body-history').hidden　true
1055.100　动态状态 $('thought-stream').hidden　true
1055.132　动态状态 $('work').hidden　true
1055.154　动态状态 $('startup').hidden　true
1055.179　动态状态 emergence.hidden　emergenceHidden
1056.82　动态状态 $('stop').hidden　stopHidden
1057.5　创建或交互 $('composer').classList.toggle　'first-input'
1080.127　创建或交互 document.body.classList.add　'awakened'
```

## connection.mjs

`核心/OS/Client/Desktop/ui/connection.mjs`

产品与共享层 · 原登记消费 ctrl.switch、ctrl.range、fb.inline-feedback、fb.save-result、fb.busy-control · 直接引用 settings-controller.mjs

```text
10.13　创建或交互 document.getElementById　id
23.2　动态状态 button.dataset.label　button.textContent
24.2　动态状态 button.dataset.saved　'saving'
25.2　创建或交互 button.setAttribute　'aria-busy'
27.2　动态状态 button.disabled　true
34.3　动态状态 button.disabled　false
35.3　动态状态 button.dataset.saved　String(ok)
115.14　创建或交互 document.querySelector　'.pool-chip[data-profile="'+CSS.escape(model.id)+'"] .pool-edit'
117.22　创建或交互 document.querySelectorAll　'[data-clear-source]'
121.4　动态状态 button.disabled　true
127.64　动态状态 button.disabled　false
129.3　动态状态 button.onclick　onClear
130.51　动态状态 button.onclick　null
132.22　创建或交互 document.querySelectorAll　'#onboarding .settings-save[data-save]'
134.3　创建或交互 button.addEventListener　'click'
149.16　动态状态 syncButton.onclick　async()=>{ if(syncButton.disabled)return; clearTimeout(syncReset);$('model-sync-summary').textContent=''; const revision=accoun…
153.3　动态状态 syncButton.disabled　true
154.3　创建或交互 syncButton.setAttribute　'aria-busy'
171.4　动态状态 syncButton.disabled　false
178.38　动态状态 host.dataset.busy　'true'
186.38　动态状态 host.dataset.busy　'true'
190.13　创建或交互 document.addEventListener　'focusin'
190.56　创建或交互 document.addEventListener　'pointerdown'
190.103　创建或交互 document.addEventListener　'keydown'
196.21　创建或交互 inPlaceGroup.querySelectorAll　'[role=radio]'
197.34　创建或交互 b.setAttribute　'aria-checked'
204.52　创建或交互 b.setAttribute　'aria-checked'
215.20　创建或交互 inPlaceGroup.querySelectorAll　'[role=radio]'
216.6　创建或交互 b.setAttribute　'aria-checked'
222.21　创建或交互 $('links-body').querySelectorAll　'input'
244.15　创建或交互 el　'div'
247.17　创建或交互 el　'button'
256.15　创建或交互 el　'input'
261.16　创建或交互 el　'input'
262.19　创建或交互 range.style.setProperty　'--fill'
263.4　创建或交互 range.addEventListener　'input'
265.4　创建或交互 range.addEventListener　'change'
265.42　创建或交互 exact.addEventListener　'change'
266.36　创建或交互 el　'button'
267.11　创建或交互 el　'div'
269.13　创建或交互 el　'output'
270.18　创建或交互 range.style.setProperty　'--fill'
272.3　创建或交互 range.addEventListener　'input'
272.83　动态状态 out.dataset.set　'true'
273.3　创建或交互 range.addEventListener　'change'
274.35　创建或交互 el　'button'
275.10　创建或交互 el　'div'
283.15　创建或交互 el　'input'
284.16　创建或交互 el　'button'
285.16　创建或交互 el　'input'
286.27　创建或交互 el　'span'
287.17　创建或交互 el　'div'
289.4　创建或交互 range.style.setProperty　'--fill'
292.4　创建或交互 number.setAttribute　'aria-label'
295.4　创建或交互 range.setAttribute　'aria-valuetext'
301.4　动态状态 editor.hidden　true
302.4　动态状态 number.hidden　false
310.3　动态状态 number.onclick　()=>{ if(busy)return; editor.value=editor.dataset.initial=value?compactLabel(value):'0'; number.hidden=true; editor.hidden=fals…
312.17　动态状态 editor.dataset.initial　value?compactLabel(value):'0'
313.4　动态状态 number.hidden　true
314.4　动态状态 editor.hidden　false
318.3　创建或交互 editor.addEventListener　'keydown'
320.81　动态状态 editor.hidden　true
320.100　动态状态 number.hidden　false
322.3　创建或交互 editor.addEventListener　'blur'
323.3　创建或交互 range.addEventListener　'input'
324.3　创建或交互 range.addEventListener　'change'
325.3　创建或交互 range.addEventListener　'keydown'
331.10　创建或交互 el　'div'
331.51　创建或交互 el　'span'
331.96　创建或交互 el　'div'
340.14　创建或交互 el　'div'
340.43　创建或交互 el　'span'
340.140　创建或交互 el　'div'
340.160　创建或交互 el　'small'
341.46　创建或交互 el　'div'
341.75　创建或交互 el　'span'
341.117　创建或交互 el　'span'
345.4　动态状态 select.disabled　busy
345.25　创建或交互 select.addEventListener　'change'
346.14　创建或交互 el　'label'
346.45　创建或交互 el　'span'
353.14　创建或交互 el　'div'
353.43　创建或交互 el　'span'
376.21　创建或交互 el　'div'
376.61　创建或交互 el　'span'
377.17　创建或交互 el　'div'
377.45　创建或交互 el　'span'
378.20　创建或交互 el　'div'
379.15　创建或交互 el　'span'
379.78　创建或交互 el　'span'
380.16　创建或交互 el　'button'
381.4　创建或交互 el　'span'
382.19　创建或交互 el　'div'
383.14　创建或交互 el　'div'
384.18　创建或交互 el　'div'
392.66　动态状态 saved.disabled　true
394.4　创建或交互 slotInner.replaceChildren　template
397.3　动态状态 toggle.onclick　()=>{ if(busy)return; clearTimeout(closeTimer);closeTimer=0; const open=toggle.getAttribute('aria-checked')!=='true'; controls.…
401.4　动态状态 controls.dataset.template　String(open)
402.4　创建或交互 toggle.setAttribute　'aria-checked'
406.5　动态状态 slot.hidden　false
406.23　动态状态 slot.inert　false
407.5　动态状态 slot.dataset.open　'false'
409.5　动态状态 slot.dataset.open　'true'
413.4　动态状态 slot.dataset.open　'false'
414.4　动态状态 slot.inert　true
418.18　创建或交互 document.body.classList.contains　'reduce-motion'
421.5　动态状态 slot.hidden　true
421.22　动态状态 slot.inert　false
421.39　创建或交互 slotInner.replaceChildren
427.4　创建或交互 slot.addEventListener　'transitionend'
431.16　创建或交互 el　'div'
433.10　创建或交互 el　'div'
434.18　创建或交互 el　'div'
440.17　动态状态 syncButton.hidden　!media.length
446.4　创建或交互 $('links-body').replaceChildren　el('p',{class:'link-pool-empty',text:view.models.length?'目前没有已启用的模型。':'目前模型为空，请登录或者添加API服务商。'})
446.36　创建或交互 el　'p'
449.3　创建或交互 $('links-body').replaceChildren　modelBox('Eyra 模型',mainSelect,main,'matrix')
466.2　创建或交互 window.addEventListener　'pagehide'
```

## copy-gesture.mjs

`核心/OS/Client/Desktop/ui/copy-gesture.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 conversation.mjs、history-selection.mjs、app.mjs、character-editor.mjs、image-library.mjs 等 6 处

```text
19.13　创建或交互 holder?.querySelector　'.notice-copy'
32.2　创建或交互 doc.addEventListener　'mousedown'
33.2　创建或交互 doc.addEventListener　'dblclick'
```

## current-work.mjs

`核心/OS/Client/Desktop/ui/current-work.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 chat-column.mjs、companion.mjs、conversation.mjs、program-agent-overlay.mjs、work-transcript.mjs

```text
42.32　动态状态 host.hidden　!groups.length
47.8　创建或交互 doc.createElement　'div'
47.33　动态状态 row.className　'turn-tool-round'
47.65　动态状态 row.dataset.round　group.key
53.3　创建或交互 row.toggleAttribute　'data-parallel'
56.21　创建或交互 doc.createElement　'span'
56.47　动态状态 label.className　'turn-tool-call'
59.37　动态状态 label.dataset.active　active
64.34　动态状态 row.dataset.active　active
70.39　创建或交互 doc.createElement　'details'
70.74　创建或交互 doc.createElement　'summary'
70.108　创建或交互 doc.createElement　'div'
70.138　创建或交互 doc.createElement　'div'
71.2　创建或交互 host.classList.add　'work-documents'
71.39　动态状态 host.hidden　true
75.114　创建或交互 list.replaceChildren
78.53　动态状态 details.hidden　!showPlan||!model?.steps.length
89.13　创建或交互 doc.createElement　'button'
89.62　动态状态 button.className　'quiet'
94.5　动态状态 button.dataset.reportId　h.id
94.34　动态状态 button.dataset.reportKey　h.key
95.22　动态状态 button.onclick　()=>openReport(button._handle)
104.3　动态状态 host.hidden　!visible||details.hidden&&!handles.length
```

## daily-conversation.mjs

`核心/OS/Client/Desktop/ui/daily-conversation.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
51.7　创建或交互 doc.querySelector　'dialog:modal'
60.44　创建或交互 doc.getElementById　'answer-stage'
86.15　创建或交互 doc.getElementById　'conversation'
91.29　创建或交互 chat.addEventListener　name
134.26　创建或交互 p.chat.querySelector　'.chat-entry.'+role+'[data-id="'+win.CSS.escape(id)+'"] .chat-text'
139.16　创建或交互 doc.getElementById　'voice'
140.46　创建或交互 doc.getElementById　'answer-stage'
153.36　创建或交互 target.addEventListener　name
```

## terminal-view.mjs

`核心/OS/Client/Desktop/ui/desktop/terminal-view.mjs`

产品与共享层 · 原清单未列入 · 直接引用 brief-projection.mjs、operation-terminal.mjs、stage.mjs、work-surface.mjs

```text
1.1　界面模块 terminal-view.mjs
```

## desktop-shell.css

`核心/OS/Client/Desktop/ui/desktop-shell.css`

产品与共享层 · 原登记实现 box.topbar-glass

```text
14.1　样式 body #link-view
15.1　样式 body #link-quiet
16.1　样式 body #link-quiet[hidden]
17.1　条件或定义 @keyframes quiet-in
17.23　样式 from
18.1　样式 body .link-connection
19.1　样式 body #link-view[data-link-state=quiet] .link-connection:not(:has(#link-error:not([hidden])))
20.1　样式 body #link-status
21.1　样式 body #link-status:empty
22.1　样式 body #link-error
23.1　样式 body #link-error[hidden]
24.1　样式 body .link-device
25.1　样式 body #link-view[data-link-state=live] .link-device
26.1　样式 body .link-device span
27.1　样式 body .link-device code
28.1　样式 body #link-details
29.1　样式 body #link-details:empty
30.1　样式 body #link-details .link-section
31.1　样式 body #link-details .link-section h3
32.1　样式 body #link-details .link-section ul
33.1　样式 body #link-details .link-section li
34.1　样式 body #link-details .link-section li strong
35.1　样式 body #link-details .link-section li span
36.1　样式 body #link-details .link-section p
40.1　样式 body,body.has-task-tabs
40.42　变量 --rail-width　0px
40.60　变量 --titlebar-height　56px
41.3　变量 --glass　rgba(18,21,28,.46)
41.31　变量 --glass-strong　rgba(18,21,28,.64)
41.66　变量 --glass-line　#ffffff14
41.90　变量 --glass-blur　blur(22px) saturate(140%)
42.3　变量 --wallpaper-text-edge　0 1px 2px rgb(7 12 26 / .85),0 0 1px rgb(7 12 26 / .85)
43.3　变量 --text　#e6e9f0
43.19　变量 --text-2　var(--ui-text-2,#d1d6df)
43.54　变量 --text-3　var(--ui-text-3,#b9c0cd)
43.89　变量 --ease　cubic-bezier(.2,.8,.2,1)
43.122　变量 --t1　160ms
43.134　变量 --t2　240ms
43.146　变量 --t3　360ms
43.158　变量 --eyra-size　104px
43.177　变量 --eyra-compact　52px
43.198　变量 --edge　28px
46.1　样式 body #status-anchor
47.1　样式 body .brand
48.1　样式 body #desktop-dock
49.1　样式 #desktop-dock #api-slot
50.1　样式 #desktop-dock #route-title
51.1　样式 body #desktop-dock button,body #desktop-dock #api-slot
53.1　样式 #desktop-dock button
54.1　样式 #desktop-dock .dock-label
55.1　样式 #desktop-dock button:is(:hover,:focus-visible)
57.1　样式 #desktop-dock #api-bubble.attention::after
58.1　样式 body #usage-anchor
59.1　样式 body #usage-anchor .usage-separator, body #usage-anchor > span:first-child
60.1　样式 body #usage-anchor > span
63.1　样式 body #usage-anchor .model-separator
64.1　样式 body #usage-anchor .model-separator[hidden]
65.1　样式 body #usage-anchor .model-display
66.1　样式 body #usage-anchor .model-display[hidden]
67.1　样式 body #status-anchor .window-controls
68.1　样式 body #view-heading,body #task-tabs
71.1　样式 body #view-surface,body #os-home
72.1　样式 body #view-content
73.1　样式 body #view-surface[hidden],body #os-home[hidden]
75.1　样式 body #os-home
76.1　样式 body[data-eyra-placement=compact] #os-home
79.1　条件或定义 @keyframes home-rise
79.24　样式 from
80.1　条件或定义 @keyframes pulse-dot
80.24　样式 50%
83.1　样式 body #screen
84.1　样式 body #screen #conversation
86.1　样式 body #screen #conversation #emergence
87.1　样式 body #screen .presence-header
88.1　样式 body :is(#eyra-trigger,.role-trigger)
89.1　样式 body :is(#eyra-trigger,.role-trigger):hover
90.1　样式 body :is(#eyra-trigger,.role-trigger):active
91.1　样式 body :is(#eyra-trigger,.role-trigger):focus-visible
92.1　样式 .eyra-home-firework
96.1　样式 .eyra-firework-origin
97.1　样式 .eyra-firework-wave
101.1　样式 .eyra-firework-spark
105.1　样式 body #screen :is(#presence,.role-instrument)
108.1　样式 body #eyra-name
109.1　样式 body #presence-label
110.1　样式 body #presence-label:empty
111.1　样式 body #presence-caption
112.1　样式 .presence-failure
112.21　变量 --caption-width　100%
112.43　变量 --caption-direction　column
113.1　样式 .task-failure-title
114.1　样式 .presence-failure .notice-text
115.1　样式 .task-failure-details
116.1　样式 .task-failure-details summary
117.1　样式 .task-failure-details pre
118.1　样式 .task-stopped-progress
119.1　样式 .interrupted-progress .markdown
122.1　样式 body #conversation-content
123.1　样式 body #conversation-content .latest-user-message
124.1　样式 body #conversation-content[hidden]
127.1　样式 body #screen #conversation :is(#answer-stage,.team-voice)
128.1　条件或定义 @starting-style
128.19　样式 body #screen #conversation :is(#answer-stage,.team-voice)
129.1　样式 body #screen #conversation :is(#answer-stage,.team-voice)[hidden]
130.1　样式 body #screen :is(#voice,.team-voice-text)
133.1　样式 body #screen :is(#voice,.team-voice-text) > :first-child
135.1　样式 body #screen :is(#voice,.team-voice-text) > p, body[data-os-appearance] #screen :is(#voice,.team-voice-text).markdown > p, body[data-os-appearance] #screen :is(#voice,.team-voice-text).markdown > p.cjk-p…
136.1　样式 body #live-details
139.1　样式 body #bottom-bar
140.1　样式 body #input-dock
141.1　样式 body #composer,body.composer-open #composer
142.1　样式 body #composer.focused
143.1　样式 body #composer[hidden]
144.1　条件或定义 @keyframes composer-in
144.26　样式 from
145.1　样式 body #message
146.1　样式 body #input-caret
147.1　样式 body #composer .composer-actions
148.1　样式 body #composer .composer-actions button:hover
149.1　样式 body #composer.has-text #send
151.1　样式 body #composer .composer-actions #stop
152.1　样式 body #composer .composer-actions #stop[hidden]
154.1　样式 body #composer:is(.has-text,:has(#composer-attachments:not([hidden]))) .composer-actions #stop
155.1　样式 body #composer:has(#stop:not([hidden])):not(.has-text):not(:has(#composer-attachments:not([hidden]))) #send
156.1　样式 body .send-recovery
157.1　样式 body .send-recovery[hidden]
158.1　样式 body .send-recovery textarea
159.1　样式 body .send-recovery :is(button,textarea,summary):focus-visible
160.1　样式 body .send-recovery-actions
161.1　样式 body .send-recovery summary
162.1　条件或定义 @starting-style
162.19　样式 body .send-recovery:not([hidden])
165.1　样式 body[data-eyra-placement=compact] #screen #conversation #emergence
166.1　样式 body[data-eyra-placement=compact][data-eyra-v=below] #screen #conversation #emergence
167.1　样式 body[data-eyra-placement=compact][data-eyra-h=right] #screen #conversation #emergence
168.1　样式 body[data-eyra-placement=compact][data-eyra-h=right][data-eyra-v=below] #screen #conversation #emergence
169.1　样式 body[data-eyra-dragging=true] #screen #conversation #emergence
170.1　样式 body[data-eyra-placement=compact] #screen .presence-header
171.1　样式 body[data-eyra-placement=compact][data-eyra-h=right] #screen .presence-header
172.1　样式 body[data-eyra-placement=compact] :is(#eyra-trigger,.role-trigger)
173.1　样式 body[data-eyra-dragging=true] :is(#eyra-trigger,.role-trigger)
175.1　样式 body[data-eyra-placement=compact] #presence-label
176.1　样式 body[data-eyra-placement=compact] #presence-label.absorbed
177.1　样式 body[data-eyra-placement=compact] #presence-caption
178.1　样式 body[data-eyra-placement=compact] #conversation-content
180.1　样式 body[data-eyra-placement=compact] #screen #conversation :is(#answer-stage,.team-voice)
181.1　样式 body[data-eyra-placement=compact][data-eyra-v=below] #screen #conversation :is(#answer-stage,.team-voice)
182.1　样式 body[data-eyra-placement=compact][data-eyra-h=right] #screen #conversation :is(#answer-stage,.team-voice)
183.1　样式 body[data-eyra-placement=compact][data-eyra-h=right][data-eyra-v=below] #screen #conversation :is(#answer-stage,.team-voice)
184.1　样式 body[data-eyra-placement=compact] #screen #conversation :is(#answer-stage,.team-voice)::after
185.1　样式 body[data-eyra-placement=compact] #screen #conversation :is(#answer-stage,.team-voice)[data-kind=final]::after
186.1　样式 body[data-eyra-placement=compact] #screen #conversation :is(#answer-stage,.team-voice)[data-kind=thinking]::after
187.1　样式 body[data-eyra-placement=compact] #screen :is(#voice,.team-voice-text)
188.1　样式 body[data-eyra-placement=compact] #screen #conversation :is(#answer-stage,.team-voice)[data-kind=progress] :is(#voice,.team-voice-text)
190.1　样式 body #screen #conversation :is(#answer-stage,.team-voice)[data-kind=thinking] :is(#voice,.team-voice-text)
192.1　样式 body[data-eyra-placement=compact] #bottom-bar
194.1　样式 body #activity-orbits
195.1　样式 body #dynamic-menu
196.1　样式 .activity-orbit
197.1　样式 .activity-orbit[hidden]
198.1　样式 body #plan-slot.activity-orbit
199.1　样式 body #plan-summary.orbit-summary
200.1　样式 .activity-orbit[data-retiring=true]
201.1　条件或定义 @keyframes orbit-in
201.23　样式 from
202.1　样式 .orbit-trigger
203.1　样式 .orbit-trigger:hover
204.1　样式 .orbit-trigger:focus-visible
205.1　样式 .orbit-trigger svg
206.1　样式 .orbit-trigger svg circle
208.1　样式 .orbit-trigger::before
209.1　样式 .activity-orbit[data-active=true] .orbit-trigger::after
210.1　条件或定义 @keyframes orbit-spin
210.25　样式 to
211.1　样式 .orbit-summary
212.1　样式 .orbit-summary:empty
213.1　样式 .activity-orbit:hover .orbit-summary
214.1　样式 .activity-orbit[data-complete=true] .orbit-summary
216.1　样式 .orbit-peek
217.1　样式 .activity-orbit:hover .orbit-peek,.activity-orbit:focus-within .orbit-peek
218.1　样式 body[data-view=plan-view] #plan-slot .orbit-peek
219.1　样式 .orbit-peek p
220.1　样式 .orbit-peek p[data-state=in_progress]
221.1　样式 .peek-head
222.1　样式 .peek-head strong
223.1　样式 .peek-head small
224.1　样式 .peek-hint
226.1　样式 body #view-content > #onboarding
227.1　样式 body #onboarding .onboard-header
228.1　样式 body #onboarding .onboard-header h1, body #onboarding #close-onboarding
229.1　样式 body #onboarding .settings-tabs
230.1　样式 body #onboarding .settings-tabs button
231.1　样式 body #onboarding .settings-tabs button:hover
232.1　样式 body #onboarding .settings-tabs button[aria-selected=true]
233.1　样式 body #onboarding .settings-tool-entry
234.1　样式 body #onboarding .settings-tool-entry[hidden]
235.1　样式 body #onboarding .settings-tool-entry > span
236.1　样式 body #onboarding .settings-tabs > :not(.settings-tool-entry) + .settings-tool-entry
237.1　样式 body #onboarding #settings-body
238.1　样式 body #onboarding .settings-intro
239.1　样式 body #onboarding label, body #connect-form > label, body #parameter-fields > label
240.1　样式 body #onboarding :is(input:not([type=checkbox]):not([type=color]):not([type=range]),select,textarea)
241.1　样式 body #onboarding textarea
242.1　样式 body #onboarding :is(input,select,textarea):hover:not(:disabled)
243.1　样式 body #onboarding :is(input,select,textarea):focus
244.1　样式 body #onboarding fieldset
245.1　样式 body #onboarding #connect-submit
246.1　样式 body #onboarding #connect-submit:hover:not(:disabled)
247.1　样式 body #onboarding :is(.secondary,.quiet):not(.settings-tabs button,.settings-actions button,.settings-head-actions button)
248.1　样式 body #onboarding :is(.secondary,.quiet):not(.settings-tabs button,.settings-actions button,.settings-head-actions button):hover:not(:disabled)
249.1　样式 body #onboarding [role=status]
250.1　条件或定义 @media (max-width:760px)
252.2　样式 body[data-desktop-page=settings] #view-content > #onboarding
253.2　样式 body #onboarding .settings-tabs
254.2　样式 body #onboarding .settings-tabs button
255.2　样式 body #onboarding .settings-tabs > :not(.settings-tool-entry) + .settings-tool-entry
256.2　样式 body #onboarding #settings-body
259.1　样式 body #panel-content
260.1　样式 body .history-surface
261.1　样式 body .history-status
262.1　样式 body .history-status::after
263.1　样式 body .history-status button
264.1　样式 body .history-status button:hover:not(:disabled)
265.1　样式 body .history-status button:disabled
266.1　样式 body .history-status small
267.1　样式 body .history-timeline
268.1　样式 body .history-entry
269.1　样式 body .history-entry time
271.1　样式 body .history-entry[data-kind=message]
272.1　样式 body .history-heading
273.1　样式 body .history-heading strong
274.1　样式 body .history-state
275.1　样式 body .history-message
276.1　样式 body .history-entry[data-author=user]
277.1　样式 body .history-entry[data-author=user] .history-heading strong
278.1　样式 body .history-entry[data-author=user] .history-message
280.1　样式 body :is(.thought-line,.tool-line)
281.1　样式 body :is(.thought-line,.tool-line)::-webkit-details-marker
282.1　样式 body :is(.thought-line,.tool-line):hover
283.1　样式 body :is(.thought-line,.tool-line) strong
284.1　样式 body .thought-preview
285.1　样式 body .history-thought[open] .thought-preview
286.1　样式 body .history-thought > .history-message
287.1　样式 body .tool-dot
288.1　样式 body .history-entry[data-state=completed] .tool-dot
289.1　样式 body .history-entry[data-state=running] .tool-dot
290.1　样式 body .history-entry[data-state=failed] .tool-dot
291.1　样式 body .tool-summary
292.1　样式 body .tool-state
293.1　样式 body .history-entry[data-state=failed] .tool-state
294.1　样式 body .history-receipt
295.1　样式 body .history-receipt small
296.1　样式 body .history-receipt small:first-child
297.1　样式 body .history-receipt pre
298.1　样式 body .receipt-pages
299.1　样式 body .more-disclosure > summary
301.1　样式 body .history-entry[data-kind=system]
302.1　样式 body .system-line
303.1　样式 body .system-line::before,body .system-line::after
304.1　样式 body .history-entry[data-kind=document]
305.1　样式 body .history-document
306.1　样式 body .history-document strong
307.1　样式 body .document-kind
309.1　样式 body #plan-content
310.1　样式 body #plan-content #task-plan
311.1　样式 .patch-omission
313.1　样式 body[data-desktop-page]:not([data-desktop-page=home]) #activity-orbits
314.1　样式 body #notice
315.1　样式 body:has(#bottom-bar:not([hidden])) #notice
315.47　变量 --caption-bottom　max(88px,calc(var(--composer-height,0px) + 40px),var(--caption-clearance,0px))
316.1　样式 body.reduce-motion
316.22　变量 --t1　0ms
316.32　变量 --t2　0ms
316.42　变量 --t3　0ms
317.1　样式 body.reduce-motion :is(#emergence,.orbit-peek,:is(#eyra-trigger,.role-trigger),.halo-edge,.tool-dot,.plan-dot,.activity-orbit,#link-quiet),body.reduce-motion :is(.orbit-trigger,:is(#eyra-trigger,.role-tr…
318.1　条件或定义 @media(prefers-reduced-motion:reduce)
318.41　样式 body
318.48　变量 --t1　0ms
318.58　变量 --t2　0ms
318.68　变量 --t3　0ms
318.80　样式 body :is(#emergence,.orbit-peek,:is(#eyra-trigger,.role-trigger),.halo-edge,.tool-dot,.plan-dot,.activity-orbit,#link-quiet),body :is(.orbit-trigger,:is(#eyra-trigger,.role-trigger))::after,body :is(#eyr…
319.1　条件或定义 @media(max-width:1100px)
319.28　样式 body #usage-anchor
319.61　样式 body #status-anchor
320.1　条件或定义 @media(max-width:1100px)
320.28　样式 body #usage-anchor .model-display
321.1　条件或定义 @media(max-width:700px)
321.27　样式 body
321.34　变量 --titlebar-height　60px
321.60　样式 body #status-anchor
321.111　样式 body #usage-anchor
321.143　样式 body #usage-anchor .model-display
321.198　样式 body #status-anchor .window-controls button
321.258　样式 body #view-content > #onboarding
321.319　样式 body #panel-content
322.1　条件或定义 @media(max-width:490px)
322.27　样式 body #usage-anchor .model-separator
322.81　样式 body #composer
325.1　样式 body #screen #conversation :is(#answer-stage,.team-voice)[data-kind=question] :is(#voice,.team-voice-text)
326.1　样式 body #screen #conversation :is(#answer-stage,.team-voice)[data-kind=question]::after
```

## desktop-shell.css

`核心/OS/Client/Desktop/ui/desktop-shell.css`

产品与共享层 · 原登记实现 box.topbar-glass

```text
327.1　样式 body:not([data-eyra-placement=compact]) #screen #conversation :is(#answer-stage,.team-voice)[data-kind=question]
328.1　样式 body[data-eyra-placement=compact] #screen #conversation :is(#answer-stage,.team-voice)[data-kind=question]
330.1　样式 body:has(#panel:not([hidden])) #screen #conversation :is(#answer-stage,.team-voice)[data-kind=question]
331.1　样式 body .human-request
332.1　样式 body .human-request > strong
333.1　样式 body .human-request > p
334.1　样式 body .human-request > p:empty
335.1　样式 body .human-request :is(select,textarea)
336.1　样式 body .human-request :is(select,textarea):focus
337.1　样式 body .human-request button[type=submit]
338.1　样式 body .human-request button[type=submit]:disabled
339.1　样式 body #panel-content > .human-request
342.1　样式 body #onboarding #settings-body :is(.connection-actions,.profile-actions,.prompt-actions,.appearance-actions)
345.1　样式 body #system-bubble
346.1　样式 body #system-bubble:hover, body #system-bubble[aria-expanded=true]
347.1　样式 body #system-bubble.unread::after
348.1　样式 body #system-popover
349.1　样式 body #system-alert-preview
350.3　变量 --caption-bottom　max(clamp(26px,5.5vh,68px),var(--caption-clearance,0px))
351.3　变量 --caption-events　auto
354.1　样式 body #system-alert-preview[hidden], body #system-alert-close
355.1　样式 body #system-alert-text
356.1　样式 body #system-alert-preview #system-alert-details
361.1　样式 body #system-popover .system-heading
362.1　样式 body #system-popover .system-heading .system-close
363.1　样式 body #system-popover .system-heading .system-close:hover
364.1　样式 body #system-popover .system-heading .system-close svg
365.1　样式 body #system-popover .system-count
366.1　样式 body #system-popover .system-clear
367.1　样式 body #system-popover .system-clear:hover:not(:disabled)
368.1　样式 body #system-popover .system-list
369.1　样式 body #system-popover .system-entry
370.1　样式 body #system-popover .system-entry:hover, body #system-popover .system-entry[open]
371.1　样式 body #system-popover summary
372.1　样式 body #system-popover summary::-webkit-details-marker
373.1　样式 body #system-popover summary::before, body #system-popover details[open] summary::before
374.1　样式 body #system-popover .system-sev-dot
375.1　样式 body #system-popover .system-entry:not(.unread) .system-sev-dot
376.1　样式 body #system-popover .system-title
377.1　样式 body #system-popover .system-entry:not(.unread) .system-title
378.1　样式 body #system-popover time
379.1　样式 body #system-popover .system-dismiss
380.1　样式 body #system-popover .system-entry:hover .system-dismiss
381.1　样式 body #system-popover .system-dismiss:hover
382.1　样式 body #system-popover .system-dismiss svg
383.1　样式 body #system-popover .system-detail-box
384.1　样式 body #system-popover .system-source
385.1　样式 body #system-popover .system-reason
386.1　样式 body #system-popover .system-content
387.1　样式 body #system-popover .system-content:empty
388.1　样式 body #system-popover .system-content :is(p,li)
389.1　样式 body #system-popover .system-actions
390.1　样式 body #system-popover .system-actions button
391.1　样式 body #system-popover .system-actions button:hover:not(:disabled)
392.1　样式 body #system-popover .system-load-status
395.1　样式 body .system-hover-card
403.1　样式 body .system-hover-card[hidden]
404.1　样式 body .system-hover-card .shc-head
405.1　样式 body .system-hover-card .shc-dot
406.1　样式 body .system-hover-card .shc-level
407.1　样式 body .system-hover-card .shc-source
408.1　样式 body .system-hover-card .shc-reason
409.1　样式 body .system-hover-card .shc-detail
416.1　样式 html
417.1　样式 body
417.8　变量 --eyra-ring　#e6e9f0d9
417.31　变量 --eyra-glow　#b9c8ff2e
420.1　样式 .space-background-surface
421.1　样式 .space-background-surface[hidden]
423.1　样式 body.has-space-background > .space-motion
424.1　样式 .space-motion > video
427.1　样式 .space-motion::after
429.2　变量 --film-mask　var(--space-veil,0)
432.1　样式 body:not(.has-space-background) > .space-motion
433.1　条件或定义 @media(prefers-reduced-motion:reduce)
433.40　样式 .space-motion
434.1　样式 body.has-space-background :is(#os-home,#view-surface,#view-content,#view-content > #onboarding,#link-view,#panel-content,#hub-view)
437.1　样式 body #status-anchor::before
438.1　样式 body #status-anchor > *
439.1　样式 body #desktop-dock
440.1　样式 body #usage-anchor
441.1　样式 body #system-slot
442.1　样式 body #system-slot[hidden]
445.1　样式 body #system-popover[hidden]
446.1　样式 body #system-popover .system-entry.leaving
449.1　样式 .recovered-sends
450.1　样式 .recovered-send
451.1　样式 .recovered-send-identity
452.1　样式 body .gv-composer, body #composer, body.composer-open #composer, body.panel-open.composer-open #composer
453.1　样式 body #composer.focused
454.1　样式 body :is(#composer,.gv-composer,.agent-sidebar .agent-conversation-composer)::after
455.1　样式 body :is(#composer,.gv-composer,.agent-sidebar .agent-conversation-composer):focus-within::after
456.1　样式 body #message
459.1　样式 body #message::placeholder
460.1　样式 body #composer .composer-actions
461.1　样式 body #composer .composer-actions button
462.1　样式 body #composer .composer-actions button:is(:hover,:focus-visible)
463.1　样式 body #composer .composer-actions svg
464.1　样式 body #composer #send
465.1　样式 body #composer.has-text #send, body #composer:has(#composer-attachments:not([hidden])) #send
466.1　样式 body #composer .composer-actions #stop
467.1　样式 body #composer .composer-actions #stop span
468.1　样式 body #composer .composer-actions #stop:hover
472.1　样式 body #composer .paste-review
473.1　样式 body #composer .paste-block
474.1　样式 body #composer .paste-block::after
475.1　样式 body #composer .paste-block:is(:hover,:focus-within)
476.1　样式 body #composer .paste-block[data-state=leaving]
477.1　样式 body #composer .paste-block details
478.1　样式 body #composer .paste-block details[open]
481.1　样式 body #composer .paste-block details[open] .paste-body
482.1　条件或定义 @keyframes paste-open
482.25　样式 from
483.1　样式 body #composer .paste-block summary
484.1　样式 body #composer .paste-block summary::-webkit-details-marker
485.1　样式 body #composer .paste-icon
486.1　样式 body #composer .paste-icon::before
487.1　样式 body #composer .paste-name
488.1　样式 body #composer .paste-meta
489.1　样式 body #composer .paste-meta::before
490.1　样式 body #composer .paste-first
491.1　样式 body #composer .paste-first:empty
492.1　样式 body #composer .paste-chevron
493.1　样式 body #composer .paste-block details[open] .paste-chevron
494.1　样式 body #composer .paste-body
495.1　样式 body #composer .paste-editor
496.1　样式 body #composer .paste-editor:focus
497.1　样式 body #composer .paste-edit-actions
498.1　样式 body #composer .paste-edit-hint
499.1　样式 body #composer .paste-edit-actions button
500.1　样式 body #composer .paste-lost
501.1　样式 body #composer .paste-block .paste-remove
502.1　样式 body #composer .paste-block .paste-remove::before, body #composer .paste-block .paste-remove::after
503.1　样式 body #composer .paste-block .paste-remove::after
504.1　样式 body #composer .paste-block .paste-remove:hover
505.1　样式 body #composer .paste-block .paste-remove:active
507.1　样式 body #composer #message
508.1　样式 body #composer .paste-ink
509.1　样式 body #composer .paste-ink .paste-token
510.1　样式 body #composer .paste-ink .paste-token[data-new]
511.1　样式 body #composer .paste-ink .paste-token[data-active]
513.1　样式 body #composer #composer-attachments
514.1　样式 body #composer .composer-attachment
515.1　样式 body #composer .composer-attachment:is(:hover,:focus-within)
516.1　样式 body #composer .composer-attachment .attachment-icon
517.1　样式 body #composer .composer-attachment .attachment-icon::before
518.1　样式 body #composer .composer-attachment[data-kind=image] .attachment-icon::before
519.1　样式 body #composer .composer-attachment .attachment-name
520.1　样式 body #composer .composer-attachment .attachment-meta
521.1　样式 body #composer .composer-attachment .attachment-meta
522.1　样式 body #composer .composer-attachment .attachment-remove
523.1　样式 body #composer .composer-attachment .attachment-remove::before, body #composer .composer-attachment .attachment-remove::after
524.1　样式 body #composer .composer-attachment .attachment-remove::after
525.1　样式 body #composer .composer-attachment .attachment-remove:hover
526.1　条件或定义 @keyframes paste-in
526.23　样式 from
527.1　条件或定义 @keyframes paste-out
527.24　样式 to
528.1　条件或定义 @keyframes paste-sheen
528.26　样式 to
529.1　条件或定义 @keyframes paste-token-in
529.29　样式 from
532.1　样式 body[data-eyra-placement=compact] #screen #conversation :is(#answer-stage,.team-voice)
533.1　样式 body #system-bubble:focus-visible
536.1　样式 body #control-view > .plugin-view-header
537.1　样式 body #control-view #control-surface
538.1　样式 body #control-state-box
539.1　样式 body #control-state-box[hidden]
540.1　样式 body #control-state-box .link-state-mark
541.1　样式 body #control-state-box[data-tone=error] .link-state-mark
542.1　样式 body #control-state-box #control-error
543.1　样式 body #control-state-box[data-tone=error] #control-error
544.1　样式 body #control-state-box #control-retry
545.1　样式 body #control-state-box #control-retry:hover:not(:disabled)
546.1　样式 body #control-state-box #control-retry:focus-visible
547.1　样式 body.reduce-motion #control-state-box, body.reduce-motion #control-state-box .link-state-mark
551.1　样式 body #composer #input-caret
552.1　样式 body #composer:not(:focus-within):has(#message:placeholder-shown) #input-caret
553.1　样式 body #composer #message:not(:focus)
554.1　条件或定义 @keyframes caret-idle
554.25　样式 50%
555.1　样式 body.reduce-motion #composer #input-caret
556.1　样式 body #message
559.1　样式 body #control-view #control-surface
560.1　样式 body.composer-open #control-view #control-surface
566.1　样式 body #bottom-bar #composer
569.1　样式 body #bottom-bar #composer:not([hidden]):focus-within
570.1　条件或定义 @starting-style
570.19　样式 body #bottom-bar #composer:not([hidden]):not(:focus-within)
571.1　样式 body #bottom-bar #composer[hidden]
573.1　样式 body #status-anchor
575.1　样式 body :is(#presence-avatar,.role-instrument-avatar)
579.1　样式 body #composer .composer-plus
580.1　样式 body #composer .composer-actions #add-attachment
581.1　样式 body #composer .composer-actions #add-attachment svg
582.1　样式 body #composer .composer-actions #add-attachment.menu-open
583.1　样式 body #composer .composer-actions #add-attachment.menu-open svg
585.1　样式 body #composer .composer-menu
586.1　样式 body #composer .composer-menu[hidden]
587.1　样式 body #composer .composer-actions .composer-menu .composer-menu-item
589.1　样式 body #composer .composer-menu[data-state=open] .composer-menu-item
591.1　样式 body #composer .composer-menu-icon
592.1　样式 body #composer .composer-menu-icon svg
593.1　样式 body #composer .composer-menu-label
594.1　样式 body #composer .composer-menu-item:is(:hover,:focus-visible)
595.1　样式 body #composer .composer-menu-item:is(:hover,:focus-visible) .composer-menu-icon
596.1　样式 body.reduce-motion #composer .composer-menu .composer-menu-item, body.reduce-motion #composer .composer-actions #add-attachment svg
597.1　条件或定义 @media (prefers-reduced-motion: reduce)
597.43　样式 body #composer .composer-menu .composer-menu-item, body #composer .composer-actions #add-attachment svg
599.1　样式 body[data-form=folded]:not([data-program-agent=true]) #bottom-bar #composer
600.1　样式 body[data-form=folded]
600.26　变量 --composer-lift　0px!important
602.1　样式 body #usage-anchor #model-display
605.1　样式 body.session-drawer-open #desktop-dock
606.1　条件或定义 @media(max-width:850px)
607.2　样式 body.session-drawer-open #desktop-dock
608.2　样式 body.session-drawer-open #desktop-dock button
609.2　样式 body.session-drawer-open #route-title
```

## desktop-shell.mjs

`核心/OS/Client/Desktop/ui/desktop-shell.mjs`

产品与共享层 · 原登记消费 ui.chat-stream · 直接引用 app.mjs

```text
22.19　创建或交互 ring.querySelector　'#presence'
24.19　创建或交互 instrument.querySelectorAll　'.halo-custom [stroke],.halo-edge'
28.14　创建或交互 doc.createElement　'span'
29.15　创建或交互 doc.createElement　'span'
30.2　动态状态 layer.className　'eyra-home-firework'
31.2　动态状态 origin.className　'eyra-firework-origin'
32.2　创建或交互 layer.setAttribute　'aria-hidden'
33.12　创建或交互 doc.getElementById　'status-anchor'
35.2　动态状态 layer.style.clipPath　 inset(${Math.max(0,top)}px 0 0 ${Math.max(0,left)}px)
41.15　创建或交互 doc.createElement　'i'
41.38　动态状态 piece.className　className
68.13　创建或交互 doc.getElementById　'desktop-dock'
74.15　创建或交互 doc.body.classList.contains　'module-dragging'
77.37　创建或交互 dock.querySelector　'[aria-current=page]'
82.15　创建或交互 doc.getElementById　'dock-sessions'
107.2　创建或交互 doc.addEventListener　'workspace-view-change'
108.2　创建或交互 dock.addEventListener　'module-order-ready'
109.2　创建或交互 dock.addEventListener　'focusin'
110.2　创建或交互 win.addEventListener　'pagehide'
116.15　创建或交互 doc.getElementById　id
120.54　动态状态 node.hidden　value
121.67　创建或交互 node.setAttribute　key
128.43　创建或交互 doc.body.classList.contains　'native-eyra-overlay'
139.3　创建或交互 doc.addEventListener　'workspace-view-before-change'
158.5　创建或交互 doc.body.classList.toggle　'desktop-away'
184.36　创建或交互 doc.querySelectorAll　'#conversation-content .chat-main,#conversation-content .chat-avatar,#conversation-content .role-ring,#answer-stage'
207.3　动态状态 homeButton.onclick　event=>{ const time=event.timeStamp; // Respect the native double-click even if opening Home delayed the second event. const pa…
223.3　创建或交互 win.addEventListener　'resize'
224.3　动态状态 $('api-bubble').onclick　openSettings
235.8　创建或交互 doc.querySelector　'dialog[open], [popover]:popover-open, #composer-menu:not([hidden]):not([data-state=closing])'
239.8　创建或交互 doc.body.classList.contains　'composer-open'
241.3　创建或交互 doc.addEventListener　'keydown'
241.47　创建或交互 doc.addEventListener　'workspace-view-change'
254.38　动态状态 homeButton.onclick　null
```

## document-template.mjs

`核心/OS/Client/Desktop/ui/document-template.mjs`

产品与共享层 · 原清单未列入 · 直接引用 reports.mjs

```text
63.522　标记 body
63.528　标记 main
63.556　标记 h1
63.607　标记 p
```

## draft-persistence.mjs

`核心/OS/Client/Desktop/ui/draft-persistence.mjs`

产品与共享层 · 原清单未列入 · 直接引用 conversation.mjs、app.mjs

```text
1.1　界面模块 draft-persistence.mjs
```

## embedded-pages.mjs

`核心/OS/Client/Desktop/ui/embedded-pages.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
28.78　创建或交互 doc.getElementById　'api-bubble'
29.24　创建或交互 doc.getElementById　'dock-hub'
```

## esc-stop.mjs

`核心/OS/Client/Desktop/ui/esc-stop.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
17.45　创建或交互 doc.getElementById　'stop'
19.13　创建或交互 doc.createElement　'div'
20.2　动态状态 hint.id　'esc-stop-hint'
20.26　动态状态 hint.className　'esc-stop-hint ui-transient'
20.70　创建或交互 hint.setAttribute　'role'
20.105　创建或交互 hint.setAttribute　'aria-live'
20.145　动态状态 hint.hidden　true
21.2　动态状态 hint.innerHTML　'<span class="esc-stop-text"></span>'
21.18　标记 span.esc-stop-text
24.13　创建或交互 hint.querySelector　'.esc-stop-text'
29.28　动态状态 hint.dataset.state　state
29.53　动态状态 hint.hidden　false
30.3　创建或交互 hint.classList.remove　'away'
37.3　动态状态 hint.dataset.state　'leaving'
37.32　创建或交互 hint.classList.add　'away'
38.45　动态状态 hint.hidden　true
38.62　创建或交互 hint.classList.remove　'away'
38.94　创建或交互 doc.body.classList.contains　'reduce-motion'
59.2　创建或交互 win.addEventListener　'keydown'
65.2　创建或交互 doc.addEventListener　'workspace-view-change'
66.2　创建或交互 doc.addEventListener　'visibilitychange'
67.2　创建或交互 win.addEventListener　'blur'
```

## exit-ask.mjs

`核心/OS/Client/Desktop/ui/exit-ask.mjs`

产品与共享层 · 原清单未列入 · 直接引用 module-container.mjs、app.mjs

```text
14.14　创建或交互 doc.getElementById　id
18.2　创建或交互 dialog.addEventListener　'close'
23.53　动态状态 button.disabled　true
26.47　动态状态 button.disabled　false
28.2　动态状态 $('exit-cancel').onclick　()=>void choose('cancel')
29.2　动态状态 $('exit-os').onclick　()=>void choose('os')
30.2　动态状态 $('exit-all').onclick　()=>void choose('all')
32.2　创建或交互 dialog.addEventListener　'cancel'
37.19　创建或交互 dialog.showModal
```

## experience.mjs

`核心/OS/Client/Desktop/ui/experience.mjs`

产品与共享层 · 原清单未列入 · 直接引用 views.mjs

```text
1.1　界面模块 experience.mjs
```

## extension-overflow.css

`核心/OS/Client/Desktop/ui/extension-overflow.css`

产品与共享层 · 原登记消费 token.glass

```text
11.1　样式 #extension-overflow
12.1　样式 #extension-overflow>button
13.1　样式 #extension-overflow>button:focus-visible
14.1　样式 #extension-overflow-list
15.1　样式 #extension-overflow-list button
16.1　样式 #extension-overflow-list button:hover,#extension-overflow-list button:focus-visible
17.1　样式 #extension-overflow-list [data-error=true]
```

## extension-rail.html

`核心/OS/Client/Desktop/ui/extension-rail.html`

产品与共享层 · 原清单未列入

```text
1.497　标记 body.extension-rail
1.526　标记 nav#extension-orbs　活跃 Agent 与扩展
```

## extension-rail.mjs

`核心/OS/Client/Desktop/ui/extension-rail.mjs`

产品与共享层 · 原清单未列入

```text
13.39　创建或交互 document.getElementById　'extension-orbs'
16.150　动态状态 node.dataset.error　'true'
18.15　创建或交互 document.createElement　'button'
18.69　动态状态 button.className　'extension-orb'
19.13　创建或交互 document.createElementNS　'svg'
19.74　创建或交互 ring.setAttribute　'viewBox'
19.115　创建或交互 ring.setAttribute　'aria-hidden'
20.69　创建或交互 document.createElementNS　'circle'
20.122　创建或交互 circle.setAttribute　'cx'
20.153　创建或交互 circle.setAttribute　'cy'
20.184　创建或交互 circle.setAttribute　'r'
20.237　创建或交互 circle.setAttribute　'class'
21.13　创建或交互 document.createElement　'span'
21.44　动态状态 text.className　'orb-glyph'
23.2　动态状态 button.onpointerdown　event=>{if(event.button!==0||!event.isPrimary)return;drag={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};butt…
24.2　动态状态 button.onpointermove　event=>{if(!drag||event.pointerId!==drag.id)return;if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>8)drag.moved=true;b…
24.149　创建或交互 button.classList.toggle　'dragging'
25.89　创建或交互 button.classList.remove　'dragging'
26.2　动态状态 button.onpointerup　end
26.25　动态状态 button.onpointercancel　end
27.2　动态状态 button.onclick　event=>{if(suppress){event.preventDefault();return;}run(api.open({key:button.dataset.key,toggle:true}),button);}
28.2　动态状态 button.oncontextmenu　event=>{event.preventDefault();run(api.detach({key:button.dataset.key}),button);}
29.2　动态状态 button.onkeydown　event=>{if(event.key==='Enter'&&event.shiftKey){event.preventDefault();run(api.detach({key:button.dataset.key}),button);}}
36.40　创建或交互 root.style.setProperty　'--orb-size'
36.94　创建或交互 root.style.setProperty　'--orb-gap'
36.146　创建或交互 root.style.setProperty　'--orb-rows'
36.195　创建或交互 root.style.setProperty　'--orb-padding'
36.255　动态状态 root.dataset.columns　String(layout.columns)
37.2　动态状态 root.dataset.side　value?.side||'left'
38.143　动态状态 b.dataset.key　row.key
38.165　动态状态 b.dataset.role　row.binding?.role||row.kind
38.208　动态状态 b.dataset.state　row.state
38.234　动态状态 b.dataset.phase　row.phase
38.260　动态状态 b.dataset.detached　String(row.window?.placement==='detached')
38.322　创建或交互 b.setAttribute　'aria-label'
38.444　创建或交互 b.setAttribute　'aria-expanded'
41.1　创建或交互 root.addEventListener　'keydown'
47.58　动态状态 document.body.dataset.visible　String(value.visible)
48.1　创建或交互 window.addEventListener　'beforeunload'
```

## extension.html

`核心/OS/Client/Desktop/ui/extension.html`

产品与共享层 · 原清单未列入

```text
4.1　标记 body.extension-surface
4.33　标记 header.extension-titlebar
4.68　标记 span.extension-mark
4.123　标记 strong#extension-title
4.163　标记 span#extension-position
4.200　标记 nav
4.205　标记 button#extension-home　回到 Eyra
4.262　标记 button#extension-placement
4.306　标记 button#extension-release　释放这个详情视图，实际任务继续运行
4.376　标记 button#extension-minimize　最小化
4.430　标记 button#extension-close　收起观察窗口
4.499　标记 main#extension-content
4.535　标记 p#extension-error　status
```

## extension.mjs

`核心/OS/Client/Desktop/ui/extension.mjs`

产品与共享层 · 原清单未列入

```text
16.40　创建或交互 document.getElementById　id
20.87　动态状态 $('extension-error').hidden　false
21.315　动态状态 document.body.dataset.role　value.binding?.role||'matrix'
26.45　动态状态 $('extension-error').hidden　true
36.53　创建或交互 document.createElement　'iframe'
36.127　动态状态 iframe.className　'extension-document'
36.224　创建或交互 content.replaceChildren　iframe
37.8　创建或交互 content.classList.add　'extension-markdown'
40.1　动态状态 $('extension-placement').onclick　()=>Promise.resolve(descriptor?.placement==='detached'?api.dock():api.detach()).then(checked).then(state).catch(failure)
41.1　动态状态 $('extension-home').onclick　()=>api.focusMain().then(checked).catch(failure)
42.1　动态状态 $('extension-close').onclick　()=>api.hide().catch(failure)
42.60　动态状态 $('extension-minimize').onclick　()=>api.minimizeWindow().catch(failure)
43.1　动态状态 $('extension-release').onclick　()=>api.release().then(checked).catch(failure)
44.1　创建或交互 document.addEventListener　'keydown'
45.104　动态状态 document.body.dataset.visible　String(visible)
46.1　创建或交互 window.addEventListener　'beforeunload'
```

## extensions.css

`核心/OS/Client/Desktop/ui/extensions.css`

产品与共享层 · 原清单未列入

```text
12.1　样式 :root
12.105　变量 --extension-tone　224,232,247
13.1　样式 *
13.25　样式 body.extension-surface
13.203　变量 --tone　224,232,247
14.1　样式 body.extension-surface>.extension-titlebar
14.60　样式 body.extension-surface>#extension-content
15.1　样式 body[data-role=project]
15.25　变量 --extension-tone　169,192,236
15.54　样式 body[data-role=execution]
15.80　变量 --extension-tone　178,222,200
16.1　样式 .extension-titlebar
17.1　样式 .extension-mark
17.104　样式 .extension-titlebar strong
17.162　样式 .extension-titlebar>span:last-of-type
18.1　样式 .extension-titlebar nav
18.109　样式 .extension-titlebar button
18.260　样式 .extension-titlebar button:hover
18.325　样式 .extension-titlebar button:focus-visible
19.1　样式 #extension-content
19.47　样式 .extension-surface #extension-content:has(.agent-conversation)
20.1　样式 .agent-conversation
20.163　样式 .agent-state
20.301　样式 .agent-state:before
21.1　样式 .agent-message
21.89　样式 .agent-speaker
21.133　样式 .agent-message-text p
21.170　样式 .agent-thought
21.295　样式 .agent-body
21.362　样式 .agent-body p
22.1　样式 .agent-work
22.120　样式 .agent-stage
22.272　样式 .agent-stage[hidden]
22.316　样式 .agent-stage .stage-pane
22.489　样式 .agent-stage .stage-head
22.610　样式 .agent-stage .stage-head svg
22.709　样式 .agent-stage .stage-state
22.752　样式 .agent-stage .stage-body
22.829　样式 .agent-stage .terminal-view
22.869　样式 .agent-empty
23.1　样式 .extension-markdown
23.93　样式 .extension-document
23.168　样式 #extension-content>.plan-page
23.215　样式 #extension-error
24.1　条件或定义 @media(max-width:620px)
24.25　样式 .extension-surface #extension-content:has(.agent-conversation)
24.172　样式 .agent-conversation
24.259　样式 .agent-state
24.291　样式 .extension-titlebar>span:last-of-type
25.1　样式 body.extension-rail
25.86　样式 #extension-orbs
25.102　变量 --orb-size　54px
25.118　变量 --orb-gap　12px
25.133　变量 --orb-padding　8px
26.1　样式 .extension-orb
26.16　变量 --tone　224,232,247
27.1　样式 .extension-orb[data-role=project]
27.35　变量 --tone　169,192,236
27.54　样式 .extension-orb[data-role=execution]
27.90　变量 --tone　178,222,200
27.109　样式 .extension-orb[data-role=plan]
27.140　变量 --tone　189,209,231
27.159　样式 .extension-orb[data-role=document]
27.194　变量 --tone　207,196,227
27.213　样式 .extension-orb svg
27.298　样式 .extension-orb circle
27.369　样式 .extension-orb .orb-edge
27.406　样式 .extension-orb .orb-flow
27.539　样式 .extension-orb .orb-heart
27.667　样式 .extension-orb[data-state=running] .orb-flow
27.736　样式 .extension-orb[data-state=running] .orb-heart
27.806　样式 .extension-orb:not([data-state=running]):not([data-state=queued]):not([data-state=waiting_user]) :is(.orb-flow,.orb-heart)
27.956　样式 .extension-orb[data-role=project] .orb-flow
27.1056　样式 .extension-orb[data-role=execution] .orb-flow
27.1131　样式 .extension-orb .orb-glyph
27.1229　样式 .extension-orb:hover
27.1291　样式 .extension-orb:focus-visible
27.1374　样式 .extension-orb[aria-expanded=true] .orb-edge
27.1446　样式 .extension-orb[data-detached=true]:after
27.1597　样式 .extension-orb.dragging
27.1642　样式 .extension-orb[data-error=true]
27.1674　变量 --tone　232,169,159
28.1　条件或定义 @keyframes orb-orbit
28.22　样式 to
28.51　条件或定义 @keyframes orb-heartbeat
28.76　样式 0%,58%,100%
28.120　样式 12%
28.158　样式 24%
28.194　样式 34%
29.1　样式 body[data-visible=false] *
29.66　条件或定义 @media(prefers-reduced-motion:reduce)
29.104　样式 *
31.1　样式 body.extension-rail
```

## failure-notice.mjs

`核心/OS/Client/Desktop/ui/failure-notice.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs、reports.mjs、app.mjs

```text
1.1　界面模块 failure-notice.mjs
```

## feedback.mjs

`核心/OS/Client/Desktop/ui/feedback.mjs`

产品与共享层 · 原登记实现 fb.inline-feedback · 直接引用 library-preview.mjs、account.mjs、app-shell.mjs、browser.mjs、connection.mjs 等 16 处

```text
35.42　创建或交互 el　'div'
36.16　创建或交互 el　'span'
38.17　创建或交互 el　'details'
38.70　创建或交互 el　'summary'
38.95　创建或交互 el　'pre'
46.41　动态状态 node.hidden　!text
48.26　创建或交互 node.classList.add　'ui-feedback'
49.2　创建或交互 node.replaceChildren　...(text?[feedbackContent(text)]:[])
59.33　创建或交互 doc?.getElementById　'composer'
64.3　创建或交互 node.style?.setProperty　'--caption-clearance'
65.3　创建或交互 node.toggleAttribute　'data-overflow'
71.2　创建或交互 win?.addEventListener　'resize'
72.2　创建或交互 doc?.addEventListener　'workspace-view-change'
73.2　创建或交互 doc?.addEventListener　'visibilitychange'
```

## fonts.css

`核心/OS/Client/Desktop/ui/fonts.css`

产品与共享层 · 原清单未列入 · 直接引用 browser-shell.css

```text
12.1　条件或定义 @font-face
19.1　条件或定义 @font-face
26.1　条件或定义 @font-face
33.1　条件或定义 @font-face
43.1　条件或定义 @font-face
51.1　条件或定义 @font-face
```

## forms.css

`核心/OS/Client/Desktop/ui/forms.css`

产品与共享层 · 原登记消费 token.glass

```text
19.1　样式 body
19.8　变量 --page-top　16px
19.25　变量 --rail-panel-r　calc(var(--rail-panel-right,84px) + var(--al-push,0px))
20.1　样式 body
20.8　变量 --eyra-avatar　80px
20.28　变量 --user-avatar　44px
20.48　变量 --eyra-ring-size　104px
20.72　变量 --chat-name　14px
20.90　变量 --chat-text　15px
20.108　变量 --chat-leading　1.8
20.128　变量 --chat-gap　26px
20.145　变量 --chat-top　64px
20.162　变量 --chat-left　80px
20.180　变量 --chat-right　80px
20.199　变量 --chat-max　780px
21.3　变量 --chat-axis　max(var(--eyra-avatar),var(--user-avatar))
21.59　变量 --chat-small-avatar　calc(var(--eyra-avatar) * .46)
22.3　变量 --glass-panel　rgba(13,15,21,.66)
22.37　变量 --glass-edge-1　inset 0 0 0 1px #ffffff14
25.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation
26.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation::-webkit-scrollbar
28.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation, body:is([data-form=chat],[data-form=work]) #screen #conversation :not(.chat-name)
31.1　样式 body :is(#conversation,.chat-viewport)
31.42　变量 --chat-safe-gap　calc(max(10px,var(--eyra-avatar) * .08,var(--user-avatar) * .10) + 8px + var(--chat-gap))
31.149　变量 --chat-axis　calc(max(var(--eyra-avatar),calc(var(--user-avatar) * 1.18)) + max(10px,var(--eyra-avatar) * .12))
32.1　样式 body:is([data-form=chat],[data-form=work]) #conversation-content
35.1　样式 body .chat-entry
36.1　样式 .chat-greeting-identity
38.1　样式 body .chat-entry.talk .chat-text
42.1　样式 body .chat-entry.eyra > :is(.role-ring,.chat-avatar,.chat-greeting-identity)
43.1　样式 body .chat-avatar
44.1　样式 body .chat-avatar img
46.1　样式 body .chat-avatar.eyra
47.1　样式 body .chat-avatar.eyra::before
48.1　样式 body .chat-avatar.eyra img
49.1　样式 body .chat-main
50.1　样式 body .chat-name
51.1　样式 body .chat-entry.user .chat-name
53.1　样式 body :is(.chat-entry,#emergence,.look-next,.look-state)
54.2　变量 --eyra-byline-gap　var(--eyra-identity-gap,16px)
55.2　变量 --user-byline-gap　var(--user-identity-gap,16px)
56.2　变量 --chat-byline-gap　var(--eyra-byline-gap)
58.1　样式 body .chat-entry
59.1　样式 body .chat-entry.user
60.1　样式 body .chat-entry.eyra .chat-main > .chat-name
61.1　样式 body .chat-entry.user .chat-main > .chat-name
62.1　样式 body .chat-text
63.1　样式 body .chat-text > :first-child
64.1　样式 body .chat-text > :last-child
65.1　样式 body .chat-entry.user .chat-text
66.1　样式 body[data-os-appearance] .chat-entry.user .chat-text.plain-cjk
67.1　样式 body .chat-attachments
68.1　样式 body .chat-file-labels
69.1　样式 .chat-file-name
71.1　样式 body .chat-entry.fresh.user > *
72.1　条件或定义 @keyframes chat-in
72.22　样式 from
75.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation #emergence
77.1　样式 body:is([data-form=chat],[data-form=work]) #screen .presence-header
78.1　样式 body:is([data-form=chat],[data-form=work]) #screen :is(#eyra-trigger,.role-trigger)
79.1　样式 body:is([data-form=chat],[data-form=work]) #screen :is(#presence-label,#live-current,#presence-glyphs,#live-actions,#live-details)
80.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation :is(#answer-stage,.team-voice)
81.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation :is(#answer-stage,.team-voice):not([data-kind=question])::after
83.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation :is(#answer-stage,.team-voice)[hidden]
85.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation #answer-stage
86.1　样式 body:is([data-form=chat],[data-form=work]) #screen :is(#voice,.team-voice-text)
88.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation :is(#answer-stage,.team-voice):is([data-kind=progress],[data-kind=final]) :is(#voice,.team-voice-text)
90.1　样式 body[data-os-appearance] :is(#screen :is(#voice,.team-voice-text).markdown,.chat-text) > p.cjk-paragraph
92.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation #eyra-name
94.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation :is(#answer-stage,.team-voice)[data-kind=thinking] :is(#voice,.team-voice-text)
94.173　变量 --thought-height　calc(var(--eyra-avatar) * .9 - 4px)
95.1　样式 body:is([data-form=chat],[data-form=work]) #screen :is(#presence-caption,#reconnect)
98.1　样式 body.reduce-motion :is(.chat-entry.fresh > *,.chat-entry.fresh .chat-main,.chat-entry.fresh .chat-avatar,:is(#eyra-trigger,.role-trigger).received,:is(#eyra-trigger,.role-trigger).received :is(#presence,…
101.1　样式 body .typing > :is(p,h1,h2,h3,h4,blockquote):last-child::after, body .typing > [data-content-schema="aieyra.content.quote/1"]:last-child > blockquote::after, body .typing > [data-content-schema="aieyra.c…
109.1　条件或定义 @keyframes type-glow
109.24　样式 50%
112.1　样式 body[data-form=work]
112.24　变量 --work-ring　var(--eyra-ring-size,104px)
112.65　变量 --work-top　64px
112.82　变量 --work-left　32px
112.100　变量 --work-rail　96px
117.1　样式 body[data-form=work]
117.24　变量 --team-card-width　clamp(220px,22vw,300px)
119.1　样式 body :is(#stage,.team-exec) .stage-pane
120.1　样式 body :is(#stage,.team-exec) .stage-pane.entering
121.1　样式 body :is(#stage,.team-exec)[data-mode=carousel] .stage-pane.entering
122.1　样式 body :is(#stage,.team-exec) .stage-pane.leaving
123.1　样式 body :is(#stage,.team-exec) .stage-head
124.1　样式 body :is(#stage,.team-exec) .stage-head svg:not(.halo):not(.halo-custom)
125.1　样式 body :is(#stage,.team-exec) .stage-title
126.1　样式 body :is(#stage,.team-exec) .stage-state
127.1　样式 body :is(#stage,.team-exec) .stage-state::before
128.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=running] .stage-state::before
129.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=failed] .stage-state
130.1　样式 body :is(#stage,.team-exec) .stage-pane[data-state=failed] .stage-state::before
131.1　条件或定义 @keyframes stage-pulse
131.26　样式 50%
132.1　样式 body :is(#stage,.team-exec) .stage-body
133.1　样式 body :is(#stage,.team-exec) .stage-empty, body :is(#stage,.team-exec) .stage-error
134.1　样式 body :is(#stage,.team-exec) .stage-error
136.1　样式 body :is(#stage,.team-exec) .desktop-terminal-view
137.1　样式 body :is(#stage,.team-exec) .desktop-terminal-view .terminal-view-toolbar
138.1　样式 body :is(#stage,.team-exec) .desktop-terminal-view .terminal-view-state
139.1　样式 body :is(#stage,.team-exec) .desktop-terminal-view .terminal-view-follow
140.1　样式 body :is(#stage,.team-exec) .desktop-terminal-view .terminal-view-screen .xterm-viewport
141.1　样式 body :is(#stage,.team-exec) .desktop-terminal-view .terminal-view-empty
144.1　样式 body :is(#stage,.team-exec) .other-args
145.1　样式 body :is(#stage,.team-exec) .other-outcome
146.1　样式 body :is(#stage,.team-exec) .other-outcome
149.1　样式 body #activity-orbits #plan-slot
151.1　样式 body #activity-orbits
152.1　样式 body #dynamic-menu .orbit-trigger
153.1　样式 body #dynamic-menu .activity-orbit
154.1　样式 body #dynamic-menu .orbit-summary
155.1　样式 body #dynamic-menu .activity-orbit:is(:hover,:focus-within) .orbit-summary
156.1　样式 body #status-rail
157.1　样式 body[data-form=work] #status-rail
158.1　样式 body:not([data-desktop-page=home]) #status-rail
159.1　样式 body #status-rail > *
160.1　样式 body #status-rail [hidden]
162.1　样式 body #status-rail[data-compact=true]
163.1　样式 body #status-rail[data-compact=true] > :is(.rail-orb,.sub-orb,.diary-orb)
164.1　样式 body #status-rail[data-compact=true] :is(.plan-pill,.sub-card,.diary-pill)
165.1　样式 body #status-rail[data-compact=true] > :is(.rail-orb,.sub-orb,.diary-orb):not(:hover):not(:focus-within) :is(.plan-pill,.sub-card,.diary-pill)
166.1　样式 body #status-rail[data-compact=true] > :is(.rail-orb,.sub-orb,.diary-orb):is(:hover,:focus-within) :is(.plan-pill,.sub-card,.diary-pill)
167.1　样式 body #status-rail[data-compact=true] .sub-card
168.1　样式 body #status-rail[data-compact=true] .sub-steps
169.1　样式 body .rail-orb
170.1　样式 body .plan-ball
171.1　样式 body .plan-ball:hover
172.1　样式 body .plan-ball:focus-visible
173.1　样式 body .plan-ring
174.1　样式 body .plan-track
175.1　样式 body .plan-arc
176.1　样式 body .plan-glyph
177.1　样式 body .plan-glyph circle
179.1　样式 body .rail-orb[data-active=true] .plan-glyph path
180.1　样式 body .rail-orb[data-active=true] .plan-glyph .l2
181.1　样式 body .rail-orb[data-active=true] .plan-glyph .l3
182.1　条件或定义 @keyframes plan-scan
182.24　样式 0%,60%,100%
182.53　样式 22%
183.1　样式 body .rail-orb[data-complete=true] .plan-arc
185.1　样式 body .plan-pill
186.1　样式 body .rail-orb[data-pill=hover]:not(:hover):not(:focus-within) .plan-pill, body[data-form=chat] .rail-orb[data-crowded=true]:not(:hover):not(:focus-within) .plan-pill
187.1　样式 body .plan-track-text
188.1　样式 body .plan-line
189.1　样式 body .plan-line.in
190.1　样式 body .plan-line.out
191.1　样式 body .plan-pill small
192.1　样式 body #status-rail #plan-orb[data-feedback=true] .plan-pill
193.1　样式 body #status-rail #plan-orb[data-feedback=true][data-feedback-inline=false] .plan-pill, body #status-rail[data-compact=true] #plan-orb[data-feedback=true] .plan-pill
195.1　样式 body #status-rail #plan-orb[data-feedback=true] .plan-pill small:empty
197.1　样式 body .plan-ball::after
198.1　样式 body .rail-orb.pop .plan-ball
199.1　样式 body .rail-orb.pop .plan-ball::after
200.1　条件或定义 @keyframes plan-pop
200.23　样式 0%
200.39　样式 34%
200.58　样式 100%
201.1　条件或定义 @keyframes plan-ripple
201.26　样式 0%
201.74　样式 100%
202.1　样式 body .plan-sparks
203.1　样式 body .plan-sparks i
204.1　样式 body .plan-sparks i:nth-child(1)
204.36　变量 --a　0deg
204.48　样式 body .plan-sparks i:nth-child(2)
204.83　变量 --a　60deg
204.96　样式 body .plan-sparks i:nth-child(3)
204.131　变量 --a　120deg
205.1　样式 body .plan-sparks i:nth-child(4)
205.36　变量 --a　180deg
205.50　样式 body .plan-sparks i:nth-child(5)
205.85　变量 --a　240deg
205.99　样式 body .plan-sparks i:nth-child(6)
205.134　变量 --a　300deg
206.1　样式 body .rail-orb.pop .plan-sparks i
207.1　条件或定义 @keyframes plan-spark
207.25　样式 0%
207.98　样式 100%
209.1　样式 body #plan-pop
209.18　变量 --plan-top　clamp(calc(var(--titlebar-height,56px) + 12px),28vh,calc(var(--titlebar-height,56px) + 70px))
210.1　样式 body[data-form=work] #plan-pop
210.34　变量 --plan-top　clamp(calc(var(--titlebar-height,56px) + 12px),28vh,calc(var(--work-top,64px) + 56px))
212.1　条件或定义 @media (width > 560px)
213.2　样式 body #status-rail ~ #diary-pop
215.1　条件或定义 @starting-style
215.19　样式 body #plan-pop
216.1　样式 body #plan-pop[hidden]
217.1　样式 body #plan-pop .plan-head h2
218.1　样式 body #plan-pop .plan-meter
219.1　样式 body #plan-pop .plan-meter span
220.1　样式 body #plan-pop .plan-progress-text
221.1　样式 body #plan-pop .plan-phase h3
222.1　样式 body #plan-pop .plan-steps
223.1　样式 body #plan-pop .plan-step
224.1　样式 body #plan-pop .plan-dot
225.1　样式 body #plan-pop .plan-step[data-state=completed] .plan-dot
226.1　样式 body #plan-pop .plan-step[data-state=in_progress] .plan-dot
227.1　样式 body #plan-pop .plan-step-body
228.1　样式 body #plan-pop .plan-step-body strong
229.1　样式 body #plan-pop .plan-step[data-state=completed] .plan-step-body strong
230.1　样式 body #plan-pop .plan-step[data-state=pending] .plan-step-body strong
231.1　样式 body #plan-pop .plan-step-body small
232.1　样式 body #plan-pop .plan-result
233.1　样式 body #plan-pop .plan-feedback
236.1　样式 body[data-form=folded]
236.26　变量 --fold-ring　clamp(64px,var(--eyra-ring-size,104px),144px)
236.85　变量 --fold-left　32px
236.103　变量 --fold-bottom　32px
237.1　样式 body[data-form=folded][data-eyra-placement] #screen #conversation #emergence
238.1　样式 body[data-form=folded] #screen .presence-header
240.1　样式 body[data-form=folded][data-eyra-placement] #screen :is(#eyra-trigger,.role-trigger)
241.1　样式 body[data-form=folded] #screen :is(#presence-label,#live-current,#presence-glyphs,#live-actions,#live-details)
242.1　样式 body[data-form=folded][data-eyra-placement] #screen #conversation :is(#answer-stage,.team-voice)
243.1　样式 body[data-form=folded] #screen #conversation :is(#answer-stage,.team-voice)::-webkit-scrollbar
244.1　样式 body[data-form=folded] #screen #conversation :is(#answer-stage,.team-voice)::before, body[data-form=folded] #screen #conversation :is(#answer-stage,.team-voice):not([data-kind=question])::after
245.1　样式 body[data-form=folded] #screen :is(#voice,.team-voice-text)
246.1　样式 body[data-form=folded] #screen :is(#voice,.team-voice-text) > *
247.1　样式 body[data-form=folded] #screen :is(#voice,.team-voice-text) > :last-child
248.1　样式 body[data-form=folded] #screen :is(#presence-caption,#reconnect)
250.1　样式 body[data-form=folded][data-eyra-placement] #screen #conversation #emergence:has(#presence-caption:not([hidden]))
251.1　样式 body[data-view=onboarding][data-form=folded][data-eyra-placement] #screen #conversation #emergence:has(#presence-caption:not([hidden]))
252.1　样式 body[data-form=folded] #screen #presence-caption
253.1　样式 body[data-form=folded] #screen #reconnect
255.1　样式 body #control-view #control-surface
256.1　样式 body.composer-open #control-view #control-surface
257.1　样式 body.native-eyra-overlay:not(.composer-open) #control-view #control-surface
259.1　样式 body.native-eyra-overlay #control-view #control-surface
262.1　样式 body #panel-content
263.1　样式 body #panel-content::-webkit-scrollbar
264.1　样式 body .hx
265.2　变量 --hx-eyra　46px
265.18　变量 --hx-user　34px
266.2　变量 --chat-axis　46px
266.20　变量 --chat-byline-gap　12px
267.2　变量 --chat-name　13.5px
267.22　变量 --chat-name-user　13.5px
270.1　样式 body .hx .chat-entry
279.1　样式 body .hx .chat-entry.user
283.1　样式 body .hx .chat-entry:hover
287.1　样式 body .hx .chat-avatar
288.1　样式 body .hx .chat-avatar.eyra
289.1　样式 body .hx .role-ring
290.1　样式 body .hx .role-ring .role-face
291.1　样式 body .hx .chat-entry .chat-main, body .hx .chat-entry.eyra .chat-main
293.1　样式 body .hx-list
294.1　样式 body .hx-entry .chat-name
295.1　样式 body .hx-entry .chat-name>span
296.1　样式 body .hx-entry.user .chat-name>span
297.1　样式 body .hx-entry .chat-name>time
298.1　样式 body .hx-entry .chat-name time, body .hx-step time
299.1　样式 body .hx-entry:hover .chat-name time, body .hx-step:hover time
300.1　样式 body .hx-state, body .hx-step-state
301.1　样式 body .hx-day
302.1　样式 body .hx-top
303.1　样式 body .hx-top[hidden]
305.1　样式 body .hx-process
306.1　样式 body .hx-process > summary, body .hx-step-line
307.1　样式 body .hx-process > summary::-webkit-details-marker, body .hx-step-line::-webkit-details-marker, body .hx-more::-webkit-details-marker
308.1　样式 body .hx-process > summary strong, body .hx-step-line strong
309.1　样式 body .hx-step-text
310.1　样式 body .hx-dot
311.1　样式 body .hx-process[data-state=running] > summary .hx-dot, body .hx-step[data-state=running] .hx-dot
312.1　样式 body .hx-process[data-state=failed] > summary .hx-dot, body .hx-step[data-state=failed] .hx-dot
313.1　样式 body .hx-process > summary:hover, body .hx-step-line:hover
314.1　样式 body .hx-steps
315.1　样式 body .hx-step time
316.1　样式 body .hx-thought
318.1　样式 body .hx-latest
319.1　条件或定义 @starting-style
319.19　样式 body .hx-latest
320.1　样式 body .hx-latest[hidden]
321.1　样式 body .hx-latest svg
327.1　样式 body[data-form=folded] #onboarding #settings-body, body[data-form=folded] #panel-content, body[data-form=folded] #document-content
328.1　样式 body.panel-open[data-form=folded] #screen #conversation :is(#answer-stage,.team-voice)
333.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation
335.1　样式 body .chat-entry .chat-main
336.1　样式 body .chat-entry.eyra .chat-main
337.1　样式 body .hx .chat-entry .chat-main, body .hx .chat-entry.eyra .chat-main
339.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation :is(#answer-stage,.team-voice)
340.1　样式 body .chat-entry.fresh.eyra .chat-main
342.1　样式 body .chat-entry.fresh.eyra .chat-avatar
343.1　样式 body :is(#presence-avatar,.role-instrument-avatar)
344.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation
345.1　样式 body.reduce-motion:is([data-form=chat],[data-form=work]) #screen #conversation
348.1　样式 body #status-rail[data-compact=true] > :not(:hover):not(:focus-within) :is(.plan-pill,.sub-card,.diary-pill), body #status-rail [data-crowded=true]:not(:hover):not(:focus-within) :is(.plan-pill,.sub-card…
357.1　样式 body[data-form=folded][data-eyra-placement] #screen #conversation :is(#answer-stage,.team-voice)
358.1　样式 body[data-form=folded] #screen :is(#voice,.team-voice-text)
359.1　样式 body .plan-pill
360.1　样式 body #plan-pop
362.1　样式 body .rail-orb.done :is(.plan-line:not(.out),.plan-arc)
363.1　条件或定义 @keyframes plan-done
363.24　样式 0%
363.42　样式 12%
363.63　样式 24%
363.82　样式 33%
363.102　样式 41%
363.121　样式 47%
```

## forms.css

`核心/OS/Client/Desktop/ui/forms.css`

产品与共享层 · 原登记消费 token.glass

```text
363.142　样式 53%
363.161　样式 60%
363.182　样式 68%
363.201　样式 79%
363.221　样式 100%
364.1　样式 body.reduce-motion .rail-orb.done :is(.plan-line,.plan-arc)
367.1　样式 body #strip-hide
368.1　样式 body[data-form=folded] #strip-hide:not([hidden])
369.1　样式 body[data-form=folded] .presence-header:hover #strip-hide:not([hidden]), body[data-form=folded] #strip-hide:not([hidden]):focus-visible
370.1　样式 body #strip-hide svg
371.1　样式 body #strip-hide .strip-show-icon, body.strip-dismissed #strip-hide .strip-hide-icon
372.1　样式 body.strip-dismissed #strip-hide .strip-show-icon
373.1　样式 body.strip-dismissed[data-form=folded] #screen #conversation :is(:is(#answer-stage,.team-voice))
380.1　样式 body #document-viewer
380.25　变量 --doc-measure　780px
380.46　变量 --doc-gutter　max(clamp(22px,5vw,60px),calc((100% - var(--doc-measure)) / 2))
380.124　变量 --doc-right-room　0px
381.1　样式 body #document-viewer[data-kind=usage]
381.42　变量 --doc-measure　960px
382.1　样式 body #document-viewer .document-header
383.1　样式 body #document-viewer .document-heading
384.1　样式 body #document-viewer .document-heading .usage-range-tabs
385.1　样式 body #document-viewer .document-heading .usage-range-tabs[hidden]
386.1　样式 body #document-viewer .document-heading .usage-range-tabs button
387.1　样式 body #document-viewer .document-heading .usage-range-tabs button:hover
388.1　样式 body #document-viewer .document-heading .usage-range-tabs button[aria-selected=true]
389.1　样式 body #document-viewer #document-meta
390.1　样式 body #document-viewer .document-header h2
391.1　样式 body #document-content
392.1　样式 body #document-content::-webkit-scrollbar
393.1　样式 body #document-content > :first-child
394.1　样式 body #document-content :is(h1,h2,h3,h4)
395.1　样式 body #document-content h1
395.47　样式 body #document-content h2
395.93　样式 body #document-content h3
395.139　样式 body #document-content h4
396.1　样式 body #document-content p
397.1　样式 body #document-content :is(ul,ol)
398.1　样式 body #document-content li
399.1　样式 body #document-content li::marker
400.1　样式 body #document-content pre
401.1　样式 body #document-content :not(pre) > code
402.1　样式 body #document-content blockquote
403.1　样式 body #document-content a
404.1　样式 body #document-content hr
405.1　样式 body #document-content table
406.1　样式 body #document-content :is(td,th)
407.1　样式 body #document-content th
409.1　样式 body #document-content .usage-page
410.1　样式 body #document-content .usage-tiles
411.1　样式 body #document-content .usage-tile
412.1　样式 body #document-content .usage-tile small
413.1　样式 body #document-content .usage-tile b
414.1　样式 body #document-content .usage-sub
415.1　样式 body #document-content .usage-meter
416.1　样式 body #document-content .usage-meter i
417.1　样式 body #document-content .usage-section
418.1　样式 body #document-content .usage-section h3
419.1　样式 body #document-content .usage-head
420.1　样式 body #document-content .usage-head h3
421.1　样式 body #document-content .usage-legend
422.1　样式 body #document-content .usage-legend span
423.1　样式 body #document-content .usage-legend i
424.1　样式 body #document-content .usage-plot
425.1　样式 body #document-content .usage-axis
426.1　样式 body #document-content .usage-axis span
427.1　样式 body #document-content .usage-bars
428.1　样式 body #document-content .usage-bar
429.1　样式 body #document-content .usage-bar:hover, body #document-content .usage-bar.active
430.1　样式 body #document-content .usage-bar i
431.1　样式 body #document-content .usage-bar i:first-child
432.1　样式 body #document-content .usage-edge
433.1　样式 body #document-content .usage-follow-tip
434.1　样式 body #document-content .usage-follow-tip
435.1　样式 body #document-content .usage-follow-tip strong
436.1　样式 body #document-content .usage-follow-tip b
437.1　样式 body #document-content .usage-follow-tip[hidden]
438.1　样式 body #document-content .usage-follow-tip strong
439.1　样式 body #document-content .usage-follow-tip span
440.1　样式 body #document-content .usage-scroll
441.1　样式 body #document-content .usage-table
442.1　样式 body #document-content .usage-table th
443.1　样式 body #document-content .usage-table td
444.1　样式 body #document-content .usage-table td:first-child
445.1　样式 body #document-content .usage-table .num
446.1　样式 body #document-content .usage-more > summary
447.1　样式 body #document-content .usage-more > summary:hover
448.1　样式 body #document-content .usage-more .usage-section
449.1　样式 body #document-content .usage-more h3:empty
450.1　样式 body #document-content .usage-notes
451.1　样式 body #document-content .usage-note
453.1　条件或定义 @media (max-width:600px)
454.3　样式 body #document-viewer, body #document-viewer[data-report-entry]
454.69　变量 --doc-left-room　12px
454.91　变量 --doc-right-room　12px
454.114　变量 --doc-gutter　12px
455.3　样式 body #document-viewer .document-header
456.3　样式 body #document-viewer .document-header h2
460.1　样式 body #exit-ask
461.1　样式 body #exit-ask::backdrop
462.1　样式 body #exit-ask h2
463.1　样式 body #exit-ask p
464.1　样式 body #exit-ask .exit-actions
465.1　样式 body #exit-ask button
466.1　样式 body #exit-ask button:hover:not(:disabled)
467.1　样式 body #exit-ask button.quiet
468.1　样式 body #exit-ask button.primary
469.1　样式 body #exit-ask button.primary:hover:not(:disabled)
470.1　条件或定义 @media (max-width:480px), (max-height:280px)
471.3　样式 body #exit-ask
472.3　样式 body #exit-ask h2
473.3　样式 body #exit-ask p
474.3　样式 body #exit-ask .exit-actions
475.3　样式 body #exit-ask .exit-actions button
481.1　条件或定义 @media (max-height:560px)
482.3　样式 body[data-form=folded]
482.28　变量 --fold-ring　64px
483.3　样式 body[data-form=folded][data-eyra-placement] #screen .presence-header
484.3　样式 body[data-form=folded][data-eyra-placement=compact] #bottom-bar
486.3　样式 body.composer-open[data-form=folded] #screen #conversation :is(:is(#answer-stage,.team-voice))
488.1　条件或定义 @media (max-height:480px)
489.2　样式 body[data-form=work]
489.25　变量 --work-ring　min(var(--eyra-ring-size,104px),52px)
489.76　变量 --work-top　calc(var(--titlebar-height,56px) + 8px)
493.1　条件或定义 @media (min-width:761px)
493.28　样式 body[data-form=folded] #onboarding .settings-tabs
496.1　样式 body .chat-artifacts
497.1　样式 body .artifact-chip
498.1　样式 body .artifact-chip:hover, body .artifact-chip:focus-within
499.1　样式 body .artifact-chip button
500.1　样式 body .artifact-chip .artifact-open
501.1　样式 body .artifact-chip svg
502.1　样式 body .artifact-chip .artifact-open svg
503.1　样式 body .artifact-chip .artifact-name
504.1　样式 body .artifact-chip .artifact-reveal
505.1　样式 body .artifact-chip:hover .artifact-reveal, body .artifact-chip:focus-within .artifact-reveal
506.1　样式 body .artifact-chip .artifact-reveal:hover
507.1　样式 body .artifact-chip.missing
508.1　样式 body .chat-artifacts[hidden]
510.1　样式 body #voice-artifacts:not([hidden])
511.1　样式 body[data-form=folded] #voice-artifacts
512.1　条件或定义 @keyframes artifacts-in
512.27　样式 from
512.74　样式 to
515.1　样式 body .report-ball .report-count
516.1　样式 body .report-ball .report-count:empty
517.1　样式 body .report-orb[data-unread=true] .report-ball
519.1　样式 body:is([data-view=document-viewer],[data-scoped-report-open=true]) #status-rail
520.1　样式 body:is([data-view=document-viewer],[data-scoped-report-open=true]) #status-rail > :not(#report-orb)
522.1　样式 body #document-viewer[data-report-entry]
522.44　变量 --doc-right-room　calc(var(--rail-panel-right,84px) + 4px)
525.1　样式 body:is([data-view=document-viewer],[data-scoped-report-open=true]) #report-orb .plan-pill
526.1　样式 body #report-pop
527.1　条件或定义 @starting-style
527.19　样式 body #report-pop
528.1　样式 body #report-pop[hidden]
529.1　样式 body #report-pop .plan-head h2
530.1　样式 body #report-pop .plan-progress-text
531.1　样式 body #report-pop .report-list
532.1　样式 body #report-pop .report-item
533.1　样式 body #report-pop .report-item:hover, body #report-pop .report-item:focus-visible
534.1　样式 body #report-pop .report-item[data-state=open]
535.1　样式 body #report-pop .report-format
536.1　样式 body #report-pop .report-item strong
537.1　样式 body #report-pop .report-item small
538.1　条件或定义 @media(max-width:560px)
539.2　样式 body #plan-pop, body #report-pop
540.2　样式 body #report-pop .report-item
542.1　条件或定义 @media(max-height:160px)
543.2　样式 body #plan-pop, body #report-pop
546.1　样式 body[data-form=folded] #document-viewer #document-content
549.1　样式 body[data-form=work]
549.24　变量 --work-split　50vw
550.1　样式 body[data-form=work][data-eyra-placement=work] #bottom-bar
552.1　条件或定义 @media (max-width:900px)
553.2　样式 body[data-form=work]
553.25　变量 --work-split　100vw
554.2　样式 body[data-form=work][data-eyra-placement=work] #bottom-bar
559.1　样式 body[data-form=work] #screen #conversation
560.1　样式 body[data-form=work] .chat-entry.progress .chat-text
561.1　条件或定义 @media (max-width:900px)
561.28　样式 body[data-form=work] #screen #conversation
565.1　样式 body .chat-avatar.eyra::before
571.1　样式 body[data-form=work] #status-rail > :is(.rail-orb,.sub-orb,.diary-orb)
572.1　样式 body[data-form=work] #status-rail :is(.plan-pill,.sub-card,.diary-pill)
578.1　样式 body .hx-turn
579.1　样式 body .hx .hx-turn > :is(.role-ring,.chat-avatar)
580.1　样式 body .hx-turn>.chat-main
581.1　样式 body .hx-turn .chat-name
582.1　样式 body .hx-turn .chat-name time
583.1　样式 body .hx-turn .hx-process
584.1　样式 body .hx-message
585.1　样式 body .hx-message + .hx-message
586.1　样式 body .hx-message .chat-text
587.1　样式 body .hx-message .chat-text>:first-child
588.1　样式 body .hx-message .chat-text>:last-child
589.1　样式 body .hx-message-time
590.1　样式 body .hx-message-time[hidden]
591.1　样式 body .hx-turn .hx-process-line
592.1　样式 body .hx-turn .hx-process-line:hover
593.1　样式 body .hx-process-line::before
594.1　样式 body .hx-process[open]>.hx-process-line::before
595.1　样式 body .hx-turn .hx-steps
596.1　样式 body .hx-step time
598.1　样式 body .hx-step[data-kind=system]
599.1　样式 body .hx-step[data-kind=system] .hx-dot
600.1　样式 body .hx-turn .hx-inline-day
601.1　样式 body .hx .chat-avatar,body .hx .chat-avatar::before,body .hx .chat-avatar::after,body .hx .chat-avatar *
602.1　样式 body .hx-process summary:focus-visible,body .hx-receipt summary:focus-visible
603.1　条件或定义 @media(max-width:600px)
603.25　样式 body .hx
603.34　变量 --hx-eyra　40px
603.49　变量 --hx-user　30px
603.64　变量 --chat-axis　40px
603.81　样式 body .hx .chat-entry
603.177　样式 body .hx-list
603.200　样式 body .hx-turn>.chat-main
603.233　样式 body .hx-step-line
603.275　样式 body .hx-step-line .hx-step-text
604.1　条件或定义 @media(prefers-reduced-motion:reduce)
604.39　样式 body .hx-process-line::before
605.1　样式 body.reduce-motion .hx-process-line::before
608.1　样式 .context-load-more
609.1　样式 .context-load-more:hover
610.1　样式 .context-load-more:focus-visible
611.1　样式 .context-load-more[hidden]
614.1　样式 body[data-form=work] #screen #conversation
614.46　变量 --chat-axis　calc(max(var(--work-ring),var(--eyra-avatar),var(--user-avatar)) + max(8px,var(--work-ring) * .16))
615.1　样式 body[data-form=work] #screen #conversation #emergence
615.57　变量 --eyra-avatar　var(--work-ring,var(--eyra-ring-size,110px))
617.1　样式 body .role-trigger
618.1　样式 body .role-instrument-glyph
619.1　样式 body .role-trigger:has(.role-instrument[data-state=idle]) .role-instrument-glyph
622.1　样式 body .team-voice[data-kind=progress] .team-voice-text
624.1　样式 body :is(#stage,.team-exec) .stage-head > .stage-role
625.1　样式 body :is(#stage,.team-exec) .stage-head > .stage-role .role-face
627.1　样式 body[data-form=work][data-eyra-placement=work]:is(.sd-geom,.al-geom) #bottom-bar
629.1　样式 body .page-back
630.1　样式 body .page-back[hidden]
632.1　样式 body .voice-tabs
633.1　样式 body .voice-tabs[hidden]
634.1　样式 body .voice-tab
635.1　样式 body .voice-tab[data-current=true]
636.1　样式 body .voice-tab[data-pinned=true]
637.1　样式 body .role-instrument-glyph[hidden]
640.1　样式 body #document-content .usage-session-select
641.1　样式 body #document-content .usage-session-select select
644.1　样式 .presence-identity
645.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation #emergence
646.1　样式 body #conversation .presence-identity
647.1　样式 .presence-identity .chat-name
648.1　样式 .presence-work-status
649.1　样式 .presence-thinking-time
651.1　样式 .presence-identity:has(.presence-work-status:not([hidden])) ~ #voice .tv-titles:has(.tv-title.idle)
655.1　样式 body[data-form=folded] .halo-surface[data-state] > .halo
659.1　样式 body:is([data-form=chat],[data-form=work]) #conversation-queued:not([hidden])
661.1　样式 .chat-send-status
663.1　样式 body .chat-main:has(>.chat-send-status:is([data-delivery=pending],[data-delivery=prepared]))
664.1　样式 body .chat-send-status:is([data-delivery=pending],[data-delivery=prepared])
665.1　样式 body .chat-send-status[data-delivery=pending]
666.1　条件或定义 @keyframes chat-send-stall
666.28　样式 to
667.1　样式 body.reduce-motion .chat-send-status[data-delivery=pending]
668.1　条件或定义 @media(prefers-reduced-motion:reduce)
668.39　样式 body .chat-send-status[data-delivery=pending]
671.1　样式 body #panel > .hx-search
672.1　样式 body #panel > .hx-search .hx-search-input
673.1　样式 body #panel > .hx-search[data-open=true] .hx-search-input
674.1　样式 body #panel > .hx-search[data-open=true] .hx-search-toggle
675.1　样式 body .hx-results
676.1　样式 body .hx-results[hidden]
677.1　样式 body .hx-results-status
678.1　样式 body .hx-results-list
679.1　样式 body button.hx-hit
688.1　样式 body button.hx-hit:is(:hover,:focus-visible)
693.1　样式 body button.hx-hit:active
694.1　样式 body .hx-hit-body
695.1　样式 body .hx-hit-head
696.1　样式 body .hx-hit-author
697.1　样式 body .hx-hit-accent
698.1　样式 body .hx-hit.user .hx-hit-accent
699.1　样式 body .hx-hit-head strong
700.1　样式 body .hx-hit-head time
701.1　样式 body .hx-hit-text
702.1　样式 body .hx-hit-head mark,body .hx-hit-text mark
703.1　样式 body .hx-message:focus
704.1　样式 body .hx-results-more
705.1　样式 body .hx-results-more[hidden]
706.1　样式 body.reduce-motion #panel > .hx-search .hx-search-input
708.1　样式 body #status-rail[data-compact=true] :is(.rail-orb,.sub-orb,.diary-orb)
709.1　样式 body #panel>.hx-pagination
710.1　样式 body #panel .hx-page-strip:not([hidden])
711.1　样式 body #panel .hx-page-strip .ui-page-numbers
712.1　样式 body #panel .hx-page-strip button.ui-round-control
712.52　变量 --control-size　28px
713.1　样式 body #panel .hx-page-strip button.ui-round-control:hover:enabled
714.1　样式 body #panel .hx-page-strip button.ui-page-number
715.1　样式 body #panel .hx-page-strip button.ui-page-number:hover:not(:disabled,[aria-disabled=true])
716.1　样式 body #panel .hx-page-strip button.ui-page-number[aria-current=page]
717.1　条件或定义 @keyframes hx-reveal
```

## forms.css

`核心/OS/Client/Desktop/ui/forms.css`

产品与共享层 · 原登记消费 token.glass

```text
717.22　样式 from
717.53　样式 to
718.1　样式 body #panel>.hx-latest
719.1　样式 body #panel button:is(.hx-page-toggle,.hx-search-toggle,.hx-latest)
719.69　变量 --control-size　36px
720.1　样式 body #panel button:is(.hx-page-toggle,.hx-search-toggle,.hx-latest)>svg
721.1　样式 body #panel>.hx-latest[hidden]
722.1　样式 body #panel button:is(.hx-page-toggle,.hx-search-toggle,.hx-latest):hover:enabled
723.1　样式 body #panel button:is(.hx-page-toggle,.hx-search-toggle,.hx-latest):active:enabled
724.1　样式 body #panel button.hx-page-toggle[aria-expanded=true]
725.1　条件或定义 @media(prefers-reduced-motion:reduce)
725.39　样式 .hx-page-strip:not([hidden])
726.1　样式 body #panel-content:has(.hx)
727.1　样式 body #panel>.hx-search .hx-search-input::placeholder
728.1　样式 body .hx :is(.hx-process-line,.hx-step-line,.hx-top,.hx-when,.hx-step-text,.hx-results-status)
729.1　样式 body .hx-list[hidden]
732.1　样式 body #document-content .usage-tile b.metric-unreported
733.1　样式 .hx-selection:popover-open
734.1　样式 .hx-selection button,.hx-edit footer button
735.1　样式 .hx-selection button:hover,.hx-edit footer button:hover
736.1　样式 .hx-selection button:active,.hx-edit footer button:active
737.1　样式 .hx-selection button[hidden]
738.1　样式 .hx-message mark.hx-highlight
739.1　样式 dialog.hx-edit
740.1　样式 .hx-edit .ce-shell
741.1　样式 .hx-edit h3,.hx-edit p
742.1　样式 .hx-edit textarea
743.1　样式 .hx-edit footer
743.63　样式 .hx-edit footer button:last-child
744.1　条件或定义 @media(prefers-reduced-motion:reduce)
744.39　样式 .hx-selection button,.hx-edit footer button
```

## glass-color.mjs

`核心/OS/Client/Desktop/ui/glass-color.mjs`

产品与共享层 · 原登记实现 ctrl.color-picker · 直接引用 library-preview.mjs、look.mjs

```text
20.15　创建或交互 doc.createElement　'button'
20.64　动态状态 button.disabled　!!disabled
20.91　动态状态 button.className　dropdown?'glass-color glass-color-dropdown glass-select':'glass-color'
20.179　创建或交互 button.setAttribute　'aria-label'
20.219　创建或交互 button.setAttribute　'aria-haspopup'
20.265　创建或交互 button.setAttribute　'aria-expanded'
20.310　创建或交互 button.style.setProperty　'--swatch'
21.40　创建或交互 doc.createElement　'i'
21.63　动态状态 swatch.className　'glass-color-dot'
21.98　创建或交互 swatch.setAttribute　'aria-hidden'
21.148　创建或交互 doc.createElement　'span'
21.174　动态状态 caption.className　'glass-select-value'
28.79　创建或交互 button.setAttribute　'aria-expanded'
33.9　创建或交互 doc.createElement　'div'
33.34　动态状态 panel.id　'color-'+crypto.randomUUID()
33.72　动态状态 panel.className　'glass-color-panel'
33.108　创建或交互 panel.setAttribute　'role'
33.144　创建或交互 panel.setAttribute　'aria-label'
33.183　创建或交互 panel.setAttribute　'popover'
37.17　创建或交互 button.style.setProperty　'--swatch'
42.14　创建或交互 doc.createElement　'label'
42.46　创建或交互 doc.createElement　'span'
42.78　创建或交互 doc.createElement　'input'
42.105　动态状态 row.className　'glass-color-channel'
42.234　动态状态 input.className　key==='h'?'glass-color-hue':''
42.281　创建或交互 input.setAttribute　'aria-label'
43.4　动态状态 input.oninput　()=>{channels[key]=Number(input.value)/(key==='h'?1:100);set(toHex(channels.h,channels.s,channels.l));}
45.17　创建或交互 doc.createElement　'div'
45.42　动态状态 presets.className　'glass-color-presets'
46.85　创建或交互 doc.createElement　'button'
46.129　创建或交互 b.style.setProperty　'--swatch'
46.167　创建或交互 b.setAttribute　'aria-label'
46.247　动态状态 b.onclick　()=>{channels=hsl(color);set(color);}
47.13　创建或交互 doc.createElement　'input'
47.77　创建或交互 hex.setAttribute　'aria-label'
48.15　创建或交互 doc.createElement　'span'
48.41　动态状态 error.className　'glass-color-error'
48.77　动态状态 error.id　panel.id+'-error'
48.104　创建或交互 error.setAttribute　'role'
48.140　动态状态 error.hidden　true
53.5　创建或交互 hex.setAttribute　'aria-invalid'
53.45　创建或交互 hex.setAttribute　'aria-describedby'
54.22　动态状态 error.hidden　false
57.23　动态状态 error.hidden　true
61.3　动态状态 hex.oninput　()=>{if(validate(false)){channels=hsl(hex.value);set(hex.value.toLowerCase(),true);}}
62.213　创建或交互 b.setAttribute　'aria-pressed'
67.3　创建或交互 button.setAttribute　'aria-controls'
67.49　创建或交互 button.setAttribute　'aria-expanded'
84.3　创建或交互 doc.addEventListener　'pointerdown'
84.69　创建或交互 doc.addEventListener　'focusin'
85.3　创建或交互 doc.addEventListener　'scroll'
86.3　创建或交互 win.addEventListener　'resize'
86.52　创建或交互 win.addEventListener　'blur'
87.3　创建或交互 doc.addEventListener　'workspace-menu-clearance'
88.3　创建或交互 doc.addEventListener　'visibilitychange'
89.3　创建或交互 doc.addEventListener　'workspace-view-before-change'
91.3　动态状态 panel.onkeydown　event=>{ if(panel!==session||locked()||event.isComposing)return; if(event.key==='Escape'){event.preventDefault();event.stopProp…
103.2　动态状态 button.onclick　()=>panel?close():open()
```
