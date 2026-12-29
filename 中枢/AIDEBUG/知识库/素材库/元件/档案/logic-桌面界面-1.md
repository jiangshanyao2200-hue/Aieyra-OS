# 功能 · 桌面界面

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## activity.mjs

`核心/OS/Client/Desktop/ui/activity.mjs`

产品与共享层 · 符号清单 · 直接引用 brief-projection.mjs、chat-status.mjs、companion.mjs、current-work.mjs、groups.mjs 等 16 处

```text
16.1　导出 activityData
16.1　导出 planData
19.1　导出 isInternalId
46.1　导出 actionName　tool, action
47.1　导出 activityToolName　tool
48.1　导出 activityBrief　item
64.1　导出 activityLabel　item
129.1　导出 activityFacts　item
227.1　导出 activityOutcome　item
247.1　导出 activityDetails　item
```

## app-pages.mjs

`核心/OS/Client/Desktop/ui/app-pages.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs、module-container.mjs

```text
16.1　导出 APP_PAGES
17.1　导出 setupAppPages　api, navigation, {onError=()=>{},doc=document}={}
```

## app-shell.mjs

`核心/OS/Client/Desktop/ui/app-shell.mjs`

产品与共享层 · 原登记消费 fb.inline-feedback

```text
16.1　导出 app
18.1　导出 bindAppServices　value
19.1　导出 $
20.1　导出 call　payload
20.38　消息链路 app.invoke　payload
22.1　导出 say　text, error=false
35.1　导出 setupShell
39.7　消息链路 app.invoke　{scope:'theme'}
42.1　导出 el　tag, className, text
43.1　导出 icon　paths
45.1　导出 orb　label, paths, onClick
49.1　导出 setupRail　root, items, pick
```

## app.mjs

`核心/OS/Client/Desktop/ui/app.mjs`

产品与共享层 · 符号清单 · 直接引用 entry.mjs

```text
13.1　导出 mountWorkspace　api, initialRead, {doc=document,load=imports}={}
```

## ask-user.mjs

`核心/OS/Client/Desktop/ui/ask-user.mjs`

产品与共享层 · 原登记实现 box.ask-user · 直接引用 conversation.mjs、folded-overlay.mjs、program-agent-surface.mjs、app.mjs

```text
18.1　导出 decisionRequests　snapshot
28.1　导出 createDecisionPanel　parent, {doc=parent.ownerDocument,onAction=()=>{},modal=true}={}
194.1　导出 createDecisionSession　api, {check,onError=()=>{},onReply,openChat=()=>{},openInput=()=>{},getEditor,setEditor,readText,isComposing=()=>false,beforeEditor=…
368.1　导出 setupAskUser　api, {check,onError,onReply,openChat=()=>{},openInput=()=>{},getEditor,setEditor,readText,isComposing=()=>false,onChange=()=>{},away…
399.1　导出 setupPendingSupplements　api, {check,onError,onChange}
```

## attachments.mjs

`核心/OS/Client/Desktop/ui/attachments.mjs`

产品与共享层 · 原登记消费 box.dialog · 直接引用 agent-dock.mjs、chat-attachment-viewer.mjs、companion.mjs、conversation.mjs、folded-overlay.mjs 等 10 处

```text
17.1　导出 previewWebReference　a, {onClose=()=>{},locate=async()=>({ok:false,error:'来源浏览器当前不可用'})}={}
38.1　导出 validateAttachments　entries
61.1　导出 renderAttachmentList　list, entries, onRemove, {preview,thumbnail,media=true}={}
79.1　导出 setupAttachments　list, button, {choose,album,compact,role,stagePaths,stageBytes,stageFileBytes,preview,thumbnail,onChange,onError,onSettled,onIdle}
211.1　导出 createAttachmentCards　entries
220.41　消息链路 document.dispatchEvent　new CustomEvent(event,{detail:{attachment:a,attachments:entries}})
228.1　导出 setupAttachmentIntake　input, {api,attachments,paste,open,onError}
```

## background.mjs

`核心/OS/Client/Desktop/ui/background.mjs`

产品与共享层 · 符号清单 · 直接引用 profile-media.mjs、window-theme.mjs

```text
24.1　导出 cssUrlValue　raw
32.1　导出 paintBackground　body, profile={}
43.1　导出 paintChannels　body, amount, mask, bg=body.classList.contains('has-space-background')
```

## browser.mjs

`核心/OS/Client/Desktop/ui/browser.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
20.1　导出 setupBrowser　api, navigation, doc=document, task=()=>undefined
```

## canvas-handoff.mjs

`核心/OS/Client/Desktop/ui/canvas-handoff.mjs`

产品与共享层 · 符号清单 · 直接引用 canvas-window.mjs、app.mjs

```text
3.1　导出 bindCanvasHandoff　api, {workspace,saveCode,resumeCode,onError=()=>{}}
```

## canvas-mentions.mjs

`核心/OS/Client/Desktop/ui/canvas-mentions.mjs`

产品与共享层 · 符号清单 · 直接引用 program-agent-overlay.mjs

```text
6.1　导出 bindCanvasMentions　{input,button,picker,frame,read,select,onLayout,onError}
39.50　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
106.1　导出 canvasTranscript　value, projectId, reveal
```

## canvas-window.mjs

`核心/OS/Client/Desktop/ui/canvas-window.mjs`

产品与共享层 · 符号清单 · 直接引用 entry.mjs

```text
7.1　导出 mountCanvasWindow　kind, api, canvas, doc=document
19.17　消息链路 doc.dispatchEvent　new win.Event('os-theme-change')
40.4　消息链路 doc.dispatchEvent　new win.CustomEvent(type,{detail})
49.3　消息链路 doc.dispatchEvent　new win.Event('workspace-view-change')
```

## code-operation.mjs

`核心/OS/Client/Desktop/ui/code-operation.mjs`

产品与共享层 · 符号清单 · 直接引用 program-agent-surface.mjs、activity-flow.mjs

```text
18.1　导出 codeOperation　op
```

## companion.mjs

`核心/OS/Client/Desktop/ui/companion.mjs`

产品与共享层 · 原登记消费 token.motion、ctrl.round-icon、id.thought-view、fb.immune-notices、fb.toast、ctrl.composer、ctrl.paste-chip、id.chat-column、box.ask-user、ctrl.pty-pill、ui.chat-stream · 直接引用 app.mjs

```text
48.1　导出 replyPreview
49.1　导出 isolatedHTML
119.1　导出 createHomeChatProjector
502.1　导出 setupCompanion　api, check, {openSettings,openHistory,navigation,onFlow,beforeLayout,dailyConversation}
514.7　消息链路 document.dispatchEvent　new CustomEvent('workspace-chat-layer-change',{detail:{open}})
617.179　消息链路 document.dispatchEvent　new CustomEvent('workspace-chat-layout-settled')
```

## connection.mjs

`核心/OS/Client/Desktop/ui/connection.mjs`

产品与共享层 · 原登记消费 ctrl.switch、ctrl.range、fb.inline-feedback、fb.save-result、fb.busy-control · 直接引用 settings-controller.mjs

```text
20.1　导出 saveWithFeedback　button, save
59.1　导出 setupConnection　api, check, onSaved
```

## copy-gesture.mjs

`核心/OS/Client/Desktop/ui/copy-gesture.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 conversation.mjs、history-selection.mjs、app.mjs、character-editor.mjs、image-library.mjs 等 6 处

```text
23.1　导出 bling　node
30.1　导出 bindDoubleClickCopy　doc, {copy}
42.1　导出 clipboardWriter　api
```

## current-work.mjs

`核心/OS/Client/Desktop/ui/current-work.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 chat-column.mjs、companion.mjs、conversation.mjs、program-agent-overlay.mjs、work-transcript.mjs

```text
8.1　导出 workingConversation　journal
28.1　导出 inlineWorkNotes　journal, displayed
39.1　导出 paintWorkLines　host, groups
69.1　导出 setupWorkDocuments　host, openReport, {showPlan=true}={}
110.1　导出 delegatedMember　items, parent
```

## daily-conversation.mjs

`核心/OS/Client/Desktop/ui/daily-conversation.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
6.1　导出 createDailyConversation　win, monitor
```

## terminal-view.mjs

`核心/OS/Client/Desktop/ui/desktop/terminal-view.mjs`

产品与共享层 · 符号清单 · 直接引用 brief-projection.mjs、operation-terminal.mjs、stage.mjs、work-surface.mjs

```text
13.1　导出 TerminalTranscript
13.1　导出 checkTerminalPage
15.1　导出 createTerminalView　options={}
```

## desktop-shell.mjs

`核心/OS/Client/Desktop/ui/desktop-shell.mjs`

产品与共享层 · 原登记消费 ui.chat-stream · 直接引用 app.mjs

```text
62.1　导出 eyraForm
67.1　导出 bindDockReveal　doc
115.1　导出 setupDesktopShell　navigation, {openHome,openEyra,toggleChat,collapseEyra,onDesktopMode,desktopMode,onSessionFocus,openInput,closeInput,restoreInput,openHisto…, doc=document
154.19　消息链路 doc.dispatchEvent　new win.CustomEvent('workspace-form-before-change',{detail:{from:oldForm,to:nextForm}})
175.7　消息链路 doc.dispatchEvent　new win.CustomEvent('workspace-form-settle',{detail:{form:nextForm}})
```

## document-template.mjs

`核心/OS/Client/Desktop/ui/document-template.mjs`

产品与共享层 · 符号清单 · 直接引用 reports.mjs

```text
12.1　导出 REPORT_FORMATS
13.1　导出 REPORT_FORMAT
14.1　导出 REPORT_MAX_BYTES
19.1　导出 reportByteLength　value
24.1　导出 normalizeReportFormat　value
30.1　导出 isReportFormat　value
36.1　导出 validateReportPayload　payload={}
60.1　导出 editableHTML　title, textContent
68.1　导出 reportHTML
```

## draft-persistence.mjs

`核心/OS/Client/Desktop/ui/draft-persistence.mjs`

产品与共享层 · 符号清单 · 直接引用 conversation.mjs、app.mjs

```text
12.1　导出 createDraftPersistence　save, {onError=()=>{},delay=250}={}
```

## embedded-pages.mjs

`核心/OS/Client/Desktop/ui/embedded-pages.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
11.1　导出 setupEmbeddedPages　api, navigation, {desktop,openLink,openBrowser,openSettings,openContacts,openIris,openCode,openWorkspace,apps,onError}, doc=document
```

## esc-stop.mjs

`核心/OS/Client/Desktop/ui/esc-stop.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
15.1　导出 ESC_STOP_HOLD
16.1　导出 bindEscStop　{doc=document,stop,token=()=>'',blocked=()=>false,hold=ESC_STOP_HOLD}={}
```

## exit-ask.mjs

`核心/OS/Client/Desktop/ui/exit-ask.mjs`

产品与共享层 · 符号清单 · 直接引用 module-container.mjs、app.mjs

```text
12.1　导出 setupExitAsk　api, doc=document
17.20　消息链路 doc.dispatchEvent　new (doc.defaultView?.Event||Event)('workspace-view-change')
```

## experience.mjs

`核心/OS/Client/Desktop/ui/experience.mjs`

产品与共享层 · 符号清单 · 直接引用 views.mjs

```text
14.1　导出 GreetingPresentation
24.1　导出 StartupGate
40.1　导出 recentChatMessages　messages=[], pending=[], limit=50
56.1　导出 ConversationView
78.1　导出 currentMessages　messages, floor, limit=1
89.1　导出 workingBody　messages, live, generation
95.1　导出 reasoningDuration　entry
104.1　导出 workGroups　messages, live, generation, items=[]
123.1　导出 workHistory　messages, live, generation, items=[]
127.1　导出 currentToolGroup　messages, live, generation, items=[]
131.1　导出 terminalSummary　item
```

## failure-notice.mjs

`核心/OS/Client/Desktop/ui/failure-notice.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs、reports.mjs、app.mjs

```text
12.1　导出 failureNoticeKey　snapshot, text, roleName='matrix'
18.1　导出 failureNoticeID　key, cryptoAPI=globalThis.crypto
25.1　导出 createReadFailureTracker　source, newID=()=>globalThis.crypto.randomUUID()
38.1　导出 NOTICE_MAX_BYTES
39.1　导出 summarizeNoticeText　value, detailSource='本次操作的完整错误提示（双击可复制）'
49.1　导出 isPermanentNoticeError　error
```

## feedback.mjs

`核心/OS/Client/Desktop/ui/feedback.mjs`

产品与共享层 · 原登记实现 fb.inline-feedback · 直接引用 library-preview.mjs、account.mjs、app-shell.mjs、browser.mjs、connection.mjs 等 16 处

```text
13.1　导出 reportSystemError　value, status
23.1　导出 feedbackSummary　value
34.1　导出 feedbackContent　value, {summary=feedbackSummary(value),label='查看详情'}={}
45.1　导出 setFeedback　node, value
54.1　导出 captionClearance　height, rect
58.1　导出 followComposer　node, doc=node.ownerDocument
```

## glass-color.mjs

`核心/OS/Client/Desktop/ui/glass-color.mjs`

产品与共享层 · 原登记实现 ctrl.color-picker · 直接引用 library-preview.mjs、look.mjs

```text
16.1　导出 validHex
18.1　导出 colorField　doc, {value,label,onChange,dropdown=false,disabled=false}
```

## glass-select.mjs

`核心/OS/Client/Desktop/ui/glass-select.mjs`

产品与共享层 · 原登记实现 ctrl.glass-select · 直接引用 library-preview.mjs、contacts.mjs、app.mjs、computer.mjs、settings-controller.mjs

```text
133.18　消息链路 select.dispatchEvent　new Event('input', { bubbles: true })
133.79　消息链路 select.dispatchEvent　new Event('change', { bubbles: true })
292.1　导出 setupGlassSelects　root
```

## glide.mjs

`核心/OS/Client/Desktop/ui/glide.mjs`

产品与共享层 · 原登记实现 motion.hover-glide · 直接引用 library-preview.mjs、composer-mention.mjs、groups.mjs、image-gallery.mjs、contacts.mjs

```text
15.1　导出 hoverGlide　container, selector, {doc=container.ownerDocument,cls=''}={}
```

## health-model.mjs

`核心/OS/Client/Desktop/ui/health-model.mjs`

产品与共享层 · 符号清单 · 直接引用 agent-handoff.mjs、daily-evidence.mjs、health-replay.mjs、hub.mjs、insights.mjs 等 12 处

```text
8.1　导出 healthSampleAge
21.1　导出 monitoredNode
22.1　导出 viewNode　body
48.1　导出 measures
57.1　导出 maxHealthRows
61.1　导出 switchDetail　total, detail
97.1　导出 detect　s, kind, value
133.1　导出 observe　s, kind, x, at
265.1　导出 createHealthMonitor　win, {outcomeSince,scope}={}
```

## home-team.mjs

`核心/OS/Client/Desktop/ui/home-team.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
3.1　导出 createHomeTeam　{api,snapshot,profile,changed,check,active,fail,avatar}
```

## home-work-turn.mjs

`核心/OS/Client/Desktop/ui/home-work-turn.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs

```text
5.1　导出 homeTurnOperations　items, turn, role, messages
11.1　导出 createHomeExecutionGate
33.1　导出 homeThinkingSeconds　live, now
```

## html-document.mjs

`核心/OS/Client/Desktop/ui/html-document.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs、extension.mjs、report-surface.mjs、reports.mjs

```text
13.1　导出 reportAppearance　doc=globalThis.document
20.1　导出 refreshHTMLAppearance　frameDocument, source=globalThis.document
24.1　导出 isolatedHTML　text, bottomRoom=24, leftRoom=24
```

## hub-window.mjs

`核心/OS/Client/Desktop/ui/hub-window.mjs`

产品与共享层 · 符号清单

```text
21.5　消息链路 document.dispatchEvent　new Event('workspace-view-change')
36.3　消息链路 document.dispatchEvent　new CustomEvent('hub-overlay-bounds', { detail })
```

## image-gallery.mjs

`核心/OS/Client/Desktop/ui/image-gallery.mjs`

产品与共享层 · 原登记消费 token.motion、motion.hover-glide · 直接引用 app.mjs

```text
24.1　导出 parseDraggedImageIds　raw
35.1　导出 setupImageGallery　api, {navigation,attachments,openInput,onError}
```

## image-viewer.mjs

`核心/OS/Client/Desktop/ui/image-viewer.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon · 直接引用 chat-attachment-viewer.mjs、conversation.mjs、image-gallery.mjs

```text
12.1　导出 setupImageViewer　{call,attachItems,editImage,reveal,beforeOpen,onError}
```

## live-presentation.mjs

`核心/OS/Client/Desktop/ui/live-presentation.mjs`

产品与共享层 · 符号清单 · 直接引用 window-theme.mjs、look.mjs

```text
4.1　导出 watchPresentation　url, apply
```

## markdown.mjs

`核心/OS/Client/Desktop/ui/markdown.mjs`

产品与共享层 · 符号清单 · 直接引用 agent-dock.mjs、agent-view.mjs、chat-column.mjs、companion.mjs、extension.mjs 等 15 处

```text
11.1　导出 safeLink
11.1　导出 renderMarkdown
11.1　导出 chatMessages
```

## media-options.mjs

`核心/OS/Client/Desktop/ui/media-options.mjs`

产品与共享层 · 原登记消费 box.menu、box.choice-popover · 直接引用 profile-media.mjs、contacts.mjs

```text
11.1　导出 ROTATION_PRESETS
14.1　导出 mediaMenu　anchor, {theme,random,custom,remove,value=()=>({}),error=()=>{}}
55.1　导出 rotationControl　host, {value,change}
```

## motion.mjs

`核心/OS/Client/Desktop/ui/motion.mjs`

产品与共享层 · 原登记实现 token.motion · 直接引用 library-preview.mjs、motion-samples.mjs、app-shell.mjs、ask-user.mjs、brief-projection.mjs 等 49 处

```text
12.1　导出 MOTION
16.1　导出 motionAllowed　value=globalThis.document
21.1　导出 motionDuration　value, kind='enter'
25.1　导出 setupMotion　doc=globalThis.document
50.1　导出 observeMotion　doc, listener
53.1　导出 bindSurfaceVisibility　api, doc=globalThis.document
59.1　导出 cancelMotion　node, key
61.1　导出 animateUI　node, keyframes, {kind='enter',key='motion',...options}={}
86.1　导出 setNavigationLabel　node, label
96.1　导出 moveWorkspace　doc, mutate
```

## navigation.mjs

`核心/OS/Client/Desktop/ui/navigation.mjs`

产品与共享层 · 原登记消费 box.session-return · 直接引用 module-container.mjs、contacts-module.mjs、app.mjs

```text
14.1　导出 setupNavigation　doc=document
20.23　消息链路 doc.dispatchEvent　new CustomEvent('workspace-eyra-layer',{detail:{open}})
24.21　消息链路 doc.dispatchEvent　new CustomEvent('workspace-view-request')
35.5　消息链路 doc.dispatchEvent　new doc.defaultView.CustomEvent('workspace-modal-change',{detail:{open:modal}})
60.9　消息链路 doc.dispatchEvent　new CustomEvent('workspace-view-change',{detail:{id:current,key}})
83.25　消息链路 doc.dispatchEvent　new CustomEvent('workspace-close-sessions')
89.5　消息链路 doc.dispatchEvent　new CustomEvent('workspace-view-before-change',{detail:{from:current,to:''}})
109.63　消息链路 doc.dispatchEvent　new CustomEvent('workspace-close-sessions')
114.5　消息链路 doc.dispatchEvent　new CustomEvent('workspace-view-before-change',{detail:{from:current,to:id}})
```

## observer-model.mjs

`核心/OS/Client/Desktop/ui/observer-model.mjs`

产品与共享层 · 符号清单 · 直接引用 agent-view.mjs

```text
13.1　导出 observationKey
14.1　导出 observationEntries　snapshot
24.1　导出 extensionCatalog　snapshot, presentation
33.1　导出 projectedPresentation　frame
```

## operation-evidence.mjs

`核心/OS/Client/Desktop/ui/operation-evidence.mjs`

产品与共享层 · 符号清单 · 直接引用 hub.mjs、insights.mjs、situation.mjs、studio.cjs、task-trace.mjs 等 7 处

```text
46.1　导出 safeOperation　row, now=Date.now(), since=0
61.1　导出 safeOperations　rows, now=Date.now(), since=0
66.1　导出 operationFlow　row, now=Date.now(), since=0
83.1　导出 createOperationJournal　now=Date.now
```

## operation-terminal.mjs

`核心/OS/Client/Desktop/ui/operation-terminal.mjs`

产品与共享层 · 符号清单 · 直接引用 brief-projection.mjs、work-surface.mjs

```text
28.1　导出 operationOutput　item
53.1　导出 OperationTranscript
```

## pacing.mjs

`核心/OS/Client/Desktop/ui/pacing.mjs`

产品与共享层 · 符号清单 · 直接引用 folded-overlay.mjs、stage.mjs

```text
11.1　导出 TextPacer
38.1　导出 ThoughtPacer
67.1　导出 PhasePacer
82.1　导出 briefDwell　text, backlog=0
86.1　导出 BriefPacer
```

## partner-chat.mjs

`核心/OS/Client/Desktop/ui/partner-chat.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs、home-team.mjs、program-agent-surface.mjs

```text
6.1　导出 isWorking
10.1　导出 PARTNER_PAIRS
18.1　导出 surfaceContact　program, contacts, bound
27.1　导出 partnerFrame　primary, name, member
32.1　导出 loadPartner　call, program, scope, previous, profile={}, avatar=()=>'', create=true
62.1　导出 stampRuns　rows, actor
82.1　导出 pendingHomeReceipt　actor, rows, pairedTurns, runs, ids
95.1　导出 mergePartner　primary, partner
118.1　导出 validateStop　frame, raw
131.1　导出 partnerRouteNotice　entry
135.1　导出 dispatchPartners　entry, sendLeader
```

## partner-controls.mjs

`核心/OS/Client/Desktop/ui/partner-controls.mjs`

产品与共享层 · 符号清单 · 直接引用 folded-overlay.mjs、app.mjs

```text
2.1　导出 setupPartnerControls　doc, action
```

## paste-blocks.mjs

`核心/OS/Client/Desktop/ui/paste-blocks.mjs`

产品与共享层 · 原登记实现 ctrl.paste-chip · 直接引用 send-queue.mjs、app.mjs

```text
11.1　导出 MESSAGE_BYTES
12.1　导出 messageBytes
15.1　导出 pasteEditorText　source, value
25.1　导出 PasteDraft
112.1　导出 setupPasteBlocks　input, {onChange,onError}
```

## plan-view.mjs

`核心/OS/Client/Desktop/ui/plan-view.mjs`

产品与共享层 · 符号清单 · 直接引用 current-work.mjs、extension.mjs、tool-digest.mjs、work-transcript.mjs

```text
11.1　导出 planModel
11.1　导出 renderPlanPeek
11.1　导出 renderPlanPage
```

## popup-frame.mjs

`核心/OS/Client/Desktop/ui/popup-frame.mjs`

产品与共享层 · 符号清单 · 直接引用 surface-menu.mjs、tooltip-window.mjs

```text
1.1　导出 afterPopupLayout　node, ready
```

## presence.mjs

`核心/OS/Client/Desktop/ui/presence.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 companion.mjs

```text
12.1　导出 TerminalContinuity
25.1　导出 presenceCode
25.1　导出 presenceLabels
25.1　导出 PresenceWait
25.1　导出 signalText
26.1　导出 setupPresence　{presence,signal,brand,status,voice,thought,work}
49.1　导出 planFrame　text, now, reduced=false
```

## preview-card.mjs

`核心/OS/Client/Desktop/ui/preview-card.mjs`

产品与共享层 · 符号清单 · 直接引用 tip-window.cjs、tooltip-window.mjs、tooltip.mjs

```text
11.1　导出 previewCardData　value
20.1　导出 renderPreviewCard　host, value
```

## program-agent-overlay.mjs

`核心/OS/Client/Desktop/ui/program-agent-overlay.mjs`

产品与共享层 · 原登记消费 id.role-ring、id.empty-chat、ui.chat-stream · 直接引用 folded-overlay.mjs

```text
34.1　导出 setupDraftReview　doc, frame, action
123.1　导出 setupProgramOverlay　{frame,action,read}, doc=document
212.258　消息链路 doc.dispatchEvent　new doc.defaultView.CustomEvent('workspace-chat-layout-settled')
391.1　导出 setupProgramWorkOverlay　api, doc=document
```

## program-agent-surface.mjs

`核心/OS/Client/Desktop/ui/program-agent-surface.mjs`

产品与共享层 · 符号清单 · 直接引用 program-agent-window.mjs、session-status.mjs、app.mjs

```text
31.1　导出 programForView　view
41.1　导出 surfaceTextDigest　text
58.1　导出 surfaceMessagesDigest　messages
69.1　导出 surfaceDocumentsDigest　documents
120.1　导出 createCodeActivity
212.1　导出 setupProgramAgentSurface　api, {navigation,profile=()=>({}),epoch=()=>'',sessionFocus=null,canvasEditing=false,programs=[],onError=()=>{}}, doc=document
221.49　消息链路 doc.dispatchEvent　new CustomEvent(selected.program==='workspace'?'code-overlay-bounds':selected.program==='center'?'hub-overlay-bounds':'workspac…
255.20　消息链路 doc.dispatchEvent　new CustomEvent('aieyra:program-agent',{detail:active()?{program:selected.program,project_id:selected.room?.project_id,contact:…
316.3　消息链路 doc.dispatchEvent　new CustomEvent('hub:board-hint',{detail})
345.3　消息链路 doc.dispatchEvent　new CustomEvent('workspace:locate-reference',{detail:pending.detail})
547.6　消息链路 doc.dispatchEvent　new CustomEvent('aieyra-operations-receipt')
707.14　消息链路 doc.dispatchEvent　new CustomEvent('code-activity',{detail})
776.6　消息链路 doc.dispatchEvent　new CustomEvent('code-map-refresh')
```

## program-agent-window.mjs

`核心/OS/Client/Desktop/ui/program-agent-window.mjs`

产品与共享层 · 符号清单 · 直接引用 settings-window.mjs

```text
19.1　导出 setupProgramAgentWindow　api, state, notice, profile
48.4　消息链路 document.dispatchEvent　new CustomEvent(state.kind+'-project-change',{detail:{projectId:id,projectRevision}})
```

## program-icons.mjs

`核心/OS/Client/Desktop/ui/program-icons.mjs`

产品与共享层 · 符号清单 · 直接引用 module-dock.mjs、module-titlebar.mjs、program-agent-surface.mjs、program-agent-window.mjs、surface-menu.mjs 等 11 处

```text
13.1　导出 programIconShapes
35.1　导出 mountProgramIcon　target, program
59.1　导出 paintProgramStatus　target, contact, session
```

## program-image-jobs.mjs

`核心/OS/Client/Desktop/ui/program-image-jobs.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button · 直接引用 program-agent-overlay.mjs

```text
12.1　导出 setupProgramImageJobs　{root,read,onError}, doc=root.ownerDocument
```

## program-menu.mjs

`核心/OS/Client/Desktop/ui/program-menu.mjs`

产品与共享层 · 符号清单

```text
11.1　导出 mountProgramStatus　node
48.1　导出 mountProgramMenu　kind, {controls,actions=[],status=()=>'',statusInPanel=true,sections=window.aieyraProgramSections, localSections=[],statusLines,onErr…
```

## providers-page.mjs

`核心/OS/Client/Desktop/ui/providers-page.mjs`

产品与共享层 · 原登记消费 fb.inline-feedback · 直接引用 connection.mjs

```text
17.1　导出 setupProviders　ctx
```

## receipt-preview.mjs

`核心/OS/Client/Desktop/ui/receipt-preview.mjs`

产品与共享层 · 符号清单 · 直接引用 brief-projection.mjs、work-surface.mjs

```text
9.1　导出 createReceiptPreview　{readReceipt,visible,onChange,requireVersion=true,win=globalThis}
```

## recovered-sends.mjs

`核心/OS/Client/Desktop/ui/recovered-sends.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
14.1　导出 setupRecoveredSends　footer, {entries,onRestore,onDiscard,onCheck,onError}
```

## report-surface.mjs

`核心/OS/Client/Desktop/ui/report-surface.mjs`

产品与共享层 · 原登记消费 ctrl.round-icon、fb.toast · 直接引用 conversation.mjs、program-agent-overlay.mjs

```text
15.1　导出 setupReportSurface　{read}
```

## reports.mjs

`核心/OS/Client/Desktop/ui/reports.mjs`

产品与共享层 · 原登记实现 fb.toast · 直接引用 companion.mjs、report-surface.mjs、app.mjs

```text
28.1　导出 REPORT_FORMATS
28.1　导出 REPORT_FORMAT
28.1　导出 REPORT_MAX_BYTES
28.1　导出 normalizeReportFormat
28.1　导出 reportByteLength
28.1　导出 validateReportPayload
40.1　导出 REPORT_VIEW_STATES
56.1　导出 reportFileName　id, format
60.1　导出 createReportHandle　document, taskId='', view
96.1　导出 latestDeliveredHandles　handles, versions
122.1　导出 reportHandleState　handle, action
136.1　导出 reportReadRequest　handle
143.1　导出 setupReportCircles　openDocument, {onError}={}
226.1　导出 setupReports　api, check, renderHTML, navigation
271.7　消息链路 document.dispatchEvent　new CustomEvent('workspace-report-handles-change',{detail:Object.freeze({scope,task_id:String(snapshot.session_id??''),core_epo…
```

## request-records.mjs

`核心/OS/Client/Desktop/ui/request-records.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button、ctrl.pagination、fb.inline-feedback、ctrl.control-icon · 直接引用 settings-controller.mjs

```text
25.1　导出 requestRow　r, source
64.1　导出 localSummaryHead　s={}, query={}
90.1　导出 setupRequestRecords　api, {doc=document,check}
```

## reveal.mjs

`核心/OS/Client/Desktop/ui/reveal.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
17.1　导出 REVEAL
20.1　导出 inBottomZone　y, {height,composerTop=null,zone=REVEAL.bottomZone,margin=REVEAL.margin}
25.1　导出 setupReveal　{composer,isOpen,open,close,keep,allow=()=>true,doc=document,win=window}
66.1　导出 typingOpens　event, {editable=false,dialogOpen=false,away=false,composerHidden=true}
```

## role-settings.mjs

`核心/OS/Client/Desktop/ui/role-settings.mjs`

产品与共享层 · 符号清单 · 直接引用 settings-controller.mjs

```text
12.1　导出 setupRoleSettings　api, {doc=document}={}
```

## runtime-immune.mjs

`核心/OS/Client/Desktop/ui/runtime-immune.mjs`

产品与共享层 · 原登记实现 token.severity · 直接引用 library-preview.mjs、hub-window.mjs、reports.mjs、system-notices.mjs、app.mjs

```text
14.1　导出 IMMUNE_SEVERITY
24.1　导出 SEVERITY_BY_CODE
155.1　导出 classifyNotice　{title='',text='',error=true,severity='',source=''}={}
200.1　导出 isPureCancellation　reason
210.1　导出 noticeCause　text
219.1　导出 humanizeNotice　input
226.1　导出 createHubTelemetry　{win=window,doc=document,api=null}={}
339.1　导出 setupRuntimeImmune　{win=window,onAlert=()=>{},api=null}={}
396.38　消息链路 telemetry.emit　'os.desktop'
453.3　消息链路 telemetry.emit　'runtime.immune'
454.3　消息链路 telemetry.emit　'runtime.immune'
564.4　消息链路 telemetry.emit　'ui.entry'
565.4　消息链路 telemetry.emit　'runtime.immune'
```

## scroll-edges.mjs

`核心/OS/Client/Desktop/ui/scroll-edges.mjs`

产品与共享层 · 原登记实现 motion.edge-trim · 直接引用 library-preview.mjs、conversation.mjs、prompts.mjs、reports.mjs、settings.mjs 等 7 处

```text
35.1　导出 trimScrollFragments　root
41.1　导出 retainNode　node
42.1　导出 retireNode　node, done=()=>{}
53.1　导出 setupScrollEdges　root=document
```

## send-queue.mjs

`核心/OS/Client/Desktop/ui/send-queue.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
14.1　导出 SendQueue
```

## send-recovery.mjs

`核心/OS/Client/Desktop/ui/send-recovery.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button · 直接引用 app.mjs

```text
15.1　导出 setupSendRecovery　footer, {getQueue,onRetry,onCheck,onChange,onError}
```

## setup-guidance.mjs

`核心/OS/Client/Desktop/ui/setup-guidance.mjs`

产品与共享层 · 符号清单 · 直接引用 eyra-state.mjs

```text
11.1　导出 connectionGuidance　greeting={}, disconnected=false, ready
24.1　导出 initialGuideVisible　snapshot={}, profile={}, flow={}, dismissed=false
```

## shared-draft.mjs

`核心/OS/Client/Desktop/ui/shared-draft.mjs`

产品与共享层 · 符号清单 · 直接引用 program-agent-surface.mjs

```text
36.1　导出 createSharedDraftPersistence　save, {onError=()=>{},onReview=()=>{},delay=250}={}
```

## shell-workspace.mjs

`核心/OS/Client/Desktop/ui/shell-workspace.mjs`

产品与共享层 · 原登记实现 ctrl.pty-pill · 直接引用 companion.mjs、computer.mjs

```text
31.1　导出 clampFloatingPtyGeometry　geom, {width:rawW,height:rawH,titlebarHeight=0}={}
166.1　导出 createPtyController　api, host, { doc=document,onReceipt=()=>{},onError=()=>{}, onTitle=()=>{},onCwd=()=>{},onBlock=()=>{},onOpenLink=null,onKey=null,onEndedKe…
597.1　导出 setupShellWorkspace　root, api, {doc=document,readReceipt,readTerminal,onStateChange=()=>{}}={}
```

## stage-layout.mjs

`核心/OS/Client/Desktop/ui/stage-layout.mjs`

产品与共享层 · 符号清单 · 直接引用 eyra-state.mjs、stage.mjs、work-surface.mjs

```text
14.1　导出 stageCapacity　{width=0,height=0}={}
20.1　导出 stageColumns　count, {columns=1,rows=3}={}
22.1　导出 STAGE_ROOM
23.1　导出 stagePlacement　{width=0,height=800,pushLeft=0,pushRight=0,chatMin=STAGE_ROOM.chat}={}
30.1　导出 stageYields
33.1　导出 OFF_STAGE
34.1　导出 stageActivityVisible
37.1　导出 stageProcessVisible　item, {plan=false}={}
48.1　导出 stageKind　tool=''
```

## stage-tools.mjs

`核心/OS/Client/Desktop/ui/stage-tools.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 stage.mjs

```text
15.1　导出 setupStageTools　{api,doc=document,make,reduced,role:roleName='matrix'}
```

## stage.mjs

`核心/OS/Client/Desktop/ui/stage.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring · 直接引用 agent-view.mjs

```text
31.1　导出 OFF_STAGE
43.1　导出 roleScope
46.1　导出 setupStage　root, {api,doc=document,role='matrix',roles=[role],getProfile=()=>({}),readReceipt,includePlan=roles.length<2}
```

## status.mjs

`核心/OS/Client/Desktop/ui/status.mjs`

产品与共享层 · 符号清单 · 直接引用 update-probe.cjs、desktop-shell.mjs、program-agent-window.mjs、request-records.mjs、session-status.mjs 等 8 处

```text
13.1　导出 projectLive　live = {}, now = Date.now()
20.1　导出 formatTokens
29.1　导出 cacheReporting　usage
36.1　导出 imageReadout　image
45.1　导出 receiptTokens
47.1　导出 usageReadouts　usage, context
91.1　导出 formatContext　context
97.1　导出 usageSummary　roles = []
136.1　导出 workspaceStatus　snapshot, disconnected = false
153.1　导出 ThoughtSampler
```

## subconscious-timeline.mjs

`核心/OS/Client/Desktop/ui/subconscious-timeline.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs

```text
11.1　导出 subconsciousFrame　snapshot
21.1　导出 SubconsciousTimeline
```

## subconscious.mjs

`核心/OS/Client/Desktop/ui/subconscious.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
13.1　导出 SUB_ORB
16.1　导出 pickActivity　view, now=Date.now()
25.1　导出 activityTag　a
37.1　导出 diaryMeta　d
46.1　导出 setupSubconscious　api, {check=r=>r,notice=()=>{},doc=document}={}
```

## system-notices.mjs

`核心/OS/Client/Desktop/ui/system-notices.mjs`

产品与共享层 · 原登记实现 fb.immune-notices · 直接引用 library-preview.mjs、app-shell.mjs、browser.mjs、chat-column.mjs、chat-status.mjs 等 9 处

```text
18.1　导出 redactNoticeText　value
33.1　导出 stripHtmlNotice　value
44.1　导出 noticeFailureText　snapshot, caption
54.1　导出 createNoticeInteraction　node, onChange=()=>{}
98.1　导出 createNoticeCopy　getText, interaction
118.1　导出 setupNoticePreview　{node,text,details,close,bubble,onDetails}
188.1　导出 setupSystemNotices　{load,markRead,dismiss=async()=>false,nativeOpen,onOpen=()=>{}}
```

## task-view.mjs

`核心/OS/Client/Desktop/ui/task-view.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
11.1　导出 TaskView
```

## terminal-host.mjs

`核心/OS/Client/Desktop/ui/terminal-host.mjs`

产品与共享层 · 符号清单 · 直接引用 terminal-view.mjs、shell-workspace.mjs、app-servers.mjs

```text
13.1　导出 openTerminal　term, parent, doc=document
```

## tidy-range.mjs

`核心/OS/Client/Desktop/ui/tidy-range.mjs`

产品与共享层 · 原登记实现 ctrl.range · 直接引用 library-preview.mjs、chat-layout.mjs、connection.mjs、profile-media.mjs

```text
12.1　导出 tidyValue　value, {min=0,max=100}={}
15.1　导出 magneticValue　value, {min=0,max=100,value:recommended}={}
23.1　导出 bindTidyRange　input, options={}
42.23　消息链路 input.dispatchEvent　new Event('input',{bubbles:true})
43.23　消息链路 input.dispatchEvent　new Event('change',{bubbles:true})
```

## tool-digest.mjs

`核心/OS/Client/Desktop/ui/tool-digest.mjs`

产品与共享层 · 符号清单 · 直接引用 brief-projection.mjs、stage.mjs、views.mjs、work-surface.mjs

```text
26.1　导出 middleEllipsis　text, max=72
35.1　导出 foldText　text, {head=10,tail=5,chars=900}={}
46.1　导出 activityDigest　item
63.1　导出 renderDigest　doc, item, {expanded=new Set(),present=bindThemeRenderer}={}
103.57　消息链路 doc.dispatchEvent　new doc.defaultView.CustomEvent('aieyra:open-document',{detail:{id,fail:message=>{button.textContent=message;}}})
112.1　导出 createDigestController　doc, item, {readPage,isCurrent=()=>true,render=renderDigest}={}
```

## typewriter.mjs

`核心/OS/Client/Desktop/ui/typewriter.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 companion.mjs、work-transcript.mjs

```text
12.1　导出 TYPE
31.1　导出 revealStep　{shown,length,done,dt,doneFor=0,text=''}, {lagMs=TYPE.lagMs,finishMs=TYPE.finishMs}={}
42.1　导出 createTypewriter　{render,win=globalThis.window,now=()=>performance.now()}
```

## ui-outcomes.mjs

`核心/OS/Client/Desktop/ui/ui-outcomes.mjs`

产品与共享层 · 符号清单 · 直接引用 agent-handoff.mjs、daily-evidence.mjs、hub.mjs、insights.mjs、map.mjs 等 11 处

```text
19.1　导出 outcomeFailure
20.1　导出 validOutcome
22.1　导出 outcomeAge
31.1　导出 isForegroundOutcome
35.1　导出 conversationSource　doc, event
43.1　导出 safeOutcomes　items, monitored, now
74.1　导出 observeUIOutcomes　win, monitor, viewNode
222.1　导出 routeResult　node, target, doc, waitForSurface=true
234.1　导出 shellGeometry　doc
372.1　导出 observeReceipts　monitor
```

## usage-surface.mjs

`核心/OS/Client/Desktop/ui/usage-surface.mjs`

产品与共享层 · 符号清单 · 直接引用 browser.mjs、conversation-surface.mjs、folded-surface.mjs、module-page.mjs、program-agent-surface.mjs 等 8 处

```text
4.1　导出 surfaceCovered　doc
8.1　导出 setupUsageSurface　viewer, trigger, dismiss
14.3　消息链路 doc.dispatchEvent　new doc.defaultView.CustomEvent('workspace-modal-change',{detail:{open:surfaceCovered(doc)}})
```

## usage-view.mjs

`核心/OS/Client/Desktop/ui/usage-view.mjs`

产品与共享层 · 符号清单 · 直接引用 reports.mjs

```text
19.1　导出 USAGE_RANGES
28.1　导出 roleName
29.1　导出 compact
47.1　导出 requestBars　rows=[], range='run', limit=60
111.1　导出 usageScope
113.1　导出 usageQuery　shown, range
118.1　导出 usageReport　shown={}, ledger=null, range='run'
176.1　导出 usageDetailRow　r={}, timeFmt=clock
205.1　导出 usageTilesModel　u={}, context={}
235.1　导出 paintUsage　root, {summary:u,context,ledger,ledgerError='',notes=[],range='run'}
```

## viewport.mjs

`核心/OS/Client/Desktop/ui/viewport.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
12.1　导出 VIEWPORT
14.1　导出 viewportScale　width, height, base=VIEWPORT
18.1　导出 setupViewportScale　{win=window,base=VIEWPORT,root=null,apply=null}={}
27.44　消息链路 win.dispatchEvent　new Event('os-scale')
```

## views.mjs

`核心/OS/Client/Desktop/ui/views.mjs`

产品与共享层 · 原登记消费 motion.edge-trim · 直接引用 browser.mjs、chat-column.mjs、companion.mjs、feedback.mjs、history-search.mjs 等 11 处

```text
19.1　导出 el　tag, text, className
25.1　导出 dataOf　item
92.1　导出 toolView　item, { compact = false } = {}
266.1　导出 updateLiveText　root, text
277.1　导出 clearTerminal　root
283.1　导出 renderTerminal　root, items, key, active, {loadDetail,readingItems=items,onChange,capacity=innerHeight<620?2:3,selectedKey='',selectedKeys=[],continuous=false,onSelectio…
446.1　导出 renderScene　root, kind, items, onInspect
477.1　导出 messageView　message
```

## voice-rotation.mjs

`核心/OS/Client/Desktop/ui/voice-rotation.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs、folded-overlay.mjs

```text
17.1　导出 VOICE_DWELL
19.1　导出 helperState　live={}, running=null
20.1　导出 helperView　{active,phase='',thought='',body='',newBody=false,label=''}
26.1　导出 workingVoices　snapshot, flows={}
34.1　导出 VoiceRotation
47.1　导出 paintVoiceTabs　root, voices, current, {pinned='',onPick,doc=document}
```

## wallpaper-motion.mjs

`核心/OS/Client/Desktop/ui/wallpaper-motion.mjs`

产品与共享层 · 符号清单 · 直接引用 companion.mjs

```text
7.1　导出 frameOpacity
8.1　导出 motionPolicy　random=Math.random
23.1　导出 letterbox　pixels, width, height
56.1　导出 playOnce　doc, payload, onStarted, done, onOverload
136.1　导出 setupWallpaperMotion　api, doc=document, {random=Math.random,now=Date.now,play=playOnce}={}
```

## window-theme.mjs

`核心/OS/Client/Desktop/ui/window-theme.mjs`

产品与共享层 · 符号清单 · 直接引用 app-shell.mjs、canvas-window.mjs、companion.mjs、conversation.mjs、extension.mjs 等 11 处

```text
28.1　导出 applyBackground　body, profile={}
41.2　消息链路 window.dispatchEvent　new Event('aieyra:background-updated')
43.1　导出 applyWindowTheme　body, value
48.1　导出 subscribeWindowTheme　api, body, {chat=false,onProfile=()=>{}}={}
```

## work-participants.mjs

`核心/OS/Client/Desktop/ui/work-participants.mjs`

产品与共享层 · 符号清单 · 直接引用 conversation.mjs、groups.mjs

```text
17.1　导出 setupWorkParticipants　root, {getProfile=()=>({}),onInspect=null,fullMessages=false,retryMember=null}={}
```

## work-selection.mjs

`核心/OS/Client/Desktop/ui/work-selection.mjs`

产品与共享层 · 符号清单 · 直接引用 conversation.mjs、dock-agents.mjs、groups.mjs、program-agent-surface.mjs、program-icons.mjs 等 10 处

```text
11.1　导出 WORK_LIMIT
12.1　导出 workingState
15.1　导出 agentStateLabel
16.1　导出 workNeedsAttention
17.1　导出 workVisible
20.1　导出 workPhase　item
26.1　导出 workText　item, compact=false
30.1　导出 workPriority　item
36.1　导出 WorkSelection
```

## work-surface.mjs

`核心/OS/Client/Desktop/ui/work-surface.mjs`

产品与共享层 · 原登记消费 token.motion、id.role-ring · 直接引用 companion.mjs、conversation.mjs、program-agent-overlay.mjs

```text
33.1　导出 currentOperation　items
34.1　导出 operationStateLabel　item
38.1　导出 homeOperations　snapshot, name='Eyra', items, {tools=false}={}
47.1　导出 workPanels　items
52.1　导出 workProjectionGroups　scope, items, {projectDiff=false,flow=false}={}
83.1　导出 setupWorkSurface　root, {doc=document,readReceipt,readTerminal,readImage,readArtifact,readProgram,browserSurface,browserActive,name='Eyra',onLayout=()=…
149.1　导出 projectionPathsOverlap　a, b
200.1　导出 setupToolWorkSurface　root, {doc=document,readReceipt,readTerminal,readImage,readArtifact,readProgram,browserSurface,browserActive=()=>doc.body.dataset.vie…
428.558　消息链路 doc.dispatchEvent　new win.CustomEvent('eyra:decision-open',{detail:{key}})
528.1　导出 homeWorkReaders　api, getSnapshot, getMember=()=>null
558.1　导出 conversationOperations　snapshot, name='Eyra', items=snapshot?.activity?.items||[]
562.1　导出 conversationWorkReaders　call, getSnapshot
```

## work-transcript.mjs

`核心/OS/Client/Desktop/ui/work-transcript.mjs`

产品与共享层 · 原登记消费 id.thought-view · 直接引用 chat-column.mjs、companion.mjs、conversation.mjs、layered-chat.mjs、partner-chat.mjs 等 6 处

```text
33.1　导出 WorkTranscript
125.1　导出 workTranscriptSegments　journal
139.1　导出 ConversationPresentation
182.1　导出 createWorkTranscript　root, {onReading,wholeLines=false}={}
257.91　消息链路 root.dispatchEvent　new win.CustomEvent('aieyra:work-reading',{bubbles:true,detail:value})
```

## workspace-slide.mjs

`核心/OS/Client/Desktop/ui/workspace-slide.mjs`

产品与共享层 · 原登记消费 token.motion · 直接引用 browser.mjs、conversation-surface.mjs、module-page.mjs、settings-page.mjs、contacts.mjs

```text
16.1　导出 workspaceBounds　node
31.1　导出 setupWorkspaceSlide　doc, api, onError=()=>{}
49.45　消息链路 doc.dispatchEvent　new win.Event('workspace-slide-settled')
```
