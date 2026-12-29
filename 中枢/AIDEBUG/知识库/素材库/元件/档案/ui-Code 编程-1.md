# 界面 · Code 编程

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## activity-flow.mjs

`核心/OS/Program/code/activity-flow.mjs`

产品与共享层 · 原清单未列入 · 直接引用 code.mjs

```text
308.13　创建或交互 parent.ownerDocument.createElement　tag
309.2　动态状态 node.className　cls
314.13　创建或交互 doc.createElement　'li'
314.37　动态状态 node.className　'flow-entry'
315.13　创建或交互 el　node
316.12　创建或交互 el　head
316.36　创建或交互 dot.setAttribute　'aria-hidden'
317.20　创建或交互 el　head
318.13　创建或交互 el　head
318.47　创建或交互 el　head
318.81　创建或交互 el　head
319.15　创建或交互 el　node
320.15　创建或交互 el　node
321.13　创建或交互 el　detail
321.47　创建或交互 el　detail
321.83　创建或交互 el　detail
327.3　动态状态 node.dataset.role　e.role
327.28　动态状态 node.dataset.state　e.state
327.55　动态状态 node.dataset.kind　e.kind
328.13　动态状态 node.dataset.file　e.path
332.3　创建或交互 node.toggleAttribute　'data-focus-file'
336.3　动态状态 detail.hidden　!path.textContent&&!e.meta&&!start
346.4　动态状态 detail.hidden　false
379.13　创建或交互 doc.createElement　'section'
379.42　动态状态 root.className　'code-flow'
380.13　创建或交互 el　root
381.2　创建或交互 feed.setAttribute　'aria-label'
383.13　创建或交互 el　feed
384.3　动态状态 col.dataset.role　role
385.15　创建或交互 el　col
385.43　动态状态 range.hidden　true
386.14　创建或交互 el　col
387.3　动态状态 list.dataset.role　role
388.3　创建或交互 list.setAttribute　'aria-label'
389.3　动态状态 list.tabIndex　0
390.3　创建或交互 list.addEventListener　'scroll'
393.15　创建或交互 el　feed
394.14　创建或交互 el　center
394.52　创建或交互 el　center
394.92　创建或交互 el　center
394.133　创建或交互 el　context
395.2　创建或交互 issue.setAttribute　'role'
396.15　创建或交互 el　center
397.15　创建或交互 el　detail
397.55　创建或交互 el　detail
398.16　创建或交互 el　center
398.49　动态状态 verdict.hidden　true
399.21　创建或交互 el　center
399.55　动态状态 consensusBox.hidden　true
400.16　创建或交互 el　center
400.45　动态状态 docsBox.hidden　true
405.3　创建或交互 root.toggleAttribute　'data-focus-active'
408.3　动态状态 verdict.hidden　!check
414.4　创建或交互 row.node.toggleAttribute　'data-linked'
427.22　动态状态 root.hidden　true
432.5　动态状态 col.style.left　(i?scene.x:-scene.x)+'px'
433.5　动态状态 col.style.top　scene.feedY+'px'
435.4　动态状态 center.style.top　scene.summary+'px'
436.4　动态状态 center.style.width　scene.middle+'px'
437.4　动态状态 center.style.maxHeight　(scene.compact?(scene.short?52:77):91)+'px'
439.3　动态状态 root.dataset.motion　String(motion)
441.3　动态状态 root.hidden　!hasContent
446.3　动态状态 root.dataset.working　String(snap.working)
448.3　创建或交互 center.toggleAttribute　'data-issue'
450.3　动态状态 context.dataset.action　snap.context
450.39　动态状态 context.hidden　!snap.subject
453.3　创建或交互 consensusBox.replaceChildren
456.15　创建或交互 el　consensusBox
457.5　创建或交互 el　row
458.5　创建或交互 el　row
459.21　创建或交互 el　row
461.4　动态状态 consensusBox.hidden　false
462.9　动态状态 consensusBox.hidden　true
463.3　创建或交互 docsBox.replaceChildren
466.4　创建或交互 el　docsBox
467.40　创建或交互 el　docsBox
468.4　动态状态 docsBox.hidden　false
469.9　动态状态 docsBox.hidden　true
473.4　创建或交互 lane.setAttribute　'aria-label'
474.4　创建或交互 col.col.toggleAttribute　'data-running'
478.4　动态状态 col.col.hidden　!visible.length&&!actor.active
488.5　创建或交互 row.node.toggleAttribute　'data-verified'
491.6　动态状态 row.node.dataset.trace　e.path
491.36　动态状态 row.node.tabIndex　0
492.6　创建或交互 row.node.setAttribute　'aria-label'
520.3　创建或交互 list.toggleAttribute　'data-above'
522.3　创建或交互 list.toggleAttribute　'data-scroll'
525.3　动态状态 range.hidden　!(more||top>2)||!rows.length
546.34　动态状态 list.style.maxHeight　cap
581.29　创建或交互 col.list.replaceChildren
582.3　创建或交互 consensusBox.replaceChildren
582.34　动态状态 consensusBox.hidden　true
583.3　创建或交互 docsBox.replaceChildren
583.29　动态状态 docsBox.hidden　true
```

## code-desk.mjs

`核心/OS/Program/code/code-desk.mjs`

产品与共享层 · 原清单未列入

```text
45.12　创建或交互 doc.createElement　tag
45.35　动态状态 el.className　cls
50.11　界面构造 make　make(parent,'button',cls,label)
50.59　动态状态 b.onclick　fn
53.11　创建或交互 button　parent
55.14　界面构造 make　make(root,'section','code-desk')
56.2　动态状态 panel.hidden　true
56.20　创建或交互 panel.setAttribute　'aria-label'
56.61　动态状态 panel.dataset.canvasInput　''
57.13　界面构造 make　make(panel,'header','desk-head')
58.15　创建或交互 icon　head
59.14　界面构造 make　make(head,'bdi','desk-path','项目文件')
60.13　创建或交互 button　head
62.15　创建或交互 icon　head
63.15　创建或交互 button　head
64.14　创建或交互 icon　head
65.2　创建或交互 close.classList.add　'desk-close'
66.14　界面构造 make　make(panel,'div','desk-split')
66.51　界面构造 make　make(split,'aside','desk-files')
67.13　界面构造 make　make(files,'div','desk-tabs')
69.42　创建或交互 button　tabs
70.13　界面构造 make　make(files,'form','desk-form')
70.50　界面构造 make　make(form,'input','desk-query')
72.15　界面构造 make　make(form,'button','desk-go','查找')
73.13　界面构造 make　make(files,'div','desk-summary')
73.54　界面构造 make　make(files,'div','desk-list')
74.17　界面构造 make　make(results,'div','desk-recovery')
74.58　界面构造 make　make(results,'div','desk-matches')
75.13　创建或交互 button　files
76.15　界面构造 make　make(split,'div','desk-center')
76.53　界面构造 make　make(center,'div','desk-empty')
77.13　界面构造 make　make(empty,'strong','')
77.43　界面构造 make　make(empty,'span','')
78.14　创建或交互 button　empty
79.15　界面构造 make　make(center,'div','desk-editor')
79.53　界面构造 make　make(center,'div','desk-diff')
80.13　界面构造 make　make(panel,'footer','desk-foot')
80.50　界面构造 make　make(foot,'span','desk-message')
81.2　创建或交互 msg.setAttribute　'role'
82.12　界面构造 make　make(foot,'span','desk-pos')
82.45　界面构造 make　make(foot,'span','desk-format')
83.16　界面构造 make　make(foot,'div','desk-actions')
84.13　创建或交互 button　foot
86.17　创建或交互 button　foot
87.15　创建或交互 button　actions
88.13　创建或交互 button　actions
89.15　创建或交互 button　actions
95.63　创建或交互 msg.toggleAttribute　'data-error'
96.24　动态状态 panel.dataset.files　yes?'open':'closed'
96.64　创建或交互 toggle.setAttribute　'aria-expanded'
100.3　动态状态 editor.inert　writing
101.3　动态状态 editor.hidden　!current||writing
101.35　动态状态 diff.hidden　!writing
101.56　动态状态 empty.hidden　!!current
102.3　动态状态 actions.hidden　!writing
102.27　动态状态 back.disabled　saving
102.48　动态状态 commit.disabled　saving||!proposal
103.3　动态状态 review.hidden　writing
103.25　动态状态 review.disabled　preparing||!current?.editable||!changed
104.3　动态状态 reload.disabled　!current||writing||preparing
104.48　动态状态 files.inert　writing||preparing
105.3　动态状态 close.disabled　saving
105.25　动态状态 toggle.disabled　writing
106.3　动态状态 aria.hidden　writing||!scope?.read_content
106.45　动态状态 aria.disabled　preparing
107.3　动态状态 diagnose.hidden　writing||!current||!/\.(?:[cm]?js|json)$/i.test(current.path)
107.81　动态状态 diagnose.disabled　preparing
108.3　动态状态 reject.hidden　!proposal?.fromAgent
108.38　动态状态 reject.disabled　saving
109.3　动态状态 undo.hidden　writing||!current?.editable||changed||!!current.conflict||undoByFile.get(key(current.path))?.version!==current.version
110.3　动态状态 undo.disabled　preparing
112.3　创建或交互 crumb.toggleAttribute　'data-dirty'
114.3　动态状态 pos.hidden　writing
140.3　创建或交互 recovery.replaceChildren
142.3　界面构造 make　make(recovery,'strong','desk-dir','本窗口未保存 · '+drafts.size)
147.14　界面构造 make　make(recovery,'div','desk-recovery-row')
150.21　创建或交互 button　row
151.5　界面构造 make　make(openDraft,'bdi','','打开 '+path)
152.10　界面构造 make　make(row,'span','desk-dir','其他授权下的草稿 '+i)
153.4　创建或交互 button　row
155.5　创建或交互 row.replaceChildren
156.5　界面构造 make　make(row,'span','desk-dir','只放弃这份草稿？磁盘文件保持不变。')
157.5　创建或交互 button　row
158.5　创建或交互 button　row
172.3　创建或交互 diff.replaceChildren
176.3　创建或交互 editor.replaceChildren
182.13　动态状态 panel.hidden　true
183.3　创建或交互 recovery.replaceChildren
183.56　创建或交互 list.replaceChildren
184.12　创建或交互 root.querySelector　'.code-viewport'
189.3　动态状态 grant.hidden　allowed
189.24　动态状态 files.inert　!allowed
189.45　动态状态 toggle.disabled　!allowed
197.28　动态状态 grant.disabled　true
203.11　动态状态 grant.disabled　false
210.34　动态状态 panel.hidden　false
210.53　动态状态 root.dataset.editing　'true'
211.25　动态状态 grant.hidden　true
225.55　动态状态 grant.hidden　true
231.34　创建或交互 tabButtons[i].setAttribute　'aria-pressed'
233.3　创建或交互 input.setAttribute　'aria-label'
235.77　创建或交互 list.replaceChildren
235.100　动态状态 more.hidden　true
238.2　动态状态 form.onsubmit　e=>{e.preventDefault();void search();}
239.2　动态状态 input.oninput　()=>{ clearTimeout(filterTimer);queryId++;cursor='';more.hidden=true;list.replaceChildren(); if(mode==='list')filterTimer=setTi…
240.49　动态状态 more.hidden　true
240.66　创建或交互 list.replaceChildren
247.25　创建或交互 list.replaceChildren
249.3　动态状态 more.hidden　true
260.35　界面构造 make　make(list,'bdi','desk-dir',folder||'项目根目录')
262.13　创建或交互 button　list
262.79　动态状态 b.dataset.path　path
263.5　界面构造 make　make(b,'bdi','',leaf(path))
263.45　界面构造 make　make(b,'small','',String(row.line))
264.33　界面构造 make　make(b,'bdi','desk-parent',dir(path))
265.20　界面构造 make　make(b,'span','desk-snippet',row.snippet)
266.5　创建或交互 b.toggleAttribute　'data-dirty'
267.29　创建或交互 b.setAttribute　'aria-current'
270.4　动态状态 more.hidden　!cursor
271.16　创建或交互 list.querySelectorAll　'.desk-file'
274.70　动态状态 more.hidden　true
277.18　创建或交互 list.querySelectorAll　'.desk-file'
278.29　创建或交互 b.setAttribute　'aria-current'
280.4　创建或交互 b.toggleAttribute　'data-dirty'
319.4　创建或交互 recovery.replaceChildren
362.15　界面构造 make　make(diff,'section','desk-change '+kind)
363.3　界面构造 make　make(group,'h4','',title)
364.3　界面构造 make　make(group,'pre','',text||'（空）')
408.4　界面构造 make　make(diff,'h3','','磁盘版本已变化')
409.4　界面构造 make　make(diff,'p','',combined===null?'双方修改有重叠。请手动合并下方内容，之后仍需重新预览。':'改动位于不同的行，可合并后重新预览。此处不会写入磁盘。')
412.18　界面构造 make　make(diff,'textarea','desk-manual')
413.5　创建或交互 manual.setAttribute　'aria-label'
416.5　动态状态 manual.oninput　()=>{ current.merge={version:current.conflict.version,text:manual.value}; commit.disabled=!manual.value||manual.value===current…
418.6　动态状态 commit.disabled　!manual.value||manual.value===current.conflict.text
441.4　界面构造 make　make(diff,'h3','',(reverting?'撤销上次保存':agent?'Aria 提案':'改动预览')+' · 第 '+change.line+' 行起')
442.13　界面构造 make　make(diff,'p',check.ok?'':'desk-warning',check.ok?'本地语法通过 · 未执行代码':check.unavailable?'当前环境未完成语法检查':'语法错误 · 第 '+check.line+' 行，第…
443.4　界面构造 make　make(diff,'p','',dep.length?'提交前还会核对 '+dep.length+' 个关联文件。':'本次核对当前文件。未找到可确认的关联入口。')
444.20　界面构造 make　make(diff,'p','',result.scope)
445.18　界面构造 make　make(diff,'p','desk-sources',dep.map(r=>r.path).join(' · '))
503.2　创建或交互 panel.addEventListener　'keydown'
512.2　创建或交互 doc.addEventListener　'keydown'
513.153　创建或交互 doc.querySelector　'dialog:modal'
522.2　创建或交互 signal.addEventListener　'abort'
```

## code.css

`核心/OS/Program/code/code.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
3.1　样式 #code-module-view
4.1　样式 #code-module-view :is(.code-nav,.code-desk),.code-viewport [hidden]
5.1　样式 #code-module-view .code-viewport
6.2　变量 --ink　#fff
6.13　变量 --quiet　#eeeeffc7
6.31　变量 --ice　#cddcff
6.45　变量 --mint　#afeede
7.2　变量 --rim　0 2px 10px #09091466,0 1px 2px #08071085
8.2　变量 --veil　var(--glass-surface,rgba(165,197,229,.16))
8.52　变量 --hair　var(--glass-edge,#ffffff42)
14.1　样式 .code-viewport:before
18.1　样式 .code-viewport *
19.1　样式 .code-viewport :is(h2,p,ol)
20.1　样式 .code-notice
25.1　样式 .code-world
26.1　样式 .code-viewport[data-moving] .code-world
27.1　样式 .code-world:empty
28.1　样式 .code-world .map-symbol
29.1　样式 .code-world .map-symbol svg
30.1　样式 .map-stage
31.1　样式 .map-network,.map-network>svg
32.1　样式 .map-network
32.14　变量 --tint　var(--ice)
33.1　样式 .map-network>svg
34.1　样式 .map-branch,.map-edge,.map-pulse,.map-transit
35.1　样式 .map-branch
36.1　样式 .map-branch.structure
37.1　样式 .map-branch.member
38.1　样式 .map-arrow-regular,.map-arrow-near,.map-arrow-lit
39.1　样式 .map-edge
40.1　样式 .map-edge.near
41.1　样式 .map-direct.trace .map-edge,.map-edge.lit
42.1　样式 .map-pulse
43.1　样式 .map-network [data-node]
47.1　样式 .map-network :is(.map-project,.map-agent,.map-folder,.map-kind)
52.1　样式 .map-network :is(.map-project,.map-step)
53.1　样式 .map-network .map-project
54.2　变量 --tint　var(--mint)
57.1　样式 .map-project .map-symbol,.map-agent .map-symbol,.map-folder .map-symbol,.map-kind .map-symbol
58.1　样式 .map-agent
59.1　样式 .map-network .map-step,.map-network .map-agent
60.1　样式 .map-network .map-agent
64.1　样式 .map-agent-avatar
65.1　样式 .map-halo
65.81　变量 --eyra-light　var(--tint)
66.1　样式 .map-halo .halo
67.1　样式 .map-halo.halo-surface .halo .halo-edge
68.1　样式 .map-halo.halo-surface .halo .halo-flow
69.1　样式 .map-step::after
73.1　样式 .map-step[data-busy]::after
74.1　样式 .map-step[data-waiting]::after
75.1　样式 .map-file:is([data-live-target],[data-current]) .map-kind::before
78.1　样式 .map-project[data-review],.map-project[data-pending]
78.54　变量 --tint　#ffd19a
79.1　样式 .map-name,.map-agent
80.1　样式 .map-name h2,.map-live,.map-meta,.map-who,.map-action>strong,.map-op,.map-folder strong,.map-folder small,.map-people,.map-label
83.1　样式 .map-name h2,.map-who
84.1　样式 .map-name h2,.map-action>strong,.map-folder strong,.map-label strong,.map-dir
85.1　样式 .map-name h2
86.1　样式 .map-meta,.map-live,.map-who,.map-op,.map-diff,.map-delta,.map-people
87.1　样式 .map-meta
88.1　样式 .map-network .map-meta small
89.1　样式 .map-live
90.1　样式 .map-led
91.1　样式 .map-step[data-author=workspace],.map-people [data-author=workspace]
91.70　变量 --tint　var(--mint)
92.1　样式 .map-step[data-author=executor],.map-people [data-author=executor]
92.68　变量 --tint　var(--ice)
93.1　样式 .map-action
94.1　样式 .map-who small,.map-phase,.map-op
95.1　样式 .map-phase
96.1　样式 .map-phase:empty,.map-op:has(>span:empty+span:empty)
97.1　样式 .map-action>strong
98.1　样式 .map-op
99.1　样式 .map-step[data-busy] .map-stage-label
100.1　样式 .map-step[data-waiting] .map-stage-label
101.1　样式 .map-step:is([data-busy],[data-current])
102.1　样式 .map-add
102.24　样式 .map-remove
103.1　样式 .map-region
104.1　样式 .map-network .map-folder
105.1　样式 .map-folder strong
106.1　样式 .map-folder small
107.1　样式 .map-region[data-focus] .map-folder
108.1　样式 .map-network .map-file
109.1　样式 .map-kind
110.1　样式 .map-kind:before
111.1　样式 .map-file[data-kind=test]
111.27　变量 --tint　#dfc1ff
111.42　样式 .map-file[data-kind=config]
111.70　变量 --tint　#ffc894
112.1　样式 .map-label
113.1　样式 .map-label strong
114.1　样式 .map-dir,.map-delta,.map-people
115.1　样式 .map-dir
116.1　样式 .map-people
117.1　样式 .map-people span
118.1　样式 .map-file[data-actors~=workspace]
118.35　变量 --active　#95f3d5
119.1　样式 .map-file[data-actors~=executor]
119.34　变量 --active　#8ccaff
120.1　样式 .map-file[data-edit]
120.22　变量 --active　#ffcb91
121.1　样式 .map-file:is([data-actors],[data-focus],[data-tracked])
122.1　样式 .map-file:is([data-actors],[data-focus],[data-edit],[data-tracked]) .map-kind
125.1　样式 .map-network[data-tracing] .map-file:not([data-neighbour])
126.1　样式 .map-network[data-clustered] .map-label
127.1　样式 .map-network[data-clustered] :is(.map-people,.map-dir)
128.1　样式 .map-network[data-clustered] .map-file[data-above] .map-label
129.1　样式 .map-network[data-level=overview] .map-folder small
130.1　样式 .map-network[data-level=overview] .map-file
131.1　样式 .map-network[data-level=overview] .map-kind
132.1　样式 .map-network[data-level=overview] .map-kind .map-symbol
133.1　样式 .map-network[data-level=overview] .map-file:not([data-actors],[data-focus],[data-tracked],[data-edit],[data-activity],[data-evidence]) .map-label
134.1　样式 .map-network[data-level=overview] .map-label
135.1　样式 .map-network[data-level=overview] .map-file[data-above] .map-label
136.1　样式 .map-network[data-level=overview] .map-delta
137.1　样式 .map-network[data-level=overview] .map-file[data-actors] .map-kind
138.1　样式 .map-network[data-level=compact] .map-people
139.1　样式 .map-network[data-level=compact] .map-label
141.1　样式 .map-network[data-level=compact]:has(.code-flow:not([hidden])) .map-file :is(.map-delta,.map-evidence)
142.1　样式 .map-network[data-portrait][data-level=compact] .map-progress
143.1　样式 .map-network[data-level=compact] :is(.map-who,.map-name h2)
144.1　样式 .map-network[data-portrait] :is(.map-phase,.map-meta span:nth-child(3))
145.1　样式 .map-quiet
147.1　样式 .map-receipt
148.1　样式 .map-network .map-step[data-proposal] .map-op
149.1　样式 .map-network .map-project[data-proposal] .map-led
150.1　样式 .map-network .map-step[data-busy] .map-phase
151.1　样式 body.reduce-motion .map-receipt
152.1　条件或定义 @media(prefers-reduced-motion:reduce)
152.39　样式 .map-receipt
153.1　样式 .map-branch.live-active
154.1　样式 .map-transit
155.1　样式 .map-transit.workspace
156.1　样式 .map-transit.executor
157.1　样式 .map-transit.live-active
158.1　样式 .map-file[data-live-target] .map-kind
160.1　样式 .map-network [data-inspect]
161.1　样式 .map-network [data-inspect]:is(:focus-visible,[data-selected=true])
162.1　样式 .map-network .map-file[data-activity] .map-kind
163.1　样式 .map-network .map-file[data-shared] .map-kind
164.1　样式 .map-evidence,.map-progress
165.1　样式 .map-evidence:empty,.map-progress:empty
166.1　样式 .map-progress
167.1　样式 .map-who b,.map-op>span:first-child
168.1　样式 .map-who small,.map-phase
169.1　样式 .map-name:has(+.map-meta[hidden]) .map-live
170.1　样式 .map-network[data-portrait] :is(.map-action>strong,.map-who,.map-op,.map-name h2,.map-meta,.map-live,.map-progress)
171.1　样式 .map-network[data-portrait] .map-progress
172.1　样式 .map-network[data-density=tight] .map-step
173.1　样式 .map-network[data-density=tight] .map-project
174.1　样式 .map-network[data-density=tight] .map-who
175.1　样式 .map-network[data-density=tight] .map-duty
176.1　样式 .map-network[data-density=tight] :is(.map-phase,.map-progress)
177.1　样式 .map-network[data-density=tight] .map-action>strong
178.1　样式 .map-network[data-density=tight] .map-op
179.1　样式 .map-network[data-density=tight] .map-meta
180.1　样式 .map-network[data-density=tight] .map-live
181.1　样式 .map-network[data-density=tight] .map-file:not([data-live-target],[data-current])
182.1　样式 .map-network[data-density=tight] .map-kind
183.1　样式 .map-network[data-density=tight] .map-label
184.1　样式 .map-network[data-small] :is(.map-step,.map-project)
185.1　样式 .map-network[data-small] .map-file[data-upper] .map-label
186.1　样式 .map-network[data-small] .map-step :is(.map-op,.map-phase)
187.1　样式 .map-network[data-small] .map-stage-label
188.1　样式 .map-network[data-small] .map-who
189.1　样式 .map-network[data-small] .map-project h2
190.1　样式 .map-network[data-small] .map-meta
191.1　样式 .map-network[data-small] .map-meta span:last-child
192.1　样式 .map-network[data-small] .map-file .map-label
193.1　样式 .map-network[data-standby] .map-step
194.1　样式 .map-network[data-standby] .map-agent
195.1　样式 .map-network[data-standby] .map-step::after
196.1　样式 .map-network[data-standby] .map-who
197.1　样式 .map-network[data-standby] .map-duty
198.1　样式 .map-network[data-standby] .map-stage-label
199.1　样式 .map-network[data-standby] .map-live
200.1　样式 .map-network[data-standby] .map-name h2
201.1　样式 .map-network[data-standby] .map-branch
202.1　条件或定义 @container(max-width:600px)
203.2　样式 .map-network[data-standby] .map-step
204.2　样式 .map-network[data-standby] .map-who
205.2　样式 .map-network[data-standby] .map-duty
206.2　样式 .map-network[data-standby] .map-project
207.2　样式 .map-network[data-standby] .map-name h2
211.1　样式 .map-network .map-agent,.map-network[data-standby] .map-step .map-agent
215.1　样式 .map-network .map-step:not([data-busy])::after
216.1　样式 .map-network .map-step[data-busy] .map-agent
221.1　样式 .map-network .map-step:after
225.1　样式 .map-network .map-step[data-busy]:after
226.1　样式 .map-network .map-step[data-waiting]:after
227.1　样式 .map-network .map-step .map-phase,.map-network .map-step .map-progress
228.1　样式 .map-network .map-step .map-who
229.1　样式 .map-network .map-who b
230.1　样式 .map-network .map-duty
231.1　样式 .map-network .map-step .map-stage-label
232.1　样式 .map-network .map-step .map-op
233.1　样式 .map-network:is([data-band],[data-standby]) .map-branch:not(.structure)
234.1　样式 .map-network:is([data-band],[data-standby]) .map-project
235.2　变量 --tint　#e1e7ff
241.1　样式 .map-network:is([data-band],[data-standby]) .map-project .map-symbol
242.1　样式 .map-network[data-standby] .map-link-mark
243.1　样式 .map-link-mark svg
244.1　样式 .map-network:is([data-band],[data-standby]) .map-step
245.1　样式 .map-network[data-standby] .map-step
246.1　样式 .map-network:is([data-band],[data-standby]) .map-step .map-who
249.1　样式 .map-network:is([data-band],[data-standby]) .map-step .map-stage-label
252.1　样式 .map-network:is([data-band],[data-standby]) .map-step[data-busy] .map-stage-label
253.1　样式 .map-network:is([data-band],[data-standby]) .map-step[data-waiting] .map-stage-label
254.1　样式 .map-network:is([data-band],[data-standby]) .map-op
255.1　样式 .map-network:is([data-band],[data-standby]) .map-step .map-duty
256.1　样式 .map-network:is([data-band],[data-standby]) .map-step:not([data-busy]) .map-duty
259.1　样式 .map-network:is([data-band],[data-standby]) .map-step:not([data-busy]) .map-stage-label
260.1　样式 .map-network[data-standby] .map-name h2
261.1　样式 .map-network[data-band] .map-name h2
262.1　样式 .map-network[data-band] .map-meta
263.1　样式 .map-network[data-band] .map-meta b
264.1　样式 .map-network[data-band] .map-live
265.1　样式 .map-network[data-band] .map-project:not([data-review],[data-pending]) .map-live
266.1　样式 .map-network[data-band] .map-branch.structure
267.1　样式 .map-network[data-band] .map-file
268.1　样式 .map-network[data-band] .map-kind
272.1　样式 .map-network[data-band] .map-file:is([data-live-target],[data-shared],[data-engaged]) .map-kind
275.1　样式 .map-network[data-band] .map-label
276.1　样式 .map-network[data-band] .map-people
277.1　样式 .map-network[data-band] .map-file .map-evidence
278.1　样式 .map-network[data-band] .map-delta
279.1　样式 .map-network[data-band] .map-file[data-actors] .map-kind:after
280.1　样式 .map-network[data-band] .map-file[data-actors=executor] .map-kind:after
281.1　样式 .map-network[data-band] .map-file[data-shared] .map-kind:after
282.1　样式 .map-network[data-band] .map-agent .map-symbol,.map-network[data-standby] .map-agent .map-symbol
283.1　样式 .map-network[data-band] .map-quiet
284.1　样式 .map-network[data-band][data-density=tight] .map-step
285.1　样式 .map-network[data-band][data-density=tight] .map-step .map-who
286.1　样式 .map-network[data-band][data-density=tight] .map-step .map-stage-label
287.1　样式 .map-network[data-band][data-density=tight] .map-project
288.1　样式 .map-network[data-band][data-density=tight] .map-name h2
289.1　样式 .map-network[data-band][data-density=tight] .map-meta
290.1　样式 .map-network[data-band][data-density=tight] .map-meta span:not(:first-child)
291.1　样式 .map-network[data-band][data-small] .map-step
292.1　样式 .map-network[data-band][data-small] .map-project
293.1　条件或定义 @container(max-width:620px)
294.2　样式 .map-network[data-standby] .map-step
295.2　样式 .map-network[data-standby] .map-project
296.2　样式 .map-network[data-standby] .map-link-mark
297.2　样式 .map-network[data-standby] .map-step .map-who
301.1　样式 .map-network[data-scene] .map-edge
302.1　样式 .map-network[data-tracing] .map-edge
303.1　样式 .map-network[data-scene] .map-edge.lit,.map-network[data-scene] .map-direct.trace .map-edge
304.1　样式 .map-network[data-scene] .map-transit.live-active
305.1　样式 .map-network[data-scene=wide] .map-step
306.1　样式 .map-network[data-scene=wide] .map-step .map-who
307.1　样式 .map-network[data-scene=wide] .map-step .map-stage-label
308.1　样式 .map-network[data-scene=wide] .map-project
309.1　样式 .map-network[data-scene=wide] .map-name h2
310.1　样式 .map-network[data-scene=wide] .map-meta
311.1　样式 .map-network[data-short][data-scene=wide] .map-step
312.1　样式 .map-network[data-short][data-scene=wide] .map-project
313.1　样式 .map-network[data-short][data-scene=wide] .map-name h2
314.1　样式 .map-network[data-short][data-scene=wide] .map-meta
315.1　样式 .map-network[data-scene] .map-label
316.1　样式 .map-network[data-scene] .map-file[data-tracked] .map-kind
317.1　样式 .map-network[data-scene] .map-file[data-tracked] .map-label
318.1　样式 .map-network[data-scene=stack] :is(.map-branch:not(.structure,.member),.map-transit)
319.1　样式 .map-network[data-scene=stack] .map-quiet
320.1　样式 .map-network[data-scene=stack] .map-file[data-live-target] .map-kind
321.1　样式 .map-network[data-scene] .map-branch.structure
322.1　样式 .map-network[data-tracing] .map-branch.structure
323.1　样式 .map-network[data-tracing][data-level=overview] .map-direct.trace .map-edge
324.1　样式 .map-network[data-scene=wide]:not([data-packed],[data-dense]) .map-file[data-evidence] .map-evidence
327.1　样式 .map-network[data-scene] .map-step .map-halo[data-halo-live=false] :is(.halo-orbit,.halo-wave,.halo-wait,.halo-flow), .map-network[data-scene] .map-step .map-halo[data-halo-live=false]::before, .map-netw…
330.1　样式 .map-network[data-scene] .map-label strong,.map-network[data-scene] .map-folder strong
331.1　样式 .map-network[data-scene=stack][data-band] .map-project
332.1　样式 .map-network[data-scene=stack] .map-project .map-symbol
333.1　样式 .map-network[data-scene=stack][data-band] .map-name h2, .map-network[data-scene=stack][data-band] .map-meta, .map-network[data-scene=stack][data-band] .map-live
338.1　样式 .map-network[data-scene=stack][data-band] .map-meta
339.1　样式 .map-network[data-scene=stack][data-band] .map-live
340.1　样式 .map-network[data-scene=stack][data-band] .map-step
341.1　样式 .map-network[data-scene=stack][data-band] .map-step .map-who, .map-network[data-scene=stack][data-band] .map-step .map-stage-label
345.1　样式 .map-network[data-scene=stack][data-band] .map-step .map-stage-label
346.1　样式 .map-network[data-scene=stack][data-band] .map-step:not([data-busy]) .map-duty
347.1　样式 .map-network[data-scene=stack] .map-step:after
348.1　样式 .map-network[data-scene]:is([data-scene=stack],[data-packed]) .map-file
349.1　样式 .map-network[data-scene]:is([data-scene=stack],[data-packed]) .map-kind
350.1　样式 .map-network[data-scene]:is([data-scene=stack],[data-packed]) .map-label
351.1　样式 .map-network[data-scene]:is([data-scene=stack],[data-packed]) :is(.map-delta,.map-dir)
352.1　样式 .map-network[data-scene][data-level=overview] .map-file
353.1　样式 .map-network[data-scene][data-level=overview] .map-kind
354.1　样式 .map-network[data-scene][data-level=overview] .map-folder
355.1　样式 .map-network[data-scene][data-level=overview] .map-folder strong
356.1　样式 .map-network[data-scene][data-level=overview] .map-edge
357.1　样式 .map-network[data-scene][data-level=overview] .map-file:not([data-tracked],[data-selected],[data-live-target]) .map-label
360.1　样式 .code-flow
361.1　样式 .flow-feed
362.1　样式 .flow-column,.flow-center
363.1　样式 .flow-column
363.83　变量 --tone　var(--mint)
364.1　样式 .flow-column[data-role=executor]
364.34　变量 --tone　var(--ice)
```

## code.css

`核心/OS/Program/code/code.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
365.1　样式 .flow-range
369.1　样式 .map-network:is([data-scene=stack],[data-short]) .flow-range
370.1　样式 .map-network[data-scene][data-band] .map-step[data-ready] .map-stage-label
371.1　样式 .map-network[data-scene] .map-step[data-ready]::after
372.1　样式 .map-checks
373.1　样式 .map-checks i
374.1　样式 .map-checks i[data-role=executor]
375.1　样式 .map-network[data-level=overview] .map-checks
376.1　样式 .flow-by,.flow-detail :empty,.flow-line :empty:not(i),.flow-center :empty
377.1　样式 .flow-list,.flow-center
381.1　样式 .flow-list
382.1　样式 .flow-entry
383.2　变量 --mark　var(--tone)
387.1　样式 .flow-entry:first-child
388.1　样式 .flow-entry[data-trace]
389.1　样式 .flow-list[data-above]
389.24　变量 --fade-top　16px
390.1　样式 .flow-list[data-scroll]
390.25　变量 --fade-bottom　16px
391.1　样式 .flow-list:is([data-above],[data-scroll])
392.1　样式 .flow-list:focus-visible,.flow-entry:focus-visible
393.1　样式 .flow-line
394.1　样式 .flow-dot
395.1　样式 .flow-version
396.1　样式 .flow-entry[data-linked][data-verified] .flow-meta
397.1　样式 .flow-time
398.1　样式 .flow-entry:is([data-state=record],[data-state=completed],[data-state=note]) .flow-state
399.1　样式 .flow-entry[data-state=completed] .flow-dot
400.1　样式 .flow-entry[data-kind=note] .flow-operation
401.1　样式 .flow-entry[data-kind=note] .flow-meta
402.1　样式 .flow-operation,.flow-file,.flow-meta,.flow-since,.flow-task,.flow-subject,.flow-agree-text,.flow-doc-pill
405.1　样式 .flow-operation
406.1　样式 .flow-detail
407.1　样式 .flow-file
408.1　样式 .flow-meta
409.1　样式 .flow-since
410.1　样式 .flow-entry:is([data-state=running],[data-state=queued]) .flow-state
411.1　样式 .flow-entry:is([data-state=failed],[data-state=stale],[data-state=unknown],[data-state=proposal])
411.99　变量 --mark　#ffd39a
412.1　样式 .flow-entry:is([data-state=failed],[data-state=stale],[data-state=unknown],[data-state=proposal]) .flow-state
413.1　样式 .flow-entry:is([data-linked],[data-state=running]) .flow-dot
414.1　样式 .flow-entry[data-linked] .flow-operation
415.1　样式 .code-flow[data-focus-active] .flow-entry:not([data-linked],[data-state=failed],[data-state=running])
416.1　条件或定义 @container (max-width:246px)
417.2　样式 .flow-time
418.2　样式 .flow-entry
419.2　样式 .flow-dot
421.1　条件或定义 @container (max-width:198px)
422.2　样式 .flow-list
423.2　样式 .flow-entry
424.2　样式 .flow-dot
425.2　样式 .flow-operation
426.2　样式 .flow-detail
427.2　样式 .flow-since
429.1　样式 .flow-center
434.1　样式 .flow-issue
435.1　样式 .flow-task
436.1　样式 .flow-context:not([hidden])
437.1　样式 .flow-context:not([data-action=""])::before
438.1　样式 .flow-subject
439.1　样式 .flow-result
440.1　样式 .flow-totals
441.1　样式 .flow-summary
442.1　样式 .flow-verdict
443.1　样式 .map-network[data-scene=stack] .flow-center:not([data-issue]):has(.flow-verdict:not([hidden])) .flow-result
444.1　样式 .map-network[data-scene=stack] .flow-result
445.1　样式 .flow-consensus
446.1　样式 .flow-agree,.flow-docs
447.1　样式 .flow-agree-tag,.flow-docs-label
448.1　样式 .flow-agree-recheck
449.1　样式 .flow-agree-tag,.flow-agree-recheck,.flow-docs-label
450.1　样式 .map-network[data-scene=stack] .flow-center
451.1　样式 .map-network[data-scene=stack] .flow-task
452.1　样式 body:is(.reduce-motion,[data-visible=false]) .code-viewport :is(.map-edge,[data-node],.flow-entry)
453.1　条件或定义 @media(prefers-reduced-motion:reduce)
453.39　样式 .code-viewport :is(.map-edge,[data-node],.flow-entry)
```

## code.mjs

`核心/OS/Program/code/code.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs、canvas-window.mjs

```text
11.34　创建或交互 doc.getElementById　'code-module-view'
11.79　创建或交互 doc.getElementById　'dock-code'
12.15　创建或交互 root.querySelector　'.code-world'
12.58　创建或交互 root.querySelector　'.code-viewport'
12.100　创建或交互 root.querySelector　'.code-notice'
17.3　创建或交互 entry.addEventListener　'click'
23.15　创建或交互 root.querySelector　'.code-nav'
24.12　动态状态 tools.hidden　true
27.3　动态状态 viewport.dataset.localZoom　''
27.33　动态状态 viewport.tabIndex　0
28.3　创建或交互 viewport.setAttribute　'aria-label'
31.5　动态状态 model.graph.style.transform　'translate3d('+x+'px,'+y+'px,0) scale('+scale+')'
86.26　动态状态 viewport.dataset.moving　'true'
89.3　创建或交互 viewport.addEventListener　'wheel'
90.63　创建或交互 doc.querySelector　'dialog:modal'
100.3　创建或交互 viewport.addEventListener　'dblclick'
101.3　创建或交互 viewport.addEventListener　'keydown'
115.30　动态状态 note.hidden　!message
127.36　创建或交互 world.replaceChildren
138.11　动态状态 root.dataset.projectId　id
146.39　创建或交互 n.toggleAttribute　'data-current'
147.22　创建或交互 model.graph.querySelectorAll　'.map-step'
148.7　创建或交互 row.toggleAttribute　'data-current'
173.5　动态状态 world.dataset.working　String(data.snapshot.working)
174.5　动态状态 root.dataset.viewMode　'map'
175.23　动态状态 root.dataset.mapped　'true'
249.60　创建或交互 entry.setAttribute　'aria-current'
256.3　创建或交互 doc.addEventListener　'code-activity'
276.3　创建或交互 doc.addEventListener　'code-overlay-bounds'
279.5　创建或交互 viewport.toggleAttribute　'data-overlay'
292.3　创建或交互 win.matchMedia('(prefers-reduced-motion: reduce)').addEventListener　'change'
295.3　创建或交互 doc.addEventListener　'workspace-view-change'
296.3　创建或交互 doc.addEventListener　'visibilitychange'
297.3　创建或交互 doc.addEventListener　'code-map-refresh'
301.18　动态状态 root.inert　true
302.20　动态状态 root.inert　false
```

## map-inspection.mjs

`核心/OS/Program/code/map-inspection.mjs`

产品与共享层 · 原清单未列入 · 直接引用 code.mjs

```text
28.4　创建或交互 old.setAttribute　'aria-expanded'
44.3　创建或交互 node.setAttribute　'aria-expanded'
45.3　动态状态 node.dataset.selected　'true'
56.4　创建或交互 node.setAttribute　'aria-expanded'
57.4　动态状态 node.dataset.selected　'true'
81.35　创建或交互 doc.querySelector　'dialog:modal'
93.2　创建或交互 viewport.addEventListener　'focusin'
100.2　创建或交互 viewport.addEventListener　'pointerover'
101.2　创建或交互 viewport.addEventListener　'pointerleave'
102.2　创建或交互 viewport.addEventListener　'click'
103.2　创建或交互 win.addEventListener　'keydown'
104.2　创建或交互 win.addEventListener　'blur'
105.2　创建或交互 doc.addEventListener　'visibilitychange'
106.2　创建或交互 signal?.addEventListener　'abort'
```

## project-map.mjs

`核心/OS/Program/code/project-map.mjs`

产品与共享层 · 原清单未列入 · 直接引用 code.mjs

```text
285.3　创建或交互 world.replaceChildren
298.14　创建或交互 doc.createElement　tag
298.37　动态状态 node.className　cls
303.11　创建或交互 el　host
303.40　创建或交互 i.setAttribute　'aria-hidden'
304.3　动态状态 i.innerHTML　'<svg viewBox="0 0 24 24"><path d="'+(icons[key]||icons.code)+'"/></svg>'
304.16　标记 svg
307.14　创建或交互 doc.createElementNS　tag
308.44　创建或交互 node.setAttribute　k
317.14　创建或交互 el　frame
317.48　创建或交互 el　stage
320.3　动态状态 node.dataset.node　key
320.25　动态状态 node.dataset.inspect　key
320.50　动态状态 node.tabIndex　0
321.3　创建或交互 node.setAttribute　'role'
321.37　创建或交互 node.setAttribute　'aria-expanded'
322.3　创建或交互 node.setAttribute　'aria-label'
329.3　动态状态 graph.dataset.band　'true'
329.29　动态状态 graph.dataset.scene　scene.compact?'stack':'wide'
330.3　创建或交互 graph.toggleAttribute　'data-short'
331.3　创建或交互 graph.toggleAttribute　'data-dense'
332.3　创建或交互 graph.toggleAttribute　'data-packed'
333.3　创建或交互 graph.style.setProperty　'--label-span'
334.3　创建或交互 graph.style.setProperty　'--stream-width'
336.18　动态状态 graph.dataset.standby　'true'
337.14　动态状态 graph.dataset.portrait　'true'
338.15　动态状态 graph.dataset.clustered　'true'
339.2　创建或交互 graph.style.setProperty　'--corner'
340.2　创建或交互 graph.style.setProperty　'--heart'
343.12　创建或交互 el　info
345.14　创建或交互 el　top
346.3　创建或交互 mark.setAttribute　'aria-hidden'
347.15　创建或交互 svg　mark
349.3　动态状态 glyph.innerHTML　programIconShapes.link
350.8　创建或交互 icon　top
351.14　创建或交互 el　top
352.13　创建或交互 el　top
352.39　创建或交互 el　live
353.15　创建或交互 el　live
354.13　创建或交互 el　info
355.2　动态状态 meta.hidden　!!data.liveOnly
357.14　创建或交互 el　meta
357.39　创建或交互 el　item
357.55　创建或交互 el　item
359.15　创建或交互 el　graph
360.2　创建或交互 scroll.setAttribute　'aria-label'
364.13　创建或交互 el　scroll
365.3　动态状态 row.style.left　x+'px'
365.25　动态状态 row.style.top　y+'px'
367.35　动态状态 row.dataset.author　role
368.14　创建或交互 el　row
370.4　动态状态 ring.dataset.haloLive　'false'
373.14　创建或交互 el　row
373.40　创建或交互 icon　face
374.14　创建或交互 el　row
374.46　创建或交互 el　line
375.17　创建或交互 el　what
376.3　创建或交互 el　what
377.15　创建或交互 el　what
378.14　创建或交互 el　line
379.16　创建或交互 el　line
379.47　创建或交互 el　detail
379.74　创建或交互 el　detail
380.18　创建或交互 el　line
383.14　创建或交互 svg　graph
385.10　创建或交互 svg　plane
390.13　创建或交互 svg　plane
399.3　创建或交互 flow.setAttribute　'd'
400.3　创建或交互 flow.setAttribute　'stroke'
427.17　创建或交互 svg　plane
445.3　创建或交互 svg　plane
448.13　创建或交互 svg　plane
450.16　创建或交互 svg　defs
451.3　创建或交互 svg　marker
467.15　创建或交互 svg　plane
468.14　创建或交互 svg　layer
472.13　创建或交互 el　graph
472.31　动态状态 eln.style.left　n.x+'px'
472.55　动态状态 eln.style.top　n.y+'px'
479.3　创建或交互 region.style.setProperty　'--tint'
481.15　创建或交互 el　region
482.3　创建或交互 icon　label
484.3　创建或交互 el　label
485.3　创建或交互 el　label
493.3　动态状态 node.dataset.file　n.path
493.28　动态状态 node.dataset.kind　n.type
494.22　动态状态 node.dataset.upper　'true'
497.4　创建或交互 node.style.setProperty　'--tint'
498.15　动态状态 node.dataset.above　'true'
500.15　创建或交互 el　node
500.41　创建或交互 icon　badge
501.15　创建或交互 el　node
502.3　创建或交互 el　label
503.32　创建或交互 el　label
504.15　创建或交互 el　label
504.50　创建或交互 el　node
505.17　动态状态 node.dataset.activity　'true'
506.21　创建或交互 el　label
508.18　创建或交互 el　badge
509.3　创建或交互 verified.setAttribute　'aria-hidden'
514.15　创建或交互 el　graph
515.3　创建或交互 icon　quiet
515.28　创建或交互 el　quiet
527.3　创建或交互 graph.toggleAttribute　'data-tracing'
530.4　创建或交互 w.layer.classList.toggle　'trace'
534.4　创建或交互 n.toggleAttribute　'data-tracked'
535.4　创建或交互 n.toggleAttribute　'data-neighbour'
540.4　动态状态 graph.dataset.level　scene.dense&&scale<1.52?'overview':'detail'
541.4　动态状态 graph.dataset.density　scene.compact?'tight':'roomy'
542.4　创建或交互 graph.style.setProperty　'--actor-size'
543.4　创建或交互 graph.style.setProperty　'--file-size'
544.4　创建或交互 graph.style.setProperty　'--dot-size'
545.4　创建或交互 graph.style.setProperty　'--folder-size'
549.34　动态状态 graph.dataset.level　level
553.27　创建或交互 graph.style.setProperty　key
556.3　创建或交互 graph.toggleAttribute　'data-small'
557.3　动态状态 graph.dataset.density　tight?'tight':'roomy'
573.53　创建或交互 actor.row.toggleAttribute　'data-busy'
580.5　创建或交互 actor.face.replaceChildren
582.16　创建或交互 doc.createElement　'img'
583.6　动态状态 img.className　'map-agent-avatar'
584.6　动态状态 img.onerror　()=>{if(actor.avatarSrc===safeSrc){actor.avatarSrc='';delete actor.face.dataset.hasAvatar;actor.face.replaceChildren();icon(act…
584.108　创建或交互 actor.face.replaceChildren
584.137　创建或交互 icon　actor.face
586.6　动态状态 actor.face.dataset.hasAvatar　'true'
589.6　创建或交互 icon　actor.face
593.4　创建或交互 actor.row.toggleAttribute　'data-waiting'
594.4　创建或交互 actor.row.toggleAttribute　'data-ready'
597.5　动态状态 actor.ring.dataset.haloLive　String(active&&!person?.waiting)
615.13　动态状态 actor.row.dataset.file　file.path
619.5　创建或交互 actor.row.setAttribute　'aria-label'
620.5　动态状态 actor.delta.hidden　true
621.10　动态状态 actor.delta.hidden　false
625.5　创建或交互 actor.transit.setAttribute　'd'
629.34　创建或交互 node.toggleAttribute　'data-live-target'
639.3　创建或交互 node.replaceChildren
641.11　创建或交互 el　node
643.17　创建或交互 el　node
644.19　创建或交互 el　node
652.3　创建或交互 info.setAttribute　'aria-label'
655.28　动态状态 totals[i].parentNode.hidden　i!==0&&!n
666.4　动态状态 row.dataset.receipt　receiptKey(step)
668.35　动态状态 state.dataset.at　at
684.4　创建或交互 row.setAttribute　'aria-label'
686.4　动态状态 row.dataset.file　file
696.25　创建或交互 verified.replaceChildren
697.32　动态状态 el(verified,'i','').dataset.role　person.role
697.32　创建或交互 el　verified
698.5　创建或交互 node.setAttribute　'aria-label'
703.5　创建或交互 people.replaceChildren
704.11　动态状态 node.dataset.actors　id
705.29　动态状态 el(people,'span','',who(role)).dataset.author　role
705.29　创建或交互 el　people
726.16　创建或交互 w.path.setAttribute　'class'
727.4　创建或交互 w.path.setAttribute　'marker-end'
732.2　创建或交互 world.toggleAttribute　'data-first'
733.2　创建或交互 world.replaceChildren　frame
```

## project-menu.mjs

`核心/OS/Program/code/project-menu.mjs`

产品与共享层 · 原清单未列入

```text
5.16　创建或交互 doc.createElement　'button'
5.48　创建或交互 doc.createElement　'div'
6.24　动态状态 trigger.className　'code-projects'
8.2　创建或交互 trigger.setAttribute　'aria-expanded'
8.48　创建或交互 root.querySelector　'.code-nav'
9.2　动态状态 box.className　'code-chooser'
9.31　动态状态 box.hidden　true
9.47　动态状态 box.dataset.canvasInput　''
10.2　创建或交互 box.setAttribute　'role'
10.36　创建或交互 box.setAttribute　'aria-label'
13.13　动态状态 box.hidden　true
13.29　创建或交互 trigger.setAttribute　'aria-expanded'
17.16　创建或交互 doc.createElement　'button'
18.3　动态状态 button.onclick　click
23.13　动态状态 box.inert　true
30.22　动态状态 box.inert　false
40.4　创建或交互 box.replaceChildren
41.16　创建或交互 doc.createElement　'strong'
44.21　创建或交互 row.setAttribute　'aria-current'
47.16　创建或交互 doc.createElement　'form'
47.48　创建或交互 doc.createElement　'input'
47.82　创建或交互 doc.createElement　'button'
48.69　创建或交互 input.setAttribute　'aria-label'
50.5　动态状态 form.onsubmit　e=>{e.preventDefault();const name=input.value.trim();if(name)void run(current=>api.codeProject({action:'create',current,name}))…
51.5　创建或交互 box.replaceChildren　form
55.4　动态状态 box.hidden　false
55.21　创建或交互 trigger.setAttribute　'aria-expanded'
56.4　创建或交互 box.querySelector　'[aria-current]'
59.2　动态状态 trigger.onclick　open
60.2　创建或交互 doc.addEventListener　'pointerdown'
61.2　创建或交互 doc.defaultView.addEventListener　'keydown'
64.2　创建或交互 signal.addEventListener　'abort'
```
