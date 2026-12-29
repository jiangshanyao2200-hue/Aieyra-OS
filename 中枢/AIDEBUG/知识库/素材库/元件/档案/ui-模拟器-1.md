# 界面 · 模拟器

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## eyra-tool-stream.css

`中枢/AIDEBUG/simulator/eyra-tool-stream.css`

产品与共享层 · 原清单未列入

```text
6.1　样式 body #dock-hub, body #dock-link, body #dock-contacts, body #api-slot, body #dock-situation, body #status-rail, body #activity-orbits, body .sd-edge, body .sd-drawer, body #home-inbox, body .chat-layer-fo…
25.1　样式 body[data-chat-layer="true"] #screen > .chat-layer-veil
29.1　样式 body.panel-open #eyra-stream-viewport, body.panel-open #aidebug-sim-fab, body.panel-open #aidebug-sim-drawer
42.1　样式 body[data-view="home"] #screen #conversation, body[data-view="home"][data-chat-layer="true"] #screen #conversation.layered-chat-content
55.1　样式 body[data-view="home"] #screen #conversation.chat-bottom-flow::before, body[data-view="home"] #screen #conversation::before, body[data-view="home"] #screen #conversation .chat-follow-space
64.1　样式 body[data-view="home"] #screen #conversation #conversation-content
67.1　样式 body[data-view="home"] #screen #conversation #conversation-content:empty
72.1　样式 body[data-view="home"] #screen #conversation #emergence, body[data-view="home"][data-chat-layer="true"] #screen #conversation #emergence
81.1　样式 body[data-view="home"] #screen #conversation #conversation-content:empty + #emergence, body[data-view="home"][data-chat-layer="true"] #screen #conversation #conversation-content:empty + #emergence
85.1　样式 body[data-view="home"] #screen #conversation #emergence .presence-header
89.1　样式 body[data-view="home"] #screen #conversation #emergence #presence-caption:empty, body[data-view="home"] #screen #conversation #emergence #voice-tabs[hidden], body[data-view="home"] #screen #conversation …
99.1　样式 body[data-view="home"] #screen #conversation #answer-stage[data-kind="thinking"] #voice
107.1　样式 body[data-view="home"] #screen #conversation .thought-view
114.1　样式 body[data-view="home"] #screen #conversation .thought-view .tv-titles
120.1　样式 body[data-view="home"] #screen #conversation .thought-view .tv-flow
128.1　样式 body[data-view="home"] #screen #conversation .thought-view .tv-text
133.1　样式 body[data-view="home"] #screen #conversation .thought-view .tv-new
139.1　条件或定义 @keyframes eyraThoughtCalmIn
140.3　样式 0%
141.3　样式 100%
146.1　样式 body[data-view="home"] #screen #conversation .typing > :is(p,h1,h2,h3,h4,blockquote):last-child::after, body[data-view="home"] #screen #conversation .typing > [data-content-schema="aieyra.content.quote/1…
163.1　样式 body[data-view="home"] #screen #conversation #voice.streaming::after
167.1　条件或定义 @keyframes eyraStreamCaret
168.3　样式 0%, 100%
169.3　样式 50%
173.1　样式 #eyra-work-status[data-settled-label="true"]
179.1　样式 #eyra-work-status.eyra-status-enter
182.1　条件或定义 @keyframes eyraStatusUnfold
183.3　样式 0%
184.3　样式 100%
190.1　样式 #eyra-trigger
196.1　样式 #conversation-content .chat-entry.eyra .role-ring
197.3　变量 --eyra-light　#ffffff
199.1　样式 #conversation-content .chat-entry.eyra .role-ring .halo-edge
204.1　样式 #conversation-content .chat-entry.eyra .eyra-retired-status
214.1　样式 #conversation-content .chat-entry.eyra .eyra-retired-status::before
220.1　条件或定义 @keyframes eyraOldStatusFold
221.3　样式 0%
222.3　样式 100%
225.1　样式 #conversation-content .chat-entry.eyra.eyra-retiring-turn .role-ring
228.1　样式 #conversation-content .chat-entry.eyra.eyra-retiring-turn .role-ring::before, #conversation-content .chat-entry.eyra.eyra-retiring-turn .role-ring::after
232.1　条件或定义 @keyframes eyraOldRingShrink
233.3　样式 0%
234.3　样式 28%
235.3　样式 100%
237.1　条件或定义 @keyframes eyraOldHaloCollapse
238.3　样式 0%
239.3　样式 100%
243.1　样式 #emergence.eyra-sprouting #eyra-trigger #presence
246.1　样式 #emergence.eyra-sprouting #eyra-trigger::before, #emergence.eyra-sprouting #eyra-trigger::after
254.1　样式 #emergence.eyra-sprouting #eyra-trigger::before
259.1　样式 #emergence.eyra-sprouting #eyra-trigger::after
264.1　样式 #emergence.eyra-sprouting #eyra-name
267.1　样式 #emergence.eyra-sprouting #eyra-work-status
271.1　条件或定义 @keyframes eyraNewHaloSprout
272.3　样式 0%
273.3　样式 54%
274.3　样式 78%
275.3　样式 100%
277.1　条件或定义 @keyframes eyraSproutWave1
278.3　样式 0%
279.3　样式 100%
281.1　条件或定义 @keyframes eyraSproutWave2
282.3　样式 0%
283.3　样式 100%
285.1　条件或定义 @keyframes eyraNameAppear
286.3　样式 0%
287.3　样式 100%
291.1　样式 #eyra-trigger .eyra-signature-burst
298.1　样式 #eyra-trigger .eyra-sig-ring
306.1　样式 #eyra-trigger .eyra-sig-ring.r2
311.1　样式 #eyra-trigger .eyra-sig-spark
323.1　样式 #eyra-trigger.eyra-sig-pop #presence
326.1　条件或定义 @keyframes eyraSigPop
327.3　样式 0%
328.3　样式 36%
329.3　样式 100%
331.1　条件或定义 @keyframes eyraSigRing
332.3　样式 0%
333.3　样式 100%
335.1　条件或定义 @keyframes eyraSigSpark
336.3　样式 0%
337.3　样式 100%
343.1　样式 #eyra-stream-viewport
354.1　样式 #eyra-stream-viewport[hidden]
359.1　样式 body[data-view="home"][data-eyra-ceiling="locked"] #screen #conversation, body[data-view="home"][data-chat-layer="true"][data-eyra-ceiling="locked"] #screen #conversation.layered-chat-content
369.1　样式 body[data-view="home"][data-eyra-ceiling="locked"] #screen #conversation::before, body[data-view="home"][data-eyra-ceiling="locked"] #screen #conversation #context-load-more
376.1　样式 body[data-view="home"][data-eyra-ceiling="locked"] #screen #conversation #conversation-content
389.1　样式 body[data-view="home"][data-eyra-ceiling="locked"] #screen #conversation #emergence, body[data-view="home"][data-chat-layer="true"][data-eyra-ceiling="locked"] #screen #conversation #emergence
398.1　样式 body[data-eyra-ceiling="locked"] #screen #conversation #emergence::after
402.1　样式 body[data-eyra-ceiling="locked"] #screen #conversation #emergence .presence-header
406.1　样式 body[data-eyra-ceiling="locked"] #screen #conversation #emergence #voice
411.1　样式 #voice.eyra-voice-swap
414.1　条件或定义 @keyframes eyraVoiceSwap
415.3　样式 0%
416.3　样式 100%
420.1　样式 body[data-eyra-ceiling="locked"] #eyra-stream-viewport
430.1　样式 body[data-eyra-ceiling="locked"] #eyra-stream-viewport::-webkit-scrollbar
437.1　样式 .eyra-t-batch
444.1　样式 .eyra-t-batch::before, .eyra-t-batch::after
450.1　样式 .eyra-t-row
463.1　条件或定义 @keyframes eyraToolPhysicsIn
464.3　样式 0%
465.3　样式 100%
469.1　样式 .eyra-t-icon
484.1　样式 .eyra-t-icon svg.t-ring
492.1　样式 .eyra-t-icon .t-edge
499.1　样式 .eyra-t-icon .t-flow
509.1　样式 .eyra-t-icon::after
518.1　样式 .eyra-t-icon svg.t-glyph
530.1　样式 .eyra-t-row[data-state="running"] .eyra-t-icon .t-edge
534.1　样式 .eyra-t-row[data-state="running"] .eyra-t-icon .t-flow
538.1　样式 .eyra-t-row[data-state="running"] .eyra-t-icon::after
541.1　样式 .eyra-t-row[data-state="running"] .eyra-t-icon svg.t-glyph
545.1　样式 .eyra-t-row[data-state="done"] .eyra-t-icon .t-edge
549.1　样式 .eyra-t-row[data-state="done"] .eyra-t-icon .t-flow
553.1　样式 .eyra-t-row[data-state="done"] .eyra-t-icon::after
557.1　样式 .eyra-t-row[data-state="done"] .eyra-t-icon svg.t-glyph
563.1　条件或定义 @keyframes eyraWhiteFlow
563.28　样式 to
564.1　条件或定义 @keyframes eyraWhitePulse
565.3　样式 0%
566.3　样式 22%
567.3　样式 100%
569.1　条件或定义 @keyframes eyraGlyphAlive
570.3　样式 0%, 100%
571.3　样式 50%
575.1　样式 .eyra-t-main
585.1　样式 .eyra-t-brief-line
593.1　样式 .eyra-t-brief-text
602.1　样式 .eyra-t-row[data-state="done"] .eyra-t-brief-text
605.1　样式 .eyra-t-brief-line:hover .eyra-t-brief-text
608.1　样式 .eyra-t-meta
618.1　样式 .eyra-t-row[data-state="running"] .eyra-t-meta
623.1　样式 .eyra-t-detail
637.1　样式 .eyra-t-fact
644.1　条件或定义 @keyframes eyraFactIn
645.3　样式 from
646.3　样式 to
648.1　样式 .eyra-t-verb
655.1　样式 .eyra-t-fact-body
663.1　样式 .eyra-t-code
670.1　样式 .eyra-t-dim
677.1　样式 .eyra-t-stream-wrap
684.1　样式 .eyra-t-stream
697.1　样式 .eyra-t-stream[data-clipped="true"]
701.1　样式 .eyra-t-row[data-expanded="true"] .eyra-t-stream
708.1　样式 .eyra-t-row[data-expanded="true"] .eyra-t-stream::-webkit-scrollbar
712.1　样式 .eyra-t-clip-hint
726.1　样式 .eyra-t-clip-hint:hover
729.1　样式 .eyra-t-clip-hint[hidden]
733.1　样式 .eyra-t-line, .eyra-t-diff-line
741.1　样式 .eyra-t-diff-line.add
742.1　样式 .eyra-t-diff-line.del
743.1　样式 .eyra-t-diff-line.hunk
746.1　样式 .eyra-t-web-list
753.1　样式 .eyra-t-web-hit
759.1　样式 .eyra-t-web-title
766.1　样式 .eyra-t-web-site
772.1　样式 .eyra-t-web-snippet
780.1　样式 .eyra-t-row[data-expanded="true"] .eyra-t-web-snippet
785.1　样式 .eyra-t-img-row
792.1　样式 .eyra-t-thumb
801.1　样式 .eyra-t-thumb img
802.1　样式 .eyra-t-thumb-scan
809.1　样式 .eyra-t-row[data-state="done"] .eyra-t-thumb-scan
810.1　条件或定义 @keyframes eyraScan
811.3　样式 0%
812.3　样式 50%
813.3　样式 100%
817.1　样式 .eyra-t-plan-list
823.1　样式 .eyra-t-plan-step
832.1　样式 .eyra-t-plan-step[data-step-state="running"]
833.1　样式 .eyra-t-plan-step[data-step-state="done"]
834.1　样式 .eyra-t-plan-idx
842.1　样式 .eyra-t-plan-dot
846.1　样式 .eyra-t-plan-step[data-step-state="done"] .eyra-t-plan-dot
847.1　样式 .eyra-t-plan-step[data-step-state="running"] .eyra-t-plan-dot
850.1　样式 .eyra-ask-options
857.1　样式 .eyra-ask-pill
870.1　样式 .eyra-ask-pill:hover:not(:disabled)
875.1　样式 .eyra-ask-pill[data-chosen="true"]
879.1　样式 .eyra-ask-pill:disabled
881.1　样式 body.reduce-motion .eyra-t-row, body.reduce-motion .eyra-t-icon *, body.reduce-motion .eyra-t-icon::after, body.reduce-motion #emergence *, body[data-visible="false"] .eyra-t-icon *, body[data-visible="f…
894.1　样式 #aidebug-sim-fab
915.1　样式 #aidebug-sim-fab:hover
916.1　样式 #aidebug-sim-fab i
918.1　样式 #aidebug-sim-drawer
936.1　样式 #aidebug-sim-drawer[hidden]
937.1　样式 .sim-drawer-head
938.1　样式 .sim-drawer-head strong
939.1　样式 .sim-drawer-head small
940.1　样式 .sim-sec-label
941.1　样式 .sim-grid-2
942.1　样式 .sim-btn
956.1　样式 .sim-btn:hover
957.1　样式 .sim-btn.primary
958.1　样式 .sim-btn.center
959.1　样式 .sim-range-row
960.1　样式 .sim-range-row input[type="range"]
```

## eyra-tool-stream.mjs

`中枢/AIDEBUG/simulator/eyra-tool-stream.mjs`

工程工具 · 原清单未列入

```text
4.10　标记 path
4.44　标记 path
4.69　标记 path
4.90　标记 path
5.12　标记 circle
5.47　标记 path
6.11　标记 path
6.41　标记 path
7.11　标记 path
7.41　标记 path
7.65　标记 path
8.11　标记 rect
8.64　标记 circle
8.99　标记 path
9.9　标记 circle
9.42　标记 path
9.66　标记 path
9.107　标记 path
10.10　标记 path
10.30　标记 path
10.51　标记 path
10.74　标记 circle
10.109　标记 circle
10.143　标记 circle
11.9　标记 path
11.50　标记 path
37.4　标记 svg
38.5　标记 defs
39.7　标记 lineargradient#g
40.9　标记 stop
41.9　标记 stop
42.9　标记 stop
44.7　标记 radialgradient#h
45.9　标记 stop
46.9　标记 stop
47.9　标记 stop
50.5　标记 rect
51.5　标记 circle
52.5　标记 circle
53.5　标记 rect
54.5　标记 rect
55.5　标记 circle
56.5　标记 rect
57.5　标记 circle
58.5　标记 rect
75.16　创建或交互 document.createElement　'div'
76.3　动态状态 icon.className　'eyra-t-icon'
77.3　动态状态 icon.dataset.kind　kind
78.3　动态状态 icon.innerHTML　  <svg class="t-ring" viewBox="0 0 36 36" aria-hidden="true"> <circle class="t-edge" cx="18" cy="18" r="15.5"/> <circle class="…
79.5　标记 svg.t-ring
80.7　标记 circle.t-edge
81.7　标记 circle.t-flow
83.5　标记 svg.t-glyph
91.24　创建或交互 document.getElementById　'conversation'
92.31　创建或交互 document.getElementById　'conversation-content'
93.21　创建或交互 document.getElementById　'emergence'
94.17　创建或交互 document.getElementById　'voice'
95.23　创建或交互 document.getElementById　'eyra-trigger'
96.24　创建或交互 document.getElementById　'eyra-work-status'
97.20　创建或交互 document.getElementById　'dock-home'
98.24　创建或交互 document.getElementById　'message'
102.24　创建或交互 document.getElementById　'eyra-stream-viewport'
104.22　创建或交互 document.createElement　'section'
105.5　动态状态 streamViewport.id　'eyra-stream-viewport'
106.5　创建或交互 streamViewport.setAttribute　'aria-label'
107.5　动态状态 streamViewport.hidden　true
117.22　创建或交互 document.getElementById　'presence'
120.9　动态状态 presence.dataset.state　'tool'
121.9　动态状态 presence.dataset.effect　activeToolEffect.effect
122.9　动态状态 presence.dataset.toolMark　activeToolEffect.effect
123.9　动态状态 presence.dataset.carry　'false'
124.9　动态状态 presence.dataset.longWait　'false'
125.24　创建或交互 presence.querySelector　'.halo-code'
131.48　动态状态 presence.dataset.state　'idle'
132.9　动态状态 presence.dataset.effect　'generic'
133.9　动态状态 presence.dataset.toolMark　''
134.9　动态状态 presence.dataset.haloLive　'true'
143.9　动态状态 workStatusEl.hidden　false
144.9　动态状态 workStatusEl.dataset.settledLabel　settledMode ? 'true' : 'false'
147.67　创建或交互 conversationContent?.querySelector　'.chat-entry.eyra'
150.11　动态状态 workStatusEl.hidden　false
151.11　动态状态 workStatusEl.dataset.settledLabel　'true'
153.11　动态状态 workStatusEl.hidden　true
154.11　动态状态 workStatusEl.dataset.settledLabel　'false'
157.9　动态状态 workStatusEl.dataset.settledLabel　'false'
178.7　创建或交互 workStatusEl.classList.remove　'eyra-status-enter'
180.7　创建或交互 workStatusEl.classList.add　'eyra-status-enter'
197.7　创建或交互 workStatusEl.classList.remove　'eyra-status-enter'
199.7　创建或交互 workStatusEl.classList.add　'eyra-status-enter'
205.5　创建或交互 eyraTrigger.classList.remove　'eyra-sig-pop'
207.5　创建或交互 eyraTrigger.classList.add　'eyra-sig-pop'
209.19　创建或交互 document.createElement　'span'
210.5　动态状态 burst.className　'eyra-signature-burst'
211.5　创建或交互 burst.setAttribute　'aria-hidden'
212.16　创建或交互 document.createElement　'span'
213.5　动态状态 r1.className　'eyra-sig-ring'
214.16　创建或交互 document.createElement　'span'
215.5　动态状态 r2.className　'eyra-sig-ring r2'
218.21　创建或交互 document.createElement　'span'
219.7　动态状态 spark.className　'eyra-sig-spark'
220.7　创建或交互 spark.style.setProperty　'--a'
228.19　创建或交互 document.getElementById　'panel'
230.7　创建或交互 document.getElementById　'close-panel'
243.3　创建或交互 eyraTrigger.setAttribute　'aria-label'
244.3　动态状态 eyraTrigger.dataset.tip　'单击播放光环动效 · 双击查看完整历史'
246.3　创建或交互 eyraTrigger.addEventListener　'click'
261.3　创建或交互 eyraTrigger.addEventListener　'dblclick'
270.5　创建或交互 dockHome.addEventListener　'click'
273.21　创建或交互 document.getElementById　'panel'
274.35　创建或交互 document.getElementById　'close-panel'
279.3　创建或交互 document.addEventListener　'keydown'
280.24　创建或交互 document.getElementById　'panel'
281.26　创建或交互 document.querySelector　'dialog[open]'
348.5　动态状态 document.body.dataset.eyraCeiling　locked ? 'locked' : 'free'
407.5　创建或交互 streamViewport.replaceChildren
408.5　动态状态 streamViewport.hidden　true
414.5　动态状态 streamViewport.hidden　false
415.19　创建或交互 document.createElement　'div'
416.5　动态状态 batch.className　'eyra-t-batch'
417.5　动态状态 batch.dataset.parallel　String(Boolean(parallel))
425.17　创建或交互 document.createElement　'div'
426.5　动态状态 row.className　'eyra-t-row'
427.5　动态状态 row.dataset.kind　kind
428.5　动态状态 row.dataset.state　'running'
429.5　动态状态 row.dataset.expanded　'false'
432.18　创建或交互 document.createElement　'div'
433.5　动态状态 main.className　'eyra-t-main'
434.5　动态状态 main.innerHTML　  <div class="eyra-t-brief-line" title="点击展开或收起完整内容"> <span class="eyra-t-brief-text"></span> <span class="eyra-t-meta">进行中</sp…
435.7　标记 div.eyra-t-brief-line　点击展开或收起完整内容
436.9　标记 span.eyra-t-brief-text
437.9　标记 span.eyra-t-meta
439.7　标记 div.eyra-t-detail
441.21　创建或交互 main.querySelector　'.eyra-t-brief-text'
442.20　创建或交互 main.querySelector　'.eyra-t-meta'
443.22　创建或交互 main.querySelector　'.eyra-t-detail'
448.7　动态状态 row.dataset.expanded　next
451.5　动态状态 main.querySelector('.eyra-t-brief-line').onclick　toggleExpand
451.5　创建或交互 main.querySelector　'.eyra-t-brief-line'
463.9　动态状态 row.dataset.state　'done'
475.34　创建或交互 streamViewport.querySelectorAll　'.eyra-t-row[data-state="running"]'
478.21　创建或交互 stillRunning.querySelector　'.eyra-t-brief-text'
492.20　创建或交互 document.createElement　'div'
493.7　动态状态 fact.className　'eyra-t-fact'
495.17　创建或交互 document.createElement　'span'
496.7　动态状态 v.className　'eyra-t-verb'
499.20　创建或交互 document.createElement　'div'
500.7　动态状态 body.className　'eyra-t-fact-body'
502.19　创建或交互 document.createElement　'span'
503.9　动态状态 c.className　'eyra-t-code'
508.19　创建或交互 document.createElement　'span'
509.9　动态状态 d.className　'eyra-t-dim'
520.18　创建或交互 document.createElement　'div'
521.5　动态状态 wrap.className　'eyra-t-stream-wrap'
522.17　创建或交互 document.createElement　'div'
523.5　动态状态 box.className　'eyra-t-stream'
524.5　动态状态 box.dataset.clipped　'false'
526.18　创建或交互 document.createElement　'button'
528.5　动态状态 hint.className　'eyra-t-clip-hint'
529.5　动态状态 hint.hidden　true
530.5　动态状态 hint.onclick　(e) => { e.stopPropagation(); h.toggleExpand(); }
542.9　动态状态 box.dataset.clipped　expanded ? 'false' : 'true'
543.9　动态状态 hint.hidden　false
546.9　动态状态 box.dataset.clipped　'false'
547.9　动态状态 hint.hidden　true
550.5　创建或交互 h.row.addEventListener　'eyra-row-expand'
604.21　创建或交互 document.createElement　'div'
605.9　动态状态 div.className　'eyra-t-line'
624.21　创建或交互 document.createElement　'div'
625.9　动态状态 div.className　 eyra-t-diff-line ${cls}
638.18　创建或交互 document.createElement　'div'
639.5　动态状态 list.className　'eyra-t-web-list'
647.24　创建或交互 document.createElement　'div'
648.11　动态状态 item.className　'eyra-t-web-hit'
649.11　动态状态 item.innerHTML　 <div class="eyra-t-web-title"><span></span><span class="eyra-t-web-site"></span></div><div class="eyra-t-web-snippet"></div>
649.29　标记 div.eyra-t-web-title
649.59　标记 span
649.72　标记 span.eyra-t-web-site
649.115　标记 div.eyra-t-web-snippet
650.11　创建或交互 item.querySelector　'.eyra-t-web-title span:first-child'
651.11　创建或交互 item.querySelector　'.eyra-t-web-site'
652.11　创建或交互 item.querySelector　'.eyra-t-web-snippet'
668.18　创建或交互 document.createElement　'div'
669.5　动态状态 wrap.className　'eyra-t-img-row'
670.5　动态状态 wrap.innerHTML　  <div class="eyra-t-thumb"> <img src="${SAMPLE_THUMB_SVG}" alt="${imagePath}" /> <span class="eyra-t-thumb-scan" aria-hidden="…
671.7　标记 div.eyra-t-thumb
673.9　标记 span.eyra-t-thumb-scan
675.7　标记 div.eyra-t-dim
677.21　创建或交互 wrap.querySelector　'[data-notes]'
685.21　创建或交互 document.createElement　'div'
699.18　创建或交互 document.createElement　'div'
700.5　动态状态 list.className　'eyra-t-plan-list'
702.17　创建或交互 document.createElement　'div'
703.7　动态状态 s.className　'eyra-t-plan-step'
704.7　动态状态 s.dataset.stepState　states[idx] || 'pending'
705.7　动态状态 s.innerHTML　 <span class="eyra-t-plan-idx"><span class="eyra-t-plan-dot"></span>0${idx + 1}</span><span></span>
705.22　标记 span.eyra-t-plan-idx
705.52　标记 span.eyra-t-plan-dot
705.107　标记 span
730.18　创建或交互 document.createElement　'div'
731.5　动态状态 wrap.className　'eyra-ask-options'
735.19　创建或交互 document.createElement　'button'
737.7　动态状态 btn.className　'eyra-ask-pill'
739.7　动态状态 btn.onclick　() => choose(idx)
748.9　动态状态 b.disabled　true
749.24　动态状态 b.dataset.chosen　'true'
781.22　创建或交互 conversationContent?.querySelector　'.chat-entry.eyra:last-of-type'
783.7　创建或交互 prevEyra.classList.remove　'eyra-retiring-turn'
785.7　创建或交互 prevEyra.classList.add　'eyra-retiring-turn'
787.29　创建或交互 prevEyra.querySelector　'.chat-name'
788.29　创建或交互 oldNameHeader.querySelector　'.eyra-retired-status'
789.31　创建或交互 document.createElement　'span'
790.9　动态状态 retiredStatus.className　'eyra-retired-status'
797.24　创建或交互 conversationContent?.querySelector　'.chat-entry.user:last-of-type'
806.5　创建或交互 emergence.classList.remove　'eyra-sprouting'
808.5　创建或交互 emergence.classList.add　'eyra-sprouting'
809.22　创建或交互 emergence.classList.remove　'eyra-sprouting'
839.7　创建或交互 voice.classList.remove　'eyra-voice-swap'
841.7　创建或交互 voice.classList.add　'eyra-voice-swap'
1077.5　动态状态 streamViewport.style.transition　'opacity 360ms cubic-bezier(0.22, 0.84, 0.28, 1), transform 360ms cubic-bezier(0.22, 0.84, 0.28, 1)'
1078.5　动态状态 streamViewport.style.opacity　'0'
1079.5　动态状态 streamViewport.style.transform　'translateY(8px)'
1081.5　动态状态 streamViewport.style.transition　''
1082.5　动态状态 streamViewport.style.opacity　''
1083.5　动态状态 streamViewport.style.transform　''
1191.9　创建或交互 document.getElementById　'aidebug-sim-fab'
1192.17　创建或交互 document.createElement　'button'
1193.5　动态状态 fab.id　'aidebug-sim-fab'
1195.5　动态状态 fab.innerHTML　'<i></i><span>研发演练</span>'
1195.22　标记 i
1195.29　标记 span
1197.20　创建或交互 document.createElement　'aside'
1198.5　动态状态 drawer.id　'aidebug-sim-drawer'
1199.5　动态状态 drawer.hidden　true
1200.5　动态状态 drawer.innerHTML　  <div class="sim-drawer-head"> <strong>研发模式 · Eyra 默认状态</strong> <small>自然累积 · 统一字体 · 全工具</small> </div> <div> <div class="sim…
1201.7　标记 div.sim-drawer-head
1202.9　标记 strong
1203.9　标记 small
1205.7　标记 div
1206.9　标记 div.sim-sec-label
1207.9　标记 button.sim-btn.primary　button
1208.9　标记 div.sim-grid-2
1209.11　标记 button.sim-btn　button
1210.11　标记 button.sim-btn　button
1211.11　标记 button.sim-btn　button
1212.11　标记 button.sim-btn　button
1215.7　标记 div
1216.9　标记 div.sim-sec-label
1217.9　标记 div.sim-range-row
1218.11　标记 span
1218.22　标记 b
1219.11　标记 input　range
1222.7　标记 div.sim-grid-2
1223.9　标记 button.sim-btn.center　button
1224.9　标记 button.sim-btn.center　button
1228.5　创建或交互 drawer.querySelectorAll　'[data-run]'
1229.7　动态状态 btn.onclick　() => { drawer.hidden = true; void runScenario(btn.dataset.run); }
1230.9　动态状态 drawer.hidden　true
1234.22　创建或交互 drawer.querySelector　'[data-speed-val]'
1235.5　动态状态 drawer.querySelector('[data-speed]').oninput　(e) => { speedScale = Number(e.target.value) || 1; if (speedVal) speedVal.textContent =  ${speedScale.toFixed(2).replace(/\.00$…
1235.5　创建或交互 drawer.querySelector　'[data-speed]'
1239.5　动态状态 drawer.querySelector('[data-open-history]').onclick　() => { drawer.hidden = true; openRealHistoryPanel(); }
1239.5　创建或交互 drawer.querySelector　'[data-open-history]'
1240.7　动态状态 drawer.hidden　true
1243.5　动态状态 drawer.querySelector('[data-empty-reset]').onclick　() => { drawer.hidden = true; ++runToken; clearTools(); void syncHost({op: 'reset', empty: true}); setSettledFinished(false); }
1243.5　创建或交互 drawer.querySelector　'[data-empty-reset]'
1244.7　动态状态 drawer.hidden　true
1250.5　动态状态 drawer.querySelector('[data-reset]').onclick　() => { ++runToken; clearTools(); void syncHost({op: 'reset'}); setSettledFinished(true); }
1250.5　创建或交互 drawer.querySelector　'[data-reset]'
1257.5　动态状态 fab.onclick　() => { drawer.hidden = !drawer.hidden; }
1258.7　动态状态 drawer.hidden　!drawer.hidden
```

## main.cjs

`中枢/AIDEBUG/simulator/main.cjs`

工程工具 · 原清单未列入

```text
216.23　变量 --eyra-avatar　80px
216.43　变量 --user-avatar　44px
216.63　变量 --chat-axis　max(var(--eyra-avatar),var(--user-avatar))
814.9　创建或交互 targetWin.webContents.insertCSS　fs.readFileSync(cssPath, 'utf8')
982.9　创建或交互 BrowserWindow　{ width: CAPTURE_DIR ? 1320 : Math.max(minWidth, startWidth), height: CAPTURE_DIR ? 840 : Math.max(minHeight, Math.round((start…
1005.3　创建或交互 win.webContents.setWindowOpenHandler　() => ({action: 'deny'})
1035.3　创建或交互 createWindow
```
