# 界面 · Link 协同

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## icon.ico

`核心/OS/Program/official/link/product/desktop/icon.ico`

产品与共享层 · 原清单未列入

```text
1.1　资源 icon.ico　60618 字节
```

## icon.png

`核心/OS/Program/official/link/product/desktop/icon.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 icon.png　24956 字节
```

## link-mark.ico

`核心/OS/Program/official/link/product/desktop/link-mark.ico`

产品与共享层 · 原清单未列入

```text
1.1　资源 link-mark.ico　60618 字节
```

## link-mark.png

`核心/OS/Program/official/link/product/desktop/link-mark.png`

产品与共享层 · 原清单未列入

```text
1.1　资源 link-mark.png　24956 字节
```

## link-preload.cjs

`核心/OS/Program/official/link/product/desktop/link-preload.cjs`

产品与共享层 · 原清单未列入

```text
4.3　创建或交互 document.addEventListener　'DOMContentLoaded'
5.5　动态状态 document.documentElement.dataset.osHosted　'true'
```

## link.cjs

`核心/OS/Program/official/link/product/desktop/link.cjs`

产品与共享层 · 原清单未列入

```text
64.14　创建或交互 BrowserWindow　{ width: 1280, height: 830, minWidth: 360, minHeight: 560, title: name, backgroundColor: '#171a1b', icon: path.join(__dirname, …
83.5　创建或交互 window.webContents.setWindowOpenHandler　() => ({ action: 'deny' })
```

## codex-window-host.cjs

`核心/OS/Program/official/link/product/office/scripts/codex-window-host.cjs`

工程工具 · 原清单未列入

```text
55.3　创建或交互 signal.addEventListener　'abort'
```

## access-guide.mjs

`核心/OS/Program/official/link/product/office/web/access-guide.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.cjs、link.mjs

```text
22.5　动态状态 button.dataset.copied　String(copied)
23.5　动态状态 button.querySelector('i').dataset.icon　copied ? 'check' : 'copy'
23.5　创建或交互 button.querySelector　'i'
24.43　动态状态 button.dataset.tip　text
26.5　创建或交互 button.setAttribute　'aria-label'
31.18　创建或交互 control.setAttribute　'aria-disabled'
43.5　动态状态 panel.hidden　true
55.11　动态状态 panel.hidden　false
73.3　动态状态 button.onclick　emptyButton.onclick = copy
73.20　动态状态 emptyButton.onclick　copy
74.3　动态状态 close.onclick　()=>{ panel.hidden = true; (source?.checkVisibility() ? source : button).focus(); }
75.5　动态状态 panel.hidden　true
78.3　创建或交互 panel.addEventListener　'keydown'
```

## build-status.mjs

`核心/OS/Program/official/link/product/office/web/build-status.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link-status.mjs

```text
1.1　界面模块 build-status.mjs
```

## canvas-update.mjs

`核心/OS/Program/official/link/product/office/web/canvas-update.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
8.3　创建或交互 target.addEventListener　name
34.22　创建或交互 doc.querySelectorAll　'textarea,input:not([type=checkbox]):not([type=radio])'
49.4　创建或交互 doc.querySelector　'dialog[open],:popover-open,#pair-detail:not([hidden])'
52.4　创建或交互 doc.querySelector　'#growth-details:not([hidden]),#growth-details[aria-busy=true],#growth-details .gl-editor:not(:empty)'
64.4　动态状态 root.dataset.reloadState　'waiting'
72.24　动态状态 root.dataset.reloadState　'reloading'
73.45　动态状态 root.dataset.reloadState　'failed'
```

## cloud-office.mjs

`核心/OS/Program/official/link/product/office/web/cloud-office.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
5.18　创建或交互 document.getElementById　id
13.16　创建或交互 form.querySelector　'[type=submit]'
16.49　动态状态 form.hidden　true
16.66　动态状态 details.hidden　true
17.16　动态状态 mandate.hidden　true
17.52　动态状态 mandate.querySelector('button').disabled　false
17.52　创建或交互 mandate.querySelector　'button'
17.99　创建或交互 goals.replaceChildren
18.29　创建或交互 candidate.replaceChildren
18.102　动态状态 election.hidden　true
19.5　动态状态 pair.hidden　true
19.22　动态状态 pair.disabled　false
19.42　创建或交互 details.replaceChildren
19.90　动态状态 refresh.disabled　false
19.113　动态状态 submit.disabled　false
25.5　动态状态 form.hidden　value.member||value.application==='pending'
33.22　界面构造 element　element('dt',label)
33.42　界面构造 element　element('dd',text)
34.5　动态状态 details.hidden　false
37.7　动态状态 mandate.hidden　false
37.28　创建或交互 goals.replaceChildren
39.21　界面构造 element　element('label')
39.44　界面构造 element　element('input')
39.67　界面构造 element　element('input')
42.34　创建或交互 defer.setAttribute　'aria-label'
43.9　动态状态 check.onchange　()=>{defer.hidden=defer.disabled=check.checked;}
43.29　动态状态 defer.hidden　defer.disabled=check.checked
43.42　动态状态 defer.disabled　check.checked
44.28　创建或交互 document.createTextNode　goal.title
47.5　动态状态 pair.hidden　value.canPair!==true
49.20　界面构造 element　element('button','确认本机工位')
51.7　创建或交互 button.setAttribute　'aria-label'
52.7　动态状态 button.onclick　()=>void load({kind:'confirm-station',owner,id:station.id,offset:round?.offset??0})
53.18　界面构造 element　element('dd')
55.22　界面构造 element　element('dt',station.name)
59.5　动态状态 election.hidden　false
62.5　创建或交互 candidate.replaceChildren　new Option('选择候选人','')
65.5　动态状态 vote.hidden　!round.candidates.length
67.5　动态状态 withdraw.hidden　!round.mine
67.33　动态状态 prev.hidden　round.offset===0
67.62　动态状态 next.hidden　!round.more
70.3　动态状态 candidate.onchange　()=>{ const row=round?.candidates.find(c=>c.id===candidate.value); statement.textContent=[row?.statement,row?.goal].filter(Bool…
75.3　动态状态 prev.onclick　()=>changePage(round.offset-20)
76.3　动态状态 next.onclick　()=>changePage(round.offset+20)
80.3　动态状态 vote.onsubmit　event=>{event.preventDefault();if(candidate.value&&reason.value.trim())cast(candidate.value,reason.value.trim());}
81.3　动态状态 withdraw.onclick　()=>cast(null,'')
82.3　动态状态 mandate.onsubmit　async event=>{ event.preventDefault();if(!stage||busy)return; const fields=new FormData(mandate),selected=fields.getAll('select…
87.35　动态状态 mandate.querySelector('button').disabled　true
87.35　创建或交互 mandate.querySelector　'button'
87.81　动态状态 refresh.disabled　true
95.42　动态状态 mandate.querySelector('button').disabled　false
95.42　创建或交互 mandate.querySelector　'button'
95.89　动态状态 refresh.disabled　false
97.3　动态状态 pair.onclick　async()=>{ if(busy||!owner)return; const turn=++serial;busy=true;pair.disabled=true;refresh.disabled=true; try{ const result=aw…
99.35　动态状态 pair.disabled　true
99.54　动态状态 refresh.disabled　true
107.42　动态状态 pair.disabled　false
107.62　动态状态 refresh.disabled　false
112.15　动态状态 refresh.disabled　true
112.37　动态状态 submit.disabled　true
112.58　动态状态 form.hidden　true
112.75　动态状态 details.hidden　true
112.95　动态状态 pair.hidden　true
112.112　动态状态 election.hidden　true
112.133　动态状态 mandate.hidden　true
112.153　创建或交互 details.replaceChildren
122.42　动态状态 refresh.disabled　false
122.65　动态状态 submit.disabled　false
124.3　动态状态 open.hidden　false
125.3　动态状态 open.onclick　()=>{if(!dialog.open){dialog.showModal();void load();}}
125.38　创建或交互 dialog.showModal
126.3　动态状态 byId('cloud-close').onclick　()=>dialog.close()
127.3　创建或交互 dialog.addEventListener　'close'
128.3　动态状态 refresh.onclick　()=>void load()
129.3　动态状态 form.onsubmit　event=>{ event.preventDefault(); if(!owner||busy)return; const fields=new FormData(form); void load({owner,about:fields.get('ab…
```

## collaboration-inbox.mjs

`核心/OS/Program/official/link/product/office/web/collaboration-inbox.mjs`

产品与共享层 · 原清单未列入 · 直接引用 project-board.mjs

```text
82.12　创建或交互 document.createElement　tag
84.12　动态状态 el.className　cls
97.16　界面构造 node　node('article', '', cls)
98.3　动态状态 item.dataset.kind　kind
99.16　界面构造 node　node('i')
100.3　动态状态 icon.dataset.icon　icons[kind] || icons.info
101.3　创建或交互 icon.setAttribute　'role'
102.3　创建或交互 icon.setAttribute　'aria-label'
103.16　界面构造 node　node('div')
104.15　界面构造 node　node('strong',label,'feed-author')
105.25　界面构造 node　node('span',text,'feed-headline')
106.47　界面构造 node　node('code',path)
122.17　界面构造 node　node('p',available?'暂无协作事项':'暂无公开工单','inbox-empty')
125.3　创建或交互 target.replaceChildren　frag
```

## delivery-activity.mjs

`核心/OS/Program/official/link/product/office/web/delivery-activity.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
7.17　创建或交互 document.getElementById　'activity'
28.12　创建或交互 document.createElement　'span'
29.3　动态状态 el.className　'delivery-'+type
37.41　创建或交互 caption.classList.contains　'away'
38.81　创建或交互 caption.replaceChildren　notice
53.3　动态状态 next.dataset.phase　row.phase
```

## desk-art.css

`核心/OS/Program/official/link/product/office/web/desk-art.css`

产品与共享层 · 原清单未列入

```text
4.1　样式 :is(.seat,#station-note)[data-program=core]
4.45　变量 --work-color　#d6f2ef
4.66　变量 --arrival　0ms
5.1　样式 :is(.seat,#station-note)[data-program=executor]
5.49　变量 --work-color　#dbe2ff
5.70　变量 --arrival　38ms
6.1　样式 :is(.seat,#station-note)[data-program=browser]
6.48　变量 --work-color　#d3ecff
6.69　变量 --arrival　76ms
7.1　样式 :is(.seat,#station-note)[data-program=link]
7.45　变量 --work-color　#e8e2ff
7.66　变量 --arrival　114ms
8.1　样式 :is(.seat,#station-note)[data-program=center]
8.47　变量 --work-color　#f8eddc
8.68　变量 --arrival　152ms
9.1　样式 :is(.seat,#station-note)[data-program=settings]
9.49　变量 --work-color　#def4ea
9.70　变量 --arrival　190ms
10.1　样式 :is(.seat,#station-note)[data-program=center_lab]
10.51　变量 --work-color　#e0f5fc
10.72　变量 --arrival　228ms
11.1　样式 :is(.seat,#station-note)[data-program=operations]
11.51　变量 --work-color　#ffdfdf
11.72　变量 --arrival　266ms
12.2　样式 :is(.seat,#station-note)[data-program=iris]
12.46　变量 --work-color　#d2eef8
12.67　变量 --arrival　54ms
13.1　样式 :is(.seat,#station-note)[data-program=workspace]
13.50　变量 --work-color　#f4e8f5
14.1　样式 :is(.seat,#station-note)[data-program=workstation]
14.52　变量 --work-color　#f9e6e1
15.1　样式 .seat .studio
16.1　样式 .seat[data-program] .studio
17.1　样式 .seat[data-art-template=maintainer] .studio
18.1　样式 .seat[data-art-template=reception] .studio
19.1　样式 .seat[data-art-template=archive] .studio
20.1　样式 .studio .sweep,.group-art .sweep
21.1　样式 .studio :is(.glider,.iris,.flare,.weave)
22.1　样式 .seat .portrait:is([data-state=lost],[data-state=offline],[data-state=sync])
23.1　样式 .seat .portrait[data-state=working] .sweep
24.1　样式 .seat .portrait[data-state=waiting]
25.1　样式 .seat .portrait[data-state=error]
27.1　条件或定义 @keyframes link-sweep
28.3　样式 0%
29.3　样式 14%,56%
30.3　样式 74%,100%
32.1　条件或定义 @keyframes link-navigate
33.3　样式 0%,100%
34.3　样式 43%,52%
36.1　条件或定义 @keyframes link-connect
37.3　样式 0%,100%
38.3　样式 45%,56%
40.1　条件或定义 @keyframes link-spin
40.22　样式 to
41.1　条件或定义 @keyframes link-shine
42.3　样式 0%,100%
43.3　样式 44%
45.1　条件或定义 @media(prefers-reduced-motion:no-preference)
46.3　样式 body:not(.reduce-motion,[data-visible=false]) #surface[data-view=stations]
47.5　样式 & .seat[data-state=working]:not([data-pair]) .studio, & .portrait[data-state=working]
49.7　样式 & .sweep
50.7　样式 & .glider
51.7　样式 & .weave
52.7　样式 & .iris
53.7　样式 & .flare
55.5　样式 & .portrait:is(.face-workstation,.face-workspace)[data-state=working] .sweep
58.1　样式 #surface:is([data-moving],[data-arranging]) .studio *, .seat[data-offscreen] :is(.studio *,.status-signal i)
```

## desk-art.mjs

`核心/OS/Program/official/link/product/office/web/desk-art.mjs`

产品与共享层 · 原清单未列入 · 直接引用 growth-office.mjs、link.mjs、station-glance.mjs

```text
86.45　标记 defs
96.11　标记 g.glider
108.11　标记 g.weave
108.40　标记 g
108.73　标记 g.weave.second
125.54　标记 g
132.11　标记 g.flare
133.6　标记 path
139.11　标记 g.iris
163.11　标记 g
224.13　创建或交互 doc.createElement　'article'
225.2　动态状态 seat.className　'seat home-seat'
225.34　动态状态 seat.tabIndex　0
226.2　创建或交互 seat.setAttribute　'role'
226.37　创建或交互 seat.setAttribute　'aria-expanded'
227.2　动态状态 seat.innerHTML　'<span class="seat-art"><span class="seat-arrival" aria-hidden="true"></span><span class="art"></span></span>'+ '<strong class=…
227.18　标记 span.seat-art
227.41　标记 span.seat-arrival
227.94　标记 span.art
228.4　标记 strong.name
228.25　标记 i
228.58　标记 span
228.71　标记 small
229.4　标记 span.seat-state
229.29　标记 span.status-signal
229.76　标记 i
229.83　标记 i
229.90　标记 i
230.4　标记 span.seat-state-label
230.42　标记 span.seat-worker
231.4　标记 span.seat-brief
231.36　标记 span.seat-project
```

## elements.mjs

`核心/OS/Program/official/link/product/office/web/elements.mjs`

产品与共享层 · 原清单未列入 · 直接引用 cloud-office.mjs

```text
2.16　创建或交互 document.createElement　tag
4.18　动态状态 node.className　className
9.16　界面构造 element　element('i')
10.3　动态状态 node.dataset.icon　name
11.3　创建或交互 node.setAttribute　'aria-hidden'
16.15　界面构造 element　element('details', null, className)
17.19　界面构造 element　element('summary', null, 'disclosure')
18.25　创建或交互 icon　'chevron-right'
19.16　界面构造 element　element('div', null, 'disclosure-body')
```

## inter-variable.woff2

`核心/OS/Program/official/link/product/office/web/fonts/inter-variable.woff2`

产品与共享层 · 原清单未列入

```text
1.1　资源 inter-variable.woff2　350460 字节
```

## notosanssc-variable.woff2

`核心/OS/Program/official/link/product/office/web/fonts/notosanssc-variable.woff2`

产品与共享层 · 原清单未列入

```text
1.1　资源 notosanssc-variable.woff2　7782072 字节
```

## growth-office.css

`核心/OS/Program/official/link/product/office/web/growth-office.css`

产品与共享层 · 原清单未列入

```text
2.1　样式 #growth-office,#growth-details,.gl-seat-popover
3.2　变量 --gl-line　var(--line)
3.24　变量 --gl-mint　var(--mint)
3.46　变量 --gl-accent　var(--accent)
3.72　变量 --gl-amber　light-dark(#88520c,#f3be72)
6.1　样式 #growth-office
7.1　样式 #growth-office .project-zone
9.1　样式 #lines path.member-route.contact
10.1　样式 #lines path.member-route.work
12.1　样式 #board #growth-office[data-tree] > h2.project-zone
13.1　样式 #board #growth-office[data-tree]:has(.gl-desk)::before
17.1　样式 #board #growth-office[data-account-root]:not(:has(.gl-desk:not([data-self=true])))::before
18.1　条件或定义 @media(max-width:560px)
19.3　样式 #board:has(.speech:not([data-parked])) #growth-office[data-tree]:has(.gl-desk)::before
21.1　样式 #growth-office[data-tree] .gl-sync
22.1　样式 #growth-office button
23.1　样式 #growth-office button:focus-visible
24.1　样式 #growth-office .gl-title
25.1　样式 #growth-office .gl-heading
26.1　样式 #open-growth[aria-expanded=true]
27.1　样式 #growth-office .gl-sync
27.25　变量 --signal　var(--gl-mint)
28.1　样式 #growth-office .gl-sync:is([data-sync=retrying],[data-sync=offline])
28.70　变量 --signal　var(--gl-amber)
29.1　样式 #growth-office .gl-sync:not([data-sync=live],[data-sync=retrying],[data-sync=offline])
29.88　变量 --signal　var(--gl-accent)
30.1　样式 #growth-office .gl-title:has(#connection:not([hidden])) .gl-sync
31.1　样式 #growth-office [data-more]
32.1　样式 #surface[data-ready][data-view=stations] #world #growth-office :is(.gl-desk,.gl-desk *,button)
33.1　样式 #growth-office .gl-layout
36.1　样式 #growth-office .gl-desk
37.1　样式 #growth-office .gl-desk .seat-art
38.1　样式 #growth-office .gl-desk[data-self=true] .seat-art::before
43.1　样式 #growth-office .gl-desk[data-self=true] .name
44.1　样式 #growth-office .gl-desk[data-self=true] .name small
46.1　样式 #growth-office .gl-desk .name
47.1　样式 #growth-office .gl-desk .seat-state
48.1　样式 #growth-office .gl-desk .seat-worker
49.1　样式 #growth-office .gl-desk .seat-brief
53.1　样式 #growth-office .gl-desk[data-online=false] .seat-brief
54.1　样式 #growth-office .gl-desk:is(:focus-visible,[aria-expanded=true]) .name span
55.1　样式 #growth-office .gl-desk[data-state=working] .seat-state-label
56.1　样式 #growth-office .gl-emblem
58.2　变量 --eyra-light　var(--station-accent,#7ec4ff)
58.69　变量 --pulse　2.4s
60.1　样式 #growth-office .gl-emblem .role-face
64.1　样式 #growth-office .gl-desk[data-online=false] .gl-emblem
65.1　样式 #growth-office .gl-desk:not([data-state=working]) .gl-emblem, #growth-office .gl-desk:not([data-state=working]) .gl-emblem :is(*), #growth-office .gl-desk:not([data-state=working]) .gl-emblem::before, #g…
69.1　样式 #growth-office [hidden],#growth-details[hidden],#growth-details [hidden]
70.1　样式 #growth-details
74.1　样式 #growth-details .gl-topbar
79.1　样式 #growth-details .gl-brand
80.1　样式 #growth-details .gl-brand svg
81.1　样式 #growth-details .gl-brand b
82.1　样式 #growth-details .gl-id
86.1　样式 #growth-details .gl-id:empty
87.1　样式 #growth-details .gl-top
88.1　样式 #growth-details .gl-top:has(select[hidden])
89.1　样式 #growth-details .gl-top select
90.1　样式 #growth-details .gl-head-actions
92.1　样式 #growth-office .gl-svg-lines
93.1　样式 #growth-office .gl-edge
94.1　样式 #growth-office .gl-edge[data-kind=issue]
95.1　样式 #growth-office .gl-edge[data-kind=peer]
96.1　样式 #growth-office .gl-directory
97.1　样式 .gl-seat-popover
98.1　样式 .gl-seat-popover[hidden],#growth-details footer:empty
99.1　样式 .gl-pop-head
100.1　样式 .gl-pop-head>div
101.1　样式 .gl-avatar
106.1　样式 .gl-avatar img
107.1　样式 .gl-pop-head b
108.1　样式 .gl-pop-head small
109.1　样式 .gl-pop-head small::before
110.1　条件或定义 @media(prefers-reduced-motion:no-preference)
111.2　样式 body:not(.reduce-motion,[data-visible=false]) .gl-pop-body
112.2　条件或定义 @keyframes gl-reveal
112.23　样式 from
112.64　样式 to
114.1　样式 .gl-pop-head small
115.1　样式 .gl-pop-close
116.1　样式 .gl-pop-body
117.1　样式 .gl-pop-body h4,.gl-pop-body p
118.1　样式 .gl-pop-task
119.1　样式 .gl-pop-task strong
120.1　样式 .gl-pop-body .gl-pop-bio
121.1　样式 .gl-pop-task :is(span,small),.gl-pop-body h4
122.1　样式 .gl-pop-body .gl-agenda
123.1　样式 .gl-pop-body .gl-agenda h4
124.1　样式 .gl-agenda-list,.gl-agenda-work,.gl-agenda-row
125.1　样式 .gl-agenda-list:empty,.gl-agenda>small:empty
126.1　样式 .gl-agenda-row
127.1　样式 .gl-agenda-row[data-live=true]
128.1　样式 .gl-agenda-row strong
129.1　样式 :is(.gl-agenda,.gl-local) :is(small,code,summary),.gl-agenda-work p
130.1　样式 .gl-agenda-work
131.1　样式 :is(.gl-agenda,.gl-local) code
132.1　样式 :is(.gl-agenda,.gl-local) summary
133.1　样式 .gl-agenda-pages,.gl-agenda-line
134.1　样式 .gl-agenda-line>:last-child
135.1　样式 .gl-agenda-row[data-live=true] .gl-agenda-line>:last-child
136.1　样式 .gl-agenda-pages button
137.1　样式 .gl-agenda-pages button:disabled
138.1　样式 .gl-pop-body [hidden]
141.1　样式 #growth-details .gl-workbench
146.1　样式 #growth-details .gl-main
147.1　样式 #growth-details .gl-issue-intro
151.1　样式 #growth-details .gl-fb-chips
152.1　样式 #growth-details .gl-fb-chips span
155.1　样式 :is(#growth-details,.gl-seat-popover) .gl-row
156.1　样式 :is(#growth-details,.gl-seat-popover) .gl-row b
157.1　样式 #growth-details .gl-task
161.1　样式 #growth-details .gl-stage-tag
164.1　样式 #growth-details .gl-task[data-stage=working] .gl-stage-tag
165.1　样式 #growth-details .gl-task[data-stage=submitted] .gl-stage-tag
166.1　样式 #growth-details .gl-task:is([data-stage=verified],[data-stage=merged]) .gl-stage-tag
167.1　样式 #growth-details .gl-path
168.1　样式 #growth-details .gl-review-note
169.1　样式 #growth-details .gl-task-actions,#growth-details .gl-issue-actions
170.1　样式 #growth-details .gl-grants
171.1　样式 #growth-details .gl-grants:empty
172.1　样式 #growth-details .gl-grants h4
173.1　样式 #growth-details .gl-access
179.1　样式 #growth-details .gl-editor
180.1　样式 #growth-details .gl-editor:not(:empty)
181.1　样式 #growth-details .gl-editor p
182.1　样式 #growth-details .gl-editor-head
183.1　样式 #growth-details .gl-hint
184.1　样式 #growth-details .gl-field
185.1　样式 #growth-details .gl-task-spec,#growth-details .gl-fb-pick
188.1　样式 #growth-details .gl-diff-box
191.1　样式 #growth-details .gl-diff-head
195.1　样式 #growth-details .gl-diff-head b
196.1　样式 #growth-details .gl-diff-stat
197.1　样式 #growth-details .gl-diff-lines
198.1　样式 #growth-details .gl-diff-row
199.1　样式 #growth-details .gl-diff-row[data-type=add]
200.1　样式 #growth-details .gl-diff-row[data-type=del]
201.1　样式 #growth-details .gl-ln
202.1　样式 #growth-details .gl-sg
203.1　样式 #growth-details .gl-diff-row code
204.1　样式 #growth-details .gl-diff-more
206.1　样式 #growth-details .gl-compare-details
207.1　样式 #growth-details .gl-compare-details summary
208.1　样式 #growth-details .gl-compare-details[open] summary
209.1　样式 #growth-details .gl-compare
210.1　样式 #growth-details pre
215.1　样式 #growth-details .gl-discussion
219.1　样式 #growth-details .gl-discussion article
220.1　样式 #growth-details .gl-discussion p
222.1　样式 :is(#growth-details,.gl-seat-popover) :is(input:not([type=checkbox]),textarea,select)
227.1　样式 #growth-details select
228.1　样式 #growth-details textarea
229.1　样式 #growth-details .gl-code
230.1　样式 #growth-details button
231.1　样式 :is(#growth-details,.gl-seat-popover) .gl-primary
234.1　样式 :is(#growth-details,.gl-seat-popover) .gl-primary:hover
235.1　样式 #growth-details footer
240.1　样式 #growth-details .gl-body
241.1　样式 #growth-details .gl-workbench
243.1　样式 #growth-details [inert]
244.1　样式 #growth-details .gl-main
245.1　条件或定义 @media(prefers-reduced-motion:no-preference)
246.2　样式 body:not(.reduce-motion,[data-visible=false]) #growth-details:not([hidden])
247.2　条件或定义 @keyframes gl-appear
247.23　样式 from
249.1　条件或定义 @media(max-width:520px)
249.25　样式 #growth-details .gl-compare
251.1　样式 #growth-details .gl-work-tools
252.1　样式 #growth-details .gl-work-tools:empty
253.1　样式 #growth-details .gl-local
254.1　样式 #growth-details .gl-local-head
255.1　样式 #growth-details .gl-local-list
256.1　样式 #growth-details .gl-local-list strong
257.1　样式 #growth-details .gl-local-list summary:focus-visible
258.1　样式 #growth-details .gl-my-seat
259.1　样式 #growth-details .gl-my-seat>div
260.1　样式 #growth-details .gl-my-seat b
261.1　样式 #growth-details .gl-my-seat small
262.1　样式 #growth-details .gl-my-seat[data-connected=true] small
263.1　样式 #growth-details .gl-catalog
264.1　样式 #growth-details :is(.gl-catalog label,.gl-select-check)
265.1　样式 #growth-details :is(.gl-catalog,.gl-select-check) input[type=checkbox]
266.1　样式 #growth-details .gl-track
267.1　样式 #growth-details .gl-track summary
268.1　样式 #growth-details .gl-tasks[hidden]
```

## growth-office.mjs

`核心/OS/Program/official/link/product/office/web/growth-office.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
150.33　创建或交互 doc.getElementById　'growth-office'
152.2　动态状态 area.innerHTML　 <h2 class="project-zone team-zone"> <span class="gl-title"> <span class="gl-heading">Aieyra OS 共创</span> <span class="gl-sync"…
152.18　标记 h2.project-zone.team-zone
153.3　标记 span.gl-title
154.4　标记 span.gl-heading
155.4　标记 span.gl-sync　status
158.3　标记 button　button
159.3　标记 div.gl-layout
159.26　标记 svg.gl-svg-lines
160.3　标记 div.gl-directory　list · 公共工位
161.19　创建或交互 area.querySelector　'.gl-sync'
161.61　创建或交互 area.querySelector　'[data-more]'
161.105　创建或交互 doc.getElementById　'open-growth'
164.14　创建或交互 doc.createElement　tag
164.44　动态状态 node.className　cls
169.14　创建或交互 el　'aside'
170.2　动态状态 panel.hidden　true
171.2　动态状态 panel.id　'growth-details'
172.2　创建或交互 panel.setAttribute　'aria-label'
173.2　动态状态 panel.innerHTML　  <header class="gl-topbar"> <div class="gl-brand"> <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="no…
174.3　标记 header.gl-topbar
175.4　标记 div.gl-brand
176.5　标记 svg
176.148　标记 path
176.184　标记 circle
176.216　标记 circle
176.248　标记 circle
177.5　标记 b
178.5　标记 span.gl-id
180.4　标记 div.gl-top
181.5　标记 select　协作议题
183.4　标记 div.gl-head-actions
184.5　标记 button　button
187.3　标记 div.gl-body
188.5　标记 aside.gl-seat-popover　region · 工位详情与沟通
190.4　标记 aside.gl-workbench　共创工作台
191.5　标记 div.gl-main
192.6　标记 div.gl-tasks
193.6　标记 div.gl-editor
194.6　标记 div.gl-grants
198.3　标记 footer　status
200.20　创建或交互 panel.querySelector　selector
201.17　创建或交互 area.querySelector　'.gl-svg-lines'
201.58　创建或交互 area.querySelector　'.gl-directory'
206.19　创建或交互 doc.createElement　'section'
207.2　动态状态 localPanel.className　'gl-local'
207.34　动态状态 localPanel.hidden　true
208.2　创建或交互 localPanel.setAttribute　'aria-label'
209.18　创建或交互 el　'div'
210.2　创建或交互 el　'b'
211.18　创建或交互 el　'small'
211.50　创建或交互 el　'div'
238.3　动态状态 panel.hidden　!open
239.3　创建或交互 workbench?.setAttribute　'aria-expanded'
247.15　动态状态 workbench.onclick　()=>{ if(workbench.hidden||workbench.disabled&&panel.hidden)return; if(!panel.hidden){closeDetails();return;} reveal();$('[data…
256.2　创建或交互 doc.addEventListener　'pointerdown'
257.2　动态状态 moreButton.onclick　async()=>{ if(moreButton.disabled||moreButton.hidden)return; const stamp=token; moreButton.disabled=true;loaded+=40; try{await …
260.3　动态状态 moreButton.disabled　true
264.29　动态状态 moreButton.disabled　false
278.14　创建或交互 panel.setAttribute　'aria-busy'
290.14　创建或交互 el　'button'
291.22　动态状态 node.onclick　()=>{if(node.isConnected&&!node.disabled)return invoke();}
294.14　创建或交互 el　'label'
294.56　创建或交互 el　tag
301.57　动态状态 seatPopover.hidden　true
301.81　创建或交互 seatPopover.replaceChildren
312.46　动态状态 moreButton.disabled　false
313.56　创建或交互 desk.querySelector　'.seat-brief'
315.83　创建或交互 area.replaceChildren
316.3　动态状态 select.hidden　true
321.14　动态状态 localPanel.hidden　true
321.37　创建或交互 localList.replaceChildren
330.18　创建或交互 el　'details'
331.3　创建或交互 el　'summary'
332.27　创建或交互 el　'code'
346.15　创建或交互 el　'article'
347.4　动态状态 work.dataset.live　String(row.live)
348.15　创建或交互 el　'div'
349.4　创建或交互 el　'small'
349.77　创建或交互 el　'small'
351.4　创建或交互 el　'strong'
352.24　创建或交互 el　'small'
357.3　创建或交互 localList.replaceChildren
360.25　创建或交互 el　'small'
396.3　创建或交互 editor.replaceChildren
396.39　动态状态 select.disabled　true
396.60　动态状态 tasks.inert　true
396.77　动态状态 tasks.hidden　true
396.95　动态状态 localPanel.hidden　true
397.17　创建或交互 el　'div'
397.68　创建或交互 el　'strong'
398.3　创建或交互 button　heading
402.48　动态状态 select.disabled　false
402.70　动态状态 tasks.inert　false
402.88　创建或交互 editor.replaceChildren
436.13　创建或交互 el　'div'
437.14　创建或交互 el　'div'
438.3　创建或交互 el　'b'
439.3　创建或交互 el　'span'
440.15　创建或交互 el　'div'
442.14　创建或交互 el　'button'
449.15　创建或交互 el　'div'
449.54　动态状态 row.dataset.type　line.type
450.5　创建或交互 el　'span'
451.5　创建或交互 el　'span'
452.5　创建或交互 el　'span'
453.5　创建或交互 el　'code'
456.34　动态状态 more.hidden　idx>=diff.length
458.3　动态状态 more.onclick　appendRows
480.16　创建或交互 desk.querySelector　'.seat-brief'
499.3　动态状态 area.style.width　Math.max(400,grid.span,tree?.width||0)+'px'
500.3　动态状态 area.style.height　(offset+(members?firstY+halfHeight+(grid.rows-1)*grid.pitch:tree?0:68)+(moreButton.hidden?0:32))+'px'
501.3　创建或交互 area.style.setProperty　'--members-offset'
502.11　动态状态 area.dataset.accountRoot　String(seat)
512.4　动态状态 desk.style.transform　'translate('+p.x+'px,'+p.y+'px) translate(-50%,-50%) scale('+scale+')'
514.3　创建或交互 svgLines.replaceChildren
518.15　创建或交互 doc.createElementNS　'path'
519.4　创建或交互 line.setAttribute　'd'
520.4　创建或交互 line.setAttribute　'class'
520.41　动态状态 line.dataset.kind　edge.kind
541.3　动态状态 node.dataset.card　key
547.14　创建或交互 doc.createElement　'img'
547.62　创建或交互 node.replaceChildren　img
561.20　创建或交互 desk.querySelector　'.seat-brief'
568.5　创建或交互 desk.classList.add　'gl-desk'
568.35　动态状态 desk.dataset.publicSeat　''
568.62　动态状态 desk.dataset.seat　member.id
588.16　创建或交互 tasks.querySelector　'.gl-my-seat .gl-avatar'
591.39　动态状态 desk.dataset.self　'true'
594.4　创建或交互 desk.style.setProperty　'--station-accent'
602.4　动态状态 desk.dataset.online　info.known?String(member.online):'unknown'
603.4　动态状态 desk.dataset.state　live?'working':work&&info.live?'idle':info.state
604.14　创建或交互 desk.querySelector　'.art'
615.5　动态状态 art.dataset.sig　sig
617.5　创建或交互 emblem.classList.add　'gl-emblem'
618.5　创建或交互 emblem.style.setProperty　'--station-portrait'
619.5　创建或交互 art.replaceChildren　emblem
620.37　动态状态 art.dataset.sig　''
630.4　创建或交互 desk.querySelector　'.name span'
631.4　创建或交互 desk.querySelector　'.name small'
632.16　创建或交互 desk.querySelector　'.seat-brief'
635.4　创建或交互 desk.querySelector　'.seat-state-label'
636.4　创建或交互 desk.querySelector　'.seat-worker'
637.4　创建或交互 desk.setAttribute　'aria-label'
649.17　创建或交互 el　'section'
650.3　创建或交互 section.setAttribute　'aria-label'
651.17　创建或交互 el　'h4'
652.14　创建或交互 el　'div'
653.14　创建或交互 el　'small'
654.13　创建或交互 el　'div'
655.14　创建或交互 el　'button'
655.42　创建或交互 el　'button'
656.32　动态状态 nav.hidden　true
661.4　创建或交互 rows.replaceChildren
664.17　创建或交互 el　'article'
665.5　创建或交互 el　'small'
666.5　创建或交互 el　'strong'
668.18　创建或交互 el　'div'
669.17　创建或交互 el　'div'
670.6　创建或交互 el　'span'
671.6　创建或交互 el　'small'
672.20　创建或交互 el　'p'
677.4　动态状态 nav.hidden　!record||!page&&!record.more
678.4　动态状态 prev.disabled　!page
678.24　动态状态 next.disabled　!record?.more
687.4　动态状态 prev.disabled　next.disabled=true
687.18　动态状态 next.disabled　true
702.3　动态状态 prev.onclick　()=>void read(Math.max(0,page-12),true)
703.3　动态状态 next.onclick　()=>void read(page+12,true)
715.3　动态状态 seatPopover.hidden　false
715.28　创建或交互 seatPopover.replaceChildren
717.14　创建或交互 el　'header'
718.22　创建或交互 el　'span'
719.3　创建或交互 portraitNode.setAttribute　'aria-hidden'
720.15　创建或交互 el　'div'
721.14　创建或交互 el　'b'
721.37　创建或交互 el　'small'
722.18　创建或交互 el　'button'
722.78　创建或交互 closeBtn.setAttribute　'aria-label'
723.3　动态状态 closeBtn.onclick　()=>closeStation()
724.14　创建或交互 el　'div'
725.13　创建或交互 el　'p'
725.47　创建或交互 el　'div'
735.4　动态状态 bio.hidden　!bio.textContent
736.4　动态状态 task.hidden　!info.task||!!ownWork(member.id)
736.49　创建或交互 task.replaceChildren
738.5　创建或交互 task.setAttribute　'aria-label'
739.5　创建或交互 el　'strong'
740.56　创建或交互 el　'span'
741.22　创建或交互 el　'p'
759.3　动态状态 moreButton.hidden　!data.more
775.32　创建或交互 grants.replaceChildren
777.3　创建或交互 grants.replaceChildren
779.3　创建或交互 el　'h4'
781.16　创建或交互 el　'div'
782.4　创建或交互 el　'small'
783.4　创建或交互 button　group
874.3　创建或交互 select.replaceChildren
875.33　创建或交互 el　'option'
876.25　动态状态 select.hidden　!selected
882.3　创建或交互 button　editor
888.3　创建或交互 el　'p'
889.13　创建或交互 el　'div'
891.4　创建或交互 button　row
894.4　创建或交互 button　row
895.4　创建或交互 el　'small'
936.55　创建或交互 el　'p'
945.3　创建或交互 el　'small'
946.33　创建或交互 el　'p'
947.16　创建或交互 el　'div'
950.4　创建或交互 el　'b'
952.5　创建或交互 el　'p'
957.17　创建或交互 el　'details'
958.4　创建或交互 el　'summary'
959.15　创建或交互 el　'div'
961.17　创建或交互 el　'div'
961.32　创建或交互 el　'small'
961.56　创建或交互 el　'pre'
964.3　创建或交互 el　'p'
967.46　创建或交互 el　'small'
975.17　创建或交互 el　'div'
980.42　动态状态 control.disabled　true
1013.6　动态状态 reject.disabled　true
1037.16　创建或交互 button　actions
1040.26　创建或交互 button　actions
1042.5　创建或交互 button　actions
1048.16　创建或交互 button　actions
1050.5　动态状态 reject.disabled　false
1053.5　创建或交互 checks.replaceChildren
1066.27　创建或交互 el　'button'
1067.17　创建或交互 el　'section'
1072.17　创建或交互 channel.querySelector　'article'
1076.16　创建或交互 el　'article'
1078.5　创建或交互 el　'small'
1079.5　创建或交互 el　'p'
1083.40　创建或交互 el　'small'
1090.4　动态状态 earlier.onmousedown　e=>{ const range=doc.getSelection(); if(e.button===0&&range&&!range.isCollapsed&&channel.contains(range.anchorNode)&&channel.co…
1094.4　动态状态 earlier.onclick　async()=>{ if(!cursor||busy||earlier.disabled)return; earlier.disabled=true; const stamp=token; try{ const page=await send({act…
1096.5　动态状态 earlier.disabled　true
1106.14　动态状态 earlier.disabled　!cursor
1111.3　创建或交互 button　editor
1115.2　动态状态 $('[data-room]').onclick　run(()=>discuss())
1127.3　创建或交互 el　'p'
1131.14　创建或交互 el　'small'
1131.43　创建或交互 el　'div'
1133.46　创建或交互 filesView.replaceChildren
1136.16　创建或交互 el　'label'
1136.42　创建或交互 el　'input'
1138.5　动态状态 box.onchange　()=>{ if(box.checked&&chosen.size>=24){box.checked=false;return;} if(box.checked)chosen.add(path);else chosen.delete(path); tex…
1143.5　创建或交互 el　'span'
1146.3　动态状态 search.oninput　show
1147.17　创建或交互 el　'div'
1148.3　创建或交互 button　actions
1149.11　创建或交互 button　actions
1158.3　创建或交互 el　'small'
1160.16　创建或交互 el　'section'
1161.14　创建或交互 el　'div'
1162.4　创建或交互 el　'b'
1163.4　创建或交互 el　'span'
1164.4　创建或交互 el　'small'
1165.4　创建或交互 button　block
1174.16　创建或交互 el　'label'
1174.69　创建或交互 el　'input'
1175.27　动态状态 choose.disabled　true
1176.4　创建或交互 el　'span'
1177.4　动态状态 choose.onchange　()=>choose.checked?selected.set(item.change,item):selected.delete(item.change)
1178.15　创建或交互 button　block
1182.5　动态状态 peek.disabled　true
1183.5　创建或交互 el　'p'
1186.5　动态状态 choose.disabled　c.nova?.state!=='approved'
1197.14　创建或交互 el　'div'
1198.4　创建或交互 button　bar
1198.44　创建或交互 button　bar
1200.16　创建或交互 button　editor
1205.3　创建或交互 tasks.replaceChildren
1206.26　创建或交互 el　'section'
1207.3　动态状态 mine.dataset.connected　String(connected())
1208.14　创建或交互 el　'span'
1208.46　创建或交互 face.setAttribute　'aria-hidden'
1210.14　创建或交互 el　'div'
1211.3　创建或交互 el　'b'
1212.3　创建或交互 el　'small'
1213.15　创建或交互 el　'div'
1214.12　创建或交互 button　tools
1215.26　创建或交互 button　tools
1221.15　创建或交互 el　'details'
1223.5　创建或交互 el　'summary'
1224.24　创建或交互 el　'small'
1225.30　创建或交互 el　'small'
1229.16　创建或交互 el　'div'
1231.14　创建或交互 button　pages
1232.21　创建或交互 button　pages
1235.32　创建或交互 el　'p'
1236.41　创建或交互 button　tasks
1240.15　创建或交互 el　'div'
1241.3　创建或交互 el　'p'
1242.3　创建或交互 el　'small'
1244.14　创建或交互 el　'div'
1246.5　创建或交互 el　'span'
1253.16　创建或交互 el　'div'
```

## growth-office.mjs

`核心/OS/Program/official/link/product/office/web/growth-office.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
1253.52　动态状态 group.dataset.stage　t.stage
1254.15　创建或交互 el　'div'
1255.4　创建或交互 el　'b'
1257.4　创建或交互 el　'span'
1258.30　创建或交互 el　'small'
1259.16　创建或交互 el　'small'
1260.18　创建或交互 el　'p'
1261.16　创建或交互 el　'p'
1263.18　创建或交互 el　'div'
1265.21　创建或交互 button　buttons
1267.14　创建或交互 button　buttons
1269.21　创建或交互 button　buttons
1274.7　创建或交互 el　'option'
1277.6　创建或交互 button　editor
1280.21　创建或交互 button　buttons
1281.5　创建或交互 button　buttons
1284.13　创建或交互 el　'p'
1286.17　创建或交互 el　'div'
1287.3　创建或交互 button　buttons
1288.40　创建或交互 button　buttons
1289.19　创建或交互 button　buttons
1291.4　创建或交互 button　buttons
1292.4　创建或交互 button　buttons
1295.24　创建或交互 el　'p'
1297.17　创建或交互 el　'div'
1298.6　创建或交互 el　'p'
1299.16　创建或交互 el　'div'
1300.6　创建或交互 button　row
1301.6　创建或交互 button　row
1304.47　创建或交互 button　buttons
1309.16　创建或交互 status.querySelector　'.gl-sync-error'
1312.45　创建或交互 el　'div'
1379.2　动态状态 select.onchange　()=>{selected=Number(select.value);paint();}
1385.2　创建或交互 panel.addEventListener　'keydown'
1396.16　动态状态 workbench.hidden　!live&&!available
1397.22　动态状态 area.dataset.connected　String(connected())
1404.39　动态状态 areaStatus.dataset.sync　signal
1406.3　动态状态 localPanel.hidden　dirty||!available||live&&!count
1408.3　动态状态 tasks.hidden　dirty||!live
1409.3　动态状态 grants.hidden　!live
1410.3　动态状态 select.hidden　!live||!selected
1419.3　动态状态 area.dataset.state　state==='offline'&&dirData.seats.length?'live':state
1422.3　动态状态 moreButton.hidden　true
1442.19　动态状态 list.inert　moreButton.disabled=editor.hidden=value
1442.30　动态状态 moreButton.disabled　editor.hidden=value
1442.50　动态状态 editor.hidden　value
1443.16　动态状态 workbench.disabled　value&&panel.hidden
1444.3　动态状态 list.style.visibility　value?'hidden':''
1445.3　动态状态 tasks.style.visibility　grants.style.visibility=value?'hidden':''
1445.26　动态状态 grants.style.visibility　value?'hidden':''
1446.12　创建或交互 panel.setAttribute　'aria-busy'
1462.11　创建或交互 el　'div'
1466.4　动态状态 notice.tabIndex　-1
1529.2　创建或交互 doc.addEventListener　'visibilitychange'
1530.2　创建或交互 win.addEventListener　'pagehide'
```

## check.svg

`核心/OS/Program/official/link/product/office/web/icons/check.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 check.svg　262 字节
2.1　标记 svg
2.182　标记 path
```

## chevron-right.svg

`核心/OS/Program/official/link/product/office/web/icons/chevron-right.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 chevron-right.svg　322 字节
2.1　标记 svg.lucide.lucide-chevron-right
14.3　标记 path
```

## circle-dashed.svg

`核心/OS/Program/official/link/product/office/web/icons/circle-dashed.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 circle-dashed.svg　675 字节
2.1　标记 svg.lucide.lucide-circle-dashed
14.3　标记 path
15.3　标记 path
16.3　标记 path
17.3　标记 path
18.3　标记 path
19.3　标记 path
20.3　标记 path
21.3　标记 path
```

## circle-dot.svg

`核心/OS/Program/official/link/product/office/web/icons/circle-dot.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 circle-dot.svg　361 字节
2.1　标记 svg.lucide.lucide-circle-dot
14.3　标记 circle
15.3　标记 circle
```

## clipboard-list.svg

`核心/OS/Program/official/link/product/office/web/icons/clipboard-list.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 clipboard-list.svg　538 字节
2.1　标记 svg.lucide.lucide-clipboard-list
14.3　标记 rect
15.3　标记 path
16.3　标记 path
17.3　标记 path
18.3　标记 path
19.3　标记 path
```

## copy.svg

`核心/OS/Program/official/link/product/office/web/icons/copy.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 copy.svg　415 字节
2.1　标记 svg.lucide.lucide-copy
14.3　标记 rect
15.3　标记 path
```

## crown.svg

`核心/OS/Program/official/link/product/office/web/icons/crown.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 crown.svg　541 字节
2.1　标记 svg.lucide.lucide-crown
14.3　标记 path
15.3　标记 path
```

## database.svg

`核心/OS/Program/official/link/product/office/web/icons/database.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 database.svg　354 字节
2.1　标记 svg
4.3　标记 ellipse
5.3　标记 path
6.3　标记 path
```

## download.svg

`核心/OS/Program/official/link/product/office/web/icons/download.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 download.svg　286 字节
1.1　标记 svg
1.182　标记 path
1.235　标记 path
1.260　标记 path
```

## flask-conical.svg

`核心/OS/Program/official/link/product/office/web/icons/flask-conical.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 flask-conical.svg　468 字节
2.1　标记 svg.lucide.lucide-flask-conical
14.3　标记 path
15.3　标记 path
16.3　标记 path
```

## layout-grid.svg

`核心/OS/Program/official/link/product/office/web/icons/layout-grid.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 layout-grid.svg　499 字节
2.1　标记 svg.lucide.lucide-layout-grid
14.3　标记 rect
15.3　标记 rect
16.3　标记 rect
17.3　标记 rect
```

## messages-square.svg

`核心/OS/Program/official/link/product/office/web/icons/messages-square.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 messages-square.svg　435 字节
2.1　标记 svg.lucide.lucide-messages-square
14.3　标记 path
15.3　标记 path
```

## minus.svg

`核心/OS/Program/official/link/product/office/web/icons/minus.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 minus.svg　309 字节
2.1　标记 svg.lucide.lucide-minus
14.3　标记 path
```

## monitor.svg

`核心/OS/Program/official/link/product/office/web/icons/monitor.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 monitor.svg　425 字节
2.1　标记 svg.lucide.lucide-monitor
14.3　标记 rect
15.3　标记 line
16.3　标记 line
```

## move.svg

`核心/OS/Program/official/link/product/office/web/icons/move.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 move.svg　447 字节
2.1　标记 svg.lucide.lucide-move
14.3　标记 path
15.3　标记 path
16.3　标记 path
17.3　标记 path
18.3　标记 path
19.3　标记 path
```

## network.svg

`核心/OS/Program/official/link/product/office/web/icons/network.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 network.svg　524 字节
2.1　标记 svg.lucide.lucide-network
14.3　标记 rect
15.3　标记 rect
16.3　标记 rect
17.3　标记 path
18.3　标记 path
```

## pause.svg

`核心/OS/Program/official/link/product/office/web/icons/pause.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 pause.svg　390 字节
2.1　标记 svg.lucide.lucide-pause
14.3　标记 rect
15.3　标记 rect
```

## play.svg

`核心/OS/Program/official/link/product/office/web/icons/play.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 play.svg　326 字节
2.1　标记 svg.lucide.lucide-play
14.3　标记 polygon
```

## plus.svg

`核心/OS/Program/official/link/product/office/web/icons/plus.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 plus.svg　332 字节
2.1　标记 svg.lucide.lucide-plus
14.3　标记 path
15.3　标记 path
```

## radio.svg

`核心/OS/Program/official/link/product/office/web/icons/radio.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 radio.svg　509 字节
2.1　标记 svg.lucide.lucide-radio
14.3　标记 path
15.3　标记 path
16.3　标记 circle
17.3　标记 path
18.3　标记 path
```

## rotate-ccw.svg

`核心/OS/Program/official/link/product/office/web/icons/rotate-ccw.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 rotate-ccw.svg　379 字节
2.1　标记 svg.lucide.lucide-rotate-ccw
14.3　标记 path
15.3　标记 path
```

## scan.svg

`核心/OS/Program/official/link/product/office/web/icons/scan.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 scan.svg　442 字节
2.1　标记 svg.lucide.lucide-scan
14.3　标记 path
15.3　标记 path
16.3　标记 path
17.3　标记 path
```

## search.svg

`核心/OS/Program/official/link/product/office/web/icons/search.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 search.svg　351 字节
2.1　标记 svg.lucide.lucide-search
14.3　标记 circle
15.3　标记 path
```

## send.svg

`核心/OS/Program/official/link/product/office/web/icons/send.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 send.svg　469 字节
2.1　标记 svg.lucide.lucide-send
14.3　标记 path
15.3　标记 path
```

## shield-check.svg

`核心/OS/Program/official/link/product/office/web/icons/shield-check.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 shield-check.svg　499 字节
2.1　标记 svg.lucide.lucide-shield-check
14.3　标记 path
15.3　标记 path
```

## terminal.svg

`核心/OS/Program/official/link/product/office/web/icons/terminal.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 terminal.svg　370 字节
2.1　标记 svg.lucide.lucide-terminal
14.3　标记 polyline
15.3　标记 line
```

## users.svg

`核心/OS/Program/official/link/product/office/web/icons/users.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 users.svg　458 字节
2.1　标记 svg.lucide.lucide-users
14.3　标记 path
15.3　标记 circle
16.3　标记 path
17.3　标记 path
```

## waypoints.svg

`核心/OS/Program/official/link/product/office/web/icons/waypoints.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 waypoints.svg　534 字节
2.1　标记 svg.lucide.lucide-waypoints
14.3　标记 circle
15.3　标记 path
16.3　标记 circle
17.3　标记 path
18.3　标记 circle
19.3　标记 path
20.3　标记 circle
```

## x.svg

`核心/OS/Program/official/link/product/office/web/icons/x.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 x.svg　333 字节
2.1　标记 svg.lucide.lucide-x
14.3　标记 path
15.3　标记 path
```

## index.html

`核心/OS/Program/official/link/product/office/web/index.html`

产品与共享层 · 原清单未列入

```text
21.1　标记 body
22.3　标记 main#board　工位关系画布
23.5　标记 div.window-drag
24.5　标记 section#canvas　工位画布
25.5　标记 div#surface.canvas-surface　工位画布
26.7　标记 div#world
27.9　标记 svg
27.80　标记 defs
27.86　标记 clippath#route-labels
27.145　标记 path
28.9　标记 svg
28.80　标记 defs
29.11　标记 clippath#route-drag
29.68　标记 path
31.9　标记 svg#lines
32.9　标记 div#zones
33.9　标记 div#nodes　list · 当前工位
34.9　标记 section#growth-office　Aieyra OS 共创
36.7　标记 div#project-names　list · 汇总工位
37.7　标记 div#portrait-space
38.7　标记 aside#station-note　group
41.5　标记 div
42.7　标记 button#simulate　button
42.71　标记 i
43.7　标记 button#cloud-open　button
43.75　标记 i
45.5　标记 dialog#cloud-office
46.7　标记 header
46.15　标记 h2#cloud-title
46.45　标记 button#cloud-close.icon　关闭远端协作 · button
46.117　标记 i
47.7　标记 p#cloud-status　status
48.7　标记 dl#cloud-membership
49.7　标记 button#cloud-pair　button
50.7　标记 form#cloud-mandate
51.9　标记 h3
52.9　标记 div#cloud-goals
53.9　标记 label
53.20　标记 textarea
54.9　标记 button　submit
56.7　标记 section#cloud-election　项目负责人竞选
57.9　标记 h3
58.9　标记 p#cloud-my-vote
59.9　标记 form#cloud-vote
60.11　标记 label
60.21　标记 select
61.11　标记 p#cloud-statement
62.11　标记 label
62.24　标记 textarea
63.11　标记 button　submit
65.9　标记 div.cloud-actions
65.36　标记 button#cloud-withdraw　button
65.93　标记 button#cloud-prev　button
65.143　标记 button#cloud-next　button
67.7　标记 form#cloud-application
68.9　标记 label
68.22　标记 textarea
69.9　标记 label
69.23　标记 textarea
70.9　标记 button　submit
72.7　标记 button#cloud-refresh　button
74.5　标记 div#demo-bar
75.7　标记 span.demo-label
76.7　标记 select#size　模拟团队规模
76.45　标记 option
76.77　标记 option
77.7　标记 button#play.icon　暂停模拟 · 暂停模拟
77.69　标记 i
78.7　标记 button#replay.icon　重播加入过程 · 重播加入过程
78.75　标记 i
79.7　标记 button#exit-demo.icon　退出模拟 · 退出模拟
79.74　标记 i
81.5　标记 section#empty
81.32　标记 i
81.59　标记 h2
81.74　标记 button#empty-copy
82.5　标记 span#connection
82.34　标记 span　status
82.80　标记 button#retry　重新连接本机 Link · button
84.5　标记 section#station-board　项目动态
85.7　标记 header
86.9　标记 div.feed-head-top
87.11　标记 button#feed-view.board-view　button
88.11　标记 button#inbox-view.board-view　button
89.11　标记 span#share-project-label
90.11　标记 select#share-project　选择项目
93.7　标记 div#share-banner.feed-banner　status
94.7　标记 div#collaboration-inbox　公开收件状态与文件交接
95.7　标记 div#share-list　项目公开动态
97.5　标记 div.zoom-tools.canvas-toolbar　group · 画布与项目工具
98.7　标记 div.link-corner-actions　group · 协作概览
99.9　标记 button#open-growth.ui-icon-button　共创工作台与群聊 · 共创工作台与群聊 · button
100.11　标记 svg
100.179　标记 circle
100.210　标记 path
102.9　标记 button#open-inbox.ui-icon-button　协作收件箱 · 协作收件箱 · button
103.11　标记 svg
103.179　标记 path
105.9　标记 button#open-share.ui-icon-button　项目动态 · 项目动态 · button
106.11　标记 svg
106.179　标记 path
108.9　标记 button#copy-access.ui-icon-button　复制接入命令 · 复制接入命令 · button
108.106　标记 i
111.5　标记 p#activity.link-announcement　status
112.5　标记 section#access-fallback　接入命令
113.7　标记 label
114.7　标记 button#close-access.icon　关闭接入命令 · 关闭接入命令 · button
114.95　标记 i
115.7　标记 textarea#access-command
```

## link.css

`核心/OS/Program/official/link/product/office/web/link.css`

产品与共享层 · 原登记消费 box.topbar-glass

```text
2.1　样式 :root
3.3　变量 --paper　var(--ui-bg,light-dark(#e9f1fa,#101824))
4.3　变量 --panel　var(--glass-surface,light-dark(#f4f9ffbd,#1724369c))
5.3　变量 --panel-filter　var(--glass-filter,blur(20px) saturate(1.4))
6.3　变量 --panel-shadow　var(--glass-edge,inset 0 0 0 1px #ffffff29),var(--glass-shadow,0 8px 26px -12px #02081452)
7.3　变量 --field　color-mix(in srgb,var(--ink) 6%,transparent)
8.3　变量 --line　color-mix(in srgb,var(--ink) 14%,transparent)
9.3　变量 --ink　var(--ui-text,light-dark(#15283b,#f5f8ff))
10.3　变量 --dim　var(--ui-text-3,light-dark(#425875,#bed1e7))
11.3　变量 --mint　light-dark(#117458,#6be8be)
12.3　变量 --violet　light-dark(#6443ac,#a88bff)
13.3　变量 --accent　var(--ui-accent,light-dark(#215b91,#7ec4ff))
16.1　样式 *
17.1　样式 html,body
18.1　样式 :root body
20.3　变量 --ui-radius　9px
20.19　变量 --ui-radius-menu　7px
20.40　变量 --ui-radius-control　5px
20.64　变量 --link-radius-small　3px
22.1　样式 body
30.1　样式 :root[data-os-hosted],:root[data-os-hosted] body
31.1　样式 button,select,input
32.1　样式 button,select
33.1　样式 button
39.1　样式 button:hover
40.1　样式 button:disabled
41.1　样式 button:focus-visible,select:focus-visible,input:focus-visible,#surface:focus-visible
44.1　样式 select.glass-select-native
48.1　样式 button.glass-select
53.1　样式 button.glass-select:hover:not(:disabled)
54.1　样式 button.glass-select::after
58.1　样式 button.glass-select[aria-expanded=true]::after
59.1　样式 .glass-select-value
60.1　样式 .glass-select-list
67.1　样式 .glass-select-list.shown
68.1　样式 .glass-select-option
72.1　样式 .glass-select-option:hover,.glass-select-option.active
73.1　样式 .glass-select-option[aria-selected=true]
74.1　样式 .icon
75.1　样式 [data-icon]
76.1　样式 [data-icon="network"]
76.23　变量 --image　url('/icons/network.svg')
77.1　样式 [data-icon="layout-grid"]
77.27　变量 --image　url('/icons/layout-grid.svg')
78.1　样式 [data-icon="users"]
78.21　变量 --image　url('/icons/users.svg')
79.1　样式 [data-icon="flask-conical"]
79.29　变量 --image　url('/icons/flask-conical.svg')
80.1　样式 [data-icon="pause"]
80.21　变量 --image　url('/icons/pause.svg')
81.1　样式 [data-icon="play"]
81.20　变量 --image　url('/icons/play.svg')
82.1　样式 [data-icon="rotate-ccw"]
82.26　变量 --image　url('/icons/rotate-ccw.svg')
83.1　样式 [data-icon="x"]
83.17　变量 --image　url('/icons/x.svg')
84.1　样式 [data-icon="search"]
84.22　变量 --image　url('/icons/search.svg')
85.1　样式 [data-icon="crown"]
85.21　变量 --image　url('/icons/crown.svg')
86.1　样式 [data-icon="clipboard-list"]
86.30　变量 --image　url('/icons/clipboard-list.svg')
87.1　样式 [data-icon="messages-square"]
87.31　变量 --image　url('/icons/messages-square.svg')
88.1　样式 [data-icon="database"]
88.24　变量 --image　url('/icons/database.svg')
89.1　样式 [data-icon="shield-check"]
89.28　变量 --image　url('/icons/shield-check.svg')
90.1　样式 [data-icon="circle-dot"]
90.26　变量 --image　url('/icons/circle-dot.svg')
91.1　样式 h1,h2,h3,p
92.1　样式 #board
92.71　变量 --tools-inset　16px
92.90　变量 --tools-height　36px
93.1　样式 #canvas
97.1　样式 :root[data-os-hosted] #surface
98.1　样式 #surface
103.1　样式 #surface .pair-detail
104.1　样式 .gl-peer-msg>small,.gl-discussion article>small
105.1　样式 :root[data-os-hosted] .window-drag
106.1　样式 #world
109.1　样式 #surface[data-moving] #world, #surface[data-moving] #project-names:not([hidden])
111.1　样式 #surface:not([data-ready]) #world
112.1　样式 #surface:is([data-dragging=true],[data-moving=true]) :is(.seat,.project-zone,#lines path,.seat .art)
113.1　样式 #surface:not([data-view=stations]) #world
114.1　样式 #surface:not([data-view=stations]) #world *
115.1　样式 #project-names
116.1　样式 #project-names[hidden]
117.1　样式 .desk-group
118.53　变量 --group-tone　#9ebaff
119.1　样式 .desk-group[data-kind=team]
119.29　变量 --group-tone　#def2f1
120.1　样式 .desk-group[data-kind=whole]
120.30　变量 --group-tone　#e8e5ff
121.1　样式 .desk-group[data-kind=project]
121.32　变量 --group-tone　#daebfe
122.1　样式 .desk-group:focus-visible
123.1　样式 .group-face
125.1　样式 .group-art
126.1　样式 .group-face strong
128.1　样式 .desk-group[data-kind=whole] strong
129.1　样式 .group-face :is(span,small)
130.1　样式 .group-face span
131.1　样式 .group-face small
133.1　样式 .desk-group[data-state=working] small
134.1　样式 .desk-group[data-state=waiting] small
135.1　样式 #lines
136.1　样式 #nodes .seat[data-tree-role=root] .name small
137.1　样式 #nodes .seat[data-tree-role=root] .name
138.1　样式 #nodes .seat[data-tree-role=root] .name span
139.1　样式 #nodes .seat[data-retained] .seat-art
140.1　样式 #nodes .seat[data-retained] .art
141.1　样式 #nodes .seat[data-retained] .name
142.1　样式 #nodes .seat[data-retained] .seat-state-label
143.1　样式 #lines path:is(.work,.contact)
144.1　样式 #lines path.work
145.1　样式 #lines path.contact
146.1　样式 [data-icon="copy"]
146.20　变量 --image　url('/icons/copy.svg')
147.1　样式 [data-icon="check"]
147.21　变量 --image　url('/icons/check.svg')
148.1　样式 [data-icon="chevron-right"]
148.29　变量 --image　url('/icons/chevron-right.svg')
149.1　样式 #copy-access[data-copied=true]
150.1　样式 #access-fallback
157.1　样式 #access-command
161.1　样式 #copy-access[aria-disabled=true],#empty-copy[aria-disabled=true]
162.1　样式 #lines path
163.1　样式 #lines path[data-phase]
164.1　样式 #lines path[data-phase=sent_at]
165.1　样式 #lines path[data-phase=acknowledged_at]
166.1　条件或定义 @keyframes link-receipt
166.25　样式 from
166.42　样式 45%
166.58　样式 to
167.1　条件或定义 @media(prefers-reduced-motion:no-preference)
168.2　样式 body:not(.reduce-motion,[data-visible=false]) #surface[data-view=stations]:not([data-stale]) #lines path[data-phase]
170.1　样式 body.reduce-motion #lines path
171.1　样式 .seat[data-receipt] .seat-arrival
172.1　样式 .seat[data-receipt=acknowledged_at] .seat-arrival
173.1　样式 .speech-who
176.1　样式 .seat
179.3　变量 --state　var(--ui-text-2,#bbcadf)
179.36　变量 --metal　color-mix(in srgb,var(--state) 8%,#0c1525)
181.1　样式 .seat:focus-visible
182.1　样式 .seat[data-state=working]
182.27　变量 --state　#abecdb
183.1　样式 .seat[data-state=idle]
183.24　变量 --state　#cbd9eb
184.1　样式 .seat[data-state=waiting]
184.27　变量 --state　#ffd293
185.1　样式 .seat[data-state=unconfigured]
185.32　变量 --state　#ced9e9
186.1　样式 .seat[data-state=unconfigured] .seat-state-label
187.1　样式 .seat[data-state=idle] .seat-state-label
188.1　样式 .seat[data-state=error]
188.25　变量 --state　#ff9d98
189.1　样式 .seat[data-state=lost]
189.24　变量 --state　#b3b5ba
189.40　变量 --station-muted　#c5c6c9
190.1　样式 .seat[data-state=lost] :is(.art,.name,.seat-arrival),.desk-group[data-state=lost], .pair-person[data-state=lost],#station-note[data-state=lost] .note-head
192.1　样式 .seat[data-state=lost] :is(.name,.name small)
193.1　样式 :is(.seat,#station-note) .portrait[data-state=lost]
194.1　样式 .note-unavailable
195.1　样式 .seat-art
196.1　样式 .seat-arrival
198.1　样式 .seat .art
199.1　样式 .art svg
200.1　样式 .seat:is([data-state=offline],[data-state=lost],[data-state=sync],[data-state=vacant]) .art
201.1　样式 .seat .name
203.1　样式 .seat .name small
204.1　样式 .seat .name small:empty
206.1　样式 .seat[data-duties] .name:has(small:not(:empty))
209.1　样式 .seat[data-duties] .name span
210.1　样式 .seat[data-duties] .name small
211.1　样式 .seat[data-duties]:has(.name small:not(:empty)) .seat-art
212.1　样式 .seat[data-duties][data-assigned]:has(.seat-brief:not(:empty)) .seat-art
213.1　样式 .seat[data-duties] .art
216.1　样式 .seat:is([data-program],[data-public-seat]) .name
219.1　样式 .seat:is([data-program],[data-public-seat]) .name span
222.1　样式 .seat:is([data-program],[data-public-seat]) .name small
225.1　样式 .seat:is([data-program],[data-public-seat]) .seat-state
226.1　样式 .seat:is([data-program],[data-public-seat])[data-state=unconfigured]
226.70　变量 --state　#cdd7ee
227.1　样式 .seat:is([data-program],[data-public-seat]) .seat-project
228.1　样式 .seat:is([data-program],[data-public-seat]) .seat-art
229.1　条件或定义 @container(max-width:760px)
230.3　样式 .seat:is([data-program],[data-public-seat]) .name small
231.3　样式 .seat:is([data-program],[data-public-seat]) :is(.seat-state,.seat-project)
233.1　样式 .seat:is([data-program],[data-public-seat]) .art
234.1　条件或定义 @media(prefers-reduced-motion:no-preference)
235.3　样式 body:not(.reduce-motion,[data-visible=false]) #surface[data-view=stations]:not(.large-team,[data-moving]) .seat:is([data-program],[data-public-seat]) .art
237.5　条件或定义 @starting-style
240.1　样式 .seat .name span,.seat-project,.seat-brief
241.1　样式 .seat .name i,.seat .name i svg
242.1　样式 .seat[data-duty=maintainer]
242.29　变量 --duty-accent　#f6c980
243.1　样式 .seat[data-duty=center]
243.25　变量 --duty-accent　#94c5ff
244.1　样式 .seat[data-role=deputy] .name i
245.1　样式 .seat-state
247.1　样式 .seat-state-label
248.1　样式 .seat-worker:empty
249.1　样式 .seat-worker
250.1　样式 :is(.seat .name,.seat-project,.seat-brief,.seat-state,.project-zone,.group-face :is(span,strong,small))
253.1　样式 .seat .name small,.seat-state
254.1　样式 .status-signal
255.1　样式 .status-signal i
256.1　样式 .status-signal i:nth-child(2)
257.1　样式 .status-signal i:nth-child(3)
258.1　样式 .seat[data-state=idle] .status-signal i
259.1　样式 .seat[data-state=error] .status-signal
260.1　样式 .seat[data-state=error] .status-signal i
261.1　样式 .seat[data-state=lost] .status-signal i
262.1　样式 .seat[data-state=unconfigured] .status-signal i
263.1　条件或定义 @keyframes signal-flow
263.24　样式 0%,100%
263.53　样式 42%
263.77　样式 68%
264.1　条件或定义 @media(prefers-reduced-motion:no-preference)
265.2　样式 body:not(.reduce-motion,[data-visible=false]) #surface[data-view=stations]:not([data-moving]) .seat[data-state=working] .status-signal i
266.2　样式 .status-signal i:nth-child(2)
267.2　样式 .status-signal i:nth-child(3)
269.1　样式 .seat-brief
273.1　样式 .seat-brief>span
274.1　样式 .seat-brief[data-scroll]
275.1　条件或定义 @keyframes link-brief-arrive
275.30　样式 from
275.75　样式 to
276.1　条件或定义 @keyframes link-brief-read
277.3　样式 0%,14%,100%
278.3　样式 50%,64%
280.1　条件或定义 @media(prefers-reduced-motion:no-preference)
281.3　样式 body:not(.reduce-motion,[data-visible=false]) #surface[data-view=stations] .seat[data-state=working]
282.5　样式 & .seat-brief:not(:empty)
283.5　样式 & .seat-brief[data-scroll]
285.7　样式 &>span
287.5　样式 &:is(:hover,:focus-within,[data-offscreen]) .seat-brief>span
289.3　样式 #surface:is([data-moving],[data-arranging]) .seat-brief>span
291.1　样式 body.reduce-motion .seat-brief>span,.seat:not([data-state=working]) .seat-brief>span
292.1　条件或定义 @media(prefers-reduced-motion:reduce)
292.39　样式 .seat-brief>span
293.1　样式 .seat-brief:empty,.seat-project:empty
294.1　样式 .seat-project
295.1　样式 .seat[data-assigned] .seat-project
296.1　样式 :is(.seat,.seat .art,.seat .name)
297.1　样式 #portrait-space
299.1　样式 #station-note
300.3　变量 --note-color　color-mix(in srgb,var(--work-color,var(--ink)) 38%,var(--ink))
307.1　样式 #station-note[data-phase=working]
307.35　变量 --note-status　var(--mint)
308.1　样式 #station-note:is([data-phase=waiting],[data-phase=blocked])
308.61　变量 --note-status　light-dark(#865316,#f8d5a5)
309.1　样式 #station-note[data-phase=error]
309.33　变量 --note-status　light-dark(#8a3627,#ffb6ad)
310.1　样式 #station-note[data-phase=lost]
310.32　变量 --note-status　var(--dim)
310.57　变量 --note-color　var(--dim)
311.1　样式 .note-head,.note-heading,.note-status,.note-caption
312.1　样式 .note-head
313.1　样式 .note-document,.note-document svg
314.1　样式 .note-document
315.1　样式 .seat[data-state=deferred] .seat-state-label
316.1　样式 .seat:is([data-state=deferred],[data-state=paused]) .status-signal i
317.1　样式 .note-mark
318.1　样式 .note-mark>svg
319.1　样式 .note-mark>svg[shape-rendering]
320.1　样式 .note-name,.note-recent li,.note-owner
321.1　样式 .note-name
322.1　样式 .note-status
323.1　样式 .note-status .status-signal i
324.1　样式 .note-task
325.1　样式 .note-title,.note-brief
326.1　样式 .note-title
327.1　样式 .note-caption
328.1　样式 .note-caption:first-child
329.1　样式 .note-task .note-brief
330.1　样式 .note-caption::after
331.1　样式 .note-clock
332.1　样式 .note-brief,.note-empty
333.1　样式 .note-empty
334.1　样式 .note-exchange
335.1　样式 .note-exchange strong
336.1　样式 .note-exchange .note-brief
337.1　样式 #station-note:has(.note-exchange) .note-recent li:nth-child(n+3)
338.1　样式 #station-note:has(.note-exchange) .note-task .note-brief
339.1　样式 .note-head+.note-empty
340.1　样式 .note-milestone
341.1　样式 .note-milestone .note-brief
342.1　样式 .note-fact
343.1　样式 .note-facts
344.1　样式 .note-heading
345.1　样式 .note-owner
346.1　样式 .note-heading .note-title:not(:first-child)
347.1　样式 .note-phase
348.1　样式 .note-phase,.note-more
349.1　样式 .note-more
350.1　样式 .note-task+.note-task
351.1　样式 #station-note[data-multiple] .note-title
352.1　样式 #station-note[data-multiple] .note-brief
```

## link.css

`核心/OS/Program/official/link/product/office/web/link.css`

产品与共享层 · 原登记消费 box.topbar-glass

```text
353.1　样式 .note-recent
354.1　样式 .note-recent li
355.1　样式 .note-recent li::before
359.1　样式 :where(#station-note)
360.3　样式 .note-task
361.3　样式 .note-caption
362.3　样式 .note-recent li
363.3　样式 .note-task:has(.note-caption,.note-heading) .note-title
364.3　样式 &:has(.note-exchange)
366.5　样式 .note-head
367.5　样式 .note-task
368.5　样式 .note-task .note-brief,.note-title
369.5　样式 .note-exchange
370.5　样式 .note-exchange strong
371.5　样式 .note-exchange .note-brief
372.5　样式 .note-recent li:nth-child(n+2)
374.3　样式 .note-task:has(.note-heading):has(.note-caption)
376.5　样式 .note-caption
377.5　样式 .note-caption::after
378.5　样式 .note-clock
379.5　样式 &:has(time) .note-heading
382.3　样式 &:has(.note-exchange) .note-task:has(.note-heading):has(.note-caption)
384.5　样式 .note-caption
385.5　样式 .note-heading
386.5　样式 .note-caption::after
387.5　样式 .note-brief
390.1　条件或定义 @container (max-width:560px) or (max-height:420px)
391.3　样式 #station-note
392.3　样式 .note-task,.note-caption
393.3　样式 .note-title
394.3　样式 .note-brief
395.3　样式 .note-task+.note-task
397.1　条件或定义 @container (max-height:340px)
398.3　样式 #station-note[data-multiple] .note-brief
399.3　样式 .note-more
401.1　条件或定义 @media(prefers-reduced-motion:no-preference)
402.3　样式 #station-note[hidden]
403.3　样式 body:not(.reduce-motion,[data-visible=false]) #station-note:not([hidden]) .status-signal i
405.1　条件或定义 @media(prefers-reduced-motion:no-preference)
407.1　样式 #demo-bar,.zoom-tools,#empty,#connection,#activity
408.1　样式 #demo-bar
414.1　样式 #cloud-office
421.1　样式 #cloud-office::backdrop
422.1　样式 #cloud-office header
423.1　样式 #cloud-office h2
424.1　样式 #cloud-status,#cloud-membership dt
425.1　样式 #cloud-membership
426.1　样式 #cloud-membership dd
427.1　样式 #cloud-office form,#cloud-office label
428.1　样式 #cloud-office form
429.1　样式 #cloud-office textarea,#cloud-office select
430.1　样式 #cloud-office textarea
431.1　样式 #cloud-goals
432.1　样式 #cloud-goals label
433.1　样式 #cloud-goals input[type=text]
434.1　样式 #cloud-status
435.1　样式 #cloud-office h3
436.1　样式 #cloud-my-vote,#cloud-statement
437.1　样式 .cloud-actions
438.1　样式 #cloud-refresh
439.1　样式 #cloud-open[hidden],#cloud-office [hidden]
440.1　样式 .project-zone
445.1　样式 .project-zone::before,.project-zone::after
446.1　样式 .project-zone.team-zone
447.1　样式 .team-zone::before,.team-zone::after
448.1　样式 #zones .team-zone
449.1　样式 #zones .team-zone::before,#zones .team-zone::after
450.1　样式 .project-zone.team-zone::before
451.1　样式 .project-zone.team-zone::after
452.1　样式 .project-zone.branch-zone
453.1　样式 #demo-bar
454.1　样式 .demo-label
455.1　样式 #size
456.1　样式 #demo-bar .icon
459.1　样式 .zoom-tools.canvas-toolbar
459.28　变量 --canvas-hit　34px
460.1　样式 .zoom-tools
461.1　样式 .zoom-tools .link-corner-actions
462.1　样式 .zoom-tools .paper-quick
463.1　样式 .zoom-tools .canvas-zoom
464.1　样式 #station-board[data-view=feed]:popover-open ~ .zoom-tools #open-share, #station-board[data-view=inbox]:popover-open ~ .zoom-tools #open-inbox
466.1　样式 #open-inbox
467.1　样式 #nodes .seat[data-shared-with]::after
472.1　样式 #surface[data-stale] #lines path:is(.contact,.work)
473.1　样式 #open-inbox[data-attention]::after
474.1　样式 #station-board
484.1　样式 #station-board:popover-open
485.1　样式 #station-board header
486.1　样式 .feed-head-top
487.1　样式 .board-view
488.1　样式 .board-view[aria-pressed=true]
489.1　样式 #share-project-label,#station-board #share-project
490.1　样式 #station-board #share-project
491.1　样式 #station-board #share-project:is(:hover,:focus-visible)
492.1　样式 #station-board option
493.1　样式 #share-banner
494.1　样式 #share-list,#collaboration-inbox
498.1　样式 #share-list::-webkit-scrollbar,#collaboration-inbox::-webkit-scrollbar
499.1　样式 #station-board :is(button,select,[tabindex]):focus-visible
500.1　样式 #station-board [hidden]
501.1　样式 .feed-row,.inbox-row
505.1　样式 .feed-row[data-section=current]+.feed-row[data-section=history], .inbox-row:not([data-kind=released])+.inbox-row[data-kind=released]
507.1　样式 .feed-author
508.1　样式 .feed-headline
509.1　样式 .inbox-row code
510.1　样式 .feed-empty,.inbox-info,.inbox-empty
511.1　样式 #station-board [data-icon]
512.1　样式 #station-board [data-icon=radio]
512.34　变量 --image　url('/icons/radio.svg')
513.1　样式 #station-board [data-icon=waypoints]
513.38　变量 --image　url('/icons/waypoints.svg')
514.1　样式 #station-board [data-icon=scan]
514.33　变量 --image　url('/icons/scan.svg')
515.1　样式 #station-board [data-icon=circle-dashed]
515.42　变量 --image　url('/icons/circle-dashed.svg')
516.1　样式 #station-board [data-icon=send]
516.33　变量 --image　url('/icons/send.svg')
517.1　样式 #station-board :is([data-kind=alert],[data-kind=warn],[data-kind=lost]) [data-icon]
518.1　样式 #station-board :is([data-kind=owned],[data-kind=working],[data-kind=done]) [data-icon]
519.1　样式 #station-board :is([data-kind=dependency],[data-kind=released]) [data-icon]
520.1　条件或定义 @media(prefers-reduced-motion:no-preference)
521.3　样式 body:not(.reduce-motion):not([data-visible=false]) .feed-row[data-kind=working] [data-icon]
523.1　条件或定义 @media(max-height:420px)
524.3　样式 #station-board
526.1　条件或定义 @media(max-width:390px)
527.3　样式 .feed-head-top
528.3　样式 #station-board #share-project
529.3　样式 #share-list,#collaboration-inbox
532.1　样式 body #board #activity.link-announcement
537.1　样式 body #board,body #board *
538.1　样式 body #board::-webkit-scrollbar,body #board *::-webkit-scrollbar
539.1　样式 .gl-sync,#connection
544.1　样式 .gl-sync::before,#connection>span::before
548.1　样式 #connection
548.13　变量 --signal　#a7ceff
549.1　样式 #connection[hidden],#connection button[hidden]
550.1　样式 #connection[data-state=retrying]
550.34　变量 --signal　#ffd090
551.1　样式 #connection>span::before
552.1　样式 #board>#connection::before,#board>#connection::after
555.1　样式 #board>#connection::after
556.1　样式 .gl-title #connection
557.1　样式 #board #connection button
561.1　样式 #board #connection button:focus-visible
563.1　条件或定义 @supports (color:oklch(from white l c h))
564.2　样式 #board
565.3　变量 --paper-ink　oklch(from var(--paper) clamp(.23,(.68 - l)*8,.98) .02 255)
566.3　变量 --paper-edge　oklch(from var(--paper) l .018 255 / .7)
568.2　样式 #board :is(.project-zone,.gl-sync,#connection,#connection button,.seat .name,.seat .name small,.seat-state,.seat-worker,.seat-brief)
571.2　样式 #board :is(.gl-title,.gl-sync,#connection)
572.2　样式 #growth-office .gl-desk:is([data-self=true],[data-state=working]) :is(.name small,.seat-state-label,.seat-brief)
575.2　样式 #board .project-zone.team-zone::before
576.2　样式 #board .project-zone.team-zone::after
578.1　条件或定义 @keyframes link-signal
578.24　样式 50%
579.1　条件或定义 @media(prefers-reduced-motion:no-preference)
580.2　样式 body:not(.reduce-motion,[data-visible=false]) :is(.gl-sync:is([data-sync=retrying],[data-sync=loading],[data-sync=syncing]),#connection[data-state=retrying]>span)::before
582.1　样式 #empty
582.74　样式 #empty>i
582.124　样式 #empty h2
583.1　样式 .window-drag
584.1　样式 #simulate[aria-pressed=true]
585.1　样式 .seat:has(.speech)
586.1　样式 .speech
594.1　样式 .speech::after
599.1　样式 .speech-who
600.1　样式 .speech-text
601.1　样式 .speech[data-below]::after
602.1　条件或定义 @media(prefers-reduced-motion:no-preference)
603.3　样式 body:not(.reduce-motion,[data-visible=false]) .speech[data-fading]
605.1　条件或定义 @keyframes speech-in
605.22　样式 from
605.74　样式 to
606.1　样式 #station-speech-live
607.1　样式 .speech[data-side]::after
608.1　样式 .speech[data-parked],#surface:is([data-moving],[data-dragging]) .speech
609.1　样式 .speech[data-waiting]:not([data-waiting=""]) .speech-who
610.1　样式 .speech[data-waiting]:not([data-waiting=""])::before
611.1　条件或定义 @media(max-width:720px)
612.3　样式 #board
612.10　变量 --tools-inset　10px
613.3　样式 #board>#connection
614.3　样式 #demo-bar
617.1　条件或定义 @media(prefers-reduced-motion:reduce)
618.3　样式 .seat .art,#lines path
619.3　样式 .speech,#station-note,.seat svg *
621.1　样式 body.reduce-motion :is(#station-note,.speech)
622.1　样式 body:is(.reduce-motion,[data-visible=false]) .seat .art
626.1　样式 .seat:is([data-project="eyra-team"],[data-public-seat])
627.1　样式 .seat:is([data-program],[data-public-seat]) .name
628.1　样式 .seat:is([data-program],[data-public-seat]) .name small
629.1　样式 .seat:is([data-program],[data-public-seat]) .seat-state
630.1　条件或定义 @media(prefers-reduced-motion:no-preference)
631.2　样式 .project-zone
633.1　样式 #surface[data-arranging] :is(.speech,.delivery-activity)
634.1　样式 #surface[data-arranging] .seat
635.1　样式 #surface .seat
636.1　样式 #surface .seat[data-lifting]
637.1　样式 #surface .seat[data-target]::before
638.1　样式 #surface .seat[data-target=selected]::before
639.1　样式 #surface .seat[data-lifting=blocked]
640.1　样式 #surface #pair-detail .canvas-resize[data-top]
642.1　样式 body[data-visible=false] :is(.seat,.seat *,.speech,#station-note,#lines path)
645.1　样式 .seat-art .art,.seat-art .art *
648.1　样式 #surface .seat[data-pair]
649.1　样式 #surface .seat[data-pair] .name span
650.1　样式 .member-states
651.1　样式 .member-states .member-state
652.1　样式 .member-state
653.1　样式 .member-state[data-state=working]
654.1　样式 .member-state[data-state=waiting]
655.1　样式 .member-state[data-state=error]
656.1　样式 .member-state:is([data-state=lost],[data-state=offline])
657.1　样式 .member-state[data-state=unconfigured]
658.1　样式 .pair-detail
663.1　样式 #surface [data-spatial-card]
667.1　样式 .pair-detail:not([data-sized])
668.1　样式 .pair-detail[hidden],.pair-detail [hidden]
669.1　样式 .pair-content
670.1　样式 #surface .seat[role=button]
671.1　样式 #surface .seat[aria-expanded=true] .seat-art
672.1　样式 .pair-overview
673.1　样式 .pair-overview strong
674.1　样式 .pair-caption
675.1　样式 .pair-person
676.1　样式 .pair-person+.pair-person
677.1　样式 .pair-person-title
678.1　样式 .pair-person-title strong
679.1　样式 .pair-person-title small
680.1　样式 .pair-assigned,.pair-running,.pair-recent
681.1　样式 .pair-recent
682.1　样式 .pair-task
683.1　样式 .pair-return
684.1　样式 .pair-area
685.1　样式 .pair-area b
686.1　样式 .pair-area span:last-child
687.1　样式 .seat[data-pair] .portrait
688.1　样式 .seat[data-speaker=core] .face-workstation,.seat[data-speaker=workstation] .face-core, .seat[data-speaker=executor] .face-workspace,.seat[data-speaker=workspace] .face-executor
690.1　样式 .speech[data-priority="6"] .speech-who
691.1　样式 .speech[data-priority="5"] .speech-who
692.1　样式 #surface[data-pair-phase=collapsing] .pair-detail
693.1　样式 body.reduce-motion .seat[data-pair] .portrait,body.reduce-motion #surface .seat
694.1　条件或定义 @media(prefers-reduced-motion:reduce)
694.39　样式 .seat[data-pair] .portrait
696.1　条件或定义 @media(prefers-reduced-motion:no-preference)
697.2　样式 #surface:not([data-moving]) .seat
699.1　条件或定义 @media(max-width:420px)
699.25　样式 .pair-person
699.53　样式 .pair-person-title
699.95　样式 .pair-person-title small
703.1　样式 .lino-feedback
705.1　样式 body>.lino-feedback
```

## link.mjs

`核心/OS/Program/official/link/product/office/web/link.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas

```text
23.17　创建或交互 document.getElementById　id
30.1　创建或交互 world.style.setProperty　'--team-width'
31.1　创建或交互 world.style.setProperty　'--team-height'
37.1　创建或交互 window.addEventListener　'pagehide'
38.17　创建或交互 document.querySelector　'.zoom-tools'
47.5　动态状态 zoomTools.dataset.corner　'shown'
54.7　动态状态 zoomTools.dataset.corner　'idle'
57.3　动态状态 zoomTools.dataset.corner　'idle'
68.3　创建或交互 document.addEventListener　'pointermove'
69.3　创建或交互 document.addEventListener　'pointerdown'
70.3　创建或交互 document.addEventListener　'focusin'
71.3　创建或交互 document.addEventListener　'focusout'
72.3　创建或交互 boardPop?.addEventListener　'toggle'
73.3　创建或交互 document.documentElement.addEventListener　'pointerleave'
128.1　动态状态 surface.dataset.projectLayout　projectLayout
138.42　创建或交互 document.body.classList.contains　'reduce-motion'
151.1　创建或交互 window.addEventListener　'pagehide'
154.30　创建或交互 entry.target.toggleAttribute　'data-offscreen'
190.60　动态状态 control.id　id
195.42　动态状态 surface.dataset.moving　'true'
227.5　动态状态 world.style.transform　 translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${scale.toFixed(5)})
236.7　动态状态 surface.dataset.view　['link','projects','stations'][depth]
237.7　动态状态 $('project-names').hidden　!overview
238.7　动态状态 $('nodes').inert　overview
239.7　动态状态 publicArea.inert　overview
244.22　创建或交互 world.querySelectorAll　'#nodes .seat-art,#growth-office .gl-desk .seat-art'
246.21　创建或交互 desk.classList.contains　'gl-desk'
298.7　动态状态 g.node.style.transform　deskTransform(p)
307.1　创建或交互 surface.addEventListener　'click'
310.1　创建或交互 surface.addEventListener　'pointerdown'
343.42　动态状态 t.el.dataset.target　'open'
349.16　动态状态 g.target.el.dataset.target　'open'
351.12　动态状态 next.el.dataset.target　'selected'
354.35　动态状态 node.dataset.lifting　state
357.4　动态状态 node.style.transform　deskTransform(g.pos)
362.4　创建或交互 $('route-drag').firstElementChild.setAttribute　'transform'
363.4　动态状态 $('lines').style.clipPath　'url(#route-drag)'
367.2　创建或交互 window.addEventListener　'pointermove'
368.2　创建或交互 window.addEventListener　'pointerup'
369.2　创建或交互 window.addEventListener　'pointercancel'
370.2　创建或交互 window.addEventListener　'blur'
371.2　创建或交互 surface.addEventListener　'pointerleave'
372.2　创建或交互 node.addEventListener　'lostpointercapture'
375.2　创建或交互 document.addEventListener　'visibilitychange'
376.2　创建或交互 window.addEventListener　'keydown'
378.1　创建或交互 surface.addEventListener　'keydown'
396.25　动态状态 surface.dataset.dragging　'true'
400.1　创建或交互 canvas.addEventListener　'wheel'
432.48　创建或交互 zoomTools.querySelector　'.canvas-zoom'
440.67　创建或交互 zoomTools.style.setProperty　'--tools-lift'
441.3　创建或交互 canvas.style.setProperty　'--tools-height'
462.32　动态状态 portrait.hidden　true
468.36　动态状态 portrait.hidden　false
559.1　创建或交互 surface.addEventListener　'keydown'
569.1　创建或交互 window.addEventListener　'pagehide'
588.33　创建或交互 this.setAttribute　'd'
605.15　动态状态 recipient.dataset.receipt　phase
624.45　创建或交互 this.setAttribute　'class'
626.40　动态状态 this.dataset.phase　e.phase
635.36　动态状态 this.style.transform　deskTransform(p)
652.2　动态状态 surface.dataset.arranging　'true'
660.28　动态状态 node.style.transform　deskTransform(p)
682.3　创建或交互 $('zones').querySelectorAll　'h2'
688.3　创建或交互 path.setAttribute　'd'
743.16　界面构造 enter.append　enter.append('article')
745.17　创建或交互 document.createElement　'div'
746.7　动态状态 art.className　'group-face'
746.34　动态状态 art.innerHTML　groupDeskArt(g)
747.18　创建或交互 document.createElement　'strong'
747.51　创建或交互 document.createElement　'span'
747.82　创建或交互 document.createElement　'small'
760.5　动态状态 this.dataset.stamp　stamp
761.5　动态状态 this.dataset.project　g.id
761.31　动态状态 this.dataset.kind　id
761.52　动态状态 this.dataset.state　g.state
762.16　动态状态 this.dataset.program　'link'
763.20　动态状态 this.dataset.program　'core'
765.5　创建或交互 this.setAttribute　'aria-label'
766.5　创建或交互 this.querySelector　'strong'
767.5　创建或交互 this.querySelector　'span'
768.5　创建或交互 this.querySelector　'small'
778.5　创建或交互 this.style.setProperty　'--desk-size'
779.5　动态状态 this.style.left　dx.toFixed(2)+'px'
779.40　动态状态 this.style.top　dy.toFixed(2)+'px'
783.18　创建或交互 holder.querySelectorAll　'.group-face'
807.3　动态状态 wrapper.style.transform　'translate('+tx.toFixed(1)+'px,'+ty.toFixed(1)+'px) scale('+k.toFixed(4)+')'
834.3　创建或交互 inbox.toggleAttribute　'data-attention'
836.3　创建或交互 surface.toggleAttribute　'data-stale'
839.3　创建或交互 surface.classList.toggle　'large-team'
870.5　动态状态 publicArea.style.left　((publicBounds.left+publicBounds.right)/2)+'px'
871.5　动态状态 publicArea.style.top　publicBounds.top+'px'
872.5　创建或交互 publicArea.toggleAttribute　'data-tree'
873.5　创建或交互 publicArea.style.setProperty　'--tree-offset'
880.62　创建或交互 document.createElement　'span'
887.3　创建或交互 $('empty').toggleAttribute　'hidden'
893.49　创建或交互 this.querySelector　'.seat-brief'
907.42　动态状态 b.style.transform　deskTransform(pos)
912.5　动态状态 b.dataset.seat　s.id
913.18　动态状态 b.dataset.sharedWith　String(peerCount)
914.19　动态状态 b.dataset.treeRole　s.treeRole
915.5　创建或交互 b.toggleAttribute　'data-retained'
917.7　创建或交互 b.setAttribute　'aria-keyshortcuts'
918.7　创建或交互 b.setAttribute　'aria-description'
922.20　动态状态 b.dataset.duties　s.positions.map(p=>p.id).join(' ')
924.58　动态状态 b.dataset.permanent　s.permanent
925.53　动态状态 b.dataset.duty　s.fixed.id
926.5　动态状态 b.dataset.role　s.role
927.5　动态状态 b.dataset.actor　s.actor_id || ''
928.18　动态状态 b.dataset.program　s.program
929.5　动态状态 b.dataset.project　s.project_id || s.project
930.5　动态状态 b.dataset.branch　s.branch_id || ''
931.5　动态状态 b.dataset.state　displayedState
932.5　创建或交互 b.style.setProperty　'--station-accent'
933.23　动态状态 b.dataset.artTemplate　style.template
935.15　创建或交互 b.querySelector　'.art'
936.31　动态状态 art.innerHTML　deskArt(s)
936.56　动态状态 art.dataset.sig　sig
938.16　创建或交互 b.querySelector　'.name i'
942.41　动态状态 icon.innerHTML　pixelImage(style.icon,style.palette)
943.7　动态状态 icon.dataset.generation　sig
945.27　创建或交互 icon.replaceChildren
947.7　动态状态 icon.dataset.icon　s.role==='deputy' && !maintainer ? 'shield-check' : 'crown'
949.5　动态状态 icon.hidden　!style.icon && s.role==='member' && !maintainer
950.5　动态状态 b.querySelector('.name span').style.color　displayedState==='lost'?'':style.color || ''
950.5　创建或交互 b.querySelector　'.name span'
951.5　创建或交互 b.querySelector　'.name span'
952.5　创建或交互 b.querySelector　'.name small'
953.5　创建或交互 b.querySelector　'.seat-state-label'
954.5　创建或交互 b.querySelector　'.seat-worker'
955.16　创建或交互 b.querySelector　'.seat-brief'
956.5　创建或交互 b.querySelector　'.seat-project'
957.5　创建或交互 b.toggleAttribute　'data-assigned'
958.5　创建或交互 b.setAttribute　'aria-label'
987.37　动态状态 surface.dataset.ready　'true'
1000.17　创建或交互 seatNode(seat.id)?.querySelector　'.seat-arrival'
1016.3　创建或交互 activity.classList.remove　'away'
1021.5　创建或交互 activity.classList.add　'away'
1024.7　创建或交互 activity.classList.remove　'away'
1029.3　动态状态 $('demo-bar').hidden　!demo
1030.3　创建或交互 $('simulate').setAttribute　'aria-pressed'
1031.3　动态状态 $('play').querySelector('i').dataset.icon　playing?'pause':'play'
1031.3　创建或交互 $('play').querySelector　'i'
1032.41　创建或交互 $('play').setAttribute　'aria-label'
1048.3　创建或交互 $('activity').classList.remove　'away'
1057.1　动态状态 $('simulate').onclick　()=>{if(demo) exitSimulation();else changeMode(true);}
1058.1　动态状态 $('exit-demo').onclick　exitSimulation
1059.1　动态状态 $('replay').onclick　()=>changeMode(true)
1060.1　动态状态 $('size').onchange　()=>{count=Number($('size').value);changeMode(true);}
1061.1　动态状态 $('play').onclick　()=>{playing=!playing;nextFrame=performance.now()+650;controls();syncDemoTimer();}
1062.1　创建或交互 document.addEventListener　'visibilitychange'
1111.36　创建或交互 publicArea.querySelector　'.gl-title'
1126.3　动态状态 node.hidden　ok && !label
1127.3　动态状态 node.dataset.state　ok?'notice':'retrying'
1129.14　创建或交互 node.querySelector　'span'
1131.3　动态状态 $('retry').hidden　ok
1167.5　动态状态 $('simulate').hidden　!live.aidebug
1192.7　动态状态 canvas.dataset.runtimeId　live.runtime_id || ''
1193.7　动态状态 canvas.dataset.lastPollAt　String(Date.now())
1222.1　动态状态 $('retry').onclick　async()=>{ $('retry').disabled=true; try { await window.linkDesktop?.recoverOffice(); await refresh(); } catch { connection(fal…
1223.3　动态状态 $('retry').disabled　true
1230.5　动态状态 $('retry').disabled　false
1233.1　创建或交互 window.addEventListener　'hashchange'
1239.25　创建或交互 document.querySelectorAll　'.zoom-tools [popovertarget]'
1240.7　创建或交互 button.popoverTargetElement?.addEventListener　'beforetoggle'
1259.3　动态状态 document.body.dataset.visible　String(isVisible())
1269.24　创建或交互 document.querySelectorAll　'.seat-arrival'
1272.1　创建或交互 document.addEventListener　'visibilitychange'
1276.1　创建或交互 window.addEventListener　'pagehide'
1278.1　动态状态 document.documentElement.dataset.linkReady　'true'
```

## lino-steps.mjs

`核心/OS/Program/official/link/product/office/web/lino-steps.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
30.17　创建或交互 doc.querySelector　'#nodes .seat[data-program="link"] .seat-art'
33.24　创建或交互 doc.querySelector　'#nodes .seat[data-seat="'+CSS.escape(e.seat)+'"] .seat-art'
37.17　创建或交互 doc.createElementNS　'svg'
37.53　创建或交互 doc.createElementNS　'text'
38.7　创建或交互 tag.setAttribute　'class'
38.49　创建或交互 tag.setAttribute　'aria-hidden'
39.7　创建或交互 tag.setAttribute　'viewBox'
40.7　创建或交互 label.setAttribute　'x'
40.36　创建或交互 label.setAttribute　'y'
41.7　创建或交互 label.setAttribute　'text-anchor'
41.50　创建或交互 label.setAttribute　'fill'
```

## mark.svg

`核心/OS/Program/official/link/product/office/web/mark.svg`

产品与共享层 · 原清单未列入

```text
1.1　资源 mark.svg　340 字节
1.1　标记 svg
2.3　标记 g
3.5　标记 path
4.5　标记 path
```

## partners.mjs

`核心/OS/Program/official/link/product/office/web/partners.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 link.mjs

```text
8.10　创建或交互 document.createElement　name
8.39　动态状态 n.className　cls
14.3　创建或交互 b.querySelector　'.member-states'
14.78　创建或交互 b.setAttribute　'role'
14.146　创建或交互 b.setAttribute　'aria-expanded'
16.2　动态状态 b.dataset.pair　seat.program
16.30　创建或交互 b.setAttribute　'role'
17.38　创建或交互 b.setAttribute　'aria-expanded'
18.13　创建或交互 b.querySelector　'.member-states'
19.21　界面构造 element　element('span','member-states')
19.53　创建或交互 b.querySelector　'.seat-art'
20.18　创建或交互 b.querySelectorAll　'.portrait'
22.33　界面构造 element　element('i','member-state')
23.3　动态状态 dot.dataset.member　m.id
23.27　动态状态 dot.dataset.state　stateOf(m)
24.3　创建或交互 dot.setAttribute　'aria-label'
27.4　动态状态 portraits[i].dataset.member　m.id
28.4　动态状态 portraits[i].dataset.state　stateOf(m)
34.13　界面构造 element　element('section','pair-detail')
34.46　动态状态 pane.hidden　true
35.2　创建或交互 pane.setAttribute　'role'
35.37　动态状态 pane.id　'pair-detail'
35.59　动态状态 pane.dataset.spatialCard　''
36.16　界面构造 element　element('div','pair-content')
44.4　动态状态 content.hidden　true
45.4　创建或交互 pane.style.setProperty　'--panel-accent'
46.4　创建或交互 pane.setAttribute　'aria-label'
46.35　创建或交互 anchor.querySelector　'.name span'
50.3　创建或交互 pane.style.setProperty　'--panel-accent'
51.3　动态状态 content.hidden　!members
53.12　创建或交互 content.replaceChildren
53.56　创建或交互 pane.setAttribute　'aria-label'
58.3　创建或交互 pane.setAttribute　'aria-label'
62.15　界面构造 element　element('div','pair-person')
62.51　界面构造 element　element('header','pair-person-title')
63.4　动态状态 cell.dataset.member　m.id
63.29　动态状态 cell.dataset.state　stateOf(m)
64.16　界面构造 element　element('span','member-state')
64.47　动态状态 state.dataset.state　stateOf(m)
65.24　界面构造 element　element('strong','',m.name)
66.29　界面构造 element　element('small','',caption(m))
72.17　界面构造 element　element('small','pair-caption',summary&&summary===m.summary?'任务简报':summary?'任务分工':'职责')
73.17　界面构造 element　element('div','pair-task',task)
75.92　界面构造 element　element('div','pair-assigned',m.assignment)
76.52　界面构造 element　element('span','pair-running',m.running+' 项进行中')
79.16　界面构造 element　element('time','pair-return','最近交付 '+(Number.isFinite(+at)?at.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):''))
83.58　界面构造 element　element('span','pair-recent',title)
84.22　界面构造 element　element('span','pair-return','暂无交付')
86.16　界面构造 element　element('div','pair-area')
87.17　界面构造 element　element('span','','绘图专家')
87.43　界面构造 element　element('b','','@'+job.coord)
87.73　界面构造 element　element('span','',job.state)
92.19　界面构造 element　element('div','pair-overview')
93.20　界面构造 element　element('strong','',shared)
93.48　界面构造 element　element('span','',members.length+' 位成员')
96.3　创建或交互 content.replaceChildren　...nodes
99.3　动态状态 pane.style.width　(value?.width||(content.hidden?342:438))+'px'
100.3　动态状态 pane.style.height　value?value.height+'px':'auto'
100.52　创建或交互 pane.toggleAttribute　'data-sized'
128.3　创建或交互 resize.grip.toggleAttribute　'data-left'
129.3　创建或交互 resize.grip.toggleAttribute　'data-top'
130.3　动态状态 pane.dataset.direction　dir
150.5　动态状态 pane.hidden　false
153.4　动态状态 surface.dataset.pairPhase　phase
153.36　动态状态 pane.inert　phase==='collapsing'||phase==='collapsed'
163.4　动态状态 pane.hidden　true
163.21　创建或交互 content.replaceChildren
164.4　创建或交互 anchor?.setAttribute　'aria-expanded'
170.38　创建或交互 surface.querySelector　'#nodes'
177.3　创建或交互 anchor.setAttribute　'aria-expanded'
177.47　创建或交互 anchor.setAttribute　'aria-controls'
180.2　创建或交互 surface.addEventListener　'pointerdown'
181.2　创建或交互 surface.addEventListener　'click'
188.2　创建或交互 document.addEventListener　'keydown'
191.20　创建或交互 document.querySelector　'dialog[open],:popover-open'
```

## project-board.mjs

`核心/OS/Program/official/link/product/office/web/project-board.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
5.13　创建或交互 document.getElementById　id
8.14　创建或交互 document.createElement　tag
9.10　动态状态 node.className　cls
18.3　创建或交互 select.replaceChildren　...items.map(([id, name]) => new Option(name, id))
20.3　动态状态 select.dataset.key　key
46.5　动态状态 panel.dataset.view　value?'inbox':'feed'
47.5　创建或交互 panel.setAttribute　'aria-label'
48.5　创建或交互 $('inbox-view').setAttribute　'aria-pressed'
49.5　创建或交互 $('feed-view').setAttribute　'aria-pressed'
50.5　动态状态 inbox.hidden　!value
51.5　动态状态 list.hidden　value
56.5　创建或交互 inbox.replaceChildren　el('p',message,'inbox-info')
56.27　创建或交互 el　'p'
64.5　创建或交互 button.addEventListener　'click'
68.5　动态状态 tab.onclick　()=>setView(show)
97.5　动态状态 select.disabled　false
127.5　动态状态 select.disabled　true
137.5　创建或交互 list.replaceChildren
139.5　动态状态 bannerEl.hidden　true
154.5　动态状态 bannerEl.hidden　!feed.banner
156.35　创建或交互 el　'p'
159.7　动态状态 article.dataset.feed　row.id
160.7　动态状态 article.dataset.section　row.section
164.5　创建或交互 list.replaceChildren　frag
188.19　动态状态 select.hidden　!multi
191.9　动态状态 projectLabel.hidden　multi || !displayName
253.3　动态状态 select.onchange　() => { invalidate(); void refresh(); }
267.3　创建或交互 panel.addEventListener　'toggle'
268.3　创建或交互 window.addEventListener　'pagehide'
```

## project-feed.mjs

`核心/OS/Program/official/link/product/office/web/project-feed.mjs`

产品与共享层 · 原清单未列入 · 直接引用 project-board.mjs

```text
1.1　界面模块 project-feed.mjs
```

## simulation.mjs

`核心/OS/Program/official/link/product/office/web/simulation.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
1.1　界面模块 simulation.mjs
```

## station-glance.mjs

`核心/OS/Program/official/link/product/office/web/station-glance.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
143.7　创建或交互 box.toggleAttribute　'data-scroll'
145.9　创建或交互 text.style.setProperty　'--travel'
146.9　创建或交互 text.style.setProperty　'--read-time'
169.5　创建或交互 box.replaceChildren
175.16　创建或交互 document.createElement　'span'
196.14　创建或交互 document.createElement　tag
196.42　动态状态 el.className　cls
204.20　创建或交互 popup.firstElementChild?.classList.contains　'note-head'
207.18　界面构造 add　add(content,'div','note-head')
208.16　界面构造 add　add(header,'span','note-mark')
212.5　动态状态 icon.innerHTML　seat.rows?groupDeskArt(art):deskArt(art)
213.5　创建或交互 icon.querySelectorAll　'.portrait'
214.7　动态状态 part.dataset.state　seat.osSeat?.members?.[i]?.state||state
216.5　界面构造 add　add(header,'strong','note-name',data.name)
217.17　界面构造 add　add(header,'span','note-status')
219.20　界面构造 add　add(badge,'span','status-signal')
220.7　创建或交互 signal.setAttribute　'aria-hidden'
221.41　创建或交互 document.createElement　'i'
226.3　动态状态 popup.dataset.state　state
227.3　动态状态 popup.dataset.phase　phase||state
228.3　创建或交互 popup.toggleAttribute　'data-multiple'
231.15　界面构造 add　add(content,'div','note-facts')
232.29　界面构造 add　add(row,'span','note-fact',fact)
235.16　界面构造 add　add(content,'section','note-task')
236.40　界面构造 add　add(part,'div','note-heading')
238.7　界面构造 add　add(row,'span','note-owner',entry.owner)
239.52　界面构造 add　add(row,'span','note-phase',phaseTitle[entry.phase])
241.20　界面构造 add　add(row,'strong','note-title',entry.title)
244.23　界面构造 add　add(part,'div','note-caption')
245.22　界面构造 add　add(caption,'span','note-document')
246.9　创建或交互 symbol.setAttribute　'aria-hidden'
247.9　动态状态 symbol.innerHTML　'<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><…
247.27　标记 svg
247.152　标记 rect
247.203　标记 path
248.9　界面构造 add　add(caption,'span','note-caption-text',entry.phase==='assigned'?'任务说明':'任务简报')
251.22　界面构造 add　add(caption,'time','note-clock',d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false}))
255.7　界面构造 add　add(part,'p','note-brief',entry.brief)
256.27　界面构造 add　add(part,'p','note-empty',emptyState[entry.phase]||'暂无任务简报')
266.17　界面构造 add　add(content,'div','note-milestone')
267.7　界面构造 add　add(row,'span','',detail[0])
267.36　界面构造 add　add(row,'p','note-brief',detail[1])
270.11　界面构造 add　add(content,'small','note-more','另有 '+more+' 项任务')
272.5　界面构造 add　add(content,'div','note-caption','最近完成')
273.16　界面构造 add　add(content,'ul','note-recent')
274.29　界面构造 add　add(list,'li','',title)
275.44　界面构造 add　add(content,'p','note-empty',emptyState[state]||'暂无任务简报')
277.20　界面构造 add　add(content,'div','note-exchange')
278.5　界面构造 add　add(exchange,'strong','',data.exchange.who)
279.5　界面构造 add　add(exchange,'p','note-brief',data.exchange.text)
281.40　界面构造 add　add(content,'small','note-unavailable',data.lost.join('、')+' 失联')
287.9　创建或交互 popup.replaceChildren　content
292.31　动态状态 popup.hidden　true
298.18　创建或交互 anchor.querySelector　'.speech'
299.21　创建或交互 bubble?.querySelector　'.speech-who'
300.22　创建或交互 bubble?.querySelector　'.speech-text'
305.7　创建或交互 anchor.querySelector　'.art'
310.21　动态状态 popup.hidden　false
314.5　动态状态 popup.dataset.program　node.dataset.program||''
318.5　创建或交互 node.addEventListener　'link-speech-change'
```

## station-map.mjs

`核心/OS/Program/official/link/product/office/web/station-map.mjs`

产品与共享层 · 原清单未列入 · 直接引用 public-office.cjs、collaboration-inbox.mjs、delivery-activity.mjs、growth-office.mjs、link.mjs 等 7 处

```text
1.1　界面模块 station-map.mjs
```

## station-priority.mjs

`核心/OS/Program/official/link/product/office/web/station-priority.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs、station-map.mjs、station-speech.mjs

```text
1.1　界面模块 station-priority.mjs
```

## station-proof.mjs

`核心/OS/Program/official/link/product/office/web/station-proof.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
68.15　创建或交互 node.querySelector　'.seat-state-label'
```

## station-search.mjs

`核心/OS/Program/official/link/product/office/web/station-search.mjs`

产品与共享层 · 原清单未列入

```text
19.15　创建或交互 document.getElementById　'station-search'
19.63　创建或交互 document.getElementById　'station-query'
20.14　创建或交互 document.getElementById　'station-results'
20.63　创建或交互 document.getElementById　'station-count'
24.5　创建或交互 list.children[index]?.setAttribute　'aria-selected'
28.5　创建或交互 target.setAttribute　'aria-selected'
29.5　创建或交互 input.setAttribute　'aria-activedescendant'
41.16　创建或交互 document.createElement　'div'
42.7　动态状态 el.id　'station-result-'+i
43.7　创建或交互 el.setAttribute　'role'
43.40　创建或交互 el.setAttribute　'aria-selected'
44.7　动态状态 el.dataset.state　state
46.20　创建或交互 document.createElement　tag
50.5　创建或交互 list.replaceChildren　...nodes
52.5　动态状态 label.hidden　rows.length>0
61.3　创建或交互 panel.addEventListener　'beforetoggle'
63.5　创建或交互 input.setAttribute　'aria-expanded'
68.24　创建或交互 list.replaceChildren
71.3　创建或交互 panel.addEventListener　'toggle'
74.3　创建或交互 input.addEventListener　'input'
75.3　创建或交互 input.addEventListener　'keydown'
83.3　创建或交互 list.addEventListener　'mousedown'
84.3　创建或交互 list.addEventListener　'click'
88.3　创建或交互 document.addEventListener　'keydown'
89.65　创建或交互 document.querySelector　'dialog[open]'
```

## station-speech.mjs

`核心/OS/Program/official/link/product/office/web/station-speech.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link.mjs

```text
40.35　创建或交互 document.querySelectorAll　'#nodes .seat'
87.19　动态状态 node.dataset.speaker　event.member
88.16　创建或交互 document.createElement　'span'
88.47　动态状态 bubble.className　'speech'
88.73　动态状态 bubble.dataset.priority　String(event.priority||3)
89.17　创建或交互 document.createElement　'strong'
89.50　动态状态 heading.className　'speech-who'
90.14　创建或交互 document.createElement　'span'
90.45　动态状态 body.className　'speech-text'
92.3　动态状态 bubble.id　'speech-'+crypto.randomUUID()
93.3　创建或交互 node.setAttribute　'aria-describedby'
103.39　动态状态 bubble.dataset.waiting　waiting
128.7　动态状态 bubble.style.scale　String(size)
129.7　动态状态 bubble.style.translate　'calc(-50% + '+((l+w/2-x)/zoom)+'px) '+((t+h-seat.top)/zoom+9)+'px'
130.7　创建或交互 bubble.style.setProperty　'--tail'
131.7　创建或交互 bubble.toggleAttribute　'data-side'
132.7　创建或交互 bubble.toggleAttribute　'data-below'
139.12　创建或交互 document.getElementById　'station-speech-live'
141.10　创建或交互 document.createElement　'div'
141.40　动态状态 live.id　'station-speech-live'
142.5　创建或交互 live.setAttribute　'role'
142.40　创建或交互 live.setAttribute　'aria-atomic'
164.17　创建或交互 document.getElementById　'surface'
173.20　创建或交互 document.querySelectorAll　'.zoom-tools,#portrait-space:not([hidden]),#station-note:not([hidden]),.pair-detail:not([hidden]),#activity:not(:empty)'
185.7　创建或交互 bubble.toggleAttribute　'data-parked'
193.52　创建或交互 bubble.style.setProperty　'--speech-fade'
194.7　创建或交互 bubble.toggleAttribute　'data-fading'
215.1　创建或交互 window.addEventListener　'pagehide'
216.1　创建或交互 document.addEventListener　'visibilitychange'
217.1　创建或交互 window.addEventListener　'focus'
218.1　创建或交互 window.addEventListener　'blur'
```

## station-status.mjs

`核心/OS/Program/official/link/product/office/web/station-status.mjs`

产品与共享层 · 原清单未列入 · 直接引用 link-status.mjs、desk-art.mjs、link.mjs、project-feed.mjs、station-glance.mjs 等 8 处

```text
1.1　界面模块 station-status.mjs
```
