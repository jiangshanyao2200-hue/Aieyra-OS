# 界面 · 会话与输入

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-dock.mjs

`核心/OS/Client/Desktop/ui/agent-dock.mjs`

产品与共享层 · 原清单未列入 · 直接引用 program-agent-overlay.mjs

```text
66.53　动态状态 entry.dataset.historyPreview　preview
68.15　创建或交互 entry?.querySelector　'.chat-main'
72.30　创建或交互 root.ownerDocument.createElement　'summary'
72.74　动态状态 summary.className　'hx-more'
149.2　创建或交互 scroller.addEventListener　'scroll'
150.35　创建或交互 scroller.addEventListener　name
```

## agent-history-page.mjs

`核心/OS/Client/Desktop/ui/agent-history-page.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon · 直接引用 conversation.mjs、program-agent-overlay.mjs

```text
6.13　创建或交互 document.createElement　'section'
6.54　创建或交互 document.createElement　'header'
7.2　动态状态 page.id　'panel'
7.18　动态状态 page.className　'agent-history-page'
7.54　动态状态 page.hidden　true
8.2　创建或交互 page.setAttribute　'aria-label'
9.13　创建或交互 document.createElement　'button'
9.52　创建或交互 document.createElement　'h2'
10.21　动态状态 back.className　'ui-icon-button'
10.53　创建或交互 back.setAttribute　'aria-label'
11.2　动态状态 back.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg>'
11.18　标记 svg
11.62　标记 path
13.16　创建或交互 document.createElement　'div'
13.46　动态状态 content.id　'panel-content'
13.73　动态状态 content.tabIndex　0
23.19　动态状态 page.hidden　true
27.2　动态状态 back.onclick　()=>{leave();onBack?.();}
30.49　创建或交互 page.querySelector　'.hx-search[data-open=true]'
33.20　创建或交互 page.querySelectorAll　'button,input,summary,[tabindex="0"]'
38.2　创建或交互 document.addEventListener　'keydown'
43.3　动态状态 document.body.dataset.agentHistory　'true'
43.45　动态状态 page.hidden　false
```

## agent-view.mjs

`核心/OS/Client/Desktop/ui/agent-view.mjs`

产品与共享层 · 原清单未列入 · 直接引用 extension.mjs

```text
17.41　创建或交互 doc.createElement　tag
17.64　动态状态 node.className　cls
18.21　界面构造 make　make('section','agent-conversation')
18.66　界面构造 make　make('p','agent-state','正在读取进展…')
18.109　界面构造 make　make('div','agent-messages')
18.146　界面构造 make　make('div','agent-thought')
18.179　界面构造 make　make('div','agent-body')
19.13　界面构造 make　make('section','agent-work')
19.52　界面构造 make　make('div','agent-stage')
19.84　界面构造 make　make('p','agent-empty','操作会在这里实时呈现')
20.2　创建或交互 conversation.setAttribute　'aria-label'
20.50　创建或交互 work.setAttribute　'aria-label'
21.82　创建或交互 root.replaceChildren　conversation
32.29　动态状态 root.dataset.state　active?'active':'settled'
36.31　创建或交互 messages.replaceChildren
37.38　界面构造 make　make('article','agent-message')
37.74　界面构造 make　make('small','agent-speaker',row.from==='user'?'你':'进展')
37.136　界面构造 make　make('div','agent-message-text')
40.90　动态状态 thought.hidden　!thinking
43.3　动态状态 body.hidden　!text||inMessages
44.66　动态状态 empty.hidden　!stageRoot.hidden
46.197　创建或交互 root.replaceChildren
```

## brief-projection.mjs

`核心/OS/Client/Desktop/ui/brief-projection.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 chat-column.mjs、receipt-log.mjs

```text
77.69　创建或交互 doc.createElement　'details'
77.106　创建或交互 doc.createElement　'summary'
77.140　创建或交互 doc.createElement　'div'
78.2　动态状态 group.className　'brief-disclosure brief-batch'
78.49　动态状态 list.className　'brief-batch-items'
78.111　创建或交互 host.replaceChildren　group
81.2　创建或交互 group.addEventListener　'toggle'
82.2　动态状态 summary.onclick　()=>{manual=!group.open;if(manual)group.dispatchEvent(new (win.CustomEvent||CustomEvent)('aieyra:brief-reading',{bubbles:true})…
91.26　创建或交互 doc.createElement　'div'
100.52　动态状态 summary.onclick　null
107.16　创建或交互 doc.createElement　tag
108.3　动态状态 node.className　cls || ''
112.18　界面构造 make　make('details', 'brief-disclosure')
113.18　界面构造 make　make('summary')
113.43　界面构造 make　make('span')
113.65　界面构造 make　make('section', 'brief-panel')
114.13　界面构造 make　make('span','brief-dot')
114.38　创建或交互 mark.setAttribute　'aria-hidden'
115.16　界面构造 make　make('header', 'brief-label')
115.54　界面构造 make　make('div', 'brief-content')
116.16　界面构造 make　make('span','brief-outcome')
116.54　界面构造 make　make('strong','brief-tool')
116.89　界面构造 make　make('span','brief-state')
124.2　创建或交互 summary.addEventListener　'click'
125.2　创建或交互 text.replaceChildren　details
137.12　界面构造 make　make('summary','','查看原始回执')
140.3　创建或交互 reader.element.classList.add　'raw-receipt'
149.3　创建或交互 body.replaceChildren
155.22　创建或交互 doc.getElementById　DOCK_TABS[page]
161.3　动态状态 body.dataset.handoff　key
162.14　界面构造 make　make('span','handoff-face',Array.from(name)[0])
163.12　界面构造 make　make('div','handoff-owner')
163.50　界面构造 make　make('strong','handoff-name',name)
163.85　界面构造 make　make('span','handoff-state',state)
164.3　创建或交互 body.replaceChildren　face
165.27　界面构造 make　make('button','handoff-open','打开'+(page==='workspace'||page==='link'||page==='iris'?' ':'')+label)
166.16　界面构造 make　make('span','handoff-arrow','↗')
166.49　创建或交互 arrow.setAttribute　'aria-hidden'
166.111　动态状态 button.onclick　()=>opener.click()
174.3　动态状态 outcome.hidden　!result.attention||!result.text||entryText.includes(result.text)
175.3　动态状态 details.dataset.attention　String(!!result.attention)
182.3　动态状态 status.hidden　!result.attention&&current.state==='completed'
211.29　界面构造 make　make('strong','project-receipt-path',data.path)
212.26　界面构造 make　make('ul','project-receipt-files')
212.168　界面构造 make　make('li','',name)
213.50　界面构造 make　make('pre','project-receipt-source',data.content)
214.5　创建或交互 body.replaceChildren　...nodes
217.72　创建或交互 body.replaceChildren　view.element
249.2　创建或交互 details.addEventListener　'toggle'
250.2　创建或交互 doc.addEventListener　'visibilitychange'
263.36　动态状态 details.dataset.kind　kind
263.62　动态状态 panel.dataset.kind　kind
264.43　动态状态 details.dataset.call　item.call_id
```

## chat-attachment-viewer.mjs

`核心/OS/Client/Desktop/ui/chat-attachment-viewer.mjs`

产品与共享层 · 原清单未列入 · 直接引用 program-agent-overlay.mjs

```text
26.74　创建或交互 document.addEventListener　name
```

## chat-column.mjs

`核心/OS/Client/Desktop/ui/chat-column.mjs`

产品与共享层 · 原登记实现 id.chat-column · 直接引用 agent-dock.mjs、companion.mjs、conversation.mjs、groups.mjs、history.mjs 等 13 处

```text
31.10　标记 path
32.12　标记 path
35.10　创建或交互 document.createElement　'button'
35.59　动态状态 b.className　'chat-action quiet'
35.91　动态状态 b.dataset.action　name
35.127　创建或交互 b.setAttribute　'aria-label'
36.2　动态状态 b.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true">'+ICON[name]+'</svg>'
36.15　标记 svg
38.31　动态状态 button.querySelector('svg').innerHTML　ICON[name]
38.31　创建或交互 button.querySelector　'svg'
41.13　创建或交互 node.querySelector　'.chat-text'
44.2　创建或交互 node.querySelector　'.chat-canvas-links'
46.15　创建或交互 document.createElement　'div'
46.45　动态状态 links.className　'chat-canvas-links'
48.17　创建或交互 document.createElement　'button'
48.71　动态状态 button.className　'quiet'
49.55　动态状态 button.onclick　ref.open
56.2　创建或交互 text.classList.toggle　'user-md'
57.2　创建或交互 text.classList.toggle　'plain-cjk'
59.2　创建或交互 text.classList.remove　'markdown'
63.2　动态状态 node.dataset.delivery　e.delivery||''
64.13　创建或交互 node.querySelector　'.chat-send-status'
69.21　创建或交互 document.createElement　'small'
69.53　动态状态 status.className　'chat-send-status'
69.89　创建或交互 node.querySelector　'.chat-main'
70.26　动态状态 status.dataset.delivery　state
73.12　创建或交互 document.createElement　'span'
73.43　动态状态 bar.className　'chat-actions'
75.2　动态状态 expand.hidden　true
75.21　创建或交互 expand.setAttribute　'aria-expanded'
76.2　动态状态 expand.onclick　()=>{const open=node.dataset.expanded!=='true';node.dataset.expanded=String(open);expand.setAttribute('aria-expanded',String(op…
76.64　动态状态 node.dataset.expanded　String(open)
76.99　创建或交互 expand.setAttribute　'aria-expanded'
76.220　创建或交互 expand.setAttribute　'aria-label'
82.14　创建或交互 node.querySelector　'.chat-text'
89.70　创建或交互 text.style.setProperty　'--clamp-height'
90.45　动态状态 node.dataset.clamped　String(clamped)
91.16　创建或交互 node.querySelector　'.chat-action[data-action=expand]'
92.38　动态状态 expand.hidden　!clamped
168.8　标记 svg
168.52　标记 circle
168.83　标记 path
169.9　标记 svg
169.53　标记 rect
169.106　标记 circle
169.138　标记 path
170.8　标记 svg
170.52　标记 path
170.87　标记 path
172.20　标记 svg
172.64　标记 path
175.2　创建或交互 chip.classList.toggle　'missing'
176.13　动态状态 chip.dataset.tip　message
179.22　创建或交互 chip.querySelectorAll　'[data-artifact-hint]'
180.35　动态状态 button.dataset.tip　message||button.dataset.artifactHint
184.12　创建或交互 document.createElement　'div'
184.42　动态状态 row.className　'chat-artifacts'
186.14　创建或交互 document.createElement　'div'
186.49　创建或交互 document.createElement　'button'
186.89　创建或交互 document.createElement　'button'
188.3　动态状态 chip.className　'artifact-chip'
188.34　动态状态 chip.dataset.kind　a.kind||'other'
189.22　动态状态 open.className　'artifact-open'
189.53　动态状态 open.dataset.tip　open.dataset.artifactHint=(preview?'预览 ':'打开 ')+a.path
189.70　动态状态 open.dataset.artifactHint　(preview?'预览 ':'打开 ')+a.path
190.3　动态状态 open.innerHTML　ARTIFACT_ICONS[a.kind]||ARTIFACT_ICONS.file
191.15　创建或交互 document.createElement　'span'
191.46　动态状态 label.className　'artifact-name'
192.24　动态状态 reveal.className　'artifact-reveal'
192.59　动态状态 reveal.dataset.tip　reveal.dataset.artifactHint='在文件夹中显示'
192.78　动态状态 reveal.dataset.artifactHint　'在文件夹中显示'
192.116　创建或交互 reveal.setAttribute　'aria-label'
192.166　动态状态 reveal.innerHTML　FOLDER_ICON
194.3　动态状态 open.onclick　()=>send(preview?'preview':'open')
194.51　动态状态 reveal.onclick　()=>send('reveal')
203.13　创建或交互 document.createElement　'span'
203.44　动态状态 node.className　'chat-avatar '+kind
204.20　创建或交互 document.createElement　'img'
217.25　创建或交互 node.querySelector　target
219.2　创建或交互 container.querySelector　':scope > .chat-model-divider'
221.13　创建或交互 el　'small'
250.13　创建或交互 node.querySelector　'.chat-attachments'
257.9　创建或交互 el　'div'
259.16　创建或交互 el　'span'
263.28　创建或交互 node.querySelector　'.chat-main'
272.163　创建或交互 n.classList.contains　'user'
275.14　创建或交互 node.querySelector　'.chat-text'
288.28　创建或交互 text.replaceChildren
288.51　创建或交互 text.classList.remove　'markdown'
289.5　创建或交互 node.querySelector　'.chat-work-status'
290.20　创建或交互 node.querySelector　'.work-name'
295.35　创建或交互 node.classList.toggle　'brief'
302.5　动态状态 node.dataset.disclosure　''
307.17　创建或交互 node.querySelector　'.chat-name'
308.15　创建或交互 header.querySelector　'.chat-work-status'
309.23　创建或交互 document.createElement　'small'
309.55　动态状态 status.className　'chat-work-status'
314.16　创建或交互 document.createElement　'strong'
314.56　创建或交互 document.createElement　'p'
315.29　动态状态 detail.className　'chat-failure-detail'
315.117　创建或交互 text.replaceChildren　title
317.18　创建或交互 document.createElement　'button'
317.58　创建或交互 document.createElement　'span'
318.26　动态状态 button.className　'ui-outline chat-failure-retry'
318.99　创建或交互 result.setAttribute　'role'
319.5　动态状态 button.onclick　async()=>{ if(button.disabled)return;button.disabled=true;result.textContent=''; try{ if(!node.isConnected)return; const detail…
320.32　动态状态 button.disabled　true
327.71　动态状态 button.disabled　false
334.18　创建或交互 node.querySelector　'.chat-name'
334.57　创建或交互 document.createElement　'span'
335.5　动态状态 label.className　'work-name'
335.86　创建或交互 header.replaceChildren　label
340.34　创建或交互 document.createElement　'div'
340.64　动态状态 node._lines.className　'turn-tool-lines'
343.15　创建或交互 node.querySelector　'.chat-work-status'
343.74　创建或交互 document.createElement　'small'
343.106　动态状态 status.className　'chat-work-status'
343.142　创建或交互 node.querySelector　'.chat-name'
346.32　动态状态 status.hidden　!summary
352.4　创建或交互 node.querySelector　'.chat-member-cards'
354.16　创建或交互 document.createElement　'div'
354.46　动态状态 list.className　'chat-member-cards'
356.14　创建或交互 document.createElement　'button'
356.63　动态状态 b.dataset.memberId　member.id
358.15　创建或交互 el　'b'
358.35　创建或交互 el　'small'
358.52　创建或交互 el　'span'
359.6　动态状态 b.onclick　()=>document.dispatchEvent(new CustomEvent('os-member-card',{detail:member.id}))
372.16　创建或交互 document.createElement　'div'
372.46　动态状态 line.className　'sub-tool-line'
373.15　创建或交互 document.createElement　'span'
373.46　动态状态 dot.className　'sub-tool-dot'
373.75　创建或交互 dot.setAttribute　'aria-hidden'
374.21　创建或交互 document.createElement　'span'
382.35　创建或交互 document.createElement　'article'
385.3　动态状态 node.className　'chat-entry '+(user?'user':'eyra')+(e.progress?' progress':'')+(e.talk?' talk':'')+(e.origin==='link'?' link-notice':'')+(fresh…
385.159　动态状态 node.dataset.id　e.id
388.3　动态状态 node.dataset.greeting　String(!!e.greeting)
388.46　动态状态 node.dataset.system　String(!!e.system)
388.85　动态状态 node.dataset.role　user?'user':role
388.120　动态状态 node.dataset.thought　String(!!e.thought)
388.161　动态状态 node.dataset.streaming　String(!!e.streaming)
389.14　创建或交互 document.createElement　'div'
389.51　创建或交互 document.createElement　'header'
389.89　创建或交互 document.createElement　'div'
390.3　动态状态 main.className　'chat-main'
390.30　动态状态 header.className　'chat-name'
390.83　动态状态 text.className　'chat-text'
391.33　创建或交互 el　'small'
393.38　创建或交互 document.createElement　'small'
393.70　动态状态 label.className　'chat-phase'
399.4　创建或交互 node.classList.add　'member-receipt'
403.12　创建或交互 avatar.style.setProperty　'--user-ring-color'
405.32　动态状态 avatar.onclick　()=>{ if(!avatar.closest('#conversation-content,#program-panel-content'))document.getElementById('eyra-trigger')?.click(); }
406.72　创建或交互 document.getElementById　'eyra-trigger'
408.41　创建或交互 document.createElement　'div'
408.71　动态状态 identity.className　'chat-greeting-identity'
426.8　创建或交互 n.classList.contains　'user'
426.74　创建或交互 n.querySelector　'.chat-name'
426.111　创建或交互 n.querySelector　'.chat-avatar'
426.268　创建或交互 avatar.replaceChildren　...fresh.childNodes
426.312　创建或交互 avatar.style.setProperty　'--user-ring-color'
450.18　创建或交互 node.querySelector　'.chat-text'
455.18　创建或交互 node.querySelector　'.chat-main'
456.43　创建或交互 node.querySelector　'.chat-artifacts'
458.57　动态状态 node.dataset.streaming　String(!!e.streaming)
459.80　创建或交互 node.querySelector　'.chat-name'
459.128　创建或交互 header?.querySelector　'.work-name'
462.24　创建或交互 header.querySelector　'.chat-recipient'
465.27　创建或交互 el　'small'
467.18　创建或交互 node.querySelector　'.role-ring'
468.19　创建或交互 node.querySelector　'.chat-phase'
468.63　动态状态 label.hidden　!e.thought
480.33　动态状态 node.dataset.toolOwner　owner
481.43　动态状态 node.dataset.toolContinuation　continuation
485.18　动态状态 node.dataset.stoppable　''
487.15　创建或交互 el　'button'
488.7　动态状态 b.dataset.stopRun　stopping.id
488.37　动态状态 b.dataset.generation　String(stopping.generation)
489.7　创建或交互 node.querySelector　'.chat-main'
493.46　动态状态 node.dataset.runId　run
494.59　动态状态 node.dataset.finished　finished
```

## chat-history-layout.mjs

`核心/OS/Client/Desktop/ui/chat-history-layout.mjs`

产品与共享层 · 原清单未列入 · 直接引用 chat-column.mjs

```text
45.4　创建或交互 row.style.setProperty　'--chat-retained-size'
46.4　创建或交互 row.toggleAttribute　'data-chat-measured'
```

## chat-layout-schema.mjs

`核心/OS/Client/Desktop/ui/chat-layout-schema.mjs`

产品与共享层 · 原清单未列入 · 直接引用 eyra-presence.cjs、profile.cjs、program-wallpaper.cjs、self-settings.cjs、chat-layout.mjs 等 6 处

```text
1.1　界面模块 chat-layout-schema.mjs
```

## chat-layout.mjs

`核心/OS/Client/Desktop/ui/chat-layout.mjs`

产品与共享层 · 原登记消费 ctrl.range · 直接引用 companion.mjs、conversation.mjs、folded-surface.mjs、groups.mjs、layered-chat.mjs 等 15 处

```text
69.2　创建或交互 style.setProperty　'--chat-left'
69.53　创建或交互 style.setProperty　'--chat-right'
82.3　创建或交互 style.setProperty　f.css
84.2　创建或交互 style.setProperty　'--eyra-face-size'
87.3　创建或交互 style.setProperty　css
97.3　创建或交互 style.setProperty　'--chat-left'
98.3　创建或交互 style.setProperty　'--chat-right'
113.3　创建或交互 style.setProperty　'--os-'+author+'-size'
114.3　创建或交互 style.setProperty　'--os-'+author+'-line'
116.2　创建或交互 style.setProperty　'--chat-max'
126.2　动态状态 body.dataset.chatRoomBound　'true'
131.69　创建或交互 doc.querySelector　'.program-recent'
131.106　创建或交互 doc.getElementById　'conversation'
131.142　创建或交互 doc.getElementById　'conversation-scroll'
131.185　创建或交互 doc.getElementById　'chat-scroll'
131.220　创建或交互 doc.querySelector　'.program-recent'
131.261　创建或交互 doc.getElementById　'bottom-bar'
137.22　创建或交互 scroller.querySelectorAll　'.chat-entry[data-work=true]'
139.30　创建或交互 doc.getElementById　'eyra-trigger'
139.76　创建或交互 scroller.querySelector　'.chat-entry[data-work=true] > .role-ring'
140.82　创建或交互 scroller.querySelectorAll　'.chat-entry > .role-ring'
151.13　创建或交互 bar.classList.contains　'layered-chat-composer'
156.19　创建或交互 bar.classList.contains　'layered-chat-composer'
169.84　创建或交互 node.style.setProperty　key
170.21　创建或交互 doc.getElementById　'emergence'
172.53　创建或交互 doc.getElementById　'stage'
177.2　创建或交互 doc.addEventListener　'visibilitychange'
178.19　创建或交互 doc.getElementById　'conversation'
178.54　创建或交互 doc.getElementById　'conversation-scroll'
178.96　创建或交互 doc.getElementById　'chat-scroll'
178.130　创建或交互 doc.querySelector　'.program-recent'
181.47　创建或交互 doc.getElementById　id
181.87　创建或交互 doc.getElementById　id
182.2　创建或交互 win.addEventListener　'resize'
188.31　创建或交互 doc.addEventListener　event
192.2　创建或交互 doc.addEventListener　'transitionend'
192.53　创建或交互 doc.addEventListener　'animationend'
206.2　创建或交互 win.addEventListener　'pagehide'
215.14　创建或交互 doc.createElement　'label'
215.46　创建或交互 doc.createElement　'span'
215.78　创建或交互 doc.createElement　'input'
215.112　创建或交互 doc.createElement　'output'
216.2　动态状态 label.className　'slider-field'
219.3　动态状态 label.hidden　true
219.21　动态状态 label.dataset.legacy　'true'
219.49　动态状态 input.tabIndex　-1
219.67　创建或交互 input.setAttribute　'aria-hidden'
224.2　动态状态 input.oninput　()=>{const v=tidyValue(input.value,f);paint(v);onInput(v);}
244.2　创建或交互 root.classList.add　'chat-viewport'
248.6　创建或交互 root.classList.contains　'layered-chat-content'
265.2　创建或交互 win.addEventListener　'os-scale'
```

## chat-material.mjs

`核心/OS/Client/Desktop/ui/chat-material.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs、conversation.mjs、program-agent-overlay.mjs

```text
43.4　动态状态 doc.body.dataset.chatMaterial　'true'
48.18　创建或交互 doc.getElementById　'composer'
50.6　创建或交互 veil.style.setProperty　'--chat-veil'
51.6　创建或交互 veil.style.setProperty　'--chat-blur'
52.41　创建或交互 veil.style.setProperty　'--chat-agent-veil'
```

## chat-reading.mjs

`核心/OS/Client/Desktop/ui/chat-reading.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 agent-dock.mjs、companion.mjs、conversation.mjs、groups.mjs、program-agent-overlay.mjs 等 6 处

```text
30.59　创建或交互 view.addEventListener　type
31.4　创建或交互 doc?.addEventListener　'visibilitychange'
69.13　创建或交互 doc.createElement　'div'
69.38　动态状态 room.className　'chat-follow-space'
69.73　创建或交互 room.setAttribute　'aria-hidden'
75.21　创建或交互 root.querySelectorAll　'.chat-entry,#emergence'
77.21　创建或交互 node?.querySelector　'.role-ring,#eyra-trigger'
78.19　创建或交互 node?.querySelector　'.chat-name,.presence-identity'
81.50　动态状态 room.style.height　'0px'
150.25　创建或交互 node.querySelector　'.chat-text,#voice'
211.37　创建或交互 node.classList.contains　'user'
212.7　动态状态 node.dataset.chatMoving　'true'
216.19　创建或交互 node.querySelector　'.chat-text,#voice'
218.14　创建或交互 node.classList.contains　'user'
230.48　创建或交互 node.querySelector　'.chat-main'
256.13　创建或交互 root.querySelectorAll　'.chat-text, #voice'
288.29　创建或交互 root.querySelectorAll　'.chat-entry,[data-reading-id]'
```

## chat-status.mjs

`核心/OS/Client/Desktop/ui/chat-status.mjs`

产品与共享层 · 原登记消费 fb.immune-notices · 直接引用 chat-column.mjs、companion.mjs、conversation.mjs、partner-chat.mjs、program-agent-surface.mjs 等 6 处

```text
1.1　界面模块 chat-status.mjs
```

## chat-viewport.mjs

`核心/OS/Client/Desktop/ui/chat-viewport.mjs`

产品与共享层 · 原清单未列入 · 直接引用 chat-reading.mjs

```text
21.17　动态状态 waiting.hidden　true
25.14　创建或交互 doc.createElement　'button'
25.42　动态状态 waiting.className　'chat-new-progress'
26.6　动态状态 waiting.onclick　()=>{clear();returnToTail();root.focus({preventScroll:true});}
29.4　动态状态 waiting.hidden　false
114.19　创建或交互 root.querySelectorAll　'.chat-entry[data-work=true],.chat-entry[data-streaming=true],.chat-entry[data-run-id],#emergence'
120.49　动态状态 waiting.hidden　true
140.67　创建或交互 root.addEventListener　name
141.2　创建或交互 root.addEventListener　'scroll'
142.2　创建或交互 root.addEventListener　'load'
143.2　创建或交互 win.addEventListener　'resize'
144.2　创建或交互 doc.addEventListener　'selectionchange'
145.2　创建或交互 doc.addEventListener　'visibilitychange'
```

## composer-keyboard.mjs

`核心/OS/Client/Desktop/ui/composer-keyboard.mjs`

产品与共享层 · 原清单未列入 · 直接引用 conversation.mjs、folded-overlay.mjs、app.mjs

```text
39.2　创建或交互 input.addEventListener　'input'
39.42　创建或交互 input.addEventListener　'keydown'
40.2　创建或交互 input.addEventListener　'compositionstart'
40.51　创建或交互 input.addEventListener　'blur'
65.2　创建或交互 input.addEventListener　'keydown'
65.40　创建或交互 input.addEventListener　'input'
```

## composer-mention.mjs

`核心/OS/Client/Desktop/ui/composer-mention.mjs`

产品与共享层 · 原登记消费 token.motion、motion.hover-glide · 直接引用 app.mjs

```text
25.12　创建或交互 doc.createElement　'div'
25.37　动态状态 pop.className　'cm-pop'
25.60　动态状态 pop.hidden　true
25.76　创建或交互 pop.setAttribute　'role'
25.111　创建或交互 pop.setAttribute　'aria-label'
33.81　动态状态 pop.hidden　true
42.3　动态状态 pop.style.maxWidth　Math.round(availW)+'px'
47.3　动态状态 pop.style.left　Math.round(left)+'px'
47.40　动态状态 pop.style.bottom　Math.round(bottom)+'px'
48.3　动态状态 pop.style.maxHeight　maxH+'px'
55.3　创建或交互 pop.replaceChildren　...picks.map((p,i)=>{ const b=doc.createElement('button');b.type='button';b.className='cm-pick';b.setAttribute('role','option')…
56.12　创建或交互 doc.createElement　'button'
56.56　动态状态 b.className　'cm-pick'
56.78　创建或交互 b.setAttribute　'role'
56.110　创建或交互 b.setAttribute　'aria-selected'
57.15　创建或交互 doc.createElement　'span'
57.41　动态状态 face.className　'cm-face'
57.66　动态状态 face.dataset.kind　p.a.kind
58.89　创建或交互 doc.createElement　'img'
59.15　创建或交互 doc.createElement　'span'
59.41　动态状态 text.className　'cm-text'
59.78　创建或交互 doc.createElement　'b'
59.142　创建或交互 doc.createElement　'small'
60.24　动态状态 b.onpointerdown　e=>e.preventDefault()
60.62　动态状态 b.onclick　()=>insert(p)
61.3　动态状态 pop.hidden　false
79.144　创建或交互 [...pop.children].filter(n=>n.classList.contains('cm-pick')).entries
79.172　创建或交互 n.classList.contains　'cm-pick'
79.215　创建或交互 b.setAttribute　'aria-selected'
86.2　创建或交互 input.addEventListener　'compositionstart'
87.2　创建或交互 input.addEventListener　'compositionend'
88.2　创建或交互 input.addEventListener　'input'
89.2　创建或交互 input.addEventListener　'click'
90.2　创建或交互 input.addEventListener　'blur'
92.2　创建或交互 host?.addEventListener　'keydown'
93.2　创建或交互 win.addEventListener　'resize'
94.2　创建或交互 doc.addEventListener　'visibilitychange'
95.2　创建或交互 doc.addEventListener　'workspace-view-before-change'
```

## composer-menu.mjs

`核心/OS/Client/Desktop/ui/composer-menu.mjs`

产品与共享层 · 原清单未列入 · 直接引用 attachments.mjs、folded-overlay.mjs

```text
20.12　创建或交互 doc.getElementById　'add-attachment'
23.11　创建或交互 doc.getElementById　'composer-menu'
25.30　创建或交互 doc.getElementById　'message'
25.155　创建或交互 menu?.style.setProperty　'--menu-lift'
27.2　创建或交互 win?.addEventListener　'resize'
29.8　创建或交互 doc.createElement　'div'
29.33　动态状态 menu.id　'composer-menu'
29.57　动态状态 menu.className　'composer-menu'
29.88　创建或交互 menu.setAttribute　'role'
29.121　创建或交互 menu.setAttribute　'aria-label'
29.160　动态状态 menu.hidden　true
31.15　创建或交互 doc.createElement　'button'
31.62　动态状态 item.className　'composer-menu-item'
31.98　动态状态 item.dataset.action　key
31.122　创建或交互 item.setAttribute　'role'
31.159　创建或交互 item.setAttribute　'aria-label'
31.197　创建或交互 item.style.setProperty　'--i'
32.4　动态状态 item.innerHTML　 <span class="composer-menu-label">${label}</span><span class="composer-menu-icon"><svg viewBox="0 0 24 24" aria-hidden="true">…
32.20　标记 span.composer-menu-label
32.69　标记 span.composer-menu-icon
32.102　标记 svg
35.14　创建或交互 doc.createElement　'span'
35.40　动态状态 wrap.className　'composer-plus'
37.2　创建或交互 add.setAttribute　'aria-haspopup'
37.43　创建或交互 add.setAttribute　'aria-expanded'
37.85　创建或交互 add.setAttribute　'aria-controls'
38.2　创建或交互 add.setAttribute　'aria-label'
39.22　创建或交互 menu.querySelectorAll　'.composer-menu-item'
40.20　创建或交互 menu.querySelectorAll　'.composer-menu-item'
40.66　动态状态 item.hidden　typeof actions[item.dataset.action]!=='function'
56.3　动态状态 menu.hidden　false
56.35　动态状态 menu.dataset.state　'opening'
56.64　创建或交互 add.setAttribute　'aria-expanded'
56.105　创建或交互 add.classList.add　'menu-open'
62.93　动态状态 menu.dataset.state　'open'
64.43　动态状态 menu.dataset.state　'open'
70.3　动态状态 menu.dataset.state　'closing'
70.32　创建或交互 add.setAttribute　'aria-expanded'
70.74　创建或交互 add.classList.remove　'menu-open'
71.17　创建或交互 doc.body.classList.contains　'reduce-motion'
72.89　动态状态 menu.hidden　true
76.2　动态状态 add.onclick　onAddClick
79.11　创建或交互 doc.getElementById　'message'
91.2　创建或交互 menu.addEventListener　'click'
92.2　创建或交互 menu.addEventListener　'keydown'
93.2　创建或交互 doc.addEventListener　'keydown'
94.2　创建或交互 doc.addEventListener　'pointerdown'
105.31　动态状态 add.onclick　null
106.3　动态状态 menu.hidden　true
107.3　创建或交互 add.setAttribute　'aria-expanded'
107.45　创建或交互 add.classList.remove　'menu-open'
111.18　创建或交互 menu.querySelectorAll　'.composer-menu-item'
113.34　动态状态 item.hidden　hidden
```

## composer-surface.mjs

`核心/OS/Client/Desktop/ui/composer-surface.mjs`

产品与共享层 · 原登记实现 ctrl.composer · 直接引用 companion.mjs、conversation.mjs、folded-overlay.mjs、program-agent-overlay.mjs、app.mjs 等 6 处

```text
13.17　标记 span#input-caret
14.7　标记 div#composer-attachments　待发送附件
15.7　标记 textarea#message　在画布上写下消息
16.7　标记 div.composer-actions
16.37　标记 button#stop.stop-button　停止当前任务 · 停止当前任务（输入内容时可继续发送补充） · button
16.145　标记 span
16.186　标记 button#send　发送
16.220　标记 svg
16.264　标记 path
16.312　标记 button#add-attachment　添加文件或图片 · 添加文件或图片 · button
16.391　标记 svg
16.435　标记 path
18.17　创建或交互 doc.getElementById　'composer'
19.2　动态状态 composer.innerHTML　markup
20.17　创建或交互 composer.querySelector　'#send'
27.14　创建或交互 doc.getElementById　'message'
27.53　创建或交互 doc.getElementById　'composer'
28.2　创建或交互 composer.classList.toggle　'has-text'
28.54　创建或交互 composer.classList.toggle　'focused'
35.2　动态状态 input.style.height　'0px'
35.27　动态状态 input.style.height　Math.min(Math.max(input.scrollHeight,line+padding),limit)+'px'
35.109　动态状态 input.style.overflowY　input.scrollHeight>limit?'auto':'hidden'
36.78　创建或交互 doc.documentElement.style.setProperty　'--composer-height'
```

## conversation-pages.mjs

`核心/OS/Client/Desktop/ui/conversation-pages.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs

```text
1.1　界面模块 conversation-pages.mjs
```

## conversation-shared.css

`核心/OS/Client/Desktop/ui/conversation-shared.css`

产品与共享层 · 原清单未列入

```text
13.1　样式 body .chat-entry[data-chat-measured]:not(:focus-within):not(:has(.chat-main :is(img,video,audio,details,canvas,iframe,textarea,input)))
20.1　样式 .work-participants
21.1　样式 .work-participants[hidden]
22.1　样式 .work-participant-list,.shared-chat-messages
23.1　样式 .work-participant-list .chat-entry
24.1　样式 body .work-participant-list .chat-entry:not([data-work=true]) .chat-text
26.1　样式 body .work-participants[data-full-messages=true] .chat-entry:not([data-work=true]) .chat-text
27.1　样式 .work-participants[data-crowded=true][data-expanded=false]
28.1　样式 .work-participants[data-crowded=true][data-expanded=false] .work-participant-list
29.1　样式 .work-participants[data-crowded=true][data-expanded=false] .chat-entry
30.1　样式 body .work-participants[data-crowded=true][data-expanded=false] .chat-main
31.1　样式 body .work-participants[data-crowded=true][data-expanded=false] .chat-entry .chat-text
32.1　样式 .work-participants[data-crowded=true][data-expanded=false] .work-participant-inspect
33.1　样式 .work-participant-toggle
34.1　样式 .work-participant-inspect
35.1　样式 .work-participant-toggle,.work-participant-inspect
36.1　样式 .work-participant-toggle:hover,.work-participant-inspect:hover
37.1　样式 .shared-chat-messages .chat-entry[data-system=true]
38.1　样式 .shared-chat-messages .chat-entry[data-system=true]>.role-ring
39.1　样式 .shared-chat-messages .chat-entry[data-system=true] .chat-name
40.1　样式 .shared-chat-messages .chat-entry[data-system=true] .chat-main
41.1　样式 .stage-pin
42.1　样式 .group-page .gv-working
43.1　样式 .group-page .gv-messages
46.1　样式 body[data-delegated=true][data-form=work] #emergence>:is(.presence-header,#answer-stage)
48.1　样式 .conversation-work-layout
49.1　样式 body.conversation-agent .conversation-work-layout
50.1　样式 .conversation-work-layout[data-preview=true]
51.1　样式 .shared-work-previews
52.1　样式 .shared-work-previews[hidden]
53.1　样式 .shared-work-previews[data-columns="2"]
54.1　样式 .shared-work-previews .stage-head
55.1　样式 .shared-work-previews .stage-body
56.1　样式 .shared-work-previews .stage-state
57.1　条件或定义 @media(max-width:760px)
57.25　样式 .conversation-work-layout[data-preview=true]
59.1　样式 body.conversation-agent .conversation-work-layout>#conversation-scroll
60.1　样式 body :is(#stage,.team-exec).shared-work-previews .stage-head>.stage-role
63.1　样式 body .chat-viewport
64.1　样式 body .chat-viewport .shared-chat-messages
67.1　样式 body[data-form=work]
67.22　变量 --preview-chat-width　calc((100vw - var(--al-push,0px) - 48px) / 2)
67.89　变量 --preview-stage-left　16px
67.115　变量 --preview-stage-right　calc(var(--al-push,0px) + 16px)
67.169　变量 --work-split　calc(100vw - var(--al-push,0px) - 16px)
68.1　样式 body[data-form=work][data-preview-layout=side]
68.48　变量 --preview-stage-left　calc(var(--preview-chat-width) + 32px)
68.108　变量 --work-split　calc(var(--preview-stage-left) - 8px)
69.1　样式 body[data-form=work][data-preview-layout=side] #screen #conversation
70.1　样式 body[data-form=work][data-preview-layout=stack] #screen #conversation
71.1　样式 body[data-form=work]:is([data-preview-layout=none],[data-preview-layout=hidden]) #screen #conversation
72.1　样式 .chat-link-receipt
73.1　样式 .chat-link-receipt>summary
74.1　样式 .chat-link-receipt>pre
75.1　样式 .chat-entry[data-history-preview=true]>.chat-main>.chat-text
79.1　条件或定义 @property --chat-row-height
82.1　样式 body .chat-entry:is([data-work=true],[data-response=true])
83.1　样式 body .chat-entry:is([data-work=true],[data-response=true]) .chat-main
84.1　样式 body .chat-entry:is([data-work=true],[data-response=true]) .chat-name
85.1　样式 .chat-work-status
86.1　样式 body .chat-entry[data-response=true]:not([data-work=true]) .chat-text
87.1　样式 body .chat-entry[data-work=true]
87.34　变量 --chat-work-limit　min(calc(var(--eyra-avatar,120px) * 2),max(var(--eyra-avatar,120px),var(--chat-work-available-height,100vh)))
88.1　样式 body .chat-entry[data-work=true] .chat-main
89.1　样式 body .chat-entry[data-work=true] .chat-text
90.1　样式 .work-transcript-block
91.1　样式 .work-transcript-block:last-child
92.1　样式 .work-transcript-label
93.1　样式 .work-transcript-label[hidden]
94.1　样式 .work-transcript-text
95.1　样式 .work-transcript-text>:first-child
96.1　样式 .work-transcript-text>:last-child
100.1　样式 body :is(.chat-text,.work-transcript-text).markdown>:last-child
101.1　样式 .work-transcript-block[data-kind=thinking]
102.1　样式 .work-transcript-block[data-kind=brief]
104.1　样式 body .chat-entry:is(.brief,.talk)
105.1　样式 body .chat-entry:is(.brief,.talk) > .role-ring
106.1　样式 body .chat-entry:is(.brief,.talk) .chat-main
107.1　样式 body .chat-entry:is(.brief,.talk) .chat-name
108.1　样式 body .chat-entry:is(.brief,.talk) .chat-text
109.1　样式 body .chat-entry:is(.brief,.talk) .chat-text > :first-child
110.1　样式 body .chat-entry:is(.brief,.talk) .chat-text > :last-child
111.1　样式 .chat-follow-space
117.1　样式 body .chat-bottom-flow
118.1　样式 .chat-bottom-flow::before
119.1　样式 .chat-bottom-flow>*
120.1　样式 body .chat-entry .chat-name + .chat-text
124.1　样式 body .chat-entry.brief[data-disclosure] .chat-text
125.1　样式 body .chat-entry.brief[data-tool-continuation=true]
126.1　样式 body .chat-entry.brief[data-tool-continuation=true] .chat-name, body .chat-entry.brief[data-tool-continuation=true] .role-ring
128.1　样式 body .chat-entry.brief[data-tool-continuation=true] .chat-main
129.1　样式 .brief-disclosure
130.1　样式 .brief-disclosure summary
131.1　样式 .brief-disclosure summary::-webkit-details-marker
132.1　样式 .brief-dot
133.1　样式 .brief-disclosure[open]>summary .brief-dot
134.1　样式 .brief-dot
135.1　样式 .brief-disclosure::details-content
139.1　样式 .brief-disclosure[open]::details-content
140.1　样式 body.reduce-motion .brief-disclosure::details-content,body.reduce-motion .brief-dot
141.1　条件或定义 @media(prefers-reduced-motion:reduce)
141.39　样式 .brief-disclosure::details-content,.brief-dot
142.1　样式 .brief-disclosure summary:focus-visible,.handoff-open:focus-visible
143.1　样式 .brief-panel
144.1　样式 .brief-label
145.1　样式 .brief-label .brief-tool
146.1　样式 .brief-state
147.1　样式 .brief-content
148.1　样式 .brief-panel[data-kind=terminal] .brief-content
149.1　样式 .brief-content img
150.1　样式 .brief-panel[data-kind=browser] .projection-browser-image
151.1　样式 .brief-panel[data-kind=handoff]
152.1　样式 .brief-panel[data-kind=handoff] .brief-label
153.1　样式 .brief-panel[data-kind=handoff] .brief-content
154.1　样式 .handoff-face
155.1　样式 .handoff-face img
156.1　样式 .handoff-owner
157.1　样式 .handoff-name
158.1　样式 .handoff-state
159.1　样式 body .handoff-open
160.1　样式 .handoff-open:hover
161.1　样式 .handoff-arrow
162.1　样式 .project-receipt-path,.project-receipt-files,.project-receipt-source
163.1　样式 .project-receipt-files
165.1　样式 body .chat-entry.brief[data-tool-continuation=true]
166.1　样式 .brief-disclosure summary
167.1　样式 .brief-panel[data-kind=search]
168.1　样式 .brief-panel[data-kind=search] .brief-label
169.1　样式 .brief-panel[data-kind=search] .brief-state
170.1　样式 .brief-panel[data-kind=search] .brief-content
171.1　样式 .brief-panel .search-box
172.1　样式 .brief-panel .search-box svg
173.1　样式 .brief-panel .search-meta,.brief-panel .hit-site,.brief-panel .hit-url
174.1　样式 .brief-panel .search-meta
175.1　样式 .brief-panel .search-results
176.1　样式 .brief-panel .search-hit
177.1　样式 .brief-panel .search-hit:hover .hit-title,.brief-panel .search-hit:focus-visible .hit-title
178.1　样式 .brief-panel .hit-title
179.1　样式 .brief-panel .hit-dot,.brief-panel .search-hit:not(.open) .hit-url,.brief-panel .search-hit:not(.open) .hit-snippet
180.1　样式 .brief-panel .search-hit.open :is(.hit-url,.hit-snippet)
181.1　样式 .brief-panel .search-answer
182.1　样式 .brief-panel[data-kind=terminal] .terminal-view-toolbar
183.1　样式 .brief-panel[data-kind=browser] .projection-browser-bar
184.1　样式 .brief-panel[data-kind=browser] .projection-browser-image
185.1　样式 .brief-disclosure .brief-outcome
186.1　样式 .brief-disclosure .brief-outcome[hidden],.brief-disclosure[open] .brief-outcome
187.1　样式 .brief-outcome::before
188.1　样式 .brief-disclosure[data-attention=true] .brief-outcome
189.1　样式 .brief-disclosure[data-attention=true] .brief-state
190.1　样式 .brief-panel .patch-files
191.1　样式 .brief-panel .patch-file
192.1　样式 .brief-panel .patch-file[data-current=true]
193.1　样式 .brief-panel .patch-diff
194.1　样式 .brief-panel .patch-line
195.1　样式 .brief-panel .patch-line.add
196.1　样式 .brief-panel .patch-line.del
197.1　样式 .brief-panel .patch-omission
200.1　样式 body button.chat-new-progress
207.1　样式 body button.chat-new-progress[hidden]
208.1　样式 body button.chat-new-progress:is(:hover,:focus-visible)
211.1　样式 body .chat-stop-member,body .pair-menu button
216.1　样式 body #composer .composer-actions .composer-menu .composer-menu-item[hidden]
217.1　样式 body .pair-menu button[aria-pressed=true]
218.1　样式 body #screen #conversation #emergence>.chat-stop-member
219.1　样式 body #composer .partner-route[data-selected=true] .composer-menu-icon
220.1　样式 body .chat-entry[data-stoppable] .chat-main
221.1　样式 body .chat-entry[data-stoppable] .chat-main>.chat-name
222.1　样式 body .chat-stop-member
223.1　样式 body .pair-menu
226.1　样式 body .pair-menu button
227.1　样式 body .pair-menu button:is(:hover,:focus-visible),body .chat-stop-member:hover
228.1　条件或定义 @media(prefers-reduced-motion:no-preference)
228.46　样式 body .pair-menu:popover-open
229.1　条件或定义 @keyframes partner-menu-in
229.28　样式 from
232.1　样式 body .chat-entry.eyra.member-receipt .chat-main
233.1　样式 body .chat-entry.member-receipt .chat-text
234.1　样式 body .chat-entry.member-receipt .chat-text p
235.1　样式 .chat-member-cards
236.1　样式 .chat-member-cards button
237.1　样式 .chat-member-cards b
238.1　样式 .chat-member-cards small
239.1　样式 .chat-member-cards span
240.1　样式 .chat-member-cards button:is(:hover,:focus-visible)
243.1　样式 .chat-model-divider
244.1　样式 .chat-model-divider::after
245.1　样式 .session-handoff
246.1　样式 .session-handoff[hidden]
247.1　样式 .session-handoff button
248.1　条件或定义 @media(prefers-reduced-motion:no-preference)
248.46　样式 body:not(.reduce-motion) .session-handoff
248.124　条件或定义 @keyframes handoff-in
248.146　样式 from
```

## conversation-surface.css

`核心/OS/Client/Desktop/ui/conversation-surface.css`

产品与共享层 · 原清单未列入

```text
11.1　样式 .conversation-page
12.1　样式 .conversation-surface
13.1　样式 body:is([data-view=conversation-view],[data-view=group-view],[data-view=growth-room-view]) :is(#screen,#bottom-bar)
14.1　样式 body:is([data-view=conversation-view],[data-view=group-view],[data-view=growth-room-view]) #screen #presence *
```

## conversation-surface.mjs

`核心/OS/Client/Desktop/ui/conversation-surface.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
17.13　创建或交互 doc.getElementById　'conversation-surface'
60.13　创建或交互 doc.getElementById　'status-anchor'
74.44　动态状态 doc.body.dataset.conversationId　id
82.72　创建或交互 doc.addEventListener　event
83.2　创建或交互 doc.addEventListener　'visibilitychange'
84.2　创建或交互 win.addEventListener　'resize'
85.2　创建或交互 win.addEventListener　'focus'
```

## conversation.css

`核心/OS/Client/Desktop/ui/conversation.css`

产品与共享层 · 原清单未列入

```text
11.1　样式 body.conversation-agent
12.1　样式 body.conversation-agent #conversation-bar
13.1　样式 body.conversation-agent #conversation-scroll
14.1　样式 html:has(body.conversation-agent[data-placement=attached]),body.conversation-agent[data-placement=attached]
15.1　样式 body.conversation-agent[data-placement=attached]::before,body.conversation-agent[data-placement=attached]::after
16.1　样式 body.conversation-agent::before,body.conversation-agent::after
17.1　样式 #conversation-bar
18.1　样式 #conversation-bar button
19.1　样式 #conversation-model::after
20.1　样式 #conversation-models
21.1　样式 #conversation-models button
21.159　样式 #conversation-models button[aria-selected=true]
22.1　样式 #conversation-scroll
23.1　样式 #conversation-messages
24.1　样式 #conversation-messages .chat-entry
24.55　样式 #conversation-messages .chat-main
25.1　样式 #conversation-messages .chat-text:not(.work-transcript)
26.1　样式 #conversation-messages .chat-entry[data-thought=true] .chat-text
27.1　样式 body.conversation-agent #bottom-bar
28.1　样式 body.conversation-agent #input-dock
29.1　样式 body.conversation-agent #composer
30.1　样式 body.conversation-agent #message
31.1　样式 body.conversation-agent #composer .composer-actions #stop:not([hidden])
32.1　样式 .conversation-tool
33.1　样式 .conversation-tool>summary
33.127　样式 .conversation-tool>summary:hover
34.1　样式 .conversation-tool[data-state=running]>summary::before
35.1　样式 .conversation-tool-body
36.1　样式 .conversation-tool-body a
36.41　样式 .conversation-tool-body img
37.1　样式 .conversation-tool
38.1　样式 .conversation-tool::details-content
39.1　样式 .conversation-tool[open]::details-content
40.1　样式 #conversation-error
41.1　样式 body.conversation-agent[data-visible=false] .role-ring::before,body.conversation-agent[data-visible=false] .role-ring::after
43.1　条件或定义 @media(prefers-reduced-motion:reduce)
43.39　样式 .conversation-agent *
45.1　样式 #conversation-bar button
46.1　样式 #conversation-bar button:hover
47.1　样式 #conversation-models button
48.1　样式 #conversation-models button:is(:hover,:focus-visible)
49.1　样式 #conversation-models
50.1　样式 #conversation-models:popover-open
51.1　条件或定义 @starting-style
51.17　样式 #conversation-models:popover-open
52.1　样式 .conversation-tool-output
54.1　样式 body.conversation-agent[data-placement=attached]
55.1　样式 body.conversation-agent[data-placement=attached] #conversation-bar
56.1　样式 #conversation-bar
57.1　样式 #conversation-welcome[hidden]
58.1　样式 #conversation-welcome:not([hidden])
61.1　样式 body.conversation-agent[data-chat-layer=true]
61.47　变量 --chat-layer-top　48px
62.1　样式 body.conversation-agent[data-placement=attached]
62.50　变量 --chat-layer-top　0px
63.1　样式 body.conversation-agent #stage
64.1　样式 body.conversation-agent #conversation-bar
65.1　样式 body.conversation-agent #input-dock
66.1　样式 body.conversation-agent #ask-orb
68.1　样式 body.conversation-agent #conversation-scroll > .program-empty-identity > .role-ring
69.1　样式 body.conversation-agent #conversation-scroll > .program-empty-identity > .role-ring .role-face
70.1　样式 body.conversation-agent #conversation-scroll > .program-empty-identity .chat-name
74.1　样式 body.conversation-agent #bottom-bar #input-dock
75.1　条件或定义 @layer aieyra-workspace
78.2　样式 body.conversation-agent[data-chat-layer=true] #conversation-scroll.layered-chat-content
82.2　样式 body.conversation-agent[data-chat-layer=true] #bottom-bar.layered-chat-composer
85.2　条件或定义 @media(max-width:760px)
86.3　样式 body.conversation-agent[data-chat-layer=true] #conversation-scroll.layered-chat-content
90.3　样式 body.conversation-agent[data-chat-layer=true] #bottom-bar.layered-chat-composer
95.1　条件或定义 @media(max-width:760px)
96.2　样式 body.conversation-agent #conversation-scroll
97.3　变量 --eyra-avatar　min(var(--work-avatar,100px),18vw)
98.3　变量 --user-avatar　min(var(--work-user-avatar,70px),12.6vw)
99.3　变量 --chat-axis　calc(max(var(--eyra-avatar),var(--user-avatar) * 1.18) + 10px)
101.2　样式 body.conversation-agent #conversation-scroll :is(.program-empty-identity,.chat-entry.eyra,.aieyra-t-row)
102.2　样式 body.conversation-agent #conversation-scroll .chat-entry.user
104.1　条件或定义 @media(max-width:440px)
105.2　样式 #conversation-bar
106.2　样式 #conversation-bar button
107.2　样式 #conversation-models
108.2　样式 #conversation-models button
109.2　样式 body.conversation-agent #bottom-bar
111.1　条件或定义 @media(max-height:260px)
112.2　样式 body.conversation-agent
113.2　样式 body.conversation-agent[data-chat-layer=true]
113.48　变量 --chat-layer-top　34px
114.2　样式 #conversation-bar
115.2　样式 #conversation-bar button
116.2　样式 #conversation-models
117.2　样式 body.conversation-agent #bottom-bar
```

## conversation.html

`核心/OS/Client/Desktop/ui/conversation.html`

产品与共享层 · 原清单未列入

```text
4.1　标记 body.conversation-agent
4.51　标记 header#conversation-bar
4.81　标记 button#conversation-model　当前会话模型 · button
5.1　标记 div#conversation-models　listbox · 模型
6.1　标记 main#conversation-scroll　对话记录
6.63　标记 button#conversation-older.quiet
6.130　标记 div#conversation-messages
7.1　标记 footer#bottom-bar.bottom-bar
7.44　标记 div#input-dock
7.65　标记 section#composer.composer　group · 写下你的消息
8.1　标记 p#conversation-error　status
10.1　标记 div
```

## conversation.mjs

`核心/OS/Client/Desktop/ui/conversation.mjs`

产品与共享层 · 原登记消费 id.role-ring、id.empty-chat、fb.inline-feedback、ctrl.soft-scroll、box.choice-popover、motion.edge-trim、ctrl.composer、ctrl.paste-chip、id.chat-column、box.ask-user、ui.chat-stream

```text
41.40　创建或交互 document.getElementById　id
46.1　创建或交互 root.classList.add　'shared-chat-messages'
46.44　创建或交互 scroll.classList.add　'soft-scroll'
60.1　创建或交互 scroll.addEventListener　'scroll'
64.1　创建或交互 scroll.addEventListener　'pointerdown'
66.2　创建或交互 scroll.addEventListener　type
70.17　动态状态 $('message').disabled　true
75.13　创建或交互 document.createElement　'aside'
75.45　动态状态 stage.id　'stage'
79.17　创建或交互 document.createElement　'section'
83.18　创建或交互 document.createElement　'section'
93.43　创建或交互 document.querySelector　'.chat-layer-veil'
101.131　创建或交互 root.querySelector　'.chat-entry[data-work=true]'
109.2　动态状态 document.body.inert　closingDraft.wasInert
115.38　动态状态 document.body.inert　true
126.1　创建或交互 window.addEventListener　'beforeunload'
174.1　创建或交互 document.addEventListener　'eyra-media'
176.1　创建或交互 document.addEventListener　'eyra-attachment'
181.1　创建或交互 document.addEventListener　'aieyra:message-resend'
182.1　创建或交互 document.addEventListener　'aieyra:chat-retry'
184.59　创建或交互 document.body.style.setProperty　'--conversation-composer-height'
188.2　动态状态 document.body.dataset.form　'chat'
200.2　动态状态 stage.dataset.exposed　contactChatLayout(profile).position>50?'left':'right'
219.2　动态状态 $('stop').hidden　!busy()
219.27　动态状态 $('send').disabled　sending||(!decisions.active&&busy())||snapshot.read_only===true
219.110　动态状态 $('message').disabled　snapshot.read_only===true
219.224　动态状态 $('add-attachment').disabled　snapshot.read_only===true
219.279　动态状态 $('conversation-older').hidden　!(before?before>1:snapshot.has_older)
252.2　动态状态 $('conversation-model').disabled　snapshot?.read_only===true
254.2　创建或交互 $('conversation-models').replaceChildren　...settings.models.map(model=>{ const b=document.createElement('button');b.type='button';b.role='option';b.textContent=model.na…
255.11　创建或交互 document.createElement　'button'
255.114　动态状态 b.tabIndex　-1
255.128　动态状态 b.disabled　switchingModel
255.154　创建或交互 b.setAttribute　'aria-selected'
256.3　动态状态 b.onclick　async()=>{ if(switchingModel)return;switchingModel=true; for(const item of $('conversation-models').children)item.disabled=true…
258.56　动态状态 item.disabled　true
261.141　动态状态 item.disabled　false
261.214　创建或交互 $('conversation-models').querySelector　'[aria-selected=true]'
287.1　动态状态 $('send').onclick　send
287.24　动态状态 $('stop').onclick　async()=>{try{await call({action:'cancel',generation:snapshot.agent.generation});await poll();}catch(e){error(e.message);}}
311.1　创建或交互 $('message').addEventListener　'compositionstart'
312.1　创建或交互 $('message').addEventListener　'compositionend'
319.1　动态状态 $('conversation-model').onclick　async()=>{if(openingModel||switchingModel)return;if($('conversation-models').matches(':popover-open')){$('conversation-models')…
319.201　创建或交互 $('conversation-model').setAttribute　'aria-busy'
320.1　创建或交互 document.addEventListener　'keydown'
321.1　动态状态 $('conversation-older').onclick　async()=>{if(loadingOlder||!snapshot)return;loadingOlder=true;$('conversation-older').disabled=true;readingIntent.reset(false);…
321.95　动态状态 $('conversation-older').disabled　true
321.465　动态状态 $('conversation-older').disabled　false
322.1　创建或交互 document.addEventListener　'click'
323.54　动态状态 document.body.dataset.placement　value.placement
325.24　动态状态 document.body.dataset.visible　String(visible)
341.1　创建或交互 window.addEventListener　'beforeunload'
343.101　动态状态 document.body.dataset.placement　descriptor.placement
343.154　动态状态 document.body.dataset.visible　String(visible)
```

## eyra-float.mjs

`核心/OS/Client/Desktop/ui/eyra-float.mjs`

产品与共享层 · 原清单未列入 · 直接引用 desktop-shell.mjs

```text
43.14　创建或交互 body.ownerDocument.getElementById　'bottom-bar'
45.7　创建或交互 body.classList.contains　'composer-open'
54.53　动态状态 body.dataset.eyraFree　'false'
57.6　创建或交互 body.classList.contains　'native-eyra-overlay'
63.208　创建或交互 s.setProperty　key
66.65　创建或交互 body.ownerDocument.addEventListener　type
72.2　创建或交互 win.addEventListener　'resize'
73.13　创建或交互 body.ownerDocument.getElementById　'bottom-bar'
```

## eyra-instrument.mjs

`核心/OS/Client/Desktop/ui/eyra-instrument.mjs`

产品与共享层 · 原清单未列入 · 直接引用 eyra-presence.mjs、folded-overlay.mjs、folded-surface.mjs、app.mjs

```text
12.17　标记 div#presence.presence　status · Eyra 正在醒来
15.11　标记 span#presence-glyph.role-instrument-glyph
16.11　标记 img#presence-avatar
19.2　动态状态 node.innerHTML　 <div class="presence role-instrument" data-state="thinking" role="status">${halo}</div><span class="role-instrument-glyph" ari…
19.18　标记 div.presence.role-instrument　status
19.105　标记 span.role-instrument-glyph
19.167　标记 img.role-instrument-avatar
20.42　动态状态 instrument.dataset.role　role
21.27　创建或交互 node.querySelector　'.role-instrument-glyph'
21.79　创建或交互 node.querySelector　'.role-instrument-avatar'
23.51　动态状态 doc.getElementById('eyra-trigger').innerHTML　markup
23.51　创建或交互 doc.getElementById　'eyra-trigger'
25.13　创建或交互 doc.getElementById　'presence'
25.51　创建或交互 doc.getElementById　'presence-avatar'
26.214　创建或交互 node.querySelector　'.halo-code'
26.335　创建或交互 doc.getElementById　'presence-glyph'
29.13　创建或交互 doc.getElementById　'presence'
29.51　创建或交互 doc.getElementById　'presence-avatar'
30.92　创建或交互 node.style.setProperty　'--eyra-inner-color'
33.34　动态状态 node.dataset.ringEffect　doc.body.dataset.ringEffect
34.51　创建或交互 node.setAttribute　'aria-label'
35.13　创建或交互 node.querySelector　'.halo-code'
38.14　创建或交互 doc.getElementById　'presence-glyph'
38.95　动态状态 glyph.hidden　!value.glyph
39.2　动态状态 avatar.hidden　value.avatarHidden!==false
```

## eyra-presence-geometry.mjs

`核心/OS/Client/Desktop/ui/eyra-presence-geometry.mjs`

产品与共享层 · 原清单未列入 · 直接引用 eyra-presence.cjs、folded-surface.mjs、html-document.mjs

```text
1.1　界面模块 eyra-presence-geometry.mjs
```

## eyra-presence.css

`核心/OS/Client/Desktop/ui/eyra-presence.css`

产品与共享层 · 原清单未列入

```text
11.1　样式 html,body,body #screen
12.1　样式 body
12.15　变量 --fold-ring　104px
13.1　样式 body:not([data-visible=true])
14.1　样式 body #screen
16.1　样式 body[data-form=folded][data-eyra-placement] #screen #conversation #emergence
17.1　样式 body[data-form=folded][data-eyra-placement] #screen .presence-header
18.1　样式 body[data-visible=false] *,body[data-visible=false] *::before,body[data-visible=false] *::after
19.1　样式 body.reduce-motion *,body.reduce-motion *::before,body.reduce-motion *::after
21.1　样式 #presence-summary
22.1　样式 #presence-summary[hidden]
23.1　样式 #summary-body
```

## eyra-presence.html

`核心/OS/Client/Desktop/ui/eyra-presence.html`

产品与共享层 · 原清单未列入

```text
4.1　标记 body
4.77　标记 main#screen
4.95　标记 div#conversation
4.118　标记 section#emergence
4.142　标记 div.presence-header
4.171　标记 button#eyra-trigger　返回首页与 Eyra 聊天 · 返回首页与 Eyra 聊天 · button
4.275　标记 section#presence-summary
4.313　标记 div.presence-identity
4.344　标记 span#summary-name.chat-name
4.393　标记 span#summary-status.presence-work-status
4.461　标记 div#summary-body
```

## eyra-presence.mjs

`核心/OS/Client/Desktop/ui/eyra-presence.mjs`

产品与共享层 · 原清单未列入

```text
29.229　创建或交互 document.body.style.setProperty　'--fold-ring'
29.296　动态状态 document.body.dataset.ringEffect　value.effect
29.342　创建或交互 document.body.classList.toggle　'reduce-motion'
29.466　动态状态 document.body.dataset.working　!!summary?.label&&value.instrument?.data?.state!=='idle'?'true':'false'
29.568　动态状态 document.getElementById('presence-summary').hidden　!summary
29.568　创建或交互 document.getElementById　'presence-summary'
29.628　创建或交互 document.getElementById　'summary-name'
29.698　创建或交互 document.getElementById　'summary-status'
29.771　创建或交互 document.getElementById　'summary-body'
30.53　动态状态 document.body.dataset.visible　String(visible)
31.1　动态状态 document.getElementById('eyra-trigger').onclick　()=>{if(readyRevision)void api.home();}
31.1　创建或交互 document.getElementById　'eyra-trigger'
32.1　动态状态 document.getElementById('eyra-trigger').oncontextmenu　event=>{event.preventDefault();if(readyRevision)void api.input();}
32.1　创建或交互 document.getElementById　'eyra-trigger'
33.1　创建或交互 window.addEventListener　'pagehide'
```

## eyra-state.mjs

`核心/OS/Client/Desktop/ui/eyra-state.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs、desktop-shell.mjs、folded-overlay.mjs、layered-chat.mjs、voice-rotation.mjs

```text
167.7　创建或交互 doc.addEventListener　'dblclick'
173.38　创建或交互 doc.addEventListener　type
174.5　创建或交互 win.addEventListener　'blur'
191.3　创建或交互 node.addEventListener　'click'
191.40　创建或交互 node.addEventListener　'dblclick'
192.3　创建或交互 node.addEventListener　'pointerdown'
192.45　创建或交互 node.addEventListener　'pointermove'
192.87　创建或交互 node.addEventListener　'pointerup'
192.125　创建或交互 node.addEventListener　'pointercancel'
```

## folded-identity.mjs

`核心/OS/Client/Desktop/ui/folded-identity.mjs`

产品与共享层 · 原清单未列入 · 直接引用 layered-chat.mjs、artist.mjs

```text
7.37　创建或交互 doc.createElement　tag
7.60　动态状态 node.className　cls
8.14　界面构造 make　make('div',containerClass)
8.48　界面构造 make　make('button','chat-layer-avatar')
9.17　界面构造 make　make('div','chat-layer-details')
9.58　界面构造 make　make('div','chat-layer-summary')
10.14　界面构造 make　make('span','chat-layer-name')
10.52　界面构造 make　make('span','chat-layer-status')
11.14　界面构造 make　make('div','chat-layer-live chat-text')
12.24　创建或交互 avatar.setAttribute　'aria-label'
13.3　创建或交互 status.setAttribute　'role'
13.40　创建或交互 status.setAttribute　'aria-live'
16.3　创建或交互 summary.classList.add　'chat-name'
16.38　创建或交互 status.classList.add　'chat-work-status'
```

## folded-overlay.css

`核心/OS/Client/Desktop/ui/folded-overlay.css`

产品与共享层 · 原登记消费 token.glass

```text
12.1　样式 html,body,body #screen
13.1　样式 body:not([data-frame-ready=true])
14.1　样式 body
14.8　变量 --fold-left　8px
14.24　变量 --fold-bottom　8px
14.42　变量 --fold-ring　104px
14.60　变量 --composer-lift　0px
15.1　样式 body #screen
16.1　样式 body[data-form=folded][data-eyra-placement] #screen #conversation #emergence
17.1　样式 body[data-form=folded][data-eyra-placement] #screen #conversation #answer-stage
18.1　样式 body[data-form=folded][data-eyra-placement] #screen .presence-header
19.1　样式 body[data-compact=true][data-input=true][data-form=folded][data-eyra-placement] #screen #conversation #answer-stage
20.1　样式 body[data-form=folded][data-eyra-placement] #bottom-bar
21.1　样式 body[data-compact=true][data-form=folded][data-eyra-placement] #bottom-bar
23.1　样式 body[data-input=true][data-form=folded][data-eyra-placement] #screen #conversation #emergence
24.1　样式 body[data-input=true][data-form=folded][data-eyra-placement] #bottom-bar
26.1　样式 body[data-form=folded][data-eyra-placement] #screen #conversation #answer-stage
28.1　样式 body.composer-open[data-short-window=false][data-form=folded] #screen #conversation #answer-stage
30.1　样式 body.composer-open[data-form=folded][data-eyra-placement]:not([data-program-agent=true]) #bottom-bar #composer:not([hidden])
32.1　样式 body[data-form=folded][data-eyra-placement] #screen #conversation #answer-stage:not([hidden])
33.1　样式 body #overlay-error
34.1　样式 body #sub-overlay
34.129　变量 --eyra-avatar　var(--fold-ring)
34.160　变量 --thought-height　calc(var(--fold-ring) - 30px)
35.1　样式 body #sub-overlay .sub-overlay-main
36.1　样式 body #sub-overlay .chat-name
37.1　样式 body #sub-overlay .chat-text
38.1　样式 body #sub-overlay .role-face
39.1　样式 body.reduce-motion *,body.reduce-motion *::before,body.reduce-motion *::after
41.1　样式 body[data-caption=true][data-form=folded][data-eyra-placement] #screen #conversation #answer-stage
42.1　样式 body[data-caption=true] #screen #voice
43.1　样式 body[data-caption=true][data-short-window=true] #screen #voice
46.1　样式 body .ui-feedback
50.1　样式 body[data-portrait-only=true] .chat-layer-mini > :is(.chat-layer-details,.chat-layer-feed)
51.1　样式 body[data-form=folded] .chat-layer-mini[data-active=true] > :is(.chat-layer-details,.chat-layer-feed)
55.1　样式 body[data-form=folded] .chat-layer-mini > .chat-layer-details
60.1　样式 body[data-form=folded] .chat-layer-mini .chat-layer-live
61.1　样式 .chat-layer-mini:not([data-flight]) .chat-layer-avatar
62.1　样式 .chat-layer-mini:not([data-flight]) .chat-layer-avatar:focus-visible
65.1　样式 .chat-layer-mini:not([data-flight]) .chat-layer-avatar[data-attention]::after
73.1　样式 .chat-layer-mini:not([data-flight]) .chat-layer-avatar[data-attention=failure]::after
```

## folded-overlay.html

`核心/OS/Client/Desktop/ui/folded-overlay.html`

产品与共享层 · 原清单未列入

```text
4.1　标记 body
4.84　标记 main#screen
4.102　标记 div#conversation
4.125　标记 section#emergence
4.149　标记 div.presence-header
4.178　标记 button#eyra-trigger　双击查看历史 · 双击查看历史 · button
4.268　标记 section#answer-stage
4.302　标记 div.presence-identity
4.333　标记 span#eyra-name.chat-name
4.379　标记 span#eyra-work-status.presence-work-status
4.456　标记 div#voice.chat-text
5.1　标记 footer#bottom-bar.bottom-bar　输入区域
5.62　标记 div#input-dock
5.83　标记 section#composer.composer　group · 写下你的消息
5.188　标记 div#overlay-error　status
```

## folded-overlay.mjs

`核心/OS/Client/Desktop/ui/folded-overlay.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring、id.thought-view

```text
37.35　创建或交互 document.getElementById　id
40.1　动态状态 document.body.dataset.portalPresented　'false'
41.17　创建或交互 document.createElement　'div'
41.47　动态状态 voiceTabs.id　'voice-tabs'
41.73　动态状态 voiceTabs.className　'voice-tabs'
41.106　动态状态 voiceTabs.hidden　true
56.2　动态状态 document.body.dataset.frameRevision　String(revision)
56.55　动态状态 document.body.dataset.frameReady　'true'
58.11　创建或交互 document.createElement　'section'
58.53　创建或交互 document.createElement　'div'
58.91　创建或交互 document.createElement　'header'
58.132　创建或交互 document.createElement　'div'
59.1　动态状态 sub.id　'sub-overlay'
59.22　动态状态 sub.hidden　true
59.38　动态状态 subName.className　'chat-name'
59.68　动态状态 subText.className　'chat-text'
59.98　动态状态 subMain.className　'sub-overlay-main'
65.2　动态状态 sub.hidden　!value
66.2　动态状态 sub.style.bottom　value.bottom+'px'
68.2　动态状态 subText.dataset.textKind　value.thought?'thinking':'body'
85.1　创建或交互 document.addEventListener　'os-member-card'
90.44　动态状态 document.body.inert　true
96.2　动态状态 document.body.dataset.portalPresented　'false'
99.95　动态状态 document.body.dataset.frameReady　'false'
108.1　动态状态 $('eyra-trigger').oncontextmenu　event=>{event.preventDefault();action('toggle');}
110.1　创建或交互 $('message').addEventListener　'compositionstart'
111.1　创建或交互 $('message').addEventListener　'compositionend'
114.1　创建或交互 $('message').addEventListener　'input'
115.37　创建或交互 $('message').addEventListener　event
118.1　创建或交互 $('message').addEventListener　'keydown'
118.114　创建或交互 document.querySelector　'#composer-menu:not([hidden]):not([data-state=closing])'
120.181　创建或交互 document.querySelector　'#composer-menu:not([hidden]):not([data-state=closing])'
121.1　创建或交互 document.addEventListener　'keydown'
123.2　动态状态 document.body.hidden　!value.visible
123.38　动态状态 document.body.dataset.visible　String(value.visible)
123.90　动态状态 document.body.dataset.portalPresented　String(value.visible)
124.122　动态状态 document.body.dataset.frameReady　'false'
129.34　动态状态 document.body.inert　false
132.1　动态状态 $('send').onclick　()=>{if(editing)return;if(partnerControls.both()&&!$('message').value.trim()&&!frame.attachments?.length)return partnerControls…
133.1　动态状态 $('stop').onclick　()=>{if(!partnerControls.stopMenu($('stop')))action('stop');}
138.15　创建或交互 document.querySelector　'.chat-layer-mini .chat-layer-avatar'
144.15　动态状态 button.dataset.attention　attention
145.17　动态状态 button.dataset.tip　'展开对话 · '+description
146.17　创建或交互 button.setAttribute　'aria-description'
153.2　动态状态 document.body.hidden　false
154.78　动态状态 $('overlay-error').hidden　true
157.2　创建或交互 document.body.classList.toggle　'reduce-motion'
157.66　创建或交互 document.body.classList.toggle　'composer-open'
157.128　动态状态 document.body.dataset.input　String(value.input)
158.2　动态状态 document.body.dataset.ringEffect　value.effect||'pulse'
158.57　动态状态 document.body.dataset.compact　String(!!value.compact)
158.111　动态状态 document.body.dataset.shortWindow　String(!!value.shortWindow)
159.2　动态状态 document.body.dataset.thoughtAnimation　value.appearanceTheme?.settings?.thinking_animation||value.thoughtAnimation||'flow'
159.125　动态状态 $('voice').dataset.textKind　value.textKind||'body'
160.2　创建或交互 document.body.style.setProperty　'--fold-ring'
160.69　创建或交互 document.body.style.setProperty　'--overlay-input-height'
161.54　创建或交互 document.body.style.setProperty　key
163.22　动态状态 document.body.dataset.osAppearance　value.appearance
164.2　动态状态 document.body.style.fontFamily　value.fontFamily
164.50　动态状态 document.body.style.fontSize　value.fontSize
169.2　动态状态 document.body.dataset.portraitOnly　String(!!portraitOnly)
172.2　动态状态 document.body.dataset.decisionActive　String(!!value.decision)
174.2　创建或交互 $('eyra-trigger').setAttribute　'aria-expanded'
183.2　动态状态 document.body.dataset.working　String(!!value.active)
184.128　动态状态 $('eyra-work-status').hidden　!value.label
185.2　动态状态 $('answer-stage').hidden　!value.program&&!body&&!value.label
185.63　动态状态 document.body.dataset.caption　String(!!(body||value.label)&&!value.input)
185.137　动态状态 $('composer').hidden　!value.input
185.171　动态状态 $('stop').hidden　!value.active&&!value.partners?.secondary?.active
188.2　动态状态 $('add-attachment').disabled　!!value.attachmentPending||value.program&&(!value.configured||!value.ready)
188.107　动态状态 $('send').disabled　!!value.program&&(!value.configured||!value.ready)
188.177　动态状态 $('message').disabled　!!value.program&&(!value.configured||!value.ready)
189.194　动态状态 $('add-attachment').disabled　true
224.2　创建或交互 window.addEventListener　'resize'
230.1　创建或交互 window.addEventListener　'beforeunload'
```

## folded-surface.mjs

`核心/OS/Client/Desktop/ui/folded-surface.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
28.14　创建或交互 doc.getElementById　id
41.20　创建或交互 doc.body.classList.toggle　'native-eyra-overlay'
64.53　创建或交互 doc.getElementById　'dock-home'
114.63　动态状态 doc.body.dataset.homeNativeChat　String(nextHomePortal)
120.50　创建或交互 doc.body.classList.contains　'native-eyra-overlay'
120.101　创建或交互 doc.body.classList.add　'native-eyra-overlay'
132.139　创建或交互 doc.body.classList.contains　'reduce-motion'
152.1075　创建或交互 doc.getElementById　'aieyra-resource-theme'
156.87　创建或交互 doc.getElementById　'status-anchor'
172.426　创建或交互 doc.body.classList.remove　'native-eyra-overlay'
184.4　创建或交互 doc.addEventListener　'workspace-chat-layer-change'
184.64　创建或交互 doc.addEventListener　'workspace-view-change'
184.118　创建或交互 doc.addEventListener　'workspace-modal-change'
184.173　创建或交互 doc.addEventListener　'workspace-theme-change'
184.228　创建或交互 doc.defaultView.addEventListener　'resize'
185.160　动态状态 doc.body.dataset.homeNativeChat　'false'
```

## history-groups.mjs

`核心/OS/Client/Desktop/ui/history-groups.mjs`

产品与共享层 · 原清单未列入 · 直接引用 history-search.mjs、history.mjs

```text
1.1　界面模块 history-groups.mjs
```

## history-pages.mjs

`核心/OS/Client/Desktop/ui/history-pages.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button、ctrl.pagination、ctrl.control-icon · 直接引用 history.mjs

```text
60.12　创建或交互 doc.createElement　'nav'
60.44　创建或交互 doc.createElement　'button'
60.78　创建或交互 doc.createElement　'div'
60.114　创建或交互 doc.createElement　'span'
61.2　动态状态 nav.className　'hx-pagination ui-pages'
61.41　创建或交互 nav.setAttribute　'aria-label'
62.2　动态状态 toggle.dataset.aidebug　'history.pager'
62.62　动态状态 toggle.className　'hx-page-toggle ui-round-control'
62.113　创建或交互 toggle.setAttribute　'aria-expanded'
63.2　动态状态 strip.className　'hx-page-strip'
63.34　动态状态 strip.hidden　true
64.2　动态状态 numbersBox.className　'ui-page-numbers'
65.13　创建或交互 doc.createElement　'button'
65.46　创建或交互 doc.createElement　'button'
70.30　动态状态 strip.hidden　true
70.48　创建或交互 toggle.setAttribute　'aria-expanded'
74.2　动态状态 prev.onclick　()=>shift(-PAGE_WINDOW)
74.39　动态状态 next.onclick　()=>shift(PAGE_WINDOW)
77.3　动态状态 prev.disabled　busy||numbers[0]<=1
77.37　动态状态 next.disabled　busy||numbers.at(-1)>=pages
79.2　动态状态 toggle.onclick　()=>{if(!strip.hidden)return close();windowPage=page;paintStrip();strip.hidden=false;toggle.setAttribute('aria-expanded','true'…
79.83　动态状态 strip.hidden　false
79.102　创建或交互 toggle.setAttribute　'aria-expanded'
80.2　动态状态 nav.onkeydown　e=>{if(e.key==='Escape'&&!strip.hidden){e.preventDefault();e.stopPropagation();close(true);}}
81.2　动态状态 nav.onfocusout　e=>{if(e.relatedTarget&&!nav.contains(e.relatedTarget))close();}
84.94　创建或交互 toggle.setAttribute　'aria-label'
```

## history-search.mjs

`核心/OS/Client/Desktop/ui/history-search.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button、id.role-ring · 直接引用 history.mjs

```text
16.13　标记 svg
16.57　标记 circle
16.90　标记 path
26.2　创建或交互 node.replaceChildren
39.15　创建或交互 el　'mark'
47.12　创建或交互 el　'div'
47.51　创建或交互 el　'button'
47.116　创建或交互 el　'input'
48.16　创建或交互 el　'section'
48.60　创建或交互 el　'p'
48.103　创建或交互 el　'div'
49.2　动态状态 toggle.dataset.aidebug　'history.search'
49.63　动态状态 toggle.innerHTML　ICON
49.85　创建或交互 toggle.setAttribute　'aria-label'
49.128　动态状态 toggle.dataset.tip　'搜索历史消息'
49.156　创建或交互 toggle.setAttribute　'aria-expanded'
50.49　创建或交互 input.setAttribute　'aria-label'
50.111　动态状态 input.tabIndex　-1
51.2　创建或交互 status.setAttribute　'role'
51.39　创建或交互 status.setAttribute　'aria-live'
52.55　动态状态 results.hidden　true
52.75　动态状态 bar.dataset.open　'false'
56.35　动态状态 bar.dataset.open　String(open)
56.65　创建或交互 toggle.setAttribute　'aria-expanded'
56.115　动态状态 input.tabIndex　open?0:-1
58.85　创建或交互 list.replaceChildren
58.108　动态状态 results.hidden　true
63.14　创建或交互 el　'button'
63.73　创建或交互 el　'span'
63.113　创建或交互 el　'span'
65.17　创建或交互 el　'span'
65.59　创建或交互 el　'span'
66.14　创建或交互 el　'time'
67.22　动态状态 node.dataset.aidebug　'history.result'
67.60　动态状态 node.dataset.historyId　entry.id
67.111　创建或交互 accent.setAttribute　'aria-hidden'
68.16　创建或交互 el　'strong'
69.14　创建或交互 el　'span'
71.3　动态状态 node.onclick　async()=>{ const mine=++ticket;clearTimeout(timer);const current=()=>mine===ticket&&open; try{await locate(entry,current);} cat…
74.64　动态状态 status.hidden　false
80.30　动态状态 results.hidden　true
80.50　创建或交互 list.replaceChildren
82.3　动态状态 results.hidden　false
82.90　动态状态 status.hidden　false
89.4　创建或交互 list.replaceChildren　...hits.map(row)
90.91　动态状态 status.hidden　!status.textContent
93.41　创建或交互 list.replaceChildren
93.107　动态状态 status.hidden　false
96.2　动态状态 toggle.onclick　()=>setOpen(!open)
97.2　创建或交互 input.addEventListener　'input'
98.2　创建或交互 input.addEventListener　'keydown'
104.123　创建或交互 list.replaceChildren
104.146　动态状态 results.hidden　true
```

## history-selection.mjs

`核心/OS/Client/Desktop/ui/history-selection.mjs`

产品与共享层 · 原登记消费 box.dialog · 直接引用 history.mjs

```text
4.35　创建或交互 document.createElement　'button'
4.84　动态状态 b.className　'ui-content-button'
4.136　动态状态 b.dataset.aidebug　id
35.15　创建或交互 document.createElement　'mark'
35.46　动态状态 item.className　'hx-highlight'
42.55　创建或交互 doc.createElement　'div'
42.85　创建或交互 button　'复制'
42.128　创建或交互 button　'标记'
42.171　创建或交互 button　'修改'
43.2　动态状态 bar.className　'ui-menu hx-selection'
43.39　创建或交互 bar.setAttribute　'role'
43.74　创建或交互 bar.setAttribute　'aria-label'
61.3　动态状态 mark.hidden　edit.hidden=!canEdit
61.15　动态状态 edit.hidden　!canEdit
63.42　动态状态 bar.style.left　Math.max(6,Math.min(win.innerWidth-size.width-6,rect.left+(rect.width-size.width)/2))+'px'
64.3　动态状态 bar.style.top　Math.max(6,Math.min(win.innerHeight-size.height-6,rect.top>size.height+12?rect.top-size.height-6:rect.bottom+6))+'px'
67.2　动态状态 bar.onpointerdown　e=>{if(e.button===0)e.preventDefault();}
75.2　动态状态 copy.onclick　async()=>{const s=current,own=ticket;if(!s)return;try{await clipboardWriter(api)(s.value);if(own===ticket)hide();}catch(e){if(o…
76.2　动态状态 mark.onclick　async()=>{if(pending||!current)return;const s=current,own=ticket;pending=true;try{await submit(s,'message_mark');}catch(e){if(o…
77.2　动态状态 edit.onclick　()=>{ const s=current;if(!s||pending||dialog)return;hide();dialog=doc.createElement('dialog');dialog.className='contact-editor …
78.63　创建或交互 doc.createElement　'dialog'
78.91　动态状态 dialog.className　'contact-editor hx-edit'
78.133　创建或交互 dialog.setAttribute　'aria-label'
79.15　创建或交互 doc.createElement　'div'
79.46　创建或交互 doc.createElement　'h3'
79.76　创建或交互 doc.createElement　'textarea'
79.114　创建或交互 doc.createElement　'footer'
79.148　创建或交互 doc.createElement　'p'
79.178　创建或交互 button　'取消'
79.223　创建或交互 button　'保存'
80.3　动态状态 shell.className　'ce-shell'
80.75　创建或交互 field.setAttribute　'aria-label'
80.117　创建或交互 error.setAttribute　'role'
80.152　动态状态 error.hidden　true
82.3　动态状态 cancel.onclick　()=>controller?.close()
82.42　动态状态 save.onclick　async()=>{if(pending)return;const own=ticket;pending=true;field.readOnly=cancel.disabled=save.disabled=true;try{await submit(s,…
82.128　动态状态 cancel.disabled　save.disabled=true
82.144　动态状态 save.disabled　true
82.317　动态状态 error.hidden　false
82.392　动态状态 cancel.disabled　save.disabled=false
82.408　动态状态 save.disabled　false
86.67　创建或交互 doc.addEventListener　'selectionchange'
86.116　创建或交互 doc.addEventListener　'keydown'
86.157　创建或交互 win.addEventListener　'resize'
86.197　创建或交互 list.addEventListener　'pointerup'
```

## history.mjs

`核心/OS/Client/Desktop/ui/history.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring · 直接引用 agent-history-page.mjs、app.mjs

```text
40.13　创建或交互 el　'section'
40.46　创建或交互 el　'div'
40.80　创建或交互 el　'div'
40.117　创建或交互 el　'button'
41.23　创建或交互 latest.setAttribute　'aria-label'
41.84　动态状态 latest.hidden　true
42.2　动态状态 latest.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>'
42.20　标记 svg
42.64　标记 path
54.50　动态状态 list.hidden　true
54.67　动态状态 latest.hidden　true
55.8　动态状态 list.hidden　false
57.39　创建或交互 top.setAttribute　'aria-live'
59.107　创建或交互 list.querySelectorAll　'[data-history-id]'
61.28　创建或交互 h?.querySelector　':scope > .human-request'
66.25　创建或交互 list.querySelector　'[data-history-id="'+CSS.escape(saved.id)+'"]'
73.3　创建或交互 root.setAttribute　'aria-busy'
75.3　创建或交互 top.replaceChildren
75.25　动态状态 top.hidden　!text
76.14　创建或交互 el　'span'
77.46　创建或交互 el　'button'
77.95　动态状态 retry.onclick　()=>void load('page',pager.page)
91.14　创建或交互 el　'span'
92.31　创建或交互 node.style.setProperty　'--user-ring-color'
93.21　创建或交互 document.createElement　'img'
99.14　创建或交互 el　'div'
99.44　动态状态 node.dataset.historyId　row.id
99.74　动态状态 node.dataset.kind　row.kind
99.114　动态状态 node.dataset.state　row.state
101.18　创建或交互 el　'summary'
102.19　创建或交互 el　'span'
102.49　创建或交互 el　'strong'
102.129　创建或交互 el　'span'
103.44　创建或交互 el　'em'
104.19　创建或交互 el　'time'
107.18　创建或交互 el　'details'
107.63　创建或交互 el　'summary'
107.107　创建或交互 el　'div'
109.19　创建或交互 el　'span'
109.49　创建或交互 el　'strong'
109.67　创建或交互 el　'span'
109.140　创建或交互 el　'time'
112.15　创建或交互 el　'span'
112.45　创建或交互 el　'span'
112.95　创建或交互 el　'time'
115.57　创建或交互 el　'div'
115.90　动态状态 node.dataset.historyId　row.id
116.3　动态状态 node.tabIndex　-1
116.36　动态状态 node.dataset.selectionEditable　'true'
117.14　创建或交互 el　'div'
118.40　创建或交互 el　'strong'
121.106　创建或交互 text.classList.add　'user-md'
125.14　创建或交互 el　'time'
130.32　创建或交互 el　'small'
131.90　创建或交互 el　'button'
131.157　动态状态 button.onclick　()=>Promise.resolve(openDocument({id:row.document_id,task_id:task,history:true})).catch(error=>notice(error.message,true))
137.14　创建或交互 el　'article'
137.95　创建或交互 el　'div'
137.134　创建或交互 el　'header'
138.3　动态状态 node.dataset.speaker　group.speaker
138.38　动态状态 node.dataset.historyGroup　group.id
139.17　创建或交互 el　'span'
139.65　创建或交互 el　'time'
143.71　创建或交互 el　'div'
148.38　创建或交互 main.querySelectorAll　':scope > .hx-message > .hx-message-time'
148.104　动态状态 t.hidden　t.textContent===shown
153.27　创建或交互 el　'details'
153.64　动态状态 box.dataset.group　id
154.3　动态状态 box.ontoggle　()=>{if(box.open){openGroups.add(id);animateUI(steps,[{opacity:0,transform:'translateY(-4px)'},{opacity:1,transform:'translateY…
156.17　创建或交互 el　'summary'
157.18　创建或交互 el　'span'
157.48　创建或交互 el　'strong'
157.66　创建或交互 el　'span'
158.29　创建或交互 el　'em'
158.91　创建或交互 el　'em'
159.3　动态状态 box.dataset.state　running?'running':failed?'failed':'done'
160.15　创建或交互 el　'div'
167.17　创建或交互 el　'details'
167.60　创建或交互 el　'summary'
169.5　动态状态 group.ontoggle　()=>{if(group.open)openGroups.add(bookmark);else openGroups.delete(bookmark);}
188.24　创建或交互 c.node.querySelector　'details[open]'
202.72　创建或交互 el　'div'
210.3　创建或交互 list.replaceChildren　...children
213.35　动态状态 latest.hidden　search.active||!h||!pager.paged&&!pager.trimmed&&h.scrollHeight-h.scrollTop-h.clientHeight<70
214.2　动态状态 latest.onclick　()=>{const h=host();if(pager.paged||pager.trimmed){void load('reset');return;}if(h)h.scrollTo({top:pinned(h)?0:h.scrollHeight,b…
221.67　创建或交互 root.querySelector　'details.hx-receipt[open]'
233.17　创建或交互 list.querySelector　'[data-history-id="'+CSS.escape(entry.id)+'"]'
239.243　创建或交互 list.replaceChildren
241.117　创建或交互 scrollHost?.addEventListener　'scroll'
```

## layered-chat.css

`核心/OS/Client/Desktop/ui/layered-chat.css`

产品与共享层 · 原登记消费 token.glass

```text
14.1　条件或定义 @property --layer-input-height
15.1　条件或定义 @property --projection-stack-height
16.1　条件或定义 @property --chat-work-available-height
17.1　条件或定义 @property --chat-bottom-inset
18.1　条件或定义 @property --chat-input-left
19.1　样式 body[data-chat-layer=true]
19.30　变量 --chat-layer-top　var(--titlebar-height,48px)
19.75　变量 --work-ring　var(--eyra-avatar,110px)
21.1　样式 .chat-layer-veil
22.1　样式 .chat-layer-veil,.chat-layer-material
23.1　样式 .chat-layer-surface
25.1　样式 .chat-layer-veil.chat-layer-surface
26.1　样式 .chat-layer-mini,.chat-layer-fold
28.1　样式 body #screen>.chat-layer-veil
29.1　样式 body #screen>.chat-layer-fold
30.1　样式 body #screen>.chat-layer-mini
33.1　条件或定义 @layer aieyra-workspace
35.2　样式 body[data-chat-layer=true]:has(#os-home) :is(#screen,#os-home)
36.2　样式 body[data-chat-layer=true]:has(#os-home) #os-home
37.2　样式 body[data-view=home][data-chat-layer=true]:has(#os-home) #screen
38.2　样式 body[data-chat-layer=true]:has(#os-home) #stage.shared-work-surface
40.1　样式 body .chat-layer-summary
42.1　样式 .scoped-report-surface
43.1　样式 .scoped-report-surface[hidden]
44.1　样式 body #panel.agent-history-page
45.1　样式 body #panel.agent-history-page[hidden]
46.1　样式 .agent-history-page > header
47.1　样式 .agent-history-page h2
48.1　样式 .agent-history-page header svg
49.1　样式 .agent-history-page #panel-content
50.1　样式 body[data-agent-history=true] :is(.chat-layer-mini,.chat-layer-fold,#bottom-bar,#status-rail)
52.1　样式 body #screen #home-recent-work[hidden],body #screen #home-current-tool[hidden]
53.1　样式 body #screen #home-current-tool
54.1　样式 body #screen #home-current-tool .brief-disclosure
55.1　样式 body #screen #home-current-tool .brief-panel
56.1　条件或定义 @layer aieyra-workspace
57.2　样式 body[data-chat-layer=true] #screen #conversation[data-working=true]
58.2　样式 body #screen #conversation[data-working=true]>#conversation-content:has([data-working-input])
59.2　样式 body #screen #conversation #emergence[hidden]
60.2　样式 body #screen #conversation[data-working=true] #emergence[data-work=true]
61.2　样式 body #screen #conversation[data-working=true] #emergence #answer-stage
62.2　样式 body #screen #conversation[data-working=true] #emergence #voice[hidden]
63.2　样式 body #screen #home-recent-work
63.33　变量 --brief-face　clamp(24px,calc(var(--chat-small-avatar,48px) * .72),40px)
63.105　变量 --brief-gap　clamp(4px,calc(var(--chat-gap,16px) * .36),9px)
64.2　样式 body #screen #home-recent-work .chat-entry
65.2　样式 body #screen #home-recent-work .chat-avatar.archive
66.2　样式 body #screen #home-recent-work .chat-entry .chat-main
67.2　样式 body #screen #home-recent-work .chat-entry .chat-text
68.2　样式 body #screen #home-recent-work .brief-disclosure>summary
69.2　样式 body #screen #home-recent-work .chat-entry .chat-name
70.2　样式 body #screen #home-recent-work .chat-text
71.2　样式 body #screen #home-recent-work .brief-panel
73.1　样式 #home-recent-work:focus-visible
74.1　样式 #home-recent-work .chat-avatar.archive img
75.1　样式 .brief-batch-items
76.1　样式 .brief-batch-items>.brief-disclosure,.brief-batch-items>div
77.1　样式 :is(#home-current-tool,#home-recent-work) .brief-content
78.1　样式 :is(#home-current-tool,#home-recent-work) .brief-panel[data-kind=terminal] .brief-content
79.1　样式 :is(#home-current-tool,#home-recent-work) .raw-receipt
80.1　样式 :is(#home-current-tool,#home-recent-work) .raw-receipt pre
81.1　样式 body #composer .composer-plus > #home-return-bottom
86.1　样式 body #composer .composer-plus > #home-return-bottom:is(:hover,:focus-visible)
87.1　样式 body #composer .composer-plus > #home-return-bottom[data-unread]::after
90.1　样式 body #composer #home-return-bottom[hidden],body #composer .composer-plus:has(#composer-menu:not([hidden])) #home-return-bottom, body:has(.pair-menu:popover-open) #composer #home-return-bottom
92.1　条件或定义 @media(prefers-reduced-motion:reduce)
92.39　样式 #home-inbox .sd-row,#home-inbox .sd-row>*
93.1　样式 body.reduce-motion #home-inbox .sd-row,body.reduce-motion #home-inbox .sd-row>*
94.1　样式 .scoped-report-surface .document-header
95.1　样式 body .scoped-report-surface #document-content,body .scoped-report-surface #document-html
96.1　样式 body[data-program-agent=true] #status-rail
97.1　样式 body .chat-layer-fold
98.1　样式 .chat-layer-fold svg
99.1　样式 .chat-layer-mini
100.1　样式 body .chat-layer-avatar
101.1　样式 .chat-layer-avatar>.role-ring
102.1　样式 body[data-program-page=workspace][data-chat-expanded=true] .program-recent :is(.program-empty-identity,.chat-entry.eyra) .role-ring
103.1　样式 .chat-layer-details
104.1　样式 .chat-layer-summary
105.1　样式 .chat-layer-live
106.1　样式 .chat-layer-live :is(.work-transcript-block,.work-transcript-text)
109.1　样式 .chat-layer-mini
110.1　样式 .chat-layer-mini[data-dragging=true]
111.1　样式 .chat-layer-mini .chat-layer-details
112.1　样式 .chat-layer-mini[data-caption-side=left] .chat-layer-details
113.1　样式 .chat-layer-mini[data-caption-side=left] .chat-layer-summary
114.1　样式 .chat-layer-mini[data-caption-side=left] .chat-layer-live
115.1　样式 .chat-layer-mini .chat-layer-feed
116.1　样式 .chat-layer-mini[data-caption-side=left] .chat-layer-feed
117.1　样式 .chat-layer-mini .chat-layer-name
118.1　样式 .chat-layer-details[hidden],.chat-layer-live[hidden]
119.1　样式 .chat-layer-mini
120.1　样式 .chat-layer-mini[data-dragging=true],.chat-layer-mini[data-dragging=true] .chat-layer-avatar
121.1　样式 .chat-layer-feed
122.1　样式 .chat-layer-feed[hidden]
123.1　条件或定义 @layer aieyra-workspace
125.2　样式 .chat-layer-feed .chat-entry
134.1　样式 .chat-layer-feed .chat-text
135.1　样式 body[data-chat-expanded=true] .chat-layer-feed
136.1　样式 .chat-layer-name
137.1　样式 .chat-layer-status
138.1　样式 .chat-layer-mini[hidden],.chat-layer-fold[hidden],.chat-layer-veil[hidden],.chat-layer-status[hidden]
142.1　样式 body[data-chat-layer=true][data-chat-transition=waiting] .chat-layer-mini:not([data-flight=holding]), .chat-layer-mini[data-flight] :is(.chat-layer-details,.chat-layer-feed)
144.1　样式 body[data-chat-layer=true][data-chat-expanded=true][data-chat-transition=waiting] .chat-layer-surface
145.1　样式 body[data-chat-layer=true][data-chat-expanded=false] .chat-layer-surface
146.1　样式 body[data-chat-layer=true][data-chat-expanded=false]:not([data-chat-closing=true]) .chat-layer-surface
147.1　样式 body[data-chat-layer=true] #stage.shared-work-surface
148.1　样式 body[data-chat-layer=true] #presence-caption
149.1　样式 body[data-home-native-chat=true] :is(#conversation,#bottom-bar,.chat-layer-mini,.chat-layer-fold,.chat-layer-veil)
151.1　条件或定义 @layer aieyra-workspace
152.2　样式 body[data-view]:not([data-view=home]) #screen :is(#conversation-content,#conversation-queued,#home-recent-work,#home-current-tool), body[data-home-native-chat=true] #screen :is(#conversation-content,#con…
157.2　样式 body[data-view=home][data-chat-expanded=false]:not([data-chat-closing=true]) #screen #conversation-content
159.1　样式 body[data-chat-layer=true] .presence-work-status
160.1　样式 body[data-chat-layer=true][data-program-agent=true]
160.55　变量 --chat-layer-top　0px
161.1　样式 body[data-chat-layer=true][data-program-agent=true] :is(.program-panel-edge,.panel-collapse)
163.1　样式 body[data-chat-layer=true][data-program-agent=true][data-chat-closing=true] #bottom-bar
164.1　样式 body[data-chat-layer=true] #stage.shared-work-surface
165.1　样式 body[data-chat-layer=true] #stage.shared-work-surface>.stage-pane[data-kind=terminal]
165.89　变量 --terminal-background　transparent
166.1　样式 body[data-chat-layer=true] #stage.shared-work-surface>.stage-pane[data-kind=terminal]>.stage-head
167.1　样式 body[data-chat-layer=true] #stage.shared-work-surface>.stage-pane[data-kind=terminal]>.stage-body
168.1　样式 body[data-chat-layer=true] #stage .terminal-view-toolbar
169.1　样式 body[data-chat-layer=true] #stage .terminal-view-screen
172.1　样式 body[data-chat-layer=true] #stage.recent-projections,body #stage.recent-projections
173.1　样式 body #stage.recent-projections .projection-grid
174.2　变量 --side-room　var(--home-chat-right,var(--chat-right,32cqw))
180.1　样式 body #stage.recent-projections[data-exposed=left] .projection-grid
180.70　变量 --side-room　var(--home-chat-left,var(--chat-left,32cqw))
181.1　样式 body #stage.recent-projections .projection-grid>.projection-pane
186.1　样式 body #stage.recent-projections .projection-grid>.projection-pane[data-lead=true]
187.1　样式 body #stage.recent-projections .projection-grid>.projection-pane[data-assistant=true]
188.1　样式 body #stage.recent-projections[data-exposed=left] .projection-grid>.projection-pane
189.1　样式 body #stage.recent-projections[data-exposed=left] .projection-grid>.projection-pane[data-lead=true]
190.1　样式 body #stage.recent-projections .projection-pane[data-retiring=true]
191.1　样式 body #stage.recent-projections .stage-head
192.1　样式 body #stage.recent-projections .projection-body
193.1　样式 body #stage.recent-projections .projection-brief
194.1　样式 body[data-tool-projection=true] #screen>.chat-layer-veil, body.conversation-agent[data-tool-projection=true]>.chat-layer-veil, body[data-program-agent=true][data-tool-projection=true]>.chat-layer-veil
197.2　变量 --veil-left　var(--home-chat-left,max(24px,var(--chat-left,0px)))
198.2　变量 --veil-right　var(--home-chat-right,max(64px,var(--chat-right,0px)))
202.1　样式 .turn-tool-lines,.turn-assistant
203.1　样式 .turn-tool-lines
204.1　样式 .chat-entry[data-work=true] .turn-tool-lines
205.1　样式 body .chat-entry[data-work=true] .chat-name
206.1　样式 .chat-entry[data-work=true] .work-name
207.1　样式 .chat-entry .chat-work-status
208.1　样式 .chat-entry .chat-work-status[hidden]
209.1　样式 .chat-entry .brief-disclosure summary>span:not(.brief-dot)
210.1　样式 .chat-entry .brief-disclosure .brief-state
211.1　样式 .turn-tool-lines[hidden],.turn-assistant[hidden]
212.1　样式 .turn-tool-round
213.1　样式 .turn-tool-round[data-active=true]
214.1　样式 .turn-tool-lines .turn-tool-round
218.1　样式 .turn-tool-lines .turn-tool-round[data-active=true]
219.1　样式 .turn-tool-round[data-parallel]
220.1　样式 .turn-tool-round[data-parallel]::before
221.1　样式 .turn-tool-round[data-parallel] .turn-tool-call
222.1　样式 .turn-tool-call
223.1　样式 .turn-tool-call[data-active=false]
224.1　样式 .turn-tool-call[data-active=true]
225.1　样式 .work-transcript-block.turn-tool-round
226.1　样式 .work-transcript-block.turn-tool-round .work-transcript-text
227.1　样式 body .projection-report-text
228.1　样式 body #stage.recent-projections .projection-pane[data-kind=report]
229.1　样式 .turn-assistant
230.1　样式 body #screen #home-work-documents
231.1　样式 body #screen #home-work-documents[hidden],body[data-view]:not([data-view=home]) #home-work-documents
232.1　样式 .work-documents
233.1　样式 .work-documents[hidden],.work-documents details[hidden]
234.1　样式 .work-documents details
235.1　样式 .work-documents summary,.work-documents button
236.1　样式 .work-documents details[open]
237.1　样式 .work-documents details[open]>div
238.1　样式 .work-documents>div
239.1　样式 body[data-view=home] #status-rail :is(#plan-orb,#report-orb)
240.1　条件或定义 @layer aieyra-workspace
241.2　样式 body[data-view=home] #screen #home-work-documents:not([hidden])~#stage .projection-grid
242.2　样式 body[data-view=home] #screen:has(>#home-work-documents:not([hidden])) #conversation.layered-chat-content
243.2　样式 body[data-view=home] #screen #conversation #emergence[data-work=true], body[data-view=home] #screen #emergence[data-work=true] :is(#answer-stage,#voice)
246.1　条件或定义 @container (max-width:680px)
247.2　样式 body #stage.recent-projections:is([data-exposed],.recent-projections) .projection-grid
250.2　样式 body #stage.recent-projections:is([data-exposed],.recent-projections) .projection-grid[data-count="2"]
251.2　样式 body #stage.recent-projections:is([data-exposed],.recent-projections) .projection-grid[data-count="1"]
252.2　样式 body[data-chat-expanded=true] #stage.recent-projections:is([data-exposed],.recent-projections) .projection-grid
253.2　样式 body #stage.recent-projections:is([data-exposed],.recent-projections) .projection-grid>.projection-pane
254.2　样式 body #stage.recent-projections:is([data-exposed],.recent-projections) .projection-grid>.projection-pane[data-lead=true]
257.1　样式 body[data-chat-layer=true] #stage.recent-projections
257.56　变量 --recent-composer-height　var(--layer-input-height,48px)
258.1　样式 body[data-chat-expanded=false] #stage.recent-projections[data-compact-edge=bottom] .projection-grid
259.1　样式 body[data-chat-expanded=false] #stage.recent-projections[data-compact-edge=top] .projection-grid
260.1　条件或定义 @media(prefers-reduced-motion:reduce)
260.41　样式 .chat-layer-surface
264.1　条件或定义 @layer aieyra-workspace
265.2　样式 body[data-chat-layer=true] .layered-chat-content
268.2　条件或定义 @media (max-width: 720px)
269.3　样式 body[data-program-agent=true][data-chat-layer=true] .program-recent.layered-chat-content
270.4　变量 --program-avatar-limit　max(48px, calc(66vw - 163px))
271.4　变量 --eyra-avatar　min(var(--work-avatar, 142.86px), var(--program-avatar-limit))
272.4　变量 --user-avatar　min(var(--work-user-avatar, 100px), calc(var(--program-avatar-limit) * .7))
277.2　样式 body[data-chat-layer=true] .layered-chat-content .shared-chat-messages
278.2　样式 body[data-chat-layer=true] .layered-chat-content #conversation-content:empty + #emergence
279.2　样式 body[data-chat-layer=true] .layered-chat-composer
281.2　样式 body[data-view=home][data-chat-layer=true] :is(#screen,.layered-chat-composer)
282.3　变量 --home-chat-room　calc(100vw - var(--workspace-x,0px))
283.3　变量 --home-chat-margin　max(12px,calc((var(--home-chat-room) - 300px) / 2))
284.3　变量 --home-chat-left　min(var(--home-chat-margin),max(24px,var(--chat-left,0px)))
285.3　变量 --home-chat-right　min(var(--home-chat-margin),max(64px,var(--chat-right,0px)))
287.2　样式 body[data-view=home][data-chat-layer=true] #screen .layered-chat-content
291.2　样式 body[data-view=home][data-chat-layer=true] .layered-chat-composer
300.2　样式 body[data-chat-layer=true] :is(.program-panel-header,.panel-collapse,.program-panel-edge)
302.1　样式 body.coding-page[data-chat-layer=true] .layered-chat-composer #input-dock
303.1　样式 body.coding-page[data-chat-layer=true] .layered-chat-composer #composer
306.1　样式 body:is(.coding-page,[data-program-agent=true]) #status-rail
309.1　样式 body[data-scoped-report-open=true] #status-rail
311.1　条件或定义 @layer aieyra-workspace
312.2　样式 body #screen #conversation #emergence:is([data-work=true],[data-response=true])
313.2　样式 body #screen #emergence:is([data-work=true],[data-response=true]) .presence-header
314.2　样式 body #screen #emergence:is([data-work=true],[data-response=true]) #answer-stage
315.2　样式 body #screen #emergence:is([data-work=true],[data-response=true]) .presence-identity
316.2　样式 body #screen #emergence:is([data-work=true],[data-response=true]) #voice
317.2　样式 body #screen #conversation #emergence[data-work=true]
317.56　变量 --chat-work-limit　min(calc(var(--eyra-avatar,120px) * 2),max(var(--eyra-avatar,120px),var(--chat-work-available-height,100vh)))
318.2　样式 body #screen #emergence[data-work=true] #answer-stage
319.2　样式 body #screen #emergence[data-work=true] #voice
321.1　样式 .program-empty-identity
322.1　样式 .program-empty-identity[hidden]
323.1　样式 .program-empty-identity > .role-ring
324.1　样式 .program-empty-identity .chat-name
326.1　样式 .chat-bottom-flow > .program-empty-identity:not([hidden])
330.1　样式 .chat-bottom-flow > .program-empty-identity > .role-ring
```

## layered-chat.mjs

`核心/OS/Client/Desktop/ui/layered-chat.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon、id.role-ring · 直接引用 map.mjs、companion.mjs、conversation.mjs、folded-surface.mjs、program-agent-overlay.mjs 等 7 处

```text
132.119　创建或交互 doc.createElement　tag
132.142　动态状态 n.className　cls
133.13　界面构造 make　make('div','chat-layer-veil')
133.48　界面构造 make　make('button','chat-layer-fold ui-icon-button')
134.2　创建或交互 veil.setAttribute　'aria-hidden'
134.61　创建或交互 fold.setAttribute　'aria-label'
135.2　动态状态 fold.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/></svg>'
135.18　标记 svg
135.62　标记 circle
138.15　界面构造 make　make('div','chat-layer-tool-ticker')
138.63　界面构造 make　make('span','chat-layer-tool-ticker-line')
138.116　界面构造 make　make('span','chat-layer-tool-ticker-dot')
138.169　界面构造 make　make('span','chat-layer-tool-ticker-text')
139.2　动态状态 ticker.hidden　true
139.21　创建或交互 ticker.setAttribute　'role'
139.58　创建或交互 ticker.setAttribute　'aria-live'
139.100　创建或交互 ticker.setAttribute　'aria-atomic'
140.2　动态状态 tickerLine.tabIndex　0
140.24　创建或交互 tickerDot.setAttribute　'aria-hidden'
141.19　界面构造 make　make('span','chat-layer-tool-copy')
167.3　动态状态 ticker.hidden　true
175.3　动态状态 ticker.hidden　!visible
179.38　动态状态 ticker.dataset.state　next.state
181.39　创建或交互 tickerLine.setAttribute　'aria-label'
189.3　动态状态 live.hidden　!compactActive||!rows.length
197.28　动态状态 feed.hidden　true
198.18　界面构造 make　make('div','chat-layer-feed shared-chat-messages')
199.3　动态状态 feed.hidden　false
203.16　动态状态 feed.dataset.structure　structure
206.25　创建或交互 doc.getElementById　'conversation'
206.61　创建或交互 doc.getElementById　'chat-scroll'
206.96　创建或交互 doc.querySelector　'.program-recent'
206.142　创建或交互 doc.getElementById　'bottom-bar'
207.20　创建或交互 reading?.classList.contains　'chat-viewport'
208.2　创建或交互 reading?.classList.add　'layered-chat-content'
208.65　创建或交互 composer?.classList.add　'layered-chat-composer'
212.14　创建或交互 doc.getElementById　'stage'
216.21　创建或交互 stage?.classList.contains　'recent-projections'
216.70　创建或交互 stage?.classList.contains　'coding-flow'
223.39　动态状态 stage.dataset.compactEdge　edge
224.71　创建或交互 stage.style.setProperty　'--compact-projection-room'
226.216　创建或交互 node.style.setProperty　'--layer-input-height'
234.65　创建或交互 node.classList.add　'chat-layer-surface'
236.32　动态状态 mini.dataset.motion　value
236.58　动态状态 body.dataset.chatTransition　value
237.60　动态状态 mini.hidden　!enabled||(state.open&&!mini.dataset.flight)
237.117　动态状态 details.hidden　!compactActive
237.192　动态状态 ticker.hidden　true
237.241　动态状态 ticker.hidden　false
237.261　动态状态 fold.hidden　!enabled||!collapsible||!allowFold()
237.310　动态状态 veil.hidden　!enabled
237.358　动态状态 node.inert　enabled&&!state.open
237.390　创建或交互 avatar.setAttribute　'aria-expanded'
239.20　动态状态 hiddenSource.node.style.visibility　hiddenSource.visibility
240.92　动态状态 row.style.visibility　'hidden'
246.54　动态状态 mini.hidden　!enabled||state.open
246.87　动态状态 mini.inert　false
251.20　创建或交互 reading?.querySelectorAll　'.chat-entry.eyra:not(.brief) .role-ring, .program-empty-identity:not([hidden]) > .role-ring, #eyra-trigger > .role-ring, #eyra…
269.54　动态状态 mini.hidden　false
269.121　动态状态 mini.hidden　hidden
276.35　动态状态 mini.dataset.flight　'holding'
276.65　动态状态 mini.hidden　false
276.83　动态状态 mini.inert　true
303.5　动态状态 mini.dataset.flight　'true'
303.32　动态状态 mini.hidden　false
303.50　动态状态 mini.inert　state.open
375.38　动态状态 mini.dataset.captionSide　side
377.59　创建或交互 mini.style.setProperty　'--caption-room'
385.4　动态状态 mini.style.transform　transform
430.4　动态状态 mini.dataset.dragging　'true'
440.2　创建或交互 avatar.addEventListener　'dragstart'
441.2　创建或交互 mini.addEventListener　'pointerdown'
441.44　创建或交互 mini.addEventListener　'pointermove'
441.86　创建或交互 mini.addEventListener　'pointerup'
441.124　创建或交互 mini.addEventListener　'pointercancel'
441.166　创建或交互 mini.addEventListener　'lostpointercapture'
451.2　创建或交互 win.addEventListener　'resize'
452.2　动态状态 fold.onclick　()=>request(false)
474.16　动态状态 avatar.onclick　e=>{if(ignoreDragClick()){e?.preventDefault();return;}request(true);}
480.3　动态状态 mini.style.left　''
480.22　动态状态 mini.style.top　''
480.40　动态状态 mini.style.bottom　''
480.79　动态状态 mini.style.transform　''
501.126　动态状态 status.hidden　!compactActive||!label
501.163　动态状态 mini.dataset.active　String(compactActive)
501.205　动态状态 mini.dataset.surfaceScale　String(surfaceScale)
502.4　创建或交互 mini.style.setProperty　'--chat-tool-ticker-height'
503.4　创建或交互 mini.style.setProperty　'--chat-tool-ticker-gap'
504.155　创建或交互 mini.style.setProperty　key
505.38　创建或交互 mini.style.setProperty　'--chat-brief-preview-height'
505.167　动态状态 mini.style.left　miniPosition.x+'px'
505.203　动态状态 mini.style.bottom　miniPosition.bottom+'px'
505.246　动态状态 mini.style.top　'auto'
505.494　创建或交互 avatar.setAttribute　'aria-label'
507.548　创建或交互 node.style.setProperty　'--layer-input-height'
507.662　创建或交互 reading?.classList.remove　'layered-chat-content'
507.728　创建或交互 reading?.classList.remove　'chat-viewport'
507.771　创建或交互 composer?.classList.remove　'layered-chat-composer'
507.848　创建或交互 n.classList.remove　'chat-layer-surface'
507.889　动态状态 n.inert　false
```

## thought-view.mjs

`核心/OS/Client/Desktop/ui/thought-view.mjs`

产品与共享层 · 原登记实现 id.thought-view · 直接引用 library-preview.mjs、chat-column.mjs、companion.mjs、folded-overlay.mjs、work-transcript.mjs 等 7 处

```text
1.1　界面模块 thought-view.mjs
```

## turn-scope.mjs

`核心/OS/Client/Desktop/ui/turn-scope.mjs`

产品与共享层 · 原清单未列入 · 直接引用 chat-column.mjs、companion.mjs、conversation.mjs、eyra-state.mjs、home-work-turn.mjs

```text
1.1　界面模块 turn-scope.mjs
```
