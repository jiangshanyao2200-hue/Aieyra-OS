# 功能 · 会话与输入

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-dock.mjs

`核心/OS/Client/Desktop/ui/agent-dock.mjs`

产品与共享层 · 符号清单 · 直接引用 program-agent-overlay.mjs

```text
24.1　导出 entryOf　row, identityOf=()=>undefined
29.1　导出 visibleChat　entries
33.1　导出 mergeEntries　history, stream
49.1　导出 createAgentDock　{root,scroller=root.parentElement,read,getProfile,identityOf,workReaders,referenceText,historyActions=true,layoutMotion=null,on…
```

## agent-history-page.mjs

`核心/OS/Client/Desktop/ui/agent-history-page.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon · 直接引用 conversation.mjs、program-agent-overlay.mjs

```text
5.1　导出 setupAgentHistoryPage　{read,getProfile,onBack}
```

## agent-view.mjs

`核心/OS/Client/Desktop/ui/agent-view.mjs`

产品与共享层 · 符号清单 · 直接引用 extension.mjs

```text
16.1　导出 setupAgentView　root, {api,doc=root.ownerDocument,role='matrix'}={}
```

## brief-projection.mjs

`核心/OS/Client/Desktop/ui/brief-projection.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 chat-column.mjs、receipt-log.mjs

```text
75.1　导出 createWorkDisclosure　host, entry, readers
82.52　消息链路 group.dispatchEvent　new (win.CustomEvent||CustomEvent)('aieyra:brief-reading',{bubbles:true})
104.1　导出 createBriefDisclosure　text, readers = {}
122.21　消息链路 details.dispatchEvent　new (win.CustomEvent||CustomEvent)('aieyra:brief-reading',{bubbles:true})
```

## chat-attachment-viewer.mjs

`核心/OS/Client/Desktop/ui/chat-attachment-viewer.mjs`

产品与共享层 · 符号清单 · 直接引用 program-agent-overlay.mjs

```text
16.1　导出 setupChatAttachmentViewer　{read,attachItems,onError=()=>{},subscribeVisibility}
```

## chat-column.mjs

`核心/OS/Client/Desktop/ui/chat-column.mjs`

产品与共享层 · 原登记实现 id.chat-column · 直接引用 agent-dock.mjs、companion.mjs、conversation.mjs、groups.mjs、history.mjs 等 13 处

```text
39.1　导出 userTextFormat　value
54.1　导出 renderUserText　text, value
102.1　导出 linkMessagePresentation　message, {history=false}={}
110.1　导出 linkMessageGeneration　message, actor
118.1　导出 linkMessageAuthor　link, message
126.1　导出 chatRounds　messages=[], pending=[], {limit=10,greeting=null,commentary=null,talk=[],pairedTurns=null}={}
173.1　导出 setArtifactError　chip, message=''
183.1　导出 artifactChips　list
193.22　消息链路 document.dispatchEvent　new CustomEvent('eyra-artifact',{detail:{path:a.path,action,chip}})
202.1　导出 chatAvatar　src, name, kind
214.1　导出 paintModelBoundary　node, value, target
226.1　导出 setupChatColumn　root, {getProfile,referenceText,compact=false,workReaders={},autoExpand=true,attachmentCards=null}
324.7　消息链路 node.dispatchEvent　new CustomEvent('aieyra:chat-retry',{bubbles:true,detail})
359.20　消息链路 document.dispatchEvent　new CustomEvent('os-member-card',{detail:member.id})
```

## chat-history-layout.mjs

`核心/OS/Client/Desktop/ui/chat-history-layout.mjs`

产品与共享层 · 符号清单 · 直接引用 chat-column.mjs

```text
12.1　导出 archiveCutoff
35.1　导出 createArchiveLayout　root
```

## chat-layout-schema.mjs

`核心/OS/Client/Desktop/ui/chat-layout-schema.mjs`

产品与共享层 · 符号清单 · 直接引用 eyra-presence.cjs、profile.cjs、program-wallpaper.cjs、self-settings.cjs、chat-layout.mjs 等 6 处

```text
11.1　导出 default
22.1　导出 SIDEBAR_CHAT_LAYOUT
```

## chat-layout.mjs

`核心/OS/Client/Desktop/ui/chat-layout.mjs`

产品与共享层 · 原登记消费 ctrl.range · 直接引用 companion.mjs、conversation.mjs、folded-surface.mjs、groups.mjs、layered-chat.mjs 等 15 处

```text
18.1　导出 SIDEBAR_CHAT_LAYOUT
19.1　导出 CHAT_LAYOUT
22.1　导出 snapValue　f, raw
27.1　导出 normalizeChatLayout　value={}, fields=CHAT_LAYOUT
44.1　导出 readViewportScale　root=globalThis.document?.body
55.1　导出 readViewportWidth　root=globalThis.document?.body
61.1　导出 chatMargins　width, viewportWidth, position=50
73.1　导出 applyChatLayout　style, value, scale=readViewportScale(), viewportWidth=readViewportWidth(), fields=CHAT_LAYOUT
107.1　导出 normalizeSidebarChatLayout
108.1　导出 applySidebarChatLayout　style, value, width
123.1　导出 bindChatBottomRoom　doc=globalThis.document
211.1　导出 shownValue
214.1　导出 slider　doc, f, value, onInput
233.1　导出 contactChatLayout　profile
242.1　导出 bindChatSurface　root, getProfile
```

## chat-material.mjs

`核心/OS/Client/Desktop/ui/chat-material.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs、conversation.mjs、program-agent-overlay.mjs

```text
5.1　导出 chatMaterial　profile, override
21.1　导出 mountChatMaterial　doc, veil, call
```

## chat-reading.mjs

`核心/OS/Client/Desktop/ui/chat-reading.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 agent-dock.mjs、companion.mjs、conversation.mjs、groups.mjs、program-agent-overlay.mjs 等 6 处

```text
18.1　导出 createChatReadingIntent　{following=true,now=()=>performance.now(),grace=800}={}
64.1　导出 createChatLayoutMotion　root, {live=()=>null,liveRuns=new Map(),persistentLive=false,following=()=>true,onSettled=()=>{},returnToTail,onUnread}={}
258.1　导出 captureChatReading　root
283.1　导出 serializeChatReading　anchor
284.1　导出 restoreChatReading　root, anchor
```

## chat-status.mjs

`核心/OS/Client/Desktop/ui/chat-status.mjs`

产品与共享层 · 原登记消费 fb.immune-notices · 直接引用 chat-column.mjs、companion.mjs、conversation.mjs、partner-chat.mjs、program-agent-surface.mjs 等 6 处

```text
13.1　导出 problemStatus
18.1　导出 chatFailureEntry　agent, scope, identity
29.1　导出 statusLine　value
34.1　导出 chatStatus　{state='idle',phase='',label='',caption='',activities=[],active}={}
```

## chat-viewport.mjs

`核心/OS/Client/Desktop/ui/chat-viewport.mjs`

产品与共享层 · 符号清单 · 直接引用 chat-reading.mjs

```text
4.1　导出 createChatViewport　root, {following,remember,restore,stop,liveRuns,returnToTail,onUnread,onSuspend}
134.4　消息链路 root.dispatchEvent　new win.CustomEvent('aieyra:brief-reading',{bubbles:true,detail:{selection:true}})
```

## composer-keyboard.mjs

`核心/OS/Client/Desktop/ui/composer-keyboard.mjs`

产品与共享层 · 符号清单 · 直接引用 conversation.mjs、folded-overlay.mjs、app.mjs

```text
11.1　导出 setupComposerKeys　input, {send,onInput,isComposing=()=>false,doc=input.ownerDocument,clock=()=>performance.now()}={}
48.1　导出 setupComposerHistory　input, {entries,isComposing=()=>false,onChange=()=>{}}
50.105　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
```

## composer-mention.mjs

`核心/OS/Client/Desktop/ui/composer-mention.mjs`

产品与共享层 · 原登记消费 token.motion、motion.hover-glide · 直接引用 app.mjs

```text
15.1　导出 mentionToken　a, list
22.1　导出 setupComposerMention　input, {attachments,thumbnail=()=>null,doc=document}
69.10　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
```

## composer-menu.mjs

`核心/OS/Client/Desktop/ui/composer-menu.mjs`

产品与共享层 · 符号清单 · 直接引用 attachments.mjs、folded-overlay.mjs

```text
19.1　导出 bindComposerMenu　doc, actions, {onToggle}={}
```

## composer-surface.mjs

`核心/OS/Client/Desktop/ui/composer-surface.mjs`

产品与共享层 · 原登记实现 ctrl.composer · 直接引用 companion.mjs、conversation.mjs、folded-overlay.mjs、program-agent-overlay.mjs、app.mjs 等 6 处

```text
17.1　导出 mountComposer　doc=document
26.1　导出 composerLayout　doc=document, {viewportHeight=doc.defaultView.innerHeight,folded=doc.body.dataset.form==='folded'}={}
```

## conversation-pages.mjs

`核心/OS/Client/Desktop/ui/conversation-pages.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs

```text
12.1　导出 recentHomeTurns　entries
```

## conversation-surface.mjs

`核心/OS/Client/Desktop/ui/conversation-surface.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
16.1　导出 setupConversationSurface　api, navigation, {doc=document,title=()=> '智能体',onError=()=>{}}={}
```

## conversation.mjs

`核心/OS/Client/Desktop/ui/conversation.mjs`

产品与共享层 · 原登记消费 id.role-ring、id.empty-chat、fb.inline-feedback、ctrl.soft-scroll、box.choice-popover、motion.edge-trim、ctrl.composer、ctrl.paste-chip、id.chat-column、box.ask-user、ui.chat-stream

```text
177.195　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
```

## eyra-float.mjs

`核心/OS/Client/Desktop/ui/eyra-float.mjs`

产品与共享层 · 符号清单 · 直接引用 desktop-shell.mjs

```text
15.1　导出 eyraLayout　{width,height,center,lift=0}
33.1　导出 setupEyraFloat　{screen,body,storage=globalThis.sessionStorage,win=globalThis.window}
```

## eyra-instrument.mjs

`核心/OS/Client/Desktop/ui/eyra-instrument.mjs`

产品与共享层 · 符号清单 · 直接引用 eyra-presence.mjs、folded-overlay.mjs、folded-surface.mjs、app.mjs

```text
18.1　导出 mountRoleInstrument　node, role, doc=document
23.1　导出 mountEyraInstrument　doc=document
24.1　导出 instrumentFrame　doc=document
28.1　导出 paintInstrument　value, doc=document
```

## eyra-presence-geometry.mjs

`核心/OS/Client/Desktop/ui/eyra-presence-geometry.mjs`

产品与共享层 · 符号清单 · 直接引用 eyra-presence.cjs、folded-surface.mjs、html-document.mjs

```text
13.1　导出 presenceRingSize　height, preferred=avatar.value
```

## eyra-state.mjs

`核心/OS/Client/Desktop/ui/eyra-state.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs、desktop-shell.mjs、folded-overlay.mjs、layered-chat.mjs、voice-rotation.mjs

```text
16.1　导出 latestParagraph　value, limit=520
22.1　导出 roleLive　snapshot, name='matrix'
29.1　导出 RoleState
132.1　导出 EyraState
139.1　导出 bindEyraGesture　node, {input,history,previewInput,drag=null,ignoreClick,accept=()=>true,delay=260,threshold=6}, win=window
```

## folded-identity.mjs

`核心/OS/Client/Desktop/ui/folded-identity.mjs`

产品与共享层 · 符号清单 · 直接引用 layered-chat.mjs、artist.mjs

```text
6.1　导出 createFoldedIdentity　doc, identity, {containerClass='chat-layer-mini',liveRing=false}={}
```

## folded-surface.mjs

`核心/OS/Client/Desktop/ui/folded-surface.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
26.1　导出 matrixStopKey
27.1　导出 setupFoldedSurface　api, {navigation,companion,decisions,programs,snapshot,toggle,history,send,resend,stop,escape,attachments,attach,home,team,onError}, doc=document
48.34　消息链路 doc.dispatchEvent　new CustomEvent('os-member-card',{detail:value.text})
62.38　消息链路 $('message').dispatchEvent　new Event('input',{bubbles:true})
167.159　消息链路 doc.dispatchEvent　new CustomEvent('workspace-overlay-bounds',{detail:editorOverlay})
```

## history-groups.mjs

`核心/OS/Client/Desktop/ui/history-groups.mjs`

产品与共享层 · 符号清单 · 直接引用 history-search.mjs、history.mjs

```text
13.1　导出 historySpeaker　row, previous='matrix'
20.1　导出 historyGroups　rows
```

## history-pages.mjs

`核心/OS/Client/Desktop/ui/history-pages.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button、ctrl.pagination、ctrl.control-icon · 直接引用 history.mjs

```text
15.1　导出 HistoryPages
59.1　导出 historyNavigation　doc, select
```

## history-search.mjs

`核心/OS/Client/Desktop/ui/history-search.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button、id.role-ring · 直接引用 history.mjs

```text
19.1　导出 matchingAuthors　profile, query
25.1　导出 highlight　node, text, query, {maxLength=400,maxMarks=32}={}
46.1　导出 createHistorySearch　{fetch,scope,getProfile=()=>({}),locate,onActive=()=>{},onPage=()=>{}}
```

## history-selection.mjs

`核心/OS/Client/Desktop/ui/history-selection.mjs`

产品与共享层 · 原登记消费 box.dialog · 直接引用 history.mjs

```text
18.1　导出 paintHistoryMarks　root, row
41.1　导出 historySelection　list, {api,rowFor,scope,refresh,fail}
```

## history.mjs

`核心/OS/Client/Desktop/ui/history.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring · 直接引用 agent-history-page.mjs、app.mjs

```text
39.1　导出 setupHistory　api, check, notice, openDocument, getProfile=()=>({})
```

## layered-chat.mjs

`核心/OS/Client/Desktop/ui/layered-chat.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon、id.role-ring · 直接引用 map.mjs、companion.mjs、conversation.mjs、folded-surface.mjs、program-agent-overlay.mjs 等 7 处

```text
22.1　导出 chatLayerPreferences　call
31.1　导出 compactWorkRows　messages, generation
42.1　导出 compactLiveRows　messages, generation
50.1　导出 ChatLayerState
74.1　导出 chatLayerBounds　geometry
77.1　导出 chatLayerMovePosition　geometry, dx, dy
85.1　导出 chatCompactTextMetrics　style
93.1　导出 chatCompactToolLineMetrics　style={}
100.1　导出 chatCompactPlacement　geometry
114.1　导出 chatMiniPosition　{anchor,flipped,room}, bounds
120.1　导出 chatBriefPreviewHeight　style, count
131.1　导出 setupChatLayer　{nodes,doc=document,container=doc.body,onChange=()=>{},onSettled=()=>{},onBeforeOpen=()=>{},onMove,onHistory,portraitRoot,initi…
386.38　消息链路 doc.dispatchEvent　new win.Event('workspace-portrait-settled')
```

## thought-view.mjs

`核心/OS/Client/Desktop/ui/thought-view.mjs`

产品与共享层 · 原登记实现 id.thought-view · 直接引用 library-preview.mjs、chat-column.mjs、companion.mjs、folded-overlay.mjs、work-transcript.mjs 等 7 处

```text
12.1　导出 thoughtSections
12.1　导出 thoughtFrame
12.1　导出 clean
15.1　导出 createThoughtView　options={}
```

## turn-scope.mjs

`核心/OS/Client/Desktop/ui/turn-scope.mjs`

产品与共享层 · 符号清单 · 直接引用 chat-column.mjs、companion.mjs、conversation.mjs、eyra-state.mjs、home-work-turn.mjs

```text
13.1　导出 isAskReplyMessage
14.1　导出 turnInputs　messages=[], role={}
18.1　导出 turnInput　messages=[], role={}
25.1　导出 messageInTurn　message, role, messages=[]
38.1　导出 liveInTurn　live, role
44.1　导出 trailingInputs　messages=[], pending=[], role={}, turnID=''
49.1　导出 orderTurnReplies　rows
63.1　导出 timeOf　value
64.1　导出 carryTimes　rows
65.1　导出 mergeTimed　ordered, extra=[]
```
