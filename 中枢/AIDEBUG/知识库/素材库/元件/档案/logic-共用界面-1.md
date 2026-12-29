# 功能 · 共用界面

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-conversation.mjs

`中枢/UI/agent-conversation.mjs`

产品与共享层 · 原登记实现 box.agent-conversation · 直接引用 library-preview.mjs、agent-sidebar.mjs

```text
4.1　导出 createAgentConversation　doc, { label,inputLabel,maxLength,identity,transcript,headerActions=[],composeExtras=[],actions=[], greeting,onCollapse,headerless=f…
```

## agent-sidebar.mjs

`中枢/UI/agent-sidebar.mjs`

产品与共享层 · 原登记实现 box.agent-sidebar · 直接引用 library-preview.mjs、model-picker.mjs、studio.mjs

```text
7.1　导出 sidebarLimits　width
12.1　导出 sidebarLayout　width, preferred
21.1　导出 createAgentSidebar　doc, options
151.1　导出 bindSidebarMenu　box, sidebar, viewport
```

## chat-tool-stream.mjs

`中枢/UI/chat-tool-stream.mjs`

产品与共享层 · 原登记实现 ui.chat-stream · 直接引用 companion.mjs、conversation.mjs、folded-overlay.mjs、folded-surface.mjs、layered-chat.mjs 等 8 处

```text
25.1　导出 TOOL_ICON_GLYPHS
72.1　导出 isCompactionOperation　op
80.1　导出 classifyToolKind　op = {}
306.1　导出 isPollingOperation　op = {}
432.1　导出 sameBatch　previous, batch
445.1　导出 projectBatch　ops
554.1　导出 summarizeToolTicker　ops=[]
634.1　导出 programOperations　{receipts,program,generation}
748.1　导出 samePoll　previous, poll
759.1　导出 projectPoll　ops, {polling = true} = {}
804.1　导出 groupOperations　ops
880.1　导出 normalizeState　state, op = {}
1453.1　导出 createChatToolStream　{ scroller, anchorNode, mountAfter, doc = document, followOuter = true, following = () => true, } = {}
1642.7　消息链路 viewport.dispatchEvent　new win.CustomEvent('aieyra:brief-reading', {bubbles: true})
1666.7　消息链路 viewport.dispatchEvent　new win.CustomEvent('aieyra:brief-reading', {bubbles: true})
1676.9　消息链路 viewport.dispatchEvent　new win.CustomEvent('aieyra:brief-reading', {bubbles: true})
2205.11　消息链路 row.dispatchEvent　new win.CustomEvent('aieyra:board-hint',{ bubbles:true, detail:{ schema:'aieyra.hub.board-hint/1', origin:'user_click', action:…
2230.18　消息链路 row.dispatchEvent　new win.CustomEvent('aieyra:brief-reading',{bubbles:true})
```

## image-crop.mjs

`中枢/UI/image-crop.mjs`

产品与共享层 · 原登记实现 id.image-crop · 直接引用 library-preview.mjs、groups.mjs、profile-media.mjs、contacts.mjs、app-servers.mjs

```text
8.1　导出 cropBounds　width, height, zoom, x, y, frameW, frameH
28.1　导出 cropAvatarFile　file, {doc=document,current=()=>true}={}
36.1　导出 cropImage　source, {title='裁切',frame=[320,320],round=false,output=[160,160],type='image/png',quality=.9,doc=document,current=()=>true}={}
```

## infinite-canvas.mjs

`中枢/UI/infinite-canvas.mjs`

产品与共享层 · 原登记实现 box.infinite-canvas · 直接引用 library-preview.mjs、map.mjs、code.mjs、operations.mjs、launcher.mjs 等 11 处

```text
10.1　导出 project
14.1　导出 unproject
18.1　导出 zoomAt　camera, anchor, scale
27.1　导出 createCanvasToolbar　root, {setControlIcon,zoom,fit,min=0,max=Infinity,fitLabel='适配画布'}
50.25　消息链路 doc.dispatchEvent　new doc.defaultView.CustomEvent('canvas-toolbar-ready')
84.1　导出 containViewport　rect, width, height
91.1　导出 frameBounds　bounds, viewport, {min = 0, max = Infinity} = {}
102.1　导出 levelAt　scale, current, levels
110.1　导出 createLevelReveal　reduced = () => false
141.1　导出 wheelPixels　event, pageHeight
145.1　导出 canvasWheelFactor　event, pageHeight = event.view?.innerHeight || 800
152.1　导出 bindCanvasFocus　surface, {resolve, active = () => true, onChange, onZoom, signal, idleMs = 6000, clock = globalThis}
247.1　导出 createCanvasCamera　{min, max, paint, constrain = value => value, reduced = () => false, clock = globalThis}
387.1　导出 canvasControl　target
393.1　导出 canvasScrollOwner　target, surface, event
405.1　导出 onCanvasScrollbar　event
428.1　导出 bindCanvasPan　surface, camera, {point, blocked = () => false, screenPixels = false, accept = event => event.button === 0, onStart = () => {}, onMove = () => {…
```

## os-window-shell.mjs

`中枢/UI/os-window-shell.mjs`

产品与共享层 · 原登记实现 box.os-window · 直接引用 board-observer.mjs、library-preview.mjs、system-tasks.mjs、viewer.mjs

```text
9.1　导出 OSWindowShell　{parent,className='',label,modal=false,restore,requestClose,reduced=()=>false}
105.1　导出 savedWindow　record
112.1　导出 windowBounds　rect, area, maximized=false, minimum=standardMinimum
125.1　导出 moveWindow　g, dx, dy, area, minimum=standardMinimum
143.1　导出 expandedCard　area, anchor, size, minimum=standardMinimum
150.1　导出 defaultCardSize　{width,height}, minimum=standardMinimum
156.1　导出 floatingWindow　{parent,label,content,icon,anchor,offset=0,activate,minimize,close,animate,menu,minimum=standardMinimum,previous,save,stopMotio…
316.14　消息链路 parent.dispatchEvent　new win.Event('canvas-layout')
```

## pagination.mjs

`中枢/UI/pagination.mjs`

产品与共享层 · 原登记实现 ctrl.pagination · 直接引用 library-preview.mjs、history-pages.mjs、request-records.mjs、theme-library.mjs

```text
8.1　导出 PAGE_WINDOW
10.1　导出 pageNumbers　current, count
19.1　导出 bindPageNumbers　root, onSelect
```

## program-wallpaper.mjs

`中枢/UI/program-wallpaper.mjs`

产品与共享层 · 符号清单 · 直接引用 chat-material.mjs、window-theme.mjs

```text
9.1　导出 programFor　{module,view,desktopPage}={}, kind=''
17.1　导出 resolveWallpaper　profile, program
26.1　导出 wallpaperCorner　{right=14,bottom=14}, rect, width, height
38.1　导出 wantsCornerTools　target, dx, dy, width, height, inside
47.1　导出 mountWallpaper　{doc=document,api={},kind='',project=null,native=false,hostOnly=false,obstacle=null,corner=null,chat=null}
```

## role-identity.mjs

`中枢/UI/role-identity.mjs`

产品与共享层 · 原登记实现 id.role-ring、id.empty-chat · 直接引用 growth.mjs、library-preview.mjs、chat-tool-stream.mjs、chat-column.mjs、companion.mjs 等 29 处

```text
9.1　导出 RING_CHOICES
12.1　导出 ROLE_DEFAULTS
17.1　导出 taskViewProfile　profile={}, snapshot, {history=false}={}
25.1　导出 roleIdentity　profile={}, role='matrix'
30.1　导出 CONTACT_EFFECT_FIELDS
39.1　导出 normalizeContactEffects　raw, ring=''
48.1　导出 applyContactEffects　node, effects
57.1　导出 contactIdentity　contact, avatar='', profile={}
64.1　导出 createRoleRing　identity, {doc=document,state='idle',toolEffect='generic',recent=null,live=false,interactive=false,history=false}={}
68.1　导出 createEmptyChatIdentity　doc=document
81.1　导出 safeAvatarSource　raw
94.1　导出 paintRoleRing　node, identity={}, state='idle', doc=document, {toolEffect='generic',live=false,recent=null,history=false,now}={}
```

## session-return.mjs

`中枢/UI/session-return.mjs`

产品与共享层 · 原登记实现 box.session-return · 直接引用 library-preview.mjs、navigation.mjs

```text
3.1　导出 createSessionReturn　doc, scope=doc
```

## spatial-domain.mjs

`中枢/UI/spatial-domain.mjs`

产品与共享层 · 原登记实现 box.spatial-domain · 直接引用 library-preview.mjs、map.mjs、operations.mjs、board.mjs、toolbar-point.mjs

```text
4.1　导出 createSpatialDomain　{nodes, mount, release, state, revealRight=false, revealMotion, reduced=()=>false}
43.1　导出 yieldOffset　r, area, pad=16
51.1　导出 keepInside　anchor, size, viewport, margin=12
61.1　导出 expansionPlacement　anchor, size, view, items=[], {gap=12,inset=0,prefer='right',reserved=[]}={}
97.1　导出 spreadAlong　items, area, direction, gap=10
118.1　导出 spreadRects　items, area, gap=12, reserved=[]
148.1　导出 attachPanelResize　node, {scale=()=>1,apply,limits=()=>({}),label='调整大小',axis='both',className=''}
```
