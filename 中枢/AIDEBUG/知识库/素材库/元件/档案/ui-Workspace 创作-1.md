# 界面 · Workspace 创作

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## artist.mjs

`核心/OS/Program/workspace/artist.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 board.mjs

```text
42.14　创建或交互 el　'div'
42.42　动态状态 host.dataset.canvasInput　''
49.15　创建或交互 el　'span'
49.45　创建或交互 el　'span'
50.3　创建或交互 elapsed.setAttribute　'aria-hidden'
50.65　动态状态 live.hidden　true
51.3　创建或交互 avatar.classList.add　'ws-artist'
62.5　动态状态 host.style.left　pos.x+'px'
62.32　动态状态 host.style.bottom　pos.bottom+'px'
63.5　动态状态 mini.dataset.captionSide　pos.flipped?'left':'right'
64.5　创建或交互 mini.style.setProperty　'--caption-room'
77.5　动态状态 host.dataset.open　String(opened)
88.7　动态状态 flight.onfinish　flight.oncancel=settle
88.23　动态状态 flight.oncancel　settle
91.3　创建或交互 avatar.addEventListener　'click'
92.3　创建或交互 avatar.addEventListener　'contextmenu'
97.3　创建或交互 avatar.addEventListener　'pointerdown'
105.46　动态状态 mini.dataset.dragging　'true'
111.3　创建或交互 ctx.signal.addEventListener　'abort'
115.5　创建或交互 ctx.doc.addEventListener　event
117.3　创建或交互 ring.setAttribute　'aria-hidden'
123.5　创建或交互 avatar.toggleAttribute　'data-rest'
125.32　创建或交互 avatar.setAttribute　'data-rest'
132.3　创建或交互 avatar.addEventListener　'pointerenter'
133.3　创建或交互 avatar.addEventListener　'focus'
134.3　创建或交互 avatar.addEventListener　'click'
135.3　动态状态 avatar.dataset.canvasObject　'artist'
135.40　动态状态 avatar.dataset.surface　'artist'
147.5　动态状态 sub.dataset.state　avatar.dataset.state
170.5　动态状态 host.dataset.open　String(opened)
171.5　动态状态 mini.hidden　opened
172.5　动态状态 avatar.dataset.phase　opened?'expanded':'collapsed'
173.5　创建或交互 avatar.setAttribute　'aria-expanded'
182.5　动态状态 mini.dataset.active　String(active)
183.5　动态状态 avatar.dataset.state　active?work.state:warning||blocked?'warn':inbox||s.unseen?'ready':'idle'
184.5　动态状态 avatar.dataset.issue　warning?.state||''
185.5　动态状态 avatar.dataset.draft　String(draft)
198.5　创建或交互 avatar.setAttribute　'aria-label'
201.5　动态状态 badge.hidden　!badge.textContent
211.5　动态状态 details.hidden　!opened&&avatar.dataset.state==='idle'
212.5　动态状态 title.hidden　opened
246.5　创建或交互 avatar.setAttribute　'data-rest'
269.113　创建或交互 host.replaceChildren　mini
```

## board.mjs

`核心/OS/Program/workspace/board.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 workspace.mjs

```text
21.14　创建或交互 el　'div'
22.3　动态状态 note.hidden　true
22.20　创建或交互 note.setAttribute　'role'
42.25　动态状态 note.hidden　false
43.5　创建或交互 note.replaceChildren　el('span','',msg?.message||String(msg))
43.26　创建或交互 el　'span'
44.27　创建或交互 button　title
44.45　动态状态 note.hidden　true
46.26　动态状态 note.hidden　true
63.18　动态状态 note.hidden　true
108.5　创建或交互 owner.setAttribute　'aria-expanded'
122.15　创建或交互 el　'div'
125.5　创建或交互 box.setAttribute　'role'
125.37　动态状态 box.dataset.canvasInput　''
135.17　创建或交互 button　label
136.9　创建或交互 b.setAttribute　'role'
138.22　创建或交互 el　'span'
138.48　动态状态 icon.innerHTML　glyph(label)
139.64　创建或交互 b.classList.add　'ws-section'
145.25　创建或交互 el　'div'
146.13　动态状态 child.dataset.canvasInput　''
146.42　创建或交互 child.setAttribute　'role'
146.76　创建或交互 child.setAttribute　'aria-label'
148.13　动态状态 child.onpointerenter　()=>clearTimeout(leave)
154.39　创建或交互 b.setAttribute　'aria-expanded'
156.30　创建或交互 submenu.querySelector　'button'
159.11　创建或交互 b.setAttribute　'aria-haspopup'
159.50　创建或交互 b.setAttribute　'aria-expanded'
160.11　动态状态 b.onpointerenter　()=>expand(false)
161.11　动态状态 b.onkeydown　e=>{if(e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();expand(true);}}
163.11　动态状态 b.onpointerenter　()=>{clearTimeout(leave);if(submenu)leave=setTimeout(fold,145);}
167.27　创建或交互 panel.querySelectorAll　'button:not(:disabled):not([hidden])'
168.7　创建或交互 panel.addEventListener　'keydown'
184.7　创建或交互 where.setAttribute　'aria-expanded'
186.7　动态状态 box.onDismiss　()=>{unbind();where.setAttribute('aria-expanded','false');}
186.35　创建或交互 where.setAttribute　'aria-expanded'
187.17　创建或交互 box.querySelector　'button[aria-checked="true"]:enabled'
187.75　创建或交互 box.querySelector　'button:enabled'
194.9　创建或交互 box.querySelector　'input,textarea'
194.55　创建或交互 box.querySelector　'[aria-checked="true"]:not(:disabled)'
194.114　创建或交互 box.querySelector　'button:not(:disabled)'
198.17　创建或交互 el　'input'
198.74　创建或交互 input.setAttribute　'aria-label'
201.5　动态状态 input.onkeydown　e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();done();}}
235.55　创建或交互 root.querySelector　'.ws-nav'
283.37　创建或交互 root.setAttribute　'aria-busy'
312.18　创建或交互 root.setAttribute　'aria-busy'
377.34　创建或交互 root.setAttribute　'aria-busy'
382.27　动态状态 note.hidden　true
449.25　动态状态 note.hidden　true
485.3　创建或交互 doc.addEventListener　'keydown'
488.84　创建或交互 doc.querySelector　'dialog:modal'
499.3　创建或交互 doc.addEventListener　'workspace:locate-reference'
503.3　创建或交互 doc.addEventListener　'pointerdown'
507.3　创建或交互 win.addEventListener　'resize'
508.3　创建或交互 win.addEventListener　'focus'
509.3　创建或交互 win.addEventListener　'pagehide'
510.3　创建或交互 root.addEventListener　'pointerdown'
```

## canvas-map.mjs

`核心/OS/Program/workspace/canvas-map.mjs`

产品与共享层 · 原清单未列入 · 直接引用 gallery.mjs

```text
29.15　创建或交互 el　'section'
29.55　创建或交互 el　'canvas'
29.73　创建或交互 el　'footer'
30.17　创建或交互 button　''
31.24　创建或交互 trigger.setAttribute　'aria-label'
32.3　动态状态 trigger.innerHTML　'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15"/></svg>'
32.22　标记 svg
32.66　标记 path
33.29　创建或交互 nav.querySelector　'.ws-find'
34.13　创建或交互 button　'全图'
39.15　创建或交互 el　'small'
46.15　创建或交互 button　''
47.24　创建或交互 close.setAttribute　'aria-label'
48.3　动态状态 close.innerHTML　'<svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14"><path d="M4 4l8 8m0-8-8 8" stroke="currentColor" stroke-wid…
48.20　标记 svg
48.87　标记 path
50.40　动态状态 drawing.tabIndex　0
51.3　创建或交互 drawing.setAttribute　'aria-label'
53.3　动态状态 panel.dataset.canvasInput　''
53.32　创建或交互 panel.setAttribute　'aria-label'
55.15　创建或交互 el　'canvas'
58.5　动态状态 panel.hidden　!on
58.22　创建或交互 trigger.setAttribute　'aria-expanded'
87.58　创建或交互 c.drawImage　plane
91.3　动态状态 drawing.onpointerdown　e=>{ if(!model||e.button!==0)return; const scene=ctx.scene,r=drawing.getBoundingClientRect(),before={...ctx.camera.state}; cons…
102.35　创建或交互 drawing.classList.add　'is-panning'
106.9　创建或交互 drawing.classList.remove　'is-panning'
112.9　创建或交互 drawing.classList.remove　'is-panning'
117.3　动态状态 panel.onkeydown　e=>{ const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key]; if(!delta&&e.key!=='Escape')return;…
```

## character-browser.mjs

`核心/OS/Program/workspace/character-browser.mjs`

产品与共享层 · 原清单未列入 · 直接引用 characters.mjs

```text
31.15　创建或交互 el　'div'
33.3　动态状态 files.tabIndex　0
33.20　创建或交互 files.setAttribute　'aria-label'
35.16　创建或交互 el　'article'
36.5　动态状态 wrap.dataset.index　i
38.41　创建或交互 button　''
39.5　创建或交互 face.setAttribute　'aria-label'
41.17　创建或交互 button　''
45.18　创建或交互 el　'b'
46.44　创建或交互 el　'small'
48.25　创建或交互 el　'span'
51.20　创建或交互 button　count
52.7　创建或交互 toggle.insertAdjacentHTML　'beforeend'
53.7　创建或交互 toggle.setAttribute　'aria-expanded'
55.7　创建或交互 toggle.setAttribute　'aria-label'
57.23　创建或交互 el　'small'
61.17　创建或交互 el　'div'
62.5　创建或交互 strip.setAttribute　'aria-label'
64.40　创建或交互 button　''
65.7　创建或交互 part.setAttribute　'aria-label'
87.13　创建或交互 el　'div'
88.9　动态状态 row.style.top　grid.top(r)+'px'
100.5　创建或交互 stage.style.setProperty　'--cast-columns'
101.5　创建或交互 stage.style.setProperty　'--cast-strip'
102.5　创建或交互 stage.style.setProperty　'--cast-row'
103.5　动态状态 stage.style.height　grid.total+'px'
113.5　创建或交互 mounted.get(r)?.querySelector　'[data-index="'+i+'"] '+selector
121.5　动态状态 stage.style.height　grid.total+'px'
122.35　动态状态 node.style.top　grid.top(r)+'px'
135.3　动态状态 files.onkeydown　navigate
135.28　动态状态 files.onscroll　render
147.5　创建或交互 files.toggleAttribute　'data-list'
148.5　创建或交互 files.setAttribute　'aria-label'
149.5　创建或交互 files.toggleAttribute　'data-solo'
150.5　创建或交互 files.replaceChildren　items.length?stage:empty
```

## character-editor.mjs

`核心/OS/Program/workspace/character-editor.mjs`

产品与共享层 · 原清单未列入 · 直接引用 characters.mjs

```text
7.11　创建或交互 button　''
7.40　动态状态 b.innerHTML　glyph(icon)
8.16　创建或交互 b.setAttribute　'aria-label'
11.15　创建或交互 el　long?'textarea':'input'
13.3　创建或交互 input.setAttribute　'aria-label'
16.15　创建或交互 el　'label'
16.56　创建或交互 el　'span'
27.16　创建或交互 el　'select'
27.29　创建或交互 select.setAttribute　'aria-label'
29.13　创建或交互 el　'option'
32.13　创建或交互 el　'div'
32.43　创建或交互 el　'div'
32.75　创建或交互 el　'div'
33.16　创建或交互 el　'div'
33.48　创建或交互 el　'div'
33.79　创建或交互 el　'div'
34.18　创建或交互 el　'div'
34.52　创建或交互 el　'div'
35.15　创建或交互 el　'small'
35.46　创建或交互 error.setAttribute　'role'
36.36　创建或交互 el　'strong'
36.72　创建或交互 el　'span'
38.13　创建或交互 button　''
39.5　创建或交互 b.setAttribute　'aria-label'
42.3　动态状态 strip.hidden　!multi
46.16　创建或交互 button　index===cover?'封面':'设为封面'
47.5　动态状态 mark.disabled　index===cover
47.33　动态状态 mark.hidden　!multi
48.5　创建或交互 hero.replaceChildren　preview(item,sample,true)
49.26　创建或交互 b.setAttribute　'aria-pressed'
50.17　创建或交互 el　'strong'
51.17　创建或交互 el　'div'
52.24　创建或交互 el　'small'
53.26　创建或交互 button　'采用'
54.5　创建或交互 original.replaceChildren　tools
56.19　创建或交互 el　'div'
58.64　创建或交互 copy.classList.add　'picked'
60.20　创建或交互 el　'small'
60.54　创建或交互 el　'p'
65.30　创建或交互 el　'small'
67.14　创建或交互 button　edit?'保存更改':'存档'
71.5　动态状态 save.disabled　true
75.52　动态状态 save.disabled　false
77.23　创建或交互 button　'删除角色'
78.15　创建或交互 button　'取消'
79.14　创建或交互 el　'small'
82.30　创建或交互 body.replaceChildren　top
```

## characters.css

`核心/OS/Program/workspace/characters.css`

产品与共享层 · 原清单未列入 · 直接引用 workspace.css

```text
2.1　样式 .ws-cast
3.1　样式 #workspace-module-view .ws-cast-shelf
4.3　变量 --cast-limit　clamp(242px,100vh - 234px,496px)
5.3　变量 --cast-radius　var(--ui-radius-control,7px)
10.1　样式 #workspace-module-view .ws-cast-shelf[data-expanded]
11.3　变量 --cast-limit　clamp(258px,100vh - 234px,680px)
14.1　样式 #workspace-module-view .ws-cast-shelf[data-empty]
15.1　样式 #workspace-module-view .ws-cast-shelf[data-folded]
16.1　样式 #workspace-module-view .ws-cast-shelf[data-moving]
17.1　样式 #workspace-module-view .workspace-viewport:has(.iris-chat-layer[data-open=true]) .ws-cast-shelf
20.1　样式 .ws-cast-head
21.1　样式 .ws-cast-head strong
22.1　样式 .ws-cast-head small
23.1　样式 .ws-cast-symbol
24.1　样式 .ws-cast-shelf[data-moving] .ws-cast-head
25.1　样式 #workspace-module-view .ws-cast-shelf .ui-round-control
25.57　变量 --control-size　30px
26.1　样式 #workspace-module-view .ws-cast-shelf .ui-round-control svg[viewBox="0 0 24 24"]
27.1　样式 #workspace-module-view dialog.ws-cast-editor[open]
30.1　样式 .ws-cast-editor::backdrop,.ws-cast-ask::backdrop
31.1　样式 .ws-cast *
32.1　样式 .ws-cast :is(strong,b)
33.1　样式 .ws-cast :is(small,.ws-muted),.ws-muted
34.1　样式 .ws-cast svg
35.1　样式 .ws-cast img
36.1　样式 #workspace-module-view .ws-cast button.ws-cast-icon
37.1　样式 #workspace-module-view .ws-cast button.ws-cast-icon:hover
38.1　样式 .ws-cast-bar,.ws-cast-foot
39.1　样式 .ws-cast-bar>strong,.ws-cast-bar>span:first-child:not(.ws-cast-symbol),.ws-cast-bar>small:first-child,.ws-cast-folder span
42.1　样式 .ws-cast-home,.ws-cast-main
43.1　样式 .ws-cast-side,.ws-cast-samples
44.1　样式 #workspace-module-view button.ws-cast-folder
45.1　样式 .ws-cast-folder small
46.1　样式 .ws-cast-folder svg
47.1　条件或定义 @container cast (width < 280px)
48.3　样式 .ws-cast-folder svg,.ws-cast-symbol
49.3　样式 #workspace-module-view button.ws-cast-folder
50.3　样式 .ws-cast-head small
52.1　条件或定义 @container cast (width < 228px)
53.3　样式 .ws-cast-shelf:not([data-folded]) .ws-cast-head small
54.3　样式 .ws-cast-head,.ws-cast-home>.ws-cast-bar
55.3　样式 #workspace-module-view .ws-cast-shelf .ui-round-control
55.59　变量 --control-size　26px
57.1　样式 #workspace-module-view .ws-cast-groups :is(.ws-cast-picker,button.glass-select)
61.1　样式 #workspace-module-view .ws-cast-groups button.glass-select::after
64.1　条件或定义 @container cast (width < 475px)
65.3　样式 .ws-cast-groups+.ws-cast-side
67.1　条件或定义 @container cast (width >= 475px)
68.3　样式 .ws-cast-home
69.3　样式 .ws-cast-home>.ws-cast-bar
70.3　样式 .ws-cast-home>.ws-cast-side
71.3　样式 #workspace-module-view .ws-cast-home button.ws-cast-folder
72.3　样式 .ws-cast-groups
73.3　样式 .ws-cast-home:not(:has(.ws-cast-side)) .ws-cast-main
75.1　样式 #workspace-module-view button.ws-cast-folder[aria-pressed=true],#workspace-module-view .ws-cast button.ws-cast-save
78.1　样式 #workspace-module-view .ws-cast :is(.ws-cast-search,.ws-cast-field input,select,textarea)
82.1　样式 #workspace-module-view .ws-cast-search
83.1　样式 #workspace-module-view .ws-cast-search input
84.1　样式 #workspace-module-view .ws-cast :is(.ws-cast-search,.ws-cast-field input,select,textarea):focus-within
85.1　样式 #workspace-module-view .ws-cast-search input::placeholder
86.1　样式 .ws-cast-search svg
87.1　样式 .ws-cast-grid
91.1　样式 .ws-cast-grid:has(.ws-cast-empty)
92.1　样式 .ws-cast-stage-list
93.1　样式 .ws-cast-line
97.1　样式 .ws-cast-tile
101.1　样式 #workspace-module-view .ws-cast-tile button.ws-cast-name
105.1　样式 .ws-cast-tile .ws-cast-name :is(b,small),.ws-cast-summary
108.1　样式 .ws-cast-tile .ws-cast-name small,.ws-cast-summary
109.1　样式 #workspace-module-view .ws-cast-shelf :is(button.ws-cast-face,button.ws-cast-part)
113.1　样式 .ws-cast-face
114.1　样式 .ws-cast-face img
115.1　样式 #workspace-module-view .ws-cast-shelf .ws-cast-count
119.1　样式 #workspace-module-view .ws-cast-shelf button.ws-cast-count:is(:hover,[aria-expanded=true])
120.1　样式 .ws-cast-count svg
121.1　样式 .ws-cast-count[aria-expanded=true] svg
122.1　样式 .ws-cast-grid:is([data-list],[data-solo]) .ws-cast-tile
126.1　样式 .ws-cast-grid[data-solo]:not([data-list]) .ws-cast-tile
127.1　样式 .ws-cast-grid:is([data-list],[data-solo]) .ws-cast-tile:is(:hover,:focus-within)
128.1　样式 .ws-cast-grid:is([data-list],[data-solo]) .ws-cast-face
129.1　样式 #workspace-module-view .ws-cast-grid[data-list] .ws-cast-name
130.1　样式 .ws-cast-summary
131.1　条件或定义 @container results (width >= 384px)
132.3　样式 .ws-cast-grid[data-list] .ws-cast-tile
133.3　样式 .ws-cast-summary
135.1　条件或定义 @container results (width < 264px)
136.3　样式 #workspace-module-view .ws-cast-shelf .ws-cast-count
137.3　样式 .ws-cast-line
138.3　样式 .ws-cast-grid:is([data-list],[data-solo]) .ws-cast-tile
140.1　样式 .ws-cast-samples
145.1　样式 #workspace-module-view .ws-cast-shelf button.ws-cast-part
146.1　样式 .ws-cast-shelf[data-drag] :is(.ws-cast-face,.ws-cast-part):active
147.1　样式 #workspace-module-view .ws-cast-grid :is(.ws-cast-face,.ws-cast-name,.ws-cast-count):focus-visible
148.1　样式 .ws-cast-empty b
149.1　样式 .ws-cast-empty
153.1　样式 .ws-cast-stack
156.1　样式 .ws-cast-stack::before
157.1　样式 .ws-cast>.ws-cast-bar
158.1　样式 .ws-cast-detail
159.1　样式 .ws-cast-stage,.ws-cast-sheet
160.1　样式 .ws-cast-stage
161.1　样式 .ws-cast-hero
162.1　样式 .ws-cast-hero>img
163.1　样式 #workspace-module-view .ws-cast button.ws-cast-cover
166.1　样式 .ws-cast-strip
167.1　样式 #workspace-module-view .ws-cast button.ws-cast-sample
168.1　样式 #workspace-module-view .ws-cast button.ws-cast-sample[aria-pressed=true]
169.1　样式 .ws-cast-original
170.1　样式 .ws-cast-source
171.1　样式 .ws-cast-source p
172.1　样式 .ws-cast-sheet
173.1　样式 .ws-cast-field
174.1　样式 .ws-cast-field:has(textarea)
175.1　样式 .ws-cast-field textarea
176.1　样式 .ws-cast-field select option
177.1　样式 .ws-cast-foot
178.1　样式 .ws-cast-foot .ws-danger:first-child
179.1　样式 .ws-cast .ws-library-error:empty,.ws-cast-ask .ws-library-error:empty
180.1　样式 #workspace-module-view .ws-library.ws-cast-ask[open]
181.1　样式 #workspace-module-view .ws-cast-ghost
185.1　样式 .ws-cast-ghost img
186.1　样式 .ws-cast-ghost span
187.1　条件或定义 @media (width < 620px)
188.3　样式 .ws-cast-detail
189.3　样式 .ws-cast-stage
190.3　样式 .ws-cast-sheet
191.3　样式 .ws-cast-field:has(textarea)
193.1　条件或定义 @media (prefers-reduced-motion:no-preference)
194.3　样式 body:not(.reduce-motion) .ws-cast-face img
195.3　样式 body:not(.reduce-motion) .ws-cast-face:hover img
196.3　样式 body:not(.reduce-motion) .ws-cast-shelf
197.3　样式 body:not(.reduce-motion) .ws-cast-part img
198.3　样式 body:not(.reduce-motion) .ws-cast-part:hover img
199.3　样式 body:not(.reduce-motion) :is(.ws-cast-detail,.ws-cast-samples,.ws-cast-home)
200.3　样式 body:not(.reduce-motion) .ws-cast-shelf[data-expanded] .ws-cast-main
201.3　样式 body:not(.reduce-motion) .ws-cast-count svg
```

## characters.mjs

`核心/OS/Program/workspace/characters.mjs`

产品与共享层 · 原清单未列入 · 直接引用 board.mjs

```text
89.14　创建或交互 el　'section'
90.3　创建或交互 body.setAttribute　'aria-label'
90.41　动态状态 body.dataset.canvasInput　''
90.69　动态状态 body.hidden　true
109.53　动态状态 body.dataset.moving　''
161.15　创建或交互 el　'img'
169.22　创建或交互 node.querySelectorAll　'img'
172.68　创建或交互 body.replaceChildren
177.23　创建或交互 overlay.querySelectorAll　'.ws-cast-ask'
178.23　动态状态 body.hidden　true
189.7　动态状态 body.hidden　false
190.19　创建或交互 button　'重新读取'
191.7　创建或交互 body.replaceChildren　el('strong','','角色库')
191.28　创建或交互 el　'strong'
191.50　创建或交互 el　'span'
196.16　创建或交互 el　'dialog'
197.5　动态状态 pane.dataset.canvasModal　''
197.33　创建或交互 pane.setAttribute　'aria-label'
198.16　创建或交互 el　'div'
198.47　创建或交互 el　'small'
200.14　创建或交互 button　input?'保存':'确认删除'
202.7　动态状态 ok.disabled　true
203.94　动态状态 ok.disabled　false
205.17　创建或交互 button　'取消'
206.17　创建或交互 el　'strong'
208.5　动态状态 pane.onclose　()=>pane.remove()
209.5　动态状态 pane.onkeydown　e=>{if(!e.isComposing&&e.key==='Enter'&&e.target===input)ok.click();}
210.5　创建或交互 pane.showModal
233.24　创建或交互 el　'dialog'
234.5　动态状态 dialog.dataset.canvasModal　''
234.35　动态状态 dialog.dataset.originalFolder　item.folderId||''
235.5　创建或交互 dialog.setAttribute　'aria-label'
236.19　创建或交互 el　'div'
238.5　动态状态 dialog.onclose　()=>{forget(dialog);dialog.remove();if(panel===dialog)panel=null;}
239.5　创建或交互 dialog.showModal
293.5　动态状态 face.onkeydown　e=>{ if(e.key==='Enter'&&e.shiftKey){e.preventDefault();run(place)(fields);} }
296.5　动态状态 face.onpointerdown　e=>{ if(e.button||busy||ctx.busy)return; e.preventDefault(); let ghost; const cleanup=()=>{delete body.dataset.drag;ghost?.remo…
304.11　动态状态 body.dataset.drag　''
304.38　创建或交互 el　'div'
305.40　创建或交互 el　'span'
318.13　动态状态 body.hidden　false
322.16　创建或交互 el　'header'
322.51　创建或交互 el　'span'
323.17　创建或交互 el　'strong'
323.45　创建或交互 el　'small'
324.5　动态状态 symbol.innerHTML　glyph('角色档案库')
326.5　动态状态 head.onpointerdown　moveShelf
327.5　动态状态 head.ondblclick　e=>{if(!e.target.closest('button'))fold.click();}
329.16　创建或交互 el　'div'
329.46　创建或交互 el　'aside'
329.78　创建或交互 el　'div'
330.57　创建或交互 el　'div'
332.17　创建或交互 el　'div'
336.18　创建或交互 el　'select'
336.48　创建或交互 picker.setAttribute　'aria-label'
339.15　创建或交互 button　''
340.7　动态状态 b.innerHTML　glyph(icon||'移动到图片容器')
341.16　创建或交互 el　'span'
341.35　创建或交互 el　'small'
342.7　创建或交互 b.setAttribute　'aria-pressed'
343.17　创建或交互 el　'option'
345.25　动态状态 picker.onchange　()=>choose(picker.value)
346.17　创建或交互 el　'label'
346.46　动态状态 field.innerHTML　glyph('搜索')
347.51　创建或交互 button　''
353.16　创建或交互 button　''
354.18　创建或交互 button　''
364.16　创建或交互 button　''
367.7　创建或交互 body.toggleAttribute　'data-expanded'
368.7　创建或交互 body.toggleAttribute　'data-folded'
369.7　动态状态 view.hidden　expand.hidden=!!folded||blank
369.19　动态状态 expand.hidden　!!folded||blank
370.7　动态状态 wrap.hidden　!!folded
371.7　动态状态 view.className　'ui-icon-button ui-round-control'
372.7　动态状态 view.innerHTML　glyph(list?'全部角色':'列表查看')
374.7　创建或交互 view.setAttribute　'aria-label'
376.19　动态状态 expand.innerHTML　glyph('恢复大小')
378.7　创建或交互 fold.setAttribute　'aria-expanded'
379.20　创建或交互 rail.querySelector　'[aria-pressed=true]'
386.5　创建或交互 body.toggleAttribute　'data-empty'
394.23　创建或交互 el　'div'
408.15　创建或交互 el　'div'
409.19　创建或交互 el　'span'
409.46　动态状态 art.innerHTML　glyph('角色档案库')
410.23　创建或交互 el　'span'
411.61　创建或交互 el　'br'
411.70　创建或交互 el　'b'
416.5　动态状态 search.oninput　e=>{if(!e.isComposing&&query!==search.value)filterItems();}
417.5　动态状态 search.oncompositionend　()=>{if(search.value!==query)filterItems();}
418.5　动态状态 search.onkeydown　e=>{ if(!e.isComposing&&e.key==='ArrowDown'){e.preventDefault();results.focus();} }
```

## connections.mjs

`核心/OS/Program/workspace/connections.mjs`

产品与共享层 · 原清单未列入 · 直接引用 gallery.mjs

```text
22.34　创建或交互 doc.createElementNS　tag
22.62　创建或交互 el.setAttribute　'class'
34.5　创建或交互 traced?.g.classList.remove　'is-traced'
38.5　创建或交互 traced?.g.classList.add　'is-traced'
40.10　动态状态 a.dataset.wireEndpoint　'from'
41.10　动态状态 b.dataset.wireEndpoint　'to'
55.13　创建或交互 svg　'svg'
56.7　创建或交互 front.setAttribute　'aria-hidden'
57.15　创建或交互 svg　'g'
59.7　动态状态 front.style.transform　layer.style.transform
60.7　创建或交互 markers.setAttribute　'transform'
71.14　创建或交互 svg　'g'
72.21　创建或交互 svg　'path'
72.50　创建或交互 svg　'path'
72.79　创建或交互 svg　'path'
76.41　创建或交互 path.setAttribute　'd'
79.5　创建或交互 bridge.classList.toggle　'is-draft'
84.16　创建或交互 svg　'g'
88.41　创建或交互 part.setAttribute　'transform'
144.19　创建或交互 world.querySelector　'.ws-folder[data-canvas-focus]'
151.7　创建或交互 line.g.classList.toggle　'is-related'
152.7　创建或交互 line.g.classList.toggle　'is-muted'
163.5　创建或交互 signal.addEventListener　'abort'
167.13　创建或交互 svg　'svg'
168.13　创建或交互 svg　'g'
169.7　创建或交互 layer.setAttribute　'aria-label'
171.13　创建或交互 svg　'g'
172.48　创建或交互 svg　'path'
173.17　创建或交互 svg　'circle'
173.52　创建或交互 svg　'circle'
173.85　创建或交互 svg　'path'
174.5　创建或交互 back.setAttribute　'cx'
174.32　创建或交互 back.setAttribute　'r'
175.5　创建或交互 end.setAttribute　'd'
180.7　动态状态 g.dataset.from　from
180.27　动态状态 g.dataset.to　to
181.7　创建或交互 g.setAttribute　'data-canvas-input'
182.7　创建或交互 g.setAttribute　'role'
182.39　创建或交互 g.setAttribute　'tabindex'
183.7　动态状态 g.onpointerenter　e=>{if(!e.buttons&&e.pointerType!=='touch')highlight(line);}
184.7　动态状态 g.onpointerleave　()=>{if(!g.matches(':focus-visible'))release(line);}
185.7　动态状态 g.onfocus　()=>{if(g.matches(':focus-visible'))highlight(line);}
186.7　动态状态 g.onblur　()=>{if(!g.matches(':hover'))release(line);}
188.7　动态状态 g.onclick　g.oncontextmenu=menu
188.17　动态状态 g.oncontextmenu　menu
189.7　动态状态 g.onkeydown　e=>{if(e.key==='Enter'||e.key===' '||e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey)menu(e);}
211.33　创建或交互 world.querySelectorAll　'.ws-card,.ws-folder'
232.28　创建或交互 line.g.setAttribute　'aria-label'
233.11　动态状态 line.g.dataset.count　String(count)
234.11　创建或交互 line.g.classList.toggle　'is-bundled'
244.9　动态状态 line.g.dataset.fromSide　fromSide
244.42　动态状态 line.g.dataset.toSide　toSide
248.33　创建或交互 p.setAttribute　'd'
249.7　创建或交互 line.start.setAttribute　'cx'
249.39　创建或交互 line.start.setAttribute　'cy'
249.71　创建或交互 line.start.setAttribute　'r'
253.7　创建或交互 line.g.classList.toggle　'is-short'
254.16　创建或交互 line.back.setAttribute　'transform'
255.7　创建或交互 line.end.setAttribute　'transform'
277.21　创建或交互 line.cap.style.setProperty　'--wire-tint'
278.30　创建或交互 line.g.style.setProperty　'--wire-tint'
289.22　创建或交互 svg　'text'
290.11　创建或交互 line.badge.setAttribute　'aria-hidden'
294.9　创建或交互 line.badge.setAttribute　'transform'
316.9　动态状态 arm.node.dataset.linkSide　flip?result.toSide:result.fromSide
317.14　动态状态 over.dataset.linkSide　flip?result.fromSide:result.toSide
327.7　动态状态 layer.style.transform　'scale('+1/k+')'
328.7　创建或交互 group.setAttribute　'transform'
330.9　动态状态 front.style.transform　layer.style.transform
331.9　创建或交互 markers.setAttribute　'transform'
358.5　创建或交互 rejected?.classList.remove　'is-link-rejected'
359.19　创建或交互 node?.classList.add　'is-link-rejected'
374.5　创建或交互 node.classList.remove　'is-link-source'
375.14　创建或交互 over.classList.remove　'is-link-target'
386.92　动态状态 world.dataset.linking　''
388.20　动态状态 world.dataset.reconnecting　edit.end
391.5　创建或交互 token.node.classList.add　'is-link-source'
392.13　动态状态 token.node.dataset.linkSide　side
449.29　创建或交互 near.node.querySelector　'.ws-link-port[data-side="'+near.side+'"]'
458.21　动态状态 world.dataset.linkRejected　hit.conflict
462.16　创建或交互 over.classList.remove　'is-link-target'
463.17　创建或交互 over?.classList.add　'is-link-target'
478.14　动态状态 port.dataset.connected　String(count)
483.5　创建或交互 port.setAttribute　'aria-description'
490.18　创建或交互 owner.querySelector　'.ws-link-port[data-side="'+side+'"]'
524.16　创建或交互 button　''
525.5　动态状态 node.dataset.side　side
550.5　动态状态 node.onkeydown　e=>{ if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault(); if(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey)choose…
554.5　动态状态 node.oncontextmenu　choose
555.5　创建或交互 node.setAttribute　'aria-label'
556.5　动态状态 node.onpointerdown　e=>{ if(ctx.busy||ctx.suspended||e.button||source||e.isPrimary===false)return; e.stopPropagation(); const press=snapshot(id),wi…
584.3　创建或交互 viewport.addEventListener　'pointermove'
594.3　创建或交互 viewport.addEventListener　'click'
602.3　创建或交互 viewport.addEventListener　'keydown'
606.3　创建或交互 ctx.win?.addEventListener　'blur'
```

## coordinates.mjs

`核心/OS/Program/workspace/coordinates.mjs`

产品与共享层 · 原清单未列入

```text
8.15　创建或交互 doc.createElement　'canvas'
9.3　动态状态 layer.className　'ws-ruler'
9.30　创建或交互 layer.setAttribute　'aria-hidden'
10.3　动态状态 layer.hidden　true
16.5　动态状态 layer.hidden　true
19.5　创建或交互 grid.setAttribute　'aria-pressed'
21.5　创建或交互 grid.setAttribute　'aria-label'
24.3　创建或交互 grid.addEventListener　'click'
36.28　动态状态 layer.hidden　false
51.9　创建或交互 pen.fillText　gridAt({x:i*cell.width,y:j*cell.height})
58.3　创建或交互 doc.addEventListener　'workspace-theme-change'
60.3　创建或交互 doc.addEventListener　'keydown'
64.3　创建或交互 win.addEventListener　'keyup'
65.3　创建或交互 win.addEventListener　'blur'
```

## desktop.cjs

`核心/OS/Program/workspace/desktop.cjs`

产品与共享层 · 原清单未列入 · 直接引用 matrix-vision-replay.mjs、main.cjs

```text
8.26　创建或交互 dialog.showMessageBox　{ type:'question',title:'Workspace · 项目正文', message:'允许项目成员检索「'+name+'」里的文件正文？', detail:'仅限读取。相关片段可能随对话发送给当前选用的模型。可在项目菜单关闭，已发送的…
19.26　创建或交互 require('electron').dialog.showMessageBox　{ type:clear?'warning':'question',title:'Workspace · 共享计划', message:clear?'清除本画布的计划和修订历史？':'让调查成员独立复核第 '+revision+' 版计划？', deta…
```

## elements.mjs

`核心/OS/Program/workspace/elements.mjs`

产品与共享层 · 原清单未列入 · 直接引用 artist.mjs、board.mjs、canvas-map.mjs、character-browser.mjs、character-editor.mjs 等 17 处

```text
3.14　创建或交互 document.createElement　tag
4.10　动态状态 node.className　cls
9.14　创建或交互 el　'button'
11.9　创建或交互 node.addEventListener　'click'
15.3　动态状态 node.style.left　x+'px'
15.26　动态状态 node.style.top　y+'px'
17.31　动态状态 node.style.transform　'translate('+x+'px,'+y+'px)'
```

## expert-heading.mjs

`核心/OS/Program/workspace/expert-heading.mjs`

产品与共享层 · 原清单未列入 · 直接引用 studio.mjs

```text
25.17　创建或交互 el　'section'
26.17　创建或交互 el　'div'
27.18　创建或交互 el　'strong'
27.77　创建或交互 el　'small'
29.42　创建或交互 el　'p'
32.20　创建或交互 el　'span'
32.41　创建或交互 el　'div'
35.20　创建或交互 el　'p'
```

## feedback.css

`核心/OS/Program/workspace/feedback.css`

产品与共享层 · 原清单未列入 · 直接引用 workspace.css

```text
2.1　样式 .ws-card-ui,.ws-folder-ui
3.3　变量 --magnify　calc(var(--ws-camera,1) * var(--ws-local,1))
7.1　样式 .ws-card-tools
8.1　样式 .ws-card-tools :is(.ws-serial,.ws-rate)
9.1　样式 .ws-card-tools button:not(.ws-serial,.ws-rate)
10.1　样式 .ws-card:not(.is-moving):is(:hover,:focus-visible,:has(button:focus-visible),.is-link-source,.is-link-target) .ws-card-tools button
11.1　条件或定义 @media(hover:none)
12.3　样式 .ws-card.is-selected .ws-card-tools button
14.1　样式 #workspace-module-view .ws-card-ui .ws-card-tools button
20.1　样式 #workspace-module-view .ws-card-ui .ws-card-tools button:is(:hover,:focus-visible)
23.1　样式 #workspace-module-view .ws-card-tools button.ws-serial
24.1　样式 .ws-card-tools .ws-rate
25.1　样式 .ws-card-tools .ws-info
26.1　样式 .ws-card-tools svg,.ws-map-button svg
27.1　样式 .ws-card-tools .ws-rate:is([data-filled],:hover) svg
28.1　样式 #workspace-module-view .ws-card-ui .ws-card-tools button:is(.ws-image-grip,.ws-link-port)
31.1　样式 .ws-card-tools .ws-image-grip
32.1　样式 .ws-image-grip::before
36.1　样式 .ws-link-port
37.1　样式 .ws-link-port[data-side=left]
38.1　样式 .ws-link-port[data-side=right]
41.1　样式 #workspace-module-view .ws-card-ui .ws-card-tools button.ws-link-port
46.1　样式 .ws-card[data-member] .ws-link-port::before
47.1　样式 .ws-card[data-member] .ws-link-port[data-side=left]
49.1　样式 .ws-card[data-member] .ws-link-port[data-side=right]
50.1　样式 .ws-card[data-member] .ws-link-port[data-side=left]::before
51.1　样式 .ws-card[data-member] .ws-link-port[data-side=right]::before
52.1　样式 #workspace-module-view .ws-folder-ui .ws-link-port
56.1　样式 #workspace-module-view .ws-folder:is(:hover,:focus,:focus-within,.is-link-source,.is-link-target) .ws-link-port
60.1　样式 .ws-folder-ui .ws-link-port[data-side=left]
61.1　样式 .ws-folder-ui .ws-link-port[data-side=right]
62.1　样式 .ws-link-port::before
68.1　样式 #workspace-module-view .workspace-world .ws-link-port
69.1　样式 #workspace-module-view .workspace-world:not([data-linking]) .ws-link-port[data-connected]
70.1　样式 .ws-link-port[data-connected]::before
71.1　样式 .workspace-world:not([data-linking]) .ws-link-port[data-connected]:is(:hover,:focus-visible)::before
75.1　样式 .ws-link-port:is(:hover,:focus-visible)::before, :is(.ws-card,.ws-folder)[data-link-side=left] .ws-link-port[data-side=left]::before, :is(.ws-card,.ws-folder)[data-link-side=right] .ws-link-port[data-sid…
80.1　样式 .workspace-world .ws-card[data-placement]:is(:hover,:has(button:focus-visible))
81.1　条件或定义 @container (width < 100px) or (height < 90px)
82.3　样式 #workspace-module-view .ws-card-ui .ws-card-tools button:is(.ws-serial,.ws-rate)
85.3　样式 #workspace-module-view .ws-card-tools button.ws-serial
86.3　样式 .ws-card-tools .ws-rate
87.3　样式 .ws-card-tools .ws-rate svg
89.1　条件或定义 @container (width < 58px)
90.3　样式 #workspace-module-view .ws-card-ui .ws-card-tools button:is(.ws-serial,.ws-rate)
91.3　样式 #workspace-module-view .ws-card-tools button.ws-serial
92.3　样式 .ws-card-tools .ws-rate
93.3　样式 .ws-card-tools .ws-rate svg
95.1　条件或定义 @container (width < 36px)
96.3　样式 #workspace-module-view .ws-card-ui .ws-card-tools button.ws-rate
99.1　条件或定义 @container (width < 52px)
100.3　样式 #workspace-module-view .ws-card[data-member] .ws-card-ui .ws-card-tools button.ws-serial
104.1　条件或定义 @container (width < 42px) or (height < 32px)
105.3　样式 #workspace-module-view .ws-card[data-member] .ws-card-ui .ws-card-tools button.ws-serial
106.3　样式 #workspace-module-view .ws-card[data-member] .ws-card-ui .ws-card-tools button.ws-rate
111.1　条件或定义 @container (height < 80px) or (width < 52px)
112.3　样式 #workspace-module-view .ws-card-ui .ws-card-tools button:not(.ws-serial,.ws-rate,.ws-link-port)
116.3　样式 #workspace-module-view .ws-card-ui .ws-card-tools[data-below] button:not(.ws-serial,.ws-rate,.ws-link-port)
117.3　样式 .ws-card-tools .ws-info
117.27　变量 --tool-x　0px
118.3　样式 .ws-card-tools .ws-image-grip
118.33　变量 --tool-x　32px
119.3　样式 #workspace-module-view .ws-card-ui .ws-card-tools button.ws-link-port
120.5　变量 --port-hit　clamp(10px,42cqw,22px)
122.3　样式 .ws-card:not([data-member]) .ws-link-port[data-side=left]
123.3　样式 .ws-card:not([data-member]) .ws-link-port[data-side=right]
124.3　样式 .ws-card[data-member] .ws-link-port[data-side=left]::before
125.3　样式 .ws-link-port::before
127.1　样式 .workspace-world > svg.ws-wires
129.1　样式 .ws-wire
130.3　变量 --wire-accent　var(--ws-wire,var(--wire-tint,var(--ws-ink)))
134.1　样式 .ws-wire path,.ws-wire circle
135.1　样式 .ws-wire-halo
136.1　样式 .ws-wire-line
137.1　样式 .ws-wire-start
138.1　样式 .ws-wire-end
141.1　样式 .workspace-world > svg.ws-wires.is-front
142.1　样式 .ws-wires.is-front *
143.1　样式 .ws-wire-cap
144.1　样式 .ws-wire-cap .ws-wire-back
145.1　样式 .ws-wire-bridge
146.1　样式 .ws-wire-bridge.is-draft
147.1　样式 .ws-bridge-halo
148.1　样式 .ws-bridge-line
149.1　样式 .ws-wire:not(.is-short) .ws-wire-back,.ws-wire.is-short .ws-wire-start
150.1　样式 .ws-wire.is-short .ws-wire-back
151.1　样式 .ws-wire-pulse
154.1　样式 .ws-wire-hit
155.1　样式 .ws-wire:not(.is-draft) .ws-wire-hit
157.1　样式 .ws-wire.is-bundled
158.1　样式 .ws-wire-count
163.1　样式 .ws-wire.is-bundled .ws-wire-line
164.1　样式 .ws-wire.is-related
165.1　样式 .ws-wire.is-related .ws-wire-line
166.1　样式 .ws-wire.is-muted
167.1　样式 .workspace-world:has(.ws-wire.is-traced) .ws-wire:not(.is-traced,.is-draft)
168.1　样式 .ws-wire:is(.is-traced,.is-draft)
169.1　样式 .ws-wire:is(.is-traced,.is-draft) .ws-wire-line
170.1　样式 .ws-wire:is(.is-traced,.is-draft) .ws-wire-halo
171.1　样式 .ws-wire:is(.is-traced,.is-draft) .ws-wire-start
172.1　样式 .ws-wire:is(.is-traced,.is-draft) .ws-wire-end
173.1　样式 .ws-card[data-wire-endpoint] .ws-card-ui::before, .ws-folder[data-wire-endpoint] .ws-folder-ui::before
179.1　样式 #workspace-module-view .ws-card[data-wire-endpoint] .ws-card-tools button.ws-serial
182.1　样式 #workspace-module-view .ws-wire:focus
183.1　样式 .ws-wire.is-draft .ws-wire-line
184.1　样式 .workspace-world[data-linking] :is(.ws-card,.ws-folder)
185.1　样式 .ws-folder.is-link-source,.ws-folder.is-link-target
186.1　样式 .ws-folder.is-link-target
189.1　样式 .workspace-world[data-linking] .ws-card .ws-card-tools button.ws-serial, .workspace-world[data-linking] .ws-wire-hit
191.1　样式 .workspace-world[data-link-rejected] .is-link-rejected, #workspace-module-view .workspace-world[data-link-rejected] .is-link-rejected .ws-link-port
193.1　样式 .ws-card.is-link-rejected .ws-picture,.ws-folder.is-link-rejected
194.1　样式 #workspace-module-view .is-link-rejected .ws-link-port
195.1　样式 .ws-card.is-link-source .ws-picture,.ws-card.is-link-target .ws-picture
196.1　样式 .ws-card.is-link-target .ws-picture
197.1　条件或定义 @keyframes ws-wire-live
197.26　样式 from
197.64　样式 to
198.1　条件或定义 @keyframes ws-opinion-in
198.27　样式 from
199.1　条件或定义 @keyframes ws-dim
199.20　样式 from
200.1　条件或定义 @media(prefers-reduced-motion:no-preference)
201.3　样式 body:not(.reduce-motion) .ws-wire
202.3　样式 body:not(.reduce-motion) .ws-wire-bridge .ws-wire-pulse
203.3　样式 body:not(.reduce-motion) .ws-link-port::before
204.3　样式 body:not(.reduce-motion) .ws-feedback-editor[open]
205.3　样式 body:not(.reduce-motion) .ws-feedback-editor[open]::backdrop
206.3　样式 body:not(.reduce-motion) .ws-rate svg
207.3　样式 body:not(.reduce-motion) .ws-rate:hover svg
209.1　样式 #workspace-module-view dialog.ws-prompt-panel
213.1　样式 .ws-prompt-panel::backdrop
214.1　样式 .ws-prompt-panel header
215.1　样式 .ws-prompt-panel small
216.1　样式 .ws-original-prompt
217.1　样式 #workspace-module-view .ws-card .ws-order-badge
218.1　样式 #workspace-module-view .ws-card-menu button.ws-danger:hover
219.1　样式 #workspace-module-view dialog.ws-feedback-editor
225.1　样式 #workspace-module-view dialog.ws-feedback-editor[open]
226.1　样式 .ws-feedback-editor::backdrop
227.1　样式 .ws-feedback-actions
228.1　样式 .ws-feedback-hint
229.1　样式 #workspace-module-view .ws-feedback-editor .ws-feedback-entry
233.1　样式 #workspace-module-view .ws-feedback-editor .ws-feedback-entry:focus
234.1　样式 .ws-feedback-editor .ws-feedback-entry::placeholder
235.1　样式 #workspace-module-view .ws-grades
236.1　样式 #workspace-module-view .ws-feedback-editor .ws-grades button
239.1　样式 #workspace-module-view .ws-feedback-editor .ws-grades button:hover
240.1　样式 #workspace-module-view .ws-feedback-editor .ws-grades button[aria-pressed=true], #workspace-module-view .ws-feedback-actions button.ws-primary
242.1　样式 #workspace-module-view .ws-feedback-actions button.ws-primary
243.1　样式 #workspace-module-view .ws-feedback-actions button.ws-primary:not(:disabled):hover
249.1　样式 .ws-folder-ui
249.16　变量 --head　min(32px,calc(33px * var(--magnify)))
250.1　样式 .ws-folder-ui :is(.ws-folder-title,.ws-folder-grip)
251.1　样式 .ws-folder-ui .ws-folder-title
255.1　样式 .ws-folder-ui .ws-folder-title b
256.1　样式 #workspace-module-view .ws-folder-ui .ws-folder-title .ws-folder-menu
260.1　条件或定义 @container ws-heading (height < 17px)
261.3　样式 .ws-folder-title b
262.3　样式 .ws-folder-title small
264.1　条件或定义 @container ws-heading (height < 12px)
265.3　样式 .ws-folder-title :is(b,small,.ws-container-number)
266.3　样式 .ws-folder-title .ws-folder-menu
268.1　条件或定义 @container (width < 190px)
269.3　样式 .ws-folder-ui .ws-folder-title small
271.1　条件或定义 @container (width < 128px)
272.3　样式 .ws-folder-ui .ws-folder-title b
273.3　样式 .ws-folder-ui .ws-container-number
275.1　条件或定义 @container (width < 81px)
276.3　样式 .ws-folder-ui .ws-folder-title
277.3　样式 .ws-folder-ui .ws-container-number
279.1　样式 #workspace-module-view .ws-folder button.ws-folder-grip
283.1　样式 #workspace-module-view .ws-folder .ws-folder-grip::before
287.1　样式 #workspace-module-view .ws-folder:is(:hover,.is-sizing) .ws-folder-grip
288.1　样式 .ws-folder.is-sizing
289.1　样式 #workspace-module-view .ws-folder .ws-folder-grip[data-axis=x]
294.1　条件或定义 @container (height < 80px)
295.3　样式 #workspace-module-view .ws-folder .ws-folder-grip[data-axis=x]
299.1　样式 #workspace-module-view .ws-folder .ws-folder-grip[data-axis=y]
303.1　条件或定义 @container (width < 60px) or (height < 60px)
304.3　样式 #workspace-module-view .ws-folder .ws-folder-grip[data-axis=both]
307.3　样式 #workspace-module-view .ws-folder .ws-folder-grip[data-axis=both]::before
309.1　样式 #workspace-module-view .ws-folder .ws-folder-grip:is([data-axis=x],[data-axis=y])::before
312.1　样式 #workspace-module-view .ws-folder .ws-folder-grip[data-axis=y]::before
313.1　样式 #workspace-module-view .ws-folder .ws-folder-grip:hover::before
314.1　样式 .ws-container-number,.ws-job-number
315.1　样式 .ws-container-number
316.1　样式 .ws-job-number
317.1　样式 .ws-card[data-member] .ws-thumb
318.1　样式 .ws-card[data-member]
319.1　样式 .ws-ref:not([hidden])
324.1　样式 .ws-ref:has(.ws-scope)
325.1　样式 .ws-ref .ws-scope
326.1　样式 .ws-ref-item,.ws-ref .ws-scope
327.1　样式 .ws-ref-item:only-of-type
328.1　样式 .ws-ref-item
329.1　样式 #workspace-module-view .ws-ref-item button:first-child
330.1　样式 #workspace-module-view .ws-ref-item button:last-child
331.1　样式 #workspace-module-view .ws-ref .ws-scope
332.1　样式 #workspace-module-view button.ws-recycle
333.1　样式 #workspace-module-view button.ws-recycle:hover
334.1　样式 .ws-recycle svg
335.1　样式 .ws-recycle.has-items::after
336.1　样式 #workspace-module-view .ws-card.is-drop .ws-picture
337.1　样式 #workspace-module-view dialog.ws-library[open]
341.1　样式 #workspace-module-view .ws-library :is(input,textarea,select)
345.1　样式 #workspace-module-view .ws-library textarea
346.1　样式 #workspace-module-view .ws-library footer
347.1　样式 .ws-library-list
348.1　样式 .ws-library-list>div
349.1　样式 .ws-library-list>div>span
350.1　样式 .ws-library-list>div>span,.ws-library-list small
351.1　样式 .ws-library-list small
352.1　样式 .ws-library-list .ws-reference-image
353.1　样式 .ws-template-pictures
354.1　样式 .ws-template-pictures:empty
355.1　样式 #workspace-module-view .ws-template-pictures button
356.1　样式 #workspace-module-view .ws-library-error
357.1　条件或定义 @media(prefers-reduced-motion:no-preference)
358.3　样式 body:not(.reduce-motion) :is(.ws-library[open],.ws-feedback-editor)
359.3　样式 .ws-grades button
361.1　条件或定义 @keyframes ws-flow-in
361.24　样式 from
363.1　样式 #workspace-module-view button.ws-map-button
364.1　样式 #workspace-module-view button.ws-map-button:is(:hover,[aria-expanded=true])
365.1　样式 .ws-map-button svg
366.1　样式 #workspace-module-view .ws-map
367.1　样式 .ws-map canvas
368.1　样式 .ws-map canvas
369.1　样式 .ws-map canvas.is-panning
370.1　样式 .ws-map footer
371.1　样式 .ws-map footer small
372.1　样式 #workspace-module-view .ws-map footer button.ws-map-close
373.1　样式 #workspace-module-view .ws-map footer button
374.1　条件或定义 @media(prefers-reduced-motion:no-preference)
375.3　样式 body:not(.reduce-motion) .ws-map:not([hidden])
376.3　样式 body:not(.reduce-motion) .ws-folder:not(.is-moving)
377.3　样式 body:not(.reduce-motion) .workspace-world[data-group-zoom] > :is(.ws-folder,.ws-card[data-member]):not(.is-moving)
383.1　样式 #workspace-module-view .ws-batch-stop:not([hidden])
384.1　样式 #workspace-module-view .ws-batch-stop::before
385.1　样式 #workspace-module-view .ws-batch-stop:hover
386.1　样式 #workspace-module-view .ws-batch-stop[hidden]
```

## feedback.mjs

`核心/OS/Program/workspace/feedback.mjs`

产品与共享层 · 原清单未列入 · 直接引用 gallery.mjs

```text
7.15　创建或交互 el　'dialog'
8.3　创建或交互 panel.setAttribute　'aria-label'
8.43　动态状态 panel.dataset.canvasInput　''
9.16　创建或交互 el　'div'
9.44　创建或交互 el　'textarea'
10.3　创建或交互 levels.setAttribute　'role'
10.39　创建或交互 levels.setAttribute　'aria-label'
11.14　创建或交互 el　'span'
11.51　创建或交互 el　'div'
12.14　创建或交互 button　'保存'
20.3　创建或交互 input.setAttribute　'aria-label'
22.36　创建或交互 b.setAttribute　'aria-pressed'
23.5　动态状态 save.disabled　grade===image.grade&&input.value.trim()===(image.comment||'')
26.39　创建或交互 button　g
27.3　动态状态 input.oninput　render
29.3　动态状态 panel.onkeydown　event=>{ event.stopPropagation(); if(event.isComposing)return; if(event.key==='Escape'){event.preventDefault();panel.close();re…
41.3　创建或交互 panel.addEventListener　'close'
42.3　动态状态 panel.onpointerdown　e=>{ if(e.target!==panel)return; const r=panel.getBoundingClientRect(); if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right…
48.29　创建或交互 panel.showModal
52.3　动态状态 panel.style.left　x+'px'
52.27　动态状态 panel.style.top　Math.max(view.top+8,y)+'px'
53.3　动态状态 panel.style.transformOrigin　down?'right top':'right bottom'
58.21　标记 svg
59.14　创建或交互 button　''
60.3　动态状态 rate.innerHTML　icon('M12 20.5 4 13C-2 7 6-1 12 6c6-7 14 1 8 7Z')
60.18　创建或交互 icon　'M12 20.5 4 13C-2 7 6-1 12 6c6-7 14 1 8 7Z'
63.3　创建或交互 rate.setAttribute　'aria-label'
63.46　创建或交互 rate.setAttribute　'aria-haspopup'
64.33　动态状态 rate.dataset.filled　''
65.3　动态状态 rate.onpointerdown　e=>e.stopPropagation()
```

## gallery.mjs

`核心/OS/Program/workspace/gallery.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 board.mjs

```text
20.3　动态状态 frame.dataset.order　job.state
22.15　创建或交互 el　'span'
23.31　创建或交互 badge.setAttribute　'aria-label'
34.3　动态状态 node.style.width　width+'px'
34.31　动态状态 node.style.height　height+'px'
36.3　动态状态 node.dataset.shape　width<64?'thin':pictureHeight<64?'short':'regular'
50.16　创建或交互 ctx.root.querySelector　'.ws-nav'
51.13　创建或交互 button　''
52.3　创建或交互 bin.setAttribute　'aria-expanded'
52.45　创建或交互 bin.setAttribute　'aria-haspopup'
53.3　动态状态 bin.dataset.canvasInput　''
53.30　创建或交互 bin.setAttribute　'aria-label'
54.3　动态状态 bin.innerHTML　'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16m-11 0V4h6v3m-9 0 1 13h10l1-13m-8 4v5m4-5v5"/></svg>'
54.18　标记 svg
54.62　标记 path
57.13　创建或交互 el　'div'
57.45　动态状态 bar.hidden　true
57.61　动态状态 bar.dataset.canvasInput　''
72.45　动态状态 img.dataset.edge　String(edge)
88.59　动态状态 img.dataset.edge　'512'
117.15　创建或交互 el　'img'
117.77　动态状态 img.dataset.file　v.file
118.5　动态状态 img.dataset.native　String(Math.max(v.width,v.height))
127.22　创建或交互 node.querySelectorAll　'img'
150.5　创建或交互 bin.classList.toggle　'has-items'
155.7　创建或交互 node.classList.toggle　'is-selected'
156.7　创建或交互 node.classList.toggle　'is-cut'
162.138　动态状态 bar.hidden　true
168.7　创建或交互 bar.replaceChildren　...(inside?[button('@ 引用',run(()=>ctx.artist.attachImages(ids))), button('整理',run(()=>arrange(ctx,currentTargets(s,ids),'grid')…
169.21　创建或交互 button　'@ 引用'
170.11　创建或交互 button　'整理'
171.9　创建或交互 button　'创建图片容器 · '+ids.length
173.5　动态状态 bar.hidden　false
252.16　创建或交互 button　''
253.5　动态状态 grip.dataset.canvasObject　'resize'
255.5　创建或交互 grip.setAttribute　'aria-label'
261.5　动态状态 grip.ondblclick　()=>apply(1)
262.5　动态状态 grip.onkeydown　e=>{ if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return; const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.k…
269.5　动态状态 grip.onpointerdown　e=>{ if(e.button||!valid())return; if(s.selected.length!==1||s.selected[0]!==p.placementId)pick(p); const original=p.imageScale…
275.44　动态状态 bar.hidden　true
285.16　创建或交互 el　'article'
285.46　创建或交互 el　'div'
286.5　动态状态 node.dataset.canvasObject　'image'
286.39　动态状态 node.dataset.placement　p.placementId
286.76　动态状态 node.dataset.surface　'canvas'
287.5　动态状态 node.dataset.version　v.versionId
288.22　动态状态 node.dataset.member　p.containerId
289.15　动态状态 node.dataset.origin　p.from
290.5　创建或交互 node.classList.toggle　'ws-stack'
291.5　动态状态 node.dataset.number　address
292.5　动态状态 node.tabIndex　0
292.21　创建或交互 node.setAttribute　'aria-label'
293.14　创建或交互 el　'div'
293.43　创建或交互 el　'div'
294.18　创建或交互 button　address
295.5　创建或交互 serial.setAttribute　'aria-label'
296.16　创建或交互 button　''
297.5　创建或交互 info.setAttribute　'aria-label'
297.44　动态状态 info.innerHTML　glyph('作品信息')
305.7　创建或交互 tools.style.setProperty　'--dock-x'
306.7　创建或交互 tools.toggleAttribute　'data-below'
314.5　动态状态 node.onpointerenter　node.onfocusin=track
314.25　动态状态 node.onfocusin　track
315.5　动态状态 node.onpointerleave　node.onfocusout=forget
315.25　动态状态 node.onfocusout　forget
317.20　创建或交互 el　'div'
318.7　创建或交互 status.classList.toggle　'is-live'
321.5　动态状态 node.oncontextmenu　e=>{ e.preventDefault();e.stopPropagation(); if(ctx.busy)return; node.focus({preventScroll:true}); if(!s.selected.includes(p.pl…
328.5　动态状态 node.onpointerdown　e=>{ if(ctx.busy||e.button||e.target.closest('button'))return; const multi=e.shiftKey||e.ctrlKey||e.metaKey; if(!s.selected.inc…
334.5　动态状态 node.ondblclick　e=>{if(!ctx.busy&&!e.target.closest('button'))ctx.viewer.open(p);}
335.5　动态状态 node.onkeydown　e=>{if(e.key==='Enter'&&e.target===node){e.preventDefault();ctx.viewer.open(p);}}
340.16　创建或交互 button　''
341.5　动态状态 grip.dataset.axis　axis
343.22　动态状态 grip.tabIndex　-1
344.5　创建或交互 grip.setAttribute　'aria-label'
345.5　动态状态 grip.dataset.canvasObject　'resize'
351.5　动态状态 grip.ondblclick　e=>{e.stopPropagation();commit(null);}
352.5　动态状态 grip.onkeydown　e=>{ const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]; if(!d&&e.key!=='Home')return; e.stopPro…
358.7　创建或交互 item(f.containerId)?.querySelector　'.ws-folder-grip'
360.5　动态状态 grip.onpointerdown　e=>{ if(e.button||!valid())return; const k=ctx.lens.scale(f),zoom=camera.state.scale*k,w=f.width,h=f.height; const read=(d,ev)=…
374.63　创建或交互 node.classList.remove　'is-sizing'
376.44　动态状态 bar.hidden　true
376.60　创建或交互 node.classList.add　'is-sizing'
382.13　动态状态 node.style.width　grid.width+'px'
382.46　动态状态 node.style.height　grid.height+'px'
388.15　动态状态 ref.node.style.transform　'translate('+dx+'px,'+dy+'px)'
393.26　动态状态 node.style.width　w+'px'
393.50　动态状态 node.style.height　h+'px'
406.16　创建或交互 el　'section'
407.5　动态状态 node.dataset.canvasObject　'folder'
407.40　动态状态 node.dataset.folder　f.containerId
407.74　动态状态 node.dataset.surface　'canvas'
408.17　创建或交互 el　'div'
409.16　创建或交互 button　''
410.5　创建或交互 more.setAttribute　'aria-label'
410.46　创建或交互 more.setAttribute　'aria-haspopup'
411.5　动态状态 more.innerHTML　'<svg viewBox="0 0 20 20" fill="currentColor"><circle cx="4" cy="10" r="1.5"/><circle cx="10" cy="10" r="1.5"/><circle cx="16" …
411.21　标记 svg
411.66　标记 circle
411.98　标记 circle
411.131　标记 circle
412.5　动态状态 node.dataset.number　cardAddress(ctx.scene,f)
413.18　创建或交互 el　'span'
413.71　创建或交互 el　'b'
413.89　创建或交互 el　'small'
415.5　动态状态 node.style.width　f.width+'px'
415.35　动态状态 node.style.height　f.height+'px'
416.20　创建或交互 el　'div'
419.27　动态状态 node.tabIndex　0
420.5　创建或交互 node.setAttribute　'aria-label'
421.5　动态状态 node.onpointerdown　e=>{ if(ctx.busy||e.button||e.target.closest('button'))return; clear();node.focus({preventScroll:true});drag(e,f,true); }
425.5　动态状态 node.ondblclick　e=>{if(!e.target.closest('button'))frameContainer(f);}
426.5　动态状态 node.oncontextmenu　e=>{ e.preventDefault();e.stopPropagation(); if(!ctx.busy&&(title.contains(e.target)||!e.clientX&&!e.clientY))folderMenu(f,ctx.…
430.5　动态状态 node.onkeydown　e=>{if(e.key==='Enter'&&e.target===node){e.preventDefault();frameContainer(f);}}
460.5　创建或交互 style.setProperty　'--ws-local'
467.31　动态状态 world.dataset.groupZoom　''
481.58　创建或交互 old.node.classList.contains　'ws-queue'
483.10　创建或交互 old?.node.classList.contains　'ws-queue'
484.19　创建或交互 node.querySelector　'img'
485.9　创建或交互 img?.addEventListener　'load'
486.32　创建或交互 ctx.doc.body.classList.contains　'reduce-motion'
502.84　创建或交互 ctx.doc.body?.classList.contains　'reduce-motion'
542.20　创建或交互 el　'div'
544.9　动态状态 tile.dataset.canvasObject　'drawing'
544.45　动态状态 tile.dataset.number　code
545.9　动态状态 tile.style.width　size.width+'px'
545.42　动态状态 tile.style.height　size.height+'px'
546.9　创建或交互 tile.classList.toggle　'is-live'
548.21　创建或交互 el　'b'
548.50　创建或交互 el　'span'
548.92　创建或交互 el　'small'
549.9　创建或交互 tile.setAttribute　'role'
549.44　动态状态 tile.dataset.surface　'canvas'
550.31　动态状态 tile.tabIndex　0
556.9　动态状态 tile.onpointerdown　e=>{ if(e.button!==0||ctx.busy)return; e.stopPropagation();e.preventDefault(); const origin=resultPoint(s,j),scale=camera.state…
561.48　动态状态 bar.hidden　true
561.64　创建或交互 tile.classList.add　'is-moving'
567.9　动态状态 tile.onkeydown　e=>{ const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]; if(!d||e.ctrlKey||e.altKey||e.metaKey||…
598.5　动态状态 bar.style.visibility　outside?'hidden':'visible'
601.35　动态状态 bar.style.maxWidth　limit
617.5　创建或交互 node.classList.remove　'is-target'
617.62　创建或交互 node.classList.add　'is-target'
618.20　创建或交互 node.classList.remove　'is-target'
622.13　创建或交互 item(snap.containerId||snap.placementId)?.classList.remove　'is-drop'
624.41　创建或交互 node.classList.remove　'is-moving'
624.76　动态状态 node.style.transform　''
659.15　创建或交互 item(snap.containerId||snap.placementId)?.classList.remove　'is-drop'
663.42　创建或交互 item(target.containerId||target.placementId)?.classList.add　'is-drop'
670.44　动态状态 bar.hidden　true
670.80　创建或交互 node.classList.add　'is-moving'
676.19　创建或交互 chat.toggleAttribute　'data-reference-drop'
679.11　动态状态 node.style.transform　'translate('+d.x/k+'px,'+d.y/k+'px)'
713.3　创建或交互 viewport.addEventListener　'contextmenu'
714.3　创建或交互 viewport.addEventListener　'pointerdown'
719.31　动态状态 bar.hidden　true
719.51　创建或交互 el　'div'
722.27　动态状态 box.style.width　Math.abs(d.x)+'px'
722.62　动态状态 box.style.height　Math.abs(d.y)+'px'
741.24　创建或交互 ctx.overlay.querySelectorAll　'dialog.ws-library,dialog.ws-feedback-editor'
746.75　动态状态 bar.hidden　true
746.114　创建或交互 bar.replaceChildren
748.187　动态状态 bar.hidden　true
```

## gesture.mjs

`核心/OS/Program/workspace/gesture.mjs`

产品与共享层 · 原清单未列入 · 直接引用 launcher.mjs、artist.mjs、board.mjs、canvas-map.mjs、characters.mjs 等 8 处

```text
31.7　创建或交互 node.addEventListener　'click'
36.7　创建或交互 win.addEventListener　'pointerdown'
37.7　创建或交互 win.addEventListener　'pagehide'
39.7　创建或交互 guard.signal.addEventListener　'abort'
45.7　创建或交互 node.addEventListener　'click'
59.5　创建或交互 signal.addEventListener　'abort'
61.3　创建或交互 win.addEventListener　'blur'
62.3　创建或交互 win.addEventListener　'keydown'
66.3　创建或交互 node.addEventListener　'pointermove'
67.72　创建或交互 node.addEventListener　type
```

## image-library.mjs

`核心/OS/Program/workspace/image-library.mjs`

产品与共享层 · 原清单未列入 · 直接引用 canvas-tools.mjs、gallery.mjs

```text
9.14　创建或交互 el　'dialog'
10.3　动态状态 pane.dataset.canvasModal　''
10.31　创建或交互 pane.setAttribute　'aria-label'
11.13　创建或交互 el　'header'
12.14　创建或交互 el　'strong'
12.36　创建或交互 button　'关闭'
14.3　创建或交互 pane.addEventListener　'close'
15.3　创建或交互 pane.addEventListener　'keydown'
19.3　创建或交互 pane.addEventListener　'click'
27.21　创建或交互 pane.showModal
27.38　创建或交互 pane.querySelector　'input,textarea'
32.17　创建或交互 pane.querySelector　'[role=alert]'
33.24　创建或交互 el　'small'
33.55　创建或交互 error.setAttribute　'role'
39.13　创建或交互 el　'img'
41.101　动态状态 img.hidden　true
45.15　创建或交互 el　tag
45.87　创建或交互 input.setAttribute　'aria-label'
51.15　创建或交互 el　'p'
52.17　创建或交互 el　'div'
53.18　创建或交互 button　'取消'
53.48　创建或交互 button　'确认删除'
62.14　创建或交互 el　'footer'
66.27　创建或交互 button　'恢复原词'
67.15　创建或交互 button　'存为模板'
69.7　创建或交互 button　'保存'
72.15　创建或交互 el　'small'
81.16　创建或交互 el　'div'
81.56　创建或交互 el　'select'
82.3　创建或交互 select.setAttribute　'aria-label'
84.17　创建或交互 el　'option'
85.40　创建或交互 el　'option'
87.28　动态状态 select.disabled　refs.length===8
88.5　创建或交互 inputs.replaceChildren　...refs.map((r,i)=>{ const ok=referenceImage(s,r); const b=button((i+1)+' · '+(ok?r.name+' '+r.versionId:'原图已移出')+' ×',()=>{ref…
90.15　创建或交互 button　(i+1)+' · '+(ok?r.name+' '+r.versionId:'原图已移出')+' ×'
94.3　动态状态 select.onchange　()=>{ const r=options[select.selectedIndex-1]; if(r&&!refs.some(old=>refKey(old)===refKey(r))&&refs.length<8)refs.push(r); pain…
109.14　创建或交互 el　'footer'
110.22　创建或交互 button　'删除模板'
111.42　动态状态 e.currentTarget.dataset.confirm　'1'
115.15　创建或交互 button　'保存模板'
116.41　创建或交互 el　'small'
120.50　创建或交互 el　'div'
122.15　创建或交互 el　'div'
122.30　创建或交互 el　'span'
123.17　创建或交互 el　'small'
124.21　创建或交互 button　'编辑'
125.7　创建或交互 button　'套用'
131.42　创建或交互 el　'small'
132.20　创建或交互 button　'＋ 新建提示词模板'
137.36　创建或交互 el　'div'
137.66　创建或交互 el　'div'
138.3　创建或交互 pane.classList.add　'ws-picture-info'
140.15　创建或交互 el　'strong'
143.22　创建或交互 el　'span'
144.5　创建或交互 el　'span'
145.5　创建或交互 el　'span'
148.15　创建或交互 el　'div'
148.45　创建或交互 el　'p'
149.16　创建或交互 el　'strong'
151.18　创建或交互 button　'复制提示词'
155.24　动态状态 entry.tabIndex　0
164.36　创建或交互 ctx.root.querySelector　'.ws-recycle'
166.26　创建或交互 el　'div'
181.14　创建或交互 button　'显示更多'
187.17　创建或交互 el　'div'
187.48　创建或交互 el　'span'
188.5　动态状态 group.dataset.number　code
190.18　创建或交互 el　'small'
191.19　创建或交互 button　'全部恢复'
197.5　创建或交互 restore.setAttribute　'aria-label'
204.17　创建或交互 el　'div'
205.44　创建或交互 el　'span'
207.20　创建或交互 el　'small'
208.21　创建或交互 button　'恢复'
214.7　创建或交互 restore.setAttribute　'aria-label'
218.15　动态状态 more.hidden　start>=entries.length
220.34　创建或交互 el　'small'
221.14　创建或交互 el　'header'
222.15　创建或交互 el　'strong'
222.39　创建或交互 el　'small'
223.17　创建或交互 el　'div'
226.3　创建或交互 pane.setAttribute　'role'
226.38　创建或交互 pane.setAttribute　'aria-label'
231.3　创建或交互 anchor.setAttribute　'aria-expanded'
232.3　动态状态 pane.onDismiss　()=>anchor.setAttribute('aria-expanded','false')
232.22　创建或交互 anchor.setAttribute　'aria-expanded'
234.3　动态状态 pane.style.top　'auto'
234.25　动态状态 pane.style.bottom　ctx.viewport.getBoundingClientRect().bottom-anchor.getBoundingClientRect().top+10+'px'
```

## iris-agent.cjs

`核心/OS/Program/workspace/iris-agent.cjs`

产品与共享层 · 原清单未列入 · 直接引用 desktop.cjs

```text
433.59　动态状态 intent.onlyText　true
437.23　动态状态 intent.onlyText　true
```

## iris-parameters.mjs

`核心/OS/Program/workspace/iris-parameters.mjs`

产品与共享层 · 原清单未列入 · 直接引用 model-picker.mjs

```text
19.17　创建或交互 el　'small'
22.42　创建或交互 el　'div'
26.3　创建或交互 group.setAttribute　'role'
26.38　创建或交互 group.setAttribute　'aria-label'
27.15　创建或交互 el　'strong'
30.17　创建或交互 el　'input'
32.5　创建或交互 input.setAttribute　'aria-label'
33.5　动态状态 input.oninput　()=>{change={key:t.key,value:input.value};}
39.18　创建或交互 button　label
41.37　创建或交互 b.setAttribute　'aria-pressed'
43.5　动态状态 option.dataset.value　choice
44.5　创建或交互 option.setAttribute　'aria-pressed'
51.13　创建或交互 el　'div'
51.46　创建或交互 el　'input'
51.82　创建或交互 el　'input'
54.44　创建或交互 input.setAttribute　'aria-label'
56.3　创建或交互 range.setAttribute　'aria-label'
60.5　创建或交互 range.setAttribute　'aria-valuetext'
65.3　动态状态 range.oninput　()=>paint(tokens=compactValue(Number(range.value)))
66.3　动态状态 range.onkeydown　e=>{ const next=compactStep(tokens??initial,e.key); if(next===null)return; e.preventDefault();e.stopPropagation();paint(tokens=…
71.3　动态状态 input.onfocus　()=>input.select()
72.3　动态状态 input.oninput　()=>{ tokens=parseCompact(input.value); if(tokens!==null)paint(tokens,true); }
76.3　动态状态 input.onblur　()=>{if(tokens!=null)paint(tokens);}
77.14　创建或交互 el　'strong'
78.14　创建或交互 el　'small'
89.16　创建或交互 el　'div'
89.52　创建或交互 button　'对话参数'
90.3　创建或交互 launch.setAttribute　'role'
90.42　创建或交互 launch.setAttribute　'aria-haspopup'
91.17　创建或交互 el　'span'
96.16　创建或交互 el　'div'
96.59　创建或交互 el　'div'
97.16　创建或交互 button　'返回'
98.41　动态状态 n.hidden　false
99.7　创建或交互 box.setAttribute　'role'
102.18　创建或交互 el　'small'
103.5　创建或交互 status.setAttribute　'role'
104.24　创建或交互 el　'strong'
105.5　创建或交互 box.setAttribute　'role'
106.25　动态状态 n.hidden　true
114.21　创建或交互 el　'div'
115.19　创建或交互 button　'恢复跟随'
116.7　动态状态 reset.disabled　!saved.profileId
117.21　创建或交互 button　'应用'
119.9　动态状态 confirm.disabled　reset.disabled=true
119.26　动态状态 reset.disabled　true
128.44　创建或交互 status.classList.add　'ws-error'
129.11　动态状态 confirm.disabled　false
129.34　动态状态 reset.disabled　!saved.profileId
134.7　创建或交互 body.addEventListener　'keydown'
138.24　创建或交互 body.querySelectorAll　'button:enabled,input:enabled'
142.66　创建或交互 status.classList.add　'ws-error'
```

## iris.png

`核心/OS/Program/workspace/iris.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 iris.png　444267 字节
```

## model-picker.mjs

`核心/OS/Program/workspace/model-picker.mjs`

产品与共享层 · 原清单未列入 · 直接引用 studio.mjs

```text
12.13　创建或交互 button　''
13.3　创建或交互 row.setAttribute　'role'
14.3　创建或交互 row.setAttribute　'aria-checked'
15.14　创建或交互 el　'span'
16.25　创建或交互 el　'small'
35.5　动态状态 row.dataset.search　model.model||model.name||''
36.5　动态状态 row.dataset.profileId　model.id
46.14　创建或交互 el　'div'
46.53　创建或交互 el　'div'
47.14　创建或交互 el　'div'
47.51　创建或交互 el　'p'
49.15　创建或交互 el　'span'
50.18　创建或交互 el　'strong'
52.3　创建或交互 empty.setAttribute　'role'
52.39　动态状态 empty.hidden　options.length>0
61.39　动态状态 row.hidden　!text.includes(query)
66.11　动态状态 row.hidden　!n
70.7　动态状态 empty.hidden　total>0
73.5　动态状态 search.oninput　filterRows
74.5　动态状态 search.onkeydown　e=>{ if(e.isComposing||e.keyCode===229)return; if(e.key==='Escape'&&search.value){e.preventDefault();search.value='';filterRows…
86.18　创建或交互 el　'div'
88.20　创建或交互 button　text
89.7　创建或交互 action.setAttribute　'role'
95.5　创建或交互 box.setAttribute　'aria-label'
106.5　创建或交互 sidebar.grip.addEventListener　'lostpointercapture'
112.5　创建或交互 box.addEventListener　'focusin'
113.5　创建或交互 box.addEventListener　'focusout'
115.7　创建或交互 box.addEventListener　'keydown'
```

## receipt-log.mjs

`核心/OS/Program/workspace/receipt-log.mjs`

产品与共享层 · 原清单未列入 · 直接引用 artist.mjs、studio.mjs

```text
57.14　创建或交互 el　'div'
57.40　创建或交互 el　'div'
68.18　创建或交互 el　'div'
80.18　创建或交互 el　'div'
83.3　动态状态 log.dataset.scrollOwner　''
83.30　创建或交互 log.setAttribute　'aria-label'
83.76　创建或交互 log.setAttribute　'role'
84.3　创建或交互 log.setAttribute　'aria-live'
86.16　创建或交互 button　'回到最新 ↓'
89.3　动态状态 latest.hidden　!saved?.unread
90.17　创建或交互 button　'查看更早的记录'
91.19　创建或交互 button　'查看后续记录'
104.3　创建或交互 messages.addEventListener　'aieyra:brief-reading'
105.3　创建或交互 log.addEventListener　'scroll'
106.35　动态状态 latest.hidden　true
122.35　动态状态 latest.hidden　true
129.50　创建或交互 log.querySelector　'[data-job]'
166.7　创建或交互 reply.classList.add　'ws-receipt'
166.41　动态状态 reply.dataset.job　job.id
167.7　动态状态 reply.dataset.state　job.recordUnavailable?'unreadable':job.state
168.7　创建或交互 reply.querySelector('.chat-text').classList.add　'ws-answer'
168.7　创建或交互 reply.querySelector　'.chat-text'
170.20　创建或交互 parent.querySelector　'.chat-main'
172.11　创建或交互 main.querySelector　':scope > [data-iris-extra]'
173.20　动态状态 node.dataset.irisExtra　''
189.91　动态状态 latest.hidden　false
203.5　创建或交互 row.querySelector　'button'
204.20　动态状态 latest.hidden　false
209.46　创建或交互 log.querySelector　'[data-job]'
```

## studio.mjs

`核心/OS/Program/workspace/studio.mjs`

产品与共享层 · 原登记消费 box.agent-sidebar · 直接引用 artist.mjs

```text
93.5　动态状态 lookup.hidden　true
108.12　动态状态 lookup.hidden　true
138.24　创建或交互 el　'small'
140.20　创建或交互 el　'div'
141.21　创建或交互 el　'span'
141.47　创建或交互 el　'small'
153.9　动态状态 choice.dataset.capability　info.kind
153.45　动态状态 choice.dataset.profileId　m.profile_id
154.9　动态状态 choice.disabled　!m.ready
155.9　动态状态 choice.dataset.search　group.title+' '+m.model_id
156.9　动态状态 choice.dataset.tip　[m.source,m.name!==m.model_id&&m.name,m.model_id,line,info.detail].filter(Boolean).join('\n')
157.23　创建或交互 el　'small'
171.8　创建或交互 ctx.viewport.querySelector　'.ws-model-list'
204.5　创建或交互 modelsButton.setAttribute　'aria-label'
207.49　动态状态 modelsButton.dataset.tip　'生图模型 · '+tip
210.5　动态状态 stopBatch.hidden　!series
215.5　动态状态 agentButton.disabled　loading||waiting||!smartAvailable
216.5　动态状态 modelsButton.disabled　loading||waiting
220.5　动态状态 agentButton.dataset.tip　displayName()+' · 对话模型 · '+(s.irisModel?'':'跟随角色 · ')+chatName
221.5　创建或交互 agentButton.setAttribute　'aria-label'
222.5　动态状态 mentionButton.disabled　waiting||composing
223.5　创建或交互 text.setAttribute　'aria-label'
236.5　动态状态 hint.hidden　!warning
238.7　动态状态 hint.dataset.warning　warning
239.48　创建或交互 button　'重试'
241.33　创建或交互 button　'重新读取'
243.5　动态状态 send.disabled　!thinking&&(loading||blocked||!text.value.trim()||waiting||composing)
245.5　创建或交互 send.setAttribute　'aria-label'
246.5　动态状态 send.dataset.stop　String(thinking)
253.7　动态状态 lookup.hidden　true
255.50　动态状态 lookup.hidden　true
278.16　动态状态 lookup.hidden　true
291.42　动态状态 lookup.hidden　true
292.14　动态状态 lookup.hidden　false
293.5　创建或交互 lookup.replaceChildren　...matched.map(({ref,label},i)=>{ const code=ref&&referenceCode(ctx.scene,ref); const b=button(ref?[code,code===label?'':label,…
295.15　创建或交互 button　ref?[code,code===label?'':label,ref.name,ref.versionId].filter(Boolean).join(' '):label
298.19　创建或交互 el　'img'
301.7　创建或交互 b.classList.toggle　'picked'
303.38　创建或交互 el　'small'
330.46　动态状态 lookup.hidden　true
394.40　创建或交互 el　'div'
397.25　创建或交互 el　'div'
403.18　创建或交互 button　caption
404.27　创建或交互 jump.setAttribute　'aria-label'
408.23　创建或交互 el　'small'
408.51　创建或交互 button　'重新读取'
416.25　创建或交互 el　'small'
420.25　创建或交互 button　'恢复到输入框'
423.17　创建或交互 el　'strong'
423.50　创建或交互 el　'div'
424.18　创建或交互 el　'div'
425.18　创建或交互 el　'small'
438.23　创建或交互 el　'small'
441.18　创建或交互 el　'time'
446.18　创建或交互 el　'div'
447.45　创建或交互 button　title
448.16　创建或交互 button　'⋯'
450.19　创建或交互 el　'small'
451.31　创建或交互 el　'small'
452.34　创建或交互 el　'small'
453.28　创建或交互 el　'small'
458.34　创建或交互 el　'small'
464.28　创建或交互 more.setAttribute　'aria-label'
506.5　动态状态 link.hidden　!ref&&!folder
509.7　动态状态 link.dataset.ref　token
510.7　创建或交互 link.replaceChildren
511.29　创建或交互 button　cardAddress(ctx.scene,folder)+' · '+folder.name+' ×'
514.19　创建或交互 el　'div'
515.20　创建或交互 button　(refs.length>1?(i+1)+' · ':'')+label(r)+(summary?' · '+summary:'')
517.21　创建或交互 button　'×'
527.29　创建或交互 clear.setAttribute　'aria-label'
529.25　创建或交互 el　'img'
531.112　动态状态 preview.hidden　true
537.5　动态状态 inbox.hidden　!awaiting.length
548.68　创建或交互 item.querySelector　'.ws-status'
552.23　创建或交互 button　''
553.5　创建或交互 toolsButton.setAttribute　'aria-label'
554.5　动态状态 toolsButton.dataset.tip　'引用画布图片、选择模型或收起侧栏'
555.24　创建或交互 svg　'add'
556.17　创建或交互 button　''
557.5　创建或交互 agentButton.setAttribute　'aria-label'
558.5　创建或交互 agentButton.setAttribute　'aria-haspopup'
558.54　动态状态 agentButton.dataset.tip　'Iris 对话模型'
559.18　创建或交互 button　''
560.21　创建或交互 el　'div'
561.16　创建或交互 el　'span'
561.38　创建或交互 el　'span'
563.7　创建或交互 control.setAttribute　'aria-expanded'
564.22　创建或交互 el　'small'
567.5　创建或交互 modelsButton.setAttribute　'aria-haspopup'
569.11　创建或交互 button　''
570.5　动态状态 inbox.hidden　true
573.5　创建或交互 log.root.querySelector('.ws-log').classList.add　'chat-viewport'
573.5　创建或交互 log.root.querySelector　'.ws-log'
574.10　创建或交互 el　'div'
574.35　创建或交互 el　'div'
574.61　创建或交互 el　'div'
574.92　动态状态 lookup.hidden　true
575.5　创建或交互 hint.setAttribute　'role'
576.29　创建或交互 button　'@'
578.10　创建或交互 button　''
582.5　动态状态 send.innerHTML　'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7"/><rect x="6" y="6" width="12" height="12" rx="2"/>…
582.21　标记 svg
582.65　标记 path
582.98　标记 rect
583.24　创建或交互 add.setAttribute　'aria-label'
583.65　动态状态 add.className　'ws-mention'
585.15　创建或交互 button　''
585.61　动态状态 stopBatch.hidden　true
598.21　创建或交互 dock.classList.add　'ws-studio'
599.5　动态状态 dock.dataset.canvasInput　''
599.33　动态状态 dock.dataset.surface　'artist-chat'
600.5　创建或交互 dock.addEventListener　'contextmenu'
606.5　创建或交互 shell.collapse.classList.add　'ws-fold'
607.5　动态状态 shell.collapse.dataset.canvasInput　''
608.5　创建或交互 shell.composer.classList.add　'ws-write'
608.46　创建或交互 shell.row.classList.add　'ws-send-row'
610.5　创建或交互 shell.welcome.replaceChildren　welcome.node
611.22　创建或交互 text.classList.add　'ws-artist-text'
615.5　创建或交互 text.addEventListener　'compositionstart'
615.66　动态状态 lookup.hidden　true
616.5　创建或交互 text.addEventListener　'compositionend'
617.5　动态状态 text.oninput　e=>{ if(e.isComposing)composing=true; sync();controls();search(); if(e.inputType==='insertFromPaste'&&!composing&&!lookup.hidde…
623.5　动态状态 text.onkeyup　e=>{ if(!lookup.hidden&&!composing&&['ArrowLeft','ArrowRight','End','Home'].includes(e.key))search(); }
626.5　动态状态 text.onclick　()=>{if(!lookup.hidden)search();}
627.5　动态状态 text.onkeydown　e=>{ if(e.isComposing||composing||e.keyCode===229)return; if(!lookup.hidden&&e.key==='Enter'&&!e.shiftKey&&!matched.length){ e.…
630.28　动态状态 lookup.hidden　true
635.30　创建或交互 lookup.children[picked].classList.remove　'picked'
637.43　创建或交互 b.classList.add　'picked'
650.67　创建或交互 ctx.doc.addEventListener　event
653.5　创建或交互 text.addEventListener　'focus'
653.48　创建或交互 text.addEventListener　'blur'
662.8　创建或交互 ctx.viewport.querySelector　'.ws-model-list'
671.34　动态状态 lookup.hidden　true
```

## surfaces.css

`核心/OS/Program/workspace/surfaces.css`

产品与共享层 · 原清单未列入 · 直接引用 workspace.css

```text
2.1　样式 #workspace-module-view :is(.ws-menu.ws-glass,.ws-search.ws-glass,dialog.ws-library[open],dialog.ws-feedback-editor[open],.ws-map.ws-glass,.ws-cast-shelf.ws-glass)
12.1　样式 #workspace-module-view .ws-glass:is(.ws-menu.ws-model-list,.ws-search.ws-glass)
15.1　样式 #workspace-module-view .ws-menu.ws-glass:is(.ws-card-menu,.ws-context)
20.1　样式 #workspace-module-view .ws-menu:is(.ws-card-menu,.ws-context) button
24.1　样式 #workspace-module-view .ws-menu button:is([aria-expanded=true],:focus-visible)
25.1　样式 .ws-menu-icon,.ws-menu-icon svg
26.1　样式 .ws-menu button[aria-haspopup=menu]::after
27.1　样式 #workspace-module-view .ws-menu button.ws-section
28.1　样式 .ws-menu button.ws-section::before
29.1　样式 #workspace-module-view .ws-menu.ws-submenu
30.1　样式 #workspace-module-view .ws-folder-title
34.1　样式 #workspace-module-view .ws-folder-title b
35.1　样式 #workspace-module-view .ws-folder-title button.ws-folder-menu
36.1　样式 .ws-folder-menu svg
37.1　样式 #workspace-module-view .ws-menu.ws-recycle-pop
42.1　样式 #workspace-module-view .ws-recycle-pop .ws-library-list
43.1　样式 #workspace-module-view .ws-recycle-pop button
44.1　样式 #workspace-module-view .ws-recycle-pop .ws-library-list>div
45.1　样式 #workspace-module-view .ws-bin-content
46.1　样式 #workspace-module-view .ws-bin-content .ws-library-list
47.1　样式 #workspace-module-view .ws-bin-content .ws-bin-group
51.1　样式 #workspace-module-view .ws-bin-group>span
52.1　样式 #workspace-module-view .ws-bin-content .ws-library-list small
55.1　样式 #workspace-module-view .ws-bin-content .ws-library-list button
58.1　样式 #workspace-module-view .ws-bin-content .ws-library-list .ws-bin-restore
61.1　样式 #workspace-module-view .ws-bin-content .ws-bin-restore:is(:hover,:focus-visible)
62.1　样式 .ws-bin-content .ws-library-list>small
63.1　样式 #workspace-module-view .ws-nav:has(.ws-recycle[aria-expanded=true])
64.1　样式 #workspace-module-view .ws-recycle[aria-expanded=true]
65.1　样式 .ws-info-top
66.1　样式 .ws-info-facts
67.1　样式 .ws-info-facts .ws-filename
68.1　样式 .ws-info-facts span
69.1　样式 #workspace-module-view .ws-info-top .ws-reference-image
72.1　样式 #workspace-module-view .ws-info-prompt
77.1　条件或定义 @media (prefers-reduced-motion:no-preference)
78.3　样式 body:not(.reduce-motion) #workspace-module-view :is(.ws-menu.ws-glass,dialog.ws-library[open])
79.3　样式 body:not(.reduce-motion) #workspace-module-view .ws-menu.ws-recycle-pop
81.1　条件或定义 @keyframes ws-panel-in
81.24　样式 from
82.1　条件或定义 @keyframes ws-bin-in
82.22　样式 from
86.1　样式 #workspace-module-view .ws-model-actions button.ws-iris-params
89.1　样式 .ws-iris-params span,.ws-iris-parameter-panel small
90.1　样式 .ws-iris-params span
91.1　样式 .ws-iris-params::after
92.1　样式 .ws-iris-parameter-panel
96.1　样式 .ws-iris-parameter-panel>*
97.1　样式 .ws-iris-parameter-panel strong
98.1　样式 .ws-iris-target
99.1　样式 .ws-iris-target:first-child
100.1　样式 .ws-iris-target:first-child strong
101.1　样式 .ws-iris-effort
102.1　样式 #workspace-module-view .ws-iris-parameter-panel :is(.ws-iris-target,.ws-iris-effort) button
105.1　样式 #workspace-module-view .ws-iris-effort .sm-seg-btn
106.1　样式 #workspace-module-view .ws-iris-effort .sm-seg-btn[aria-pressed=true]
109.1　样式 #workspace-module-view .ws-iris-parameter-panel input:not([type=range])
113.1　样式 #workspace-module-view .ws-iris-parameter-panel input.ws-iris-context
114.1　样式 #workspace-module-view .ws-iris-parameter-panel .sm-range
115.1　样式 #workspace-module-view .ws-iris-parameter-panel .ws-iris-apply
116.1　样式 .ws-iris-parameter-panel .ws-model-actions
117.1　样式 .ws-iris-parameter-panel .ws-error
118.1　条件或定义 @container ws-model-menu (max-width:270px)
119.3　样式 .ws-iris-parameter-panel
120.3　样式 #workspace-module-view .ws-iris-parameter-panel input.ws-iris-context
122.1　条件或定义 @media (prefers-reduced-motion:no-preference)
123.3　样式 body:not(.reduce-motion) .ws-iris-parameter-panel
```

## toolbar-point.mjs

`核心/OS/Program/workspace/toolbar-point.mjs`

产品与共享层 · 原清单未列入 · 直接引用 board.mjs、gallery.mjs

```text
64.30　创建或交互 root.querySelectorAll　'.ws-nav,.ws-toolbar,.ws-studio,.ws-fold,.ws-map:not([hidden]),.ws-menu,.ws-card.is-selected'
69.8　创建或交互 el.classList.contains　'is-selected'
72.10　创建或交互 el.classList.contains　'ws-studio'
77.32　动态状态 node.style.maxWidth　max
79.35　动态状态 node.style.left　pos.x+'px'
80.34　动态状态 node.style.top　pos.y+'px'
```

## transfer.mjs

`核心/OS/Program/workspace/transfer.mjs`

产品与共享层 · 原清单未列入 · 直接引用 board.mjs

```text
229.3　创建或交互 viewport.addEventListener　'pointerdown'
234.3　创建或交互 viewport.addEventListener　'dragover'
237.5　动态状态 viewport.dataset.drop　e.target.closest('[data-surface]')?.dataset.surface||'workspace'
239.3　创建或交互 viewport.addEventListener　'dragleave'
240.3　创建或交互 viewport.addEventListener　'drop'
254.3　创建或交互 viewport.addEventListener　'paste'
```

## viewer.mjs

`核心/OS/Program/workspace/viewer.mjs`

产品与共享层 · 原登记消费 box.os-window · 直接引用 board.mjs

```text
31.7　动态状态 slide.img.style.width　rect.width+'px'
31.45　动态状态 slide.img.style.height　rect.height+'px'
32.7　动态状态 slide.panel.style.clipPath　wipe&&slide.version===primary?'inset(0 0 0 '+pct+'%)':''
35.7　动态状态 slide.panel.style.visibility　!compare&&(showOther?current:!current)?'hidden':''
38.31　创建或交互 stage.style.setProperty　'--ws-split'
41.16　创建或交互 el　'div'
41.40　创建或交互 el　'img'
42.16　创建或交互 el　'small'
44.5　动态状态 meta.hidden　!compare
47.5　动态状态 host.onwheel　e=>{ e.preventDefault();e.stopPropagation(); if(!slide.rect?.width)return; const b=host.getBoundingClientRect(); pose=zoomImage…
54.5　动态状态 host.onpointerdown　e=>{ const initial=pose; gesture(e,{move:d=>{pose=panImage(initial,slide.rect,d);paint();}}); }
58.5　动态状态 host.ondblclick　()=>{pose=origin();paint();}
68.7　动态状态 slide.img.onload　()=>{if(ticket===epoch&&holding)paint();}
76.32　动态状态 meta.hidden　!compare
78.5　动态状态 stage.dataset.mode　compare?mode:'single'
79.5　创建或交互 stage.replaceChildren　...slides.map(v=>v.panel)
81.21　创建或交互 el　'span'
82.13　创建或交互 el　'input'
83.7　创建或交互 split.setAttribute　'aria-label'
84.7　动态状态 split.oninput　()=>{pct=Number(split.value);paint();}
92.5　动态状态 modeButton.hidden　!baseline
96.23　创建或交互 button　'×'
96.65　创建或交互 closeButton.setAttribute　'aria-label'
99.18　创建或交互 el　'header'
99.54　创建或交互 el　'strong'
100.11　创建或交互 button　'100%'
101.16　创建或交互 button　''
103.11　创建或交互 el　'div'
103.39　创建或交互 el　'footer'
104.19　创建或交互 button　'另存为'
145.3　创建或交互 win.addEventListener　'keyup'
146.3　创建或交互 win.addEventListener　'blur'
```

## workspace-icons.mjs

`核心/OS/Program/workspace/workspace-icons.mjs`

产品与共享层 · 原清单未列入 · 直接引用 board.mjs、character-browser.mjs、character-editor.mjs、characters.mjs、gallery.mjs

```text
37.11　标记 svg
```

## workspace.css

`核心/OS/Program/workspace/workspace.css`

产品与共享层 · 原清单未列入 · 直接引用 index.html

```text
7.1　样式 #workspace-module-view
8.3　变量 --ws-line　color-mix(in srgb, currentColor 13%, transparent)
9.3　变量 --ws-ink　var(--ui-accent, #9cc4ed)
10.3　变量 --ws-hover　color-mix(in srgb, var(--ws-ink) 14%, transparent)
11.3　变量 --ws-soft　color-mix(in srgb, currentColor 79%, transparent)
12.3　变量 --ws-edge　1px solid var(--ws-line)
14.3　变量 --ws-base　color-mix(in srgb, var(--glass-tint, #202630) 42%, #171e2d)
15.3　变量 --ws-panel-radius　var(--ui-radius, 10px)
16.3　变量 --ws-motion　var(--ui-enter, 240ms) var(--ui-ease, cubic-bezier(.2,.8,.2,1))
21.1　样式 #workspace-module-view [hidden]
22.1　样式 #workspace-module-view :where(button:not(.ui-icon-button,.paper-quick button,.ws-nav button,.os-caption-control),input,textarea:not(.agent-conversation-input))
26.1　样式 #workspace-module-view :where(button:not(.ui-icon-button,.paper-quick button,.ws-nav button,.os-caption-control))
30.1　样式 #workspace-module-view button:not(:disabled,.ws-artist,.ws-nav button,.os-caption-control):hover, #workspace-module-view button.picked
32.1　样式 #workspace-module-view button:active:not(:disabled,.ws-artist,.ws-nav button,.os-caption-control)
33.1　样式 #workspace-module-view button:disabled
34.1　样式 #workspace-module-view :focus-visible
35.1　样式 #workspace-module-view .ws-artist-text:focus-visible
36.1　样式 #workspace-module-view button.ws-primary
37.1　样式 #workspace-module-view button.ws-primary:not(:disabled):hover
38.1　样式 #workspace-module-view .ws-danger
39.1　样式 .workspace-viewport
46.1　样式 #workspace-module-view .workspace-viewport:focus-visible
47.1　样式 .workspace-viewport[data-dragging]
48.1　样式 .workspace-world,.workspace-overlay
49.1　样式 .workspace-world
50.1　样式 .workspace-viewport[data-dragging] .workspace-world,.workspace-world[data-scaling]
51.1　样式 .ws-card,.ws-folder
52.1　样式 .workspace-overlay
53.1　样式 .workspace-overlay>*,.workspace-world>*
54.1　样式 .ws-glass
60.1　样式 .ws-menu.ws-glass,.ws-search.ws-glass
65.1　样式 .ws-toolbar,.ws-note,.ws-menu
67.1　样式 .ws-nav.canvas-toolbar
68.1　样式 .ws-nav.canvas-toolbar::before
69.1　样式 #workspace-module-view .ws-goto
70.1　样式 #workspace-module-view .ws-goto,#workspace-module-view .ws-name
71.1　样式 #workspace-module-view .ws-name
72.1　样式 .ws-menu
74.1　样式 #workspace-module-view .ws-menu button
77.1　样式 #workspace-module-view .ws-model-list
81.1　样式 #workspace-module-view .ws-model-list .surface-model-head
82.1　样式 #workspace-module-view .ws-model-list .surface-model-title
83.1　样式 #workspace-module-view .ws-model-list .surface-model-title .ws-request
86.1　样式 .ws-model-list .surface-model-title span
87.1　样式 #workspace-module-view .ws-model-list .surface-model-filter input
91.1　样式 #workspace-module-view .ws-model-list .surface-model-filter input:focus
92.1　样式 .ws-model-list .surface-model-list
96.1　样式 .ws-model-list .surface-model-list>*
97.1　样式 #workspace-module-view .ws-model-list button.ws-model-option
101.1　样式 #workspace-module-view .ws-model-list .ws-model-option[aria-checked=true]
104.1　样式 #workspace-module-view .ws-model-list .ws-model-option:focus-visible
105.1　样式 #workspace-module-view .ws-model-list[data-menu-input=pointer] button:not(:disabled):hover, #workspace-module-view .ws-model-list[data-menu-input=keyboard] button:focus-visible
109.1　样式 .ws-model-option::after
110.1　样式 .ws-model-option[aria-checked=true]::after
114.1　样式 .ws-model-list .ws-model-name
115.1　样式 .ws-model-list .ws-model-name small
119.1　样式 .ws-model-list .ws-model-state
120.1　样式 .ws-model-option[data-capability=used] .ws-model-state
121.1　样式 .ws-model-group
125.1　样式 .ws-model-group:not(:first-child)
126.1　样式 .ws-model-group span
127.1　样式 .ws-model-group small
128.1　样式 .ws-model-actions
129.1　样式 #workspace-module-view .ws-model-actions button
130.1　条件或定义 @container ws-model-menu (max-width:270px)
131.3　样式 .ws-model-list .surface-model-title span
132.3　样式 #workspace-module-view .ws-model-actions button
133.3　样式 #workspace-module-view .ws-model-list button.ws-model-option
135.1　样式 #workspace-module-view .ws-menu button:focus-visible
136.1　样式 #workspace-module-view :is(.ws-request,.ws-error)
138.1　样式 #workspace-module-view .ws-menu .ws-error
139.1　样式 .ws-note
140.1　样式 .ws-note span
141.1　样式 .ws-note button
142.1　样式 .ws-toolbar
143.1　样式 .ws-toolbar button
144.1　样式 .workspace-viewport[data-drop]
145.1　样式 .workspace-overlay>.iris-chat-layer
149.1　样式 .iris-chat-layer *
151.1　样式 .workspace-overlay>.iris-chat-layer[data-open=true]
152.1　样式 .workspace-overlay>.ws-nav.canvas-toolbar
153.1　样式 #workspace-module-view .ws-goto
154.1　样式 .iris-chat-layer .ws-mini
155.1　样式 .iris-chat-layer[data-open=false] .ws-mini .chat-layer-details
156.1　样式 .iris-chat-layer>.ws-mini .chat-layer-details
157.1　样式 .iris-chat-layer .chat-layer-details[hidden]
158.1　样式 .ws-mini .chat-layer-summary
159.1　样式 .ws-mini .chat-layer-name
160.1　样式 .ws-mini .chat-layer-status
161.1　样式 .ws-elapsed
162.1　样式 .ws-elapsed:empty
163.1　样式 #workspace-module-view .ws-artist
168.1　样式 .ws-artist .role-ring
169.1　样式 .ws-artist[data-rest] *,.ws-artist[data-rest] *::before,.ws-artist[data-rest] *::after
170.1　样式 .ws-artist:is([data-phase=expanded],[data-phase=collapsed]):is(:hover,:focus-visible), .workspace-viewport[data-drop=artist] .ws-artist
172.1　样式 .ws-artist:is([data-phase=expanded],[data-phase=collapsed]):active
173.1　样式 .ws-mini:has([data-state=active]) .chat-layer-status
174.1　样式 .ws-mini:has([data-state=warn]) .chat-layer-status
175.1　样式 .ws-badge
176.1　样式 .ws-artist[data-issue=unknown] .ws-badge
177.1　样式 .ws-artist:is([data-issue=persistence_failed],[data-issue=accounting_failed]) .ws-badge
178.1　样式 #workspace-module-view .ws-inbox
180.1　样式 .ws-studio[data-reference-drop]::after
185.1　样式 .iris-conversation .agent-conversation-welcome
186.1　样式 .iris-conversation .program-empty-identity
187.3　变量 --eyra-avatar　min(var(--work-avatar,142.86px),44cqw,max(0px,100cqh - 8px))
190.1　样式 .iris-conversation .program-empty-identity .chat-name
193.1　条件或定义 @container iris-welcome (max-height:40px)
194.3　样式 .iris-conversation .program-empty-identity
196.1　样式 #workspace-module-view .agent-sidebar .ws-fold
197.1　样式 #workspace-module-view .ws-expert-menu
198.1　样式 .ws-expert-menu button
199.1　样式 .ws-expert-profile
200.1　样式 .ws-expert-profile p
201.1　样式 .ws-expert-profile>span
202.1　样式 .ws-expert-main
203.1　样式 .ws-expert-main small
204.1　样式 .ws-expert-main strong
205.1　样式 .ws-expert-sample
207.1　样式 #workspace-module-view .ws-include-style
208.1　样式 .ws-thread
212.1　样式 .ws-log
213.1　样式 #workspace-module-view .ws-latest
214.1　样式 #workspace-module-view .ws-earlier
215.1　样式 #workspace-module-view .ws-following
216.1　样式 .iris-conversation .ws-log
218.1　样式 .iris-conversation .ws-log.chat-viewport
219.3　变量 --eyra-avatar　min(var(--work-avatar,142.86px),max(42px,100cqh - 32px))
220.3　变量 --user-avatar　min(var(--work-user-avatar,100px),max(32px,(100cqh - 32px) / 1.18))
222.1　条件或定义 @container agent-conversation (max-height:365px)
223.3　样式 .iris-conversation .ws-log
224.3　样式 .iris-conversation .ws-write
226.1　样式 .ws-log .program-messages
227.1　样式 .ws-log .chat-entry
228.1　样式 .ws-log [data-iris-extra]:empty
229.1　样式 .ws-job-actions:not(:empty)
230.1　样式 .ws-log .ws-order-model
232.1　样式 .ws-event-foot
233.1　样式 .ws-event-foot .ws-ops
234.1　样式 .ws-receipt-line
235.1　样式 .ws-order-model
236.1　样式 .ws-receipt:is([data-state=unknown],[data-state=persistence_failed],[data-state=unreadable]) .ws-status
237.1　样式 .ws-ops
238.1　样式 #workspace-module-view :is(.ws-ops button,.ws-old-ref,.ws-ref button)
239.1　样式 #workspace-module-view .ws-job-more
240.1　样式 #workspace-module-view :is(.ws-old-ref,.ws-ref button:first-child)
241.1　样式 .ws-reference-image
242.1　条件或定义 @container agent-conversation (max-width:320px) or (max-height:365px)
243.2　样式 .ws-write .ws-hint
245.1　样式 .ws-hint
246.1　样式 #workspace-module-view .ws-studio :is(.ws-tools-toggle,.ws-mention)
250.1　样式 #workspace-module-view .ws-studio .ws-tools-toggle svg
251.1　样式 #workspace-module-view .ws-tools-toggle[aria-expanded=true]
252.1　样式 .ws-tools-toggle[aria-expanded=true] svg
253.1　条件或定义 @media(prefers-reduced-motion:no-preference)
254.3　样式 body:not(.reduce-motion) .ws-tools-toggle svg
256.1　样式 #workspace-module-view .ws-model-row
257.1　样式 #workspace-module-view .ws-model-row button
262.1　样式 #workspace-module-view .ws-model-row button:enabled:is(:hover,:focus-visible,[aria-expanded=true])
263.1　样式 #workspace-module-view .ws-model-row button[aria-expanded=true]
267.1　样式 .ws-model-row small
268.1　样式 .ws-model-row span
269.1　样式 .ws-model-row button::after
270.1　样式 .ws-model-row button[aria-expanded=true]::after
271.1　条件或定义 @media(prefers-reduced-motion:no-preference)
272.3　样式 body:not(.reduce-motion) .ws-model-row button::after
273.3　样式 body:not(.reduce-motion) #workspace-module-view .ws-menu.ws-glass.ws-model-list
275.1　条件或定义 @keyframes ws-model-in
275.24　样式 from
276.1　条件或定义 @container agent-conversation (max-width:355px)
277.3　样式 #workspace-module-view .ws-model-row
278.3　样式 #workspace-module-view .ws-model-row button
279.3　样式 .ws-model-row button::after
281.1　样式 #workspace-module-view .ws-send-row button
282.1　样式 #workspace-module-view .ws-send-row .ws-primary
286.1　样式 .ws-send-row .ws-primary svg
287.1　样式 .ws-primary[data-stop=false] rect,.ws-primary[data-stop=true] path
288.1　样式 .ws-primary[data-stop=true] rect
289.1　样式 #workspace-module-view .ws-send-row .ws-primary
292.1　样式 #workspace-module-view .iris-conversation .ws-send-row .ws-artist-text
295.1　样式 #workspace-module-view .ws-restore-draft
296.1　条件或定义 @container agent-conversation (max-width:340px)
297.3　样式 .ws-send-row
298.3　样式 #workspace-module-view .ws-studio .ws-mention
299.3　样式 .agent-sidebar .agent-sidebar-tools
300.3　样式 #workspace-module-view .ws-model-row
302.1　样式 #workspace-module-view .ws-send-row .ws-primary:disabled
303.1　样式 #workspace-module-view .ws-send-row .ws-primary:enabled:hover
304.1　样式 .ws-search
305.1　样式 #workspace-module-view .ws-search button
306.1　样式 .ws-card,.ws-folder
309.1　样式 .ws-card
310.1　样式 .ws-card[data-placement]
311.1　样式 .workspace-world>:is(.ws-card,.ws-folder)[data-surface=artist-area]
312.1　样式 .ws-picture
316.1　样式 .ws-picture>.ws-thumb
317.1　条件或定义 @media(prefers-reduced-motion:no-preference)
318.2　样式 body:not(.reduce-motion) .ws-card:not(.is-moving) .ws-picture
320.1　样式 .ws-thumb
321.1　样式 #workspace-module-view .ws-working
322.1　样式 #workspace-module-view .ws-working
323.1　样式 .ws-order-badge
325.1　样式 .ws-card[data-placement] .ws-order-badge
326.1　样式 :is([data-order=persistence_failed],[data-order=accounting_failed])>.ws-order-badge
327.1　样式 .ws-working.is-live::after
328.1　条件或定义 @keyframes ws-shift
328.22　样式 to
329.1　样式 .ws-folder
333.1　样式 .ws-folder:is([data-canvas-focus],:focus-visible)
334.1　样式 .ws-folder-title
335.1　样式 .ws-folder-title small
336.1　样式 .ws-folder-title b
337.1　样式 #workspace-module-view .ws-folder-title small
338.1　样式 .ws-card:is(.is-selected,.is-target,:focus-within,:hover)
339.1　样式 #workspace-module-view .ws-card[data-placement]:focus-visible
340.1　样式 .ws-card:is(.is-selected,.is-target,:focus-visible) .ws-picture
343.1　样式 .ws-card.is-target .ws-picture
344.1　样式 .ws-card.is-cut .ws-picture
345.1　样式 .ws-folder.is-drop
346.1　样式 .ws-card.is-moving,.ws-folder.is-moving
347.1　样式 .ws-card.is-moving[data-placement]
348.1　样式 .ws-queue
354.1　样式 .ws-queue:focus-visible
355.1　样式 .ws-queue small
356.1　样式 .ws-queue.is-live::before
360.1　条件或定义 @keyframes ws-drawing-pulse
360.29　样式 0%,100%
360.65　样式 50%
361.1　条件或定义 @keyframes ws-draw-turn
361.26　样式 to
362.1　条件或定义 @media (prefers-reduced-motion:no-preference)
363.3　样式 body:not(.reduce-motion,[data-visible=false]) .ws-queue.is-live::before
364.3　样式 body:not(.reduce-motion,[data-visible=false]) .ws-queue.is-live
369.1　条件或定义 @keyframes ws-generating
369.27　样式 to
370.1　条件或定义 @media (prefers-reduced-motion:reduce)
370.41　样式 .ws-queue::before,.ws-working::after
371.1　样式 body.reduce-motion .ws-queue::before,body.reduce-motion .ws-working::after
372.1　样式 .ws-receipt[data-state=completed] .ws-status
373.1　样式 .ws-receipt[data-state=completed] .ws-status::before
374.1　样式 .ws-receipt[data-state=running] .ws-ops button:first-child
375.1　样式 .ws-receipt .ws-ops
376.1　样式 body[data-visible=false] .ws-queue::before
377.1　样式 .workspace-overlay .ws-select-box
379.1　样式 #workspace-module-view .ws-viewer
381.1　样式 .ws-viewer-head,.ws-controls
382.1　样式 .ws-viewer-head
383.1　样式 .ws-viewer-head strong
384.1　样式 #workspace-module-view .ws-window-close
385.1　样式 .ws-stage
386.1　样式 .ws-pane
387.1　样式 .ws-pane:active
388.1　样式 .ws-full
389.1　样式 .ws-stage[data-mode=pair] .ws-pane+.ws-pane
390.1　样式 .ws-stage:is([data-mode=wipe],[data-mode=single]) .ws-pane
391.1　样式 .ws-description
393.1　样式 .ws-stage[data-mode=wipe] .ws-pane+.ws-pane .ws-description
394.1　样式 .ws-divider
395.1　样式 #workspace-module-view .ws-divider-input
397.1　样式 .ws-divider-input::-webkit-slider-thumb
398.1　样式 .ws-controls
399.1　条件或定义 @container(max-width:820px)
400.3　样式 #workspace-module-view .ws-viewer
401.3　样式 .ws-toolbar
402.3　样式 #workspace-module-view .ws-toolbar button
403.3　样式 .ws-controls,.ws-viewer-head
404.3　样式 .ws-note
406.1　条件或定义 @container(max-width:525px)
407.3　样式 .ws-nav.canvas-toolbar
408.3　样式 #workspace-module-view .ws-goto
409.3　样式 .ws-controls
411.1　条件或定义 @media(prefers-reduced-motion:reduce)
412.3　样式 #workspace-module-view *,#workspace-module-view *::before,#workspace-module-view *::after
414.1　样式 body.reduce-motion #workspace-module-view *,body.reduce-motion #workspace-module-view *::before,body.reduce-motion #workspace-module-view *::after
415.1　样式 :is(#workspace-module-view[hidden],body[data-visible=false] #workspace-module-view) *, :is(#workspace-module-view[hidden],body[data-visible=false] #workspace-module-view) *::before, :is(#workspace-module…
419.1　样式 .iris-conversation .ws-receipt[data-work=true], .iris-conversation .ws-receipt[data-work=true] .chat-main
421.1　样式 .iris-conversation :is(.ws-brief,.ws-job-actions)
422.1　样式 .iris-conversation .ws-brief
423.1　样式 .iris-conversation .ws-job-actions:empty
```

## workspace.mjs

`核心/OS/Program/workspace/workspace.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas · 直接引用 app.mjs、canvas-window.mjs

```text
34.5　创建或交互 world.style.setProperty　'--ws-camera'
44.14　创建或交互 doc.getElementById　'workspace-module-view'
45.15　创建或交互 doc.getElementById　'dock-workspace'
51.18　创建或交互 root.querySelector　'.canvas-surface'
51.62　创建或交互 root.querySelector　'.workspace-world'
52.17　创建或交互 root.querySelector　'.workspace-overlay'
56.13　创建或交互 el　'div'
57.3　创建或交互 nav.setAttribute　'role'
57.36　创建或交互 nav.setAttribute　'aria-label'
58.3　动态状态 nav.dataset.canvasInput　''
59.14　创建或交互 el　'input'
60.3　创建或交互 goto.setAttribute　'aria-label'
60.48　动态状态 goto.hidden　true
61.3　动态状态 goto.dataset.canvasInput　''
64.3　动态状态 bar.controls.fit.dataset.workspaceReset　''
65.29　创建或交互 el　'button'
66.22　动态状态 find.onclick　jump
87.7　动态状态 bar.controls.minus.disabled　value<=.55
88.7　动态状态 bar.controls.plus.disabled　value>=2.3
91.7　动态状态 nav.dataset.zoomTarget　target
92.7　创建或交互 bar.controls.scale.setAttribute　'aria-label'
100.61　创建或交互 world.toggleAttribute　'data-scaling'
101.7　动态状态 world.style.transform　'translate('+x+'px,'+y+'px) scale('+scale+')'
122.21　动态状态 goto.hidden　false
125.25　动态状态 goto.hidden　true
126.3　动态状态 goto.onblur　finishJump
127.3　动态状态 goto.onkeydown　e=>{ if(e.isComposing)return; if(e.key==='Escape'){finishJump();viewport.focus();return;} if(e.key!=='Enter')return; if(board.s…
154.67　创建或交互 doc.addEventListener　event
167.7　创建或交互 viewport.style.setProperty　'--ws-sidebar'
173.9　动态状态 root.dataset.projectId　id
188.51　动态状态 viewport.dataset.dragging　'true'
192.3　创建或交互 root.addEventListener　'click'
208.3　创建或交互 entry.addEventListener　'click'
209.3　创建或交互 doc.addEventListener　'iris-chat-open'
210.3　创建或交互 root.addEventListener　'wheel'
212.8　创建或交互 world.querySelector　'.ws-cast-shelf:is([data-moving],[data-drag])'
228.3　创建或交互 doc.addEventListener　'keydown'
229.80　创建或交互 root.querySelector　'[data-canvas-modal]'
229.123　创建或交互 doc.querySelector　'dialog:modal'
248.60　创建或交互 entry.setAttribute　'aria-current'
252.3　创建或交互 doc.addEventListener　'workspace-view-change'
253.3　创建或交互 doc.addEventListener　'workspace-view-before-change'
254.3　创建或交互 doc.addEventListener　'visibilitychange'
290.21　动态状态 root.inert　true
294.35　动态状态 root.inert　false
```
