# 界面 · 中枢与诊断 · 1

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-observation.mjs

`中枢/AIDEBUG/agent-observation.mjs`

工程工具 · 原清单未列入 · 直接引用 agent-evidence.mjs

```text
118.17　样式 <!doctype html> <html lang="zh-CN"><meta charset="utf-8"> <meta name="viewport" content="width=device-width,initial-scale=1"> <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-s…
124.25　样式 body
125.1　样式 main
126.1　样式 header,.tools,footer,.bar,.rail button
127.1　样式 header
127.57　样式 h1
128.1　样式 small,footer
128.43　样式 #status
129.1　样式 #status.warn
130.1　样式 .layout
131.1　样式 .rail
131.48　样式 .rail button
132.1　样式 button
133.1　样式 button:focus-visible
133.48　样式 button:hover
134.1　样式 button[aria-pressed=true]
135.1　样式 .rail strong
135.29　样式 .rail small
135.58　样式 .rail b
135.80　样式 .rail b.warn
136.1　样式 .bar
136.31　样式 .tools
136.57　样式 .tools strong
137.1　样式 .photo
138.1　样式 img
138.74　样式 img[hidden],[hidden]
139.1　样式 #task
139.40　样式 #facts
140.1　样式 footer
141.1　条件或定义 @media(max-width:880px)
141.25　样式 .layout
141.69　样式 .rail
141.116　样式 .rail button
141.143　样式 .rail small
141.168　样式 .tools strong
141.193　样式 .bar
141.207　样式 button
141.231　样式 .tools
142.1　条件或定义 @media(prefers-reduced-motion:reduce)
142.39　样式 *
144.1　标记 main
144.7　标记 header
144.15　标记 div
144.20　标记 small
144.54　标记 h1
144.73　标记 div#status　status
145.1　标记 div.layout
145.21　标记 nav#roles.rail　程序
145.72　标记 section
146.1　标记 div.tools
146.20　标记 strong#title
146.54　标记 div#phases.bar
146.89　标记 button#play
147.1　标记 div.photo
147.20　标记 img#frame
147.50　标记 span#waiting
148.1　标记 p#task
148.18　标记 div#facts
149.1　标记 footer
149.9　标记 span#totals
149.34　标记 span
172.1　样式 function pause()
177.1　样式 function select(i,k)
187.40　样式 if(f)
194.1　样式 function next()
194.17　样式 if(cursor+1>=shots.length)
195.1　样式 if(rows.length)
198.1　样式 if(data.finished&&shots.length>1)
199.35　样式 b.onclick=()=>
199.50　样式 if(timer)
203.1　样式 if(!data.finished)
204.2　样式 $('play').onclick=()=>
```

## board-observer.mjs

`中枢/AIDEBUG/board-observer.mjs`

工程工具 · 原登记消费 box.os-window · 直接引用 map.mjs

```text
10.13　创建或交互 card.querySelector　'.hub-block-head'
43.3　动态状态 card.dataset.placed　'true'
43.30　动态状态 card.dataset.moving　'true'
47.3　创建或交互 head.addEventListener　name
54.2　创建或交互 head.addEventListener　'click'
55.2　创建或交互 head.addEventListener　'pointerdown'
56.2　创建或交互 head.addEventListener　'pointermove'
57.2　创建或交互 win.addEventListener　'blur'
58.2　创建或交互 win.addEventListener　'keydown'
127.2　创建或交互 stage.addEventListener　'pointermove'
129.3　创建或交互 stage.addEventListener　name
131.2　创建或交互 doc.addEventListener　'visibilitychange'
132.2　创建或交互 win.addEventListener　'blur'
354.2　动态状态 state.hidden　!verified&&!['fail','broken','blocked','notice'].includes(verification?.state)
356.2　创建或交互 state.toggleAttribute　'data-measured'
357.14　创建或交互 state.style.setProperty　'--checked'
364.2　创建或交互 list.replaceChildren
366.13　创建或交互 doc.createElement　'div'
366.44　创建或交互 doc.createElement　'dt'
366.74　创建或交互 doc.createElement　'dd'
367.3　动态状态 row.className　'hub-moment'
367.30　动态状态 row.dataset.tone　item.tone
367.57　动态状态 row.dataset.id　item.id
368.3　动态状态 label.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>'
368.20　标记 svg
368.64　标记 path
369.3　创建或交互 label.querySelector('path').setAttribute　'd'
369.3　创建或交互 label.querySelector　'path'
377.14　创建或交互 doc.createElement　'aside'
378.2　动态状态 panel.className　'hub-readout'
378.32　动态状态 panel.hidden　true
378.50　动态状态 panel.inert　true
379.2　动态状态 panel.innerHTML　 <div class="hub-readout-top"> <svg class="hub-locus" viewBox="-8 -8 16 16" aria-hidden="true"><path/></svg> <h2></h2><span cla…
379.19　标记 div.hub-readout-top
380.4　标记 svg.hub-locus
380.68　标记 path
381.4　标记 h2
381.13　标记 span.hub-health
381.45　标记 span.hub-readout-count
383.3　标记 dl.hub-readout-moments
384.3　标记 div.hub-readout-demo
385.3　标记 div.hub-flow
386.4　标记 div.hub-flow-in
386.29　标记 b
386.36　标记 span
387.4　标记 svg　img
388.5　标记 g
389.6　标记 path.hub-in
390.6　标记 path.hub-out
392.5　标记 g
393.6　标记 circle
394.6　标记 circle.hub-out
395.6　标记 circle.hub-in
397.5　标记 text
397.53　标记 text
399.4　标记 div.hub-flow-out
399.30　标记 b
399.37　标记 span
402.47　创建或交互 head.querySelector　'.hub-readout-count'
402.97　创建或交互 icon.querySelector　'path'
403.14　创建或交互 plot.querySelector　'svg'
403.49　创建或交互 plot.querySelector　'.hub-flow-in b'
403.95　创建或交互 plot.querySelector　'.hub-flow-out b'
404.12　创建或交互 chart.querySelector　'circle.hub-in'
404.55　创建或交互 chart.querySelector　'text'
405.15　创建或交互 doc.createElement　'div'
406.2　动态状态 direct.className　'hub-readout-direct'
406.40　动态状态 direct.hidden　true
411.37　创建或交互 demo.replaceChildren
411.60　创建或交互 moments.replaceChildren
411.86　创建或交互 direct.replaceChildren
412.3　动态状态 demo.hidden　true
412.20　动态状态 direct.hidden　true
412.39　动态状态 panel.hidden　true
417.11　创建或交互 direct.replaceChildren
417.36　动态状态 direct.hidden　true
418.3　动态状态 direct.dataset.status　dr.status
418.35　动态状态 direct.dataset.tone　dr.tone
418.63　动态状态 direct.dataset.scope　dr.scope||'node'
419.3　创建或交互 direct.replaceChildren
420.13　创建或交互 doc.createElement　'div'
420.38　动态状态 row.className　'hub-rd-head'
421.17　创建或交互 doc.createElement　'span'
421.43　动态状态 scopeEl.className　'hub-rd-scope'
423.17　创建或交互 doc.createElement　'strong'
423.45　动态状态 badgeEl.className　'hub-rd-badge'
426.15　创建或交互 doc.createElement　'span'
426.41　动态状态 sumEl.className　'hub-rd-summary'
427.16　创建或交互 doc.createElement　'small'
427.43　动态状态 metaEl.className　'hub-rd-meta'
431.15　创建或交互 doc.createElement　'small'
431.42　动态状态 line.className　'hub-rd-meta'
434.3　动态状态 direct.hidden　false
448.3　动态状态 panel.dataset.target　facts.id
448.33　创建或交互 panel.style.setProperty　'--zone-ink'
450.37　创建或交互 icon.replaceChildren　...Array.from(facts.glyph.children,part=>part.cloneNode(true))
452.4　创建或交互 fallback.setAttribute　'd'
454.4　创建或交互 icon.replaceChildren　fallback
456.3　动态状态 panel.dataset.view　view
457.3　动态状态 moments.hidden　view!=='moments'
457.35　动态状态 plot.hidden　view==='moments'
461.4　动态状态 direct.hidden　false
463.14　创建或交互 doc.createElement　i?'small':'span'
464.5　动态状态 el.className　i?'hub-rd-meta':'hub-rd-summary'
467.27　动态状态 plot.hidden　true
470.3　动态状态 panel.dataset.state　verification?.state||''
473.3　动态状态 count.hidden　!count.textContent||!state.hidden||view==='moments'
475.3　创建或交互 plot.toggleAttribute　'data-no-in'
476.3　创建或交互 plot.toggleAttribute　'data-no-out'
477.3　创建或交互 arc.setAttribute　'stroke-dasharray'
480.3　创建或交互 chart.setAttribute　'aria-label'
483.3　创建或交互 panel.setAttribute　'aria-label'
484.3　动态状态 panel.hidden　false
489.38　动态状态 demo.hidden　false
490.63　动态状态 demo.hidden　false
527.14　创建或交互 doc.createElementNS　tag
528.50　创建或交互 item.setAttribute　key
531.14　界面构造 make　make('g',{class:'hub-circuits','aria-hidden':true,'pointer-events':'none'})
532.13　界面构造 make　make('g',{class:'hub-probe-links'})
532.56　界面构造 make　make('g',{class:'hub-live-links'})
543.20　创建或交互 look.replaceChildren
551.21　界面构造 make　make('path',{d,class:'hub-wire-contrast'})
552.6　界面构造 make　make('path',{d,stroke:out?'#70e6cb':'#8bcaff','data-from':from,'data-to':to,class:'hub-inspected-line'})
555.14　界面构造 make　make('g',{transform:'translate('+b.x+' '+b.y+') rotate('+theta+')'})
556.15　界面构造 make　make('path',{'data-from':from,'data-to':to,stroke:out?'#70e6cb':'#8bcaff', class:'hub-direction',d:'M-4 -2.75L0 0 -4 2.75'})
564.14　界面构造 make　make('rect',{class:'hub-peek-pin',x:p.x-r,y:p.y-r,width:r*2,height:r*2, rx:r*ratio,stroke:value.accent||'#afdfff'})
567.5　创建或交互 pin.setAttribute　'data-detail-shape'
568.5　创建或交互 pin.style.setProperty　'--hub-detail-corner'
588.12　界面构造 make　make('g',{'data-kind':kind,'data-from':from,'data-to':to})
592.13　界面构造 make　make('path',{d,stroke:color,class:'hub-arc-base'})
593.11　创建或交互 el.setAttribute　'data-tracked'
594.32　界面构造 make　make('path',{d,stroke:color,class:'hub-arc-beam',pathLength:100})
596.4　创建或交互 el.style.setProperty　'--hub-duration'
597.4　创建或交互 el.style.setProperty　'--hub-travel'
598.4　创建或交互 el.style.setProperty　'--hub-lag'
609.35　创建或交互 child.setAttribute　'd'
```

## browser-hints.cjs

`中枢/AIDEBUG/browser-hints.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
9.12　创建或交互 document.querySelector　'.program-icon-button'
9.61　创建或交互 b.querySelector　'.program-readout'
15.14　创建或交互 document.querySelector　'.browser-navigation'
15.64　创建或交互 nav.querySelector　'.tab.selected [role=tab]'
17.13　创建或交互 document.getElementById　id
20.35　创建或交互 document.body.classList.contains　'navigation-folded'
21.10　创建或交互 tab?.querySelector　'.tab-label'
21.63　创建或交互 document.getElementById　'tabs'
52.14　创建或交互 document.querySelector　'.browser-navigation'
52.97　创建或交互 document.getElementById　'chrome'
53.64　创建或交互 document.getElementById　'address-toggle'
89.13　创建或交互 document.querySelector　'.browser-navigation'
95.15　创建或交互 document.querySelector　'.browser-bar-track'
98.35　创建或交互 document.getElementById　'chrome'
111.102　创建或交互 document.body.classList.contains　'reduce-motion'
123.103　创建或交互 document.getElementById　'chrome'
132.13　创建或交互 document.getElementById　'address'
133.19　创建或交互 document.getElementById　'chrome'
134.30　创建或交互 document.getElementById　'panel-backdrop'
142.64　创建或交互 document.getElementById　'address-toggle'
171.12　创建或交互 document.querySelector　sel
179.14　创建或交互 document.getElementById　'tip'
179.77　创建或交互 el.querySelector　'strong'
183.104　创建或交互 el.querySelector　'small'
```

## browser-portrait.cjs

`中枢/AIDEBUG/browser-portrait.cjs`

工程工具 · 原清单未列入 · 直接引用 program-bars.cjs

```text
11.13　创建或交互 document.querySelector　'.chat-layer-mini'
11.61　创建或交互 mini?.querySelector　'.chat-layer-avatar .role-ring'
12.16　创建或交互 document.querySelectorAll　'.chat-entry.eyra:not(.brief) .role-ring,.program-empty-identity:not([hidden]) > .role-ring'
19.24　创建或交互 mini?.querySelector　'.chat-layer-avatar'
27.48　创建或交互 document.getElementById　id
45.223　标记 h1
45.238　标记 input
45.258　标记 p
65.42　创建或交互 document.getElementById　'chrome'
65.95　创建或交互 document.querySelector　'nav'
66.64　创建或交互 document.querySelector　'[role=tab]'
88.47　创建或交互 document.querySelector　'.program-icon-button'
121.51　创建或交互 document.querySelector　'input'
134.35　创建或交互 document.querySelector　'.program-icon-button'
136.17　创建或交互 document.querySelector　'.program-icon-button'
162.32　创建或交互 document.querySelector　'.program-icon-button'
164.49　创建或交互 document.querySelector　'input'
```

## capacity.cjs

`中枢/AIDEBUG/capacity.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
46.13　创建或交互 document.createElement　'canvas'
82.87　创建或交互 document.querySelector　'#launch-terminal'
86.47　创建或交互 document.querySelector　'#workspace-module-view'
87.11　创建或交互 document.querySelectorAll　'.ws-card img'
93.22　创建或交互 document.querySelector　'#workspace-module-view .canvas-surface'
93.93　创建或交互 viewport.querySelector　'.workspace-world'
105.44　创建或交互 world.querySelectorAll　'.ws-card'
105.94　创建或交互 world.querySelectorAll　'img[src]'
111.17　创建或交互 document.getElementById　'workspace-module-view'
111.68　创建或交互 root.querySelector　'.canvas-surface'
114.142　创建或交互 v.querySelector　'.workspace-world'
125.18　创建或交互 document.querySelector　'.workspace-world'
126.103　创建或交互 world.querySelectorAll　'.ws-card'
127.14　创建或交互 world.querySelectorAll　'.ws-card img[src]'
139.15　创建或交互 document.querySelector　'.workspace-viewport'
141.59　创建或交互 document.querySelector　'.ws-ruler,.ws-grid'
142.20　创建或交互 v.querySelectorAll　'.ws-card[data-number]'
146.71　创建或交互 document.querySelector　'.ws-goto'
150.18　创建或交互 document.querySelector　'.ws-card[data-number="A-500"]'
151.78　创建或交互 document.querySelector　'.ws-goto'
152.9　创建或交互 document.querySelector　'.ws-ruler,.ws-grid'
169.47　创建或交互 document.querySelector　'.workspace-world'
170.10　创建或交互 document.querySelectorAll　'.ws-card img'
179.17　创建或交互 document.querySelector　'[data-window=library]'
179.67　创建或交互 frame?.querySelector　'.os-caption'
187.6　创建或交互 document.getElementById　'launch-library'
193.18　创建或交互 document.querySelector　'[data-window=library] .os-caption'
210.21　创建或交互 document.querySelector　'[data-window=library] [data-window-action=minimize]'
211.21　创建或交互 document.getElementById　'launch-library'
213.20　创建或交互 document.querySelector　'[data-window=library] [data-window-action=close]'
214.51　创建或交互 document.querySelector　'[data-window=library],#launch-library[data-running],.os-float-layer'
215.72　创建或交互 document.querySelectorAll　'#system-windows *'
```

## choose-session-model.cjs

`中枢/AIDEBUG/choose-session-model.cjs`

工程工具 · 原清单未列入 · 直接引用 handover.cjs、partners-members.cjs

```text
13.19　创建或交互 document.querySelectorAll　'.surface-model-name'
24.34　创建或交互 document.querySelector　s+' .sm-btn-confirm'
```

## city-guide.mjs

`中枢/AIDEBUG/city-guide.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
14.11　创建或交互 doc.createElement　tag
15.9　动态状态 el.className　cls
22.13　创建或交互 doc.createElement　'div'
23.2　动态状态 root.className　'city-guide'
23.30　动态状态 root.dataset.orbitControl　''
24.2　动态状态 root.innerHTML　  <section id="city-search" role="search" aria-label="中枢检索" hidden> <input type="search" placeholder="查找节点、元件、功能或源码" aria-label…
25.3　标记 section#city-search　search · 中枢检索
26.4　标记 input　查找节点、元件、功能或源码 · search
27.4　标记 div.city-filters　group · 查找范围
28.4　标记 div#city-results　定位结果
29.4　标记 small　status
31.3　标记 div.city-area　group · 区域导航
32.4　标记 button　返回原视角 · button
32.45　标记 svg
32.89　标记 path
33.4　标记 button　button
33.76　标记 svg
33.120　标记 circle
33.155　标记 path
33.187　标记 span
42.3　动态状态 area.hidden　!block
47.2　动态状态 backButton.onclick　back
48.2　动态状态 searchButton.onclick　()=>open(true)
49.2　创建或交互 stage.setAttribute　'aria-keyshortcuts'
50.2　创建或交互 stage.setAttribute　'aria-description'
71.3　动态状态 panel.hidden　true
72.3　创建或交互 searchButton.setAttribute　'aria-expanded'
85.34　创建或交互 stage.querySelector　'.hub-workbench'
93.15　创建或交互 card.querySelector　'.hub-reading[data-loaded=true]'
95.22　创建或交互 body.querySelectorAll　'h2'
99.3　创建或交互 card.addEventListener　'wheel'
110.36　创建或交互 button.setAttribute　'aria-pressed'
126.15　界面构造 element　element(doc,'button','','city-result')
127.23　动态状态 btn.dataset.cityId　id
128.31　动态状态 btn.dataset.primary　'true'
137.5　动态状态 btn.dataset.scope　shelfScope({type,data})
138.16　界面构造 element　element(doc,'b',title)
138.39　界面构造 element　element(doc,'span',subtitle)
138.68　界面构造 element　element(doc,'small',label)
139.5　动态状态 btn.onclick　()=>activate(id)
143.9　创建或交互 list.replaceChildren　batch
149.3　动态状态 list.onscroll　()=>{if(list.scrollTop+list.clientHeight>list.scrollHeight-160)extend();}
150.3　动态状态 list.onfocusin　()=>{if(doc.activeElement===list.lastElementChild)extend();}
153.31　界面构造 element　element(doc,'p',q?(name?name+'中没有匹配项':'没有匹配项'):active==='关注'?'暂无需要关注的项目':'暂无条目')
154.3　动态状态 footer.hidden　!q||!rows.length
158.49　创建或交互 stage.querySelector　'[data-tracing]'
162.13　动态状态 panel.hidden　false
163.3　创建或交互 searchButton.setAttribute　'aria-expanded'
165.3　动态状态 bar.hidden　local
167.3　创建或交互 input.setAttribute　'aria-label'
177.3　动态状态 index.onKnowledge　()=>{if(index===directory&&!panel.hidden&&input.value)render();}
185.3　创建或交互 bar.replaceChildren
189.12　界面构造 element　element(doc,'button',modeName(filter)+' '+count)
190.20　动态状态 b.dataset.mode　filter
190.42　动态状态 b.onclick　()=>{ mode=mode===filter?'':filter; render();input.focus({preventScroll:true}); }
197.2　动态状态 input.oninput　render
202.2　创建或交互 stage.addEventListener　'auxclick'
206.2　创建或交互 root.addEventListener　'keydown'
214.9　创建或交互 list.querySelector　'.city-result'
228.2　创建或交互 scope.addEventListener　'keydown'
234.2　创建或交互 stage.addEventListener　'pointerdown'
235.2　创建或交互 root.addEventListener　'focusout'
263.13　界面构造 element　element(doc,'div','','city-relations')
270.13　界面构造 element　element(doc,'bdi',name+missing,'city-symbol')
276.14　界面构造 element　element(doc,'div','','city-relation-row')
277.15　界面构造 element　element(doc,'span',title,'city-rel-name')
278.3　动态状态 list.dataset.relation　title
279.3　创建或交互 list.setAttribute　'role'
279.37　创建或交互 list.setAttribute　'aria-label'
280.15　界面构造 element　element(doc,'div','','city-targets')
283.17　界面构造 element　element(doc,'span','静态索引未匹配','city-none')
298.56　界面构造 element　element(doc,'bdi',facts.path,'city-file-path')
301.48　界面构造 element　element(doc,'span',name,'city-symbol')
308.49　界面构造 element　element(doc,'span',check,'city-symbol')
328.24　界面构造 element　element(doc,'p','当前启动包构建清单未覆盖此文件')
330.45　界面构造 element　element(doc,'span',key,'city-symbol')
335.50　界面构造 element　element(doc,'span',name,'city-symbol')
```

## cockpit-board.mjs

`中枢/AIDEBUG/cockpit-board.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
39.45　创建或交互 card.querySelector　'.hub-card-name'
40.26　创建或交互 card.querySelector　'#hub-doc-view'
```

## code-split.cjs

`中枢/AIDEBUG/code-split.cjs`

工程工具 · 原清单未列入 · 直接引用 studio.cjs

```text
7.67　创建或交互 document.getElementById　id
15.64　创建或交互 document.querySelector　'#code-module-view'
16.74　创建或交互 document.getElementById　'workspace-module-view'
16.132　创建或交互 document.querySelector　'#code-module-view .ws-artist'
19.29　创建或交互 document.querySelector　'#code-module-view .code-world .map-network'
22.18　创建或交互 document.querySelector　'.code-viewport'
28.16　创建或交互 document.getElementById　'code-module-view'
28.64　创建或交互 root.querySelector　'.code-world .map-network'
30.18　创建或交互 map?.querySelector　'[data-node="'+key+'"]'
36.17　创建或交互 root.querySelector　'.workspace-world,.ws-card,.ws-artist,.ws-studio'
```

## coding-observation.mjs

`中枢/AIDEBUG/coding-observation.mjs`

工程工具 · 原清单未列入 · 直接引用 coding-session.mjs

```text
159.13　样式 <!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"> <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-sr…
162.25　样式 body
163.1　样式 header,.controls,section,aside
163.73　样式 header
164.1　样式 h1
164.67　样式 small,#time,p
164.95　样式 small
165.1　样式 strong,#result
165.30　样式 section
165.67　样式 article
166.1　样式 img
167.1　样式 .controls
167.34　样式 button
168.1　样式 button:hover,button.current
169.1　样式 #play
170.1　样式 input
170.50　样式 #time
171.1　样式 nav
171.69　样式 nav button
172.1　样式 nav small
172.52　样式 aside
173.1　样式 aside div
173.67　样式 aside b
174.1　样式 table
174.77　样式 td,th
174.182　样式 th
175.1　样式 h2
175.35　样式 details
175.59　样式 summary
175.82　样式 p
175.98　样式 .wrap
175.118　样式 .warn
176.1　样式 #geometry
177.1　样式 #geometry p
177.26　样式 #geometry b
177.70　样式 #geometry b.aria
178.1　条件或定义 @media(max-width:890px)
178.25　样式 body
178.48　样式 section
178.70　样式 article
178.89　样式 nav
178.123　样式 header
178.145　样式 .controls button
178.178　样式 #time
180.1　标记 header
180.9　标记 div
180.14　标记 small
180.55　标记 h1
180.87　标记 div#result
181.1　标记 section
181.10　标记 article
181.19　标记 a#full
181.63　标记 img#scene
182.1　标记 div.controls
182.23　标记 button#prev　上一帧
182.68　标记 button#play
182.97　标记 button#next　下一帧
182.142　标记 input#scrub　帧 · range
182.206　标记 span#time
183.1　标记 strong#description
183.35　标记 div#geometry　当前画布布局
183.90　标记 nav#rail　关键画面
184.1　标记 p#canvasSummary
185.1　标记 aside#stats
186.1　标记 p#timing
186.20　标记 p#perf
187.1　标记 p#frameCoverage
188.1　标记 details#slowFrames
188.33　标记 summary
188.58　标记 div.wrap
188.76　标记 table#slowRows
189.1　标记 p
190.1　标记 h2
190.21　标记 p#coverage
191.1　标记 div.wrap
191.19　标记 table#tokens
192.1　标记 p
193.1　标记 p
194.1　标记 h2
194.15　标记 div.wrap
194.33　标记 table#roles
195.1　标记 p
196.1　标记 details
196.15　标记 summary
196.41　标记 div.wrap
196.59　标记 table#trace
197.1　标记 p
197.90　标记 small#build
202.1　样式 const add=(p,tag,t)=>
206.1　样式 const
213.1　样式 function caption(f)
224.1　样式 function showLayout(b)
227.2　样式 if(!l)
229.2　样式 for(const [seat,v] of [['mira',l.workspace],['aria',l.executor]])
232.3　样式 if(!v.rows)
239.1　样式 function show(index)
248.2　样式 if(Array.isArray(ranges))
258.1　样式 function stop()
259.1　样式 $('play').onclick=()=>
260.44　样式 $('scrub').oninput=e=>
261.1　样式 $('prev').onclick=()=>
261.44　样式 $('next').onclick=()=>
264.1　样式 if(!d.done)
267.2　样式 function live()
270.2　样式 follow.onclick=()=>
271.3　样式 if(refresh)
272.3　样式 else
280.1　样式 for(const [key,v] of items)
283.1　样式 const row=(id,values,head=false)=>
288.1　样式 if(m.telemetry)
289.2　样式 const
292.2　样式 if(p.frameSegments!=null)
297.2　样式 if(p.longFrames?.length)
306.1　样式 for(const r of [...m.roles,m])
312.1　样式 for(const t of turns)
```

## coding-session.mjs

`中枢/AIDEBUG/coding-session.mjs`

工程工具 · 原清单未列入 · 直接引用 hub.mjs

```text
162.186　标记 body
```

## contact-lab.cjs

`中枢/AIDEBUG/contact-lab.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs、main.cjs

```text
26.2　动态状态 document.getElementById('status-anchor').dataset.ready　'true'
26.2　创建或交互 document.getElementById　'status-anchor'
33.13　创建或交互 document.querySelector　s
40.41　创建或交互 document.querySelectorAll　'.sd-context:popover-open button'
41.59　创建或交互 d.querySelector　'input'
41.95　创建或交互 d.querySelector　'form'
42.16　创建或交互 document.getElementById　'sd-tab-'+id
61.21　创建或交互 document.querySelectorAll　'.sd-context:popover-open button'
65.121　创建或交互 document.querySelectorAll　'.contact-editor:modal .ce-effect-field'
84.86　创建或交互 menu().querySelectorAll　'button'
86.113　创建或交互 menu().querySelectorAll　'button'
94.44　创建或交互 document.querySelectorAll　'.sd-context:popover-open button'
95.4　创建或交互 document.querySelector　'.sd-context:popover-open'
120.15　创建或交互 row('group:x').querySelector　'.group-face'
127.56　创建或交互 editor().querySelector　'input[type=file]'
128.35　创建或交互 editor()?.querySelector　'.ge-face[aria-label]'
130.18　创建或交互 document.createElement　'canvas'
136.65　创建或交互 editor().querySelector　'.ge-reset'
141.41　创建或交互 editor()?.querySelector　'.ge-face img'
142.4　创建或交互 editor().querySelector　'.ce-cancel'
144.162　创建或交互 editor()?.querySelector　'.ge-face img'
145.4　创建或交互 editor().querySelector　'.ce-primary'
146.133　创建或交互 face.querySelector　'img'
151.44　创建或交互 editor()?.querySelector　'.ge-face img'
152.4　创建或交互 editor().querySelector　'.ge-reset'
152.92　创建或交互 editor()?.querySelector　'.ge-face .group-face'
153.4　创建或交互 editor().querySelector　'.ce-primary'
161.20　创建或交互 row('group:x')?.querySelector　'.group-face'
163.39　创建或交互 portrait.querySelector　'img'
168.56　创建或交互 document.querySelectorAll　'.sd-context:popover-open button'
169.4　创建或交互 document.querySelector　'.sd-context:popover-open'
174.94　创建或交互 document.getElementById　'sd-tab-people'
188.16　创建或交互 BrowserWindow　{show:false,focusable:false,skipTaskbar:true,width:1100,height:720,webPreferences:{offscreen:true,session:ses,nodeIntegration:f…
189.51　创建或交互 wc.setWindowOpenHandler　()=>({action:'deny'})
```

## desktop-probe.cjs

`中枢/AIDEBUG/desktop-probe.cjs`

工程工具 · 原清单未列入 · 直接引用 coverage.mjs、cockpit-actions.cjs、main.cjs

```text
7.57　创建或交互 document.getElementById　'presence-avatar'
7.100　创建或交互 document.querySelector　'[data-aidebug="'+CSS.escape(id)+'"]'
7.163　创建或交互 document.getElementById　id
8.15　创建或交互 document.querySelector　'.sd-person[draggable=true] .sd-person-open'
8.85　创建或交互 document.querySelector　'.sd-person .sd-person-open'
9.22　创建或交互 document.querySelector　'.contact-editor:modal'
11.114　创建或交互 contactDialog?.querySelector　contactControl
14.15　创建或交互 document.getElementById　'home-inbox'
14.60　创建或交互 drawer?.querySelector　'.sd-picker:not(.sd-context)'
15.14　创建或交互 document.getElementById　'route-title'
15.62　创建或交互 document.getElementById　'api-bubble'
17.18　创建或交互 document.querySelector　'.contact-editor:modal .ce-menu[aria-label="头像来源"]:not([hidden])'
18.31　创建或交互 document.querySelector　".hx-selection:popover-open"
18.102　创建或交互 document.querySelector　".hx-edit:modal"
18.198　创建或交互 document.querySelector　'.group-editor:modal'
18.259　创建或交互 document.querySelector　'.sd-name-dialog:modal'
18.320　创建或交互 document.querySelector　'.sd-context:popover-open'
18.423　创建或交互 document.querySelector　'#panel .hx'
18.477　创建或交互 document.querySelector　'#panel .hx-page-strip'
18.539　创建或交互 document.querySelector　'#panel .hx-search[data-open="true"]'
18.652　创建或交互 document.querySelector　'#hub-view'
18.695　创建或交互 document.querySelectorAll　'#hub-view svg g circle'
19.9　创建或交互 document.querySelectorAll　'#hub-view .hub-network path'
20.48　创建或交互 document.getElementById　'sd-tab-'+key
21.10　创建或交互 drawer?.querySelector　'[data-folder="aieyra-team"]'
21.91　创建或交互 photoMenu.querySelectorAll　'button'
21.163　创建或交互 drawer?.querySelector　'.sd-context[popover]:not(:popover-open)'
21.284　创建或交互 picker?.querySelector　'.sd-create'
22.11　创建或交互 document.querySelector　'dialog:modal'
23.28　创建或交互 document.querySelector　'.hx-selection:popover-open [data-aidebug="history.selection.edit"]'
26.15　创建或交互 document.querySelector　'#hub-view .hub-stage'
27.11　创建或交互 stage?.querySelector　'.hub-network'
33.15　创建或交互 document.querySelector　'#hub-view .hub-stage'
33.68　创建或交互 stage.querySelector　'.hub-world'
43.3　创建或交互 stage.addEventListener　'wheel'
55.55　创建或交互 document.getElementById　id
62.16　创建或交互 document.querySelector　'#panel .hx-search-input'
62.73　创建或交互 [...document.querySelectorAll('#panel .hx-turn .chat-name')].find(n=>n.textContent.trim())?.querySelector　'span'
62.77　创建或交互 document.querySelectorAll　'#panel .hx-turn .chat-name'
66.13　创建或交互 document.querySelector　'#panel .hx-hit'
67.21　创建或交互 hit?.querySelector　'strong mark'
67.117　创建或交互 document.activeElement?.classList.contains　'hx-message'
70.15　创建或交互 document.getElementById　'usage-current'
70.62　创建或交互 document.getElementById　'usage-anchor'
75.15　创建或交互 document.getElementById　'session-indicators'
76.85　创建或交互 document.getElementById　'model-display'
78.23　创建或交互 document.body.classList.contains　'session-drawer-open'
78.80　创建或交互 document.getElementById　'session-indicators'
83.21　创建或交互 document.querySelectorAll　'.hx-message[data-selection-editable="true"] > .chat-text'
96.18　创建或交互 document.querySelectorAll　selector
```

## environment.cjs

`中枢/AIDEBUG/environment.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
8.11　创建或交互 document.querySelector　s
17.14　创建或交互 document.getElementById　'system-environment-view'
18.15　创建或交互 page.querySelector　'.pc-installed'
19.25　创建或交互 facts.querySelectorAll　'.pc-metric b'
20.17　创建或交互 page.querySelector　'.pc-main'
21.10　创建或交互 page.querySelector　'.pc-stage'
22.32　创建或交互 page.querySelector　'.pc-main'
22.66　创建或交互 page.querySelectorAll　'.pc-tier,.pc-project-system'
30.14　创建或交互 document.querySelector　'.pc-installed'
46.16　创建或交互 document.getElementById　'system-terminal-view'
48.37　创建或交互 term.querySelector　'.xterm-rows'
55.14　创建或交互 document.querySelector　'[data-window=terminal][data-active]'
62.14　创建或交互 document.getElementById　'system-terminal-view'
63.14　创建或交互 document.querySelector　'.pc-terminal .xterm-rows'
98.15　创建或交互 document.querySelector　'#system-environment-view .pc-frame'
99.40　创建或交互 frame?.querySelector　s
102.20　创建或交互 document.querySelectorAll　'.pc-stats b'
103.9　创建或交互 document.querySelector　'.pc-project-system .pc-summary small'
108.66　创建或交互 document.querySelector　s
115.13　创建或交互 document.querySelector　'.pc-steps'
116.30　创建或交互 el.querySelectorAll　'li'
116.106　创建或交互 el.querySelectorAll　'li'
129.45　创建或交互 document.querySelector　'.pc-guest'
135.15　创建或交互 document.getElementById　'system-terminal-view'
137.36　创建或交互 pane.querySelector　'.xterm-rows'
143.11　创建或交互 document.querySelector　'.pc-terminal .xterm-rows'
143.110　创建或交互 document.getElementById　'system-terminal-view'
154.40　创建或交互 document.querySelector　'.pc-guest'
171.39　创建或交互 document.getElementById　'pc-prepare'
173.39　创建或交互 document.getElementById　'system-terminal-view'
173.115　创建或交互 document.querySelector　'.pc-terminal .xterm-rows'
176.15　创建或交互 document.getElementById　'system-terminal-view'
177.131　创建或交互 pane.querySelector　'.xterm-rows'
182.68　创建或交互 document.getElementById　'system-terminal-view'
```

## foundation.cjs

`中枢/AIDEBUG/foundation.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
49.42　创建或交互 document.querySelector　'#message'
83.17　创建或交互 document.createElement　'button'
101.15　创建或交互 document.createElement　'div'
101.45　动态状态 host.hidden　true
110.55　创建或交互 host.querySelectorAll　'.thought-view'
121.15　创建或交互 document.createElement　'article'
121.56　创建或交互 document.createElement　'i'
121.92　创建或交互 document.createElement　'div'
122.4　动态状态 node.hidden　true
138.15　创建或交互 document.createElement　'div'
139.47　创建或交互 node.querySelector　'.halo-tool'
141.56　创建或交互 node.querySelector　'.halo-tool'
143.62　创建或交互 node.querySelectorAll　':scope>.halo'
214.12　创建或交互 document.createElement　'section'
218.19　创建或交互 document.body.classList.contains　'reduce-motion'
220.2　动态状态 box.className　'ui-control-sample ui-select-fields'
221.2　动态状态 box.innerHTML　'<div><input type=range min=0 max=100 value=42 disabled><output></output></div><div class=choices><button type=button>第一项</butt…
221.17　标记 div
221.22　标记 input
221.72　标记 output
221.95　标记 div
221.114　标记 button
221.146　标记 button
221.181　标记 button
221.232　标记 input
227.16　创建或交互 box.querySelector　'input'
229.16　创建或交互 range.addEventListener　'input'
233.4　动态状态 range.disabled　false
236.4　动态状态 range.disabled　true
239.4　动态状态 range.disabled　false
246.4　动态状态 color.disabled　false
247.16　创建或交互 document.getElementById　color.getAttribute('aria-controls')
249.14　创建或交互 panel?.querySelector　'input[type=text]'
253.5　动态状态 color.disabled　true
255.5　动态状态 color.disabled　false
264.16　创建或交互 document.createElement　'fieldset'
265.4　动态状态 field.innerHTML　'<div><input type=range min=0 max=100 value=10><output></output></div><select><option>一</option><option>二</option></select>'
265.21　标记 div
265.26　标记 input
265.67　标记 output
265.90　标记 select
265.98　标记 option
265.116　标记 option
266.4　动态状态 field.disabled　true
267.30　创建或交互 field.querySelector　'input'
269.19　创建或交互 field.querySelector　'button.glass-select'
272.5　动态状态 field.disabled　false
276.5　动态状态 field.disabled　true
279.16　创建或交互 document.createElement　'div'
279.46　动态状态 host.className　'ui-select-fields'
280.18　创建或交互 document.createElement　'select'
281.5　动态状态 select.innerHTML　'<option>选项一</option><option>选项二</option>'
281.23　标记 option
281.43　标记 option
282.28　动态状态 select.dataset.catalog　'true'
283.25　动态状态 select.options[1].dataset.note　'补充'
287.16　创建或交互 document.getElementById　button.getAttribute('aria-controls')
288.15　创建或交互 menu?.querySelectorAll　'[role=option]'
289.30　创建或交互 menu?.querySelector　'[role=option][aria-selected=true].active'
290.5　创建或交互 select.setAttribute　'aria-busy'
295.19　创建或交互 document.getElementById　button.getAttribute('aria-controls')
296.5　创建或交互 current?.querySelectorAll　'[role=option]'
303.18　创建或交互 box.querySelector　'.choices'
305.4　创建或交互 document.body.classList.add　'reduce-motion'
306.16　创建或交互 actions.querySelectorAll　'button'
306.57　创建或交互 actions.querySelector　'.glide'
314.4　创建或交互 document.body.classList.add　'reduce-motion'
316.17　创建或交互 document.querySelector　'dialog.contact-confirm[open]'
317.17　创建或交互 dialog?.querySelector　'.ce-secondary'
318.4　创建或交互 dialog?.querySelector　'.ce-secondary'
320.16　创建或交互 box.querySelector　'.ui-dialog-input'
321.27　创建或交互 input.setAttribute　'aria-invalid'
325.4　创建或交互 document.body.classList.add　'reduce-motion'
326.14　创建或交互 box.querySelector　'.settings-save'
345.47　创建或交互 document.body.classList.toggle　'reduce-motion'
```

## function-cards.css

`中枢/AIDEBUG/function-cards.css`

产品与共享层 · 原清单未列入 · 直接引用 map.css

```text
2.1　样式 .hub-function-card
3.3　变量 --fn-accent　color-mix(in srgb,var(--hub-card-accent,#61b2df) 48%,var(--hub-ink))
4.3　变量 --fn-line　color-mix(in srgb,var(--hub-card-accent,#61b2df) 24%,transparent)
13.1　样式 .hub-function-card :where(dl,dt,dd,p,h3,ol,ul,li)
14.1　样式 .hub-function-card :where(dl,dd,li,div,section)
15.1　样式 .hub-function-card code,.hub-function-card .fn-names
20.1　样式 .hub-function-card .fn-context
29.1　样式 .hub-function-card .fn-context span
36.1　样式 .hub-function-card .fn-context span::before
44.1　样式 .hub-function-card .fn-summary
52.1　样式 .hub-function-card :is(section,.fn-checks)
53.1　样式 .hub-function-card :is(h3,dt)
59.1　样式 .hub-function-card h3
60.1　样式 .hub-function-card .fn-identity
65.1　样式 .hub-function-card .fn-identity div
66.1　样式 .hub-function-card .fn-identity dt
67.1　样式 .hub-function-card .fn-io
72.1　样式 .hub-function-card .fn-io dt
73.1　样式 .hub-function-card .fn-steps
77.1　样式 .hub-function-card .fn-steps li
81.1　样式 .hub-function-card .fn-steps li::marker
86.1　样式 .hub-function-card .fn-checks
92.1　样式 .hub-function-card .fn-checks div
97.1　样式 .hub-function-card .fn-source
98.1　样式 .hub-function-card .fn-source + .fn-source
99.1　样式 .hub-function-card .fn-path
100.1　样式 .hub-function-card .fn-symbols
101.1　样式 .hub-function-card .fn-references
102.1　样式 .hub-function-card .fn-references li
108.1　样式 .hub-function-card .fn-references strong
109.1　样式 .hub-function-card .fn-ref-names
110.1　样式 .hub-function-card .fn-names
116.1　样式 .hub-function-card .fn-note
117.1　条件或定义 @container fn-card (max-width:34em)
118.3　样式 .hub-function-card .fn-io
119.3　样式 .hub-function-card .fn-references li
121.1　条件或定义 @container fn-card (max-width:22em)
122.3　样式 .hub-function-card .fn-checks div
123.3　样式 .hub-function-card .fn-context
```

## function-cards.mjs

`中枢/AIDEBUG/function-cards.mjs`

工程工具 · 原清单未列入 · 直接引用 desktop-status.mjs、map.mjs

```text
70.5　界面构造 add　add('template', '功能模板', entry, group, string(entry.purpose), entry, { roles: roles.filter(role => strings(role.related).include…
104.16　创建或交互 doc.createElement　tag
105.20　动态状态 el.className　className
110.19　界面构造 element　element(parent, 'article', 'hub-function-card')
111.3　创建或交互 article.setAttribute　'aria-label'
113.19　界面构造 element　element(article, 'section')
114.5　界面构造 element　element(block, 'h3', '', title)
119.18　界面构造 element　element(fields, 'div')
120.5　界面构造 element　element(pair, 'dt', '', title)
121.25　界面构造 element　element(pair, 'dd')
126.17　界面构造 element　element(parent, 'div', 'fn-source')
127.5　界面构造 element　element(row, 'code', 'fn-path', file)
128.25　界面构造 element　element(row, 'code', 'fn-symbols', symbols.join(' · '))
132.18　界面构造 element　element(section(title), 'ul', 'fn-references')
137.9　界面构造 element　element(grouped.get(key), 'strong', '', ref.name)
140.19　界面构造 element　element(rows, 'li')
141.21　界面构造 element　element(row, 'div', 'fn-ref-names')
143.7　界面构造 element　element(names, 'strong', '', ref.name)
148.18　界面构造 element　element(article, 'header', 'fn-context')
149.3　界面构造 element　element(header, 'span', '', [node.material, card.group].filter(Boolean).join(' / '))
150.3　界面构造 element　element(header, 'code', '', card.id)
151.21　界面构造 element　element(article, 'p', 'fn-summary', node.summary)
156.22　界面构造 element　element(article, 'dl', 'fn-identity')
162.21　界面构造 element　element(article, 'dl', 'fn-identity')
169.16　界面构造 element　element(detail, 'dl', 'fn-io')
173.21　界面构造 element　element(section('复用步骤'), 'ol', 'fn-steps')
174.41　界面构造 element　element(steps, 'li', '', step)
176.20　界面构造 element　element(article, 'dl', 'fn-checks')
185.21　界面构造 element　element(declared, 'ul', 'fn-names')
186.38　界面构造 element　element(names, 'li', '', name)
187.7　界面构造 element　element(declared, 'p', 'fn-note', '本次能否调用由宿主按当前身份与授权决定。')
189.7　界面构造 element　element(declared, 'p', 'fn-note', '角色定义未列出默认工具。')
```

## growth.css

`中枢/AIDEBUG/growth.css`

产品与共享层 · 原清单未列入 · 直接引用 map.css

```text
2.1　样式 #hub-view .hg-core
3.1　样式 #hub-view .hg-branch
5.1　样式 #hub-view .hg-branch[data-working=true]
6.1　样式 #hub-view .hg-branch:is([data-highlight],[data-selected=true])
7.1　样式 #hub-view [data-node="hub.growth"]
7.36　变量 --hg-halo　var(--hub-map-halo,#090b0e)
8.1　样式 #hub-view [data-node="hub.growth"] .hub-node-glyph
9.1　样式 #hub-view [data-node="hub.growth"] .hub-node-label
10.1　样式 #hub-view .hg-label
11.1　样式 #hub-view .hg-label text
12.1　样式 #hub-view .hg-name
13.1　样式 #hub-view .hg-caption
14.1　样式 #hub-view .hg-status
15.1　样式 #hub-view .hg-orbit
16.1　样式 #hub-view .hg-orbit circle:nth-child(2)
17.1　样式 #hub-view .hg-caption:empty,#hub-view .hg-status:empty,#hub-view [data-dense=true] .hg-status
18.1　样式 #hub-view .hub-workbench[data-kind=growth] .hub-doc-view
19.1　样式 #hub-view .hg-panel
20.2　变量 --line　color-mix(in srgb,var(--hub-ink,#e1edfc) 11%,transparent)
21.2　变量 --soft　var(--hub-subtle)
21.27　变量 --dim　var(--hub-muted)
22.2　变量 --hg-active　light-dark(#0c674b,#78ebbd)
22.42　变量 --hg-wait　light-dark(#88520c,#ffd28e)
24.1　样式 #hub-view .hg-panel :is(p,h3,h4)
25.1　样式 #hub-view .hg-heading[hidden]
26.1　样式 #hub-view :is(.hg-sync,.hg-flow-stale)
27.1　样式 #hub-view .hg-flow-stale:empty
28.1　样式 #hub-view .hg-issue
29.1　样式 #hub-view .hg-issue+.hg-issue
30.1　样式 #hub-view .hg-group-overview
31.1　样式 #hub-view .hg-group-summary
33.1　样式 #hub-view .hg-group-summary strong
34.1　样式 #hub-view .hg-group-list
35.1　样式 #hub-view .hg-group-member
40.1　样式 #hub-view .hg-group-member strong
41.1　样式 #hub-view .hg-group-member[data-self=true] strong
42.1　样式 #hub-view .hg-group-member span
43.1　样式 #hub-view .hg-group-member[data-state=working] span
44.1　样式 #hub-view .hg-group-member[data-state=online] span
45.1　条件或定义 @container(max-width:306px)
46.2　样式 #hub-view .hub-node-detail:has(.hg-group-overview) .hub-block-title
47.2　样式 #hub-view .hub-node-detail:has(.hg-group-overview) #hub-team svg
49.1　样式 #hub-view .hg-member-banner
50.1　样式 #hub-view .hg-member-banner .role-ring
51.1　样式 #hub-view .hg-member-info
52.1　样式 #hub-view .hg-member-info strong
53.1　样式 #hub-view .hg-member-banner[data-live=true] strong
54.1　样式 #hub-view .hg-member-banner[data-live=true] strong::before
55.1　样式 #hub-view .hg-member-info span
56.1　样式 #hub-view :is(.hg-hero,.hg-line,.hg-participants)
57.1　样式 #hub-view .hg-panel :is(.hg-line b,.hg-member-info,.hg-fact>span,.hg-columns h4,.hg-stage,.hg-hero h3,.hg-group-member strong)
58.1　样式 #hub-view .hg-panel :is(.hg-summary,.hg-task p,.hg-empty,.hg-notes p)
59.1　样式 #hub-view .hg-hero h3
60.1　样式 #hub-view .hg-summary
61.1　样式 #hub-view .hg-participants
62.1　样式 #hub-view .hg-participants span::before,#hub-view .hg-task::before
63.1　样式 #hub-view .hg-participants span[data-active=true]::before,#hub-view .hg-task[data-state=working]::before
64.1　样式 #hub-view :is(.hg-task,.hg-file) small
65.1　样式 #hub-view .hg-stage
66.1　样式 #hub-view .hg-hero .hg-stage
67.1　样式 #hub-view .hg-stage:is([data-state=development],[data-state=verified],[data-state=merged],[data-state=working])
68.1　样式 #hub-view .hg-stage:is([data-state=review],[data-state=submitted],[data-state=returned])
69.1　样式 #hub-view .hg-columns
70.1　样式 #hub-view .hg-columns h4
71.1　样式 #hub-view :is(.hg-file,.hg-task)
72.1　样式 #hub-view .hg-task
73.1　样式 #hub-view .hg-task::before
74.1　样式 #hub-view .hg-task:not(:last-child)::after
75.1　样式 #hub-view .hg-task p
76.1　样式 #hub-view .hg-file+.hg-file
77.1　样式 #hub-view .hg-line
78.1　样式 #hub-view .hg-line b
79.1　样式 #hub-view .hg-file b
80.1　样式 #hub-view .hg-notes
81.1　样式 #hub-view .hg-notes h4
82.1　样式 #hub-view .hg-fact
83.1　样式 #hub-view .hg-fact:last-child
84.1　样式 #hub-view .hg-fact>span:first-child
85.1　样式 #hub-view .hg-content .hg-empty
86.1　样式 #hub-view .hg-context:not([hidden])
87.1　条件或定义 @container(max-width:560px)
88.2　样式 #hub-view .hg-columns
89.2　样式 #hub-view .hg-fact
91.1　样式 #hub-view .hg-people
92.1　样式 #hub-view :is(.hg-person,.hg-group)
96.1　样式 #hub-view .hg-person[hidden],#hub-view .hg-person[data-compact=true] :is(.hg-person-name,.role-ring)
97.1　样式 #hub-view .hg-person[data-compact=true]
98.1　样式 #hub-view .hg-group
99.2　变量 --person-color　light-dark(#0e795a,#79d7b4)
103.1　样式 #hub-view .hg-group b
104.1　样式 #hub-view .hg-group::before,#hub-view .hg-group::after
107.1　样式 #hub-view .hg-group::after
108.1　样式 #hub-view .hg-group[data-working=true]
109.1　样式 #hub-view .hg-group:is(:hover,:focus-visible)
110.1　样式 #hub-view .hg-person[data-tight=true] .hg-person-name
111.1　样式 #hub-view .hg-person[data-tight=true] .hg-orb::after
112.1　样式 #hub-view .hg-person[data-small=true] .hg-orb::after
113.1　样式 #hub-view :is(.hg-group,.hg-person)
114.1　条件或定义 @media(prefers-reduced-motion:no-preference)
115.2　样式 body:not(.reduce-motion,[data-visible=false]) #hub-view :is(.hg-person,.hg-group)
116.2　样式 body:not(.reduce-motion,[data-visible=false]) #hub-view :is(.hg-person,.hg-group):hover
117.2　条件或定义 @starting-style
117.18　样式 body:not(.reduce-motion,[data-visible=false]) #hub-view :is(.hg-group,.hg-person)
119.1　样式 #hub-view .hg-orb
120.1　样式 #hub-view [data-face=grid] .hg-orb
126.1　样式 #hub-view [data-face=grid] .hg-orb img
127.1　样式 #hub-view .hg-orb .role-ring
127.53　变量 --size　var(--mark)
128.1　样式 #hub-view .hg-orb .role-ring .role-face
129.1　样式 #hub-view .hg-person-name
131.1　样式 #hub-view .hg-person:is(:hover,:focus-visible,[aria-expanded=true])
132.1　样式 #hub-view .hg-person[data-online=true]:not([data-compact=true]) .hg-orb::after
133.1　样式 #hub-view .hg-person[data-online=false] :is(.hg-orb,.hg-person-name)
134.1　样式 #hub-view .hg-person:is([data-flank=right],[data-flank=left]) .hg-person-name
135.1　样式 #hub-view .hg-person[data-flank=right] .hg-person-name
136.1　样式 #hub-view .hg-person[data-flank=left] .hg-person-name
137.1　样式 #hub-view .hg-person[data-working=true]
138.1　样式 #hub-view .hg-person[data-self=true]
138.38　变量 --person-color　light-dark(#087859,#78eeca)
139.1　样式 #hub-view .hg-person[data-self=true]:is(:focus-visible,[aria-expanded=true])
140.1　样式 #hub-view .hg-person[data-self=true] .hg-person-name
141.1　样式 #hub-view .hg-person[data-self=true][data-small=true]:not([data-compact=true]) .hg-person-name
142.1　样式 #hub-view .hg-person[data-self=true][data-small=true]:not([data-compact=true]) .hg-person-name::after
143.1　样式 #hub-view .hg-person[data-kind=station]
144.1　样式 #hub-view .hg-person[data-kind=station] .hg-orb
145.1　样式 #hub-view .hg-person[data-kind=station] .hg-orb img
146.1　样式 #hub-view .hg-person[data-kind=station][data-working=true]
147.1　样式 #hub-view .hg-person[data-kind=station][data-compact=true]
148.1　样式 #hub-view .hg-person[data-kind=station] .hg-person-name
149.1　样式 #hub-view .hg-station-link
150.1　样式 #hub-view .hg-station-link:is([data-selected=true],[data-highlight])
151.1　样式 #hub-view .hg-station-link[data-working=true]
152.1　样式 #hub-view .hg-group[data-kind=station]
152.40　变量 --person-color　light-dark(#346697,#8abbe7)
153.1　样式 #hub-view .hg-group[data-kind=station]::before,#hub-view .hg-group[data-kind=station]::after
154.1　条件或定义 @media(prefers-reduced-motion:no-preference)
155.2　样式 body:not(.reduce-motion,[data-visible=false]) #hub-view:not([hidden]) .hg-branches[data-motion=true] .hg-station-link[data-reporting=true]
158.2　样式 #hub-view .hub-stage:is([data-moving],[data-orbiting],[data-dragging]) .hg-branch
159.2　条件或定义 @keyframes hg-report
159.23　样式 to
161.1　样式 #hub-view .hg-markers
162.1　样式 #hub-view .hg-branches,#hub-view .hg-beams,#hub-view .hg-marks-host
163.1　样式 #hub-view .hg-beam
164.1　样式 #hub-view .hg-beam[data-state=impact]
165.1　样式 #hub-view .hg-beam[data-state=scope]
166.1　样式 #hub-view .hg-beam[data-state=working]
167.1　样式 #hub-view .hg-beam[data-state=submitted]
168.1　样式 #hub-view .hg-mark
170.1　样式 #hub-view .hg-mark[hidden]
171.1　样式 #hub-view .hg-mark[data-state=working]
172.1　样式 #hub-view .hg-mark[data-state=submitted]
173.1　样式 #hub-view .hg-mark:is([data-state=verified],[data-state=merged])
174.1　样式 #hub-view .hg-mark-tag
175.1　样式 #hub-view .hg-mark-tag[hidden]
176.1　样式 #hub-view .hg-mark-tag[data-left=true]
177.1　样式 #hub-view .hg-mark-tag[data-below=true]
180.1　样式 #hub-view .hg-markers[data-density=medium] .hg-beam[data-state=working]
181.1　样式 #hub-view .hg-markers[data-density=high] .hg-beam[data-state=working]
182.1　样式 #hub-view .hg-markers:is([data-density=medium],[data-density=high]) .hg-mark[data-state=working]
184.1　样式 #hub-view .hg-beams
185.1　样式 #hub-view .hub-stage[data-moving] .hg-beams
188.1　样式 #hub-view :is(.hg-supply,.hg-distribution)
189.1　样式 #hub-view :is(.hg-supply,.hg-distribution)[hidden]
190.1　样式 #hub-view .hg-supply
191.1　样式 #hub-view .hg-flow-title
192.1　样式 #hub-view :is(.hg-flow-title,.hg-distribution) h3
193.1　样式 #hub-view :is(.hg-flow-title span,.hg-flow-detail,.hg-flow-stats span,.hg-flow-usage span,.hg-flow-node span)
194.1　样式 #hub-view :is(.hg-flow-stats,.hg-flow-usage)
195.1　样式 #hub-view .hg-flow-stats
196.1　样式 #hub-view :is(.hg-flow-usage,.hg-flow-stats)>div
197.1　样式 #hub-view .hg-flow-stats strong
198.1　样式 #hub-view .hg-flow-stats>div:first-child strong
199.1　样式 #hub-view .hg-flow-stats>div:nth-child(2) strong
200.1　样式 #hub-view .hg-flow-usage
201.1　样式 #hub-view .hg-flow-usage strong
202.1　样式 #hub-view :is(.hg-flow-usage,.hg-flow-node) small
203.1　样式 #hub-view .hg-supply .hg-flow-note
204.1　样式 #hub-view .hg-flow-review
205.1　样式 #hub-view .hg-flow-review code
206.1　样式 #hub-view .hg-supply>h3
207.1　样式 #hub-view .hg-supply .hg-flow-guide
208.1　样式 #hub-view .hg-distribution
209.1　样式 #hub-view .hg-flow-node
210.1　样式 #hub-view .hg-flow-node small
211.1　样式 #hub-view .hg-distribution .hg-flow-detail
212.1　样式 #hub-view .hg-distribution>.hg-flow-node+h3
213.1　样式 #hub-view .hg-distribution .hg-flow-group
214.1　样式 #hub-view .hg-flow-list
215.1　样式 #hub-view .hg-flow-list .hg-flow-node
216.1　样式 #hub-view .hg-flow-list .hg-flow-node strong
217.1　样式 #hub-view .hg-flow-list .hg-flow-node small
218.1　样式 #hub-view .hg-flow-list .hg-flow-node .hg-flow-count
219.1　条件或定义 @container (max-width:560px)
220.2　样式 #hub-view .hg-flow-usage
222.1　条件或定义 @container (max-width:340px)
223.2　样式 #hub-view .hg-flow-stats
227.1　样式 #hub-view .hg-project
228.1　样式 #hub-view .hg-project[hidden]
229.1　样式 #hub-view :is(.hg-review-list,.hg-link-track)
230.1　样式 #hub-view .hg-review-list p
231.1　样式 #hub-view :is(.hg-project,.hg-link-track) small
232.1　样式 #hub-view .hg-progress
233.1　样式 #hub-view .hg-progress progress
235.1　样式 #hub-view .hg-link-track
236.1　样式 #hub-view .hg-link-track[data-live=true]
237.1　样式 #hub-view .hg-track-summary
238.1　样式 #hub-view .hg-track-summary strong
239.1　样式 #hub-view .hg-track-summary span
240.1　样式 #hub-view .hg-link-track[data-live=true] .hg-track-summary span
241.1　样式 #hub-view .hg-track-brief
242.1　样式 #hub-view .hg-link-track+.hg-link-track
243.1　样式 #hub-view .hg-track-files
244.1　样式 #hub-view .hg-track-files code
245.1　样式 #hub-view .hg-track-files [data-local=true]::before
246.1　样式 #hub-view .hg-panel button.hg-source
249.1　样式 #hub-view .hg-source:is(:hover,:focus-visible)
250.1　样式 #hub-view .hg-decision
251.1　样式 #hub-view .hg-decision strong
252.1　样式 #hub-view .hg-decision p
253.1　样式 #hub-view .hg-decision small
254.1　样式 #hub-view .hg-release
255.1　样式 #hub-view .hg-flow-usage[hidden]
257.1　样式 #hub-view .hg-current-task
258.1　样式 #hub-view .hg-current-task small
259.1　样式 #hub-view .hg-content .hg-personal-title
```

## growth.mjs

`中枢/AIDEBUG/growth.mjs`

工程工具 · 原清单未列入 · 直接引用 map.mjs

```text
42.2　创建或交互 node.setAttribute　'pointer-events'
43.2　创建或交互 node.replaceChildren　...[text.slice(0,cut),text.slice(cut)].map((line,i)=>{ const span=node.ownerDocument.createElementNS(node.namespaceURI,'tspan')…
44.14　创建或交互 node.ownerDocument.createElementNS　'tspan'
45.3　创建或交互 span.setAttribute　'x'
45.30　创建或交互 span.setAttribute　'y'
133.12　创建或交互 doc.createElement　tag
133.42　动态状态 el.className　cls
138.14　创建或交互 doc.createElementNS　tag
139.3　创建或交互 node.setAttribute　'class'
145.4　创建或交互 host.replaceChildren　fragment
158.14　界面构造 add　add(null,'section','hg-panel')
158.45　动态状态 panel.id　'hub-growth'
159.2　创建或交互 panel.setAttribute　'aria-label'
160.16　界面构造 add　add(panel,'div','hg-heading')
161.13　界面构造 add　add(heading,'span','hg-sync')
161.43　创建或交互 sync.setAttribute　'role'
163.16　界面构造 add　add(panel,'section','hg-project')
163.50　动态状态 project.hidden　true
164.19　界面构造 add　add(panel,'p','hg-flow-stale')
164.50　创建或交互 flowNotice.setAttribute　'role'
165.15　界面构造 add　add(panel,'section','hg-supply')
166.2　创建或交互 supply.setAttribute　'aria-label'
167.13　界面构造 add　add(panel,'div','hg-content')
168.21　界面构造 add　add(panel,'section','hg-distribution')
169.2　创建或交互 distribution.setAttribute　'aria-label'
170.2　动态状态 distribution.hidden　supply.hidden=true
170.22　动态状态 supply.hidden　true
176.29　动态状态 supply.hidden　distribution.hidden=true
176.43　动态状态 distribution.hidden　true
177.3　创建或交互 supply.replaceChildren
177.28　创建或交互 distribution.replaceChildren
183.15　界面构造 add　add(head,'div','hg-flow-title')
184.3　界面构造 add　add(title,'h3','','Token 供养')
185.3　界面构造 add　add(title,'span','',count(f.total)+' 个供给者 · '+count(f.active)+' 已启用 · '+count(f.pending)+' 待核')
186.15　界面构造 add　add(head,'div','hg-flow-stats')
188.15　界面构造 add　add(stats,'div')
189.4　界面构造 add　add(cell,'span','',name)
189.29　界面构造 add　add(cell,'strong','',count(value))
200.118　界面构造 add　add(head,'p','hg-flow-note',note)
202.17　界面构造 add　add(head,'div','hg-flow-review')
203.4　界面构造 add　add(review,'span','','本机人工复核 · 在工程根目录只读查看汇总或逐条候选')
204.4　界面构造 add　add(review,'code','','.\\AIDEBUG.cmd review digest')
205.4　界面构造 add　add(review,'code','','.\\AIDEBUG.cmd review list')
207.16　界面构造 add　add(head,'div','hg-flow-usage')
208.3　动态状态 ledger.hidden　!Object.values(sources).some(row=>row?.receipts)
210.30　界面构造 add　add(ledger,'div')
211.4　界面构造 add　add(cell,'span','',name)
212.4　界面构造 add　add(cell,'strong','',key==='unknown'?count(r.receipts)+' 条':r.receipts?count(r.input+r.output):'—')
214.5　界面构造 add　add(cell,'small','','输入 '+count(r.input)+' · 输出 '+count(r.output))
215.5　界面构造 add　add(cell,'small','',count(r.receipts)+' 条'+(r.cacheKnown?' · 其中缓存 '+count(r.cached)+(r.cacheKnown<r.receipts?'（部分记录）':''):''))
218.74　界面构造 add　add(head,'p','hg-flow-detail',t.completed===null?'旧版账本没有任务明细': '任务完成 '+count(t.completed)+' · 已匹配候选 '+count(t.linked)+' · 受阻或中断…
224.4　界面构造 add　add(head,'p','hg-flow-detail',detail.filter(Boolean).join(' · ')+ (stalled.length>1?'，另有 '+count(stalled.length-1)+' 个节点':'')+'…
229.19　界面构造 add　add(head,'p','hg-flow-detail',other.join(' · '))
233.4　界面构造 add　add(head,'h3','','程序联测')
241.4　界面构造 add　add(head,'p',programs.state==='review'?'hg-flow-note':'hg-flow-detail',message+(when?' · '+when:''))
243.5　界面构造 add　add(tail,'h3','','程序往返记录')
244.5　界面构造 add　add(tail,'p','hg-flow-detail','往返耗时包括打开程序、执行工具和返回原会话。观察席参与时，也计入等待回信的时间。')
246.17　界面构造 add　add(tail,'div','hg-flow-node')
247.6　界面构造 add　add(line,'strong','',row.app+' · '+row.name)
248.6　界面构造 add　add(line,'span','',row.stage+(Number.isSafeInteger(row.ms)&&row.ms>=0?' · '+count(row.ms)+' ms':''))
254.4　界面构造 add　add(head,'p','hg-flow-guide','向下滚动，在议程后查看'+sections.join('和')+'。')
257.4　界面构造 add　add(tail,'h3','','节点供养明细')
258.4　界面构造 add　add(tail,'p','hg-flow-detail','只匹配同一供给者、节点与成果摘要。')
267.5　界面构造 add　add(tail,'h4','hg-flow-group',label+' · '+count(items.length)+' 个节点')
268.16　界面构造 add　add(tail,'ul','hg-flow-list')
270.17　界面构造 add　add(list,'li','hg-flow-node')
271.6　界面构造 add　add(line,'strong','',n.label)
272.6　界面构造 add　add(line,'span',n.pending>0?'hg-flow-count':'',count(n.pending)+' 待复核')
276.6　界面构造 add　add(line,'small','',[count(n.receipts)+' 条记录',count(n.accepted)+' 已验收',...extra].join(' · '))
281.3　动态状态 distribution.hidden　!distribution.childElementCount
303.20　动态状态 supply.hidden　false
304.32　界面构造 add　add(supply,'p','hg-flow-detail','正在读取本地供养记录…')
320.5　创建或交互 supply.replaceChildren
320.30　界面构造 add　add(supply,'p','hg-flow-detail','暂时无法读取本地供养记录')
327.15　界面构造 add　add(stage.querySelector('.hub-node-detail'),'div','hg-context')
327.19　创建或交互 stage.querySelector　'.hub-node-detail'
327.79　动态状态 detail.hidden　true
328.14　界面构造 add　add(stage,'div','hg-markers')
328.44　创建或交互 layer.setAttribute　'aria-hidden'
329.17　创建或交互 svg　layer
330.14　创建或交互 svg　layer
330.52　界面构造 add　add(layer,'div','hg-marks-host')
332.19　界面构造 add　add(stage,'div','hg-people')
332.48　创建或交互 peopleHost.setAttribute　'aria-label'
381.16　创建或交互 marker.querySelector　'.hg-caption'
382.3　创建或交互 marker.querySelector　'.hg-status'
383.3　动态状态 marker.dataset.working　String(!!(team?.working||work))
384.3　创建或交互 marker.setAttribute　'aria-description'
385.3　动态状态 marker.dataset.growthState　state
439.37　创建或交互 main.querySelector　'.hg-member-banner .role-ring'
524.13　创建或交互 doc.createElement　'img'
525.3　动态状态 img.onerror　()=>{if(img.parentNode===orb)orb.textContent=glyph;}
526.27　创建或交互 orb.replaceChildren　img
533.9　创建或交互 svg　branches
534.23　动态状态 path.dataset.seat　id
539.4　动态状态 path.dataset.count　count
540.13　动态状态 path.dataset.member　owner
541.4　动态状态 path.dataset.working　String(!!owner&&(ids?ids.some(key=>live(directory.get(key))):live(directory.get(id))))
543.4　动态状态 path.dataset.reporting　String(!!owner&&!ids&&reporting.has(id))
544.4　动态状态 path.dataset.selected　String(!!member&&(member===owner||member===id||!!ids?.includes(member)))
547.21　创建或交互 path.setAttribute　'd'
552.24　创建或交互 node.branch?.toggleAttribute　'data-highlight'
553.4　动态状态 node.onpointerenter　node.onpointerleave=node.onfocus=node.onblur=highlight
553.24　动态状态 node.onpointerleave　node.onfocus=node.onblur=highlight
553.44　动态状态 node.onfocus　node.onblur=highlight
553.57　动态状态 node.onblur　highlight
560.9　界面构造 add　add(peopleHost,'button','hg-person')
561.4　动态状态 node.dataset.seat　seat.id
561.30　创建或交互 node.setAttribute　'aria-controls'
562.4　界面构造 add　add(node,'span','hg-orb')
562.30　界面构造 add　add(node,'span','hg-person-name')
563.4　动态状态 node.onpointerdown　e=>e.stopPropagation()
564.4　动态状态 node.onclick　e=>{e.stopPropagation();if(e.detail<=1)chooseMember(seat.id,e.detail===0);}
573.33　创建或交互 orb.replaceChildren
573.55　动态状态 node.dataset.face　face
575.4　创建或交互 node.style.setProperty　'--person-color'
577.4　动态状态 node.dataset.self　String(self)
578.4　动态状态 node.dataset.kind　seat.link?'station':'account'
579.19　动态状态 node.dataset.member　seat.member
581.4　动态状态 node.dataset.flank　self?'right':people.length<=2&&!seat.link?'left':''
586.4　动态状态 node.dataset.working　String(working)
587.4　动态状态 node.dataset.online　state==='live'&&seat.online!=null?String(seat.online):'unknown'
588.4　创建或交互 node.setAttribute　'aria-expanded'
591.4　创建或交互 node.setAttribute　'aria-label'
592.4　动态状态 node.dataset.compact　String(compact)
599.30　动态状态 node.firstChild.hidden　size<node.firstChild.textContent.length*5+3
603.4　动态状态 node.dataset.tight　String(room<(sparse?31:58))
604.4　动态状态 node.dataset.small　String(size<21)
605.4　创建或交互 node.style.setProperty　'--mark'
606.4　创建或交互 node.style.setProperty　'--label'
609.36　动态状态 node.style.transform　transform
615.9　界面构造 add　add(peopleHost,'button','hg-group')
616.4　界面构造 add　add(node,'b')
616.18　动态状态 node.onpointerdown　e=>e.stopPropagation()
623.4　创建或交互 node.setAttribute　'aria-label'
624.4　创建或交互 node.setAttribute　'aria-controls'
625.4　创建或交互 node.setAttribute　'aria-expanded'
626.4　创建或交互 node.setAttribute　'aria-keyshortcuts'
627.4　创建或交互 node.setAttribute　'aria-description'
628.4　动态状态 node.dataset.working　String(ids.some(key=>live(directory.get(key))))
629.4　动态状态 node.dataset.kind　owner?'station':'account'
642.4　动态状态 node.onclick　e=>{e.stopPropagation();if(e.detail<=1)activate(e.shiftKey);}
643.4　动态状态 node.onkeydown　e=>{ if(e.key!=='Enter'&&e.key!==' ')return; e.preventDefault();e.stopPropagation();if(!e.repeat)activate(e.shiftKey); }
665.3　动态状态 detail.hidden　!marker
671.68　创建或交互 marksHost.replaceChildren
671.96　创建或交互 beams.replaceChildren
702.24　界面构造 add　add(marksHost,'span','hg-mark')
703.4　动态状态 dot.dataset.state　row.state
703.32　动态状态 dot.dataset.path　row.path
705.16　创建或交互 svg　beams
705.44　动态状态 entry.beam.dataset.state　row.state
707.39　界面构造 add　add(dot,'em','hg-mark-tag',row.path.split('/').pop()+' · '+statusText(row))
730.59　创建或交互 doc.body?.classList.contains　'reduce-motion'
733.3　动态状态 branches.dataset.motion　String(animate)
736.4　动态状态 marker.dataset.dense　String(compact)
739.18　创建或交互 marker.querySelector　'.hg-caption'
746.5　创建或交互 node.setAttribute　'transform'
755.15　创建或交互 marker.querySelector　'.hg-name'
755.55　创建或交互 marker.querySelector　'.hg-status'
820.4　动态状态 beams.style.transform　'matrix('+[ratio,0,0,ratio,dx,dy].join(',')+')'
823.4　动态状态 beams.style.transform　''
824.4　创建或交互 beams.setAttribute　'viewBox'
828.38　动态状态 layer.dataset.density　density
837.28　动态状态 dot.hidden　outside
839.5　动态状态 dot.style.transform　'translate('+p.x.toFixed(1)+'px,'+p.y.toFixed(1)+'px)'
841.21　动态状态 tag.hidden　true
846.6　动态状态 tag.hidden　overGrowth||x<1||x+190>width-1||y+24>height||blocked({x:x+95,y:y+11},95,12)|| blockedLabel?.(x,y,190,24)||badges.some(b=>Math.a…
848.52　动态状态 tag.dataset.left　String(left)
848.82　动态状态 tag.dataset.below　String(below)
853.36　动态状态 beam.style.display　display
860.5　创建或交互 beam.setAttribute　'd'
869.17　创建或交互 el.setAttribute　'aria-label'
871.21　动态状态 el.dataset.path　path
872.4　动态状态 el.onclick　e=>{e.stopPropagation();if(e.detail<=1)index?.locate?.(id);}
877.17　界面构造 add　add(container,'section','hg-issue')
877.53　动态状态 section.dataset.issue　item.id
878.14　界面构造 add　add(section,'header','hg-hero')
879.3　界面构造 add　add(hero,'h3','',item.title)
880.3　动态状态 add(hero,'span','hg-stage',phases[item.phase]).dataset.state　item.phase
880.3　界面构造 add　add(hero,'span','hg-stage',phases[item.phase])
885.15　界面构造 add　add(section,'div','hg-progress')
886.14　界面构造 add　add(line,'progress')
887.4　创建或交互 bar.setAttribute　'aria-label'
888.4　界面构造 add　add(line,'small','',done+' / '+item.tasks.length+' 已合并')
891.17　界面构造 add　add(section,'div','hg-participants')
894.17　界面构造 add　add(people,'span','',displayName(account||person))
894.68　动态状态 label.dataset.active　String(live(account))
897.14　界面构造 add　add(section,'div','hg-columns')
898.15　界面构造 add　add(work,'section')
898.41　界面构造 add　add(work,'section')
899.3　界面构造 add　add(tasks,'h4','hg-section','任务进展')
901.15　界面构造 add　add(tasks,'div','hg-task')
902.15　界面构造 add　add(cell,'div','hg-line')
906.4　动态状态 cell.dataset.state　stage
907.4　界面构造 add　add(head,'b','',t.title)
908.4　动态状态 add(head,'span','hg-stage',working&&t.op?'正在'+(ops[t.op]||'处理'):stages[stage]).dataset.state　stage
908.4　界面构造 add　add(head,'span','hg-stage',working&&t.op?'正在'+(ops[t.op]||'处理'):stages[stage])
909.39　界面构造 add　add(cell,'small','hg-meta',displayName(directory.get(who.id)||who)+(t.agent?' · Agent':''))
910.40　界面构造 add　add(cell,'p','hg-task-progress',t.progress)
914.3　界面构造 add　add(files,'h4','hg-section','影响文件')
918.15　界面构造 add　add(files,'div','hg-file')
918.42　动态状态 file.dataset.state　row.state
918.71　动态状态 file.dataset.path　row.path
919.4　动态状态 file.dataset.indexed　String(targets.has('code:'+row.path))
920.15　界面构造 add　add(file,'div','hg-line')
922.4　动态状态 add(line,'span','hg-stage',statusText(row)).dataset.state　row.state
922.4　界面构造 add　add(line,'span','hg-stage',statusText(row))
924.4　创建或交互 file.setAttribute　'aria-label'
937.4　界面构造 add　add(section,'small','hg-release',version+' · '+(label||'本机尚无安装回执'))
942.13　界面构造 add　add(fragment,'section','hg-group-overview')
943.17　界面构造 add　add(box,'div','hg-group-summary')
944.3　界面构造 add　add(summary,'strong','',group.owner?displayName(directory.get(group.owner)):'共创成员')
947.3　界面构造 add　add(summary,'span','',state==='live'?working+unit+'工作中 · '+online+unit+'在线':'状态未知')
948.20　界面构造 add　add(box,'p','hg-empty','这些成员已不在当前名单中')
949.14　界面构造 add　add(box,'ol','hg-group-list')
953.15　界面构造 add　add(list,'li','hg-group-member')
955.4　动态状态 item.dataset.state　status
955.30　动态状态 item.dataset.self　String(self)
956.4　界面构造 add　add(item,'strong','',displayName(row))
957.4　界面构造 add　add(item,'span','',(self?'本人 · ':'')+statusName[status])
963.54　创建或交互 main.querySelectorAll　'.hg-issue'
976.3　动态状态 project.hidden　!!(member||group)
977.22　创建或交互 project.replaceChildren
980.4　动态状态 project.hidden　!tracks.length
981.21　界面构造 add　add(rows,'h3','',tracks.every(t=>t.local)?'本机开发议程':'开发议程')
986.15　界面构造 add　add(rows,'div','hg-flow-title')
987.3　界面构造 add　add(title,'h3','','共创仓库')
988.3　界面构造 add　add(title,'small','',data.version?'已发布 v'+data.version.version:'尚无共创版本')
989.15　界面构造 add　add(rows,'div','hg-flow-stats')
991.14　界面构造 add　add(stats,'div')
991.31　界面构造 add　add(box,'span','',label)
991.56　界面构造 add　add(box,'strong','',n)
993.20　界面构造 add　add(rows,'h3','','开发议程')
998.14　界面构造 add　add(parent,'article','hg-link-track')
1000.3　动态状态 card.dataset.live　String(!!running)
1001.14　界面构造 add　add(card,'div','hg-track-summary')
1002.3　界面构造 add　add(line,'strong','',t.title)
1004.3　界面构造 add　add(line,'span','hg-stage',status)
1007.52　界面构造 add　add(card,'p','hg-track-brief',t.brief)
1013.14　界面构造 add　add(card,'small','hg-track-meta',[byline,count&&'登记 '+count+' 项',t.updated&&clock(t.updated)].filter(Boolean).join(' · '))
1016.16　界面构造 add　add(card,'div','hg-track-files')
1019.62　动态状态 file.dataset.local　'true'
1035.54　创建或交互 headingEl.setAttribute　'aria-label'
1039.3　动态状态 sync.dataset.state　state
1041.3　动态状态 heading.hidden　!sync.textContent
1047.17　界面构造 add　add(fragment,'div','hg-member-banner')
1049.15　界面构造 add　add(banner,'div','hg-member-info')
1054.4　动态状态 banner.dataset.live　String(live(who))
1055.4　界面构造 add　add(info,'strong','',[self&&'本人',activity].filter(Boolean).join(' · '))
1058.5　界面构造 add　add(info,'span','',[who.local?'本机 Link':'Link 工位',owner&&displayName(owner)].filter(Boolean).join(' · '))
1061.21　界面构造 add　add(info,'span','',seats.length+' 个工位 · '+seats.filter(live).length+' 个工作中')
1063.53　界面构造 add　add(info,'span','',who.nickname)
1064.15　界面构造 add　add(info,'span','',who.bio)
1066.32　界面构造 add　add(info,'span','','源码贡献 · 已合并 '+merged+' 次')
1067.25　界面构造 add　add(info,'span','',data.submissions.changes+' 次提交 · '+data.submissions.files+' 份源码')
1069.15　界面构造 add　add(fragment,'section','hg-current-task')
1070.5　界面构造 add　add(now,'strong','',who.activeTaskTitle||who.activeIssueTitle)
1071.94　界面构造 add　add(now,'small','',who.activeIssueTitle)
1072.57　界面构造 add　add(now,'p','hg-track-brief',who.progress)
1073.17　界面构造 add　add(now,'div','hg-track-files')
1078.21　界面构造 add　add(fragment,'h3','hg-personal-title',who.link?'工位任务':self?'我的开发议程':'开发议程')
1080.20　界面构造 add　add(fragment,'h3','hg-personal-title',self?'我的议题':'参与的议题')
1084.4　界面构造 add　add(fragment,'p','hg-empty',(state==='offline'&&connectionNotice)||states[state]||(pending?'正在读取议程…':member?'暂无参与的议程':'暂无议题'))
1112.3　创建或交互 peopleHost.replaceChildren
1113.3　创建或交互 branches.replaceChildren
1252.29　动态状态 heading.hidden　false
1268.16　动态状态 branches.dataset.motion　'false'
1284.8　动态状态 branches.dataset.motion　'false'
1288.2　创建或交互 reduced?.addEventListener　'change'
1289.2　创建或交互 win.addEventListener　'pagehide'
1303.4　创建或交互 container.addEventListener　'scroll'
```

## handover.cjs

`中枢/AIDEBUG/handover.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
32.87　创建或交互 document.getElementById　'dock-sessions'
32.148　创建或交互 document.getElementById　'dock-home'
44.51　创建或交互 document.querySelector　'#conversation'
44.118　创建或交互 document.querySelector　'#stop'
50.17　创建或交互 document.getElementById　'model-display'
50.63　创建或交互 control.querySelector　'svg'
52.21　创建或交互 document.getElementById　'usage-anchor'
53.65　创建或交互 document.getElementById　'compression-count'
61.14　创建或交互 document.querySelector　'.session-handoff:not([hidden])'
61.79　创建或交互 bar?.querySelector　'button'
63.83　创建或交互 document.querySelector　'dialog[open]'
68.39　创建或交互 document.querySelectorAll　'#conversation .chat-model-divider'
78.16　创建或交互 document.querySelector　'#conversation'
79.8　创建或交互 document.querySelector　'#stop'
80.24　创建或交互 root.querySelectorAll　'.chat-model-divider'
85.69　创建或交互 root.querySelector　'#answer-stage'
89.47　动态状态 watch.id　requestAnimationFrame(sample)
135.18　创建或交互 document.getElementById　'message'
136.17　创建或交互 document.querySelector　'#conversation .chat-model-divider'
166.48　创建或交互 document.querySelector　'#stop'
166.90　创建或交互 document.querySelector　'.session-handoff button'
171.27　创建或交互 document.querySelector　'#conversation'
```

## insights.css

`中枢/AIDEBUG/insights.css`

产品与共享层 · 原清单未列入 · 直接引用 map.css

```text
1.1　样式 .hub-module-details .hq
1.194　变量 --accent　var(--hub-card-accent,#9fc8ff)
2.1　样式 .hq-coverage
3.1　样式 .hq-coverage strong
4.1　样式 .hq-coverage progress
5.1　样式 .hq-coverage progress::-webkit-progress-bar
6.1　样式 .hq-coverage progress::-webkit-progress-value
7.1　样式 .hq [hidden]
8.1　样式 .hq [data-tone]
8.17　变量 --tone　#bacbe3
9.1　样式 .hq [data-tone=good],.hq [data-tone=steady]
9.45　变量 --tone　#81ebcf
10.1　样式 .hq [data-tone=recovered]
10.27　变量 --tone　#7de4ff
11.1　样式 .hq [data-tone=watch],.hq [data-tone=rising]
11.46　变量 --tone　#ffd295
12.1　样式 .hq [data-tone=stale]
12.23　变量 --tone　#e2c58f
13.1　样式 .hq [data-tone=bad],.hq [data-tone=alert]
13.43　变量 --tone　#ffab98
14.1　样式 .hq .hq-block
15.1　样式 .hq .hq-block h4
16.1　样式 .hq :is(p,small,.hq-load)
17.1　样式 .hq .hq-bad
18.1　样式 .hq .hq-row
19.1　样式 .hq .hq-row+.hq-row
20.1　样式 .hq .hq-row>strong
21.1　样式 .hq .hq-row>small
22.1　样式 .hq .hq-grid
23.1　样式 .hq .hq-dim
24.1　样式 .hq .hq-dim strong
25.1　样式 .hq .hq-meter
26.1　样式 .hq .hq-meter div
27.1　样式 .hq .hq-meter div+div
28.1　样式 .hq .hq-meter strong
31.1　样式 .hq .hq-moment
32.1　样式 .hq .hq-moment>div
33.1　样式 .hq .hq-moment strong
34.1　样式 .hq .hq-mark
35.1　样式 .hq .hq-mark svg
36.1　样式 .hq .hq-sense-brief
38.1　样式 .hq .hq-sense-brief .hq-mark
39.1　样式 .hq .hq-sense-brief .hq-mark::before
40.1　样式 .hq .hq-sense-brief small
41.1　样式 .hq .hq-sense-brief strong
42.1　样式 .hq .hq-moments
43.1　样式 .hq .hq-moments .hq-moment
44.1　样式 .hq .hq-moments .hq-moment[data-tone=watch] strong,.hq .hq-moments .hq-moment[data-tone=bad] strong
46.1　样式 .hq .hq-log-screen
47.1　样式 .hq .hq-block
49.1　样式 .hq :is(.hq-block h4,.hq-dim>span,.hq-row>span,.hq-row>strong,.hq-impact,.hq-log-tone,.hq-moment small,.hq-observed>span,.hq-meter)
50.1　样式 .hq :is(.hq-row>small,.hq-log-what,.hq-block p)
51.1　样式 .hq .hq-row,.hq .hq-dim
52.1　样式 .hq .hq-row
53.1　样式 .hq .hq-dim
54.1　样式 .hq .hq-row>strong
55.1　样式 .hq .hq-block+.hq-block
56.1　样式 .hq .hq-content
57.1　样式 .hq .hq-log-item
59.1　样式 .hq .hq-log-item+.hq-log-item
60.1　样式 .hq .hq-log-item time
61.1　样式 .hq .hq-log-tone
62.1　样式 .hq .hq-log-empty
63.1　样式 .hq :is(.hq-log-screen,.hq-log-item):focus-visible
64.1　条件或定义 @container (max-width:440px)
65.2　样式 .hq .hq-moments
66.2　样式 .hq .hq-moments .hq-moment
67.2　样式 .hq .hq-sense-brief
68.2　样式 .hq .hq-sense-brief .hq-mark
69.2　样式 .hq .hq-log-item
71.1　条件或定义 @container (max-width:330px)
72.2　样式 .hq .hq-mark
73.2　样式 .hq .hq-log-item
74.2　样式 .hq .hq-log-what
75.2　样式 .hq .hq-log-tone
77.1　条件或定义 @container (max-width:245px)
78.2　样式 .hq .hq-moments
79.2　样式 .hq .hq-meter
81.1　样式 body.reduce-motion .hq *,body:is([data-visible=false],[data-ui-hidden=true]) .hq *
82.1　条件或定义 @media (prefers-reduced-motion:reduce)
82.40　样式 .hq *
84.1　样式 .hq .hq-sense-brief .hq-impact
85.1　样式 .hq .hq-observed
86.1　样式 .hq .hq-observed>span
87.1　样式 .hq .hq-observed b
88.1　样式 .hq .hq-observed b:before
89.1　样式 .hq .hq-observed [data-tone=good] b
90.1　样式 .hq .hq-observed [data-tone=good] b:before
91.1　样式 .hq .hq-observed [data-tone=bad] b
92.1　样式 .hq .hq-observed [data-tone=bad] b:before
93.1　样式 .hq .hq-content:has(.hq-observed) .hq-moments
94.1　样式 .hq .hq-content:has(.hq-observed) .hq-moments .hq-moment
95.1　条件或定义 @container(max-width:385px)
96.2　样式 .hq .hq-observed
97.2　样式 .hq .hq-observed>span
98.2　样式 .hq .hq-sense-brief
99.2　样式 .hq .hq-sense-brief .hq-mark
103.1　样式 .hq .hq-systems-list
104.1　样式 .hq .hq-sys-row
105.1　样式 .hq .hq-sys-row+.hq-sys-row
106.1　样式 .hq .hq-sys-head
107.1　样式 .hq .hq-sys-name
108.1　样式 .hq .hq-sys-badge
109.1　样式 .hq .hq-sys-metric
110.1　样式 .hq .hq-sys-meta
111.1　条件或定义 @container (max-width:245px)
112.2　样式 .hq .hq-sys-row
113.2　样式 .hq .hq-sys-name
114.2　样式 .hq .hq-sys-metric
115.2　样式 .hq .hq-sys-meta
```

## insights.mjs

`中枢/AIDEBUG/insights.mjs`

工程工具 · 原清单未列入 · 直接引用 board-observer.mjs、map.mjs、visualizers.mjs

```text
1313.12　创建或交互 doc.createElement　tag
1313.42　动态状态 el.className　cls
1316.13　界面构造 add　add(root,'section',null,'hq')
1316.48　界面构造 add　add(wrap,'div',null,'hq-content')
1319.13　界面构造 add　add(parent,'section',null,'hq-block '+cls)
1320.3　界面构造 add　add(box,'h4',title)
1323.11　界面构造 add　add(parent,'div',null,'hq-row')
1323.43　界面构造 add　add(r,'span',label)
1323.63　界面构造 add　add(r,'strong',value)
1324.11　界面构造 add　add(r,'small',note)
1327.13　创建或交互 doc.createElementNS　'svg'
1328.3　创建或交互 svg.setAttribute　'viewBox'
1328.43　创建或交互 svg.setAttribute　'aria-hidden'
1329.14　创建或交互 doc.createElementNS　'path'
1330.3　创建或交互 path.setAttribute　'd'
1342.2　创建或交互 doc.addEventListener　'visibilitychange'
1344.14　界面构造 add　add(parent,'div',null,'hq-coverage')
1345.13　界面构造 add　add(line,'progress')
1345.63　创建或交互 bar.setAttribute　'aria-label'
1346.3　界面构造 add　add(line,'strong',text)
1351.14　界面构造 add　add(body,'div',null,'hq-moment hq-sense-brief')
1352.14　界面构造 add　add(body,'div',null,'hq-moments')
1353.18　界面构造 add　add(body,'div',null,'hq-observed')
1355.21　界面构造 add　add(systems,'div',null,'hq-systems-list')
1357.16　界面构造 add　add(history,'div',null,'hq-log-screen')
1358.3　创建或交互 screen.setAttribute　'role'
1359.3　创建或交互 screen.setAttribute　'aria-label'
1360.3　创建或交互 screen.setAttribute　'aria-live'
1362.51　界面构造 add　add(checks,'div')
1369.4　创建或交互 systemsList.replaceChildren
1371.16　界面构造 add　add(systemsList,'div',null,'hq-sys-row')
1372.5　动态状态 item.dataset.system　l.id
1372.30　动态状态 item.dataset.status　l.status
1372.59　动态状态 item.dataset.tone　l.tone
1373.16　界面构造 add　add(item,'div',null,'hq-sys-head')
1374.5　界面构造 add　add(head,'span',l.name,'hq-sys-name')
1375.5　界面构造 add　add(head,'strong',l.shape+' '+l.statusLabel,'hq-sys-badge')
1376.5　界面构造 add　add(item,'span',l.metric+(l.staleDetail?' · '+l.staleDetail:''),'hq-sys-metric')
1378.5　界面构造 add　add(item,'small',meta,'hq-sys-meta')
1387.4　创建或交互 checksRows.replaceChildren
1402.4　创建或交互 evidence.replaceChildren
1407.16　界面构造 add　add(evidence,'span')
1409.5　动态状态 cell.dataset.tone　failed?'bad':ok?'good':'quiet'
1410.5　界面构造 add　add(cell,'small',title)
1411.5　界面构造 add　add(cell,'b',failed?'有异常':ok?'已核实':r?'待确认':'未观测')
1416.4　动态状态 container.dataset.domain　item.id
1416.37　动态状态 container.dataset.tone　item.tone
1417.4　创建或交互 container.replaceChildren
1418.4　创建或交互 icon　add(container,'span',null,'hq-mark')
1418.9　界面构造 add　add(container,'span',null,'hq-mark')
1419.15　界面构造 add　add(container,'div')
1420.4　界面构造 add　add(text,'small',primary?item.left:item.label)
1421.4　界面构造 add　add(text,'strong',primary?item.right:item.value)
1428.12　界面构造 add　add(text,'small',note,'hq-impact')
1438.4　创建或交互 side.replaceChildren
1439.44　界面构造 add　add(side,'div',null,'hq-moment')
1460.21　界面构造 add　add(global,'div')
1462.18　界面构造 add　add(validation,'div',null,'hq-grid')
1464.16　界面构造 add　add(modules,'div',null,'hq-dim')
1465.5　动态状态 part.dataset.tone　m.failedNodes?'bad':m.known&&m.known===m.total?'good':'quiet'
1466.5　界面构造 add　add(part,'span',m.label)
1466.30　界面构造 add　add(part,'strong',m.failedNodes?m.failedNodes+' 异常':m.known+' / '+m.total)
1468.4　创建或交互 global.replaceChildren　global.children[0]
1469.4　创建或交互 screen.replaceChildren
1473.4　创建或交互 screen.replaceChildren
1476.5　界面构造 add　add(screen,'p',state.enabled?'暂无近期记录':'观察已暂停','hq-log-empty')
1479.16　界面构造 add　add(screen,'div',null,'hq-log-item')
1480.5　动态状态 item.dataset.tone　ev.tone
1480.31　动态状态 item.dataset.source　ev.source
1481.20　动态状态 item.dataset.system　ev.systemId
1482.5　动态状态 item.dataset.node　ev.nodeId
1483.5　界面构造 add　add(item,'time',shortTime(ev.at))
1484.5　界面构造 add　add(item,'span',ev.source==='check'?ev.nodeLabel+' · 检查未通过':ev.what,'hq-log-what')
1486.5　界面构造 add　add(item,'strong',label+(ev.count>1?' ×'+ev.count:''),'hq-log-tone')
1490.4　创建或交互 screen.setAttribute　'aria-live'
1493.3　创建或交互 scroller.addEventListener　'scroll'
1555.15　创建或交互 doc.createElement　'div'
1557.4　创建或交互 supply.replaceChildren　supply.children[0]
1567.16　界面构造 add　add(base,'div',null,'hq-meter')
1569.16　界面构造 add　add(meter,'div')
1569.33　界面构造 add　add(cell,'small',name)
1569.56　界面构造 add　add(cell,'strong',fmt(value))
1572.32　界面构造 add　add(base,'p','还没有协作记录')
1573.15　界面构造 add　add(base,'div')
1579.19　界面构造 add　add(usage,'p',fmt(info.missing)+' 条用量待核对')
1590.13　界面构造 add　add(base,'div')
1594.15　界面构造 add　add(box,'div')
1598.4　动态状态 entry.dataset.tone　w.state==='accepted'?'good':w.state==='pending'?'watch':'quiet'
1602.15　界面构造 add　add(box,'div')
1602.30　动态状态 route.dataset.workPlan　plan.identityState
1607.13　界面构造 add　add(next,'div',null,'hq-row')
1608.4　动态状态 el.dataset.workNode　t.node
1608.31　动态状态 el.dataset.workCheck　t.checks[0]||''
1608.68　动态状态 el.dataset.workReason　t.reason
1609.4　界面构造 add　add(el,'span',t.label)
1609.27　界面构造 add　add(el,'strong',t.levelLabel)
1609.57　界面构造 add　add(el,'small',t.firstStep)
1612.4　界面构造 add　add(next,'p',review?'等待复核结果':plan.unavailable.length?'暂时没有可接手的工作':'暂无安排')
1621.27　界面构造 add　add(trail,'p','暂无变更')
1627.15　界面构造 add　add(supply,'div')
1627.54　动态状态 supply.hidden　true
```

## knowledge-context.mjs

`中枢/AIDEBUG/knowledge-context.mjs`

工程工具 · 原清单未列入 · 直接引用 board-observer.mjs、city-guide.mjs、city-index.mjs、growth.mjs、knowledge-collect.mjs 等 6 处

```text
93.12　创建或交互 doc.createElement　'section'
94.2　动态状态 box.className　'hg-decision'
96.15　创建或交互 doc.createElement　tag
98.2　界面构造 add　add('strong',topic.title.replace(/^(?:M\d+ )+/,''))
99.2　界面构造 add　add('p',topic.summary)
100.2　界面构造 add　add('small',topic.source)
```

## launch-status.mjs

`中枢/AIDEBUG/launch-status.mjs`

工程工具 · 原清单未列入 · 直接引用 agent-handoff.mjs、cockpit-worker.mjs、cultivation-review.mjs、daily-probe.mjs、desktop-status.mjs 等 17 处

```text
153.1　样式 $ErrorActionPreference='Stop' [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false) $desktop=[Environment]::GetFolderPath('DesktopDirectory') if (!$desktop)
157.1　样式 $file=Join-Path $desktop 'Aieyra OS.lnk' $row=[ordered]@
159.1　样式 if ($row.exists)
```

## launcher-check.cjs

`中枢/AIDEBUG/launcher-check.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
6.15　创建或交互 document.querySelector　'#os-home .os-world'
6.65　创建或交互 document.getElementById　'system-windows'
7.15　创建或交互 world.querySelector　'.os-clock'
7.55　创建或交互 document.getElementById　'os-time'
8.11　创建或交互 pane.querySelector　'[data-window=environment]'
8.64　创建或交互 f?.querySelector　'.os-caption-icon'
14.14　创建或交互 document.getElementById　'os-launcher'
14.70　创建或交互 dock.querySelectorAll　'button[data-app]'
17.55　创建或交互 document.querySelector　'#image-orb,#image-ball'
18.19　创建或交互 document.querySelector　'#launch-environment span'
23.12　创建或交互 document.querySelector　'#launch-environment span'
28.11　创建或交互 world.querySelector　'.os-float-layer:not([hidden])'
30.38　创建或交互 f?.querySelector　'.os-caption'
74.13　创建或交互 document.getElementById　'launch-environment'
74.61　创建或交互 document.querySelector　'[data-window=environment]'
76.3　创建或交互 f.querySelector　'.os-caption-icon'
79.32　创建或交互 document.querySelector　'[data-window=environment]'
79.90　创建或交互 document.querySelectorAll　'[data-window=environment]'
86.14　创建或交互 document.getElementById　'system-windows'
86.58　创建或交互 pane.querySelector　'[data-window=environment]'
87.11　创建或交互 document.getElementById　'launch-environment'
87.62　创建或交互 f.querySelector　'.os-caption-icon'
95.11　创建或交互 pane.querySelectorAll　'[data-window=environment]'
```

## library-check.cjs

`中枢/AIDEBUG/library-check.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
11.15　创建或交互 document.getElementById　'hub-node-card'
11.58　创建或交互 document.getElementById　'hub-doc-view'
12.17　创建或交互 p.querySelector　'.hub-scene [data-component][inert]'
13.67　创建或交互 p.querySelector　'.hub-reading[data-loaded=true]'
15.18　创建或交互 p.querySelectorAll　'button,textarea,input,details,[aria-expanded],a[href]'
16.10　创建或交互 p.querySelector　'.hub-reading'
21.26　创建或交互 document.querySelector　'#hub-doc-view [data-component]'
21.84　创建或交互 document.getElementById　'hub-node-card'
```

## library-preview.mjs

`中枢/AIDEBUG/library-preview.mjs`

工程工具 · 原登记消费 box.infinite-canvas、box.agent-conversation、box.agent-sidebar、box.session-return、box.spatial-domain、box.os-window · 直接引用 board-observer.mjs、map.mjs、visualizers.mjs

```text
24.13　创建或交互 doc.createElement　tag
25.9　动态状态 node.className　cls
30.16　界面构造 element　element(doc,'button',cls,label)
31.24　动态状态 control.onclick　action
35.14　界面构造 element　element(doc,'div',tabs?'ui-tabs hv-actions':'hv-actions')
37.11　创建或交互 button　doc
38.11　创建或交互 b.setAttribute　'role'
39.3　动态状态 b.dataset.value　key
44.4　创建或交互 b.setAttribute　tabs?'aria-selected':'aria-pressed'
45.12　动态状态 b.tabIndex　on?0:-1
52.12　界面构造 element　element(doc,'div','hv-severity')
54.16　创建或交互 button　doc
55.32　创建或交互 b.setAttribute　'aria-pressed'
58.3　创建或交互 choice.style.setProperty　'--severity'
59.3　创建或交互 choice.setAttribute　'aria-label'
60.3　创建或交互 choice.setAttribute　'aria-pressed'
67.13　界面构造 element　element(doc,'ul','soft-scroll hv-scroll')
68.2　动态状态 list.tabIndex　0
68.18　创建或交互 list.setAttribute　'aria-label'
70.15　界面构造 element　element(doc,'li','',item)
76.14　界面构造 element　element(doc,'dialog','ui-native-dialog hv-dialog')
77.16　界面构造 element　element(doc,'h2','',withInput?'修改名称':'工作区')
78.2　创建或交互 modal.setAttribute　'aria-label'
79.16　界面构造 element　element(doc,'div','ui-dialog-actions')
80.14　界面构造 element　element(doc,'input','ui-dialog-input')
81.2　创建或交互 field.setAttribute　'aria-label'
82.13　创建或交互 button　doc
85.17　创建或交互 button　doc
88.13　动态状态 modal.inert　true
89.13　创建或交互 button　doc
95.15　创建或交互 button　doc
96.13　界面构造 element　element(doc,'div','ui-menu hv-menu')
97.2　动态状态 list.id　'hv-menu-'+doc.defaultView.crypto.randomUUID()
98.2　创建或交互 list.setAttribute　'popover'
98.38　创建或交互 list.setAttribute　'role'
99.2　创建或交互 anchor.setAttribute　'popovertarget'
99.47　创建或交互 anchor.setAttribute　'aria-haspopup'
101.14　创建或交互 button　doc
103.47　创建或交互 child.setAttribute　'aria-selected'
106.3　创建或交互 item.setAttribute　'role'
107.13　创建或交互 item.setAttribute　'aria-selected'
116.2　创建或交互 list.addEventListener　'toggle'
123.3　创建或交互 anchor.addEventListener　'keydown'
131.14　界面构造 element　element(doc,'div','hv-track')
131.49　界面构造 element　element(doc,'i','')
134.13　创建或交互 button　doc
142.44　创建或交互 doc.createElementNS　'svg'
143.2　创建或交互 svg.setAttribute　'class'
143.55　创建或交互 svg.setAttribute　'viewBox'
144.2　创建或交互 svg.setAttribute　'role'
144.33　创建或交互 svg.setAttribute　'aria-label'
145.14　创建或交互 doc.createElementNS　'g'
146.2　动态状态 world.innerHTML　'<path d="M72 56H108L130 78H148M172 78H194L216 56H248M72 98H114L130 82H148M172 82H194L210 98H248"/>'+ '<rect x="138" y="56" wid…
146.19　标记 path
147.4　标记 rect
149.4　标记 path
151.16　界面构造 element　element(doc,'div','canvas-toolbar')
152.2　创建或交互 actions.setAttribute　'role'
152.39　创建或交互 actions.setAttribute　'aria-label'
157.25　创建或交互 world.setAttribute　'transform'
160.56　动态状态 svg.dataset.dragging　'true'
162.2　创建或交互 svg.addEventListener　'wheel'
170.14　界面构造 element　element(doc,'div','hv-domain')
170.51　界面构造 element　element(doc,'span','hv-place','B1')
171.15　创建或交互 button　doc
172.2　创建或交互 anchor.setAttribute　'aria-label'
173.14　界面构造 element　element(doc,'div','hv-focus')
174.13　界面构造 element　element(doc,'div','hv-domain-sheet')
175.2　动态状态 view.innerHTML　'<svg viewBox="0 0 144 80" aria-hidden="true"><circle cx="94" cy="25" r="12"/><path d="M0 68Q37 13 78 56T144 33V80H0Z"/><path d…
175.18　标记 svg
175.63　标记 circle
175.95　标记 path
175.137　标记 path
182.3　创建或交互 scene.style.setProperty　'--place-size'
183.3　动态状态 other.style.left　x+'px'
183.27　创建或交互 other.style.setProperty　'--yield-x'
183.77　创建或交互 other.style.setProperty　'--yield-y'
188.4　动态状态 scene.dataset.phase　phase
188.30　创建或交互 anchor.setAttribute　'aria-expanded'
191.2　创建或交互 anchor.setAttribute　'aria-expanded'
192.54　动态状态 scene.dataset.phase　'collapsed'
205.14　界面构造 element　element(doc,'div','os-window-plane hv-window-plane')
206.15　创建或交互 button　doc
207.42　动态状态 resume.hidden　true
229.23　动态状态 host.layer.hidden　true
230.3　动态状态 plane.dataset.state　remove?'closed':'minimized'
231.43　动态状态 resume.hidden　false
237.3　动态状态 resume.hidden　true
237.22　动态状态 plane.dataset.state　'open'
239.4　动态状态 host.layer.hidden　false
241.17　界面构造 element　element(doc,'div','hv-window-body')
241.58　界面构造 element　element(doc,'span','hv-window-icon')
242.3　动态状态 icon.innerHTML　'<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="3.5" width="15" height="13" rx="3"/><path d="M3 8h14"/></svg>'
242.19　标记 svg
242.63　标记 rect
242.116　标记 path
243.3　动态状态 content.innerHTML　'<svg viewBox="0 0 240 74" aria-hidden="true"><path d="M14 37h212M120 8v58"/><rect x="83" y="13" width="74" height="48" rx="8"/…
243.22　标记 svg
243.67　标记 path
243.98　标记 rect
243.149　标记 circle
249.3　动态状态 host.frame.dataset.active　''
274.42　界面构造 element　element(doc,'div','hv-material','共用玻璃')
278.15　创建或交互 button　doc
279.18　创建或交互 button　doc
279.41　动态状态 disabled.disabled　true
281.68　创建或交互 button　doc
285.3　创建或交互 demo.classList.add　'ui-select-fields'
286.16　界面构造 element　element(doc,'select')
286.38　创建或交互 select.setAttribute　'aria-label'
287.53　界面构造 element　element(doc,'option','',value)
288.3　动态状态 select.onchange　()=>{status.textContent=select.value;}
293.16　创建或交互 button　doc
294.4　创建或交互 toggle.setAttribute　'aria-checked'
295.3　创建或交互 toggle.setAttribute　'role'
295.40　创建或交互 toggle.setAttribute　'aria-checked'
295.84　创建或交互 toggle.setAttribute　'aria-label'
296.17　界面构造 element　element(doc,'span','key-switch-knob')
298.15　界面构造 element　element(doc,'div','hv-states')
299.4　创建或交互 on.setAttribute　'aria-checked'
305.13　界面构造 element　element(doc,'div','ui-range-fields hv-range-row')
305.69　界面构造 element　element(doc,'input')
305.94　界面构造 element　element(doc,'output')
312.14　界面构造 element　element(doc,'nav','ui-pages')
312.44　创建或交互 root.setAttribute　'aria-label'
313.17　界面构造 element　element(doc,'div','ui-page-numbers')
320.32　创建或交互 button　doc
322.25　界面构造 element　element(doc,'span','hv-tip-sample','回到总览')
327.17　界面构造 element　element(doc,'dialog','ui-native-dialog hv-dialog')
327.76　界面构造 element　element(doc,'div','ui-dialog-actions')
328.19　创建或交互 button　doc
328.36　创建或交互 button　doc
329.18　界面构造 element　element(doc,'h2','','移除记录？')
331.15　创建或交互 button　doc
349.17　界面构造 element　element(doc,'div','hv-thought')
359.58　标记 svg
359.120　标记 rect
359.167　标记 path
359.230　标记 circle
360.15　界面构造 element　element(doc,'img','hv-crop-sample')
362.21　创建或交互 button　doc
368.26　界面构造 element　element(doc,'aside','hv-notice-sample','渲染帧率短时下降，已减载')
369.16　界面构造 element　element(doc,'aside','ui-topbar-menu hv-notice')
369.69　界面构造 element　element(doc,'span')
369.97　创建或交互 button　doc
370.3　动态状态 notice.hidden　true
370.22　创建或交互 notice.setAttribute　'popover'
371.14　创建或交互 button　doc
378.16　界面构造 element　element(doc,'p','hv-toast','已保存')
380.3　动态状态 notice.hidden　true
384.81　动态状态 notice.hidden　true
386.15　创建或交互 button　doc
386.38　动态状态 notice.hidden　false
390.15　界面构造 element　element(doc,'div','hv-field-sample')
390.57　界面构造 element　element(doc,'input','ui-input')
390.98　界面构造 element　element(doc,'div')
391.40　创建或交互 name.setAttribute　'aria-invalid'
396.14　界面构造 element　element(doc,'div','hv-glide-menu')
397.51　创建或交互 button　doc
404.17　创建或交互 button　doc
411.16　界面构造 element　element(doc,'span','settings-save','已保存')
412.4　动态状态 saved.dataset.saved　'true'
414.14　创建或交互 button　doc
415.119　动态状态 mark.dataset.saved　String(ok)
416.20　创建或交互 button　doc
421.15　创建或交互 button　doc
421.54　创建或交互 button　doc
427.28　创建或交互 button　doc
428.4　创建或交互 run.setAttribute　'aria-busy'
428.41　动态状态 run.disabled　true
430.71　动态状态 run.disabled　false
432.14　创建或交互 run.setAttribute　'aria-busy'
432.51　动态状态 run.disabled　true
436.14　界面构造 element　element(doc,'div','hv-sidebar-stage')
437.14　界面构造 element　element(doc,'div','hv-sidebar-work','画布')
438.16　创建或交互 button　doc
438.39　动态状态 panel.root.hidden　false
438.63　动态状态 reopen.hidden　true
439.3　动态状态 reopen.hidden　true
440.21　界面构造 element　element(doc,'button','','＋')
441.29　创建或交互 toolsButton.setAttribute　'aria-label'
443.14　界面构造 element　element(doc,'span','','@ 对话 生图')
444.33　界面构造 element　element(doc,'div','','')
445.30　动态状态 work.style.width　width+'px'
446.17　动态状态 panel.root.hidden　true
446.40　动态状态 reopen.hidden　false
452.18　界面构造 element　element(doc,'strong','','Iris')
452.61　界面构造 element　element(doc,'div','')
453.14　创建或交互 button　doc
453.37　动态状态 panel.root.hidden　false
453.61　动态状态 show.hidden　true
454.16　创建或交互 button　doc
457.4　动态状态 panel.welcome.hidden　!visible
462.5　动态状态 panel.root.hidden　true
462.28　动态状态 show.hidden　false
464.3　创建或交互 panel.root.classList.add　'hv-agent'
464.40　动态状态 show.hidden　true
469.15　界面构造 element　element(doc,'input','ui-input')
469.55　界面构造 element　element(doc,'span','','会话已经展开')
474.26　创建或交互 draft.setAttribute　'aria-label'
474.66　动态状态 message.hidden　true
475.16　创建或交互 button　doc
479.4　动态状态 draft.hidden　open
479.22　动态状态 message.hidden　!open
480.42　创建或交互 toggle.setAttribute　'aria-expanded'
484.3　创建或交互 toggle.setAttribute　'aria-expanded'
489.14　界面构造 element　element(doc,'div','hv-composer-sample')
490.14　界面构造 element　element(doc,'div','gv-composer hv-demo-composer')
491.15　界面构造 element　element(doc,'span','sub-input-caret')
491.53　创建或交互 caret.setAttribute　'aria-hidden'
492.15　界面构造 element　element(doc,'textarea','hv-demo-input')
493.43　创建或交互 input.setAttribute　'aria-label'
494.14　创建或交互 button　doc
496.59　创建或交互 form.classList.remove　'has-text'
498.3　创建或交互 send.setAttribute　'aria-label'
499.3　动态状态 input.oninput　()=>{form.classList.toggle('has-text',!!input.value.trim());}
499.22　创建或交互 form.classList.toggle　'has-text'
504.14　界面构造 element　element(doc,'div','hv-paste-sample')
505.14　界面构造 element　element(doc,'div','paste-block hv-paste-card')
506.17　界面构造 element　element(doc,'details')
507.17　界面构造 element　element(doc,'summary')
508.14　界面构造 element　element(doc,'span','paste-icon')
508.47　创建或交互 icon.setAttribute　'aria-hidden'
509.17　界面构造 element　element(doc,'span','paste-chevron')
509.53　创建或交互 chevron.setAttribute　'aria-hidden'
510.23　界面构造 element　element(doc,'span','paste-name','文本片段 1')
510.65　界面构造 element　element(doc,'span','paste-meta','54 行 · 2.1 KB')
510.114　界面构造 element　element(doc,'span','paste-first','export function setupPasteBlocks(input, { onChange })')
511.14　界面构造 element　element(doc,'div','paste-body')
512.13　界面构造 element　element(doc,'pre','hv-paste-pre','export function setupPasteBlocks(input, { onChange }) {\n // 顶栏同源纯白磨砂玻璃，左缘严格与输入框齐平\n}')
514.16　创建或交互 button　doc
514.35　动态状态 card.hidden　true
515.3　创建或交互 remove.setAttribute　'aria-label'
517.19　界面构造 element　element(doc,'div','hv-paste-token-line')
518.15　界面构造 element　element(doc,'span','hv-paste-token-chip','⟦粘贴 1 · 54 行⟧')
519.26　界面构造 element　element(doc,'span','hv-paste-token-hint',' 行内记号：克制纯白半透胶囊')
521.15　创建或交互 button　doc
521.38　动态状态 card.hidden　false
523.3　动态状态 details.ontoggle　()=>{status.textContent=details.open?'已展开编辑原文':'已收起胶囊';}
526.13　界面构造 element　element(doc,'div','hv-chat-sample shared-chat-messages')
528.19　界面构造 element　element(doc,'article','chat-entry eyra')
530.14　界面构造 element　element(doc,'div','chat-main')
531.15　界面构造 element　element(doc,'div','chat-name','Eyra')
531.53　界面构造 element　element(doc,'div','chat-text','全 OS 聊天列与联系人会话共用同一套排版与外观字体。')
533.14　界面构造 element　element(doc,'article','chat-entry user')
534.13　界面构造 element　element(doc,'div','chat-avatar','U')
535.15　界面构造 element　element(doc,'div','chat-main')
536.16　界面构造 element　element(doc,'div','chat-name','用户')
536.52　界面构造 element　element(doc,'div','chat-text','字号和排版保持一致，小窗只做等比缩小。')
541.15　界面构造 element　element(doc,'div','hv-topbar-sample')
543.4　创建或交互 stage.classList.add　'hv-topbar-landscape'
544.14　界面构造 element　element(doc,'div','hv-topbar-strip')
545.15　界面构造 element　element(doc,'i')
545.32　界面构造 element　element(doc,'i')
545.49　界面构造 element　element(doc,'i')
548.13　界面构造 element　element(doc,'div','hv-topbar-strip','顶栏同源玻璃 (--ui-topbar-surface)')
549.14　界面构造 element　element(doc,'div','hv-topbar-view','下方页面透明透出同源壁纸，零色差断层')
554.13　界面构造 element　element(doc,'div','hv-ask-sample')
555.14　界面构造 element　element(doc,'p','hv-ask-q','是否将修改直接纳入 UI 基建库？')
556.14　界面构造 element　element(doc,'div','hv-actions')
558.12　创建或交互 button　doc
559.34　创建或交互 c.setAttribute　'aria-pressed'
562.4　创建或交互 b.setAttribute　'aria-pressed'
569.14　创建或交互 button　doc
570.15　创建或交互 pill.setAttribute　'aria-expanded'
573.3　创建或交互 pill.setAttribute　'aria-expanded'
577.13　界面构造 element　element(doc,'div','hv-stream-sample')
578.13　界面构造 element　element(doc,'span','hv-stream-ring')
578.50　创建或交互 dot.setAttribute　'aria-hidden'
579.13　界面构造 element　element(doc,'span','','读取 map.css')
589.13　界面构造 element　element(doc,'div','hv-stage hv-ui-live')
590.12　动态状态 view.inert　true
591.2　动态状态 view.dataset.component　id
592.13　界面构造 element　element(doc,'div','hv-demo-box ui-control-sample')
592.71　界面构造 element　element(doc,'output','hv-demo-state')
593.2　创建或交互 status.setAttribute　'aria-live'
```

## link-coordination.cjs

`中枢/AIDEBUG/link-coordination.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
28.15　创建或交互 document.createElement　'div'
29.68　创建或交互 body.querySelector　q
```

## lino.cjs

`中枢/AIDEBUG/lino.cjs`

工程工具 · 原清单未列入 · 直接引用 link-coordination.cjs、run.cjs

```text
72.47　创建或交互 document.getElementById　'dock-link'
73.30　创建或交互 document.getElementById　'dock-link'
77.49　创建或交互 document.querySelector　'.seat[data-program=link]'
82.42　创建或交互 document.querySelectorAll　'.seat[data-program]'
87.18　创建或交互 document.querySelector　'.lino-feedback text:not(:empty)'
115.48　创建或交互 document.querySelector　'.lino-feedback'
120.9　创建或交互 document.querySelector　'#find-station,#station-search,#station-query'
121.17　创建或交互 document.querySelector　'.seat[data-program=link]'
122.17　创建或交互 document.querySelector　'.zoom-tools .link-corner-actions #open-share'
126.10　创建或交互 document.querySelector　'#station-board:popover-open'
130.18　创建或交互 document.querySelector　'#station-board:popover-open'
131.17　创建或交互 board.querySelector　'textarea,input,form,[contenteditable=true],#share-issue,#share-compose,#share-send'
132.17　创建或交互 board.querySelector　'#share-list'
133.10　创建或交互 list?.querySelector　'.feed-row,.feed-empty'
138.28　创建或交互 document.getElementById　'station-board'
```

## live-coding-suite.cjs

`中枢/AIDEBUG/live-coding-suite.cjs`

工程工具 · 原清单未列入 · 直接引用 replays.cjs

```text
203.9　创建或交互 document.getElementById　'dock-home'
207.21　创建或交互 document.querySelector　'#home-inbox [data-key="eyra"]'
212.24　创建或交互 document.querySelector　'.chat-layer-avatar'
218.19　创建或交互 document.getElementById　'message'
228.16　创建或交互 document.getElementById　'message'
232.16　创建或交互 document.getElementById　'message'
238.17　创建或交互 document.getElementById　'send'
241.35　创建或交互 document.getElementById　'send'
317.25　创建或交互 document.getElementById　'voice'
318.25　创建或交互 document.getElementById　'answer-stage'
319.23　创建或交互 document.getElementById　'pending-supplements'
320.37　创建或交互 sup.querySelectorAll　'.pending-supplement'
321.33　创建或交互 document.querySelectorAll　'.aieyra-tool-row,.chat-tool-row,.chat-tool-card,.tool-stream-item,.ct-row'
322.38　创建或交互 document.getElementById　'message'
323.34　创建或交互 document.getElementById　'send'
324.32　创建或交互 document.querySelector　'#current-work .cw-plan:not([hidden])'
370.25　创建或交互 document.getElementById　'pending-supplements'
```

## live.mjs

`中枢/AIDEBUG/live.mjs`

工程工具 · 原清单未列入 · 直接引用 agent-handoff.mjs、hub.mjs、live-handoff.mjs、observation-audit.mjs、eyra-live.mjs

```text
101.3　创建或交互 signal?.addEventListener　'abort'
```

## map-inspector.mjs

`中枢/AIDEBUG/map-inspector.mjs`

工程工具 · 原清单未列入

```text
5.2　标记 header.hub-head
6.3　标记 h1#hub-title
7.3　标记 input#hub-search　查节点、控件或源码 · search
8.3　标记 small#hub-build
10.2　标记 div#hub-overview.hub-overview
11.3　标记 dl#hub-scores.hub-scores　检查维度与覆盖
12.3　标记 div#hub-risk.hub-risk
13.3　标记 div.hub-work
14.4　标记 aside.hub-index
14.29　标记 nav#hub-index　节点
15.4　标记 article#hub-detail.hub-detail　节点详情
18.2　标记 dialog#hub-dialog.hub-dialog
19.3　标记 header
19.11　标记 div
19.16　标记 h2#hub-dialog-title
19.47　标记 span#hub-file-action
19.87　标记 form
19.109　标记 button　submit
20.3　标记 div#hub-file.hub-file
25.2　创建或交互 root.classList.add　'hub-map'
25.46　动态状态 root.innerHTML　markup
26.14　创建或交互 root.querySelector　'#hub-'+id
27.11　创建或交互 doc.createElement　tag
27.82　动态状态 n.className　cls
30.13　创建或交互 h　'span'
31.49　创建或交互 h　'span'
35.11　创建或交互 h　'button'
35.49　动态状态 b.onclick　action
37.30　创建或交互 h　'span'
37.72　动态状态 n.dataset.state　value
42.20　创建或交互 $('detail').querySelector　'h2'
45.39　创建或交互 fileAction.replaceChildren
45.68　创建或交互 file.replaceChildren
46.19　创建或交互 dialog.showModal
49.11　创建或交互 h　'a'
52.10　创建或交互 button　ref.file+':'+ref.line
57.14　创建或交互 h　'pre'
57.52　创建或交互 h　'code'
59.33　创建或交互 h　'span'
59.71　创建或交互 h　'small'
60.5　创建或交互 number.setAttribute　'aria-hidden'
60.47　动态状态 row.dataset.here　String(n===ref.line)
62.21　创建或交互 file.replaceChildren　pre
72.3　创建或交互 $('scores').replaceChildren　...data.ratings.map(rate=>{ const cell=h('div'),value=h('dd');value.append(h('strong',rate.score===null?'待评':rate.score+' 分'),h…
73.15　创建或交互 h　'div'
73.30　创建或交互 h　'dd'
73.51　创建或交互 h　'strong'
73.102　创建或交互 h　'small'
74.16　创建或交互 h　'dt'
78.3　创建或交互 risk.replaceChildren
79.3　动态状态 risk.hidden　!(issues.length||failed.length||unknown||data.unresolved.length||data.notes.length)
81.20　创建或交互 h　'details'
81.38　创建或交互 h　'ul'
83.14　创建或交互 h　'summary'
87.13　创建或交互 h　'li'
88.73　创建或交互 button　r.id
88.117　创建或交互 h　'code'
91.56　创建或交互 h　'li'
93.15　创建或交互 h　'details'
93.34　创建或交互 h　'ul'
93.45　创建或交互 h　'li'
94.16　创建或交互 h　'summary'
95.51　创建或交互 h　'li'
101.74　创建或交互 list.replaceChildren
107.16　创建或交互 h　'h3'
109.13　创建或交互 button　n.label
109.46　创建或交互 b.setAttribute　'aria-current'
112.27　创建或交互 h　'p'
115.17　创建或交互 h　'section'
115.45　创建或交互 h　'h3'
119.13　创建或交互 detail.replaceChildren　h('p','没有已登记节点','hub-quiet')
119.36　创建或交互 h　'p'
124.77　创建或交互 h　'h2'
125.3　动态状态 title.tabIndex　-1
127.3　创建或交互 detail.replaceChildren　title
130.15　创建或交互 h　'div'
137.15　创建或交互 h　'div'
137.52　创建或交互 h　'p'
138.19　创建或交互 h　'strong'
138.46　创建或交互 h　'br'
139.33　创建或交互 button　owns(id)?data.nodes[id].label:id
139.124　动态状态 b.disabled　!owns(id)
145.35　创建或交互 h　'ul'
146.41　创建或交互 h　'p'
149.18　创建或交互 h　'p'
150.42　创建或交互 h　'li'
153.14　创建或交互 h　'li'
153.52　创建或交互 h　'small'
162.16　创建或交互 h　'div'
162.45　动态状态 item.dataset.check　row.id
163.77　创建或交互 h　'code'
163.94　创建或交互 h　'br'
164.31　创建或交互 h　'p'
166.55　创建或交互 h　'div'
167.25　创建或交互 h　'small'
175.65　创建或交互 h　'div'
175.99　创建或交互 h　'div'
177.17　创建或交互 h　'strong'
177.46　创建或交互 h　'p'
181.15　创建或交互 h　'div'
181.59　创建或交互 h　'code'
182.22　创建或交互 button　'复制命令'
187.24　创建或交互 h　'details'
187.81　创建或交互 h　'summary'
192.89　创建或交互 h　'p'
203.3　动态状态 $('overview').hidden　false
203.30　动态状态 search.disabled　false
206.2　动态状态 search.disabled　true
207.2　动态状态 search.oninput　index
208.2　动态状态 search.onkeydown　event=>{if(event.key==='Enter'&&found.length)choose(found[0].id);}
209.2　创建或交互 dialog.addEventListener　'keydown'
213.3　创建或交互 win.addEventListener　'popstate'
217.18　创建或交互 globalThis.document?.getElementById　'aidebug-standalone'
218.53　创建或交互 document.getElementById　'aidebug-data'
```

## map.css

`中枢/AIDEBUG/map.css`

产品与共享层 · 原登记消费 token.glass、ctrl.composer、id.chat-column、box.topbar-glass · 直接引用 hub-window.html、index.html

```text
7.1　样式 body[data-view="hub-view"] #status-anchor #usage-anchor > span
8.1　样式 body[data-view="hub-view"] #status-anchor #usage-anchor
11.1　样式 .hub-standalone
12.1　样式 body #view-content>#hub-view
16.1　样式 .hub-canvas-shell
20.1　样式 .hub-sr-only
25.1　样式 .hub-stage
29.1　样式 .hub-stage[data-projection]
30.2　变量 --hub-hairline　inset 0 0 0 1px color-mix(in srgb,var(--hub-ink) 13%,transparent)
31.2　变量 --hub-sheet　light-dark(#f2f7ffbc,#1726379e)
32.2　变量 --hub-glass　var(--glass-surface,var(--hub-sheet))
33.2　变量 --hub-popup　var(--glass-sheen,none),var(--ui-glass,var(--hub-sheet))
34.2　变量 --hub-filter　var(--glass-filter,blur(20px) saturate(1.4))
35.2　变量 --hub-float-shadow　var(--glass-edge,var(--hub-hairline)),var(--glass-shadow,0 8px 26px -12px #02081452)
36.2　变量 --hub-curve　var(--ui-ease,cubic-bezier(.18,.76,.24,1))
37.2　变量 --hub-subtle　var(--ui-text-2,light-dark(#324964,#e2ecfa))
37.60　变量 --hub-muted　var(--ui-text-3,light-dark(#475e78,#b4c9df))
38.2　变量 --hub-accent　var(--ui-accent,light-dark(#21618d,#91dfff))
39.2　变量 --hub-hover　var(--ui-popup-hover,color-mix(in srgb,var(--hub-ink) 6%,transparent))
40.2　变量 --hub-ink　var(--ui-text,light-dark(#152838,#f5f8ff))
40.55　变量 --hub-edge　var(--ui-edge-hi,inset 0 0 0 1px #ffffff26)
43.1　样式 .hub-stage
44.2　变量 --hub-map-ink　light-dark(#152838,#e4efff)
45.2　变量 --hub-map-muted　light-dark(#294661,#cde0f7)
46.2　变量 --hub-map-surface　light-dark(#f2f7ff,#101928)
47.2　变量 --hub-map-halo　light-dark(#f8fbff,#080c13)
49.1　样式 .hub-bank-core
50.1　样式 .hub-bank-core rect
55.1　样式 .hub-bank-core path
56.1　样式 .hub-bank-core:is(:hover,:focus-visible) rect
57.1　样式 .hub-code-district-label g:not([data-file]) rect
58.1　样式 .hub-code-district-label g:not([data-file]) text
61.1　样式 .hub-stage .hub-zoom
64.2　变量 --canvas-ink　var(--hub-map-ink)
66.1　样式 .hub-stage .hub-zoom::before
67.1　样式 .hub-stage[data-detail] .hub-zoom::before
71.1　样式 .hub-stage .hub-zoom svg
72.1　样式 .hub-stage .hub-zoom output
73.1　样式 .hub-stage .hub-zoom output
74.1　样式 .hub-zoom .canvas-fit
75.1　样式 .hub-zoom .canvas-fit::before
76.1　样式 .hub-zoom button
77.1　样式 .hub-stage:has(#city-search:not([hidden])) .hub-zoom
78.1　条件或定义 @container(max-width:640px)
79.2　样式 .hub-stage .hub-zoom
80.2　样式 .hub-stage .city-area
82.1　样式 .hub-volume,.hub-signal-plane
84.1　样式 .hub-stage[data-projection=planar]
85.1　样式 .hub-standalone .hub-stage[data-projection]
86.1　样式 .hub-volume
87.1　样式 .hub-signal-plane[hidden]
88.1　样式 .hub-circuits,.hub-circuits *,.hub-stage .hub-readout,.hub-readout *
89.1　样式 .hub-circuits path
93.1　样式 .hub-circuits .hub-direction
96.1　样式 .hub-inspected-line
97.1　样式 .hub-peek-pin
98.1　样式 .hub-stage[data-glance] .hub-volume,.hub-stage[data-inspecting] .hub-volume
99.1　样式 .hub-stage[data-inspecting] .hub-probe-links .hub-inspected-line
100.1　样式 .hub-stage .hub-probe-links
101.1　样式 .hub-circuits .hub-wire-contrast
102.1　样式 .hub-stage[data-glance]:not([data-glance="core.image-service"]) .hub-route-labels
103.1　样式 .hub-arc-base
104.1　样式 .hub-live-links [data-tracked] .hub-arc-base
105.1　样式 .hub-circuits .hub-arc-beam
109.1　样式 .hub-live-links [data-kind=order] .hub-arc-beam
110.1　条件或定义 @keyframes hub-flow
111.2　样式 0%
111.36　样式 15%,78%
111.55　样式 100%
113.1　条件或定义 @keyframes hub-track
113.22　样式 0%,100%
113.40　样式 12%,57%
114.1　样式 .hub-map[data-inspected] .hub-live-links,.hub-world[data-tracing] .hub-live-links, body.reduce-motion .hub-arc-beam
116.1　条件或定义 @media(prefers-reduced-motion:reduce)
116.39　样式 .hub-arc-beam
118.1　样式 .hub-readout
127.1　样式 .hub-readout[hidden],.hub-readout [hidden]
128.1　样式 .hub-readout-top
129.1　样式 .hub-readout-top>span
130.1　样式 .hub-readout-top>h2
132.1　样式 .hub-locus,.hub-moment svg
133.1　样式 .hub-readout-top .hub-health
134.1　样式 .hub-readout-top .hub-health::before
135.1　样式 .hub-readout-top .hub-health[data-measured]
136.1　样式 .hub-readout-top .hub-health[data-measured]::before
137.1　样式 .hub-readout-top .hub-health[data-measured]::after
139.1　样式 .hub-flow
140.2　变量 --in　light-dark(#19558a,#8bcaff)
140.35　变量 --out　light-dark(#00685d,#70e6cb)
141.1　样式 .hub-flow svg
142.1　样式 .hub-flow .hub-in
143.1　样式 .hub-flow .hub-out
144.1　样式 .hub-flow[data-no-in] .hub-in,.hub-flow[data-no-out] .hub-out
145.1　样式 .hub-flow-in
146.1　样式 .hub-flow-out
147.1　样式 .hub-flow[data-no-in] .hub-flow-in,.hub-flow[data-no-out] .hub-flow-out
148.1　样式 .hub-readout[data-view=flow] .hub-flow[data-no-in][data-no-out]>div
149.1　样式 .hub-flow b
150.1　样式 .hub-flow span,.hub-flow text:last-child
151.1　样式 .hub-flow text:first-of-type
152.1　样式 .hub-readout-moments
153.1　样式 .hub-moment
154.1　样式 .hub-moment dt
155.1　样式 .hub-moment svg
156.1　样式 .hub-moment dd
157.1　样式 .hub-readout-direct
161.1　样式 :is(.hub-moment,.hub-readout-direct)
161.38　变量 --tone　var(--hub-subtle)
162.1　样式 :is(.hub-moment,.hub-readout-direct)[data-tone=good]
162.54　变量 --tone　light-dark(#12644c,#81ebcf)
163.1　样式 .hub-readout-direct[data-tone=recovered]
163.42　变量 --tone　light-dark(#145e79,#7de4ff)
164.1　样式 :is(.hub-moment,.hub-readout-direct)[data-tone=watch]
164.55　变量 --tone　light-dark(#804817,#ffd295)
165.1　样式 .hub-readout-direct[data-tone=stale]
165.38　变量 --tone　light-dark(#774b21,#e2c58f)
166.1　样式 :is(.hub-moment,.hub-readout-direct)[data-tone=bad]
166.53　变量 --tone　light-dark(#9d3328,#ffab98)
167.1　样式 .hub-rd-head
168.1　样式 .hub-rd-scope
169.1　样式 .hub-rd-badge
170.1　样式 .hub-rd-summary
171.1　样式 .hub-rd-meta
172.1　条件或定义 @container(max-width:260px)
173.2　样式 .hub-readout
174.2　样式 .hub-readout-direct
175.2　样式 .hub-rd-summary
176.2　样式 .hub-rd-meta
178.1　条件或定义 @media(max-height:220px)
179.2　样式 .hub-readout
180.2　样式 .hub-readout .hub-flow
181.2　样式 .hub-readout .hub-flow svg
182.2　样式 .hub-readout-direct
185.1　样式 .hub-readout[data-view=preview]
186.1　样式 .hub-readout[data-view=preview]>:not(.hub-readout-demo)
187.1　样式 .hub-readout[data-view=preview] .hub-flow
188.1　样式 .hub-readout[data-view=preview] .hub-flow svg
189.1　样式 .hub-readout[data-view=preview] .hub-flow>div
190.1　样式 .hub-readout[data-view=preview] .hub-flow b
191.1　样式 .hub-readout-demo
195.1　样式 .hub-readout-demo .hv-demo-box
196.1　样式 #hub-view .hub-readout-demo :is(dialog.hv-dialog,.hv-menu)
200.1　样式 .hub-readout-demo .hv-dialog
201.1　样式 .hub-readout-demo .hv-dialog h2
202.1　样式 .hub-readout-demo .hv-dialog .ui-dialog-actions
203.1　样式 .hub-readout-demo .hv-ui-live
204.1　样式 .hub-readout-demo .hv-demo-box:empty,.hub-readout-demo .hv-demo-box:not(:empty)+.hv-demo-state
205.1　样式 .hub-readout-demo .hv-ui-live[inert] :is(.hv-agent,.hv-sidebar-stage,.hv-window-plane)
206.1　样式 .hub-readout-demo .agent-conversation-welcome strong
207.1　条件或定义 @container agent-conversation (max-height:150px)
208.2　样式 .hub-readout-demo .agent-conversation-head
209.2　样式 .hub-readout-demo .agent-conversation-composer
210.2　样式 .hub-readout-demo .agent-conversation .agent-conversation-input
210.66　变量 --editor-min　18px
211.2　样式 .hub-readout-demo .agent-sidebar .agent-sidebar-tray
213.1　样式 .hub-readout-demo .hv-chat-sample .chat-text
214.1　样式 .hub-readout-demo .hv-demo-box .hv-paste-token-hint
217.1　样式 .hub-readout-demo .hv-ui-live[inert] *, .hub-readout-demo .hv-ui-live[inert] *::before, .hub-readout-demo .hv-ui-live[inert] *::after
220.1　条件或定义 @container(max-width:780px)
220.29　样式 .hub-readout
223.1　条件或定义 @media(max-height:500px)
224.2　条件或定义 @container(min-width:490px)
225.3　样式 .hub-stage:not(:has(#city-search:not([hidden]))) .hub-readout[data-view=preview]:has(>.hub-readout-direct:not([hidden]))
229.3　样式 .hub-stage:not(:has(#city-search:not([hidden]))) .hub-readout[data-view=preview]:has(>.hub-readout-direct:not([hidden]))>.hub-readout-demo
234.1　条件或定义 @media(prefers-reduced-motion:no-preference)
235.2　样式 body:not(.reduce-motion) .hub-readout:not([hidden])
236.2　样式 body:not(.reduce-motion) .hub-readout:not([hidden]) :is(.hub-flow,.hub-readout-moments,.hub-readout-demo)
237.2　样式 body:not(.reduce-motion) #city-search:not([hidden]),body:not(.reduce-motion) .city-area:not([hidden]), body:not(.reduce-motion) .hub-metric-hint:not([hidden])
239.2　条件或定义 @keyframes hub-read-in
239.25　样式 from
239.59　样式 to
240.2　条件或定义 @keyframes hub-graph-in
240.26　样式 from
240.59　样式 to
242.1　样式 .hub-stage[data-renderer=canvas2d] .hub-edges
244.1　样式 .hub-regions
245.1　样式 .hub-code-districts
246.1　样式 .hub-code-district-label
250.1　样式 .hub-stage .hub-neuron .hub-region-meta
254.1　样式 .hub-region-meta[data-hidden]
255.1　样式 .hub-code-district-label rect
260.1　样式 .hub-neuron[data-distant]:not(:focus-visible,[data-rel],[data-active=true])
261.1　样式 .hub-stage[data-orbiting] :is(.hub-route-labels,.hub-name-lead,.hub-node-label,.hub-code-districts)
262.1　样式 .hub-stage[data-orbiting] .hub-neuron,.hub-stage[data-orbiting] .hub-neuron *
263.1　样式 .hub-status-update
266.1　样式 .hub-map .hub-stage :is(.city-area,.hub-status-update)
270.1　样式 .hub-status-update
273.1　样式 .hub-status-update[hidden]
274.1　样式 .hub-status-update
275.1　样式 .hub-stage[data-dragging=true]
276.1　样式 .hub-world
277.1　样式 .hub-stage[data-moving] .hub-world
278.1　样式 .hub-network
279.1　样式 .hub-network .hub-node-label
280.1　样式 .hub-stage:is([data-dragging=true],[data-orbiting],[data-moving=true]) :is(.hub-neuron,.hub-synapse,.hub-node-ring,.hub-node-glyph)
281.1　样式 .hub-synapse
287.1　样式 .hub-synapse[data-cross=true]
288.1　样式 .hub-synapse[data-state=fail],.hub-synapse[data-state=broken]
289.1　样式 .hub-synapse[data-state=expired]
291.1　样式 .hub-neuron
292.1　样式 .hub-stage[data-detail] :is(.hub-neuron:not([data-region],[data-heart]) .hub-node-ring,.hub-peek-pin[data-detail-shape])
293.1　样式 .hub-node-ring
296.1　样式 .hub-neuron:is([data-kind="kb-doc"],[data-kind="lib-comp"],[data-kind="motion-sample"],[data-kind="function-card"]) .hub-node-ring
297.1　样式 .hub-world[data-route] .hub-neuron[data-trace=on] .hub-node-label, .hub-world:has(.hub-route-labels:not([hidden])) .hub-neuron[data-order] .hub-node-label
299.1　样式 .hub-neuron .hub-node-glyph
303.1　样式 .hub-neuron[data-region] .hub-node-glyph, .hub-stage[data-detail] .hub-node-glyph, .hub-neuron[data-heart] .hub-node-glyph
306.1　样式 .hub-stage[data-detail="1"] .hub-neuron:not([data-region],[data-heart]) .hub-node-glyph
307.1　样式 .hub-stage[data-detail="2"] .hub-neuron:not([data-region],[data-heart]) .hub-node-glyph
308.1　样式 .hub-stage[data-detail="3"] .hub-neuron:not([data-region],[data-heart]) .hub-node-glyph
309.1　样式 .hub-neuron[data-region] .hub-node-glyph
312.1　样式 .hub-stage[data-renderer=recovery] .hub-node-ring
316.1　样式 .hub-stage[data-renderer=recovery] .hub-node-glyph
317.1　样式 .hub-stage .hub-neuron:focus-visible .hub-node-ring
320.1　样式 .hub-stage .hub-neuron .hub-node-label
327.1　样式 .hub-stage .hub-neuron[data-region] .hub-node-label
330.1　样式 .hub-map .hub-network .hub-neuron:is(:focus,:focus-visible)
331.1　样式 .hub-network[data-focus=true] .hub-synapse:not([data-rel])
332.1　样式 .hub-network[data-focus=true] .hub-synapse[data-rel=out]
333.1　样式 .hub-network[data-focus=true] .hub-synapse[data-rel=in]
334.1　样式 .hub-network[data-focus=true] .hub-synapse[data-rel=member]
335.1　样式 .hub-network[data-focus=true] .hub-neuron:is([data-region],[data-heart]):not([data-rel]) .hub-node-glyph
336.1　样式 .hub-network[data-focus=true] .hub-neuron[data-rel=self] .hub-node-label
337.1　样式 .hub-network[data-focus=true] .hub-neuron[data-rel=peer] .hub-node-label
341.1　样式 .hub-neuron[data-heart] .hub-node-glyph
342.1　样式 .hub-stage .hub-neuron[data-heart] .hub-node-label
343.1　样式 .hub-neuron[data-heart]:is([aria-expanded=true],:focus-visible) .hub-node-glyph
344.1　样式 .hub-chip,.hub-chip *
345.1　样式 .hub-chip .chip-pulse
346.1　样式 .hub-chip text
347.1　样式 .hub-chip .chip-response
348.1　样式 .hub-neuron:is([data-health=alert],[data-health=watch],[data-health=rising]) .chip-response
349.1　样式 .hub-neuron[data-health=paused] .chip-response
350.1　样式 .hub-world[data-tracing] .chip-reading,.hub-stage[data-inspecting] .chip-reading
351.1　样式 .hub-network[data-focus=true] .hub-neuron[data-heart]:not([data-rel]) .chip-reading
354.1　样式 .hub-map button.hub-back-fab
360.1　样式 .hub-map button.hub-back-fab:hover
361.1　样式 .hub-map button.hub-back-fab:active
362.1　样式 .hub-map button.hub-back-fab:focus-visible
365.1　样式 .hub-workbench
366.23　变量 --panel-accent　var(--hub-card-accent)
374.1　样式 .hub-workbench[inert]
375.1　条件或定义 @starting-style
375.17　样式 .hub-workbench:not([inert])
376.1　样式 .hub-workbench[hidden]
378.1　样式 .hub-node-detail
379.1　样式 #hub-wire-status:not([hidden])
384.1　样式 #hub-wire-status::before
385.1　样式 #hub-wire-status strong
386.1　样式 #hub-wire-status span
387.1　样式 #hub-wire-status[data-state=pass]
388.1　样式 #hub-wire-status[data-state=pass]::before
389.1　样式 #hub-wire-status[data-state=pass] strong
390.1　样式 #hub-wire-status[data-state=fail]
391.1　样式 #hub-wire-status[data-state=fail]::before
392.1　样式 #hub-wire-status[data-state=fail] strong
393.1　样式 #hub-wire-status meter
394.1　样式 .hub-node-content,.hub-md-box
395.1　样式 .hub-node-detail [hidden]
396.1　样式 .hub-block-head
400.1　样式 .hub-block-head .hub-card-name
401.1　样式 .hub-node-detail .hub-stat
402.1　样式 .hub-node-detail .hub-node-metrics
403.1　样式 .hub-node-detail #hub-score-ring[data-empty]
404.1　样式 .hub-node-detail .hub-node-metrics
405.1　样式 .hub-node-detail .hub-node-metrics:empty
406.1　样式 .hub-node-detail .hub-card-name
407.1　样式 .hub-node-detail .hub-stat:not(.hub-health)
408.1　样式 .hub-node-detail .hub-stat:not(.hub-health)
409.1　样式 .hub-node-detail .hub-stat b
410.1　样式 .hub-node-detail .hub-stat:hover
411.1　样式 .hub-node-detail .hub-stat:has(.hub-card-io) svg
412.1　样式 .hub-node-detail .hub-stat svg
415.1　样式 .hub-node-detail .hub-peer>span
416.1　样式 .hub-node-detail .hub-peer
417.1　样式 .hub-node-detail .hub-peer svg
418.1　样式 .hub-node-detail .hub-peer:hover
419.1　条件或定义 @container(max-width:420px)
419.29　样式 .hub-node-detail .hub-node-metrics
420.1　条件或定义 @media(prefers-reduced-motion:reduce)
420.39　样式 .hub-workbench .hub-node-content
421.1　样式 body.reduce-motion .hub-workbench .hub-node-content
422.1　样式 .hub-node-detail .hub-stat
424.1　样式 .hub-node-detail .hub-doc-view
425.1　样式 .hub-node-detail .hub-doc-view:focus-visible
426.1　样式 .hub-node-detail .hub-card-name
427.1　样式 .hub-node-detail .hub-block-head
428.1　样式 .hub-node-detail .hub-block-head .hub-block-title
429.1　样式 .hub-node-detail .hub-brief-links
430.1　样式 .hub-node-detail .hub-brief:not(.hub-bank-overview) .hub-peer
431.1　样式 .hub-node-detail .hub-brief:not(.hub-bank-overview) .hub-peer svg
432.1　样式 .hub-node-detail .hub-brief:not(.hub-bank-overview) .hub-linked
433.1　样式 .hub-node-detail .hub-peer
434.1　样式 .hub-node-detail .hub-peer[data-state=fail]
435.1　条件或定义 @media(prefers-reduced-motion:no-preference)
436.2　样式 body:not(.reduce-motion) .hub-workbench:not([hidden]) .hub-node-content
437.2　条件或定义 @keyframes hub-reveal
437.24　样式 from
437.65　样式 to
439.1　样式 .hub-brief
444.1　样式 .hub-scene
```
