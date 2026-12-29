# 功能 · Workspace 创作

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## address.mjs

`核心/OS/Program/workspace/address.mjs`

产品与共享层 · 符号清单 · 直接引用 agent-canvas-fixture.mjs、matrix-vision-replay.mjs、canvas-mentions.mjs、board.mjs、canvas-tools.mjs 等 18 处

```text
2.1　导出 cell
6.1　导出 artNumber
7.1　导出 containerNumber
8.1　导出 artQuery
9.1　导出 codeOf
12.1　导出 mentionedCodes　text
16.1　导出 cardAddress　s, p
19.1　导出 referenceCode　s, ref
23.1　导出 reserveNumber　s, id, ref
28.1　导出 jobNumber　s, j
33.1　导出 ensureNumbers　s
66.1　导出 gridAt　{x,y}
71.1　导出 gridPoint　value
78.1　导出 parseLocation　value
89.1　导出 matchesLocation　query, coord, index, name
96.1　导出 nextOrdinal　counts, coord
100.1　导出 mentionToken　input
```

## artist-identity.mjs

`核心/OS/Program/workspace/artist-identity.mjs`

产品与共享层 · 符号清单 · 直接引用 canvas-mentions.mjs、artist.mjs、expert-heading.mjs、scene.mjs、studio.mjs 等 6 处

```text
2.1　导出 artistId
3.1　导出 artistName
4.1　导出 artistIdentity
12.1　导出 artistAlias　name
15.1　导出 artistPhase　state
```

## artist.mjs

`核心/OS/Program/workspace/artist.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 board.mjs

```text
19.1　导出 artistActivity　s, thinking
40.1　导出 createArtist　ctx
```

## board.mjs

`核心/OS/Program/workspace/board.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 workspace.mjs

```text
19.1　导出 createBoard　env
28.7　消息链路 doc.dispatchEvent　new win.CustomEvent('aieyra:canvas-saved',{detail:{projectId:scene.projectId}})
75.9　消息链路 doc.dispatchEvent　new win.CustomEvent('iris-usage-change',{detail:{projectId}})
338.7　消息链路 doc.dispatchEvent　new win.CustomEvent('iris-usage-change',{detail:{projectId}})
```

## canvas-map.mjs

`核心/OS/Program/workspace/canvas-map.mjs`

产品与共享层 · 符号清单 · 直接引用 gallery.mjs

```text
6.1　导出 overview　rects
20.1　导出 mapWindow　model, {x,y,scale}, bounds
28.1　导出 createCanvasMap　ctx, nav, offsetFor
```

## canvas-tools.mjs

`核心/OS/Program/workspace/canvas-tools.mjs`

产品与共享层 · 符号清单 · 直接引用 iris-agent.cjs、iris-turn.mjs

```text
11.1　导出 irisBin　scene
16.1　导出 canvasIndex　scene, restoring=false
28.1　导出 canvasBinding　s, act, allowed
83.1　导出 runCanvas　ctx, result
```

## character-browser.mjs

`核心/OS/Program/workspace/character-browser.mjs`

产品与共享层 · 符号清单 · 直接引用 characters.mjs

```text
5.1　导出 matchingCharacters　data, filter, query
15.1　导出 castRows　count, width, list, expanded=-1
30.1　导出 characterResults　{files,preview,forget,draggable,editor,folderNames}
```

## character-editor.mjs

`核心/OS/Program/workspace/character-editor.mjs`

产品与共享层 · 符号清单 · 直接引用 characters.mjs

```text
6.1　导出 iconButton　name, fn, icon=name
10.1　导出 textField　label, value, limit, long=false
19.1　导出 characterEditor　{ctx,body,item,data,folderId,back,apply,preview,confirm,initialSample}
```

## character-store.cjs

`核心/OS/Program/workspace/character-store.cjs`

产品与共享层 · 符号清单 · 直接引用 desktop.cjs

```text
156.17　公共接口 createCharacterStore
```

## characters.mjs

`核心/OS/Program/workspace/characters.mjs`

产品与共享层 · 符号清单 · 直接引用 board.mjs

```text
14.1　导出 placeCharacter　scene, {name,grouped,media}, point, library, view
39.1　导出 libraryAnchor　scene, size, previous
63.1　导出 drawingSlot　scene, middle, shelf, camera, width, size, height
83.1　导出 shelfPosition　anchor, delta, scale
87.1　导出 createCharacters　ctx
```

## clipboard.cjs

`核心/OS/Program/workspace/clipboard.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
86.17　公共接口 createClipboardBridge
```

## comparison.mjs

`核心/OS/Program/workspace/comparison.mjs`

产品与共享层 · 符号清单 · 直接引用 viewer.mjs

```text
3.1　导出 fitImage　view, image, pose
8.1　导出 zoomImage　pose, rect, pointer, factor
14.1　导出 panImage　pose, rect, delta
17.1　导出 compareMode　width, dpi
```

## connections.mjs

`核心/OS/Program/workspace/connections.mjs`

产品与共享层 · 符号清单 · 直接引用 gallery.mjs

```text
8.1　导出 cable
20.1　导出 createConnections　ctx, item, projectedCard
```

## coordinates.mjs

`核心/OS/Program/workspace/coordinates.mjs`

产品与共享层 · 符号清单

```text
5.1　导出 coordinates　{viewport,doc,win,camera,active,signal,bounds,grid}
69.1　导出 shiftDomain　scene, dx, dy
74.1　导出 moveToCell　scene, object, label
```

## desktop-store.cjs

`核心/OS/Program/workspace/desktop-store.cjs`

产品与共享层 · 符号清单 · 直接引用 agent-canvas-fixture.mjs、desktop.cjs、order-records.cjs

```text
413.17　公共接口 createCanvasStore
413.35　公共接口 readJSON
413.44　公共接口 atomic
413.51　公共接口 clean
```

## desktop.cjs

`核心/OS/Program/workspace/desktop.cjs`

产品与共享层 · 符号清单 · 直接引用 matrix-vision-replay.mjs、main.cjs

```text
207.86　消息链路 iris.invoke　operation
278.17　公共接口 createWorkspaceProgram
```

## elements.mjs

`核心/OS/Program/workspace/elements.mjs`

产品与共享层 · 符号清单 · 直接引用 artist.mjs、board.mjs、canvas-map.mjs、character-browser.mjs、character-editor.mjs 等 17 处

```text
2.1　导出 el　tag, cls, text
8.1　导出 button　label, fn, cls=''
14.1　导出 position　node, x, y
17.1　导出 fly　node, x, y
18.1　导出 sizeOf
19.1　导出 ownsInput
```

## expert-heading.mjs

`核心/OS/Program/workspace/expert-heading.mjs`

产品与共享层 · 符号清单 · 直接引用 studio.mjs

```text
7.1　导出 insertStyle　source, template, end, limit
17.1　导出 expertHeading　ctx, insert
```

## feedback.mjs

`核心/OS/Program/workspace/feedback.mjs`

产品与共享层 · 符号清单 · 直接引用 gallery.mjs

```text
57.1　导出 feedbackButtons　ctx, card, image
```

## gallery.mjs

`核心/OS/Program/workspace/gallery.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 board.mjs

```text
29.1　导出 resizeScale　media, original, delta, zoom
41.1　导出 previewEdge　native, display
46.1　导出 createGallery　ctx
```

## gesture.mjs

`核心/OS/Program/workspace/gesture.mjs`

产品与共享层 · 符号清单 · 直接引用 launcher.mjs、artist.mjs、board.mjs、canvas-map.mjs、characters.mjs 等 8 处

```text
3.1　导出 cancelGesture　doc
4.1　导出 gesture　e, callbacks
```

## image-library.mjs

`核心/OS/Program/workspace/image-library.mjs`

产品与共享层 · 符号清单 · 直接引用 canvas-tools.mjs、gallery.mjs

```text
48.1　导出 confirmFileRemoval　ctx, card, current
59.1　导出 editPrompt　ctx, card
75.1　导出 editTemplate　ctx, old=null, card=null, value
119.1　导出 templates　ctx
135.1　导出 pictureInfo　ctx, card
164.1　导出 openBin　ctx, anchor=ctx.root.querySelector('.ws-recycle')
```

## image-workflow.mjs

`核心/OS/Program/workspace/image-workflow.mjs`

产品与共享层 · 符号清单 · 直接引用 artist.mjs、board.mjs、canvas-tools.mjs、gallery.mjs、image-library.mjs 等 8 处

```text
4.1　导出 modes
5.1　导出 refsOf
6.1　导出 refKey
7.1　导出 bundle　refs
13.1　导出 referenceImage　s, r
19.1　导出 checkRefs　s, refs
23.1　导出 feedbackText　img
26.1　导出 removePictures　ctx, ids
37.1　导出 arrange　ctx, targets, operation
68.1　导出 currentTargets　s, ids
75.1　导出 irisScene　s
84.1　导出 drawingRun　text
101.1　导出 wireInspectionRequested　text
111.1　导出 matchesCharacter　text, label
116.1　导出 modelReferenceIntent　text
123.1　导出 characterRequest　text
137.1　导出 canvasRequest　text
150.1　导出 inspectionOnly　text
157.1　导出 irisWorkflowFor　text
171.1　导出 generalDiscussion　text
178.1　导出 capabilityInquiry　text
191.1　导出 continuationRequest　text
197.1　导出 drawingContext　scene, text, turnId
232.1　导出 canvasChoice　scene, text
```

## iris-agent.cjs

`核心/OS/Program/workspace/iris-agent.cjs`

产品与共享层 · 符号清单 · 直接引用 desktop.cjs

```text
706.17　公共接口 createIrisAgent
706.33　公共接口 projectView
```

## iris-model-control.cjs

`核心/OS/Program/workspace/iris-model-control.cjs`

产品与共享层 · 符号清单 · 直接引用 iris-agent.cjs

```text
90.17　公共接口 imageModelIntent
90.34　公共接口 imageModelOptions
90.52　公共接口 resolveImageModel
```

## iris-parameters.mjs

`核心/OS/Program/workspace/iris-parameters.mjs`

产品与共享层 · 符号清单 · 直接引用 model-picker.mjs

```text
9.1　导出 irisOverrides　profileId, patch, tokens
87.1　导出 attachIrisParameters　ctx, box, {id,name,active,valid,apply}
```

## iris-turn.mjs

`核心/OS/Program/workspace/iris-turn.mjs`

产品与共享层 · 符号清单 · 直接引用 studio.mjs

```text
10.1　导出 revealReservation　ctx, orderId, start
29.1　导出 manual
30.1　导出 irisModelName
35.1　导出 irisTimeline　s
54.1　导出 createIrisTurns　ctx, selectImageModel
```

## model-picker.mjs

`核心/OS/Program/workspace/model-picker.mjs`

产品与共享层 · 符号清单 · 直接引用 studio.mjs

```text
11.1　导出 modelChoice　label, detail, selected, action, agent=false
21.1　导出 openIrisModelPicker　ctx, sidebar, trigger, {title,chats,inherited,canApply,onApply}
45.1　导出 openModelPicker　ctx, sidebar, trigger, {title,rows,actions=[],agent=false}
```

## mosaic.mjs

`核心/OS/Program/workspace/mosaic.mjs`

产品与共享层 · 符号清单 · 直接引用 canvas-tools.mjs、gallery.mjs、scene.mjs

```text
4.1　导出 ratioOf
7.1　导出 containerSize　w, h
16.1　导出 containerGrid　media, preferred
```

## order-policy.cjs

`核心/OS/Program/workspace/order-policy.cjs`

产品与共享层 · 符号清单 · 直接引用 orders.cjs

```text
77.17　公共接口 running
77.25　公共接口 matchOrder
77.36　公共接口 verifyReceipt
77.50　公共接口 checkAdmission
77.65　公共接口 updateIndex
```

## order-records.cjs

`核心/OS/Program/workspace/order-records.cjs`

产品与共享层 · 符号清单 · 直接引用 orders.cjs

```text
106.17　公共接口 readOrder
106.27　公共接口 writeOrder
```

## orders.cjs

`核心/OS/Program/workspace/orders.cjs`

产品与共享层 · 符号清单 · 直接引用 desktop.cjs

```text
367.17　公共接口 createCanvasOrders
```

## project-plan.mjs

`核心/OS/Program/workspace/project-plan.mjs`

产品与共享层 · 符号清单

```text
4.1　导出 planMarkdown　data
```

## project-references.cjs

`核心/OS/Program/workspace/project-references.cjs`

产品与共享层 · 符号清单 · 直接引用 desktop.cjs

```text
110.17　公共接口 createProjectReferences
```

## receipt-log.mjs

`核心/OS/Program/workspace/receipt-log.mjs`

产品与共享层 · 符号清单 · 直接引用 artist.mjs、studio.mjs

```text
12.1　导出 receiptWindow　jobs, firstId, older=false, newer=false
21.1　导出 irisToolHalo　operation
31.1　导出 receiptEntries　jobs, records, identity
56.1　导出 mountReceiptLog　renderItem, saved, getProfile, identity, workReaders={}
```

## scene.mjs

`核心/OS/Program/workspace/scene.mjs`

产品与共享层 · 符号清单 · 直接引用 agent-canvas-fixture.mjs、capacity.cjs、workspace-wires.cjs、matrix-vision-replay.mjs、artist.mjs 等 24 处

```text
3.1　导出 cell
3.1　导出 gridAt
3.1　导出 gridPoint
5.1　导出 containerGrid
7.1　导出 domainId
8.1　导出 uid
10.1　导出 createScene　projectId
15.1　导出 getCard
16.1　导出 getGroup
17.1　导出 getVersion　s, p, id
22.1　导出 imageScale
23.1　导出 pictureSize　media, scale
33.1　导出 cardSize　s, p
43.1　导出 updateCoordinates　s
47.1　导出 underway
48.1　导出 uncertain
49.1　导出 visibleJob
52.1　导出 drawingFrame　size
60.1　导出 moveDrawing　s, id, {x,y}
71.1　导出 resultPoint　s, j
79.1　导出 reservations　s
94.1　导出 slot　s, position, ignore='', media
97.1　导出 openSpace　s, position, size, obstacles=[], ignore='', view
103.1　导出 adjacentSlot　s, p, anchor, side
148.1　导出 addImage　s, media, point, domain='', meta={}
158.1　导出 reference　s, p, adopted=false
164.1　导出 resolveReference　s, r
173.1　导出 artworkMentions　s, term='', limit=40, scope
192.1　导出 findReferences　s, term='', limit=Infinity, scope
193.1　导出 destination　s, value
200.1　导出 placeCopy　s, refs, at, move=false, domain=''
229.1　导出 folderGrid　s, f, preferred=f.size
234.1　导出 layoutFolder　s, f
245.1　导出 fitContainer　s, f
251.1　导出 removeFromGroup　s, p
259.1　导出 moveInto　s, f, ids
268.1　导出 makeFolder　s, ids, name='图片容器'
305.1　导出 dissolve　s, f
316.1　导出 shelve　scene, ids
346.1　导出 binFolders　entries
355.1　导出 restoreCards　scene, ids
394.1　导出 restoreCard　scene, id
409.1　导出 linkEndpoint　scene, id
420.1　导出 linkConflict　scene, from, to
431.1　导出 connectCards　scene, from, to, fromSide, toSide
438.1　导出 reconnectCard　scene, edge, end, id, side
448.1　导出 disconnectCards　scene, from, to
453.1　导出 detachCards　scene, ids
483.1　导出 acceptResult　s, job, explicitPoint
547.1　导出 sceneHistory　scene
```

## snapshots.cjs

`核心/OS/Program/workspace/snapshots.cjs`

产品与共享层 · 符号清单 · 直接引用 desktop-store.cjs

```text
84.1　公共接口 module.exports
```

## studio-status.mjs

`核心/OS/Program/workspace/studio-status.mjs`

产品与共享层 · 符号清单 · 直接引用 artist.mjs、gallery.mjs、iris-turn.mjs、studio.mjs

```text
3.1　导出 imageCapability　model, scene
14.1　导出 duplicateOrder　scene, prompt, reference
30.1　导出 orderLabel　job
41.1　导出 usageNote　job
57.1　导出 retrySource　scene, id
66.1　导出 canvasModelGroups　options
85.1　导出 canvasModelInfo　m
```

## studio.mjs

`核心/OS/Program/workspace/studio.mjs`

产品与共享层 · 原登记消费 box.agent-sidebar · 直接引用 artist.mjs

```text
21.1　导出 userMessageReference　turn
30.1　导出 composerMention　input
37.1　导出 settleDraft　drafts, slot, value, current, input, layout
48.1　导出 createStudio　ctx
```

## toolbar-point.mjs

`核心/OS/Program/workspace/toolbar-point.mjs`

产品与共享层 · 符号清单 · 直接引用 board.mjs、gallery.mjs

```text
8.1　导出 toolbarPoint　card, size, bounds, edges
41.1　导出 noticePoint　size, bounds, controls, card
59.1　导出 positionNotice　node, root, viewer
```

## transfer.mjs

`核心/OS/Program/workspace/transfer.mjs`

产品与共享层 · 符号清单 · 直接引用 board.mjs

```text
9.1　导出 commitCut　scene, history, clip, target, write, valid
31.1　导出 droppedNames　api, files
42.1　导出 imageDrops　transfer
86.1　导出 createTransfer　ctx
```

## trash.cjs

`核心/OS/Program/workspace/trash.cjs`

产品与共享层 · 符号清单 · 直接引用 desktop-store.cjs

```text
46.1　公共接口 module.exports
```

## viewer.mjs

`核心/OS/Program/workspace/viewer.mjs`

产品与共享层 · 原登记消费 box.os-window · 直接引用 board.mjs

```text
14.1　导出 createViewer　ctx
```

## wire-inspection.mjs

`核心/OS/Program/workspace/wire-inspection.mjs`

产品与共享层 · 符号清单 · 直接引用 iris-agent.cjs

```text
79.1　导出 inspectWires　scene, codes, requested
```

## wire-projection.mjs

`核心/OS/Program/workspace/wire-projection.mjs`

产品与共享层 · 符号清单 · 直接引用 connections.mjs、wire-inspection.mjs

```text
4.1　导出 wireKey
6.1　导出 projectWires　scene
41.1　导出 sameWires　before, scene, links
```

## wire-routing.mjs

`核心/OS/Program/workspace/wire-routing.mjs`

产品与共享层 · 符号清单 · 直接引用 connections.mjs、wire-inspection.mjs

```text
13.1　导出 attachmentSides　a, b, k, fromSide, toSide
141.1　导出 createWireRouter　cards, k
187.1　导出 cable　a, b, k=1, fromSide, toSide, obstacles=[]
```

## work-area.mjs

`核心/OS/Program/workspace/work-area.mjs`

产品与共享层 · 符号清单 · 直接引用 board.mjs

```text
7.1　导出 copyFrame　s, copy, lens, {width,height,scale}
41.1　导出 areaSize　width, height, previous
53.1　导出 workBounds　scene, view
85.1　导出 studioFrame　rect, view, prefs={}
121.1　导出 artworkPoint　point, frame, scale=1
125.1　导出 artworkOffset　point, frame, scale
129.1　导出 createWorkspaceLens
149.1　导出 resizeArea　start, frame, dx, dy
155.1　导出 resizeFromEdge　start, frame, edge, dx, dy
163.1　导出 resizePreference　frame, prefs
169.1　导出 studioView　frame, view
200.1　导出 artworkOrigin　scene, point
```

## workspace-icons.mjs

`核心/OS/Program/workspace/workspace-icons.mjs`

产品与共享层 · 符号清单 · 直接引用 board.mjs、character-browser.mjs、character-editor.mjs、characters.mjs、gallery.mjs

```text
35.1　导出 glyph　name
```

## workspace.mjs

`核心/OS/Program/workspace/workspace.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas · 直接引用 app.mjs、canvas-window.mjs

```text
15.1　导出 cardToolScale　world, clock
43.1　导出 setupWorkspaceProgram　navigation, doc=document, api=doc.defaultView.aieyra, userName=()=>null
173.35　消息链路 doc.dispatchEvent　new CustomEvent('workspace-project-change',{detail:{projectId:id}})
```
