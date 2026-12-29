# 界面 · 桌面界面 · 2

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## glass-select.mjs

`核心/OS/Client/Desktop/ui/glass-select.mjs`

产品与共享层 · 原登记实现 ctrl.glass-select · 直接引用 library-preview.mjs、contacts.mjs、app.mjs、computer.mjs、settings-controller.mjs

```text
29.14　创建或交互 doc.createElement　'span'
29.40　动态状态 group.className　'glass-select-capabilities'
32.14　创建或交互 doc.createElement　'span'
32.40　动态状态 icon.className　'glass-select-capability'
32.109　创建或交互 icon.setAttribute　'aria-label'
33.13　创建或交互 doc.createElementNS　'svg'
33.69　创建或交互 svg.setAttribute　'viewBox'
33.109　创建或交互 svg.setAttribute　'aria-hidden'
34.40　创建或交互 doc.createElementNS　'path'
34.85　创建或交互 path.setAttribute　'd'
48.2　动态状态 list.style.pointerEvents　'none'
48.37　动态状态 list.inert　true
48.56　创建或交互 list.setAttribute　'aria-hidden'
50.2　创建或交互 list.classList.remove　'shown'
50.34　创建或交互 button.setAttribute　'aria-expanded'
56.15　创建或交互 doc.createElement　tag
56.39　动态状态 node.className　className
61.2　创建或交互 target.replaceChildren
67.16　创建或交互 doc.createElement　'section'
67.46　动态状态 area.className　'glass-detail-section'
70.17　创建或交互 doc.createElement　'dl'
83.2　动态状态 select.dataset.glass　'true'
85.17　创建或交互 doc.createElement　'button'
85.54　创建或交互 doc.createElement　'span'
86.26　动态状态 button.className　'glass-select'
86.61　创建或交互 button.setAttribute　'aria-haspopup'
86.110　创建或交互 button.setAttribute　'aria-expanded'
87.2　动态状态 label.className　'glass-select-value'
91.38　创建或交互 fieldLabel?.querySelector　'span'
94.2　创建或交互 select.classList.add　'glass-select-native'
94.47　动态状态 select.tabIndex　-1
94.69　创建或交互 select.setAttribute　'aria-hidden'
103.3　动态状态 button.disabled　select.disabled || busy || select.getAttribute('aria-disabled') === 'true'
104.13　创建或交互 button.setAttribute　'aria-busy'
105.55　创建或交互 button.setAttribute　'aria-invalid'
108.3　创建或交互 button.setAttribute　'aria-label'
117.2　创建或交互 select.addEventListener　'change'
122.3　创建或交互 form.addEventListener　'reset'
139.47　创建或交互 doc.createElement　'div'
139.73　动态状态 list.className　'glass-select-list'
141.16　创建或交互 doc.createElement　'div'
141.42　动态状态 body.className　'glass-select-body'
141.80　动态状态 body.id　id
141.94　创建或交互 body.setAttribute　'role'
141.132　创建或交互 body.setAttribute　'aria-label'
141.184　动态状态 body.tabIndex　0
142.16　创建或交互 doc.createElement　catalog ? 'aside' : 'div'
142.62　动态状态 desc.className　catalog ? 'glass-select-details' : 'glass-select-desc'
143.18　创建或交互 list.classList.add　'catalog'
143.49　动态状态 desc.tabIndex　0
143.68　创建或交互 desc.setAttribute　'aria-label'
148.4　创建或交互 active?.classList.remove　'active'
151.4　创建或交互 node.classList.add　'active'
152.66　创建或交互 control.setAttribute　'aria-activedescendant'
156.50　创建或交互 doc.createElement　'div'
157.4　动态状态 node.className　'glass-select-option'
157.44　动态状态 node.id　id + '-option-' + index
157.79　创建或交互 node.setAttribute　'role'
157.116　动态状态 node.dataset.index　String(index)
161.42　创建或交互 node.classList.add　'muted'
162.4　创建或交互 node.setAttribute　'aria-selected'
162.135　创建或交互 node.setAttribute　'aria-disabled'
165.4　动态状态 node.onclick　() => { if (open?.list === list && option === select.options[index]) choose(index); }
166.4　动态状态 node.onpointerenter　() => { if(open?.list===list&&node.getAttribute('aria-disabled')!=='true')activate(node); }
176.46　创建或交互 head.setAttribute　'aria-expanded'
176.91　动态状态 head.onclick　() => { group.collapsed = !group.collapsed; filter(); }
182.79　动态状态 node.hidden　!!q && ![o.textContent, o.value, o.dataset.note, o.dataset.desc].filter(Boolean).join(' ').toLowerCase().includes(q)
184.5　动态状态 group.head.hidden　!group.items.some(node => !node.hidden)
185.28　创建或交互 group.head.setAttribute　'aria-expanded'
186.64　动态状态 node.hidden　true
189.45　动态状态 empty.hidden　false
189.90　动态状态 empty.hidden　true
191.70　动态状态 empty.hidden　true
193.13　创建或交互 doc.createElement　'input'
193.65　动态状态 search.className　'glass-select-search'
193.153　创建或交互 search.setAttribute　'aria-label'
193.208　创建或交互 search.setAttribute　'role'
193.249　创建或交互 search.setAttribute　'aria-controls'
193.291　创建或交互 search.setAttribute　'aria-expanded'
194.4　动态状态 search.oninput　filter
195.25　创建或交互 list.classList.add　'searchable'
197.34　创建或交互 doc.createElement　'div'
197.60　动态状态 content.className　'glass-select-content'
199.15　创建或交互 list.classList.add　'rich'
230.4　动态状态 list.dataset.detail　sidecar ? 'side' : 'dock'
232.17　动态状态 list.style.height　limit + 'px'
235.4　动态状态 list.style.top　Math.max(minTop, Math.min(rawTop, Math.max(minTop, bottom - actualH))) + 'px'
235.100　动态状态 list.dataset.side　up ? 'up' : 'down'
249.3　创建或交互 doc.addEventListener　'scroll'
250.3　创建或交互 doc.addEventListener　'workspace-menu-clearance'
251.3　创建或交互 win.addEventListener　'resize'
252.3　创建或交互 win.visualViewport?.addEventListener　'resize'
253.3　创建或交互 win.visualViewport?.addEventListener　'scroll'
264.3　创建或交互 button.setAttribute　'aria-expanded'
264.49　创建或交互 button.setAttribute　'aria-controls'
266.70　创建或交互 list.classList.add　'shown'
268.2　创建或交互 button.addEventListener　'click'
269.2　创建或交互 button.addEventListener　'keydown'
282.3　创建或交互 select.classList.remove　'glass-select-native'
285.8　创建或交互 select.setAttribute　'tabindex'
309.23　创建或交互 root.querySelectorAll　'select'
338.2　创建或交互 root.addEventListener　'close'
348.2　创建或交互 document.addEventListener　'pointerdown'
349.2　创建或交互 document.addEventListener　'focusin'
350.2　创建或交互 document.addEventListener　'keydown'
353.20　创建或交互 open.list.querySelectorAll　'input,button,a[href],[tabindex]'
363.2　创建或交互 window.addEventListener　'blur'
364.2　创建或交互 document.addEventListener　'visibilitychange'
364.53　创建或交互 document.addEventListener　'workspace-view-before-change'
```

## glide.mjs

`核心/OS/Client/Desktop/ui/glide.mjs`

产品与共享层 · 原登记实现 motion.hover-glide · 直接引用 library-preview.mjs、composer-mention.mjs、groups.mjs、image-gallery.mjs、contacts.mjs

```text
16.14　创建或交互 doc.createElement　'span'
16.40　动态状态 plate.className　('glide '+cls).trim()
16.78　创建或交互 plate.setAttribute　'aria-hidden'
25.11　动态状态 plate.dataset.jump　'true'
26.3　动态状态 plate.style.translate　item.offsetLeft+'px '+item.offsetTop+'px'
26.67　动态状态 plate.style.width　item.offsetWidth+'px'
26.107　动态状态 plate.style.height　item.offsetHeight+'px'
30.3　动态状态 plate.dataset.show　'true'
32.43　动态状态 plate.dataset.show　'false'
38.2　创建或交互 container.addEventListener　'pointerover'
38.49　创建或交互 container.addEventListener　'pointerleave'
39.2　创建或交互 container.addEventListener　'focusin'
39.48　创建或交互 container.addEventListener　'focusout'
43.125　创建或交互 container.querySelectorAll　selector
```

## health-model.mjs

`核心/OS/Client/Desktop/ui/health-model.mjs`

产品与共享层 · 原清单未列入 · 直接引用 agent-handoff.mjs、daily-evidence.mjs、health-replay.mjs、hub.mjs、insights.mjs 等 12 处

```text
386.2　创建或交互 win.addEventListener　'storage'
```

## home-team.mjs

`核心/OS/Client/Desktop/ui/home-team.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
1.1　界面模块 home-team.mjs
```

## home-work-turn.mjs

`核心/OS/Client/Desktop/ui/home-work-turn.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs

```text
1.1　界面模块 home-work-turn.mjs
```

## html-document.mjs

`核心/OS/Client/Desktop/ui/html-document.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs、extension.mjs、report-surface.mjs、reports.mjs

```text
17.14　创建或交互 doc?.getElementById　'report-orb'
22.68　创建或交互 frameDocument.documentElement.style.setProperty　name
26.21　创建或交互 parsed.querySelectorAll　'script,iframe,frame,frameset,object,embed,link,meta,base,form,input,button,textarea,select,video,audio,source,style,template,s…
27.21　创建或交互 parsed.querySelectorAll　'*'
32.26　创建或交互 parsed.querySelectorAll　'table'
32.74　创建或交互 parsed.createElement　'div'
32.102　动态状态 scroll.className　'report-table-scroll'
34.540　样式 body>:first-child
34.571　样式 h1,h2,h3,h4
34.619　样式 h1
34.637　样式 h2
34.655　样式 h3
34.673　样式 p
34.695　样式 pre
34.798　样式 img,svg
34.833　样式 .report-table-scroll
34.883　样式 table
34.925　样式 td,th
34.1061　样式 th
34.1090　样式 a
34.1119　样式 blockquote
35.315　标记 body
```

## hub-window.html

`核心/OS/Client/Desktop/ui/hub-window.html`

产品与共享层 · 原登记消费 box.topbar-glass

```text
20.5　样式 html,body
21.5　样式 body.has-space-background
22.5　样式 #view-content
23.5　样式 #view-content #hub-view
26.1　标记 body
27.3　标记 button#dock-hub　中枢 · button
28.3　标记 main#view-content
```

## hub-window.mjs

`核心/OS/Client/Desktop/ui/hub-window.mjs`

产品与共享层 · 原清单未列入

```text
18.16　创建或交互 document.getElementById　id
19.13　动态状态 el.hidden　false
20.5　动态状态 document.body.dataset.view　id
39.1　创建或交互 window.addEventListener　'beforeunload'
```

## image-crop.css

`核心/OS/Client/Desktop/ui/image-crop.css`

产品与共享层 · 原清单未列入

```text
12.1　样式 .image-crop .slider-field
13.1　样式 .image-crop .slider-field input[type=range]
14.1　样式 .image-crop .slider-field output
15.1　样式 .image-crop input[type=range]
16.1　样式 .image-crop input[type=range]::-webkit-slider-runnable-track
17.1　样式 .image-crop input[type=range]::-webkit-slider-thumb
18.1　样式 .image-crop input[type=range]:hover::-webkit-slider-thumb,.image-crop input[type=range]:focus-visible::-webkit-slider-thumb
19.1　样式 .image-crop input[type=range]:focus
20.1　样式 .image-crop input[type=range]
21.1　样式 dialog.image-crop
22.1　样式 dialog.image-crop::backdrop
23.1　样式 dialog.image-crop h2
24.1　样式 dialog.image-crop p
25.1　样式 dialog.image-crop .crop-stage
26.1　样式 dialog.image-crop .crop-stage.dragging
27.1　样式 dialog.image-crop .crop-stage canvas
28.1　样式 dialog.image-crop .crop-stage.round
30.1　样式 dialog.image-crop .crop-stage.round::after
31.1　样式 dialog.image-crop.round
32.1　样式 dialog.image-crop .crop-body
33.1　样式 dialog.image-crop .crop-body .crop-stage
34.1　样式 dialog.image-crop .crop-body .crop-stage.round
35.1　样式 dialog.image-crop .crop-stage canvas
36.1　样式 dialog.image-crop .crop-previews
37.1　样式 dialog.image-crop .crop-preview
38.1　样式 dialog.image-crop .crop-preview canvas
39.1　样式 dialog.image-crop .crop-preview.ring canvas
40.1　样式 dialog.image-crop .crop-preview figcaption
41.1　样式 dialog.image-crop .slider-field
42.1　样式 dialog.image-crop .crop-actions
43.1　样式 dialog.image-crop button
44.1　样式 dialog.image-crop button:not(.quiet)
45.1　条件或定义 @media(max-width:520px),(max-height:440px)
46.2　样式 dialog.image-crop,dialog.image-crop.round
47.2　样式 dialog.image-crop h2
48.2　样式 dialog.image-crop p
49.2　样式 dialog.image-crop .crop-stage
50.2　样式 dialog.image-crop .crop-body
51.2　样式 dialog.image-crop .crop-body .crop-stage.round
52.2　样式 dialog.image-crop .crop-previews
53.2　样式 dialog.image-crop .crop-preview
54.2　样式 dialog.image-crop .crop-preview canvas
55.2　样式 dialog.image-crop .slider-field
56.2　样式 dialog.image-crop .crop-actions
57.2　样式 dialog.image-crop button
```

## image-gallery.css

`核心/OS/Client/Desktop/ui/image-gallery.css`

产品与共享层 · 原登记消费 token.glass

```text
14.1　样式 .image-album
15.1　样式 .image-album[hidden]
16.1　样式 .al-head
17.1　样式 .al-title
18.1　样式 .al-title b
19.1　样式 .al-title small
20.1　样式 .al-icon
21.1　样式 .al-icon:is(:hover,:focus-visible)
22.1　样式 .al-icon:active
23.1　样式 .al-icon[hidden]
24.1　样式 .al-icon svg
25.1　样式 .al-back
26.1　样式 .al-scroll
27.1　样式 .al-grid
28.1　样式 .al-grid .glide
28.17　变量 --glide-radius　var(--ui-radius-menu,7px)
29.1　样式 .al-tile
30.1　样式 .al-art
31.1　样式 .al-art img
32.1　样式 .al-tile.loaded .al-art img[src]
33.1　样式 .al-image:hover .al-art img
34.1　样式 .al-tile.unavailable .al-art::after
35.1　样式 .al-tile.dragging
36.1　样式 .al-image[aria-selected=true] .al-art
37.1　样式 .al-check
38.1　样式 .al-check svg
39.1　样式 :is(.al-image:hover,.al-image:focus-visible,.image-album.selecting .al-image) .al-check
40.1　样式 .al-image[aria-selected=true] .al-check
41.1　样式 .al-folder .al-art img
42.1　样式 .al-folder-mark
43.1　样式 .al-folder-mark svg
44.1　样式 .al-folder[data-drop=true] .al-art
45.1　样式 .al-label
46.1　样式 .al-label b
47.1　样式 .al-label small
48.1　样式 .al-name
49.1　样式 .al-empty
50.1　样式 .al-empty[hidden]
51.1　样式 .al-more
52.1　样式 .al-more[hidden]
53.1　样式 .al-select
54.1　样式 .al-select[hidden]
55.1　样式 .al-select>span
56.1　样式 .al-act
57.1　样式 .al-act:hover
58.1　样式 .al-act[data-act=quote]
59.1　样式 .al-act[data-act=quote]:hover
60.1　样式 .al-select .al-icon
61.1　条件或定义 @keyframes al-rise
61.20　样式 from
61.51　样式 to
62.1　样式 .al-menu
63.1　样式 .al-menu[hidden]
64.1　样式 .al-menu .glide
64.17　变量 --glide-radius　var(--ui-radius-control,5px)
65.1　样式 .al-mi
66.1　样式 .al-tile:focus-visible
69.1　样式 .image-viewer
69.345　样式 .image-viewer[open]
69.457　样式 .image-viewer::backdrop
69.528　样式 .image-viewer-head,.image-viewer-foot
69.663　样式 .image-viewer-head>div
69.726　样式 .image-viewer-head strong
69.825　样式 .image-viewer-head small,.image-viewer-foot span
69.917　样式 .image-viewer-spacer
69.945　样式 .image-viewport
69.1200　样式 .image-viewport.dragging
69.1241　样式 .image-viewport>img
69.1388　样式 .image-viewport>img:not([src])
69.1432　样式 .image-viewport>p
69.1565　样式 .image-viewport>p:empty
69.1602　样式 .image-viewer button:disabled
69.1658　样式 .image-viewer-foot
69.1685　样式 .image-viewer-foot .quiet
69.1726　样式 .attachment-preview
69.1907　样式 .attachment-preview:disabled
69.1961　样式 .attachment-labels
69.2013　样式 .composer-attachment .attachment-preview .attachment-icon
69.2195　样式 .attachment-icon img
69.2269　样式 .attachment-icon.has-thumbnail img
69.2318　样式 .attachment-icon.has-thumbnail:before,.attachment-icon.has-thumbnail:after
69.2406　样式 .composer-attachment .attachment-name
69.2460　样式 .composer-attachment .attachment-meta
69.2513　样式 .composer-attachment
69.2579　样式 .composer-attachment[data-kind=image]
69.2666　样式 #composer-attachments
69.2739　样式 #composer-attachments[aria-busy=true]:after
69.2872　样式 .attachment-card[data-kind=image]
69.2948　样式 .attachment-card[data-kind=image]:hover
70.1　条件或定义 @keyframes gallery-enter
70.26　样式 from
70.78　样式 to
71.1　条件或定义 @media(max-width:680px)
71.25　样式 .image-viewer
71.131　样式 .image-viewer-head,.image-viewer-foot
71.210　样式 .image-viewer-foot .image-viewer-spacer
71.263　样式 .image-viewer-head .quiet,.image-viewer-foot .quiet
71.346　样式 .image-viewer-head strong
72.1　条件或定义 @media(max-height:560px)
72.26　样式 .image-viewer-head,.image-viewer-foot
72.99　样式 #composer-attachments
73.1　条件或定义 @media(prefers-reduced-motion:reduce)
73.39　样式 .al-art,.al-art img,.al-check,.al-select,.image-viewer
74.1　样式 body.reduce-motion :is(.al-art,.al-art img,.al-check,.al-select,.image-viewer)
76.1　样式 body #composer .composer-attachment .attachment-preview
76.128　样式 body #composer .composer-attachment .attachment-remove
76.230　样式 body #composer #composer-attachments
76.302　样式 body #composer .composer-attachment
76.378　样式 body #composer .composer-attachment .attachment-labels
76.468　样式 body #composer .composer-attachment .attachment-name
76.595　样式 body #composer .composer-attachment .attachment-icon
76.686　样式 body #composer .composer-attachment .attachment-meta
78.1　样式 body #composer .composer-attachment
78.101　样式 body #composer .composer-attachment .attachment-icon.has-thumbnail::before,body #composer .composer-attachment .attachment-icon.has-thumbnail::after
78.263　样式 body #composer .composer-attachment .attachment-icon
81.1　样式 .cm-pop
82.1　样式 .cm-pop[hidden]
83.1　样式 .cm-pop .glide
83.16　变量 --glide-radius　var(--ui-radius-control,5px)
84.1　样式 .cm-pick
85.1　样式 .cm-pick[aria-selected]
86.1　样式 .cm-pick[aria-selected=true]
87.1　样式 .cm-pick:focus-visible
88.1　样式 .cm-face
89.1　样式 .cm-face img
90.1　样式 .cm-face[data-kind=file]::before
91.1　样式 .cm-text
92.1　样式 .cm-text b
93.1　样式 .cm-text small
95.1　样式 body.reduce-motion .image-album
96.1　条件或定义 @media(prefers-reduced-motion:reduce)
96.39　样式 .image-album
```

## image-gallery.mjs

`核心/OS/Client/Desktop/ui/image-gallery.mjs`

产品与共享层 · 原登记消费 token.motion、motion.hover-glide · 直接引用 app.mjs

```text
17.10　标记 svg
17.54　标记 path
18.14　标记 svg
18.58　标记 path
18.176　标记 path
19.8　标记 svg
19.52　标记 path
20.9　标记 svg
20.53　标记 path
21.9　标记 svg
21.53　标记 path
32.35　创建或交互 document.createElement　tag
32.70　动态状态 n.className　cls
33.45　创建或交互 el　'button'
33.78　创建或交互 b.setAttribute　'aria-label'
33.127　动态状态 b.innerHTML　icon
40.14　创建或交互 el　'aside'
40.40　动态状态 panel.id　'image-album'
40.63　动态状态 panel.hidden　true
40.81　创建或交互 panel.setAttribute　'aria-label'
41.2　动态状态 panel.innerHTML　 <header class="al-head"><button type="button" class="al-icon al-back" aria-label="返回相册" title="返回相册" hidden>${ICON.back}</butt…
41.19　标记 header.al-head
41.43　标记 button.al-icon.al-back　返回相册 · 返回相册 · button
41.148　标记 div.al-title
41.170　标记 b
41.179　标记 small
42.2　标记 button.al-icon.al-new　新建文件夹 · 新建文件夹 · button
42.107　标记 button.al-icon.al-exit　关闭相册 · 关闭相册 · button
43.2　标记 div.al-scroll.soft-scroll
43.37　标记 div.al-grid　list · 图片
43.92　标记 p.al-empty
43.123　标记 button.al-more　button
44.2　标记 footer.al-select
44.35　标记 span
44.48　标记 button.al-act　button
44.113　标记 button.al-act　button
44.178　标记 button.al-icon.al-clear　取消选择 · 取消选择 · button
46.13　创建或交互 el　'div'
46.42　动态状态 menu.hidden　true
46.59　创建或交互 menu.setAttribute　'role'
46.92　创建或交互 menu.setAttribute　'aria-label'
47.13　创建或交互 panel.querySelector　s
54.202　创建或交互 node.classList.add　'loaded'
55.55　创建或交互 node.querySelector　'img'
55.144　创建或交互 node.classList.add　'loaded'
55.200　创建或交互 node.classList.add　'unavailable'
55.269　创建或交互 node.classList.add　'unavailable'
64.3　动态状态 panel.inert　!open
65.11　动态状态 panel.hidden　false
68.4　创建或交互 body.style.setProperty　'--al-width'
68.54　创建或交互 body.classList.add　'al-geom'
68.84　动态状态 panel.hidden　false
68.103　创建或交互 body.style.setProperty　'--al-push'
70.9　创建或交互 body.style.setProperty　'--al-push'
71.3　创建或交互 body.classList.toggle　'album-open'
74.38　创建或交互 body.classList.remove　'al-geom'
74.71　动态状态 panel.hidden　true
77.2　创建或交互 addEventListener　'resize'
77.78　创建或交互 body.style.setProperty　'--al-width'
77.128　创建或交互 body.style.setProperty　'--al-push'
78.39　创建或交互 document.getElementById　'add-attachment'
79.2　动态状态 q('.al-exit').onclick　closeAlbum
80.2　创建或交互 document.addEventListener　'workspace-view-change'
81.2　创建或交互 panel.addEventListener　'keydown'
88.11　创建或交互 el　'div'
88.41　动态状态 n.tabIndex　0
88.54　创建或交互 n.setAttribute　'role'
88.88　动态状态 n.dataset.folder　f.id
88.121　动态状态 n.dataset.cover　f.cover
89.13　创建或交互 el　'span'
89.44　创建或交互 el　'img'
89.55　创建或交互 art.insertAdjacentHTML　'beforeend'
89.91　标记 span.al-folder-mark
89.145　创建或交互 art.querySelector　'img'
89.177　创建或交互 art.querySelector　'img'
90.15　创建或交互 el　'span'
90.50　创建或交互 el　'b'
90.68　创建或交互 el　'small'
91.3　动态状态 n.onclick　()=>enter(f.id)
91.29　动态状态 n.onkeydown　e=>{if(e.key==='Enter'){e.preventDefault();enter(f.id);}else if(e.key==='F2'){e.preventDefault();rename(n,f);}else walk(e);}
92.3　动态状态 n.oncontextmenu　e=>{e.preventDefault();openMenu(e.clientX,e.clientY,[['引用整个文件夹',()=>quoteFolder(f),'quote'],['打开',()=>enter(f.id),'folder'],['重…
94.3　动态状态 n.ondragover　e=>{if(e.dataTransfer.types.includes('application/x-aieyra-images')){e.preventDefault();n.dataset.drop='true';}}
94.104　动态状态 n.dataset.drop　'true'
95.3　动态状态 n.ondragleave　()=>{delete n.dataset.drop;}
96.3　动态状态 n.ondrop　e=>{e.preventDefault();delete n.dataset.drop;const ids=parseDraggedImageIds(e.dataTransfer?.getData('application/x-aieyra-image…
97.15　创建或交互 n.classList.add　'loaded'
100.11　创建或交互 el　'div'
100.40　动态状态 n.tabIndex　0
100.53　创建或交互 n.setAttribute　'role'
100.87　动态状态 n.dataset.id　item.id
101.13　创建或交互 el　'span'
101.37　创建或交互 el　'img'
102.53　动态状态 mark.tabIndex　-1
102.70　动态状态 mark.onclick　e=>{e.stopPropagation();toggle(item.id);}
104.3　动态状态 n.onclick　e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||selected.size){toggle(item.id);return;}void show(records,records.findIndex(x=>x.id===i…
105.3　动态状态 n.onkeydown　e=>{if(e.key==='Enter'){e.preventDefault();void show(records,records.findIndex(x=>x.id===item.id));}else if(e.key===' '){e.prev…
106.3　动态状态 n.oncontextmenu　e=>{e.preventDefault(); const group=selected.has(item.id)&&selected.size>1?records.filter(x=>selected.has(x.id)):[item],many=gr…
113.3　动态状态 n.ondragstart　e=>{const ids=selected.has(item.id)?[...selected]:[item.id];e.dataTransfer.setData('application/x-aieyra-images',JSON.stringify…
113.191　创建或交互 n.classList.add　'dragging'
114.3　动态状态 n.ondragend　()=>n.classList.remove('dragging')
114.19　创建或交互 n.classList.remove　'dragging'
118.19　创建或交互 grid.querySelectorAll　'.al-tile'
122.18　创建或交互 grid.querySelectorAll　'.al-image'
122.53　创建或交互 n.setAttribute　'aria-selected'
123.29　动态状态 bar.hidden　!selected.size
123.55　创建或交互 bar.querySelector　'span'
123.118　创建或交互 panel.classList.toggle　'selecting'
127.42　动态状态 q('.al-back').hidden　!folder
127.184　动态状态 q('.al-new').hidden　!!folder
148.5　创建或交互 grid.replaceChildren　...(folder?[]:folders.map(folderTile))
149.12　创建或交互 grid.querySelector　 [data-id="${CSS.escape(key)}"],[data-folder="${CSS.escape(key)}"]
153.4　动态状态 q('.al-empty').hidden　!!(r.total||(!folder&&folders.length))
153.125　动态状态 q('.al-more').hidden　next===null
156.119　创建或交互 grid.querySelector　'.al-tile'
158.2　动态状态 q('.al-back').onclick　()=>enter('')
158.38　动态状态 q('.al-more').onclick　()=>refresh({append:true})
159.2　动态状态 q('.al-back').ondragover　e=>{if(e.dataTransfer.types.includes('application/x-aieyra-images'))e.preventDefault();}
160.2　动态状态 q('.al-back').ondrop　e=>{e.preventDefault();const ids=parseDraggedImageIds(e.dataTransfer?.getData('application/x-aieyra-images'));if(ids.length)voi…
180.15　创建或交互 tile.querySelector　'.al-label b'
180.55　创建或交互 el　'input'
180.137　创建或交互 input.setAttribute　'aria-label'
183.3　动态状态 input.onkeydown　e=>{if(e.isComposing)return;e.stopPropagation();if(e.key==='Enter'){e.preventDefault();void finish(true);}else if(e.key==='Esca…
184.3　动态状态 input.onblur　()=>void finish(true)
184.38　动态状态 input.onclick　e=>e.stopPropagation()
189.81　创建或交互 grid.querySelector　 [data-folder="${CSS.escape(f.id)}"]
191.2　动态状态 q('.al-new').onclick　()=>void newFolder()
192.2　动态状态 q('.al-clear').onclick　()=>{selected.clear();paintSelection();}
193.2　动态状态 panel.querySelector('[data-act=quote]').onclick　()=>void quote(records.filter(x=>selected.has(x.id)))
193.2　创建或交互 panel.querySelector　'[data-act=quote]'
194.2　动态状态 panel.querySelector('[data-act=move]').onclick　e=>{const ids=[...selected],r=e.currentTarget.getBoundingClientRect(); openMenu(r.left,r.top,[...folders.filter(f=>f.id!==folde…
194.2　创建或交互 panel.querySelector　'[data-act=move]'
201.3　动态状态 menu.hidden　true
207.3　创建或交互 menu.replaceChildren　...items.map(([label,fn,icon])=>{ const kind=icon==='delete'?'danger':['move','out','add'].includes(icon)?'sub':''; const b=el(…
209.12　创建或交互 el　'button'
210.20　创建或交互 b.setAttribute　'role'
211.4　动态状态 b.onclick　()=>{closeMenu(true);void Promise.resolve().then(fn).catch(report);}
213.3　动态状态 menu.hidden　false
216.107　创建或交互 menu.querySelector　'.al-mi'
218.31　创建或交互 menu.querySelectorAll　'.al-mi'
219.2　创建或交互 menu.addEventListener　'keydown'
220.2　创建或交互 addEventListener　'resize'
221.2　创建或交互 document.addEventListener　'pointerdown'
222.2　创建或交互 addEventListener　'blur'
225.17　创建或交互 document.getElementById　'composer'
226.2　创建或交互 composer?.addEventListener　'dragover'
227.2　创建或交互 composer?.addEventListener　'drop'
229.2　创建或交互 document.addEventListener　'eyra-attachment'
230.2　创建或交互 addEventListener　'beforeunload'
```

## image-viewer.mjs

`核心/OS/Client/Desktop/ui/image-viewer.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon · 直接引用 chat-attachment-viewer.mjs、conversation.mjs、image-gallery.mjs

```text
11.56　创建或交互 document.createElement　'button'
11.105　动态状态 b.className　className
11.146　动态状态 b.onclick　action
13.14　创建或交互 document.getElementById　id
14.138　动态状态 $(id).disabled　actionBusy||!dimensions
14.177　创建或交互 viewer.setAttribute　'aria-busy'
16.15　创建或交互 document.createElement　'dialog'
16.48　动态状态 viewer.id　'image-viewer'
16.73　动态状态 viewer.className　'image-viewer'
17.2　动态状态 viewer.innerHTML　'<header class="image-viewer-head"><div><strong id="image-viewer-title"></strong><small id="image-viewer-meta"></small></div><b…
17.20　标记 header.image-viewer-head
17.54　标记 div
17.59　标记 strong#image-viewer-title
17.100　标记 small#image-viewer-meta
17.144　标记 button#image-viewer-edit.quiet　button
17.216　标记 button#image-viewer-add.quiet　button
17.285　标记 button#image-viewer-reveal.quiet　在文件夹中显示 · button
17.373　标记 button#image-viewer-close.quiet.ui-icon-button　关闭图片查看器 · button
17.469　标记 svg
17.513　标记 path
17.569　标记 div#image-viewport.image-viewport　图片，滚轮缩放，拖动平移
17.656　标记 img#image-full
17.702　标记 p#image-viewer-status　status
17.754　标记 footer.image-viewer-foot
17.788　标记 button#image-previous.quiet　上一张图片 · button
17.873　标记 span#image-position
17.906　标记 button#image-next.quiet　下一张图片 · button
17.987　标记 span.image-viewer-spacer
17.1028　标记 button#image-zoom-out.quiet　缩小 · button
17.1110　标记 span#image-zoom
17.1160　标记 button#image-zoom-in.quiet　放大 · button
17.1241　标记 button#image-fit.quiet　button
17.1303　标记 button#image-original.quiet　button
18.2　动态状态 viewer.dataset.contentSchema　'aieyra.content.image/1'
20.23　动态状态 full.style.transform　 translate(${dx}px,${dy}px) scale(${scale})
23.60　动态状态 viewer.dataset.viewToken　String(++viewRequest)
23.150　动态状态 full.style.transform　''
23.210　创建或交互 viewport.classList.remove　'dragging'
24.274　创建或交互 viewer.querySelector　'.image-viewer-head'
24.343　创建或交互 viewer.querySelector　'.image-viewer-foot'
24.388　创建或交互 viewer.showModal
25.74　动态状态 viewer.dataset.viewToken　String(own)
25.397　动态状态 $('image-previous').disabled　position===0
25.439　动态状态 $('image-next').disabled　position===viewed.length-1
25.491　动态状态 $('image-viewer-add').hidden　!attachItems||!!item.image&&!item.id&&!item.asset
25.570　动态状态 $('image-viewer-reveal').hidden　!item.id
25.611　动态状态 $('image-viewer-edit').hidden　!editImage||$('image-viewer-add').hidden
28.106　创建或交互 button　'重试'
30.2　动态状态 $('image-viewer-close').onclick　closeViewer
30.46　创建或交互 viewer.addEventListener　'cancel'
32.2　动态状态 $('image-previous').onclick　()=>next(-1)
32.43　动态状态 $('image-next').onclick　()=>next(1)
32.79　动态状态 $('image-zoom-in').onclick　()=>zoom(1.25)
32.121　动态状态 $('image-zoom-out').onclick　()=>zoom(.8)
32.162　动态状态 $('image-fit').onclick　fit
33.2　动态状态 $('image-original').onclick　()=>{if(!dimensions)return;const rect=full.getBoundingClientRect();scale=Math.max(.15,Math.min(12,dimensions.width/(rect.width/…
34.2　动态状态 $('image-viewer-edit').onclick　action(item=>editImage?.(item))
35.2　动态状态 $('image-viewer-add').onclick　action(item=>attachItems([item]))
35.66　动态状态 $('image-viewer-reveal').onclick　action(item=>reveal?.(item))
36.2　创建或交互 viewer.addEventListener　'keydown'
37.2　创建或交互 viewport.addEventListener　'wheel'
37.107　动态状态 viewport.ondblclick　fit
38.2　动态状态 viewport.onpointerdown　e=>{if(e.button!==0||!dimensions)return;drag={x:e.clientX,y:e.clientY,dx,dy};viewport.setPointerCapture(e.pointerId);viewport.c…
38.142　创建或交互 viewport.classList.add　'dragging'
39.2　动态状态 viewport.onpointermove　e=>{if(!drag)return;dx=drag.dx+e.clientX-drag.x;dy=drag.dy+e.clientY-drag.y;transform();}
40.31　创建或交互 viewport.classList.remove　'dragging'
40.71　动态状态 viewport.onpointerup　endDrag
40.100　动态状态 viewport.onpointercancel　endDrag
40.133　动态状态 viewport.onlostpointercapture　endDrag
```

## index.html

`核心/OS/Client/Desktop/ui/index.html`

产品与共享层 · 原登记消费 ctrl.capsule-button、ctrl.round-icon、box.topbar-glass

```text
64.3　标记 body
66.5　标记 header#status-anchor.titlebar.topbar
67.7　标记 div.brand
68.9　标记 span.brand-copy
69.11　标记 span#brand-title.brand-title
69.62　标记 b
70.11　标记 span.brand-state-slot
70.42　标记 span#brand-model
70.79　标记 span#brand-status
73.5　标记 nav#desktop-dock　桌面导航
75.7　标记 button#dock-home.quiet　OS 首页 · OS 首页 · button
75.111　标记 span.dock-label
79.7　标记 button#dock-code.quiet　Code · Code · button
84.7　标记 button#dock-workspace.quiet　Workspace · Workspace · button
89.7　标记 span#browser-slot
89.31　标记 button#browser-bubble.quiet　浏览器 · 浏览器 · button
89.169　标记 span.dock-label
93.7　标记 button#dock-hub.quiet　中枢 · 中枢 · button
93.151　标记 svg
93.318　标记 rect
93.367　标记 path
93.402　标记 rect
93.452　标记 rect
96.7　标记 button#dock-link.quiet　Aieyra Link · Aieyra Link · button
98.7　标记 span#api-slot
98.27　标记 button#api-bubble.quiet　设置 · 设置 · button
98.153　标记 span.dock-label
99.7　标记 span#route-title
100.7　标记 span#dock-situation.dock-situation　status
102.7　标记 span#window-drag-region
103.7　标记 div#session-indicators.session-indicators　当前会话
105.9　标记 span.model-slot
105.34　标记 button#model-display.topbar-icon.model-readout　切换当前会话模型 · button
105.154　标记 svg
105.198　标记 path.model-orbit
105.304　标记 span#model-name
106.9　标记 button#usage-anchor.topbar-icon.usage-readout　当前会话用量 · button
106.103　标记 svg
106.147　标记 path.usage-meter
106.209　标记 span#usage-total.usage-total
106.259　标记 span#usage-current.usage-current
106.313　标记 span.status-readout
106.349　标记 span#input-count
106.379　标记 span#output-count
106.410　标记 span#cache-count
106.440　标记 span#compression-count
108.7　标记 div#system-slot
108.36　标记 button#system-bubble.topbar-icon　系统信息 · 系统信息
108.167　标记 svg
108.211　标记 path
108.313　标记 path
109.9　标记 div#system-alert-preview
110.11　标记 span#system-alert-text　status
111.11　标记 button#system-alert-details.quiet　button
112.11　标记 button#system-alert-close.quiet.ui-icon-button　收起提示 · 收起提示 · button
114.9　标记 div#system-popover　region · 系统信息
116.7　标记 nav#settings-extension-actions　设置窗口
116.69　标记 span#settings-extension-position
116.119　标记 button#settings-extension-placement　button
116.186　标记 button#settings-extension-home　button
117.7　标记 button#account-status.account-status　Aieyra 账号 · button
117.102　标记 span.account-status-avatar
119.7　标记 nav.window-controls　窗口
120.7　标记 button#minimize-window　最小化 · button
120.67　标记 svg
120.111　标记 path
121.7　标记 button#maximize-window　最大化 · button
121.67　标记 svg
121.111　标记 rect
122.7　标记 button#close-window　关闭 · button
122.63　标记 svg
122.107　标记 path
125.5　标记 nav#task-tabs　tablist · Eyra 与分裂任务
126.5　标记 section#startup　status · Eyra 启动
127.7　标记 svg.startup-halo
127.74　标记 circle.startup-ripple
127.131　标记 circle.startup-edge
128.7　标记 h1
128.26　标记 p#startup-copy
129.7　标记 button#startup-skip.quiet
130.7　标记 p#startup-error
130.40　标记 div#startup-actions
130.73　标记 button#startup-retry.quiet
130.127　标记 button#startup-settings.quiet
132.5　标记 nav#os-tasks　正在运行的系统程序
133.5　标记 section#os-home　OS 首页
136.5　标记 section#code-module-view　Code
138.7　标记 div.canvas-surface.code-viewport　region · 项目地图 · 只读
139.9　标记 div.code-world
141.7　标记 div.code-notice　status
142.7　标记 div.code-nav　group · Code 背景
147.5　标记 section#workspace-module-view　Workspace
148.7　标记 div.canvas-surface.workspace-viewport　group · 无限画布
150.9　标记 div.workspace-world
151.9　标记 div.workspace-overlay
155.5　标记 section#view-surface　当前页面
155.57　标记 header#view-heading
155.90　标记 button#home-button　button
155.140　标记 h1#view-title
155.174　标记 div#view-content
156.5　标记 main#screen　与 Eyra 相处的画布
157.7　标记 div#conversation　当前实时对话
158.9　标记 div#conversation-content　聊天记录
159.9　标记 section#emergence　Eyra 当前状态
160.11　标记 div#live-actions　最近动作
161.11　标记 div.presence-header
162.11　标记 button#eyra-trigger　单击收放对话，双击查看历史 · 单击收放对话，双击查看历史 · button
164.11　标记 button#strip-hide　收起右侧的思考与正文 · 收起右侧的思考与正文 · button
164.99　标记 svg
164.143　标记 path.strip-hide-icon
164.208　标记 path.strip-show-icon
165.11　标记 span#presence-label
166.11　标记 div#live-current　当前动作
167.11　标记 div#presence-glyphs
169.11　标记 section#thought-stream.thought-stream
169.70　标记 p#thought
170.11　标记 section#answer-stage
170.45　标记 div.presence-identity
170.76　标记 span#eyra-name.chat-name
170.126　标记 span#eyra-work-status.presence-work-status
170.203　标记 div#live-body-history　本轮过程正文
170.257　标记 div#voice　Eyra 的回复
170.301　标记 div#voice-artifacts.chat-artifacts　这一轮做出的文件
170.385　标记 button#live-details.quiet.inline-document
171.11　标记 div#voice-tabs.voice-tabs
172.11　标记 div#presence-caption　status
173.11　标记 div
175.9　标记 div#task-plan　任务进度
177.7　标记 section#stage.team-exec　工作预览
178.7　标记 section#work　本轮命令输出
178.53　标记 section#live-terminal　当前命令终端
178.108　标记 header
178.116　标记 span#terminal-label
178.153　标记 span#terminal-status
178.203　标记 div#terminal-content　命令输入与输出
180.5　标记 aside#notice　status
181.5　标记 nav#activity-orbits　计划与协同
181.50　标记 div#dynamic-menu
182.5　标记 nav#status-rail　状态栏
183.7　标记 div#plan-orb.rail-orb
184.9　标记 button#plan-bubble.plan-ball　当前计划 · button
185.11　标记 svg.plan-ring
185.73　标记 circle.plan-track
185.124　标记 circle.plan-arc
186.11　标记 svg.plan-glyph
186.74　标记 path.l1
186.103　标记 path.l2
186.133　标记 path.l3
186.163　标记 circle
186.195　标记 circle
186.228　标记 circle
187.11　标记 span.plan-sparks
187.56　标记 i
187.63　标记 i
187.70　标记 i
187.77　标记 i
187.84　标记 i
187.91　标记 i
189.9　标记 div.plan-pill
189.32　标记 span#plan-current.plan-track-text
189.87　标记 small#plan-count
191.7　标记 div#diary-orb.diary-orb
192.9　标记 button#diary-ball.diary-ball　Eyra 给你看的日记 · button
193.11　标记 svg.diary-glyph
193.75　标记 path
193.134　标记 path
193.172　标记 path
194.11　标记 span.diary-motes
194.56　标记 i
194.63　标记 i
194.70　标记 i
194.77　标记 i
194.84　标记 i
194.91　标记 i
194.98　标记 i
194.105　标记 i
196.9　标记 div.diary-pill
196.33　标记 small
196.56　标记 span#diary-current
199.5　标记 section#plan-pop　完整计划
199.53　标记 div#plan-pop-content
200.5　标记 section#diary-pop　dialog · Eyra 的日记
201.7　标记 header.diary-head
201.34　标记 small#diary-pop-meta
201.69　标记 h2#diary-pop-title
201.99　标记 button#diary-pop-close.ui-icon-button　看完了，收起日记 · 看完了 · button
201.199　标记 svg
201.243　标记 path
202.7　标记 article#diary-pop-body.diary-body
204.5　标记 footer#bottom-bar.bottom-bar　输入区域
205.5　标记 div#input-dock
206.5　标记 section#composer.composer　group · 写下你的消息
216.5　标记 section#plan-view.workspace-page　当前计划
216.77　标记 div#plan-content
218.5　标记 section#browser-view.workspace-page　浏览器
219.7　标记 div#browser-error　status
220.7　标记 section#browser-empty　浏览器窗口
221.9　标记 h2#browser-detached
222.9　标记 div.browser-empty-actions
222.44　标记 button#browser-placement　button
222.109　标记 button#browser-retry　button
223.9　标记 nav#browser-groups　浏览器会话
224.17　标记 div#browser-surface　原生浏览器页面
228.5　标记 section#control-view.embedded-panel　Link
228.80　标记 header.plugin-view-header
228.115　标记 span#control-status　status
228.162　标记 button#control-retry.quiet　button
228.239　标记 small#control-error　status
228.287　标记 div#control-surface　Aieyra Control 原生页面
229.5　标记 section#link-view.embedded-panel　Link 跨设备协同
229.83　标记 div.link-connection
229.112　标记 span#link-status　status
229.156　标记 small#link-error　status
229.214　标记 p#link-quiet　status
229.257　标记 div#link-details
231.5　标记 section#settings-view.embedded-panel　设置
231.79　标记 div#settings-surface　设置编辑器
233.5　标记 section#conversation-view.embedded-panel.conversation-page　智能体会话
233.104　标记 div#conversation-surface.conversation-surface
235.5　标记 section#panel.panel.workspace-page
241.7　标记 div.panel-heading
242.9　标记 h2#panel-title
243.9　标记 button#close-panel.quiet.icon-button　关闭历史
243.78　标记 svg
243.122　标记 path
245.7　标记 div#panel-content
247.5　标记 dialog#onboarding
248.7　标记 div.onboard-header
248.35　标记 h1
248.52　标记 nav.settings-tabs　设置分类
248.97　标记 button#profile-tab
248.144　标记 svg
248.188　标记 circle
248.222　标记 path
248.279　标记 span
248.303　标记 button#appearance-tab
248.353　标记 svg
248.397　标记 path
248.455　标记 span
248.479　标记 button#aieyra-tab
248.525　标记 svg
248.569　标记 circle
248.600　标记 circle
248.637　标记 span
248.669　标记 button#providers-tab
248.718　标记 svg
248.762　标记 path
248.810　标记 path
248.874　标记 span
248.899　标记 button#connection-tab
248.948　标记 svg
248.992　标记 path
248.1066　标记 span
248.1092　标记 button#requests-tab
248.1140　标记 svg
248.1184　标记 path
248.1278　标记 span
248.1304　标记 button#prompts-tab
248.1351　标记 svg
248.1395　标记 path
248.1463　标记 span
248.1488　标记 button#updates-tab
248.1535　标记 svg
248.1579　标记 path
248.1647　标记 span
248.1677　标记 button#close-onboarding.quiet.icon-button　关闭设置
248.1751　标记 svg
248.1795　标记 path
249.7　标记 div#settings-body
250.7　标记 p#settings-extension-status　status
251.7　标记 section#profile-settings
252.9　标记 header.settings-head
252.39　标记 h2
253.11　标记 div.settings-actions.profile-actions
253.57　标记 span#profile-status　status
253.104　标记 button#save-profile　button
255.9　标记 div.settings-area.profile-pair
256.11　标记 div.profile-card.user-profile
257.13　标记 span#avatar-user.avatar-slot　img · 你的头像
257.85　标记 img#avatar-user-img
257.125　标记 span#avatar-user-initial.avatar-initial
258.13　标记 div.identity-controls
259.15　标记 input#display-name　用户名字
260.15　标记 div#user-ring-colors.identity-palette　group · 用户头像框颜色
261.15　标记 button#avatar-user-source.media-source　button
264.11　标记 div.profile-card.eyra
265.13　标记 span#avatar-eyra.avatar-slot　img · Eyra 的头像
265.89　标记 img#avatar-eyra-img
265.129　标记 span#avatar-eyra-initial.avatar-initial
266.13　标记 div.identity-controls
267.15　标记 input#eyra-display-name　Eyra的名字
268.15　标记 div#eyra-ring-colors.identity-palette　group · Eyra 内环颜色
269.15　标记 button#avatar-eyra-source.media-source　button
272.11　标记 div#role-settings
274.9　标记 div.background-area
275.11　标记 div.area-head
276.13　标记 h3
278.11　标记 div.background-grid
279.13　标记 div.background-source
280.15　标记 div#background-preview.background-preview
```

## index.html

`核心/OS/Client/Desktop/ui/index.html`

产品与共享层 · 原登记消费 ctrl.capsule-button、ctrl.round-icon、box.topbar-glass

```text
280.89　标记 span.bg-image
280.119　标记 span.bg-veil
280.148　标记 span.bg-chat
280.182　标记 span.bg-ball
280.230　标记 span.bg-empty
281.15　标记 div.background-tools
282.17　标记 div.background-actions　group · 背景来源
283.19　标记 button#background-choose.quiet　button
284.19　标记 button#background-custom.quiet　button
285.19　标记 button#background-random.quiet　button
286.19　标记 button#background-clear.quiet　button
288.17　标记 span#background-random-time
291.13　标记 div.background-controls
292.15　标记 label.slider-field
292.43　标记 span
292.60　标记 input#background-blur　range
292.129　标记 output#background-blur-value
293.15　标记 label.slider-field
293.43　标记 span
293.60　标记 input#background-opacity　range
293.133　标记 output#background-opacity-value
294.15　标记 label.slider-field
294.43　标记 span
294.60　标记 input#chat-blur　range
294.123　标记 output#chat-blur-value
295.15　标记 label.slider-field
295.43　标记 span
295.60　标记 input#chat-opacity　range
295.127　标记 output#chat-opacity-value
300.7　标记 section#appearance-settings
301.9　标记 header.settings-head
301.39　标记 h2
301.50　标记 nav#look-tabs.look-tabs.ui-tabs　tablist · 外观分类
302.9　标记 div#look-stage.look-stage　实景预览
303.9　标记 div#look-fields
304.9　标记 div.settings-actions.appearance-actions
304.58　标记 span#look-status　status
304.102　标记 button#look-theme-remove.quiet　button
304.181　标记 button#look-reset.quiet　button
304.246　标记 button#look-save　button
306.7　标记 section#request-settings　请求记录
307.9　标记 header.settings-head
307.39　标记 h2
307.52　标记 span#request-hint
308.9　标记 nav#request-sources.ui-tabs　记录来源
308.69　标记 button　button
308.150　标记 button　button
309.9　标记 div.request-summary-row
309.42　标记 dl#request-summary.request-summary
309.96　标记 nav#request-range.ui-tabs　请求时间范围
309.156　标记 button　button
309.224　标记 button　button
309.293　标记 button　button
310.9　标记 div#request-breakdown.request-breakdown
311.9　标记 div.settings-area.request-area　region · 请求记录，聚焦后可滚动
311.101　标记 table.request-table
311.130　标记 thead
311.137　标记 tr
311.141　标记 th
311.152　标记 th
311.163　标记 th#request-role-head
311.197　标记 th
311.208　标记 th
311.219　标记 th#request-cache-head
311.254　标记 th#request-extra-head
311.289　标记 th
311.313　标记 tbody#request-rows
311.354　标记 p#request-empty.request-empty
312.9　标记 div.settings-actions.request-actions.ui-pages
312.64　标记 span#request-status　status
312.130　标记 button#request-prev.quiet.ui-outline　button
312.207　标记 span#request-pages.ui-page-numbers
312.263　标记 button#request-next.quiet.ui-outline　button
312.340　标记 button#request-reload.glass-pill　button
314.7　标记 section#updates-settings
315.9　标记 header.settings-head
315.39　标记 h2
315.53　标记 span#release-account
316.9　标记 div.release-sheet
317.11　标记 div.release-brand
318.13　标记 svg.release-mark
319.15　标记 circle
319.61　标记 path
319.141　标记 path
321.13　标记 div
321.18　标记 h3
321.36　标记 span#release-phase
323.11　标记 dl.release-versions
324.13　标记 div
324.18　标记 dt
324.31　标记 dd#release-version
325.13　标记 div
325.18　标记 dt
325.33　标记 dd#release-latest
326.13　标记 div
326.18　标记 dt
326.33　标记 dd#repo-latest
328.11　标记 div.release-news　status
329.13　标记 p#release-message
330.13　标记 p#repo-feedback
332.11　标记 div.release-controls　group · 更新操作
333.13　标记 button#update-check.glass-pill　button
334.13　标记 button#update-review.primary-pill　button
335.13　标记 button#update-quick.primary-pill　button
336.13　标记 button#update-rollback.quiet　button
338.11　标记 p#rollback-note
339.11　标记 div#rollback-confirm
340.13　标记 p#rollback-message
341.13　标记 button#rollback-cancel.quiet　button
342.13　标记 button#rollback-accept.glass-pill　button
345.9　标记 details#update-advanced
346.11　标记 summary
346.24　标记 span
347.11　标记 div.release-options
348.13　标记 details.release-details
348.46　标记 summary
348.74　标记 dl#release-facts
349.13　标记 button#update-assist.quiet　button
350.13　标记 button#update-defer.quiet　button
352.11　标记 section#repository-update　共创文件
353.13　标记 div.repo-head
353.36　标记 h3
353.49　标记 button#repo-check.glass-pill　button
354.13　标记 p#repo-guide
355.13　标记 div#repo-view
356.15　标记 div#repo-version
356.44　标记 div#repo-summary　group · 按核对结果筛选
357.15　标记 details#repo-branches
357.43　标记 summary
357.73　标记 div
358.15　标记 div.repo-bar
359.17　标记 input#repo-query　查找文件 · search
360.17　标记 select#repo-filter　文件状态
361.19　标记 option
361.49　标记 option
362.19　标记 option
362.56　标记 option
363.19　标记 option
363.51　标记 option
363.88　标记 option
363.126　标记 option
365.17　标记 button#repo-page.quiet
365.71　标记 button#repo-clear.quiet
367.15　标记 div#repo-files　group · 核对结果
368.15　标记 div.repo-bar
368.37　标记 span#repo-range
368.66　标记 button#repo-prev.quiet
368.115　标记 button#repo-next.quiet
369.15　标记 div.settings-actions
370.17　标记 button#repo-assist.quiet
371.17　标记 button#repo-apply.primary-pill
377.7　标记 section#prompt-settings
378.9　标记 header.settings-head
378.39　标记 h2
378.51　标记 nav#prompt-modes.ui-tabs　tablist · 提示词
379.11　标记 button#fixed-tab　tab · button
380.11　标记 button#task-tab　tab · button
381.11　标记 button#safety-tab　tab · button
383.9　标记 div#fixed-prompts.prompt-panel　tabpanel
384.11　标记 details#prompt-legacy
384.46　标记 summary
384.92　标记 pre
385.11　标记 label.sr-only
386.11　标记 textarea#prompt-editor
387.11　标记 div#prompt-conflict
387.44　标记 details
387.53　标记 summary
387.80　标记 pre#prompt-latest
387.133　标记 button#prompt-rebase.quiet　button
388.11　标记 div.settings-actions.prompt-actions
388.56　标记 span#prompt-status　status
388.121　标记 button#history-prompt.quiet　button
388.222　标记 button#templates-prompt.quiet　button
388.323　标记 button#save-prompt　button
390.9　标记 div#task-prompts.prompt-panel　tabpanel
391.11　标记 label.sr-only
392.11　标记 textarea#task-prompt-editor
393.11　标记 div#task-prompt-conflict
393.49　标记 details
393.58　标记 summary
393.85　标记 pre#task-prompt-latest
393.143　标记 button#task-prompt-rebase.quiet　button
394.11　标记 div.settings-actions.prompt-actions
394.56　标记 span#task-prompt-status　status
394.126　标记 button#history-task-prompt.quiet　button
394.232　标记 button#templates-task-prompt.quiet　button
394.338　标记 button#save-task-prompt　button
396.9　标记 div#safety-prompts.prompt-panel　tabpanel
397.11　标记 label.sr-only
398.11　标记 textarea#safety-prompt-editor
399.11　标记 div#safety-prompt-conflict
399.51　标记 details
399.60　标记 summary
399.87　标记 pre#safety-prompt-latest
399.147　标记 button#safety-prompt-rebase.quiet　button
400.11　标记 div.settings-actions.prompt-actions
400.56　标记 span#safety-prompt-status　status
400.128　标记 button#history-safety-prompt.quiet　button
400.236　标记 button#templates-safety-prompt.quiet　button
400.344　标记 button#save-safety-prompt　button
403.7　标记 section#aieyra-page.model-page
404.9　标记 header.settings-head
404.39　标记 h2
404.58　标记 div.settings-head-actions
404.93　标记 button#aieyra-edit-card.glass-pill　在 New API 修改头像、昵称与签名 · button
404.205　标记 button#aieyra-login.primary-pill　button
404.277　标记 button#aieyra-sync.glass-pill　同步当前登录账号的 Key 和可用状态 · button
404.370　标记 svg
404.414　标记 path
404.509　标记 span
404.537　标记 button#aieyra-logout.glass-pill　button
405.9　标记 div#aieyra-account.aieyra-account
406.11　标记 span#aieyra-avatar.aieyra-avatar
407.11　标记 span.aieyra-who
407.36　标记 strong#aieyra-name
407.79　标记 small#aieyra-meta
408.11　标记 dl#aieyra-stats.aieyra-stats
408.61　标记 div
408.66　标记 dt
408.77　标记 dd#aieyra-balance
408.113　标记 div
408.118　标记 dt
408.129　标记 dd#aieyra-used
408.162　标记 div
408.167　标记 dt
408.178　标记 dd#aieyra-requests
412.9　标记 div#aieyra-keys.settings-area.key-list
413.9　标记 div#aieyra-pool
414.9　标记 div.settings-actions.model-actions
414.53　标记 p#aieyra-status.model-status　status
414.133　标记 button.settings-clear.text-button　清空Aieyra模型池 · button
414.253　标记 button.settings-save　button
416.7　标记 section#providers-page.model-page
417.9　标记 header.settings-head
417.39　标记 h2
418.9　标记 div#provider-add-area
419.9　标记 div#providers-body
420.9　标记 div#providers-pool
421.9　标记 div.settings-actions.model-actions
421.53　标记 p#providers-status.model-status　status
421.136　标记 button.settings-clear.text-button　清空服务商模型池 · button
421.255　标记 button.settings-save　button
423.7　标记 section#links-page.model-page
424.9　标记 header.settings-head
424.39　标记 h2
424.52　标记 div.settings-head-actions
424.87　标记 span#model-sync-summary　status
424.138　标记 button#model-metadata-sync.glass-pill　button
425.9　标记 div#links-body
426.9　标记 div.settings-actions.model-actions
426.53　标记 p#links-status.model-status　status
426.132　标记 button.settings-save　button
430.5　标记 dialog#exit-ask
430.93　标记 h2#exit-ask-title
430.134　标记 p#exit-ask-text
430.213　标记 div.exit-actions
430.239　标记 button#exit-cancel.quiet　button
430.303　标记 button#exit-os　button
430.353　标记 button#exit-all.primary　button
431.5　标记 section#document-viewer.workspace-page
431.98　标记 div.document-header
431.127　标记 div.document-heading
431.157　标记 h2#document-title
431.188　标记 p#document-meta
431.227　标记 button#previous-document.quiet.ui-icon-button　上一份报告 · 上一份报告 · button
431.341　标记 svg
431.385　标记 path
431.427　标记 button#next-document.quiet.ui-icon-button　下一份报告 · 下一份报告 · button
431.537　标记 svg
431.581　标记 path
431.622　标记 button#minimize-document.quiet.ui-icon-button　最小化报告 · 最小化报告 · button
431.729　标记 svg
431.773　标记 path
431.808　标记 button#close-document.quiet.ui-icon-button　关闭报告 · 关闭报告 · button
431.910　标记 svg
431.954　标记 path
431.1007　标记 p#document-status　status
431.1056　标记 article#document-content　文档正文
431.1128　标记 iframe#document-html　HTML 文档
```

## live-presentation.mjs

`核心/OS/Client/Desktop/ui/live-presentation.mjs`

产品与共享层 · 原清单未列入 · 直接引用 window-theme.mjs、look.mjs

```text
25.2　创建或交互 window.addEventListener　'aieyra:presentation-updated'
```

## look.css

`核心/OS/Client/Desktop/ui/look.css`

产品与共享层 · 原清单未列入

```text
1.1　界面模块 look.css
```

## markdown.mjs

`核心/OS/Client/Desktop/ui/markdown.mjs`

产品与共享层 · 原清单未列入 · 直接引用 agent-dock.mjs、agent-view.mjs、chat-column.mjs、companion.mjs、extension.mjs 等 15 处

```text
1.1　界面模块 markdown.mjs
```

## media-options.mjs

`核心/OS/Client/Desktop/ui/media-options.mjs`

产品与共享层 · 原登记消费 box.menu、box.choice-popover · 直接引用 profile-media.mjs、contacts.mjs

```text
12.39　创建或交互 doc.createElement　tag
12.69　动态状态 n.className　cls
15.38　创建或交互 el　doc
16.2　动态状态 menu.id　'media-choice-'+Math.random().toString(36).slice(2)
16.82　创建或交互 menu.setAttribute　'role'
16.118　创建或交互 menu.setAttribute　'aria-label'
16.157　创建或交互 anchor.setAttribute　'aria-haspopup'
19.11　创建或交互 el　doc
19.47　创建或交互 b.setAttribute　'role'
20.3　创建或交互 b.setAttribute　'aria-selected'
20.80　动态状态 b.onclick　fn
25.33　创建或交互 menu.querySelector　'[data-rotation]'
26.4　创建或交互 menu.querySelector　'[aria-selected=true]'
32.3　创建或交互 menu.setAttribute　'aria-label'
34.4　创建或交互 menu.replaceChildren　option('','‹ 返回',()=>showLevel('source'))
38.4　动态状态 rotate.dataset.rotation　''
39.4　创建或交互 menu.replaceChildren　option('image','更换图片',()=>choose(custom),mode==='custom')
44.2　动态状态 anchor.onclick　()=>{if(menu.matches(':popover-open')){menu.hidePopover();return;}level='source';paint();menu.showPopover();positionMenu(menu,a…
45.2　创建或交互 menu.addEventListener　'keydown'
53.51　动态状态 anchor.onclick　null
56.38　创建或交互 el　doc
56.68　创建或交互 el　doc
57.23　创建或交互 button.setAttribute　'aria-haspopup'
57.70　创建或交互 button.setAttribute　'aria-expanded'
58.2　动态状态 list.id　host.id+'-choices'
58.49　创建或交互 list.setAttribute　'role'
58.85　创建或交互 list.setAttribute　'aria-label'
65.2　动态状态 button.onclick　()=>{ if(list.matches(':popover-open')){list.hidePopover();return;} const seconds=value()?.intervalSeconds||900; const choices=…
69.3　创建或交互 list.replaceChildren　...choices.map(([interval,label])=>{ const option=el(doc,'button','');setMenuAction(option,'clock',label);option.type='button';…
70.17　创建或交互 el　doc
70.94　创建或交互 option.setAttribute　'role'
71.4　创建或交互 option.setAttribute　'aria-selected'
72.4　动态状态 option.onclick　()=>{list.hidePopover();change(interval);paint();button.focus({preventScroll:true});}
```

## motion.mjs

`核心/OS/Client/Desktop/ui/motion.mjs`

产品与共享层 · 原登记实现 token.motion · 直接引用 library-preview.mjs、motion-samples.mjs、app-shell.mjs、ask-user.mjs、brief-projection.mjs 等 49 处

```text
33.49　动态状态 doc.body.dataset.uiHidden　String(hidden)
40.2　创建或交互 doc.addEventListener　'visibilitychange'
40.50　创建或交互 media?.addEventListener　'change'
48.2　创建或交互 win?.addEventListener　'pagehide'
55.58　动态状态 doc.body.dataset.visible　String(value?.visible===true)
99.20　创建或交互 doc.querySelectorAll　selectors
119.115　创建或交互 win.addEventListener　'resize'
```

## navigation.mjs

`核心/OS/Client/Desktop/ui/navigation.mjs`

产品与共享层 · 原登记消费 box.session-return · 直接引用 module-container.mjs、contacts-module.mjs、app.mjs

```text
15.15　创建或交互 doc.getElementById　id
27.18　创建或交互 doc.createElement　'button'
27.46　动态状态 pageBack.id　'page-back'
27.70　动态状态 pageBack.className　'cp-icon page-back'
27.132　动态状态 pageBack.hidden　true
27.173　创建或交互 pageBack.setAttribute　'aria-label'
28.3　动态状态 pageBack.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg>'
28.23　标记 svg
28.67　标记 path
33.196　创建或交互 node.querySelector　'dialog'
34.18　创建或交互 doc.querySelector　'dialog:modal'
38.3　创建或交互 doc.defaultView.addEventListener　'beforeunload'
42.64　动态状态 node.hidden　true
42.81　创建或交互 node.classList.add　'workspace-view'
43.5　创建或交互 node.addEventListener　'close'
44.5　创建或交互 node.addEventListener　'cancel'
50.5　动态状态 doc.body.dataset.dockView　dockView()
52.44　动态状态 home.hidden　active
53.32　动态状态 surface.hidden　!active
54.50　动态状态 doc.body.dataset.view　current||'home'
55.5　动态状态 pageBack.hidden　!BACK_PAGES.has(current)
56.25　创建或交互 doc.querySelectorAll　'[data-view-key]'
56.65　创建或交互 button.setAttribute　'aria-expanded'
72.8　创建或交互 doc.body.classList.contains　'session-drawer-open'
94.32　动态状态 node.hidden　true
104.22　创建或交互 doc.body.classList.contains　'session-drawer-open'
109.12　创建或交互 doc.body.classList.contains　'session-drawer-open'
119.61　动态状态 prior.hidden　true
122.70　动态状态 node.hidden　false
122.106　动态状态 surface.hidden　false
131.3　动态状态 $('home-button').onclick　resume
131.35　动态状态 pageBack.onclick　back
132.3　创建或交互 doc.addEventListener　'keydown'
132.140　创建或交互 doc.body.classList.contains　'composer-open'
```

## observer-model.mjs

`核心/OS/Client/Desktop/ui/observer-model.mjs`

产品与共享层 · 原清单未列入 · 直接引用 agent-view.mjs

```text
1.1　界面模块 observer-model.mjs
```

## operation-evidence.mjs

`核心/OS/Client/Desktop/ui/operation-evidence.mjs`

产品与共享层 · 原清单未列入 · 直接引用 hub.mjs、insights.mjs、situation.mjs、studio.cjs、task-trace.mjs 等 7 处

```text
1.1　界面模块 operation-evidence.mjs
```

## operation-terminal.mjs

`核心/OS/Client/Desktop/ui/operation-terminal.mjs`

产品与共享层 · 原清单未列入 · 直接引用 brief-projection.mjs、work-surface.mjs

```text
1.1　界面模块 operation-terminal.mjs
```

## pacing.mjs

`核心/OS/Client/Desktop/ui/pacing.mjs`

产品与共享层 · 原清单未列入 · 直接引用 folded-overlay.mjs、stage.mjs

```text
1.1　界面模块 pacing.mjs
```

## page-dialog.html

`核心/OS/Client/Desktop/ui/page-dialog.html`

产品与共享层 · 原登记消费 ctrl.dialog-input

```text
5.8　样式 body
5.30　样式 input,textarea
5.62　样式 html,body
5.109　样式 form
5.247　样式 p
5.312　样式 input,nav
5.341　样式 nav
6.1　标记 body.ui-native-dialog
6.32　标记 form#form　dialog
6.89　标记 p#message
6.109　标记 input#value.ui-dialog-input　输入内容
6.176　标记 nav.ui-dialog-actions
6.207　标记 button#cancel　button
6.252　标记 button#ok.ui-primary　submit
```

## page-dialog.mjs

`核心/OS/Client/Desktop/ui/page-dialog.mjs`

产品与共享层 · 原清单未列入

```text
11.13　创建或交互 document.getElementById　id
23.51　动态状态 $('ok').onclick　()=>send('aieyra:publish')
24.2　创建或交互 $('form').setAttribute　'aria-label'
26.21　动态状态 $('value').hidden　false
27.19　动态状态 $('cancel').hidden　true
30.1　动态状态 $('form').onsubmit　event=>{event.preventDefault();if(!publishing)send('aieyra:ok:'+encodeURIComponent(wellFormed($('value').value)));}
31.1　动态状态 $('cancel').onclick　()=>send('aieyra:cancel')
32.1　创建或交互 addEventListener　'keydown'
```

## partner-chat.mjs

`核心/OS/Client/Desktop/ui/partner-chat.mjs`

产品与共享层 · 原清单未列入 · 直接引用 companion.mjs、home-team.mjs、program-agent-surface.mjs

```text
1.1　界面模块 partner-chat.mjs
```

## partner-controls.mjs

`核心/OS/Client/Desktop/ui/partner-controls.mjs`

产品与共享层 · 原清单未列入 · 直接引用 folded-overlay.mjs、app.mjs

```text
3.38　创建或交互 doc.createElement　'button'
3.101　动态状态 b.onclick　click
5.13　创建或交互 doc.createElement　'div'
5.38　动态状态 menu.className　'pair-menu'
5.65　创建或交互 menu.setAttribute　'role'
9.22　创建或交互 owner?.setAttribute　'aria-expanded'
26.2　创建或交互 doc.addEventListener　'pointerdown'
27.2　创建或交互 doc.addEventListener　'keydown'
28.2　创建或交互 doc.addEventListener　'focusin'
29.2　创建或交互 doc.addEventListener　'visibilitychange'
33.16　创建或交互 anchor.setAttribute　'aria-expanded'
34.3　创建或交互 menu.replaceChildren　...entries.map(([text,cb])=>button(text,()=>{close();cb();}))
34.52　创建或交互 button　text
51.16　创建或交互 doc.getElementById　'emergence'
58.4　创建或交互 header.querySelector　'[data-stop-run]'
63.20　创建或交互 doc.getElementById　'stop'
68.53　创建或交互 stopAction.setAttribute　'aria-label'
70.37　动态状态 stopAction.dataset.tip　hint
80.2　创建或交互 doc.addEventListener　'click'
```

## paste-blocks.mjs

`核心/OS/Client/Desktop/ui/paste-blocks.mjs`

产品与共享层 · 原登记实现 ctrl.paste-chip · 直接引用 send-queue.mjs、app.mjs

```text
105.46　创建或交互 document.createElement　tag
105.87　动态状态 node.className　className
113.39　界面构造 make　make('div','paste-review')
113.70　界面构造 make　make('div','paste-ink')
114.3　创建或交互 review.setAttribute　'aria-label'
114.46　动态状态 review.hidden　true
114.65　创建或交互 ink.setAttribute　'aria-hidden'
114.104　动态状态 ink.hidden　true
129.5　动态状态 ink.hidden　!ranges.length
139.18　创建或交互 document.createTextNode　value.slice(at,start)
140.18　界面构造 make　make('span','paste-token',token)
140.51　动态状态 span.dataset.token　token
141.28　动态状态 span.dataset.new　''
142.59　动态状态 span.dataset.active　''
145.16　创建或交互 document.createTextNode　value.slice(at)+'\u200b'
146.5　创建或交互 ink.replaceChildren　...parts
149.49　创建或交互 ink.querySelectorAll　'.paste-token'
149.116　创建或交互 span.toggleAttribute　'data-active'
151.34　界面构造 make　make('p','paste-lost','粘贴原文已失效，请重新粘贴。')
154.18　界面构造 make　make('textarea','paste-editor')
154.57　界面构造 make　make('div','paste-edit-actions')
154.95　界面构造 make　make('small','paste-edit-hint','Enter 保存 · Shift+Enter 换行')
154.162　界面构造 make　make('button','quiet','取消')
154.195　界面构造 make　make('button','quiet ui-outline','保存更改')
155.25　创建或交互 editor.setAttribute　'aria-label'
167.62　创建或交互 details.querySelector　'summary'
168.5　动态状态 save.onclick　commit
168.25　动态状态 cancel.onclick　revert
169.5　创建或交互 editor.addEventListener　'keydown'
178.15　界面构造 make　make('div','paste-block')
178.49　界面构造 make　make('details')
178.73　界面构造 make　make('summary')
178.94　界面构造 make　make('div','paste-body')
178.126　界面构造 make　make('button','paste-remove')
179.5　动态状态 row.dataset.token　token
180.16　界面构造 make　make('span','paste-icon')
180.50　界面构造 make　make('span','paste-chevron')
180.79　创建或交互 icon.setAttribute　'aria-hidden'
180.119　创建或交互 chevron.setAttribute　'aria-hidden'
183.25　界面构造 make　make('span','paste-name',name.replace('粘贴','文本片段'))
183.77　界面构造 make　make('span','paste-meta',meta)
183.108　界面构造 make　make('span','paste-first',first)
185.5　创建或交互 details.addEventListener　'toggle'
186.26　创建或交互 remove.setAttribute　'aria-label'
187.5　动态状态 remove.onclick　()=>{ const range=draft.ranges(input.value).find(r=>r.token===token);if(!range)return; try{replace('',range.start,range.end);}c…
191.5　创建或交互 row.addEventListener　'pointerenter'
191.67　创建或交互 row.addEventListener　'pointerleave'
192.5　创建或交互 row.addEventListener　'focusin'
192.62　创建或交互 row.addEventListener　'focusout'
196.85　动态状态 review.hidden　!review.childElementCount
197.5　动态状态 row.dataset.state　'leaving'
197.33　动态状态 row.inert　true
199.5　创建或交互 row.addEventListener　'animationend'
215.5　动态状态 review.hidden　!review.childElementCount
218.3　创建或交互 input.addEventListener　'scroll'
247.3　创建或交互 input.addEventListener　'paste'
248.3　创建或交互 input.addEventListener　'beforeinput'
249.3　创建或交互 input.addEventListener　'compositionstart'
250.3　创建或交互 input.addEventListener　'input'
257.77　创建或交互 review.replaceChildren
```

## plan-view.mjs

`核心/OS/Client/Desktop/ui/plan-view.mjs`

产品与共享层 · 原清单未列入 · 直接引用 current-work.mjs、extension.mjs、tool-digest.mjs、work-transcript.mjs

```text
1.1　界面模块 plan-view.mjs
```

## polish.css

`核心/OS/Client/Desktop/ui/polish.css`

产品与共享层 · 原清单未列入

```text
14.1　样式 body #desktop-dock button
19.1　样式 body #desktop-dock svg
23.1　样式 body #onboarding #prompt-editor
32.1　样式 .soft-scroll, body #live-current.soft-scroll, body #onboarding #prompt-editor, body #onboarding #appearance-settings .appearance-preview, .glass-select-list, body[data-eyra-placement=compact] #screen #co…
51.1　样式 body #status-anchor::before
62.1　样式 .plan-current, .transcript-head .transcript-summary
69.1　样式 body:is([data-form=chat],[data-form=work]) #screen #conversation
```

## popup-frame.mjs

`核心/OS/Client/Desktop/ui/popup-frame.mjs`

产品与共享层 · 原清单未列入 · 直接引用 surface-menu.mjs、tooltip-window.mjs

```text
1.1　界面模块 popup-frame.mjs
```

## presence.mjs

`核心/OS/Client/Desktop/ui/presence.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 companion.mjs

```text
31.4　动态状态 document.body.dataset.presenting　state
32.16　创建或交互 document.getElementById　'presence-label'
37.4　创建或交互 label.classList.toggle　'absorbed'
38.4　创建或交互 label.setAttribute　'aria-hidden'
39.26　动态状态 status.hidden　true
40.4　动态状态 brand.dataset.state　state
40.30　动态状态 brand.dataset.working　String(['thinking','tool','preparing','body','waiting','connecting','compacting','cancelling'].includes(state))
41.4　动态状态 brand.dataset.recent　presence.dataset.recent
42.4　创建或交互 presence.setAttribute　'aria-label'
43.4　动态状态 signal.hidden　true
43.23　创建或交互 work.classList.toggle　'retiring'
```

## preview-card.mjs

`核心/OS/Client/Desktop/ui/preview-card.mjs`

产品与共享层 · 原清单未列入 · 直接引用 tip-window.cjs、tooltip-window.mjs、tooltip.mjs

```text
26.40　创建或交互 host.querySelector　'img'
27.2　创建或交互 host.setAttribute　'aria-label'
27.50　动态状态 host.dataset.module　owner
30.10　创建或交互 doc.createElement　'img'
30.48　创建或交互 host.replaceChildren　image
31.17　创建或交互 doc.createElement　'canvas'
36.33　动态状态 image.dataset.frame　'default'
40.2　动态状态 image.dataset.pending　data.url
40.47　创建或交互 doc.createElement　'img'
41.75　动态状态 image.dataset.frame　'captured'
```

## program-agent-overlay.mjs

`核心/OS/Client/Desktop/ui/program-agent-overlay.mjs`

产品与共享层 · 原登记消费 id.role-ring、id.empty-chat、ui.chat-stream · 直接引用 folded-overlay.mjs

```text
36.14　创建或交互 doc.createElement　tag
36.37　动态状态 node.className　cls
41.14　界面构造 make　make('button','quiet program-review-open','核对草稿')
42.2　动态状态 entry.hidden　true
42.20　创建或交互 entry.setAttribute　'aria-haspopup'
43.14　创建或交互 doc.getElementById　'message'
55.12　动态状态 entry.hidden　!key
55.30　动态状态 entry.disabled　busy(value)||!!submitting
59.15　界面构造 make　make('section','program-review-copy')
60.16　界面构造 make　make('h3','',title)
60.36　界面构造 make　make('div','program-review-text',draft.text||'（无文字）')
62.34　界面构造 make　make('div','program-review-items',name+' · '+items.join('、'))
67.2　动态状态 entry.onclick　()=>{ const own=key; if(dialog||!valid(own))return; const conflict=frame().draftConflict; const modal=dialog=make('dialog','pro…
71.22　界面构造 make　make('dialog','program-draft-review')
72.3　创建或交互 modal.setAttribute　'aria-label'
73.16　界面构造 make　make('header','')
73.41　界面构造 make　make('div','program-review-copies')
73.85　界面构造 make　make('footer','program-review-actions')
74.17　界面构造 make　make('h2','','核对草稿')
74.38　界面构造 make　make('p','','只保留所选草稿。待发消息以最新已存记录为准，不会在此发送。')
75.37　界面构造 make　make('p','program-review-blocked',conflict.blocked)
76.3　动态状态 copies.tabIndex　0
76.21　创建或交互 copies.setAttribute　'aria-label'
78.16　界面构造 make　make('button','quiet','取消')
79.25　动态状态 cancel.onclick　()=>{if(dialog===modal)dismiss();}
82.15　界面构造 make　make('button','quiet',label)
83.4　动态状态 pick.disabled　!!conflict.blocked
84.4　动态状态 pick.onclick　async()=>{ if(dialog!==modal||!modal.open||!valid(own)||frame().draftConflict.blocked||pick.disabled)return; submitting=modal;e…
86.22　动态状态 entry.disabled　true
87.42　动态状态 button.disabled　true
97.21　界面构造 make　make('p','','草稿选择未确认，请取消后重新核对。')
98.8　创建或交互 notice.setAttribute　'role'
98.66　动态状态 cancel.disabled　false
102.6　动态状态 entry.disabled　busy(frame())
107.3　动态状态 modal.oncancel　e=>{e.preventDefault();if(dialog===modal&&submitting!==modal)dismiss();}
108.3　动态状态 modal.onclose　()=>{if(dialog===modal)dismiss();}
109.62　创建或交互 modal.showModal
111.43　动态状态 entry.hidden　true
112.2　创建或交互 input.addEventListener　'input'
113.2　创建或交互 input.addEventListener　'compositionstart'
124.13　创建或交互 doc.createElement　'button'
125.21　动态状态 edge.className　'program-panel-edge'
125.57　动态状态 edge.id　'program-panel-edge'
125.86　创建或交互 edge.setAttribute　'aria-label'
125.127　创建或交互 edge.setAttribute　'aria-controls'
125.207　动态状态 edge.onclick　()=>action('toggle')
126.15　创建或交互 doc.createElement　'header'
126.49　创建或交互 doc.createElement　'span'
126.84　创建或交互 doc.createElement　'button'
128.2　动态状态 header.className　'program-panel-header'
128.42　动态状态 title.className　'program-panel-title'
128.103　动态状态 collapse.id　'program-panel-collapse'
128.140　动态状态 collapse.className　'panel-collapse'
128.176　创建或交互 collapse.setAttribute　'aria-label'
128.221　创建或交互 collapse.setAttribute　'aria-controls'
128.284　动态状态 collapse.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>'
128.304　标记 svg
128.348　标记 path
128.380　动态状态 collapse.onclick　()=>action('close')
129.15　创建或交互 doc.createElement　'section'
129.51　创建或交互 doc.createElement　'div'
129.85　创建或交互 doc.createElement　'div'
130.2　动态状态 status.className　'program-status'
130.36　动态状态 status.hidden　true
130.55　创建或交互 status.setAttribute　'aria-live'
131.2　动态状态 recent.id　'program-panel-content'
131.36　创建或交互 recent.setAttribute　'role'
131.80　创建或交互 recent.setAttribute　'aria-label'
131.121　动态状态 recent.className　'program-recent'
131.155　动态状态 messages.className　'program-messages'
134.122　创建或交互 doc.getElementById　'bottom-bar'
136.39　创建或交互 doc.querySelector　'.chat-layer-veil'
149.32　创建或交互 messages.querySelector　'.chat-entry'
150.43　动态状态 emptyIdentity.node.hidden　true
156.43　创建或交互 status.replaceChildren
156.68　动态状态 status.hidden　!text
157.14　创建或交互 doc.createElement　'span'
158.27　创建或交互 doc.createElement　'button'
158.75　动态状态 retry.className　'quiet'
158.122　动态状态 retry.onclick　()=>void(dockState.loaded&&dockState.more?dock.older():dock.refresh())
168.26　创建或交互 messages.querySelector　'.chat-entry.eyra:not(.brief) .role-ring'
187.13　创建或交互 doc.createElement　'nav'
187.38　动态状态 rail.id　'status-rail'
187.60　创建或交互 rail.setAttribute　'aria-label'
188.18　创建或交互 doc.createElement　'section'
190.23　创建或交互 doc.createElement　'button'
190.80　动态状态 decisionButton.className　'ask-orb'
190.146　创建或交互 decisionButton.setAttribute　'aria-label'
190.199　动态状态 decisionButton.hidden　true
190.226　动态状态 decisionButton.onclick　()=>action('decision',JSON.stringify({action:'reveal'}))
190.306　创建或交互 doc.getElementById　'status-rail'
191.22　创建或交互 doc.createElement　'button'
191.78　动态状态 historyButton.className　'quiet program-history'
191.157　动态状态 historyButton.onclick　()=>action('history')
191.201　创建或交互 doc.getElementById　'status-rail'
195.13　创建或交互 doc.createElement　'button'
196.21　动态状态 jump.id　'home-return-bottom'
196.50　动态状态 jump.className　'ui-icon-button'
196.103　动态状态 jump.hidden　true
198.16　创建或交互 doc.querySelector　'#composer .composer-plus'
202.3　动态状态 jump.hidden　!current.expanded||recent.hidden||!away||recent.scrollHeight-recent.clientHeight-recent.scrollTop<=12
204.2　动态状态 jump.onclick　()=>{ if(canReadHome()){homeIntent.reset();rememberHome(true);}else dock.resumeFollowing(); jump.hidden=true;chatMotion.follow(…
206.3　动态状态 jump.hidden　true
208.20　创建或交互 jump.setAttribute　'aria-label'
210.3　创建或交互 jump.toggleAttribute　'data-unread'
211.3　创建或交互 jump.setAttribute　'aria-label'
212.13　创建或交互 messages.querySelector　'.chat-entry[data-work=true]'
237.90　创建或交互 recent.addEventListener　name
238.2　创建或交互 recent.addEventListener　'scroll'
238.62　创建或交互 recent.addEventListener　'scroll'
238.122　创建或交互 messages.addEventListener　'aieyra:work-reading'
248.13　创建或交互 doc.createElement　'section'
248.42　动态状态 jobs.className　'program-image-jobs'
248.78　创建或交互 jobs.setAttribute　'aria-label'
250.25　创建或交互 messages.querySelectorAll　'.chat-entry[data-work="true"]'
252.22　创建或交互 messages.querySelectorAll　'.chat-entry.eyra'
257.2　动态状态 programToolStream.node.id　'program-tool-rows'
259.2　创建或交互 programToolStream.node.addEventListener　'aieyra:board-hint'
260.2　创建或交互 messages.classList.add　'shared-chat-messages'
261.24　创建或交互 doc.createElement　'button'
261.67　创建或交互 doc.createElement　'div'
261.108　创建或交互 doc.createElement　'div'
261.149　创建或交互 doc.createElement　'div'
261.183　创建或交互 doc.createElement　'div'
263.2　动态状态 composerContext.className　'program-composer-context'
263.55　动态状态 feedback.className　'program-composer-error'
263.99　动态状态 feedback.id　'program-composer-error'
263.136　创建或交互 feedback.setAttribute　'role'
263.175　动态状态 feedback.hidden　true
263.196　动态状态 composerContext.hidden　true
264.32　动态状态 referenceButton.id　'program-reference'
264.71　动态状态 referenceButton.className　'quiet'
264.137　创建或交互 referenceButton.setAttribute　'aria-label'
265.2　动态状态 referenceChips.className　'program-reference-chips'
265.53　动态状态 referencePicker.className　'program-reference-picker'
265.106　动态状态 referencePicker.id　'canvas-mention-list'
265.147　动态状态 referencePicker.hidden　true
266.2　创建或交互 referencePicker.setAttribute　'role'
266.49　创建或交互 referencePicker.setAttribute　'aria-label'
267.17　创建或交互 doc.createElement　'details'
267.60　创建或交互 doc.createElement　'summary'
267.99　创建或交互 doc.createElement　'div'
268.2　动态状态 recovery.className　'send-recovery'
268.37　动态状态 recovery.hidden　true
268.58　动态状态 retryList.className　'send-recovery-actions'
269.2　创建或交互 doc.querySelector　'.composer-actions'
269.151　创建或交互 doc.getElementById　'composer'
277.3　动态状态 referenceButton.hidden　!available
277.37　动态状态 referenceChips.hidden　!available
279.121　创建或交互 referenceChips.replaceChildren
280.41　创建或交互 doc.createElement　'button'
280.88　动态状态 chip.className　'quiet'
280.194　动态状态 chip.onclick　()=>choose(ref,false)
285.47　动态状态 recovery.hidden　!entries.length
285.79　创建或交互 retryList.replaceChildren
290.17　创建或交互 doc.createElement　'span'
290.82　动态状态 label.style.overflowWrap　'anywhere'
292.17　创建或交互 doc.createElement　'button'
292.66　动态状态 button.className　'quiet'
292.130　动态状态 button.disabled　!!value.sendBusy
293.4　动态状态 button.onclick　()=>{if(frame().task_id===value.task_id&&frame().core_epoch===value.core_epoch)void action('resend',JSON.stringify({request_id:…
297.25　动态状态 composerContext.hidden　feedback.hidden&&review.entry.hidden&&recovery.hidden&&!referenceChips.childElementCount&&referencePicker.hidden
309.43　创建或交互 doc.getElementById　'message'
316.3　动态状态 historyButton.hidden　value.program!=='home'
316.47　动态状态 doc.getElementById('status-rail').hidden　!painting
316.47　创建或交互 doc.getElementById　'status-rail'
320.3　动态状态 decisionButton.hidden　!value.pending_decisions||!!value.decision
321.3　动态状态 doc.body.dataset.programAgent　String(program)
321.49　动态状态 doc.body.dataset.programPage　value.program||''
321.96　动态状态 doc.body.dataset.programConfigured　String(!!value.configured)
321.158　动态状态 doc.body.dataset.programSidebar　String(program&&value.sidebar)
322.3　动态状态 header.hidden　!painting
322.84　动态状态 edge.hidden　true
322.101　创建或交互 edge.setAttribute　'aria-expanded'
322.161　动态状态 recent.hidden　!painting
331.3　动态状态 doc.body.dataset.programExpanded　String(open)
341.3　动态状态 feedback.hidden　!failure
377.2　创建或交互 doc.addEventListener　'aieyra:chat-retry'
384.449　创建或交互 messages.querySelector　'.chat-entry.user[data-id="'+CSS.escape(p.request_id)+'"]'
385.6　创建或交互 doc.addEventListener　'aieyra:message-resend'
392.14　创建或交互 doc.createElement　'aside'
392.41　动态状态 stage.id　'stage'
393.2　动态状态 doc.body.dataset.workOnly　'true'
413.33　动态状态 doc.body.dataset.frameRevision　String(revision)
413.81　动态状态 doc.body.dataset.frameReady　'true'
418.2　创建或交互 doc.defaultView.addEventListener　'resize'
420.45　动态状态 doc.body.hidden　false
420.67　动态状态 doc.body.dataset.visible　'true'
420.99　创建或交互 doc.body.classList.toggle　'reduce-motion'
421.55　创建或交互 doc.body.style.setProperty　key
423.23　动态状态 doc.body.dataset.osAppearance　value.appearance
426.44　动态状态 doc.body.hidden　!value.visible
426.75　动态状态 doc.body.dataset.visible　String(!!value.visible)
426.185　动态状态 doc.body.dataset.frameReady　'false'
427.2　创建或交互 doc.defaultView.addEventListener　'beforeunload'
```

## program-agent-surface.mjs

`核心/OS/Client/Desktop/ui/program-agent-surface.mjs`

产品与共享层 · 原清单未列入 · 直接引用 program-agent-window.mjs、session-status.mjs、app.mjs

```text
354.43　创建或交互 doc.getElementById　'code-module-view'
372.2　创建或交互 doc.addEventListener　'code-project-change'
375.17　创建或交互 doc.getElementById　'code-module-view'
447.22　创建或交互 doc.getElementById　tabs[page]
461.3　动态状态 doc.body.dataset.programPage　''
484.17　创建或交互 doc.getElementById　tabs[program]||'dock-'+program
499.17　创建或交互 doc.body.classList.contains　'reduce-motion'
517.60　动态状态 doc.body.dataset.programPage　''
643.13　创建或交互 doc.getElementById　'status-anchor'
650.45　创建或交互 doc.getElementById　'code-module-view'
658.54　动态状态 doc.body.dataset.programPage　selected.program
980.2　创建或交互 doc.addEventListener　'click'
987.13　创建或交互 doc.getElementById　'status-anchor'
999.2　创建或交互 doc.addEventListener　'aieyra:model-changed'
1000.2　创建或交互 doc.addEventListener　'workspace-view-change'
1000.57　创建或交互 doc.addEventListener　'workspace-inset-change'
1000.112　创建或交互 doc.addEventListener　'workspace-theme-change'
1000.167　创建或交互 doc.addEventListener　'workspace-modal-change'
1000.222　创建或交互 doc.addEventListener　'visibilitychange'
1000.271　创建或交互 doc.defaultView.addEventListener　'resize'
```

## program-agent-window.mjs

`核心/OS/Client/Desktop/ui/program-agent-window.mjs`

产品与共享层 · 原清单未列入 · 直接引用 settings-window.mjs

```text
23.20　创建或交互 document.getElementById　'session-indicators'
24.17　动态状态 indicators.hidden　true
30.13　创建或交互 document.querySelector　'.module-mark'
61.5　创建或交互 document.addEventListener　type
65.20　创建或交互 document.getElementById　'usage-anchor'
72.2　创建或交互 usageButton.setAttribute　'aria-expanded'
74.2　动态状态 usageButton.onclick　async()=>{ if(usageRequest){ const request_id=usageRequest;usageRequest='';usageButton.setAttribute('aria-expanded','false'); t…
76.50　创建或交互 usageButton.setAttribute　'aria-expanded'
83.3　创建或交互 usageButton.setAttribute　'aria-expanded'
86.94　创建或交互 usageButton.setAttribute　'aria-expanded'
90.25　动态状态 usageButton.onclick　null
93.3　动态状态 document.getElementById('session-indicators').hidden　false
93.3　创建或交互 document.getElementById　'session-indicators'
94.3　动态状态 mark.onclick　()=>void api.program({method:'chat_toggle'}).then(checked).catch(e=>notice(e.message))
95.3　创建或交互 mark.setAttribute　'aria-label'
96.34　动态状态 mark.onclick　null
97.3　创建或交互 window.addEventListener　'pagehide'
101.3　动态状态 document.getElementById('session-indicators').hidden　false
101.3　创建或交互 document.getElementById　'session-indicators'
104.4　动态状态 mark.onclick　()=>void api.program({method:'chat_toggle'}).then(checked).catch(e=>notice(e.message))
105.4　创建或交互 mark.setAttribute　'aria-label'
107.60　动态状态 mark.onclick　null
108.3　创建或交互 window.addEventListener　'pagehide'
125.2　创建或交互 document.addEventListener　'aieyra:program-agent'
134.11　动态状态 mark.onclick　()=>surface.toggle()
134.45　创建或交互 mark.setAttribute　'aria-label'
135.2　动态状态 document.getElementById('session-indicators').hidden　false
135.2　创建或交互 document.getElementById　'session-indicators'
137.2　创建或交互 window.addEventListener　'pagehide'
```

## program-agents.css

`核心/OS/Client/Desktop/ui/program-agents.css`

产品与共享层 · 原登记消费 token.glass

```text
12.1　样式 [data-agent-working=true] > svg
13.1　样式 [data-agent-state=failed],[data-agent-state=interrupted]
14.1　样式 [data-agent-state=waiting_user]
15.1　条件或定义 @keyframes program-agent-breathe
15.36　样式 0%,100%
15.82　样式 50%
16.1　样式 .reduce-motion [data-agent-working=true] > svg
17.1　条件或定义 @media(prefers-reduced-motion:reduce)
17.41　样式 [data-agent-working=true] > svg
19.1　样式 .module-mark[data-program-icon]
20.1　样式 .module-mark[data-program-icon] > svg
21.1　样式 :is(#desktop-dock button,.module-mark[data-program-icon]) > svg
22.1　样式 :is(#desktop-dock button,.module-mark[data-program-icon]) > .dock-agent
23.1　样式 :is(#desktop-dock button,.module-mark[data-program-icon])[data-agent-face=true] > .dock-agent
24.1　样式 :is(#desktop-dock button,.module-mark[data-program-icon])[data-agent-face] > svg
25.1　样式 :is(#desktop-dock button,.module-mark[data-program-icon])[data-agent-face=true] > svg
26.1　样式 .reduce-motion :is(#desktop-dock button,.module-mark[data-program-icon]) > :is(svg,.dock-agent)
27.1　条件或定义 @media(prefers-reduced-motion:reduce)
27.41　样式 :is(#desktop-dock button,.module-mark[data-program-icon]) > :is(svg,.dock-agent)
30.1　样式 #session-indicators[data-unconfigured=true] #model-display
31.1　样式 .model-empty-orbit
32.1　样式 [data-unconfigured=true] .model-orbit
33.1　样式 [data-unconfigured=true] .model-empty-orbit
35.1　样式 body[data-program-agent=true] #screen
38.1　样式 .chat-layer-mini .chat-layer-summary
39.1　样式 .chat-layer-mini .chat-layer-summary .chat-layer-name
40.1　样式 .chat-layer-mini .chat-layer-name:has(+ .chat-layer-status:not([hidden]))
41.1　样式 .chat-layer-mini .chat-layer-summary .chat-layer-status
42.1　样式 .chat-layer-mini .chat-layer-details > :is(.chat-layer-live,.chat-layer-tool-ticker)
43.1　样式 .chat-layer-mini .chat-layer-tool-ticker-line
44.1　样式 body[data-program-sidebar=true]
46.1　样式 body[data-program-sidebar=true][data-program-expanded=true]
47.1　样式 .program-panel-edge
48.1　样式 .program-panel-edge::before
49.1　样式 .program-panel-edge:not(:hover,:focus-visible)
50.1　样式 .program-panel-edge:is(:hover,:focus-visible)
51.1　样式 .program-panel-edge:is(:hover,:focus-visible)::before
52.1　样式 .program-recent
53.1　样式 .program-recent
54.1　样式 body[data-program-agent=true][data-input=true] .program-recent
55.1　样式 .program-messages
56.1　样式 .program-panel-welcome
57.1　样式 .program-reference-chips
58.1　样式 .program-reference-chips button
59.1　样式 .program-reference-picker
60.1　样式 .program-reference-picker
61.1　样式 .program-reference-picker button
62.1　样式 .program-reference-picker button:is(:hover,:focus-visible,[aria-selected=true])
63.1　样式 .chat-canvas-links
64.1　样式 .chat-canvas-links button
65.1　样式 .program-reference-picker button img
66.1　样式 .program-reference-picker button span
67.1　样式 .program-reference-picker small
68.1　样式 body[data-program-agent=true][data-form=folded][data-eyra-placement] #bottom-bar
69.1　样式 body[data-program-agent=true] #overlay-error
70.1　样式 body[data-program-agent=true]:not([data-program-expanded=true]):not([data-chat-closing=true]) :is(#bottom-bar,#overlay-error,.program-recent)
71.1　样式 .program-panel-edge[hidden],.program-recent[hidden]
73.1　样式 body.session-drawer-open
73.28　变量 --program-edge-width　0px
77.1　样式 body[data-program-agent=true] #bottom-bar #composer
78.1　样式 .program-status
79.1　样式 .program-status[hidden]
80.1　样式 .program-status button
82.1　样式 .program-panel-header
83.1　样式 .program-panel-title
84.1　样式 body .panel-collapse
85.1　样式 body .panel-collapse:hover
86.1　样式 .panel-collapse svg
87.1　样式 body[data-program-sidebar=true] .program-recent.chat-viewport
88.1　样式 body[data-program-agent=true] #composer .program-composer-context
89.1　样式 .program-composer-context[hidden],.program-composer-error[hidden]
90.1　样式 .program-composer-error
92.1　样式 .program-image-jobs
93.1　样式 .program-image-job
94.1　样式 .program-image-job>span
96.1　样式 .program-status,.program-panel-title,body .panel-collapse
98.1　样式 body #composer .program-review-open
99.1　样式 body #composer .program-review-open,.program-draft-review .program-review-actions button:not(:first-child)
102.1　样式 body #composer .program-review-open:hover:enabled,.program-draft-review .program-review-actions button:hover:enabled
105.1　样式 body .program-review-open:focus-visible,.program-draft-review :focus-visible
106.1　样式 .program-review-open[hidden]
107.1　样式 body dialog.program-draft-review[open]
112.1　样式 .program-draft-review :is(h2,h3,p)
113.1　样式 .program-draft-review h2
114.1　样式 .program-draft-review h3
115.1　样式 .program-draft-review p,.program-review-items
116.1　样式 .program-review-copies
117.1　样式 .program-review-copy
118.1　样式 .program-review-text
119.1　样式 .program-review-actions
120.1　样式 .program-review-actions button
121.1　样式 .program-review-actions button:first-child
122.1　样式 .program-review-actions button:disabled,body #composer .program-review-open:disabled
123.1　条件或定义 @media (max-width:480px)
124.2　样式 body dialog.program-draft-review[open]
125.2　样式 .program-review-copies
126.2　样式 .program-review-copy
127.2　样式 .program-review-actions
128.2　样式 .program-review-actions button:first-child
130.1　条件或定义 @media (max-height:260px)
131.2　样式 body dialog.program-draft-review[open]
136.2　样式 .program-draft-review header
137.2　样式 .program-draft-review h2
138.2　样式 .program-draft-review header p
139.2　样式 .program-review-copies
140.2　样式 .program-review-copy
141.2　样式 .program-review-copy h3
142.2　样式 .program-review-text
143.2　样式 .program-review-actions
144.2　样式 .program-review-actions button
145.2　样式 .program-review-actions button:first-child
```

## program-icons.mjs

`核心/OS/Client/Desktop/ui/program-icons.mjs`

产品与共享层 · 原清单未列入 · 直接引用 module-dock.mjs、module-titlebar.mjs、program-agent-surface.mjs、program-agent-window.mjs、surface-menu.mjs 等 11 处

```text
14.10　标记 path
15.12　标记 path
16.9　标记 rect
16.58　标记 path
16.93　标记 rect
16.143　标记 rect
17.12　标记 rect
17.63　标记 path
19.13　标记 circle
19.47　标记 path
19.77　标记 path
20.14　标记 circle
20.45　标记 path
21.10　标记 path
22.14　标记 rect
22.63　标记 path
23.17　标记 path
24.13　标记 path
25.13　标记 rect
25.63　标记 rect
25.116　标记 path
26.16　标记 rect
26.65　标记 path
27.10　标记 path
28.15　标记 rect
28.64　标记 path
29.14　标记 path
29.60　标记 circle
30.14　标记 circle
30.45　标记 path
41.16　创建或交互 target.ownerDocument.createElementNS　'svg'
42.3　创建或交互 icon.setAttribute　'viewBox'
43.3　创建或交互 icon.setAttribute　'aria-hidden'
44.3　创建或交互 icon.setAttribute　'focusable'
45.3　创建或交互 icon.setAttribute　'fill'
46.3　创建或交互 icon.setAttribute　'stroke'
48.5　创建或交互 icon.setAttribute　'stroke-width'
49.5　创建或交互 icon.setAttribute　'stroke-linecap'
50.5　创建或交互 icon.setAttribute　'stroke-linejoin'
52.3　动态状态 icon.innerHTML　programIconShapes[shape]
53.3　创建或交互 target.querySelector　':scope > svg'
55.3　动态状态 target.dataset.programIcon　program
```

## program-image-jobs.mjs

`核心/OS/Client/Desktop/ui/program-image-jobs.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button · 直接引用 program-agent-overlay.mjs

```text
18.3　动态状态 root.hidden　true
27.4　动态状态 root.hidden　!rows.length
27.65　创建或交互 root.replaceChildren
29.15　创建或交互 doc.createElement　'div'
29.46　创建或交互 doc.createElement　'span'
29.72　动态状态 row.className　'program-image-job'
32.14　创建或交互 doc.createElement　'button'
32.58　动态状态 b.className　'ui-outline'
32.144　动态状态 b.disabled　op==='resume'&&j.unknown>0
33.6　动态状态 b.onclick　async()=>{ if(!current(own)||b.disabled)return;b.disabled=true; try{await read('job_control',{jobId:j.id,operation:op});if(curr…
34.43　动态状态 b.disabled　true
37.15　动态状态 b.disabled　false
53.37　动态状态 root.hidden　true
53.54　创建或交互 root.replaceChildren
```

## program-menu.css

`核心/OS/Client/Desktop/ui/program-menu.css`

产品与共享层 · 原登记消费 token.glass · 直接引用 browser-guard.html

```text
1.1　样式 :root
1.7　变量 --program-icon-size　48px
1.32　变量 --program-bar-height　60px
1.58　变量 --program-bar-gutter　8px
2.1　样式 .program-menu
8.1　样式 .program-menu::before
13.1　样式 .program-menu[data-expanded]::before
14.1　样式 button.program-icon-button
20.1　样式 .program-icon-image
24.1　样式 .program-icon-button::after
29.1　样式 .program-icon-button:is(:hover,:focus-visible)::after
30.1　样式 .program-icon-button:is(:hover,:focus-visible) .program-icon-image
31.1　样式 .program-icon-button:active .program-icon-image
32.1　样式 .program-icon-button:focus-visible,.program-menu-panel button:focus-visible
33.1　样式 .program-readout
38.1　样式 .program-menu>.program-readout
42.1　样式 .program-menu[data-expanded]>.program-readout
43.1　样式 .program-menu-panel
49.1　样式 .program-menu[data-expanded] .program-menu-panel
50.1　样式 .program-menu-tools,.program-menu-sections
51.1　样式 .program-menu-tools:not(:empty)+.program-menu-sections:not(:empty)
52.1　样式 .program-menu-status
53.1　样式 .program-menu-panel :is(.program-section,.program-action)
57.1　样式 .program-menu-panel button:is(:hover,:focus-visible,[aria-current=page])
58.1　样式 .program-menu .program-menu-panel
59.1　样式 .program-menu-sections
60.1　样式 .program-menu-panel .program-section
61.1　样式 .program-section svg
62.1　样式 .program-section::after
63.1　样式 .program-section[aria-current=page]::after
64.1　样式 .program-menu-tools
65.1　样式 .program-menu-sections:not(:empty)+.program-menu-tools:not(:empty)
66.1　样式 .program-menu-status
67.1　条件或定义 @media(max-width:640px)
67.25　样式 .program-menu-status
67.59　样式 .program-menu .program-menu-panel
68.1　样式 .program-menu-tools:empty,.program-menu-sections:empty,.program-menu [hidden]
69.1　样式 .reduce-motion .program-menu::before,.reduce-motion :is(.program-menu-panel,.program-icon-image,.program-readout),.reduce-motion .program-icon-button::after
70.1　条件或定义 @media(prefers-reduced-motion:reduce)
70.39　样式 .program-menu::before,.program-menu-panel,.program-icon-image,.program-readout,.program-icon-button::after
```

## program-menu.mjs

`核心/OS/Client/Desktop/ui/program-menu.mjs`

产品与共享层 · 原清单未列入

```text
5.10　标记 rect
5.57　标记 rect
5.105　标记 rect
5.154　标记 rect
6.12　标记 path
6.60　标记 circle
6.91　标记 rect
7.8　标记 rect
7.57　标记 rect
7.105　标记 rect
7.152　标记 path
8.11　标记 rect
8.59　标记 rect
8.108　标记 path
14.62　创建或交互 doc.body.classList.contains　'reduce-motion'
18.3　动态状态 node.hidden　!text
33.2　创建或交互 doc.addEventListener　'visibilitychange'
33.49　创建或交互 reduced.addEventListener　'change'
51.18　创建或交互 doc.querySelector　'[data-program-menu-style]'
52.15　创建或交互 doc.createElement　'link'
54.3　动态状态 sheet.dataset.programMenuStyle　''
56.36　创建或交互 doc.createElement　tag
56.59　动态状态 node.className　cls
57.13　界面构造 make　make('nav','program-menu')
57.48　界面构造 make　make('button','program-icon-button')
58.14　界面构造 make　make('img','program-icon-image')
58.53　界面构造 make　make('div','program-menu-panel')
59.13　界面构造 make　make('div','program-menu-status')
59.53　界面构造 make　make('div','program-menu-tools')
59.99　界面构造 make　make('div','program-menu-sections')
63.2　创建或交互 destinations.setAttribute　'role'
63.44　创建或交互 local.setAttribute　'role'
63.79　创建或交互 local.setAttribute　'aria-label'
64.2　动态状态 root.dataset.program　kind
64.28　创建或交互 root.setAttribute　'aria-label'
65.24　动态状态 trigger.dataset.programIcon　kind
65.57　创建或交互 trigger.setAttribute　'aria-label'
66.2　创建或交互 trigger.setAttribute　'aria-controls'
66.39　动态状态 panel.id　'program-operations-'+kind
66.76　创建或交互 trigger.setAttribute　'aria-expanded'
67.21　创建或交互 icon　ownerKind
69.2　动态状态 panel.inert　true
70.16　界面构造 make　make('span','program-readout')
71.2　创建或交互 readout.setAttribute　'aria-hidden'
74.2　创建或交互 root.addEventListener　'pointerenter'
75.2　创建或交互 root.addEventListener　'pointerleave'
76.2　创建或交互 root.addEventListener　'focusin'
76.40　创建或交互 root.addEventListener　'focusout'
77.26　动态状态 info.hidden　false
81.3　动态状态 info.hidden　!summary||!statusInPanel
81.69　动态状态 trigger.dataset.tip　tip
82.14　创建或交互 trigger.setAttribute　'aria-description'
84.3　创建或交互 trigger.setAttribute　'aria-label'
95.37　创建或交互 icon　ownerKind
95.81　创建或交互 icon　ownerKind
96.4　创建或交互 root.setAttribute　'aria-label'
96.59　创建或交互 destinations.setAttribute　'aria-label'
101.4　创建或交互 destinations.replaceChildren　...items.map(item=>{ const b=make('button','program-section');b.type='button';b.dataset.programSection=item.id;b.setAttribute('…
102.13　界面构造 make　make('button','program-section')
102.62　动态状态 b.dataset.programSection　item.id
102.95　创建或交互 b.setAttribute　'aria-label'
103.5　动态状态 b.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true">'+sectionIcons[item.id]+'</svg>'
103.18　标记 svg
104.24　动态状态 b.dataset.tip　item.label
105.23　创建或交互 b.setAttribute　'aria-current'
106.5　动态状态 b.onclick　async()=>{ if(pending)return;pending=true; try{const value=await sections({choice:item.id});if(value?.ok===false)throw Error(va…
119.3　创建或交互 trigger.setAttribute　'aria-expanded'
119.54　创建或交互 root.toggleAttribute　'data-expanded'
120.3　动态状态 panel.inert　!next
126.16　界面构造 make　make('button','program-action')
127.3　动态状态 button.onclick　run
129.2　创建或交互 panel.addEventListener　'wheel'
135.2　动态状态 trigger.onclick　()=>{ trigger.focus({preventScroll:true}); setOpen(!expanded); }
139.2　动态状态 trigger.onpointerenter　trigger.onfocus=describe
139.25　动态状态 trigger.onfocus　describe
140.2　动态状态 trigger.onkeydown　event=>{ if(event.key==='ArrowDown'){ event.preventDefault();setOpen(true); (panel.querySelector('button:not(:disabled):not([hi…
143.5　创建或交互 panel.querySelector　'button:not(:disabled):not([hidden])'
149.2　创建或交互 root.addEventListener　'keydown'
159.2　创建或交互 win.addEventListener　'pagehide'
```

## providers-page.mjs

`核心/OS/Client/Desktop/ui/providers-page.mjs`

产品与共享层 · 原登记消费 fb.inline-feedback · 直接引用 connection.mjs

```text
10.13　创建或交互 document.getElementById　id
22.10　创建或交互 box.classList.toggle　'error'
28.59　创建或交互 box?.classList.contains　'error'
37.45　创建或交互 [...$('providers-body').querySelectorAll('.key-line')].find(n=>n.dataset.keyId===id)?.querySelector　'.key-line-fetch'
37.49　创建或交互 $('providers-body').querySelectorAll　'.key-line'
62.91　创建或交互 $('providers-body').querySelector　'[data-armed=true]'
75.30　创建或交互 el　'input'
76.14　创建或交互 el　'button'
77.3　创建或交互 input.addEventListener　'keydown'
79.10　创建或交互 el　'div'
79.62　创建或交互 el　'button'
82.15　创建或交互 el　'input'
83.14　创建或交互 el　'button'
92.3　创建或交互 input.addEventListener　'keydown'
94.10　创建或交互 el　'div'
94.66　创建或交互 el　'button'
98.3　创建或交互 [...$('providers-body').querySelectorAll('.key-line')].find(n=>n.dataset.keyId===id)?.querySelector　'.key-line-edit'
98.7　创建或交互 $('providers-body').querySelectorAll　'.key-line'
105.16　创建或交互 el　'select'
105.59　创建或交互 el　'input'
106.13　创建或交互 el　'input'
107.72　创建或交互 el　'label'
108.13　创建或交互 el　'input'
109.19　创建或交互 el　'input'
109.81　创建或交互 el　'label'
110.14　创建或交互 el　'p'
113.66　创建或交互 select.replaceChildren　...presets().map(p=>new Option(p.name,p.id))
118.4　动态状态 protocolField.hidden　p?.id!=='custom'
122.3　创建或交互 select.addEventListener　'change'
126.3　创建或交互 key.addEventListener　'input'
126.61　动态状态 confirm.hidden　!key.value.trim()
127.14　创建或交互 el　'button'
135.41　动态状态 confirm.hidden　true
140.16　创建或交互 el　'button'
149.42　动态状态 confirm.hidden　true
153.16　创建或交互 el　'button'
154.10　创建或交互 el　'div'
154.79　创建或交互 el　'div'
154.107　创建或交互 el　'label'
154.152　创建或交互 el　'label'
154.193　创建或交互 el　'label'
154.246　创建或交互 el　'label'
154.316　创建或交互 el　'div'
155.34　创建或交互 e.node.querySelectorAll　'input,select,button'
155.81　动态状态 n.disabled　busy
155.97　动态状态 save.disabled　busy||e.stale
155.125　动态状态 reload.hidden　!e.stale
156.3　创建或交互 e.node.addEventListener　'keydown'
162.3　动态状态 line.dataset.editable　'true'
163.21　创建或交互 el　'button'
163.181　创建或交互 line.querySelector　'.key-line-x'
171.14　创建或交互 el　'button'
172.4　创建或交互 el　'span'
172.41　创建或交互 svg　'chevron'
173.4　创建或交互 el　'strong'
174.10　创建或交互 el　'span'
175.4　创建或交互 el　'span'
175.57　创建或交互 el　'span'
176.19　创建或交互 el　'div'
177.15　创建或交互 el　'p'
178.76　创建或交互 el　'div'
179.16　创建或交互 el　'button'
180.29　创建或交互 el　'button'
181.5　创建或交互 el　'button'
182.10　创建或交互 el　'div'
186.37　创建或交互 el　'select'
190.14　创建或交互 el　'input'
191.13　创建或交互 el　'input'
192.13　创建或交互 el　'input'
193.19　创建或交互 el　'label'
193.69　创建或交互 el　'label'
194.18　创建或交互 el　'label'
195.61　创建或交互 el　'label'
197.21　动态状态 nameField.hidden　p.id!=='custom'
197.54　动态状态 urlField.hidden　!p.editable_base
197.87　动态状态 protocolField.hidden　p.id!=='custom'
199.3　创建或交互 select.addEventListener　'change'
200.16　创建或交互 el　'button'
214.3　创建或交互 key.addEventListener　'keydown'
215.3　创建或交互 url.addEventListener　'keydown'
216.10　创建或交互 el　'div'
216.42　创建或交互 el　'div'
216.70　创建或交互 el　'label'
223.38　创建或交互 $('provider-add-area').replaceChildren　addForm
224.3　创建或交互 $('providers-body').replaceChildren　...(list.length?[el('div',{class:'settings-area provider-list'},...list.map(card))]:[])
224.56　创建或交互 el　'div'
228.18　创建或交互 addForm.querySelectorAll　'input,select,button'
228.66　动态状态 e.disabled　busy||!!editing
230.18　创建或交互 $('providers-body').querySelectorAll　'[data-armed=true]'
230.76　创建或交互 b.style.setProperty　'--arm-delay'
231.3　创建或交互 $('providers-pool').replaceChildren　poolArea({title:'服务商模型池',models,disabled:busy||!!editing,empty:list.length?'暂无模型':'添加服务商后可获取模型',onEdit:ctx.editModel,onRemove:m…
```

## receipt-preview.mjs

`核心/OS/Client/Desktop/ui/receipt-preview.mjs`

产品与共享层 · 原清单未列入 · 直接引用 brief-projection.mjs、work-surface.mjs

```text
1.1　界面模块 receipt-preview.mjs
```

## recovered-sends.mjs

`核心/OS/Client/Desktop/ui/recovered-sends.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
15.13　创建或交互 el　'div'
15.77　动态状态 root.hidden　true
15.94　创建或交互 root.setAttribute　'aria-label'
17.31　动态状态 button.disabled　true
17.121　动态状态 button.disabled　false
19.89　动态状态 root.hidden　!rows.length
19.114　创建或交互 root.replaceChildren
20.17　创建或交互 el　'details'
20.39　创建或交互 el　'summary'
22.67　创建或交互 el　'section'
22.114　创建或交互 el　'p'
23.15　创建或交互 el　'details'
23.35　创建或交互 el　'summary'
23.64　创建或交互 el　'textarea'
23.132　创建或交互 text.setAttribute　'aria-label'
24.53　创建或交互 el　'p'
27.19　创建或交互 el　'div'
27.71　创建或交互 el　'button'
27.101　创建或交互 el　'button'
28.5　动态状态 restore.onclick　()=>act(restore,()=>onRestore(entry))
28.59　动态状态 discard.onclick　()=>act(discard,()=>onDiscard(entry))
30.20　创建或交互 el　'p'
30.54　动态状态 identity.className　'recovered-send-identity'
31.31　创建或交互 el　'button'
31.75　动态状态 confirm.onclick　()=>act(confirm,async()=>{if(!await onCheck(entry))throw Error('暂未查到接收结果，原消息继续保留。');})
```

## report-surface.mjs

`核心/OS/Client/Desktop/ui/report-surface.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon、fb.toast · 直接引用 conversation.mjs、program-agent-overlay.mjs

```text
16.15　创建或交互 document.createElement　'section'
16.49　动态状态 viewer.id　'document-viewer'
16.77　动态状态 viewer.className　'scoped-report-surface'
16.118　动态状态 viewer.hidden　true
16.137　创建或交互 viewer.setAttribute　'role'
16.174　创建或交互 viewer.setAttribute　'aria-modal'
16.215　创建或交互 viewer.setAttribute　'aria-label'
17.2　动态状态 viewer.innerHTML　'<div class="document-header"><div class="document-heading"><h2 id="document-title">报告</h2><p id="document-meta" hidden></p></d…
17.20　标记 div.document-header
17.49　标记 div.document-heading
17.79　标记 h2#document-title
17.110　标记 p#document-meta
17.149　标记 button#previous-document.quiet.ui-icon-button　上一份报告 · 上一份报告 · button
17.263　标记 svg
17.307　标记 path
17.349　标记 button#next-document.quiet.ui-icon-button　下一份报告 · 下一份报告 · button
17.459　标记 svg
17.503　标记 path
17.544　标记 button#minimize-document.quiet.ui-icon-button　最小化报告 · 最小化报告 · button
17.651　标记 svg
17.695　标记 path
17.730　标记 button#close-document.quiet.ui-icon-button　关闭报告 · 关闭报告 · button
17.832　标记 svg
17.876　标记 path
17.929　标记 p#document-status　status
17.978　标记 article#document-content　报告正文
17.1050　标记 iframe#document-html　HTML 报告
36.20　创建或交互 document.querySelectorAll　'[data-report-key]'
40.19　创建或交互 document.querySelectorAll　'[data-report-id]'
44.20　创建或交互 document.querySelector　selector
50.51　动态状态 node.inert　false
54.7　创建或交互 document.querySelector　'dialog:modal'
62.92　动态状态 document.body.dataset.scopedReportOpen　visible
68.62　动态状态 node.inert　true
70.26　创建或交互 document.querySelector　'dialog:modal'
72.22　创建或交互 viewer.querySelector　'#document-content:not([hidden]), #close-document'
83.2　创建或交互 window.addEventListener　'keydown'
84.2　创建或交互 viewer.addEventListener　'wheel'
```

## reports.mjs

`核心/OS/Client/Desktop/ui/reports.mjs`

产品与共享层 · 原登记实现 fb.toast · 直接引用 companion.mjs、report-surface.mjs、app.mjs

```text
144.14　创建或交互 document.getElementById　'status-rail'
145.14　创建或交互 document.createElement　'div'
145.49　创建或交互 document.createElement　'button'
145.87　创建或交互 document.createElement　'div'
145.121　创建或交互 document.createElement　'section'
146.3　动态状态 root.id　'report-orb'
146.24　动态状态 root.className　'rail-orb report-orb'
146.61　动态状态 root.dataset.pill　'hover'
146.87　动态状态 root.hidden　true
147.3　动态状态 ball.id　'report-ball'
147.44　动态状态 ball.className　'plan-ball report-ball'
147.83　创建或交互 ball.setAttribute　'aria-expanded'
147.126　创建或交互 ball.setAttribute　'aria-controls'
151.3　动态状态 ball.innerHTML　'<svg class="plan-ring" viewBox="0 0 44 44" aria-hidden="true"><circle class="plan-track" cx="22" cy="22" r="20"/><circle class…
151.19　标记 svg.plan-ring
151.81　标记 circle.plan-track
151.132　标记 circle.plan-arc
151.204　标记 svg.plan-glyph.report-glyph
151.280　标记 path.l1
151.327　标记 path.l2
151.363　标记 path.l3
151.425　标记 span.plan-sparks
151.470　标记 i
151.477　标记 i
151.484　标记 i
151.491　标记 i
151.498　标记 i
151.505　标记 i
151.519　标记 b.report-count
152.3　动态状态 pill.className　'plan-pill'
152.30　动态状态 pill.innerHTML　'<span class="plan-track-text"><span class="plan-line"></span></span><small></small>'
152.46　标记 span.plan-track-text
152.76　标记 span.plan-line
152.114　标记 small
154.3　动态状态 pop.id　'report-pop'
154.23　创建或交互 pop.setAttribute　'aria-label'
154.59　动态状态 pop.hidden　true
159.16　创建或交互 document.getElementById　'document-viewer'
160.94　创建或交互 reader.toggleAttribute　'data-report-entry'
167.58　动态状态 pop.hidden　true
167.74　创建或交互 ball.setAttribute　'aria-expanded'
169.16　创建或交互 document.createElement　'header'
169.49　动态状态 head.className　'plan-head'
170.13　创建或交互 document.createElement　'h2'
171.16　创建或交互 document.createElement　'p'
171.44　动态状态 meta.className　'plan-progress-text'
173.16　创建或交互 document.createElement　'ol'
173.45　动态状态 list.className　'report-list'
175.18　创建或交互 document.createElement　'li'
175.49　创建或交互 document.createElement　'button'
176.23　动态状态 b.className　'report-item'
176.49　动态状态 b.dataset.reportKey　handle.key
176.80　动态状态 b.dataset.state　handle.state
177.7　创建或交互 b.setAttribute　'aria-pressed'
178.17　创建或交互 document.createElement　'span'
178.48　动态状态 tag.className　'report-format'
179.19　创建或交互 document.createElement　'strong'
180.19　创建或交互 document.createElement　'small'
181.33　动态状态 b.onclick　()=>activate(handle.key)
183.5　创建或交互 pop.replaceChildren　head
186.58　动态状态 root.hidden　hidden
192.5　创建或交互 ball.querySelector　'.report-count'
193.5　动态状态 root.dataset.unread　String(unread>0)
194.5　动态状态 root.dataset.active　String(unread>0)
195.5　创建或交互 root.style.setProperty　'--dash'
196.5　创建或交互 ball.setAttribute　'aria-label'
197.5　创建或交互 pill.querySelector　'.plan-line'
197.63　创建或交互 pill.querySelector　'small'
198.51　创建或交互 root.classList.remove　'pop'
198.102　创建或交互 root.classList.add　'pop'
203.3　动态状态 ball.onclick　()=>{const target=handles.find(h=>!h.read&&h.state!=='open')||handles[0];if(target)activate(target.key);}
212.3　创建或交互 document.addEventListener　'workspace-report-handles-change'
213.3　创建或交互 document.addEventListener　'pointerdown'
214.3　创建或交互 window.addEventListener　'keydown'
227.15　创建或交互 document.getElementById　id
228.43　创建或交互 target.addEventListener　type
317.23　创建或交互 document.createElement　'nav'
318.3　动态状态 usageRangeNav.id　'usage-range-tabs'
319.3　动态状态 usageRangeNav.className　'usage-range-tabs'
320.3　创建或交互 usageRangeNav.setAttribute　'role'
321.3　创建或交互 usageRangeNav.setAttribute　'aria-label'
322.3　动态状态 usageRangeNav.hidden　true
324.15　创建或交互 document.createElement　'button'
326.5　创建或交互 btn.setAttribute　'role'
327.5　动态状态 btn.dataset.range　item.id
328.5　创建或交互 btn.setAttribute　'aria-selected'
330.5　动态状态 btn.onclick　()=>{ if(usageRange===item.id)return; usageRange=item.id; syncUsageRangeUI(); usageRead++;usageLedger=null;usageLoading=false;u…
339.20　创建或交互 viewer?.querySelector　'.document-heading'
345.5　动态状态 usageRangeNav.hidden　!isUsage
346.22　创建或交互 usageRangeNav.querySelectorAll　'button'
347.7　创建或交互 btn.setAttribute　'aria-selected'
381.5　动态状态 viewer.dataset.usageScope　scopeNow
382.5　动态状态 viewer.dataset.usageOwner　shown.program||shown.kind||'home'
419.102　动态状态 viewer.hidden　true
420.5　动态状态 $('document-html').hidden　true
420.65　创建或交互 viewer.setAttribute　'aria-busy'
442.57　动态状态 iframe.hidden　false
445.25　动态状态 iframe.hidden　true
445.44　创建或交互 iframe.addEventListener　'load'
451.5　创建或交互 $('document-viewer').style.setProperty　'--doc-left-room'
479.95　动态状态 viewer.dataset.kind　id===USAGE?'usage':'report'
479.143　动态状态 $('document-meta').hidden　true
480.32　创建或交互 viewer.setAttribute　'aria-busy'
480.113　动态状态 $('document-status').hidden　false
480.147　动态状态 $('document-content').hidden　true
480.181　动态状态 $('document-html').hidden　true
482.109　动态状态 viewer.hidden　false
493.125　动态状态 $('document-meta').hidden　id===USAGE
495.87　动态状态 $('document-content').hidden　html
498.19　动态状态 $('document-status').hidden　true
501.80　创建或交互 document.createElement　'button'
501.133　动态状态 retry.className　'hx-page'
501.184　动态状态 retry.onclick　()=>void open({id,task_id:requestTask,history:fromHistory},fallback).catch(err=>{status.textContent=err?.message||'读取失败';})
501.322　动态状态 status.hidden　false
502.33　创建或交互 viewer.setAttribute　'aria-busy'
510.18　动态状态 toastNode.hidden　true
515.21　创建或交互 toastNode.classList.remove　'away'
523.7　创建或交互 toastNode.classList.add　'away'
526.65　动态状态 toastNode.hidden　true
533.49　创建或交互 toastText.replaceChildren　feedbackContent(text)
535.5　创建或交互 toastNode.classList.toggle　'error'
535.47　动态状态 toastNode.hidden　false
535.70　创建或交互 toastNode.classList.remove　'away'
542.17　创建或交互 document.getElementById　'toast'
542.51　创建或交互 document.createElement　'div'
543.7　动态状态 toastNode.id　'toast'
543.77　创建或交互 toastNode.setAttribute　'aria-atomic'
543.122　创建或交互 toastNode.classList.add　'ui-feedback'
543.161　创建或交互 toastNode.setAttribute　'role'
543.201　动态状态 toastNode.hidden　true
544.17　创建或交互 document.createElement　'div'
544.47　动态状态 toastText.className　'ui-feedback-body'
550.19　创建或交互 document.createElement　'button'
550.72　动态状态 close.className　'quiet ui-feedback-close'
550.136　创建或交互 close.setAttribute　'aria-label'
551.7　动态状态 close.onclick　()=>{clearTimeout(toastTimer);const focused=toastNode.contains(document.activeElement);toastNode.hidden=true;if(toastQueue.leng…
551.108　动态状态 toastNode.hidden　true
552.7　创建或交互 toastNode.addEventListener　'keydown'
553.7　创建或交互 toastNode.replaceChildren　toastText
583.7　动态状态 entry.id　id
638.3　动态状态 $('minimize-document').onclick　onMinimizeClick
638.50　动态状态 $('close-document').onclick　onCloseClick
652.5　动态状态 $('previous-document').hidden　!many
652.41　动态状态 $('next-document').hidden　!many
655.3　动态状态 $('previous-document').onclick　onPrevClick
655.46　动态状态 $('next-document').onclick　onNextClick
677.60　动态状态 $('minimize-document').onclick　null
678.54　动态状态 $('close-document').onclick　null
679.56　动态状态 $('previous-document').onclick　null
680.52　动态状态 $('next-document').onclick　null
```

## request-records.mjs

`核心/OS/Client/Desktop/ui/request-records.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button、ctrl.pagination、fb.inline-feedback、ctrl.control-icon · 直接引用 settings-controller.mjs

```text
91.14　创建或交互 doc.getElementById　id
92.18　创建或交互 $('request-sources').querySelectorAll　'button'
93.20　创建或交互 $('request-range')?.querySelectorAll　'button'
96.26　创建或交互 $('request-summary').replaceChildren　...items.map(([k,v,detail])=>{const d=doc.createElement('div'),dt=doc.createElement('dt'),dd=doc.createElement('dd');dt.textCon…
96.101　创建或交互 doc.createElement　'div'
96.129　创建或交互 doc.createElement　'dt'
96.156　创建或交互 doc.createElement　'dd'
96.227　动态状态 dd.className　'metric-unreported'
96.283　创建或交互 doc.createElement　'small'
96.310　动态状态 small.className　'usage-sub'
99.36　动态状态 box.hidden　source!=='local'||!(result?.models?.length)
99.106　创建或交互 box.replaceChildren
100.49　创建或交互 doc.createElement　'button'
100.93　动态状态 b.className　'request-chip'
100.120　创建或交互 b.setAttribute　'aria-pressed'
100.177　创建或交互 doc.createElement　'strong'
100.210　创建或交互 doc.createElement　'small'
100.367　动态状态 b.onclick　pick
101.3　创建或交互 box.replaceChildren　...result.models.map(m=>card(m,m.name||'未知模型',model===m.name,()=>{model=model===m.name?'':m.name;page=1;void load();}))
104.3　创建或交互 $('request-rows').replaceChildren　...list.map(r=>{const v=requestRow(r,source),tr=doc.createElement('tr');if(v.title)tr.title=v.title;tr.dataset.usageStatus=v.us…
104.85　创建或交互 doc.createElement　'tr'
104.137　动态状态 tr.dataset.usageStatus　v.usageStatus
104.174　动态状态 tr.dataset.outcome　v.outcome
105.225　创建或交互 doc.createElement　'td'
105.249　动态状态 td.className　cls
112.11　动态状态 host.dataset.loading　'true'
120.111　动态状态 $('request-empty').hidden　false
130.4　动态状态 $('request-empty').hidden　(result.rows||[]).length>0
132.108　动态状态 $('request-empty').hidden　true
136.23　创建或交互 b.setAttribute　'aria-selected'
137.25　创建或交互 b.setAttribute　'aria-selected'
138.137　动态状态 $('request-role-head').hidden　source!=='local'
140.14　动态状态 numbers.dataset.pending　String(pending&&!total)
142.3　动态状态 $('request-prev').disabled　pending||page<=1
142.47　动态状态 $('request-next').disabled　pending||page*SIZE>=total
144.22　动态状态 b.onclick　()=>{if(source===b.dataset.source)return;source=b.dataset.source;page=1;model='';role='';void load();}
145.24　动态状态 b.onclick　()=>{const value=Number(b.dataset.days);if(value===days)return;days=value;page=1;model='';role='';paint();void load();}
147.2　动态状态 $('request-prev').onclick　()=>{if(!pending&&page>1){page--;void load();}}
148.2　动态状态 $('request-next').onclick　()=>{if(!pending&&page*SIZE<total){page++;void load();}}
149.2　动态状态 $('request-reload').onclick　()=>void load()
```

## reveal.mjs

`核心/OS/Client/Desktop/ui/reveal.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
51.2　创建或交互 doc.addEventListener　'pointermove'
52.2　创建或交互 doc.addEventListener　'pointerout'
53.2　创建或交互 composer.addEventListener　'focusout'
```

## role-settings.mjs

`核心/OS/Client/Desktop/ui/role-settings.mjs`

产品与共享层 · 原清单未列入 · 直接引用 settings-controller.mjs

```text
13.16　创建或交互 doc.getElementById　'avatar-eyra'
16.3　创建或交互 preview.classList.add　'role-ring'
18.3　创建或交互 doc.getElementById('avatar-eyra-img').classList.add　'role-face'
18.3　创建或交互 doc.getElementById　'avatar-eyra-img'
23.3　动态状态 preview.dataset.role　'matrix'
24.3　动态状态 preview.dataset.ringEffect　roles.matrix?.ring||'pulse'
25.3　动态状态 preview.dataset.haloLive　'true'
```

## runtime-immune.mjs

`核心/OS/Client/Desktop/ui/runtime-immune.mjs`

产品与共享层 · 原登记实现 token.severity · 直接引用 library-preview.mjs、hub-window.mjs、reports.mjs、system-notices.mjs、app.mjs

```text
261.3　创建或交互 target.addEventListener　name
411.2　创建或交互 win.document.addEventListener　'workspace-view-change'
497.2　创建或交互 win.addEventListener　'error'
498.2　创建或交互 win.addEventListener　'unhandledrejection'
592.2　创建或交互 win.document?.addEventListener　'visibilitychange'
618.29　创建或交互 win.addEventListener　type
```

## scroll-edges.mjs

`核心/OS/Client/Desktop/ui/scroll-edges.mjs`

产品与共享层 · 原登记实现 motion.edge-trim · 直接引用 library-preview.mjs、conversation.mjs、prompts.mjs、reports.mjs、settings.mjs 等 7 处

```text
31.3　动态状态 root.dataset.scrollEdges　signature
31.38　创建或交互 root.classList.add　'soft-scroll'
31.72　动态状态 root.style.clipPath　''
32.3　动态状态 root.style.maskImage　root.style.webkitMaskImage=scrolls?'':'none'
32.24　动态状态 root.style.webkitMaskImage　scrolls?'':'none'
33.3　创建或交互 root.style.setProperty　'--fade-top'
33.53　创建或交互 root.style.setProperty　'--fade-bottom'
41.153　创建或交互 node.classList.remove　'retiring'
45.3　创建或交互 node.classList.add　'retiring'
47.18　创建或交互 node.classList.remove　'retiring'
81.196　创建或交互 node.querySelectorAll　selector
84.118　创建或交互 node.querySelectorAll　selector
90.3　创建或交互 doc?.addEventListener　'visibilitychange'
94.3　创建或交互 root.addEventListener　'input'
95.138　创建或交互 event.target.querySelectorAll　'.plan-phases,.transcript-detail'
96.3　创建或交互 root.addEventListener　'scroll'
97.3　创建或交互 root.addEventListener　'toggle'
99.22　创建或交互 root.querySelectorAll　selector
99.83　创建或交互 win.addEventListener　'resize'
```

## send-queue.mjs

`核心/OS/Client/Desktop/ui/send-queue.mjs`

产品与共享层 · 原清单未列入 · 直接引用 app.mjs

```text
1.1　界面模块 send-queue.mjs
```

## send-recovery.mjs

`核心/OS/Client/Desktop/ui/send-recovery.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button · 直接引用 app.mjs

```text
16.14　创建或交互 el　'div'
16.62　动态状态 root.hidden　true
16.79　创建或交互 root.setAttribute　'aria-label'
25.98　创建或交互 root.replaceChildren
26.19　创建或交互 el　'div'
26.66　创建或交互 el　'span'
26.134　创建或交互 el　'div'
27.5　创建或交互 note.setAttribute　'role'
29.17　创建或交互 el　'button'
29.89　创建或交互 el　'button'
29.148　动态状态 discard.hidden　!editable
29.173　动态状态 retry.disabled　checking||!editable&&!onCheck
30.18　创建或交互 retry.setAttribute　'data-tip'
31.5　动态状态 retry.onclick　async()=>{try{current();checking=!editable;const pending=editable?onRetry(queue):onCheck(queue);paint();const accepted=await pe…
32.5　动态状态 discard.onclick　()=>act(()=>{current();queue.discard(entry.request_id);})
```

## setup-guidance.mjs

`核心/OS/Client/Desktop/ui/setup-guidance.mjs`

产品与共享层 · 原清单未列入 · 直接引用 eyra-state.mjs

```text
1.1　界面模块 setup-guidance.mjs
```

## shared-draft.mjs

`核心/OS/Client/Desktop/ui/shared-draft.mjs`

产品与共享层 · 原清单未列入 · 直接引用 program-agent-surface.mjs

```text
1.1　界面模块 shared-draft.mjs
```
