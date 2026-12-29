# 界面 · 浏览器

标记、样式、动态状态与交互入口。复用前检查窄窗、键盘焦点、实际点击区和主题。

行号.列号　类型　源符号或目标　参数或注意事项

## browser-actions.cjs

`核心/OS/Program/official/browser/service/browser-actions.cjs`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
45.23　创建或交互 root.querySelectorAll　'*'
140.2　创建或交互 window.addEventListener　'pointerdown'
141.2　创建或交互 window.addEventListener　'click'
164.15　创建或交互 document.querySelector　'[role=status],output,[role=alert]'
197.42　创建或交互 document.querySelectorAll　'input,textarea,select'
```

## browser-external-access.cjs

`核心/OS/Program/official/browser/service/browser-external-access.cjs`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
76.195　创建或交互 controller.signal.addEventListener　'abort'
```

## browser-observation.cjs

`核心/OS/Program/official/browser/service/browser-observation.cjs`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
94.148　创建或交互 e?.querySelector　'input,textarea,select,[contenteditable]'
125.22　创建或交互 el.querySelectorAll　'thead th,[role=columnheader]'
127.19　创建或交互 el.querySelectorAll　'tbody>tr,[role=row]'
128.20　创建或交互 el.querySelector　'[aria-rowindex]'
130.35　创建或交互 el.querySelectorAll　'input,button,textarea,select'
```

## browser-runtime.cjs

`核心/OS/Program/official/browser/service/browser-runtime.cjs`

产品与共享层 · 原清单未列入

```text
321.84　创建或交互 t.view.setBounds　box
408.66　创建或交互 guard.setBounds　rect
777.14　创建或交互 BrowserWindow　{width:fp.width,height:fp.height+chromeHeight,useContentSize:true,minWidth:480,minHeight:380,show:false,focusable:false,backgro…
788.15　创建或交互 WebContentsView　{webPreferences:{preload:path.join(preloadDir,'browser-guard-preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:…
788.262　创建或交互 guard.webContents.setWindowOpenHandler　()=>({action:'deny'})
807.3　创建或交互 group.shell.setWindowOpenHandler　()=>({action:'deny'})
816.13　创建或交互 WebContentsView　{...popupOptions?.webContents?{webContents:popupOptions.webContents}:{},webPreferences:{...popupOptions?.webPreferences,session…
818.138　创建或交互 view.setBounds　{x:0,y:inset,width,height:Math.max(1,height-inset)}
822.2　创建或交互 view.webContents.setWindowOpenHandler　details=>{ if(profile===ACCOUNT_PROFILE)return {action:'deny'}; if(tab.agentPage&&group.control==='agent'&&memoryLevel()==='cri…
1225.948　样式 if(a.action==='fill')
1225.1018　样式 if(e.tagName==='INPUT'&&['date','time','datetime-local','month','week','color','range'].includes(e.type))
1225.1230　样式 if(e.value!==a.value)
1225.1448　样式 return
1225.1742　样式 if(e.isContentEditable)
1225.1896　样式 if(a.action==='select')
1225.2338　样式 return
1227.584　样式 return
1914.2　创建或交互 signal?.addEventListener　'abort'
```

## browser-semantics.cjs

`核心/OS/Program/official/browser/service/browser-semantics.cjs`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
7.3　创建或交互 document.addEventListener　'input'
7.50　创建或交互 document.addEventListener　'change'
24.6　创建或交互 e.form?.querySelector　'input[type=password]'
25.11　创建或交互 e.form.querySelector　'[autocomplete~="new-password"]'
34.43　创建或交互 root.querySelector　'label'
37.76　创建或交互 root.getElementById　id
47.48　创建或交互 roots[i].querySelectorAll　'*'
78.71　创建或交互 roots[i].querySelectorAll　'*'
84.52　创建或交互 root.querySelectorAll　'img[alt],area[alt],input[type=image][alt]'
88.30　创建或交互 root.querySelectorAll　a.selector
105.18　创建或交互 node.querySelectorAll　'a[href]'
106.21　创建或交互 node.querySelectorAll　'button,input,select,textarea,[role=button]'
107.18　创建或交互 node.querySelectorAll　'tr,[role=row]'
107.83　创建或交互 row.querySelectorAll　'th,td,[role=cell],[role=columnheader]'
112.31　动态状态 node.style.outline　'2px solid #a9c0ec'
112.194　动态状态 node.style.outline　old
```

## browser-table.cjs

`核心/OS/Program/official/browser/service/browser-table.cjs`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
8.20　创建或交互 document.querySelectorAll　'table,[role=grid],[role=table]'
20.21　创建或交互 table.querySelectorAll　'tbody > tr,[role=row]'
20.120　创建或交互 r.querySelector　'[role=columnheader]'
33.18　创建或交互 table.querySelectorAll　'thead th,[role=columnheader]'
36.6　创建或交互 table.querySelector　'table,[role=grid],[role=table]'
57.20　创建或交互 row.querySelectorAll　':scope > td,:scope > th[scope=row],:scope > [role=rowheader],:scope > [role=gridcell],:scope > [role=cell]'
71.59　创建或交互 document.getElementById　ref
76.31　创建或交互 cell.querySelector　'input,textarea,select,[contenteditable]'
```

## browser-guard.css

`核心/OS/Program/official/browser/ui/browser-guard.css`

产品与共享层 · 原清单未列入

```text
1.1　样式 :root
1.7　变量 --program-icon-size　36px
2.1　样式 html,body
3.1　样式 button[hidden],button.program-icon-button::after,.program-readout[hidden]
4.1　样式 button.program-icon-button
5.2　变量 --ink　#243347
9.1　样式 button[data-dark-page=true]
9.29　变量 --ink　#f2f4f7
10.1　样式 button.program-icon-button[data-folded=true]
11.1　样式 button[data-folded=true]:focus-visible .compass
12.1　样式 .compass
16.1　样式 [data-folded=true] .compass
17.1　样式 .compass>svg
21.1　样式 button:hover .compass>svg
22.1　样式 button:active .compass>svg
25.1　样式 button .program-readout
31.1　样式 button[data-folded=true] .program-readout
32.1　样式 .reduce-motion *,.reduce-motion *::before
33.1　条件或定义 @media(prefers-reduced-motion:reduce)
33.39　样式 *,*::before
```

## browser-guard.html

`核心/OS/Program/official/browser/ui/browser-guard.html`

产品与共享层 · 原清单未列入

```text
9.1　标记 body
10.2　标记 button.program-icon-button　浏览器操作 · button
11.3　标记 span.compass
12.3　标记 span#page-state.program-readout
```

## browser-guard.js

`核心/OS/Program/official/browser/ui/browser-guard.js`

产品与共享层 · 原清单未列入

```text
4.14　创建或交互 document.querySelector　'.program-icon-button'
5.15　创建或交互 button.querySelector　'.program-readout'
5.64　创建或交互 button.querySelector　'.compass'
14.2　动态状态 button.dataset.folded　String(!open)
14.38　动态状态 readout.hidden　false
16.3　动态状态 readout.hidden　open
27.2　动态状态 own.onfinish　()=>{if(own===fade)readout.hidden=open;}
27.34　动态状态 readout.hidden　open
29.1　创建或交互 document.addEventListener　'pointerdown'
30.1　动态状态 button.onclick　()=>api.open()
31.1　动态状态 button.onkeydown　event=>{ if(event.key==='Escape'&&button.getAttribute('aria-expanded')==='true'){event.preventDefault();api.open();} }
36.2　动态状态 button.hidden　!state.icon
38.2　动态状态 button.dataset.darkPage　String(!!state.darkPage)
39.2　动态状态 button.dataset.owner　state.owner||'idle'
42.2　创建或交互 button.setAttribute　'aria-label'
43.2　创建或交互 button.setAttribute　'aria-expanded'
44.2　创建或交互 button.setAttribute　'aria-description'
45.2　创建或交互 document.body.classList.toggle　'reduce-motion'
46.63　创建或交互 document.body.style.setProperty　key
```

## browser-navigation.js

`核心/OS/Program/official/browser/ui/browser-navigation.js`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
1.1　界面模块 browser-navigation.js
```

## browser-overview.css

`核心/OS/Program/official/browser/ui/browser-overview.css`

产品与共享层 · 原清单未列入

```text
2.1　样式 #browser-overview
3.1　样式 body.under-page #browser-overview
4.1　样式 body.under-page:has(#browser-overview:not([hidden])) #chrome::before
5.1　样式 #browser-overview button
6.1　样式 .overview-rail,.overview-strip,.overview-summary
7.1　样式 .overview-rail
8.1　样式 .overview-strip
9.1　样式 .overview-summary
10.1　样式 .overview-summary b
11.1　样式 .overview-summary[data-pressure=low],.overview-summary[data-pressure=critical]
12.1　样式 #browser-overview .overview-focus
13.1　样式 .overview-focus svg
14.1　样式 .overview-focus[aria-pressed=true] path
15.1　样式 #browser-overview button:is(.overview-chip,.overview-head)
16.1　样式 #browser-overview .overview-chip
17.1　样式 #browser-overview button span
18.1　样式 #browser-overview button b
19.1　样式 #browser-overview .overview-chip:not(.live)
20.1　样式 #browser-overview .overview-chip small
21.1　样式 #browser-overview .overview-head
22.1　样式 #browser-overview .overview-head[aria-current=true]
23.1　样式 #browser-overview button[aria-current=true] b,#browser-overview .overview-head[aria-current=true] small
24.1　样式 #browser-overview .overview-head small
25.1　样式 .overview-head small::before
26.1　样式 .overview-head.running small::before
27.1　样式 #browser-overview button:hover
28.1　样式 #browser-overview.compact .overview-rail
29.1　样式 #browser-overview.compact :is(.overview-summary span,.overview-focus span),#browser-overview.tiny .overview-chip span
30.1　样式 #browser-overview.tiny .overview-chip
31.1　条件或定义 @keyframes overview-pulse
31.27　样式 50%
32.1　条件或定义 @media(prefers-reduced-motion:no-preference)
32.46　样式 body:not(.reduce-motion) .overview-head.running small::before
34.1　样式 #browser-overview .overview-summary:not([data-pressure=normal]) b,#browser-overview .overview-head.failed small
35.1　样式 #browser-overview .overview-head.running small
36.1　样式 #browser-overview .overview-head:not(.running,.failed) small::before
```

## browser-overview.js

`核心/OS/Program/official/browser/ui/browser-overview.js`

产品与共享层 · 原清单未列入

```text
5.13　创建或交互 document.getElementById　'browser-overview'
5.63　创建或交互 root.querySelector　'.overview-strip'
6.38　创建或交互 root.querySelector　'.overview-summary'
6.85　创建或交互 root.querySelector　'.overview-focus'
14.8　创建或交互 document.createElement　'button'
14.60　动态状态 node.className　kind
14.80　动态状态 node.dataset.tabId　id
15.15　创建或交互 document.createElement　'b'
15.43　创建或交互 document.createElement　'span'
15.74　创建或交互 document.createElement　'small'
16.3　动态状态 node.onclick　()=>command({action:'activate',tab_id:id})
23.2　创建或交互 strip.addEventListener　'wheel'
44.86　动态状态 toggle.onclick　null
45.4　动态状态 root.hidden　true
51.16　动态状态 root.hidden　false
53.3　创建或交互 root.classList.toggle　'compact'
54.3　创建或交互 root.classList.toggle　'tiny'
55.3　创建或交互 root.setAttribute　'aria-label'
56.26　动态状态 rail.style.paddingLeft　(board.inset/z+8)+'px'
63.3　动态状态 summary.dataset.pressure　stats.pressure
69.3　创建或交互 toggle.setAttribute　'aria-label'
69.50　创建或交互 toggle.setAttribute　'aria-pressed'
70.3　动态状态 toggle.onclick　()=>command({action:'overview',focus:!focus,tab_id:active})
80.5　创建或交互 el.setAttribute　'aria-current'
80.54　创建或交互 el.setAttribute　'aria-label'
81.5　创建或交互 el.classList.toggle　'running'
81.40　创建或交互 el.classList.toggle　'live'
82.5　创建或交互 el.classList.toggle　'failed'
```

## browser-panels.js

`核心/OS/Program/official/browser/ui/browser-panels.js`

产品与共享层 · 原清单未列入

```text
2.110　动态状态 node.hidden　!open
2.128　动态状态 node.inert　!open
3.14　创建或交互 document.getElementById　id
5.25　标记 circle
5.56　标记 path
5.144　标记 path
5.202　标记 path
5.293　标记 circle
5.330　标记 path
5.363　标记 circle
5.393　标记 path
5.440　标记 rect
5.489　标记 path
5.526　标记 path
7.12　标记 rect
7.60　标记 rect
7.109　标记 path
8.9　标记 rect
8.58　标记 path
9.10　标记 path
10.9　标记 rect
10.59　标记 path
11.15　标记 path
12.10　标记 path
14.29　创建或交互 document.createElementNS　'svg'
14.90　创建或交互 el.setAttribute　'viewBox'
14.129　创建或交互 el.setAttribute　'aria-hidden'
14.167　动态状态 el.innerHTML　icons[name]||icons.window
15.39　创建或交互 document.createElement　tag
15.114　动态状态 el.className　cls
18.70　界面构造 node　node('button',undefined,'panel-item')
18.141　创建或交互 icon　kind
18.162　界面构造 node　node('span',label,'item-label')
18.216　界面构造 node　node('span',shortcut,'item-meta')
18.251　动态状态 b.onclick　action
19.40　界面构造 node　node('div',undefined,'panel-empty')
19.86　创建或交互 icon　kind
19.97　界面构造 node　node('p',message)
29.67　创建或交互 $(id).setAttribute　'aria-expanded'
45.26　创建或交互 document.body.classList.contains　'navigation-folded'
47.30　动态状态 panel.dataset.kind　name
48.3　动态状态 back.hidden　!history.length
59.48　创建或交互 content.querySelector　'[data-tool="'+previous+'"]'
60.31　创建或交互 content.querySelector　'[aria-current=true]'
60.110　创建或交互 content.querySelector　'button'
64.2　动态状态 back.onclick　()=>{if(history.length)open(history.pop(),undefined,'back');}
67.3　创建或交互 document.body.classList.toggle　'panel-overlay'
70.19　界面构造 node　node('div',undefined,'reference-notice')
70.60　动态状态 copyNotice.hidden　true
70.83　创建或交互 copyNotice.setAttribute　'role'
71.88　动态状态 copyNotice.hidden　false
71.139　动态状态 copyNotice.hidden　true
74.3　动态状态 copyButton.disabled　accessBusy
75.3　创建或交互 copyButton.setAttribute　'aria-busy'
76.3　创建或交互 copyButton.setAttribute　'data-copied'
115.93　创建或交互 content.querySelectorAll　'button'
116.23　创建或交互 content.querySelector　'.navi-history[open]'
119.341　创建或交互 content.replaceChildren
120.106　创建或交互 $(id).setAttribute　'aria-expanded'
125.17　界面构造 node　node('span',undefined,'tab-icon panel-tab-icon')
125.66　创建或交互 glyph.setAttribute　'aria-hidden'
126.5　动态状态 row.dataset.tabId　tab.tab_id
126.34　创建或交互 row.setAttribute　'aria-current'
135.19　界面构造 node　node('details',undefined,'navi-history')
137.20　界面构造 node　node('summary','Navi · '+label+' / '+text('最近操作','Recent activity'))
138.39　界面构造 node　node('p',text('请在页面完成操作，完成后发消息告诉 Navi 继续。','Finish on the page and message Navi to continue.'))
141.16　界面构造 node　node('div')
141.28　动态状态 row.dataset.state　step.state
142.17　界面构造 node　node('span',step.sequence+' '+step.label)
142.60　界面构造 node　node('span',states[step.state]||'')
145.28　界面构造 node　node('div',undefined,'panel-rule')
149.16　界面构造 node　node('p',text('Navi · 仅预览本标签的地址栏和查找框宽度，原文件不变','Navi · Preview address and search widths in this tab only'),'plugin-scope')
153.5　动态状态 allow.dataset.tool　'source-approve'
153.41　动态状态 allow.disabled　work.allowed
157.18　界面构造 node　node('p',[ version.id+' · '+version.version+' · '+version.digest.slice(0,10),version.origin, version.table+' · '+version.column…
167.6　动态状态 allow.dataset.tool　'plugin-approve'
167.42　动态状态 allow.disabled　plugin.approved
171.41　界面构造 node　node('p',text('本地插件库无法读取，已保留原文件。','Cannot read saved plugins. Original file preserved.'),'plugin-scope')
177.6　动态状态 save.dataset.tool　'plugin-save'
177.38　动态状态 save.disabled　!!plugin.reading
181.21　界面构造 node　node('p',text('本站已保存 · 使用时需重新授权','Saved on this site · approval required'),'plugin-scope')
185.7　动态状态 forget.dataset.tool　'plugin-remove-'+version.digest
191.5　动态状态 disable.dataset.tool　'plugin-disable'
191.58　界面构造 node　node('div',undefined,'panel-rule')
194.19　界面构造 node　node('div',undefined,'browser-panel-tabs')
196.19　界面构造 node　node('button',tab.title||tab.url||text('新标签页','New tab'))
197.6　创建或交互 select.setAttribute　'aria-current'
197.63　动态状态 select.onclick　()=>act({action:'activate',tab_id:tab.tab_id})
198.19　界面构造 node　node('button','×')
198.59　创建或交互 remove.setAttribute　'aria-label'
198.134　动态状态 remove.onclick　()=>act({action:'close',tab_id:tab.tab_id})
199.17　界面构造 node　node('div')
204.30　界面构造 node　node('div',undefined,'panel-rule')
208.5　动态状态 button.dataset.tool　id
210.17　创建或交互 icon　'next'
210.30　动态状态 more.innerHTML　'<path d="m9 6 6 6-6 6"/>'
210.46　标记 path
210.72　创建或交互 more.setAttribute　'class'
212.21　动态状态 button.id　'browser-use-password'
213.39　动态状态 button.id　'browser-copy-access'
215.94　创建或交互 content.querySelector　'button'
219.106　界面构造 node　node('div',undefined,'panel-record')
219.155　界面构造 node　node('strong',host)
219.189　界面构造 node　node('button',text('删除','Delete'),'panel-item')
219.237　动态状态 remove.onclick　()=>confirmPasswordClear(origin)
224.5　创建或交互 toggle.setAttribute　'aria-pressed'
224.55　动态状态 toggle.id　'bookmark-current'
228.15　界面构造 node　node('div',undefined,'bookmark-row')
229.17　界面构造 node　node('button',undefined,'panel-item')
230.17　界面构造 node　node('span',undefined,'item-label')
231.18　界面构造 node　node('span',b.title||b.url,'bookmark-name')
232.22　界面构造 node　node('small',new URL(b.url).host)
233.18　创建或交互 icon　'bookmark'
233.42　动态状态 visit.onclick　()=>act({action:'navigate',url:b.url})
234.18　界面构造 node　node('button',undefined,'icon-button')
234.78　创建或交互 remove.setAttribute　'aria-label'
235.5　动态状态 remove.innerHTML　'<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>'
235.23　标记 svg
235.48　标记 path
235.88　动态状态 remove.onclick　()=>command({action:'bookmark_remove',bookmark_id:b.id})
239.19　创建或交互 content.querySelectorAll　'button'
245.68　界面构造 node　node('div',undefined,'panel-record')
245.117　界面构造 node　node('strong',d.name)
245.139　界面构造 node　node('p',(labels[d.state]||d.state)+' · '+Math.ceil(d.received_bytes/1024)+' KB')
245.236　界面构造 node　node('div',undefined,'record-actions')
245.314　界面构造 node　node('button',text('在文件夹中显示','Show in folder'))
245.362　动态状态 reveal.onclick　()=>command({action:'download_reveal',download_id:d.download_id})
245.537　界面构造 node　node('button',text('取消下载','Cancel'))
245.574　动态状态 cancel.onclick　()=>command({action:'download_cancel',download_id:d.download_id})
247.19　界面构造 node　node('p',text('每个身份分别保存 Cookie 和网站数据。','Each profile keeps its own cookies and site data.'),'panel-caption')
248.163　动态状态 b.dataset.profile　p.id
248.186　创建或交互 b.classList.toggle　'selected'
248.248　界面构造 node　node('span',(p.id==='default'?'A':p.label||p.id).slice(0,1).toUpperCase(),'profile-badge')
248.373　界面构造 node　node('span',text('当前','Current'),'item-meta')
249.19　界面构造 node　node('div',undefined,'panel-rule')
249.55　动态状态 item(text('新建身份','New profile'),()=>push('identity'),'plus').id　'browser-create'
251.44　动态状态 item(text('编辑当前身份','Edit current profile'),()=>push('edit_identity')).id　'browser-edit-identity'
255.5　动态状态 testProxy.id　'browser-test-proxy'
255.39　动态状态 testProxy.disabled　pending
257.5　动态状态 exitIP.id　'browser-proxy-exit'
257.36　动态状态 exitIP.disabled　pending
260.6　动态状态 reputation.id　'browser-proxy-reputation'
260.47　动态状态 reputation.disabled　pending
265.18　界面构造 node　node('section')
265.34　动态状态 result.id　'browser-proxy-result'
265.67　创建或交互 result.setAttribute　'role'
266.19　界面构造 node　node('strong',check.message)
268.19　界面构造 node　node('dl')
270.30　界面构造 node　node('dt',label)
270.47　界面构造 node　node('dd',value)
277.15　界面构造 node　node('form')
277.28　动态状态 form.id　'identity-form'
281.220　界面构造 node　node('label',label)
281.246　界面构造 node　node('input')
281.260　动态状态 input.id　id
282.12　界面构造 node　node('label',text('语言','Language'))
282.55　界面构造 node　node('select')
282.70　动态状态 select.id　'browser-locale'
282.198　界面构造 node　node('option',label)
284.15　界面构造 node　node('label',label)
285.5　动态状态 control.id　id
290.18　界面构造 node　node('fieldset',undefined,'identity-network')
291.19　界面构造 node　node('legend',text('代理（可选）','Proxy (optional)'))
292.18　界面构造 node　node('div',undefined,'identity-proxy-routing')
294.55　界面构造 node　node('option',id.toUpperCase())
304.16　界面构造 node　node('input')
306.22　界面构造 node　node('label',text('清除已保存认证','Clear saved authentication'),'identity-clear-auth')
311.4　创建或交互 importBox.addEventListener　'blur'
312.19　界面构造 node　node('button',text('预览导入','Preview import'),'panel-item')
312.100　动态状态 imported.id　'browser-preview-proxy'
313.17　界面构造 node　node('small')
313.31　创建或交互 notice.setAttribute　'role'
313.68　动态状态 notice.hidden　true
315.27　动态状态 notice.hidden　!message
318.4　动态状态 imported.onclick　()=>{ try{ const values=proxyInput.parse(importBox.value,protocol.value); fill(values);clear.checked=false; importBox.value='';…
325.6　创建或交互 importBox.setAttribute　'aria-invalid'
329.15　创建或交互 form.querySelector　'#browser-name'
329.109　动态状态 select.disabled　true
329.141　创建或交互 form.querySelector　'#browser-timezone'
329.220　动态状态 zone.disabled　true
330.17　界面构造 node　node('button',editing?text('保存','Save'):text('创建并打开','Create and open'),'primary')
330.121　动态状态 submit.id　'browser-save-identity'
331.4　动态状态 form.onsubmit　e=>{ e.preventDefault();if(!form.reportValidity())return; if(importBox.value.trim()){ report(text('请先预览粘贴的配置','Preview the past…
364.2　创建或交互 panel.addEventListener　'keydown'
366.22　创建或交互 panel.querySelectorAll　'button,input,select,textarea,a[href]'
372.2　创建或交互 content.addEventListener　'keydown'
376.18　创建或交互 content.querySelectorAll　menu?'button:not(:disabled)':'[data-tab-id]'
381.2　动态状态 $('menu-shade').onclick　close
381.32　动态状态 $('panel-backdrop').onclick　close
382.2　动态状态 $('browser-menu').onkeydown　event=>{ if(event.key!=='ArrowDown'||current==='menu')return; event.preventDefault();open('menu'); }
386.2　动态状态 $('browser-menu').onclick　()=>open('menu')
386.45　动态状态 $('panel-close').onclick　()=>close({focusIcon:true})
386.98　动态状态 $('bookmarks-button').onclick　()=>open('bookmarks')
387.2　创建或交互 window.addEventListener　'resize'
```

## browser-presence.js

`核心/OS/Program/official/browser/ui/browser-presence.js`

产品与共享层 · 原清单未列入 · 直接引用 browser-runtime.cjs

```text
6.13　创建或交互 document.createElement　'div'
7.2　创建或交互 host.setAttribute　'aria-hidden'
10.49　创建或交互 host.style.setProperty　key
11.15　创建或交互 host.attachShadow　{mode:'closed'}
13.14　创建或交互 document.createElement　'div'
14.3　动态状态 node.style.cssText　'all:initial;display:block;position:absolute;pointer-events:none;box-sizing:border-box;'+css
33.3　动态状态 cursor.style.opacity　'1'
33.28　动态状态 cursor.style.transform　'translate3d('+tx+'px,'+ty+'px,0)'
34.3　动态状态 arrow.style.transform　buttons?'scale(.82)':'none'
36.3　动态状态 tag.style.left　(tx+w+20>innerWidth?-w-8:15)+'px'
37.3　动态状态 tag.style.top　(ty+49>innerHeight?-29:20)+'px'
40.4　动态状态 pulse.style.left　tx-16+'px'
40.32　动态状态 pulse.style.top　ty-16+'px'
47.9　动态状态 host.animate([{opacity:1},{opacity:0}],{duration:175,fill:'forwards'}).onfinish　remove
```

## browser-proxy-input.js

`核心/OS/Program/official/browser/ui/browser-proxy-input.js`

产品与共享层 · 原清单未列入

```text
1.1　界面模块 browser-proxy-input.js
```

## browser-shell.css

`核心/OS/Program/official/browser/ui/browser-shell.css`

产品与共享层 · 原清单未列入

```text
5.1　样式 :root
7.2　变量 --bar　44px
7.13　变量 --chrome-height　0px
7.33　变量 --shelf-height　0px
7.52　变量 --panel-width　0px
8.2　变量 --browser-ink　var(--ui-text,#f2f5fa)
9.2　变量 --browser-muted　var(--ui-text-2,#b4bdcb)
10.2　变量 --blue　color-mix(in srgb,var(--ui-accent,#a1c8fc) 63%,#91c4ff)
11.2　变量 --browser-line　color-mix(in srgb,var(--browser-ink) 10%,transparent)
12.2　变量 --hover　color-mix(in srgb,var(--browser-ink) 8%,transparent)
13.2　变量 --chosen　color-mix(in srgb,var(--blue) 17%,transparent)
14.2　变量 --bar-solid　#1b2029
15.2　变量 --surface-solid　#202730
16.2　变量 --curve　cubic-bezier(.2,.78,.18,1)
17.2　变量 --shadow　0 12px 38px #03091742,0 3px 10px #02081829
19.1　样式 *
20.1　样式 [hidden]
21.1　样式 html,body
22.1　样式 body
23.1　样式 form,h1,h2,p
24.1　样式 button,input,select,textarea
25.1　样式 button
31.1　样式 button:hover:not(:disabled)
32.1　样式 button:active:not(:disabled)
33.1　样式 button:disabled
34.1　样式 button:focus-visible,input:focus-visible,select:focus-visible
35.1　样式 button[aria-expanded=true],button[aria-current=true]
36.1　样式 svg
37.1　样式 .icon-button
38.1　样式 .icon-button svg
39.1　样式 .icon-button:active:not(:disabled) svg
40.1　样式 input
41.1　样式 input::placeholder
42.1　样式 input::selection
46.1　样式 #chrome
49.1　样式 body.under-page #chrome::before
50.1　样式 .browser-bar-track
51.1　样式 .navigation-folded .browser-bar-track
52.1　样式 .browser-bar-clip
53.1　样式 .browser-navigation,.nav-actions,.nav-utilities,.tab-row,#tabs,.tab
54.1　样式 .browser-navigation
55.1　样式 body.merged-titlebar .browser-navigation
56.1　样式 body:not(.embedded) .browser-navigation
61.1　样式 body:not(.embedded) .browser-navigation :is(button,input,form)
62.1　样式 .nav-actions,.nav-utilities
63.1　样式 .nav-utilities
64.1　样式 #navi-step:not([hidden])
69.1　样式 #navi-step::before
70.1　样式 #navi-step[data-owner=agent]::before
71.1　样式 #navi-step[data-owner=human]::before
72.1　条件或定义 @media(max-width:640px)
72.25　样式 #navi-step:not([hidden])
73.1　样式 .navi-history
74.1　样式 .navi-history summary
75.1　样式 .navi-history div
76.1　样式 .navi-history p
77.1　样式 .navi-history [data-state=failed]
78.1　样式 #browser-tabs-bar
79.1　样式 .tab-row
80.1　样式 #tabs
81.1　样式 #tabs .tab
82.1　样式 #tabs .tab:hover
83.1　样式 #tabs .tab.selected
84.1　样式 #tabs .tab-extra
85.1　样式 #tabs .tab button
86.1　样式 .tab button[role=tab]
87.1　样式 .tab.selected button[role=tab]
88.1　样式 #tabs button[role=tab]:hover
89.1　样式 .tab-label,.item-label
90.1　样式 .tab-label
91.1　样式 .tab-icon
92.1　样式 .tab-icon :is(img,svg)
93.1　样式 #tabs .tab button:last-child
94.1　样式 #tabs .tab:is(:hover,.selected,:focus-within) button:last-child
95.1　样式 #tabs .tab button:last-child svg
96.1　样式 .tab.loading .tab-icon
97.1　样式 .tab.loading .tab-icon :is(img,svg)
98.1　条件或定义 @keyframes spin
98.17　样式 to
99.1　样式 .tab-stack
100.1　样式 .tab-stack svg
101.1　样式 #new-tab
102.1　样式 #address-toggle svg
103.1　样式 #browser-menu svg
104.1　样式 #browser-menu path
105.1　样式 #browser-menu[aria-expanded=true] path:first-child
106.1　样式 #browser-menu[aria-expanded=true] path:last-child
107.1　样式 #browser-menu[aria-expanded=true]
108.1　样式 #loading-track
109.1　样式 body.loading:not(.navigation-folded) #loading-track
110.1　样式 body.loading #loading-track::after
111.1　条件或定义 @keyframes loading
111.20　样式 from
111.53　样式 to
112.1　样式 #notice
113.1　样式 .navigation-folded #notice
117.1　样式 .address-track,#find-bar
124.1　样式 .address-track
125.1　样式 .address-track:focus-within,#find-bar:focus-within
126.1　样式 #navigate,#find-bar
127.1　样式 #site-icon
128.1　样式 #address,#find-query
129.1　样式 #bookmark[aria-pressed=true],#bookmark-current[aria-pressed=true]
130.1　样式 #bookmark[aria-pressed=true] svg,#bookmark-current[aria-pressed=true] svg
131.1　样式 #address-go
132.1　样式 #address-go:hover
133.1　样式 #find-bar
134.1　样式 .navigation-folded #find-bar
135.1　样式 #find-bar>svg
136.1　样式 #find-query
137.1　样式 #find-count
138.1　样式 #find-count:not(:empty)
139.1　样式 #find-count.no-match
140.1　样式 #find-bar button
141.1　样式 #find-bar button svg
144.1　样式 #menu-shade,#panel-backdrop,.browser-panel
145.1　样式 #panel-backdrop
146.1　样式 #menu-shade
147.1　样式 .browser-panel
152.1　样式 .navigation-folded .browser-panel
153.1　样式 .panel-heading
154.1　样式 .panel-heading:has(#panel-back:not([hidden]))
155.1　样式 .panel-heading h2
156.1　样式 .panel-heading button
157.1　样式 #panel-content
158.1　样式 .plugin-scope
159.1　样式 .panel-item
160.1　样式 .panel-item>svg:first-child
161.1　样式 .panel-item:hover>svg:first-child,.panel-item:focus-visible>svg:first-child,.panel-item[aria-current=true],.panel-item.selected
162.1　样式 .panel-item.selected
163.1　样式 .panel-item>.item-label
164.1　样式 .item-meta,.panel-caption,.panel-record p,.panel-empty,.item-label small
165.1　样式 .item-meta
166.1　样式 .panel-next
167.1　样式 .panel-rule
168.1　样式 .panel-caption
169.1　样式 .panel-empty
170.1　样式 .panel-empty svg
171.1　样式 .panel-record
172.1　样式 .panel-record strong
173.1　样式 .panel-record p
174.1　样式 .record-actions
175.1　样式 .panel-record button
176.1　样式 .profile-badge
177.1　样式 #bookmark-current
178.1　样式 #bookmark-current[aria-pressed=true] svg
179.1　样式 .bookmark-row
180.1　样式 .bookmark-row:hover
181.1　样式 .bookmark-row .panel-item
182.1　样式 .bookmark-row .item-label
183.1　样式 .bookmark-row .bookmark-name
184.1　样式 .bookmark-row .icon-button:focus-visible
185.1　样式 .bookmark-row .panel-item:hover
186.1　样式 .bookmark-row .icon-button
187.1　样式 .bookmark-row .icon-button:hover
188.1　样式 .bookmark-row .icon-button svg
189.1　样式 .item-label small
190.1　样式 #identity-form
191.1　样式 #identity-form label
192.1　样式 #identity-form input,#identity-form select
193.1　样式 #identity-form small
194.1　样式 .identity-network
197.1　样式 .identity-network legend
198.1　样式 .identity-proxy-routing
199.1　样式 #identity-form .identity-clear-auth
200.1　样式 #identity-form .identity-clear-auth input
201.1　样式 #browser-proxy-import
205.1　样式 #browser-proxy-import:focus-visible
206.1　样式 #browser-proxy-result
207.1　样式 #browser-proxy-result strong
208.1　样式 #browser-proxy-result dl
209.1　样式 #browser-proxy-result dt
210.1　样式 #browser-proxy-result dd
211.1　样式 #password-settings
212.1　样式 #password-settings label
213.1　样式 #password-settings input
214.1　样式 .browser-panel-tabs
215.1　样式 .browser-panel-tabs>div
216.1　样式 .browser-panel-tabs button:first-child
217.1　样式 .browser-panel-tabs button[aria-current=true]
219.1　样式 #page-placeholder
219.250　样式 #page-placeholder>svg
219.326　样式 #page-placeholder h2
219.378　样式 #page-placeholder p
219.456　样式 .primary
219.514　样式 .primary:hover:not(:disabled)
220.1　样式 footer
220.230　样式 .download
220.299　样式 .download:before
220.357　样式 .filename
220.436　样式 .download>span:not(.filename)
220.480　样式 .download button
221.1　样式 body dialog#dialog
222.1　样式 #dialog h1
223.1　样式 #dialog p
224.1　样式 #dialog-input:not([hidden])
225.1　样式 .reference-notice
226.1　条件或定义 @media(max-width:580px)
227.2　样式 .browser-navigation
228.2　样式 body.merged-titlebar .browser-navigation
229.2　样式 .browser-navigation .icon-button
230.2　样式 .browser-navigation .tab-stack
231.2　样式 .nav-actions,.nav-utilities,.tab-row
232.2　样式 .nav-utilities,.tab-row
233.2　样式 .tab button[role=tab]
234.2　样式 .panel-item
235.2　样式 .panel-heading
236.2　样式 .panel-rule
237.2　样式 .address-track
239.1　条件或定义 @media(max-width:400px)
240.2　样式 #forward
241.2　样式 .browser-navigation .tab-stack svg
242.2　样式 .browser-navigation .tab-stack
244.1　条件或定义 @media(max-width:346px)
245.2　样式 #bookmarks-button,#reload
246.2　样式 .tab .tab-icon
247.2　样式 #navigate,#find-bar
248.2　样式 #find-bar>svg,#site-icon
250.1　条件或定义 @media(max-height:425px)
250.26　样式 .panel-heading
250.59　样式 .panel-item
251.1　样式 body[data-ui-hidden=true] *,body[data-ui-hidden=true] *::after
252.1　样式 body.reduce-motion *,body.reduce-motion *::after
253.1　条件或定义 @media(prefers-reduced-motion:reduce)
253.39　样式 *,*::after
```

## browser-shell.html

`核心/OS/Program/official/browser/ui/browser-shell.html`

产品与共享层 · 原清单未列入

```text
3.1　标记 body.navigation-folded
4.1　标记 div#chrome
5.2　标记 div.browser-bar-track
5.33　标记 div.browser-bar-clip
5.63　标记 nav.browser-navigation　浏览器导航
6.3　标记 div.nav-actions
6.28　标记 button#back.icon-button　返回
6.82　标记 svg
6.107　标记 path
6.155　标记 button#forward.icon-button　前进
6.212　标记 svg
6.237　标记 path
6.285　标记 button#reload.icon-button　刷新
6.341　标记 svg
6.366　标记 path
7.3　标记 div#browser-tabs-bar
7.30　标记 div.tab-row
7.51　标记 div#tabs　tablist · 标签页
7.104　标记 button#tab-stack.icon-button.tab-stack　button
7.230　标记 svg
7.274　标记 rect
7.323　标记 path
7.365　标记 span#tab-stack-count
7.427　标记 button#new-tab.icon-button　新建标签页 · 新建标签页 (Ctrl+T) · button
7.554　标记 svg
7.579　标记 path
8.3　标记 span#navi-step　status
9.3　标记 button#address-toggle.icon-button　搜索或输入网址 · 搜索或输入网址 (Ctrl+L) · button
9.188　标记 svg
9.232　标记 circle
9.269　标记 path
10.3　标记 div.nav-utilities
10.30　标记 button#bookmarks-button.icon-button　收藏夹 · 收藏夹 · button
10.175　标记 svg
10.200　标记 path
10.277　标记 button#browser-menu.icon-button　浏览器菜单 · 浏览器菜单 · button
10.422　标记 svg
10.466　标记 path
10.485　标记 path
10.505　标记 path
12.2　标记 div#address-track.address-track
12.55　标记 div.address-clip
13.3　标记 form#navigate
13.29　标记 span#site-icon
13.69　标记 svg
13.94　标记 circle
13.125　标记 path
13.191　标记 input#address　网址
13.287　标记 button#bookmark.icon-button　收藏此页 · button
13.382　标记 svg
13.407　标记 path
13.503　标记 button#address-go.icon-button　前往 · submit
13.577　标记 svg
13.602　标记 path
15.2　标记 div#find-bar　search
15.42　标记 svg
15.67　标记 circle
15.104　标记 path
15.132　标记 input#find-query　在页面中查找
15.251　标记 span#find-count　status
15.294　标记 button#find-previous.icon-button　上一个结果
15.360　标记 svg
15.385　标记 path
15.425　标记 button#find-next.icon-button　下一个结果
15.487　标记 svg
15.512　标记 path
15.552　标记 button#find-close.icon-button　关闭查找
15.614　标记 svg
15.639　标记 path
16.2　标记 div#notice　status
16.46　标记 div#loading-track
18.1　标记 section#browser-overview
19.2　标记 div.overview-rail
20.3　标记 div.overview-strip
21.3　标记 div.overview-summary
21.33　标记 b
21.40　标记 span
22.3　标记 button.overview-focus　button
22.48　标记 svg
22.92　标记 rect
22.141　标记 path
22.175　标记 span
25.1　标记 div#page-placeholder
25.35　标记 svg
25.60　标记 path
25.86　标记 circle
25.123　标记 h2
25.141　标记 p
25.168　标记 button#retry-page.primary
26.1　标记 div#menu-shade
26.35　标记 img#panel-backdrop
26.93　标记 aside#browser-panel.browser-panel
26.178　标记 div.panel-heading
26.205　标记 button#panel-back.icon-button　返回 · button
26.286　标记 svg
26.311　标记 path
26.351　标记 h2#panel-title
26.377　标记 button#panel-close.icon-button　关闭说明或侧栏
26.443　标记 svg
26.468　标记 path
26.521　标记 div#panel-content
28.1　标记 footer#downloads
29.1　标记 dialog#dialog
30.2　标记 h1#dialog-title
31.2　标记 p#dialog-message
32.2　标记 input#dialog-input.ui-dialog-input　输入内容
33.2　标记 div.ui-dialog-actions
33.33　标记 button#dialog-cancel　button
33.85　标记 button#dialog-accept.ui-primary　button
```

## browser-shell.js

`核心/OS/Program/official/browser/ui/browser-shell.js`

产品与共享层 · 原清单未列入

```text
2.1　创建或交互 document.body.classList.toggle　'embedded'
3.13　创建或交互 document.getElementById　id
5.56　动态状态 img.hidden　true
9.14　创建或交互 document.querySelector　'.browser-navigation'
10.13　创建或交互 document.querySelector　'.browser-bar-track'
38.2　创建或交互 document.addEventListener　type
39.1　创建或交互 window.addEventListener　'blur'
40.1　创建或交互 window.addEventListener　'pagehide'
41.1　创建或交互 document.addEventListener　'visibilitychange'
46.2　动态状态 navBar.inert　!forced&&!barOpen
47.2　创建或交互 document.body.classList.toggle　'navigation-folded'
66.3　动态状态 a.onfinish　settle
71.1　创建或交互 $('address').addEventListener　'input'
77.2　创建或交互 style.setProperty　'--chrome-height'
78.2　创建或交互 style.setProperty　'--shelf-height'
81.2　创建或交互 document.body.classList.toggle　'under-page'
101.10　动态状态 node.hidden　false
102.2　动态状态 node.inert　!open
103.18　动态状态 node.hidden　!open
113.3　动态状态 node.hidden　!open
121.2　动态状态 a.onfinish　settle
127.70　创建或交互 list.style.setProperty　'--tab-count'
135.29　动态状态 stack.hidden　!overflow
144.33　创建或交互 rows[i].classList.toggle　'tab-extra'
147.18　创建或交互 list.querySelector　'[aria-selected=true]'
161.1　创建或交互 window.addEventListener　'pagehide'
168.2　创建或交互 addressTrack.style.setProperty　'--input-end'
170.1　创建或交互 window.addEventListener　'resize'
185.2　创建或交互 addressTrack.toggleAttribute　'data-open'
186.2　创建或交互 toggle.setAttribute　'aria-expanded'
186.52　动态状态 form.inert　!open
199.2　动态状态 glyph.dataset.icon　key
200.19　动态状态 glyph.innerHTML　'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c5 5 5 11 0 16-5-5-5-11 0-16"/></svg>'
200.36　标记 svg
200.61　标记 circle
200.92　标记 path
202.14　创建或交互 document.createElement　'img'
202.57　动态状态 image.onerror　()=>{if(image.parentNode===glyph)globe();}
202.132　创建或交互 glyph.replaceChildren　image
204.1　创建或交互 document.addEventListener　'pointerdown'
209.1　动态状态 $('address-toggle').onclick　()=>addressOpen(!addressVisible())
210.1　创建或交互 $('navigate').addEventListener　'focusout'
234.1　创建或交互 document.addEventListener　'keydown'
240.40　动态状态 $(action).onclick　()=>command({action})
241.1　动态状态 $('reload').onclick　()=>command({action:state.loading?'stop':'reload'})
242.1　动态状态 $('new-tab').onclick　()=>command({action:'new_tab'})
243.1　动态状态 $('bookmark').onclick　()=>command({action:'bookmark_toggle',tab_id:activeTab})
269.1　动态状态 $('navigate').onsubmit　e=>{e.preventDefault();try{if(!submitAddress($('address').value))return;addressDirty=false;addressOpen(false);$('address-toggle…
269.176　动态状态 $('notice').hidden　false
270.1　动态状态 $('notice').onclick　()=>{if(!state.loadError)command({action:'dismiss_error'});}
272.1　动态状态 $('tab-stack').onclick　()=>panels.open('tabs')
273.1　动态状态 $('tabs').onkeydown　e=>{if(e.isComposing||e.keyCode===229)return;const tabs=[...$('tabs').querySelectorAll('[role=tab]')].filter(tab=>tab.getClient…
273.81　创建或交互 $('tabs').querySelectorAll　'[role=tab]'
280.3　创建或交互 findBar.toggleAttribute　'data-open'
309.1　动态状态 $('find-query').oninput　e=>{clearTimeout(findTimer);if(!e.isComposing)scheduleFind();}
310.1　动态状态 $('find-query').oncompositionend　scheduleFind
311.1　动态状态 $('find-query').onkeydown　e=>{ if(e.isComposing||e.keyCode===229)return; if(e.key==='Enter'){e.preventDefault();find(!e.shiftKey,true);} if(e.key==='Esca…
316.1　动态状态 $('find-next').onclick　()=>find(true,true)
316.44　动态状态 $('find-previous').onclick　()=>find(false,true)
316.92　动态状态 $('find-close').onclick　()=>closeFind()
344.2　动态状态 input.hidden　!prompt
344.58　创建或交互 input.setAttribute　'aria-label'
345.2　动态状态 cancel.hidden　alert
347.53　创建或交互 box.showModal
363.1　动态状态 $('dialog').oncancel　event=>{event.preventDefault();respond(false);}
364.1　动态状态 $('dialog-cancel').onclick　()=>respond(false)
364.47　动态状态 $('dialog-accept').onclick　()=>respond(true)
369.47　创建或交互 button.setAttribute　'aria-label'
370.59　创建或交互 button.setAttribute　'aria-keyshortcuts'
377.39　创建或交互 document.documentElement.style.setProperty　variable
380.2　创建或交互 document.body.classList.toggle　'merged-titlebar'
383.3　创建或交互 navBar.setAttribute　'aria-label'
394.3　创建或交互 $('address').setAttribute　'aria-label'
395.3　创建或交互 $('find-query').setAttribute　'aria-label'
397.3　创建或交互 $('dialog-input').setAttribute　'aria-label'
408.10　创建或交互 document.documentElement.style.setProperty　'--module-eyra-size'
408.431　动态状态 document.body.dataset.control　s.control
408.471　创建或交互 document.body.classList.toggle　'detached'
408.549　动态状态 document.body.dataset.uiHidden　String(s.visible===false)
408.606　创建或交互 document.body.classList.toggle　'reduce-motion'
408.767　创建或交互 document.documentElement.style.setProperty　key
408.821　创建或交互 document.body.classList.toggle　'loading'
409.2　动态状态 $('back').disabled　!s.canGoBack
409.34　动态状态 $('forward').disabled　!s.canGoForward
409.72　动态状态 $('bookmark').disabled　!/^https?:\/\//i.test(s.url||'')
410.54　动态状态 $('reload').dataset.loading　String(s.loading)
410.100　动态状态 $('reload').innerHTML　s.loading?'<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>':'<svg viewBox="0 0 24 24"><path d="M20 7v5h-5m5 0a8…
410.133　标记 svg
410.158　标记 path
410.199　标记 svg
410.224　标记 path
413.3　动态状态 activity.hidden　!s.activity
416.4　动态状态 activity.dataset.owner　owner
424.2　创建或交互 $('find-count').classList.toggle　'no-match'
426.57　创建或交互 $('bookmark').setAttribute　'aria-pressed'
430.153　创建或交互 container.setAttribute　'aria-label'
433.56　创建或交互 $('tab-stack').setAttribute　'aria-label'
435.48　创建或交互 document.createElement　'div'
435.78　动态状态 row.className　'tab'
435.98　动态状态 row.dataset.tab　t.tab_id
435.136　创建或交互 document.createElement　'button'
435.175　创建或交互 document.createElement　'button'
435.208　创建或交互 select.setAttribute　'role'
435.242　动态状态 select.dataset.identity　t.tab_id
435.275　动态状态 select.onclick　()=>{if(t.tab_id!==activeTab)command({action:'activate',tab_id:t.tab_id});}
435.366　动态状态 select.ondblclick　e=>{e.preventDefault();editTab(t.tab_id);}
435.427　动态状态 close.innerHTML　'<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>'
435.444　标记 svg
435.469　标记 path
435.509　动态状态 close.dataset.identity　t.tab_id+'-close'
435.550　动态状态 close.onclick　()=>command({action:'close',tab_id:t.tab_id})
435.610　动态状态 row.onauxclick　e=>{if(e.button===1){e.preventDefault();command({action:'close',tab_id:t.tab_id});}}
437.4　创建或交互 row.classList.toggle　'selected'
437.46　创建或交互 row.classList.toggle　'loading'
437.105　创建或交互 select.querySelector　'.tab-icon'
437.147　创建或交互 select.querySelector　'.tab-label'
437.199　创建或交互 document.createElement　'span'
437.230　动态状态 glyph.className　'tab-icon'
437.257　创建或交互 glyph.setAttribute　'aria-hidden'
437.306　创建或交互 document.createElement　'span'
437.337　动态状态 caption.className　'tab-label'
437.367　创建或交互 select.replaceChildren　glyph
439.33　动态状态 select.dataset.tipLayout　'title'
441.33　动态状态 select.dataset.tip　hint
442.12　创建或交互 select.setAttribute　'aria-description'
443.4　创建或交互 select.setAttribute　'aria-selected'
443.58　动态状态 select.tabIndex　t.active?0:-1
443.88　动态状态 close.tabIndex　t.active?0:-1
443.117　创建或交互 close.setAttribute　'aria-label'
446.20　创建或交互 container.querySelectorAll　'[data-identity]'
446.107　创建或交互 container.querySelector　'.selected button'
451.129　创建或交互 footer.replaceChildren
451.440　创建或交互 document.createElement　'span'
451.471　动态状态 row.className　'download'
451.507　创建或交互 document.createElement　'span'
451.538　动态状态 name.className　'filename'
451.619　创建或交互 document.createElement　'span'
451.804　创建或交互 document.createElement　'button'
451.879　动态状态 reveal.onclick　()=>command({action:'download_reveal',download_id:d.download_id})
451.1050　创建或交互 document.createElement　'button'
451.1120　动态状态 cancel.onclick　()=>command({action:'download_cancel',download_id:d.download_id})
451.1261　创建或交互 document.createElement　'button'
451.1294　动态状态 close.innerHTML　'<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>'
451.1311　标记 svg
451.1336　标记 path
451.1376　创建或交互 close.setAttribute　'aria-label'
451.1448　动态状态 close.onclick　()=>{hiddenDownloads.add(d.download_id);row.remove();footer.hidden=!footer.children.length;layout();}
451.1515　动态状态 footer.hidden　!footer.children.length
451.1603　动态状态 footer.hidden　!footer.children.length
453.2　动态状态 $('page-placeholder').hidden　!s.loadError
454.2　动态状态 $('notice').hidden　!s.error
459.1　动态状态 $('retry-page').onclick　()=>command({action:'reload'})
463.51　动态状态 img.dataset.identity　value.identity
466.2　动态状态 img.hidden　false
473.23　创建或交互 document.createElement　'div'
473.53　动态状态 referenceNotice.className　'reference-notice'
473.98　动态状态 referenceNotice.hidden　true
473.126　创建或交互 referenceNotice.setAttribute　'role'
474.97　动态状态 referenceNotice.hidden　false
474.156　动态状态 referenceNotice.hidden　true
```

## browser-sizing.css

`核心/OS/Program/official/browser/ui/browser-sizing.css`

产品与共享层 · 原清单未列入

```text
1.1　样式 :root
2.3　变量 --browser-address-width　538px
3.3　变量 --browser-find-width　372px
```

## browser-toolbar.js

`核心/OS/Program/official/browser/ui/browser-toolbar.js`

产品与共享层 · 原清单未列入

```text
1.1　界面模块 browser-toolbar.js
```
