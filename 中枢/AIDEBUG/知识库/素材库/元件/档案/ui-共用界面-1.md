# 界面 · 共用界面

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-conversation.css

`中枢/UI/agent-conversation.css`

产品与共享层 · 原清单未列入 · 直接引用 hub-window.html、workspace.css

```text
3.1　样式 .agent-conversation
14.1　样式 .agent-conversation *
15.1　样式 .agent-conversation-head,.agent-conversation-actions
16.1　样式 .agent-conversation-head
21.1　样式 .agent-conversation .agent-conversation-collapse
27.1　样式 .agent-conversation .agent-conversation-collapse:hover:not(:disabled)
30.1　样式 .agent-conversation .agent-conversation-collapse:active:not(:disabled)
33.1　样式 .agent-conversation .agent-conversation-collapse:disabled
36.1　样式 .agent-conversation-collapse svg
40.1　样式 .agent-conversation-body
41.1　样式 .agent-conversation-welcome
45.1　样式 .agent-conversation-welcome strong
49.1　样式 .agent-conversation-composer
51.3　变量 --composer-gap　clamp(10px,4cqw,24px)
59.1　样式 .agent-conversation-composer:focus-within
63.1　样式 .agent-conversation .agent-conversation-input
69.3　变量 --editor-min　clamp(32px,calc(12cqh + 2cqw),152px)
80.1　样式 .agent-conversation-actions
81.1　条件或定义 @container agent-conversation (max-width:320px) or (max-height:365px)
82.3　样式 .agent-conversation-head
83.3　样式 .agent-conversation-composer
84.3　样式 .agent-conversation-actions
85.3　样式 .agent-conversation-welcome strong
87.1　条件或定义 @container agent-conversation (max-height:365px)
88.3　样式 .agent-conversation .agent-conversation-input
89.5　变量 --editor-min　clamp(30px,calc(12cqh + 1cqw),52px)
93.1　条件或定义 @media(prefers-reduced-motion:reduce)
93.39　样式 .agent-conversation *
94.1　样式 body.reduce-motion .agent-conversation *
98.1　样式 .agent-conversation.agent-sidebar
105.1　样式 .agent-sidebar :is(.agent-sidebar-tools,.agent-conversation-composer)
108.1　样式 .agent-sidebar .agent-sidebar-tray
112.1　样式 .agent-sidebar .agent-sidebar-tray[data-open=true]
113.1　样式 .agent-sidebar .agent-sidebar-tools
116.1　样式 .agent-sidebar-tools>*
117.1　样式 .agent-sidebar-tools .agent-conversation-collapse
118.1　条件或定义 @media(prefers-reduced-motion:no-preference)
119.3　样式 body:not(.reduce-motion) .agent-sidebar-tray
121.1　样式 .agent-sidebar .agent-sidebar-resize
125.1　样式 .agent-sidebar-resize::after
129.1　样式 .agent-sidebar-resize:is(:hover,:focus-visible)::after,.agent-sidebar[data-resizing] .agent-sidebar-resize::after
132.1　样式 .agent-sidebar[data-resizing]
133.1　样式 .agent-sidebar .agent-conversation-composer
137.1　样式 .agent-sidebar .agent-conversation-actions
138.1　样式 .agent-sidebar .agent-conversation-input
142.1　样式 .agent-sidebar .agent-conversation-input::placeholder
143.1　条件或定义 @media(prefers-reduced-motion:no-preference)
144.3　样式 body:not(.reduce-motion) .agent-sidebar-resize::after
145.3　样式 body:not(.reduce-motion) .agent-sidebar
147.1　条件或定义 @keyframes agent-sidebar-in
147.29　样式 from
```

## agent-conversation.mjs

`中枢/UI/agent-conversation.mjs`

产品与共享层 · 原登记实现 box.agent-conversation · 直接引用 library-preview.mjs、agent-sidebar.mjs

```text
9.16　创建或交互 doc.createElement　tag
10.5　动态状态 node.className　'agent-conversation'+(name?'-'+name:'')
13.14　界面构造 make　make('section')
13.35　界面构造 make　make('header','head')
13.62　界面构造 make　make('div','body')
14.17　界面构造 make　make('div','welcome')
14.45　创建或交互 doc.createElement　'strong'
15.18　界面构造 make　make('div','composer')
15.47　界面构造 make　make('textarea','input')
15.76　界面构造 make　make('div','actions')
16.18　界面构造 make　make('button','collapse')
17.3　创建或交互 root.setAttribute　'aria-label'
19.3　创建或交互 collapse.setAttribute　'aria-label'
21.3　动态状态 collapse.innerHTML　'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4v12m11-11-5 5 5 5"/></svg>'
21.23　标记 svg
21.67　标记 path
22.3　创建或交互 collapse.addEventListener　'click'
28.3　创建或交互 input.setAttribute　'aria-label'
32.3　创建或交互 composer.addEventListener　'click'
```

## agent-sidebar.mjs

`中枢/UI/agent-sidebar.mjs`

产品与共享层 · 原登记实现 box.agent-sidebar · 直接引用 library-preview.mjs、model-picker.mjs、studio.mjs

```text
25.15　创建或交互 doc.createElement　'div'
25.45　创建或交互 doc.createElement　'div'
26.3　动态状态 tools.className　'agent-sidebar-tools'
27.3　动态状态 tray.className　'agent-sidebar-tray'
28.3　创建或交互 tools.setAttribute　'role'
29.3　创建或交互 tools.setAttribute　'aria-label'
37.5　动态状态 tray.inert　!open
38.5　动态状态 tray.dataset.open　String(open)
39.5　创建或交互 toolsButton?.setAttribute　'aria-expanded'
43.5　动态状态 tray.id　'sidebar-tools-'+crypto.randomUUID()
44.5　创建或交互 toolsButton.setAttribute　'aria-controls'
45.5　动态状态 toolsButton.onclick　()=>showTools(tray.inert)
46.5　动态状态 toolsButton.onkeydown　e=>{ if(e.key!=='ArrowDown')return; e.preventDefault();showTools(true); tools.querySelector('button:enabled')?.focus({preventSc…
49.7　创建或交互 tools.querySelector　'button:enabled'
56.3　创建或交互 root.classList.add　'agent-sidebar'
57.3　创建或交互 collapse.setAttribute　'aria-label'
59.34　创建或交互 doc.createElement　'div'
60.3　动态状态 grip.className　'agent-sidebar-resize'
61.3　动态状态 grip.tabIndex　0
62.3　创建或交互 grip.setAttribute　'role'
63.3　创建或交互 grip.setAttribute　'aria-orientation'
64.3　创建或交互 grip.setAttribute　'aria-label'
80.5　创建或交互 grip.setAttribute　'aria-valuemin'
81.5　创建或交互 grip.setAttribute　'aria-valuemax'
82.5　创建或交互 grip.setAttribute　'aria-valuenow'
83.5　创建或交互 grip.setAttribute　'aria-valuetext'
84.5　动态状态 root.style.width　size.pane+'px'
112.3　动态状态 grip.onpointerdown　e=>{ if(e.button!==0||!e.isPrimary||drag||!previous)return; e.preventDefault();e.stopPropagation(); grip.setPointerCapture(e.po…
117.5　动态状态 root.dataset.resizing　'true'
118.5　创建或交互 win.addEventListener　'keydown'
119.5　创建或交互 win.addEventListener　'blur'
121.3　动态状态 grip.onpointermove　move
122.3　动态状态 grip.onpointerup　e=>{ if(!drag||e.pointerId!==drag.id)return; const delta=e.clientX-drag.x; if(Math.abs(delta)>=1){drag.width=drag.start+delta;c…
128.3　动态状态 grip.onpointercancel　grip.onlostpointercapture=e=>{if(e.pointerId===drag?.id)cancel();}
128.24　动态状态 grip.onlostpointercapture　e=>{if(e.pointerId===drag?.id)cancel();}
129.3　动态状态 grip.ondblclick　e=>{e.preventDefault();commit(null);}
130.3　动态状态 grip.onkeydown　e=>{ if(!previous||drag||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return; const {min,max}=sidebarLimits(host.clientWidth),…
157.5　动态状态 box.style.left　editor.left-frame.left+2+'px'
158.5　动态状态 box.style.width　Math.min(416,Math.max(0,editor.width-4))+'px'
159.5　动态状态 box.style.bottom　bottom+'px'
160.5　动态状态 box.style.maxHeight　Math.max(0,Math.min(468,frame.height-bottom-10))+'px'
```

## chat-tool-stream.css

`中枢/UI/chat-tool-stream.css`

产品与共享层 · 原清单未列入 · 直接引用 conversation.html、folded-overlay.html、index.html

```text
15.1　样式 body.conversation-agent[data-chat-layer="true"] :is(.chat-layer-fold,.chat-layer-mini)
19.1　样式 body[data-shell-work="true"] #screen > .chat-layer-veil
23.1　样式 body[data-shell-work="true"][data-shell-pty="fullscreen"] #status-rail, body[data-shell-work="true"][data-shell-pty="fullscreen"] #conversation
28.1　样式 body[data-shell-work="true"][data-shell-pty="fullscreen"] #shell-work-stage.shell-work-stage
35.1　样式 body[data-view="home"] #screen #conversation, body[data-view="home"][data-chat-layer="true"] #screen #conversation.layered-chat-content, body.conversation-agent #conversation-scroll, body.conversation-ag…
48.1　样式 body[data-view="home"] #screen #conversation #conversation-content, body.conversation-agent #conversation-scroll #conversation-messages
52.1　样式 body[data-view="home"] #screen #conversation #conversation-content:empty
56.1　样式 body[data-view="home"] #screen #conversation #emergence, body[data-view="home"][data-chat-layer="true"] #screen #conversation #emergence
65.1　样式 body[data-view="home"] #screen #conversation #conversation-content:empty + #emergence, body[data-view="home"][data-chat-layer="true"] #screen #conversation #conversation-content:empty + #emergence
69.1　样式 body[data-view="home"] #screen #conversation #emergence .presence-header
73.1　样式 body[data-view="home"] #screen #conversation #emergence #presence-caption:empty, body[data-view="home"] #screen #conversation #emergence #voice-tabs[hidden], body[data-view="home"] #screen #conversation …
82.1　样式 body :is(#answer-stage[data-kind="thinking"] #voice, .chat-entry[data-thought="true"] .chat-text, .work-transcript-block[data-kind="thinking"] .work-transcript-text)
86.1　样式 body[data-view="home"] #screen #conversation #answer-stage[data-kind="thinking"] #voice
92.1　样式 body .thought-view
99.1　样式 body .thought-view .tv-titles
105.1　样式 body .thought-view .tv-flow
113.1　样式 body .thought-view .tv-text
118.1　样式 body .thought-view .tv-new
124.1　条件或定义 @keyframes aieyraThoughtCalmIn
125.3　样式 0%
126.3　样式 100%
130.1　样式 body .typing > :is(p,h1,h2,h3,h4,blockquote):last-child::after, body .typing > [data-content-schema="aieyra.content.quote/1"]:last-child > blockquote::after, body .typing > [data-content-schema="aieyra.c…
146.1　样式 body #voice.streaming::after
150.1　条件或定义 @keyframes aieyraStreamCaret
151.3　样式 0%, 100%
152.3　样式 50%
156.1　样式 :is(#eyra-work-status, .chat-work-status)[data-settled-label="true"]
163.1　样式 #conversation-content .chat-entry.eyra .role-ring, #conversation-messages .chat-entry.eyra .role-ring
165.3　变量 --eyra-light　#ffffff
167.1　样式 #conversation-content .chat-entry.eyra .role-ring .halo-edge, #conversation-messages .chat-entry.eyra .role-ring .halo-edge
178.1　样式 body[data-program-agent=true][data-program-expanded=true]:has(.program-recent .aieyra-tool-stream:not([hidden])) .chat-layer-veil
181.1　样式 .aieyra-tool-stream
184.3　变量 --tool-detail-size　max(12px,calc(var(--os-assistant-size,var(--chat-text,16px)) * .82))
185.3　变量 --tool-title-size　var(--os-assistant-size,var(--chat-text,16px))
186.3　变量 --tool-title-weight　var(--os-assistant-weight,600)
198.1　样式 .aieyra-tool-stream[hidden]
203.1　样式 body[data-aieyra-ceiling="locked"] :is(#conversation,#conversation-scroll).chat-bottom-flow::before
206.1　样式 body[data-view="home"][data-aieyra-ceiling="locked"] #screen #conversation, body[data-view="home"][data-chat-layer="true"][data-aieyra-ceiling="locked"] #screen #conversation.layered-chat-content, body.c…
218.1　样式 body[data-view="home"][data-aieyra-ceiling="locked"] #screen #conversation #conversation-content, body[data-view="home"][data-aieyra-ceiling="locked"] #screen #conversation #context-load-more
222.1　样式 body[data-view="home"][data-aieyra-ceiling="locked"] #screen #conversation #emergence, body[data-view="home"][data-chat-layer="true"][data-aieyra-ceiling="locked"] #screen #conversation #emergence
231.1　样式 body[data-view="home"][data-aieyra-ceiling="locked"] #screen #conversation #emergence::after
235.1　样式 body[data-view="home"][data-aieyra-ceiling="locked"] #screen #conversation #emergence #voice
239.1　样式 body.conversation-agent[data-aieyra-ceiling="locked"] #conversation-messages > .chat-entry:not(:last-child), body.conversation-agent[data-aieyra-ceiling="locked"] #conversation-older
245.1　样式 body[data-program-agent="true"][data-aieyra-ceiling="locked"] .program-recent, body[data-program-agent="true"][data-chat-layer="true"][data-aieyra-ceiling="locked"] .program-recent.layered-chat-content
253.1　样式 body[data-program-agent="true"][data-aieyra-ceiling="locked"] .program-recent > .program-messages
257.1　样式 body[data-program-agent="true"][data-aieyra-ceiling="locked"] .program-recent > .program-messages > .chat-entry:not([data-ceiling-anchor="true"]), body[data-program-agent="true"][data-aieyra-ceiling="loc…
261.1　样式 body[data-program-agent="true"][data-aieyra-ceiling="locked"] .program-recent > .program-messages > .chat-entry[data-ceiling-anchor="true"] .chat-text
266.1　样式 body[data-program-agent="true"][data-aieyra-ceiling="locked"] .program-recent > .aieyra-tool-stream
272.1　样式 body[data-aieyra-ceiling="locked"] .aieyra-tool-stream
282.1　样式 body[data-aieyra-ceiling="locked"] .aieyra-tool-stream:has(> .aieyra-delegate-panel)
286.1　样式 body[data-aieyra-ceiling="locked"] .aieyra-tool-stream::-webkit-scrollbar
293.1　样式 .aieyra-t-row
305.1　条件或定义 @keyframes aieyraToolIn
306.3　样式 0%
307.3　样式 100%
310.1　样式 .aieyra-t-icon
324.1　样式 .aieyra-t-icon svg.t-ring
332.1　样式 .aieyra-t-icon .t-edge
338.1　样式 .aieyra-t-icon .t-flow
347.1　样式 .aieyra-t-icon::after
356.1　样式 .aieyra-t-icon svg.t-glyph
365.1　样式 .aieyra-t-row[data-state="running"] .aieyra-t-icon .t-edge
368.1　样式 .aieyra-t-row[data-state="running"] .aieyra-t-icon .t-flow
372.1　样式 .aieyra-t-row[data-state="running"] .aieyra-t-icon::after
375.1　样式 .aieyra-t-row[data-state="running"] .aieyra-t-icon svg.t-glyph
378.1　样式 .aieyra-t-row[data-state="running"][data-kind="search"] .aieyra-t-icon svg.t-glyph
381.1　样式 .aieyra-t-row[data-state="running"][data-kind="patch"] .aieyra-t-icon svg.t-glyph
384.1　样式 .aieyra-t-row[data-state="running"][data-kind="plan"] .aieyra-t-icon svg.t-glyph
387.1　样式 .aieyra-t-row[data-state="running"][data-kind="web"] .aieyra-t-icon svg.t-glyph
390.1　样式 .aieyra-t-row[data-state="running"][data-kind="batch"] .aieyra-t-icon svg.t-glyph
393.1　条件或定义 @keyframes aieyraGlyphSearch
394.3　样式 0%, 100%
395.3　样式 35%
396.3　样式 70%
398.1　条件或定义 @keyframes aieyraGlyphPatch
399.3　样式 0%, 100%
400.3　样式 50%
402.1　条件或定义 @keyframes aieyraGlyphPlan
403.3　样式 0%, 100%
404.3　样式 50%
406.1　条件或定义 @keyframes aieyraGlyphBatch
407.3　样式 0%, 100%
408.3　样式 50%
410.1　样式 .aieyra-t-row[data-state="done"] .aieyra-t-icon .t-edge
413.1　样式 .aieyra-t-row:not([data-state="running"]) .aieyra-t-icon .t-flow, .aieyra-t-row[data-state="done"] .aieyra-t-icon::after
418.1　样式 .aieyra-t-row[data-state="done"] .aieyra-t-icon svg.t-glyph
422.1　样式 .aieyra-t-row[data-state="failed"] .aieyra-t-icon .t-edge
426.1　样式 .aieyra-t-row[data-severity="critical"] .aieyra-t-icon .t-edge
429.1　样式 .aieyra-t-row[data-severity="degraded"] .aieyra-t-icon .t-edge
433.1　样式 .aieyra-t-node-pills
439.1　样式 .aieyra-t-node-pill
452.1　样式 .aieyra-t-node-pill:hover, .aieyra-t-node-pill:focus-visible
457.1　样式 .aieyra-t-node-pill:focus-visible
461.1　样式 .aieyra-t-node-pill:active
464.1　样式 .aieyra-t-node-pill[data-severity="critical"]
468.1　样式 .aieyra-t-node-pill[data-severity="degraded"]
473.1　样式 body[data-program-page="center"] .aieyra-tool-stream
474.3　变量 --chat-axis　44px
478.1　条件或定义 @keyframes aieyraWhiteFlow
478.30　样式 to
479.1　条件或定义 @keyframes aieyraWhitePulse
480.3　样式 0%
481.3　样式 22%
482.3　样式 100%
484.1　条件或定义 @keyframes aieyraGlyphAlive
485.3　样式 0%, 100%
486.3　样式 50%
489.1　样式 .aieyra-t-main
498.1　样式 .aieyra-t-brief-line
507.1　样式 .aieyra-t-brief-line[aria-disabled=true]
508.1　样式 .aieyra-t-brief-line[role=button]:focus-visible
509.1　样式 .aieyra-t-brief-text
519.1　样式 .aieyra-t-row[data-state="done"] .aieyra-t-brief-text
522.1　样式 .aieyra-t-reaction
535.1　样式 .aieyra-t-reaction[hidden]
536.1　样式 .aieyra-t-meta
545.1　样式 .aieyra-t-row[data-state="running"] .aieyra-t-reaction
549.1　样式 .aieyra-t-row[data-state="done"] .aieyra-t-reaction
550.1　样式 .aieyra-t-row[data-state="failed"] .aieyra-t-reaction
554.1　样式 .aieyra-t-row[data-state="failed"] .aieyra-t-meta
556.1　样式 .aieyra-t-detail
572.1　样式 .aieyra-t-row[data-detail-state="collapsed"] .aieyra-t-detail
579.1　样式 .aieyra-t-row[data-detail-state="open"] .aieyra-t-detail, .aieyra-t-row[data-expanded="true"] .aieyra-t-detail
587.1　样式 .aieyra-t-fact
593.1　样式 .aieyra-t-verb
599.1　样式 .aieyra-t-fact-body
606.1　样式 .aieyra-t-code
616.1　样式 .aieyra-t-row[data-expanded="true"] .aieyra-t-code
619.1　样式 .aieyra-t-dim
626.1　样式 .aieyra-t-stream-wrap
633.1　样式 .aieyra-t-stream
644.1　样式 .aieyra-t-stream[data-clipped="true"]
648.1　样式 .aieyra-t-row[data-expanded="true"] .aieyra-t-stream
655.1　样式 .aieyra-t-row[data-expanded="true"] .aieyra-t-stream::-webkit-scrollbar
656.1　样式 .aieyra-t-clip-hint
669.1　样式 .aieyra-t-clip-hint:is(:hover,:focus-visible)
670.1　样式 .aieyra-t-clip-hint:focus-visible
671.1　样式 .aieyra-t-clip-hint:active
672.1　样式 .aieyra-t-clip-hint[hidden]
673.1　样式 .aieyra-t-line, .aieyra-t-diff-line
680.1　样式 .aieyra-t-diff-line.add
681.1　样式 .aieyra-t-diff-line.del
682.1　样式 .aieyra-t-diff-line.hunk
685.1　样式 .aieyra-t-web-list
692.1　样式 .aieyra-t-web-hit
693.1　样式 .aieyra-t-web-title
694.1　样式 .aieyra-t-web-site
695.1　样式 .aieyra-t-web-snippet
703.1　样式 .aieyra-t-row[data-expanded="true"] .aieyra-t-web-snippet
706.1　样式 .aieyra-t-img-row
707.1　样式 .aieyra-t-thumb
711.1　样式 .aieyra-t-thumb img
712.1　样式 .aieyra-t-thumb-scan
718.1　样式 .aieyra-t-row[data-state="done"] .aieyra-t-thumb-scan
719.1　条件或定义 @keyframes aieyraScan
720.3　样式 0%
721.3　样式 50%
722.3　样式 100%
725.1　样式 .aieyra-t-row[data-kind="patch"] .aieyra-t-detail, .aieyra-t-row[data-kind="plan"] .aieyra-t-detail
729.1　样式 .aieyra-t-row[data-kind="patch"] .aieyra-t-stream
732.1　样式 .aieyra-t-row[data-kind="thought"] .aieyra-t-brief-line, .aieyra-t-row[data-kind="prose"] .aieyra-t-brief-line
736.1　样式 .aieyra-t-row[data-kind="thought"] .aieyra-t-icon
741.1　样式 .aieyra-t-row[data-kind="thought"] .aieyra-t-brief-text
746.1　样式 .aieyra-t-row[data-kind="prose"] .aieyra-t-icon
751.1　样式 .aieyra-t-row[data-kind="prose"] .aieyra-t-brief-text
758.1　样式 .aieyra-t-batch-list
765.1　样式 .aieyra-t-row[data-expanded="true"] .aieyra-t-batch-list
771.1　样式 .aieyra-t-batch-item
780.1　样式 .aieyra-t-batch-dot
787.1　样式 .aieyra-t-batch-item[data-state="running"] .aieyra-t-batch-dot
791.1　样式 .aieyra-t-batch-item[data-state="done"] .aieyra-t-batch-dot
794.1　样式 .aieyra-t-batch-item[data-state="failed"] .aieyra-t-batch-dot
797.1　样式 .aieyra-t-batch-label
804.1　样式 .aieyra-t-batch-meta
812.1　样式 .aieyra-delegate-panel
829.1　样式 body[data-aieyra-ceiling="locked"] .aieyra-delegate-panel
836.1　条件或定义 @keyframes aieyraDelegateEnter
837.3　样式 0%
838.3　样式 100%
840.1　样式 .aieyra-delegate-panel[data-state="running"], .aieyra-delegate-panel[data-slow="true"], .aieyra-delegate-panel[data-state="done"], .aieyra-delegate-panel[data-state="failed"]
846.1　样式 .aieyra-delegate-avatar
853.1　样式 .aieyra-delegate-avatar > .role-ring
856.3　变量 --eyra-light　#ffffff
858.1　样式 .aieyra-delegate-avatar > .role-ring .role-face
861.1　样式 .aieyra-delegate-avatar > .role-ring .halo-edge, .aieyra-delegate-avatar > .role-ring .halo-flow
865.1　样式 .aieyra-delegate-main
871.1　样式 .aieyra-delegate-head
880.1　样式 .aieyra-delegate-dot
887.1　样式 .aieyra-delegate-panel[data-state="running"] .aieyra-delegate-dot
892.1　样式 .aieyra-delegate-panel[data-slow="true"] .aieyra-delegate-dot
896.1　样式 .aieyra-delegate-panel[data-state="done"] .aieyra-delegate-dot
899.1　样式 .aieyra-delegate-panel[data-state="failed"] .aieyra-delegate-dot
902.1　样式 .aieyra-delegate-name
909.1　样式 .aieyra-delegate-role
920.1　样式 .aieyra-delegate-status
929.1　样式 .aieyra-delegate-panel[data-slow="true"] .aieyra-delegate-status
932.1　样式 .aieyra-delegate-panel[data-state="done"] .aieyra-delegate-status
935.1　样式 .aieyra-delegate-count
940.1　样式 .aieyra-delegate-talk
948.1　样式 .aieyra-delegate-talk-line
957.1　样式 .aieyra-delegate-talk-line[data-speaker-role="leader"] .aieyra-delegate-speaker
960.1　样式 .aieyra-delegate-talk-line[data-speaker-role="worker"] .aieyra-delegate-speaker
963.1　样式 .aieyra-delegate-speaker
968.1　样式 .aieyra-delegate-quote
973.1　样式 .aieyra-delegate-steps
982.1　样式 .aieyra-delegate-step
992.1　样式 .aieyra-delegate-step[data-state="running"]
995.1　样式 .aieyra-delegate-step[data-state="failed"]
998.1　样式 .aieyra-delegate-step-glyph
1007.1　样式 .aieyra-delegate-step-glyph svg
1016.1　样式 .aieyra-delegate-step[data-state="running"] .aieyra-delegate-step-glyph
1020.1　样式 .aieyra-delegate-step[data-state="done"] .aieyra-delegate-step-glyph
1023.1　样式 .aieyra-delegate-step[data-state="failed"] .aieyra-delegate-step-glyph
1026.1　样式 .aieyra-delegate-step-label
1033.1　样式 .aieyra-delegate-step-badge
1042.1　样式 .aieyra-delegate-step-meta
1047.1　样式 .aieyra-delegate-empty
1052.1　样式 .aieyra-t-row[data-poll="true"] .aieyra-t-reaction
1058.1　样式 .aieyra-t-plan-banner
1065.1　样式 .aieyra-t-plan-mode
1078.1　样式 .aieyra-t-plan-mode[data-mode="goal"]
1083.1　样式 .aieyra-t-plan-bar
1091.1　样式 .aieyra-t-plan-bar > i
1098.1　样式 .aieyra-t-plan-pct
1103.1　样式 .aieyra-t-plan-doc
1110.1　样式 .aieyra-t-plan-changes
1116.1　样式 .aieyra-t-plan-change-tag
1125.1　样式 .aieyra-t-plan-phase
1132.1　样式 .aieyra-t-plan-step[data-changed="true"]
1136.1　条件或定义 @keyframes aieyraPlanFlash
1137.3　样式 0%
1138.3　样式 100%
1142.1　样式 .aieyra-t-plan-list
1143.1　样式 .aieyra-t-plan-step
1147.1　样式 .aieyra-t-plan-step[data-step-state="running"], .aieyra-t-plan-step[data-step-state="in_progress"]
1149.1　样式 .aieyra-t-plan-step[data-step-state="done"], .aieyra-t-plan-step[data-step-state="completed"]
1151.1　样式 .aieyra-t-plan-idx
1152.1　样式 .aieyra-t-plan-dot
1153.1　样式 .aieyra-t-plan-step:is([data-step-state="done"],[data-step-state="completed"]) .aieyra-t-plan-dot
1154.1　样式 .aieyra-t-plan-step:is([data-step-state="running"],[data-step-state="in_progress"]) .aieyra-t-plan-dot
1157.1　样式 .work-transcript-block[data-kind="thinking"][data-thought-settled="true"]
1160.1　样式 .work-transcript-block[data-kind="thinking"][data-thought-settled="true"] .work-transcript-text
1171.1　条件或定义 @media (prefers-reduced-motion:reduce)
1172.3　样式 .aieyra-tool-stream,.aieyra-tool-stream *,.aieyra-tool-stream *::after,.aieyra-tool-stream *::before, body .thought-view .tv-new, body .typing > :is(p,h1,h2,h3,h4,blockquote):last-child::after, body .typ…
1179.1　样式 body.reduce-motion .aieyra-tool-stream,body.reduce-motion .aieyra-tool-stream *, body.reduce-motion .aieyra-tool-stream *::before,body.reduce-motion .aieyra-tool-stream *::after, body.reduce-motion .thou…
1186.1　样式 body:is([data-visible="false"],[data-ui-hidden="true"]) .aieyra-tool-stream *, body:is([data-visible="false"],[data-ui-hidden="true"]) .aieyra-tool-stream *::before, body:is([data-visible="false"],[data-…
1201.1　样式 .chat-layer-details > .chat-layer-tool-ticker
1206.1　样式 .chat-layer-details:has(> .chat-layer-tool-ticker:not([hidden])) .chat-layer-live
1207.1　样式 .chat-layer-tool-copy
1208.1　样式 .chat-layer-mini .chat-layer-tool-ticker[hidden], body[data-chat-expanded="true"] .chat-layer-mini .chat-layer-tool-ticker, .chat-layer-mini[data-flight] .chat-layer-tool-ticker
1213.1　样式 .chat-layer-tool-ticker-line
1234.1　样式 .chat-layer-tool-ticker-line:focus-visible
1238.1　样式 .chat-layer-tool-ticker-dot
1245.1　样式 .chat-layer-tool-ticker[data-state="running"] .chat-layer-tool-ticker-dot
1249.1　样式 .chat-layer-tool-ticker[data-state="done"] .chat-layer-tool-ticker-dot
1252.1　样式 .chat-layer-tool-ticker[data-state="failed"] .chat-layer-tool-ticker-dot
1255.1　样式 .chat-layer-tool-ticker[data-state="failed"] .chat-layer-tool-ticker-line
1259.1　样式 .chat-layer-tool-ticker-text
1265.1　条件或定义 @media (prefers-reduced-motion: reduce)
1266.3　样式 .chat-layer-tool-ticker *, .chat-layer-tool-ticker-line
1268.1　样式 body.reduce-motion .chat-layer-tool-ticker *, body:is([data-visible="false"],[data-ui-hidden="true"]) .chat-layer-tool-ticker *
```

## chat-tool-stream.mjs

`中枢/UI/chat-tool-stream.mjs`

产品与共享层 · 原登记实现 ui.chat-stream · 直接引用 companion.mjs、conversation.mjs、folded-overlay.mjs、folded-surface.mjs、layered-chat.mjs 等 8 处

```text
22.3　动态状态 body.dataset.aieyraCeiling　owners.size > 0 ? 'locked' : 'free'
26.16　标记 rect
26.69　标记 path
27.14　标记 path
27.64　标记 circle
27.96　标记 circle
28.10　标记 path
28.44　标记 path
28.69　标记 path
28.90　标记 path
29.12　标记 circle
29.47　标记 path
30.11　标记 path
30.41　标记 path
31.11　标记 path
31.41　标记 path
31.65　标记 path
32.11　标记 rect
32.64　标记 circle
32.99　标记 path
33.9　标记 circle
33.42　标记 path
33.66　标记 path
33.107　标记 path
34.10　标记 path
34.30　标记 path
34.51　标记 path
34.74　标记 circle
34.109　标记 circle
34.143　标记 circle
35.9　标记 path
35.50　标记 path
36.12　标记 path
36.88　标记 path
37.11　标记 rect
37.60　标记 rect
37.110　标记 rect
37.160　标记 rect
38.13　标记 path
38.34　标记 path
38.54　标记 path
39.11　标记 path
39.34　标记 path
39.58　标记 path
40.12　标记 path
41.14　标记 circle
41.45　标记 circle
41.77　标记 circle
41.108　标记 path
42.12　标记 path
42.174　标记 circle
43.13　标记 path
43.59　标记 path
44.10　标记 path
45.10　标记 path
45.77　标记 path
114.16　创建或交互 doc.createElement　'div'
115.3　动态状态 icon.className　'aieyra-t-icon'
116.3　动态状态 icon.dataset.kind　kind
117.3　动态状态 icon.innerHTML　  <svg class="t-ring" viewBox="0 0 36 36" aria-hidden="true"> <circle class="t-edge" cx="18" cy="18" r="15.5"/> <circle class="…
118.5　标记 svg.t-ring
119.7　标记 circle.t-edge
120.7　标记 circle.t-flow
122.5　标记 svg.t-glyph
1067.16　创建或交互 doc.createElement　'div'
1068.3　动态状态 fact.className　'aieyra-t-fact'
1069.13　创建或交互 doc.createElement　'span'
1070.3　动态状态 v.className　'aieyra-t-verb'
1072.16　创建或交互 doc.createElement　'div'
1073.3　动态状态 body.className　'aieyra-t-fact-body'
1075.15　创建或交互 doc.createElement　'span'
1076.5　动态状态 c.className　'aieyra-t-code'
1081.15　创建或交互 doc.createElement　'span'
1082.5　动态状态 d.className　'aieyra-t-dim'
1094.16　创建或交互 doc.createElement　'div'
1095.3　动态状态 wrap.className　'aieyra-t-stream-wrap'
1096.15　创建或交互 doc.createElement　'div'
1097.3　动态状态 box.className　'aieyra-t-stream'
1099.22　创建或交互 doc.createElement　'div'
1100.5　动态状态 foldNote.className　'aieyra-t-dim'
1105.22　创建或交互 doc.createElement　'div'
1106.5　动态状态 headNote.className　'aieyra-t-dim'
1112.16　创建或交互 doc.createElement　'div'
1115.7　动态状态 el.className　'aieyra-t-diff-line' + (cls ? ' ' + cls : '')
1117.7　动态状态 el.className　'aieyra-t-line'
1124.3　动态状态 box.dataset.clipped　expandableCount > 0 && !expanded ? 'true' : 'false'
1128.16　创建或交互 doc.createElement　'button'
1130.3　动态状态 hint.className　'aieyra-t-clip-hint'
1131.3　动态状态 hint.hidden　expandableCount <= 0
1133.3　动态状态 hint.dataset.caption　collapsedHint
1142.15　创建或交互 doc.createElement　'div'
1143.3　动态状态 bar.className　'aieyra-t-node-pills'
1145.17　创建或交互 doc.createElement　'button'
1147.5　动态状态 btn.className　'aieyra-t-node-pill'
1148.5　动态状态 btn.dataset.nodeId　id
1149.5　动态状态 btn.dataset.severity　severity || 'info'
1158.3　创建或交互 detailEl.replaceChildren
1261.20　创建或交互 doc.createElement　'div'
1262.5　动态状态 banner.className　'aieyra-t-plan-banner'
1263.23　创建或交互 doc.createElement　'span'
1264.5　动态状态 modeBadge.className　'aieyra-t-plan-mode'
1265.5　动态状态 modeBadge.dataset.mode　mode
1269.19　创建或交互 doc.createElement　'span'
1270.7　动态状态 bar.className　'aieyra-t-plan-bar'
1271.20　创建或交互 doc.createElement　'i'
1272.7　动态状态 fill.style.width　 ${pct}%
1274.23　创建或交互 doc.createElement　'span'
1275.7　动态状态 pctText.className　'aieyra-t-plan-pct'
1280.23　创建或交互 doc.createElement　'span'
1281.7　动态状态 docPill.className　'aieyra-t-plan-doc'
1292.25　创建或交互 doc.createElement　'div'
1293.7　动态状态 changeRow.className　'aieyra-t-plan-changes'
1295.21　创建或交互 doc.createElement　'span'
1296.9　动态状态 tag.className　'aieyra-t-plan-change-tag'
1298.9　动态状态 tag.dataset.change　kindTag
1307.18　创建或交互 doc.createElement　'div'
1308.5　动态状态 list.className　'aieyra-t-plan-list'
1313.20　创建或交互 doc.createElement　'div'
1314.9　动态状态 ph.className　'aieyra-t-plan-phase'
1318.17　创建或交互 doc.createElement　'div'
1319.7　动态状态 s.className　'aieyra-t-plan-step'
1320.7　动态状态 s.dataset.stepState　step.state || 'pending'
1321.38　动态状态 s.dataset.changed　'true'
1322.21　创建或交互 doc.createElement　'span'
1323.7　动态状态 idxEl.className　'aieyra-t-plan-idx'
1324.19　创建或交互 doc.createElement　'span'
1325.7　动态状态 dot.className　'aieyra-t-plan-dot'
1327.19　创建或交互 doc.createElement　'span'
1341.20　创建或交互 doc.createElement　'div'
1342.7　动态状态 list.className　'aieyra-t-web-list'
1344.22　创建或交互 doc.createElement　'div'
1345.9　动态状态 item.className　'aieyra-t-web-hit'
1346.26　创建或交互 doc.createElement　'div'
1347.9　动态状态 titleRow.className　'aieyra-t-web-title'
1348.23　创建或交互 doc.createElement　'span'
1350.22　创建或交互 doc.createElement　'span'
1351.9　动态状态 site.className　'aieyra-t-web-site'
1356.22　创建或交互 doc.createElement　'div'
1357.9　动态状态 snip.className　'aieyra-t-web-snippet'
1415.20　创建或交互 doc.createElement　'div'
1416.7　动态状态 wrap.className　'aieyra-t-img-row'
1417.7　动态状态 wrap.innerHTML　 <div class="aieyra-t-thumb"><img alt="" /><span class="aieyra-t-thumb-scan" aria-hidden="true"></span></div>
1417.25　标记 div.aieyra-t-thumb
1417.53　标记 img
1417.67　标记 span.aieyra-t-thumb-scan
1418.7　创建或交互 wrap.querySelector　'img'
1464.50　创建或交互 doc.body.classList.contains　'reduce-motion'
1465.20　创建或交互 doc.createElement　'section'
1466.3　动态状态 viewport.className　'aieyra-tool-stream'
1467.3　创建或交互 viewport.setAttribute　'aria-label'
1468.3　动态状态 viewport.hidden　true
1500.10　动态状态 anim.onfinish　anim.oncancel = drop
1500.26　动态状态 anim.oncancel　drop
1514.25　动态状态 next.dataset.ceilingAnchor　'true'
1655.13　动态状态 rowEl.dataset.manual　'true'
1670.27　创建或交互 viewport.querySelectorAll　'.aieyra-t-brief-line[role="button"]:not([aria-disabled="true"])'
1687.3　创建或交互 viewport.addEventListener　'wheel'
1688.3　创建或交互 viewport.addEventListener　'keydown'
1736.52　动态状态 rec.panel.dataset.slow　String(slow)
1801.3　创建或交互 doc.addEventListener　'visibilitychange'
1814.17　创建或交互 entry.detailEl.querySelector　'.aieyra-t-stream'
1840.5　创建或交互 detailEl.replaceChildren
1841.18　创建或交互 doc.createElement　'div'
1842.5　动态状态 list.className　'aieyra-t-batch-list'
1843.5　动态状态 list.tabIndex　0
1844.5　创建或交互 list.setAttribute　'role'
1845.5　创建或交互 list.setAttribute　'aria-label'
1847.20　创建或交互 doc.createElement　'div'
1848.7　动态状态 item.className　'aieyra-t-batch-item'
1849.18　动态状态 item.dataset.digestKey　row.key
1850.7　动态状态 item.dataset.state　row.state
1851.7　动态状态 item.dataset.kind　row.kind
1852.19　创建或交互 doc.createElement　'span'
1853.7　动态状态 dot.className　'aieyra-t-batch-dot'
1854.21　创建或交互 doc.createElement　'span'
1855.7　动态状态 label.className　'aieyra-t-batch-label'
1857.20　创建或交互 doc.createElement　'span'
1858.7　动态状态 meta.className　'aieyra-t-batch-meta'
1868.40　动态状态 row.dataset.detailState　state
1869.44　动态状态 row.dataset.expanded　String(open)
1870.35　动态状态 detailEl.inert　collapsed
1871.61　创建或交互 control.setAttribute　'aria-expanded'
1872.23　创建或交互 detailEl.querySelectorAll　'.aieyra-t-clip-hint'
1874.7　动态状态 hint.previousElementSibling.dataset.clipped　String(!open)
1915.5　创建或交互 detailEl.replaceChildren
1919.20　创建或交互 doc.createElement　'div'
1920.7　动态状态 list.className　'aieyra-t-batch-list'
1921.7　动态状态 list.tabIndex　0
1922.7　创建或交互 list.setAttribute　'role'
1923.7　创建或交互 list.setAttribute　'aria-label'
1925.22　创建或交互 doc.createElement　'div'
1926.9　动态状态 item.className　'aieyra-t-batch-item'
1927.22　动态状态 item.dataset.digestKey　row.key
1928.9　动态状态 item.dataset.state　row.state
1929.21　创建或交互 doc.createElement　'span'
1930.9　动态状态 dot.className　'aieyra-t-batch-dot'
1931.23　创建或交互 doc.createElement　'span'
1932.9　动态状态 label.className　'aieyra-t-batch-label'
1934.22　创建或交互 doc.createElement　'span'
1935.9　动态状态 meta.className　'aieyra-t-batch-meta'
1947.19　创建或交互 doc.createElement　'section'
1948.5　动态状态 panel.className　'aieyra-delegate-panel'
1949.5　创建或交互 panel.setAttribute　'role'
1950.24　创建或交互 doc.createElement　'div'
1951.5　动态状态 avatarWrap.className　'aieyra-delegate-avatar'
1952.19　创建或交互 doc.createElement　'span'
1955.35　创建或交互 doc.createElement　'span'
1955.62　动态状态 fallback.className　'role-ring'
1958.18　创建或交互 doc.createElement　'div'
1959.5　动态状态 main.className　'aieyra-delegate-main'
1960.18　创建或交互 doc.createElement　'div'
1961.5　动态状态 head.className　'aieyra-delegate-head'
1962.17　创建或交互 doc.createElement　'span'
1963.5　动态状态 dot.className　'aieyra-delegate-dot'
1964.20　创建或交互 doc.createElement　'strong'
1965.5　动态状态 nameEl.className　'aieyra-delegate-name work-name'
1966.20　创建或交互 doc.createElement　'span'
1967.5　动态状态 roleEl.className　'aieyra-delegate-role'
1968.22　创建或交互 doc.createElement　'span'
1969.5　动态状态 statusEl.className　'aieyra-delegate-status'
1970.21　创建或交互 doc.createElement　'span'
1971.5　动态状态 countEl.className　'aieyra-delegate-count'
1974.20　创建或交互 doc.createElement　'div'
1975.5　动态状态 talkEl.className　'aieyra-delegate-talk'
1976.5　动态状态 talkEl.hidden　true
1977.21　创建或交互 doc.createElement　'div'
1978.5　动态状态 stepsEl.className　'aieyra-delegate-steps'
1979.21　创建或交互 doc.createElement　'div'
1980.5　动态状态 emptyEl.className　'aieyra-delegate-empty'
1981.5　动态状态 emptyEl.hidden　true
2058.5　动态状态 rec.panel.dataset.state　normState
2059.5　动态状态 rec.panel.dataset.work　String(active)
2060.5　动态状态 rec.panel.dataset.delegateId　String(d.id || '')
2061.5　创建或交互 rec.panel.setAttribute　'aria-label'
2067.7　动态状态 rec.ring.dataset.state　hState
2068.7　动态状态 rec.ring.dataset.ringEffect　identity.ring || 'orbit'
2069.7　创建或交互 rec.ring.setAttribute　'aria-label'
2074.5　动态状态 rec.roleEl.hidden　!roleLabel || roleLabel === name
2076.5　动态状态 rec.countEl.hidden　stepCount <= 0
2080.5　动态状态 rec.panel.dataset.slow　String(slow)
2095.19　创建或交互 doc.createElement　'div'
2096.7　动态状态 row.className　'aieyra-delegate-talk-line'
2097.7　动态状态 row.dataset.speakerRole　line.role
2098.19　创建或交互 doc.createElement　'span'
2099.7　动态状态 who.className　'aieyra-delegate-speaker'
2101.20　创建或交互 doc.createElement　'span'
2102.7　动态状态 body.className　'aieyra-delegate-quote'
2108.5　动态状态 rec.talkEl.hidden　talks.length === 0
2112.20　创建或交互 doc.createElement　'div'
2113.7　动态状态 item.className　'aieyra-delegate-step'
2114.7　动态状态 item.dataset.digestKey　s.key
2115.7　动态状态 item.dataset.kind　s.kind
2116.7　动态状态 item.dataset.state　s.state
2117.21　创建或交互 doc.createElement　'span'
2118.7　动态状态 glyph.className　'aieyra-delegate-step-glyph'
2119.7　动态状态 glyph.innerHTML　 <svg viewBox="0 0 24 24" aria-hidden="true">${TOOL_ICON_GLYPHS[s.kind] || TOOL_ICON_GLYPHS.shell}</svg>
2119.26　标记 svg
2120.21　创建或交互 doc.createElement　'span'
2121.7　动态状态 label.className　'aieyra-delegate-step-label'
2125.23　创建或交互 doc.createElement　'span'
2126.9　动态状态 badge.className　'aieyra-delegate-step-badge'
2130.20　创建或交互 doc.createElement　'span'
2131.7　动态状态 meta.className　'aieyra-delegate-step-meta'
2137.5　动态状态 rec.stepsEl.hidden　steps.length === 0
2139.5　动态状态 rec.emptyEl.hidden　!showEmpty
2157.5　动态状态 viewport.style.transition　''
2158.5　动态状态 viewport.style.opacity　''
2159.5　动态状态 viewport.style.transform　''
2160.5　创建或交互 viewport.replaceChildren
2163.5　动态状态 viewport.hidden　true
2171.17　创建或交互 doc.createElement　'div'
2172.5　动态状态 row.className　'aieyra-t-row'
2173.5　动态状态 row.dataset.kind　kind
2174.5　动态状态 row.dataset.state　normState
2175.5　动态状态 row.dataset.expanded　'false'
2176.5　动态状态 row.dataset.manual　'false'
2177.5　动态状态 row.dataset.detailState　'glance'
2180.18　创建或交互 doc.createElement　'div'
2181.5　动态状态 main.className　'aieyra-t-main'
2182.5　动态状态 main.innerHTML　 <div class="aieyra-t-brief-line"><span class="aieyra-t-brief-text"></span><span class="aieyra-t-reaction" hidden></span><span …
2182.23　标记 div.aieyra-t-brief-line
2182.56　标记 span.aieyra-t-brief-text
2182.97　标记 span.aieyra-t-reaction
2182.143　标记 span.aieyra-t-meta
2182.184　标记 div.aieyra-t-detail
2183.21　创建或交互 main.querySelector　'.aieyra-t-brief-text'
2184.24　创建或交互 main.querySelector　'.aieyra-t-reaction'
2185.20　创建或交互 main.querySelector　'.aieyra-t-meta'
2186.22　创建或交互 main.querySelector　'.aieyra-t-detail'
2187.19　创建或交互 main.querySelector　'.aieyra-t-brief-line'
2191.7　动态状态 detailEl.id　'tool-stream-detail-'+(++detailSequence)
2192.7　创建或交互 control.setAttribute　'role'
2193.7　创建或交互 control.setAttribute　'aria-controls'
2194.7　创建或交互 control.setAttribute　'aria-expanded'
2195.7　动态状态 control.tabIndex　0
2196.7　动态状态 control.onkeydown　e=>{ if(e.key!=='Enter'&&e.key!==' ')return; e.preventDefault();e.stopPropagation();if(!e.repeat)control.click(); }
2200.7　动态状态 control.onclick　toggle
2201.7　创建或交互 detailEl.addEventListener　'click'
2228.7　动态状态 row.dataset.manual　'true'
2240.34　动态状态 row.dataset.state　state
```

## chat-tool-stream.mjs

`中枢/UI/chat-tool-stream.mjs`

产品与共享层 · 原登记实现 ui.chat-stream · 直接引用 companion.mjs、conversation.mjs、folded-overlay.mjs、folded-surface.mjs、layered-chat.mjs 等 8 处

```text
2242.38　动态状态 reactionEl.hidden　!reaction
2250.42　动态状态 entry.row.dataset.manual　'false'
2251.33　动态状态 control.tabIndex　hasDetail?0:-1
2252.7　创建或交互 control.setAttribute　'aria-disabled'
2254.7　创建或交互 control.setAttribute　'aria-label'
2273.9　动态状态 viewport.style.transition　'opacity 260ms ease, transform 260ms ease'
2274.9　动态状态 viewport.style.opacity　'0'
2275.9　动态状态 viewport.style.transform　'translateY(6px)'
2288.7　动态状态 viewport.style.transition　''
2289.7　动态状态 viewport.style.opacity　''
2290.7　动态状态 viewport.style.transform　''
2292.24　动态状态 viewport.hidden　false
2330.11　动态状态 entry.row.dataset.state　'done'
2331.11　动态状态 entry.row.dataset.detailState　'collapsed'
2333.11　动态状态 entry.reactionEl.hidden　true
2363.9　动态状态 entry.row.dataset.poll　'true'
2396.9　动态状态 entry.row.dataset.operationId　op.id || op.call_id || ''
2398.25　动态状态 entry.row.dataset.severity　diagSeverity
```

## image-crop.mjs

`中枢/UI/image-crop.mjs`

产品与共享层 · 原登记实现 id.image-crop · 直接引用 library-preview.mjs、groups.mjs、profile-media.mjs、contacts.mjs、app-servers.mjs

```text
23.2　创建或交互 ctx.drawImage　image
31.79　动态状态 reader.onerror　()=>reject(Error('无法读取这张图片'))
31.124　动态状态 reader.onload　()=>resolve(reader.result)
39.30　创建或交互 doc.createElement　'dialog'
40.3　动态状态 dialog.className　'image-crop'+(round?' round':'')
40.53　创建或交互 dialog.setAttribute　'aria-label'
41.17　创建或交互 doc.createElement　'h2'
42.14　创建或交互 doc.createElement　'div'
42.39　动态状态 body.className　'crop-body'
43.15　创建或交互 doc.createElement　'div'
43.40　动态状态 stage.className　'crop-stage'+(round?' round':'')
43.89　动态状态 stage.style.aspectRatio　fw+' / '+fh
44.16　创建或交互 doc.createElement　'canvas'
44.77　动态状态 canvas.tabIndex　0
44.95　创建或交互 canvas.setAttribute　'aria-label'
46.17　创建或交互 doc.createElement　'div'
46.42　动态状态 actions.className　'crop-actions'
47.16　创建或交互 doc.createElement　'button'
47.65　动态状态 cancel.className　'quiet'
48.15　创建或交互 doc.createElement　'button'
59.31　创建或交互 stage.classList.remove　'dragging'
62.22　动态状态 image.onload　image.onerror=null
62.35　动态状态 image.onerror　null
74.3　动态状态 canvas.onpointerdown　e=>{ if(e.button!==0||e.isPrimary===false)return; const f=fw/(canvas.getBoundingClientRect().width||fw); drag={id:e.pointerId,x…
79.4　创建或交互 stage.classList.add　'dragging'
81.3　动态状态 canvas.onpointermove　e=>{if(!drag||drag.id!==e.pointerId)return;x+=(e.clientX-drag.x)*drag.f;y+=(e.clientY-drag.y)*drag.f;drag.x=e.clientX;drag.y=e.…
82.3　动态状态 canvas.onpointerup　canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag&&drag.id===e.pointerId)stopDrag();}
82.22　动态状态 canvas.onpointercancel　canvas.onlostpointercapture=e=>{if(drag&&drag.id===e.pointerId)stopDrag();}
82.45　动态状态 canvas.onlostpointercapture　e=>{if(drag&&drag.id===e.pointerId)stopDrag();}
84.4　创建或交互 win?.addEventListener　'blur'
85.4　创建或交互 doc.addEventListener　'visibilitychange'
86.4　创建或交互 doc.addEventListener　'workspace-view-before-change'
88.3　动态状态 canvas.onwheel　e=>{e.preventDefault();if(e.deltaY)resize(zoom+(e.deltaY<0?.08:-.08));}
89.3　创建或交互 dialog.addEventListener　'keydown'
90.3　动态状态 canvas.onkeydown　e=>{ if(['+','=','-'].includes(e.key)){e.preventDefault();resize(zoom+(e.key==='-'?-.1:.1));return;} const m={ArrowLeft:[10,0],…
95.3　动态状态 apply.onclick　()=>{ if(!current())return finish(null); try{ const out=doc.createElement('canvas');[out.width,out.height]=output; const outCtx…
98.15　创建或交互 doc.createElement　'canvas'
106.3　动态状态 cancel.onclick　()=>finish(null)
106.35　动态状态 dialog.oncancel　e=>{e.preventDefault();finish(null);}
107.3　动态状态 image.onload　()=>{ if(done||dialog.isConnected===false||!dialog.parentNode||!current())return finish(null); if(!(image.width>0&&image.height…
112.12　创建或交互 dialog.showModal
115.3　动态状态 image.onerror　()=>fail(Error('无法读取这张图片'))
```

## infinite-canvas.css

`中枢/UI/infinite-canvas.css`

产品与共享层 · 原清单未列入 · 直接引用 map.css、index.html

```text
1.1　样式 .canvas-surface
6.1　样式 .canvas-surface[data-dragging=true]
10.1　样式 .canvas-toolbar
11.3　变量 --canvas-hit　34px
11.21　变量 --canvas-gap　13px
12.3　变量 --canvas-ink　var(--ui-text,#f4f7fd)
16.1　样式 .canvas-toolbar::before
20.1　样式 .canvas-toolbar :is(.canvas-actions,.canvas-zoom)
21.1　样式 .canvas-toolbar:not([data-stacked])>.canvas-actions
22.1　样式 .canvas-toolbar:not([data-stacked])>.canvas-actions::after
25.1　样式 .canvas-toolbar[data-stacked]
29.1　样式 .canvas-toolbar[data-stacked]>.canvas-actions
30.1　样式 .canvas-toolbar[data-stacked]>.canvas-fit
31.1　样式 .canvas-toolbar[data-stacked]>.canvas-zoom
32.1　样式 body .canvas-toolbar button.ui-icon-button
39.1　样式 body .canvas-toolbar button.ui-icon-button[hidden]
40.1　样式 body .canvas-toolbar button.ui-icon-button>:is(svg,[data-icon])
44.1　样式 body .canvas-toolbar button.ui-icon-button:is(:hover,:focus-visible,[aria-pressed=true],[aria-expanded=true]):not(:disabled,[aria-disabled=true])
47.1　样式 body .canvas-toolbar button.ui-icon-button:focus-visible
48.1　样式 body .canvas-toolbar button.ui-icon-button:active:not(:disabled,[aria-disabled=true])>:is(svg,[data-icon])
49.1　样式 body .canvas-toolbar button.ui-icon-button:disabled
50.1　样式 .canvas-toolbar output
55.1　条件或定义 @container (max-width:390px)
56.3　样式 .canvas-toolbar
56.20　变量 --canvas-hit　32px
58.1　样式 body.reduce-motion .canvas-toolbar button.ui-icon-button, body.reduce-motion .canvas-toolbar button.ui-icon-button>*
60.1　条件或定义 @media (prefers-reduced-motion:reduce)
61.3　样式 body .canvas-toolbar button.ui-icon-button,body .canvas-toolbar button.ui-icon-button>*
64.1　样式 :root
64.7　变量 --canvas-radius　var(--ui-radius,9px)
64.44　变量 --canvas-ease　cubic-bezier(.16,.82,.22,1)
64.86　变量 --canvas-line　#ffffff4d
64.110　变量 --canvas-depth　0 8px 26px #0c14231c,inset 0 1px 0 #ffffff30
65.1　样式 [data-spatial-card]
66.1　样式 body button.canvas-resize
67.1　样式 body button.canvas-resize::after
68.1　样式 body button.canvas-resize:is(:hover,:focus-visible,:active)
69.1　样式 body button.canvas-resize:focus-visible
70.1　样式 body button.canvas-resize[data-left]
71.1　样式 body button.canvas-resize[data-axis=x]
72.1　样式 body button.canvas-resize[data-axis=x]::after
73.1　样式 [data-resizing]
74.1　样式 [data-canvas-focus]
78.1　条件或定义 @media(forced-colors:active)
78.30　样式 [data-canvas-focus]
79.1　样式 body.reduce-motion [data-spatial-card]
80.1　条件或定义 @media(prefers-reduced-motion:reduce)
80.39　样式 [data-spatial-card]
```

## infinite-canvas.mjs

`中枢/UI/infinite-canvas.mjs`

产品与共享层 · 原登记实现 box.infinite-canvas · 直接引用 library-preview.mjs、map.mjs、code.mjs、operations.mjs、launcher.mjs 等 11 处

```text
28.39　创建或交互 doc.createElement　'div'
29.3　创建或交互 root.classList.add　'canvas-toolbar'
30.3　创建或交互 root.setAttribute　'data-local-zoom'
31.3　动态状态 group.className　'canvas-zoom'
33.18　创建或交互 doc.createElement　'button'
36.5　动态状态 button.onclick　click
42.3　创建或交互 frame.classList.add　'canvas-fit'
43.15　创建或交互 doc.createElement　'output'
44.3　创建或交互 scale.setAttribute　'aria-label'
45.3　创建或交互 scale.setAttribute　'aria-live'
64.38　动态状态 minus.disabled　value<=min
65.37　动态状态 plus.disabled　value>=max
72.21　创建或交互 root.querySelector　'.canvas-actions'
75.7　创建或交互 root.toggleAttribute　'data-stacked'
79.7　动态状态 minus.onclick　plus.onclick=frame.onclick=null
79.21　动态状态 plus.onclick　frame.onclick=null
79.34　动态状态 frame.onclick　null
135.7　动态状态 motion.onfinish　motion.oncancel = () => playing.delete(motion)
135.25　动态状态 motion.oncancel　() => playing.delete(motion)
169.5　创建或交互 current?.setAttribute　'data-canvas-focus'
190.7　动态状态 node.style.scale　Math.abs(value - 1) < 1e-8 ? scaled.get(node) : String(value)
196.41　动态状态 node.style.scale　scale
205.3　创建或交互 surface.addEventListener　'pointerdown'
214.3　创建或交互 surface.addEventListener　'pointermove'
215.3　创建或交互 surface.addEventListener　'pointerup'
216.3　创建或交互 surface.addEventListener　'pointercancel'
217.3　创建或交互 surface.addEventListener　'click'
229.3　创建或交互 doc?.addEventListener　'keydown'
234.3　创建或交互 doc?.addEventListener　'pointerdown'
237.3　创建或交互 doc?.addEventListener　'visibilitychange'
238.3　创建或交互 doc?.addEventListener　'workspace-view-before-change'
239.3　创建或交互 win?.addEventListener　'blur'
240.3　创建或交互 win?.addEventListener　'pagehide'
242.8　创建或交互 signal?.addEventListener　'abort'
433.46　创建或交互 surface.addEventListener　type
566.3　创建或交互 win?.addEventListener　'blur'
567.3　创建或交互 win?.addEventListener　'pagehide'
568.3　创建或交互 doc?.addEventListener　'visibilitychange'
569.3　创建或交互 doc?.addEventListener　'workspace-view-before-change'
```

## os-window-shell.css

`中枢/UI/os-window-shell.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
3.1　样式 .os-window-layer
4.1　样式 .os-window-shade
5.1　样式 .os-window-frame
7.1　样式 :is(#os-home,#os-tasks,.os-window-plane)
8.2　变量 --os-glass-weight　clamp(56%,calc(100% - var(--space-veil,.12) * 64%),100%)
9.2　变量 --os-window-glass　var(--glass-sheen,none),color-mix(in srgb,var(--ui-glass,rgba(18,23,34,.82)) var(--os-glass-weight),var(--glass-tint,rgba(22,29,40,.32)))
11.1　样式 .os-float-layer[inert] .os-float
12.1　样式 .os-float[data-moving] .os-caption,.os-float[data-moving] .os-caption-icon[role=button]
13.1　样式 :is(#system-windows,.os-window-plane) .os-float-layer
14.1　样式 :is(#system-windows,.os-window-plane) .os-float-layer[hidden],:is(#system-windows,.os-window-plane) .os-float>[hidden]
15.1　样式 :is(#system-windows,.os-window-plane) .os-float
26.1　样式 :is(#system-windows,.os-window-plane) .os-float[data-active]
27.1　样式 :is(#system-windows,.os-window-plane) .os-float[data-maximized=true]
28.1　样式 .os-caption
31.1　样式 .os-caption strong
32.1　样式 .os-caption-project
33.1　样式 .os-caption-icon,.os-caption-control
34.1　样式 .os-caption-icon
35.1　样式 .os-caption-project:not(:empty)
36.1　样式 .os-caption-icon[role=button]:hover,.os-caption-icon[role=button]:focus-visible
37.1　样式 .os-float[data-spatial-card] .os-caption
38.1　样式 .os-float[data-spatial-card] .os-caption strong
39.1　样式 .os-float[data-spatial-card] .os-caption-icon
40.1　样式 .os-float[data-spatial-card] .os-caption-control
41.1　样式 .os-float[data-spatial-card] .os-caption-icon:active
42.1　样式 .os-float[data-spatial-card]>.os-card-surface
43.1　样式 .os-caption svg
44.1　样式 .os-caption-control svg
45.1　样式 .os-caption-control
46.1　样式 .os-float:not([data-active]) .os-caption:not(:hover,:focus-within) .os-caption-control
47.1　样式 .os-caption-control:is(:hover,:focus-visible)
48.1　样式 .os-caption-control:focus-visible
49.1　样式 .os-caption-control:active
50.1　样式 .os-caption-control[data-window-action=close]:is(:hover,:focus-visible)
51.1　条件或定义 @container system-program (max-width:280px)
52.2　样式 .os-caption
53.2　样式 .os-caption strong
54.2　样式 .os-caption-project
55.2　样式 .os-caption-icon
56.2　样式 .os-caption-control
58.1　样式 :is(#system-windows,.os-window-plane) .os-float[data-maximized=true] .os-window-grip
59.1　样式 .os-window-grip
60.1　样式 .os-window-grip[data-edge=e],.os-window-grip[data-edge=w]
61.1　样式 .os-window-grip[data-edge=s],.os-window-grip[data-edge=n]
62.1　样式 .os-window-grip[data-edge^=s]
63.1　样式 .os-window-grip[data-edge^=n]
64.1　样式 .os-window-grip[data-edge$=e]
65.1　样式 .os-window-grip[data-edge$=w]
66.1　样式 .os-window-grip:is([data-edge=se],[data-edge=ne],[data-edge=sw],[data-edge=nw])
67.1　样式 .os-window-grip[data-edge=se]
74.1　样式 .os-window-grip[data-edge=se]:hover
75.1　条件或定义 @media(prefers-reduced-motion:no-preference)
76.2　样式 body:not(.reduce-motion) .os-caption-control
77.2　样式 body:not(.reduce-motion) .os-float:not([data-moving])
79.1　条件或定义 @media(prefers-reduced-motion:reduce)
80.2　样式 .os-caption-control,.os-float
82.1　样式 body.reduce-motion .os-caption-control,body.reduce-motion .os-float
84.1　样式 body dialog:where(.contact-editor,[aria-labelledby],.os-window-frame):not([data-fullscreen],.image-viewer)
90.1　样式 body dialog:where(.contact-editor,[aria-labelledby],.os-window-frame) :where(input,textarea,button,select):focus-visible
93.1　样式 body dialog:where(.contact-editor,[aria-labelledby],.os-window-frame)::backdrop
```

## os-window-shell.mjs

`中枢/UI/os-window-shell.mjs`

产品与共享层 · 原登记实现 box.os-window · 直接引用 board-observer.mjs、library-preview.mjs、system-tasks.mjs、viewer.mjs

```text
6.38　动态状态 node.inert　true
7.2　动态状态 node.inert　false
13.15　创建或交互 doc.createElement　'div'
13.46　创建或交互 doc.createElement　'section'
14.3　动态状态 layer.className　'os-window-layer'+(modal?' os-window-shade':'')
15.3　动态状态 frame.className　'os-window-frame '+className
15.48　动态状态 frame.tabIndex　-1
16.3　创建或交互 frame.setAttribute　'role'
16.39　创建或交互 frame.setAttribute　'aria-label'
17.13　创建或交互 frame.setAttribute　'aria-modal'
17.53　动态状态 layer.dataset.canvasModal　''
27.5　动态状态 node.inert　true
36.9　动态状态 node.inert　suspendedLayers.has(node)?true:lock.original
60.3　创建或交互 layer.addEventListener　'pointerdown'
61.3　创建或交互 frame.addEventListener　'keydown'
63.21　创建或交互 frame.querySelectorAll　'button,input,select,textarea,a[href],[tabindex]'
71.12　创建或交互 frame.addEventListener　'focusin'
90.12　动态状态 frame.style.transformOrigin　(p.x+p.width/2-r.x)+'px '+(p.y+p.height/2-r.y)+'px'
159.2　创建或交互 layer.classList.add　'os-float-layer'
161.3　创建或交互 frame.setAttribute　'role'
161.39　动态状态 frame.dataset.canvasObject　'application'
161.80　动态状态 frame.dataset.spatialCard　''
162.3　创建或交互 layer.classList.add　'os-card-layer'
165.41　创建或交互 doc.createElement　tag
165.64　动态状态 n.className　cls
166.13　界面构造 make　make('header','os-caption')
166.47　界面构造 make　make('span','os-caption-icon')
166.83　界面构造 make　make('strong','',label)
166.115　界面构造 make　make('span','os-caption-project')
170.11　界面构造 make　make('div','os-card-surface')
179.3　创建或交互 badge.setAttribute　'role'
179.39　动态状态 badge.tabIndex　0
179.79　创建或交互 badge.setAttribute　'aria-label'
180.3　动态状态 badge.style.cursor　'grab'
180.29　动态状态 badge.onclick　e=>{clearBadgeSuppress();if(e.detail&&suppressBadgeClick){suppressBadgeClick=false;e.preventDefault();return;}suppressBadgeClic…
181.3　动态状态 badge.onkeydown　e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();minimize();}}
216.3　动态状态 frame.dataset.windowScale　String(scale)
217.3　动态状态 frame.style.transform　x||y||scale!==1?'translate('+x+'px,'+y+'px) scale('+scale+')':''
251.5　动态状态 frame.dataset.direction　pin.direction||'down'
252.20　动态状态 frame.dataset.cardVariant　pin.variant
257.67　创建或交互 frame.toggleAttribute　'data-attached'
270.13　动态状态 frame.dataset.maximized　String(max)
272.35　创建或交互 zoomButton.setAttribute　'aria-label'
273.3　创建或交互 zoomButton.firstElementChild.firstElementChild.setAttribute　'd'
275.20　创建或交互 doc.getElementById　'launch-'+frame.dataset.window
287.11　界面构造 make　make('button','os-caption-control')
287.76　动态状态 b.dataset.windowAction　action
288.3　创建或交互 b.setAttribute　'aria-label'
288.37　动态状态 b.innerHTML　'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="'+d+'"/></svg>'
288.50　标记 svg
288.119　动态状态 b.onclick　fn
294.2　动态状态 head.ondblclick　e=>{if(!e.target.closest('button,[role=button]'))zoom();}
295.10　动态状态 head.oncontextmenu　menu
320.3　创建或交互 handle.addEventListener　'pointerdown'
338.4　创建或交互 win.addEventListener　'resize'
339.4　创建或交互 win.addEventListener　'blur'
340.4　创建或交互 win.addEventListener　'pagehide'
341.4　创建或交互 doc.addEventListener　'visibilitychange'
342.4　创建或交互 doc.addEventListener　'workspace-view-before-change'
343.4　创建或交互 doc.addEventListener　'keydown'
347.3　创建或交互 handle.addEventListener　'pointermove'
354.33　创建或交互 frame.toggleAttribute　'data-moving'
370.72　创建或交互 handle.addEventListener　type
377.14　界面构造 make　make('i','os-window-grip')
377.41　动态状态 grip.dataset.edge　edge
377.64　动态状态 grip.style.cursor　edge+'-resize'
380.2　创建或交互 frame.addEventListener　'pointerdown'
381.2　创建或交互 frame.addEventListener　'focusin'
```

## pagination.mjs

`中枢/UI/pagination.mjs`

产品与共享层 · 原登记实现 ctrl.pagination · 直接引用 library-preview.mjs、history-pages.mjs、request-records.mjs、theme-library.mjs

```text
35.12　创建或交互 doc.createElement　'button'
35.61　动态状态 button.className　'ui-outline ui-page-number'
36.38　创建或交互 button.setAttribute　'aria-label'
37.5　动态状态 button.onclick　()=>{if(!busy)onSelect(value);}
43.53　创建或交互 button.setAttribute　'aria-current'
47.46　创建或交互 button.setAttribute　'aria-disabled'
```

## program-wallpaper.css

`中枢/UI/program-wallpaper.css`

产品与共享层 · 原清单未列入 · 直接引用 folded-overlay.html、window-theme.css

```text
3.1　样式 .paper-quick,body .canvas-toolbar[data-corner]
4.2　变量 --paper-ease　cubic-bezier(.2,.78,.2,1)
8.1　样式 body .canvas-toolbar[data-corner]
10.2　变量 --canvas-hit　34px
12.1　样式 body .canvas-toolbar[data-corner]::before,body .canvas-toolbar[data-corner]>.canvas-zoom output
13.1　样式 .paper-quick
18.1　样式 body .canvas-toolbar[data-corner]>.paper-quick
19.1　样式 .paper-quick[data-shown],body .canvas-toolbar[data-corner="shown"]
22.1　样式 body .canvas-toolbar[data-corner="idle"] *, .paper-quick:not([data-shown]) *
24.1　样式 .paper-quick[hidden],.paper-quick [hidden],body:has(dialog:modal) :is(.paper-quick,.canvas-toolbar[data-corner])
25.1　样式 .paper-quick .paper-keys
28.1　样式 .paper-quick .paper-keys:is(:hover,:focus-within,:has([aria-expanded=true])),.paper-quick .paper-range,.paper-quick .paper-notice:not(:empty)
33.1　样式 .paper-quick .paper-range
34.1　样式 .paper-quick .paper-notice:not(:empty)
35.1　样式 .paper-quick button
40.1　样式 .paper-quick .paper-keys button
41.1　样式 .paper-quick button svg
45.1　样式 .paper-quick .paper-keys button:is(:hover,:focus-visible,[aria-expanded=true])
46.1　样式 .paper-quick .paper-keys button:active
47.1　样式 .paper-quick :focus-visible
48.1　样式 .paper-quick .paper-range
53.1　样式 .paper-quick .paper-range[data-channel=blur]
54.1　条件或定义 @starting-style
54.17　样式 .paper-quick[data-shown],body .canvas-toolbar[data-corner="shown"]
55.1　条件或定义 @keyframes paper-rise
55.23　样式 from
56.1　样式 .paper-quick .paper-range output
57.1　样式 .paper-quick .paper-range input
63.1　样式 .paper-quick .paper-range input::-webkit-slider-thumb
66.2　样式 .paper-quick .paper-notice:empty
67.1　样式 .paper-quick .paper-notice
68.1　样式 body.reduce-motion :is(.paper-quick,.canvas-toolbar[data-corner],.paper-range)
69.1　条件或定义 @media(prefers-reduced-motion:reduce)
69.39　样式 body :is(.paper-quick,.canvas-toolbar[data-corner],.paper-range)
```

## program-wallpaper.mjs

`中枢/UI/program-wallpaper.mjs`

产品与共享层 · 原清单未列入 · 直接引用 chat-material.mjs、window-theme.mjs

```text
4.51　标记 path
4.142　标记 path
5.53　标记 circle
5.86　标记 path
7.18　标记 svg
53.21　创建或交互 doc.getElementById　'panel'
55.13　创建或交互 doc.createElement　'div'
56.2　动态状态 root.className　chat?'paper-quick chat-material-tools':'paper-quick'
56.70　动态状态 root.hidden　true
56.105　动态状态 root.dataset.orbitControl　''
56.134　动态状态 root.dataset.localZoom　''
57.2　动态状态 root.innerHTML　'<div class="paper-keys">'+['veil','blur'].map(k=>[k,fields[k]]).map(([k,f])=> '<button type="button" data-wall="'+k+'" aria-la…
57.18　标记 div.paper-keys
58.167　创建或交互 svg　f.icon
59.59　标记 output
59.76　标记 input　range
60.10　标记 span.paper-notice　status
64.40　创建或交互 el.addEventListener　name
79.4　创建或交互 b.toggleAttribute　'data-independent'
79.46　创建或交互 b.setAttribute　'aria-expanded'
82.5　创建或交互 b.setAttribute　'aria-description'
89.41　创建或交互 range.setAttribute　'aria-valuetext'
90.3　创建或交互 range.style.setProperty　'--filled'
105.13　动态状态 root.dataset.shown　'true'
106.10　动态状态 bar.dataset.corner　active?'shown':'idle'
115.36　创建或交互 doc.querySelector　bars[program]+':not([hidden])'
120.4　动态状态 bar.dataset.corner　root.dataset.shown?'shown':'idle'
121.4　创建或交互 bar.setAttribute　'aria-label'
136.51　创建或交互 parent.style.setProperty　'--corner-right'
137.53　创建或交互 parent.style.setProperty　'--corner-bottom'
232.21　动态状态 fly.hidden　true
233.26　创建或交互 b.setAttribute　'aria-expanded'
240.51　动态状态 fly.hidden　false
241.3　动态状态 fly.dataset.channel　k
242.3　创建或交互 range.setAttribute　'aria-label'
282.62　创建或交互 body.classList.contains　'settings-extension'
294.69　动态状态 root.hidden　!visible
295.3　动态状态 root.dataset.program　program
295.32　创建或交互 root.setAttribute　'aria-label'
```

## role-identity.mjs

`中枢/UI/role-identity.mjs`

产品与共享层 · 原登记实现 id.role-ring、id.empty-chat · 直接引用 growth.mjs、library-preview.mjs、chat-tool-stream.mjs、chat-column.mjs、companion.mjs 等 29 处

```text
65.13　创建或交互 doc.createElement　interactive?'button':'span'
65.60　动态状态 node.className　'role-ring'
69.13　创建或交互 doc.createElement　'div'
69.43　创建或交互 doc.createElement　'strong'
71.2　动态状态 node.className　'program-empty-identity'
71.42　动态状态 name.className　'chat-name'
71.69　动态状态 node.hidden　true
73.46　动态状态 node.hidden　hide
98.68　创建或交互 node.style.setProperty　'--eyra-inner-color'
110.45　创建或交互 node.setAttribute　'aria-label'
114.3　创建或交互 node.querySelector　':scope > .role-face'
115.14　创建或交互 doc.createElement　source?'img':'span'
115.53　动态状态 face.className　'role-face'
118.4　动态状态 face.onerror　()=>{ if(portraits.get(node)?.face!==face)return; const fallback=doc.createElement('span');fallback.className='role-face';fallb…
120.20　创建或交互 doc.createElement　'span'
120.46　动态状态 fallback.className　'role-face'
```

## session-return.mjs

`中枢/UI/session-return.mjs`

产品与共享层 · 原登记实现 box.session-return · 直接引用 library-preview.mjs、navigation.mjs

```text
13.17　动态状态 held.node.inert　false
16.2　创建或交互 scope.addEventListener　'focusin'
17.2　创建或交互 doc.defaultView?.addEventListener　'beforeunload'
25.26　创建或交互 doc.getElementById　'screen'
29.12　动态状态 node.inert　true
30.23　动态状态 marker.dataset.sessionOverlay　'true'
35.17　动态状态 page.node.inert　false
```

## spatial-domain.mjs

`中枢/UI/spatial-domain.mjs`

产品与共享层 · 原登记实现 box.spatial-domain · 直接引用 library-preview.mjs、map.mjs、operations.mjs、board.mjs、toolbar-point.mjs

```text
149.57　创建或交互 doc.createElement　'button'
150.22　动态状态 grip.className　('canvas-resize '+className).trim()
150.73　动态状态 grip.dataset.axis　axis
151.3　动态状态 grip.dataset.canvasObject　'resize'
151.38　创建或交互 grip.setAttribute　'aria-label'
179.3　动态状态 grip.onpointerdown　e=>{ e.stopPropagation();if(g||e.button!==0||e.isPrimary===false)return; e.preventDefault();try{grip.setPointerCapture?.(e.poin…
184.5　动态状态 node.dataset.resizing　''
186.5　创建或交互 win.addEventListener　'blur'
187.5　创建或交互 win.addEventListener　'pagehide'
188.5　创建或交互 doc.addEventListener　'visibilitychange'
189.5　创建或交互 doc.addEventListener　'workspace-view-before-change'
190.5　创建或交互 win.addEventListener　'keydown'
192.3　动态状态 grip.onpointermove　move
193.3　动态状态 grip.onpointerup　e=>{if(g?.id===e.pointerId){move(e);finish(true);}}
194.3　动态状态 grip.onlostpointercapture　grip.onpointercancel=e=>{if(g?.id===e.pointerId)finish(false);}
194.29　动态状态 grip.onpointercancel　e=>{if(g?.id===e.pointerId)finish(false);}
195.3　动态状态 grip.onclick　e=>e.stopPropagation()
196.3　动态状态 grip.ondblclick　e=>{e.stopPropagation();apply(null,true);}
197.3　动态状态 grip.onkeydown　e=>{ if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return; const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRig…
```
