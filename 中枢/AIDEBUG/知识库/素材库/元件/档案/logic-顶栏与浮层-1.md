# 功能 · 顶栏与浮层

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## account-avatar.mjs

`核心/OS/Client/Desktop/ui/account-avatar.mjs`

产品与共享层 · 符号清单 · 直接引用 account.mjs、surface-menu.mjs

```text
3.1　导出 paintAccountAvatar　host, name, source
```

## account.mjs

`核心/OS/Client/Desktop/ui/account.mjs`

产品与共享层 · 原登记消费 fb.inline-feedback、fb.busy-control · 直接引用 connection.mjs、program-agent-window.mjs、app.mjs

```text
16.1　导出 setupAccountStatus　api, {onError=()=>{}}={}
63.1　导出 setupAccount　api, check, ctx
```

## dock-agents.mjs

`核心/OS/Client/Desktop/ui/dock-agents.mjs`

产品与共享层 · 原登记消费 id.role-ring · 直接引用 brief-projection.mjs、program-agent-window.mjs、app.mjs

```text
16.1　导出 DOCK_AGENT
17.1　导出 DOCK_TABS
22.1　导出 dockFaces　{contacts=[],avatar=()=>'',coding=null,home=null}={}
41.1　导出 setupDockAgents　api, {doc=document,targets,createRing=createRoleRing,paintRing=paintRoleRing}={}
```

## interaction.mjs

`核心/OS/Client/Desktop/ui/interaction.mjs`

产品与共享层 · 原登记实现 ctrl.tabs、box.dialog、box.menu、ctrl.control-icon、box.choice-popover · 直接引用 library-preview.mjs、map.mjs、account.mjs、app-pages.mjs、ask-user.mjs 等 41 处

```text
11.1　导出 syncProperty　node, key, value
15.1　导出 syncAttribute　node, key, value
20.1　导出 syncChildren　root, children
29.1　导出 setControlIcon　button, name, label
40.1　导出 tabKeyboard　root
56.1　导出 menuKey　event, {items,current,activate,onEscape,onEnter,wrap=true,tab=false}={}
72.1　导出 bindMenuKeys　root, options
76.1　导出 bindMenuPointerFocus　root
86.1　导出 bindDialog　dialog, {opener,canClose=()=>true,onClose=()=>{},remove=false}={}
97.112　消息链路 field.dispatchEvent　new (doc.defaultView?.Event||Event)('input',{bubbles:true})
116.1　导出 setupChoicePopover　button, list
141.1　导出 setMenuClearance　doc, next
146.2　消息链路 doc.dispatchEvent　new Event('workspace-menu-clearance')
148.1　导出 menuViewportBottom　doc, left, width
174.1　导出 setMenuAction　button, icon, label
188.1　导出 positionContextMenu　menu, x, y, {above=false}={}
202.1　导出 positionMenu　menu, anchor, {align='start',gap=8,edge=16}={}
229.1　导出 topbarMenuGeometry
230.1　导出 positionTopbarMenu　menu, anchor, options
```

## module-container.mjs

`核心/OS/Client/Desktop/ui/module-container.mjs`

产品与共享层 · 符号清单 · 直接引用 entry.mjs

```text
20.1　导出 mountContainer　api
```

## module-dock.mjs

`核心/OS/Client/Desktop/ui/module-dock.mjs`

产品与共享层 · 符号清单 · 直接引用 module-container.mjs、app.mjs

```text
18.1　导出 setupModuleDock　api, {tabs,current=()=>'',goHome=()=>{},onError=()=>{}}, doc=document
48.18　消息链路 dock?.dispatchEvent　new Event('module-order-ready')
```

## module-gestures.mjs

`核心/OS/Client/Desktop/ui/module-gestures.mjs`

产品与共享层 · 符号清单 · 直接引用 module-dock.mjs

```text
12.1　导出 moduleDragArt　tab, doc
37.1　导出 moduleDragDistance　x, y, {left,right,top,bottom}
42.1　导出 reorderOnly
46.1　导出 placedOrder　original, slots, id, x
61.1　导出 mergeModuleOrder　catalog, visible
73.1　导出 setupModuleGestures　{entries,fixed=[],detach,save,preview,onError=()=>{},doc=document,delay=320}
```

## module-page.mjs

`核心/OS/Client/Desktop/ui/module-page.mjs`

产品与共享层 · 符号清单 · 直接引用 app-pages.mjs、module-container.mjs

```text
15.1　导出 setupModulePage　api, navigation, {key,title,entry,waitForLoad=true,doc=document,onError=()=>{}}
```

## module-preview.mjs

`核心/OS/Client/Desktop/ui/module-preview.mjs`

产品与共享层 · 原登记消费 box.native-tip · 直接引用 app.mjs

```text
16.1　导出 setupModulePreview　api, moduleDock, doc=document, contacts=null
```

## module-titlebar.mjs

`核心/OS/Client/Desktop/ui/module-titlebar.mjs`

产品与共享层 · 符号清单 · 直接引用 settings-window.mjs

```text
6.1　导出 moduleTitle　{kind,title='',chatTarget}
13.1　导出 createModuleTitlebar　doc=document
```

## session-status.mjs

`核心/OS/Client/Desktop/ui/session-status.mjs`

产品与共享层 · 原登记消费 token.motion、box.dialog、box.menu、box.native-tip · 直接引用 program-agent-window.mjs、app.mjs

```text
19.1　导出 setupStatusIndicators　doc=document
117.1　导出 setupSessionStatus　api, navigation, {doc=document,home=()=>null,changed=()=>{},notice=()=>{}}={}
189.93　消息链路 doc.dispatchEvent　new win.CustomEvent('aieyra:session-status',{detail:value})
404.108　消息链路 doc.dispatchEvent　new win.CustomEvent('aieyra:model-changed',{detail:{program,model_id:model.id}})
```

## titlebar-drag.mjs

`核心/OS/Client/Desktop/ui/titlebar-drag.mjs`

产品与共享层 · 符号清单 · 直接引用 module-dock.mjs

```text
5.1　导出 installTitlebarDrag　doc, api
18.25　消息链路 doc.dispatchEvent　new win.CustomEvent('aieyra:ui-outcome',{detail:{kind:'drag',result,view}})
```

## tooltip-content.mjs

`核心/OS/Client/Desktop/ui/tooltip-content.mjs`

产品与共享层 · 符号清单 · 直接引用 tip-window.cjs、interaction.mjs、tooltip-window.mjs、tooltip.mjs

```text
11.1　导出 tooltipRows　value
16.1　导出 tooltipRowsText　value
19.1　导出 renderTooltipText　host, value, layout=''
44.1　导出 renderTooltipRows　host, value
54.1　导出 topbarMenuGeometry　anchor, {region=anchor,align='start',width,minWidth=0,maxHeight=480}={}
67.1　导出 topbarTipAnchor　anchor
75.1　导出 placeTopbarTip　a, width
81.1　导出 placeMenuTip　menu, row, size, area
```

## tooltip.mjs

`核心/OS/Client/Desktop/ui/tooltip.mjs`

产品与共享层 · 原登记实现 box.native-tip · 直接引用 library-preview.mjs、tips.mjs、account.mjs、composer-surface.mjs、eyra-presence.mjs 等 16 处

```text
20.1　导出 setTooltipRows　anchor, value
25.1　导出 setPreviewTooltip　anchor, read, initial=null
30.1　导出 setModelTooltip　anchor, model
35.1　导出 showModelTooltip　anchor, model
36.1　导出 hideModelTooltip　doc=globalThis.document, immediate=false
37.1　导出 tipPlacement　anchor, size, view, gap=GAP, edge=EDGE
45.1　导出 setupTooltips　doc=globalThis.document
195.1　导出 configureTooltips　doc, options
```
