# 功能 · 桌面宿主

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## agent-template-export.cjs

`核心/OS/Client/Desktop/host/agent-template-export.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
55.17　公共接口 exportAgentTemplate
```

## attachment-references.cjs

`核心/OS/Client/Desktop/host/attachment-references.cjs`

产品与共享层 · 符号清单 · 直接引用 attachments.cjs、composer-draft.cjs、group-draft.cjs

```text
190.17　公共接口 createAttachmentReferences
190.44　公共接口 ordinaryDirectory
```

## attachments.cjs

`核心/OS/Client/Desktop/host/attachments.cjs`

产品与共享层 · 符号清单 · 直接引用 composer-draft.cjs、main.cjs

```text
147.17　公共接口 createAttachmentStore
147.39　公共接口 validateSelection
```

## bridge.cjs

`核心/OS/Client/Desktop/host/bridge.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、update-probe.cjs

```text
130.20　公共接口 validateDescriptor
130.40　公共接口 requestCore
130.53　公共接口 supportsWorkspaceAction
```

## browser-bridge.cjs

`核心/OS/Client/Desktop/host/browser-bridge.cjs`

产品与共享层 · 符号清单 · 直接引用 chat-browser.cjs、main.cjs

```text
41.17　公共接口 startBrowserBridge
```

## browser.cjs

`核心/OS/Client/Desktop/host/browser.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
290.17　公共接口 createEmbeddedBrowser
```

## canvas-windows.cjs

`核心/OS/Client/Desktop/host/canvas-windows.cjs`

产品与共享层 · 符号清单 · 直接引用 extensions.cjs、main.cjs

```text
59.17　公共接口 canvasPage
59.28　公共接口 createCanvasWindows
```

## center-bridge.cjs

`核心/OS/Client/Desktop/host/center-bridge.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
1243.20　公共接口 createCenterBridge
1243.40　公共接口 NOVA_HOST_TOOLS
1243.57　公共接口 VEX_HOST_TOOLS
```

## center-diagnostics.cjs

`核心/OS/Client/Desktop/host/center-diagnostics.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
22.17　公共接口 readCenterSurface
```

## center-revisions.cjs

`核心/OS/Client/Desktop/host/center-revisions.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、profile.cjs、config.cjs、settings.cjs

```text
208.17　公共接口 recordChange
208.30　公共接口 recordDiagnostic
208.47　公共接口 observeChanges
208.62　公共接口 ipcDiagnostic
```

## center-telemetry.cjs

`核心/OS/Client/Desktop/host/center-telemetry.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
764.19　公共接口 createCenterTelemetry
764.42　公共接口 sanitizeTelemetryPayload
764.68　公共接口 createHostTelemetryWriter
```

## center-worker.cjs

`核心/OS/Client/Desktop/host/center-worker.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
75.19　公共接口 createCenterWorker
```

## chat-browser.cjs

`核心/OS/Client/Desktop/host/chat-browser.cjs`

产品与共享层 · 符号清单

```text
143.47　消息链路 target.dispatchEvent　new Event('input',{bubbles:true})
143.103　消息链路 target.dispatchEvent　new Event('change',{bubbles:true})
165.17　公共接口 startChatBrowser
```

## chat-layer-preferences.cjs

`核心/OS/Client/Desktop/host/chat-layer-preferences.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
83.17　公共接口 createChatLayerPreferences
```

## cloud-updates.cjs

`核心/OS/Client/Desktop/host/cloud-updates.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
217.17　公共接口 createCloudUpdates
```

## cockpit-actions.cjs

`核心/OS/Client/Desktop/host/cockpit-actions.cjs`

产品与共享层 · 符号清单 · 直接引用 replays.cjs、main.cjs

```text
217.3　消息链路 target.dispatchEvent　new Event('input',{bubbles:true})
324.17　公共接口 createErrorJournal
324.36　公共接口 createActions
```

## code-documents.cjs

`核心/OS/Client/Desktop/host/code-documents.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
93.17　公共接口 documentRequest
93.33　公共接口 discard
```

## community.cjs

`核心/OS/Client/Desktop/host/community.cjs`

产品与共享层 · 符号清单 · 直接引用 gallery-pages.cjs、main.cjs、official-account.cjs、update-probe.cjs

```text
840.17　公共接口 createCommunityClient
840.39　公共接口 startCommunityBridge
840.60　公共接口 desktopAuthorization
840.81　公共接口 CLOUD
```

## composer-draft.cjs

`核心/OS/Client/Desktop/host/composer-draft.cjs`

产品与共享层 · 原登记消费 ctrl.paste-chip · 直接引用 home-cold.cjs、main.cjs

```text
199.17　公共接口 createComposerDraft
```

## connection.cjs

`核心/OS/Client/Desktop/host/connection.cjs`

产品与共享层 · 符号清单 · 直接引用 live-coding-suite.cjs、desktop-wire.cjs、matrix-vision-replay.mjs、onboarding.cjs、model-setup.cjs 等 6 处

```text
131.17　公共接口 createConnection
131.34　公共接口 draftProfile
131.47　公共接口 visibleParameters
131.65　公共接口 savedConnection
```

## contacts-room.cjs

`核心/OS/Client/Desktop/host/contacts-room.cjs`

产品与共享层 · 符号清单 · 直接引用 contacts-layout.cjs、link.cjs、main.cjs

```text
74.17　公共接口 createContactsRoom
```

## conversation-diagnostic.cjs

`核心/OS/Client/Desktop/host/conversation-diagnostic.cjs`

产品与共享层 · 符号清单 · 直接引用 runtime-health.mjs、center-revisions.cjs、cockpit-actions.cjs

```text
26.17　公共接口 conversationStep
26.34　公共接口 recordedConversationStep
```

## desk-park.cjs

`核心/OS/Client/Desktop/host/desk-park.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
93.17　公共接口 createDeskPark
```

## desktop-tools.cjs

`核心/OS/Client/Desktop/host/desktop-tools.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
183.17　公共接口 createDesktopTools
```

## dock-surfaces.cjs

`核心/OS/Client/Desktop/host/dock-surfaces.cjs`

产品与共享层 · 符号清单 · 直接引用 canvas-windows.cjs、center-diagnostics.cjs、cockpit-actions.cjs、main.cjs

```text
100.17　公共接口 inlineState
100.29　公共接口 hubState
100.38　公共接口 resolveSurface
100.53　公共接口 assertCurrent
100.67　公共接口 readLinkSurface
100.83　公共接口 hubHealth
100.93　公共接口 waitForPage
```

## dockable-view.cjs

`核心/OS/Client/Desktop/host/dockable-view.cjs`

产品与共享层 · 符号清单 · 直接引用 program-switch.cjs、extensions.cjs

```text
50.160　消息链路 this.emit　'resize'
55.3　消息链路 this.emit　'host-changing'
76.87　消息链路 this.emit　'host-ready'
78.63　消息链路 this.emit　'host-error'
79.41　消息链路 this.emit　'close'
80.54　消息链路 this.emit　'resize'
81.99　消息链路 this.emit　event
83.40　消息链路 this.emit　'user-resized'
97.17　消息链路 this.emit　'resize'
114.158　消息链路 this.emit　'show'
115.151　消息链路 this.emit　'show'
116.137　消息链路 this.emit　'hide'
125.48　消息链路 this.emit　'destroying'
128.69　消息链路 this.emit　'closed'
131.17　公共接口 DockableView
```

## draft-write-lock.cjs

`核心/OS/Client/Desktop/host/draft-write-lock.cjs`

产品与共享层 · 符号清单 · 直接引用 composer-draft.cjs、group-draft.cjs

```text
122.17　公共接口 acquireDraftWriteLock
```

## edition.cjs

`核心/OS/Client/Desktop/host/edition.cjs`

产品与共享层 · 符号清单 · 直接引用 hub.mjs、module-ledger.mjs、program-agent-inventory.mjs、module-check.mjs、main.cjs 等 7 处

```text
307.3　公共接口 normalizeId
308.3　公共接口 parseList
309.3　公共接口 findEditionsDir
310.3　公共接口 loadRegistry
311.3　公共接口 listEditions
312.3　公共接口 loadRecipe
313.3　公共接口 assertNoCycles
314.3　公共接口 resolveEdition
315.3　公共接口 buildModuleMatcher
316.3　公共接口 toRuntimeManifest
317.3　公共接口 readRuntimeEdition
```

## entry.mjs

`核心/OS/Client/Desktop/host/entry.mjs`

产品与共享层 · 符号清单 · 直接引用 index.html

```text
12.1　导出 mountDesktop　{location=window.location,api=window.aieyra,extension=window.aieyraExtension, workspace=()=>import('../ui/app.mjs'),settings=()…
```

## extension-layout.cjs

`核心/OS/Client/Desktop/host/extension-layout.cjs`

产品与共享层 · 符号清单 · 直接引用 browser.cjs、extensions.cjs

```text
26.17　公共接口 fit
26.21　公共接口 railLayout
26.32　公共接口 attachedBounds
```

## extension-preload.cjs

`核心/OS/Client/Desktop/host/extension-preload.cjs`

产品与共享层 · 符号清单

```text
16.149　消息链路 ipcRenderer.send　'workspace:nativeModal'
18.2　消息链路 ipcRenderer.on　'workspace:modalProbe'
20.51　消息链路 ipcRenderer.send　'workspace:nativeModal'
22.35　消息链路 ipcRenderer.invoke　'extension:invoke'
23.122　消息链路 ipcRenderer.on　'extension:'+channel
23.178　消息链路 ipcRenderer.removeListener　'extension:'+channel
26.51　消息链路 contextBridge.exposeInMainWorld　'aieyraCanvas'
32.80　消息链路 contextBridge.exposeInMainWorld　'aieyraCanvasProject'
33.80　消息链路 contextBridge.exposeInMainWorld　'aieyraBrowserBar'
35.80　消息链路 contextBridge.exposeInMainWorld　'aieyraWindowDrafts'
36.83　消息链路 contextBridge.exposeInMainWorld　'aieyraProgramSections'
37.80　消息链路 contextBridge.exposeInMainWorld　'aieyraBell'
40.24　消息链路 contextBridge.exposeInMainWorld　'aieyraExtension'
53.22　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
64.22　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
67.18　消息链路 ipcRenderer.invoke('workspace:dropFiles',{ticket,cancel:true}).catch　()=>{}
67.18　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
72.80　消息链路 contextBridge.exposeInMainWorld　'aieyraTips'
72.148　消息链路 ipcRenderer.invoke　'ui:tip'
73.83　消息链路 contextBridge.exposeInMainWorld　'aieyra'
74.78　消息链路 contextBridge.exposeInMainWorld　'aieyra'
75.83　消息链路 contextBridge.exposeInMainWorld　'aieyraSettingsSurface'
```

## extension-settings.cjs

`核心/OS/Client/Desktop/host/extension-settings.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
39.17　公共接口 createExtensionSettings
```

## extensions.cjs

`核心/OS/Client/Desktop/host/extensions.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
622.2　消息链路 ipcMain.handle　'extension:invoke'
624.2　消息链路 ipcMain.on　'plugin:awake'
802.441　消息链路 ipcMain.removeHandler　'extension:invoke'
802.483　消息链路 ipcMain.removeListener　'plugin:awake'
940.17　公共接口 createExtensions
940.34　公共接口 prepareSettingsFrame
940.55　公共接口 prepareDetachedRoom
```

## eyra-presence-preload.cjs

`核心/OS/Client/Desktop/host/eyra-presence-preload.cjs`

产品与共享层 · 符号清单

```text
12.73　消息链路 ipcRenderer.on　channel
12.117　消息链路 ipcRenderer.removeListener　channel
13.1　消息链路 contextBridge.exposeInMainWorld　'aieyraTips'
13.69　消息链路 ipcRenderer.invoke　'ui:tip'
14.1　消息链路 contextBridge.exposeInMainWorld　'eyraPresence'
14.149　消息链路 ipcRenderer.invoke　'eyra:painted'
14.204　消息链路 ipcRenderer.invoke　'eyra:home'
14.246　消息链路 ipcRenderer.invoke　'eyra:input'
```

## eyra-presence.cjs

`核心/OS/Client/Desktop/host/eyra-presence.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
60.2　消息链路 ipcMain.handle　'eyra:painted'
60.41　消息链路 ipcMain.handle　'eyra:home'
61.2　消息链路 ipcMain.handle　'eyra:input'
86.613　消息链路 ipcMain.removeHandler　'eyra:painted'
86.651　消息链路 ipcMain.removeHandler　'eyra:home'
86.686　消息链路 ipcMain.removeHandler　'eyra:input'
88.17　公共接口 createEyraPresence
88.36　公共接口 publicFrame
88.48　公共接口 profileFrame
88.61　公共接口 presenceGeometry
```

## file-drop-preload.cjs

`核心/OS/Client/Desktop/host/file-drop-preload.cjs`

产品与共享层 · 符号清单

```text
16.149　消息链路 ipcRenderer.send　'workspace:nativeModal'
18.2　消息链路 ipcRenderer.on　'workspace:modalProbe'
20.51　消息链路 ipcRenderer.send　'workspace:nativeModal'
34.22　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
45.22　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
48.18　消息链路 ipcRenderer.invoke('workspace:dropFiles',{ticket,cancel:true}).catch　()=>{}
48.18　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
```

## file-drop-router.cjs

`核心/OS/Client/Desktop/host/file-drop-router.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、program-agent-overlay.cjs

```text
59.2　消息链路 ipcMain.handle　'workspace:dropFiles'
97.92　消息链路 ipcMain.removeHandler　'workspace:dropFiles'
99.17　公共接口 createFileDropRouter
99.38　公共接口 canvasDrop
99.49　公共接口 dropParts
```

## first-run.cjs

`核心/OS/Client/Desktop/host/first-run.cjs`

产品与共享层 · 符号清单

```text
80.17　公共接口 installationSettings
80.38　公共接口 ensureDesktopShortcut
```

## folded-overlay.cjs

`核心/OS/Client/Desktop/host/folded-overlay.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、program-agent-overlay.cjs

```text
26.85　消息链路 ipc.handle　channel
307.17　公共接口 createFoldedOverlay
```

## folded-preload.cjs

`核心/OS/Client/Desktop/host/folded-preload.cjs`

产品与共享层 · 符号清单

```text
17.8　消息链路 ipcRenderer.invoke('folded:corner',inside).catch　()=>{}
17.8　消息链路 ipcRenderer.invoke　'folded:corner'
23.57　消息链路 ipcRenderer.on　channel
23.101　消息链路 ipcRenderer.removeListener　channel
27.1　消息链路 ipcRenderer.on　'folded:drafts'
31.21　消息链路 ipcRenderer.invoke('folded:draftPrepared',{id:p.id,ok:true}).catch　()=>null
31.21　消息链路 ipcRenderer.invoke　'folded:draftPrepared'
36.1　消息链路 contextBridge.exposeInMainWorld　'aieyraTips'
36.69　消息链路 ipcRenderer.invoke　'ui:tip'
37.1　消息链路 contextBridge.exposeInMainWorld　'foldedEyra'
37.71　消息链路 ipcRenderer.invoke　'folded:action'
37.137　消息链路 ipcRenderer.invoke　'folded:painted'
37.241　消息链路 ipcRenderer.invoke　'folded:prepared'
37.295　消息链路 ipcRenderer.invoke　'folded:read'
42.1　消息链路 ipcRenderer.on　'folded:frame'
70.22　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
82.30　消息链路 ipcRenderer.invoke　'folded:read'
83.10　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
86.18　消息链路 ipcRenderer.invoke('workspace:dropFiles',{ticket,cancel:true}).catch　()=>{}
86.18　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
```

## forum-sync.cjs

`核心/OS/Client/Desktop/host/forum-sync.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
59.17　公共接口 createForumSync
```

## group-draft.cjs

`核心/OS/Client/Desktop/host/group-draft.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
148.17　公共接口 createGroupDraftStore
```

## growth-device.cjs

`核心/OS/Client/Desktop/host/growth-device.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
88.17　公共接口 installationKeys
88.34　公共接口 desktopInstallationKeys
```

## growth-surface.cjs

`核心/OS/Client/Desktop/host/growth-surface.cjs`

产品与共享层 · 符号清单 · 直接引用 link.cjs、contacts-room.cjs、main.cjs

```text
246.17　公共接口 growthSurface
246.31　公共接口 growthAgenda
246.44　公共接口 readGrowthObservation
```

## image-library.cjs

`核心/OS/Client/Desktop/host/image-library.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
234.17　公共接口 createImageLibrary
234.36　公共接口 createImageCodec
234.53　公共接口 bounded
```

## inbox-reading.cjs

`核心/OS/Client/Desktop/host/inbox-reading.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
20.19　公共接口 homeInboxReading
```

## iris-workbench.cjs

`核心/OS/Client/Desktop/host/iris-workbench.cjs`

产品与共享层 · 符号清单 · 直接引用 official-account.cjs

```text
128.17　公共接口 workbenchOffers
128.33　公共接口 createIrisWorkbench
```

## json-storage.cjs

`核心/OS/Client/Desktop/host/json-storage.cjs`

产品与共享层 · 符号清单 · 直接引用 browser.cjs、center-telemetry.cjs、chat-layer-preferences.cjs、extensions.cjs、first-run.cjs 等 13 处

```text
788.3　公共接口 DEFAULT_MAX_JSON_BYTES
789.3　公共接口 JsonStorageError
790.3　公共接口 atomicWriteJson
791.3　公共接口 atomicWriteBytesAsync
792.3　公共接口 backupSnapshot
793.3　公共接口 commitStage
794.3　公共接口 inspectJson
795.3　公共接口 sha256Buffer
796.3　公共接口 stageBytes
797.3　公共接口 stageJson
```

## link-agenda.cjs

`核心/OS/Client/Desktop/host/link-agenda.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
438.17　公共接口 linkAgenda
438.28　公共接口 officeMeter
```

## link-office-status.cjs

`核心/OS/Client/Desktop/host/link-office-status.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、check.cjs

```text
291.19　公共接口 ensureOfficeCanvas
291.38　公共接口 teamSnapshot
291.51　公共接口 stationBriefs
291.65　公共接口 linkProductRoot
291.81　公共接口 createLinkOfficeStatus
291.104　公共接口 startLinkOffice
291.120　公共接口 restartLinkOffice
291.138　公共接口 controlLinkOffice
```

## link-participation.cjs

`核心/OS/Client/Desktop/host/link-participation.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
128.17　公共接口 createLinkParticipation
```

## live-diagnostics.cjs

`核心/OS/Client/Desktop/host/live-diagnostics.cjs`

产品与共享层 · 符号清单 · 直接引用 replays.cjs、main.cjs

```text
257.17　公共接口 observeSense
257.30　公共接口 observeUI
257.40　公共接口 liveDiagnostics
257.56　公共接口 lineage
257.64　公共接口 executableIdentity
257.83　公共接口 runtimeIdentity
257.99　公共接口 surfaceOwner
```

## live-reload-status.cjs

`核心/OS/Client/Desktop/host/live-reload-status.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
189.17　公共接口 createReloadMonitor
```

## live-services.cjs

`核心/OS/Client/Desktop/host/live-services.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
185.19　公共接口 createLiveServices
```

## main.cjs

`核心/OS/Client/Desktop/host/main.cjs`

产品与共享层 · 符号清单

```text
248.108　消息链路 workspaceProgram().invoke　action
650.3　消息链路 ipcMain.on　'aieyra-page-dialog'
666.3　消息链路 ipcMain.handle　'workspace:' + method
879.44　消息链路 workspaceProgram().invoke　'orderActivity'
1421.5　消息链路 ipcMain.handle　'plugin:invoke'
1470.87　消息链路 ipcMain.removeHandler　'plugin:invoke'
2146.5　消息链路 ipcMain.handle　'link:wallpaper'
2150.5　消息链路 ipcMain.handle　'link:read-appearance'
2154.5　消息链路 ipcMain.handle　'link:os-seats'
2158.5　消息链路 ipcMain.handle　'link:programSections'
2164.5　消息链路 ipcMain.handle　'link:observing'
2169.5　消息链路 ipcMain.handle　'link:avatar-bounds'
2186.5　消息链路 ipcMain.handle　'link:growth'
2197.5　消息链路 ipcMain.handle　'link:collaboration'
2233.5　消息链路 ipcMain.handle　'link:copy-access'
2241.5　消息链路 ipcMain.handle　'link:recover-office'
2311.117　消息链路 codingProgram().invoke　operation
2312.101　消息链路 centerService.invoke　...args
```

## media-preview.cjs

`核心/OS/Client/Desktop/host/media-preview.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
68.17　公共接口 mediaType
68.27　公共接口 previewAttachmentMedia
```

## mod-packages.cjs

`核心/OS/Client/Desktop/host/mod-packages.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、native-program-verification.cjs

```text
95.2　消息链路 protocol?.handle　'aieyra-theme'
202.34　消息链路 programs.invoke　p.id
204.119　消息链路 programs.invoke　p.id
228.17　公共接口 createModPackages
228.35　公共接口 readPackage
228.47　公共接口 readPackageFile
```

## module-background-preload.cjs

`核心/OS/Client/Desktop/host/module-background-preload.cjs`

产品与共享层 · 符号清单

```text
12.1　消息链路 contextBridge.exposeInMainWorld　'aieyraModuleBackground'
12.126　消息链路 ipcRenderer.on　'module:theme'
12.177　消息链路 ipcRenderer.removeListener　'module:theme'
```

## module-catalog.cjs

`核心/OS/Client/Desktop/host/module-catalog.cjs`

产品与共享层 · 符号清单 · 直接引用 extensions.cjs、main.cjs、module-drag-preview.cjs、module-order.cjs、module-runtime.cjs 等 6 处

```text
23.17　公共接口 MODULES
23.25　公共接口 moduleSpec
```

## module-dock.cjs

`核心/OS/Client/Desktop/host/module-dock.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
107.17　公共接口 createModuleDock
107.34　公共接口 createHandlers
```

## module-drag-preload.cjs

`核心/OS/Client/Desktop/host/module-drag-preload.cjs`

产品与共享层 · 符号清单

```text
5.1　消息链路 ipcRenderer.on　'module-drag:frame'
```

## module-drag-preview.cjs

`核心/OS/Client/Desktop/host/module-drag-preview.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
98.17　公共接口 createModuleDragPreview
```

## module-order.cjs

`核心/OS/Client/Desktop/host/module-order.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
77.17　公共接口 createModuleOrder
```

## module-runtime.cjs

`核心/OS/Client/Desktop/host/module-runtime.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
48.17　公共接口 createModuleRuntime
```

## module-window.cjs

`核心/OS/Client/Desktop/host/module-window.cjs`

产品与共享层 · 符号清单 · 直接引用 browser.cjs、desk-park.cjs、dockable-view.cjs、extensions.cjs、main.cjs

```text
34.17　公共接口 moduleWindowSpec
34.34　公共接口 restoreModuleBounds
34.54　公共接口 bestWindowSize
```

## lease.cjs

`核心/OS/Client/Desktop/host/modules/lease.cjs`

产品与共享层 · 符号清单

```text
67.17　公共接口 openLease
67.27　公共接口 ownerEnvironment
67.44　公共接口 ACK
```

## preload.cjs

`核心/OS/Client/Desktop/host/modules/preload.cjs`

产品与共享层 · 符号清单

```text
13.29　消息链路 ipcRenderer.invoke　'module:'+name
17.2　消息链路 ipcRenderer.on　channel
18.13　消息链路 ipcRenderer.removeListener　channel
22.1　消息链路 contextBridge.exposeInMainWorld　'aieyraModule'
23.63　消息链路 ipcRenderer.invoke　'module:'+name
26.1　消息链路 contextBridge.exposeInMainWorld　'aieyra'
```

## registry.cjs

`核心/OS/Client/Desktop/host/modules/registry.cjs`

产品与共享层 · 符号清单 · 直接引用 hub.mjs、live.mjs、replays.cjs、main.cjs、module-dock.cjs

```text
154.20　消息链路 events.emit　'close'
180.69　消息链路 events.emit　'event'
187.17　公共接口 PROTOCOL
187.26　公共接口 MODULES
187.34　公共接口 CAPTURE_BYTES
187.48　公共接口 registryDirectory
187.66　公共接口 recordFile
187.77　公共接口 readRecord
187.88　公共接口 publish
187.96　公共接口 connect
```

## native-development.cjs

`核心/OS/Client/Desktop/host/native-development.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
64.19　公共接口 enabled
64.28　公共接口 watchSources
```

## native-modal.cjs

`核心/OS/Client/Desktop/host/native-modal.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
59.2　消息链路 ipcMain.on　channel
60.72　消息链路 ipcMain.removeListener　channel
62.17　公共接口 createNativeModal
```

## native-program-verification.cjs

`核心/OS/Client/Desktop/host/native-program-verification.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
60.17　公共接口 createNativeProgramVerification
```

## observation.cjs

`核心/OS/Client/Desktop/host/observation.cjs`

产品与共享层 · 符号清单 · 直接引用 extensions.cjs、main.cjs

```text
68.17　公共接口 createObservationHub
68.38　公共接口 createDefaultObservationHub
68.66　公共接口 validBinding
68.79　公共接口 bindingKey
68.90　公共接口 matches
68.98　公共接口 scopedArguments
```

## official-account.cjs

`核心/OS/Client/Desktop/host/official-account.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、update-probe.cjs

```text
531.160　消息链路 canvasImages.handle　...args
533.17　公共接口 createOfficialAccount
533.39　公共接口 tokenMetadata
533.53　公共接口 officialLog
533.65　公共接口 ACCOUNT
533.73　公共接口 GATEWAY
```

## onboarding.cjs

`核心/OS/Client/Desktop/host/onboarding.cjs`

产品与共享层 · 符号清单 · 直接引用 system-settings.cjs

```text
323.20　公共接口 createOnboarding
323.38　公共接口 probeNative
```

## page-dialog-preload.cjs

`核心/OS/Client/Desktop/host/page-dialog-preload.cjs`

产品与共享层 · 符号清单

```text
13.1　消息链路 contextBridge.exposeInMainWorld　'__aieyraPageDialog'
13.76　消息链路 ipcRenderer.sendSync　'aieyra-page-dialog'
22.57　消息链路 contextBridge.executeInMainWorld　{func:install}
```

## page-dialog.cjs

`核心/OS/Client/Desktop/host/page-dialog.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
64.17　公共接口 askPageDialog
64.31　公共接口 wellFormed
```

## plugin-preload.cjs

`核心/OS/Client/Desktop/host/plugin-preload.cjs`

产品与共享层 · 符号清单

```text
16.39　消息链路 ipcRenderer.send　'workspace:nativeModal'
18.2　消息链路 contextBridge.exposeInMainWorld　'aieyraProgramSections'
18.69　消息链路 ipcRenderer.invoke　'extension:invoke'
19.2　消息链路 ipcRenderer.on　'workspace:modalProbe'
21.2　消息链路 contextBridge.exposeInMainWorld　'aieyraApp'
22.23　消息链路 ipcRenderer.invoke　'extension:invoke'
23.19　消息链路 ipcRenderer.invoke　'plugin:invoke'
26.120　消息链路 ipcRenderer.on　'extension:visibility'
26.179　消息链路 ipcRenderer.removeListener　'extension:visibility'
27.107　消息链路 ipcRenderer.on　'extension:accountChanged'
27.170　消息链路 ipcRenderer.removeListener　'extension:accountChanged'
29.20　消息链路 ipcRenderer.send　'plugin:awake'
30.110　消息链路 ipcRenderer.on　'plugin:event'
30.161　消息链路 ipcRenderer.removeListener　'plugin:event'
```

## plugins.cjs

`核心/OS/Client/Desktop/host/plugins.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
118.17　公共接口 createPlugins
118.31　公共接口 MODULE_SUMMARY
```

## popup-material.cjs

`核心/OS/Client/Desktop/host/popup-material.cjs`

产品与共享层 · 符号清单

```text
15.17　公共接口 setPopupMaterial
```

## popup-paint.cjs

`核心/OS/Client/Desktop/host/popup-paint.cjs`

产品与共享层 · 符号清单 · 直接引用 surface-menu.cjs、tip-window.cjs

```text
35.17　公共接口 createPopupPaint
```

## preload.cjs

`核心/OS/Client/Desktop/host/preload.cjs`

产品与共享层 · 符号清单

```text
13.3　消息链路 ipcRenderer.invoke　'workspace:' + name
17.3　消息链路 ipcRenderer.on　channel
18.16　消息链路 ipcRenderer.removeListener　channel
20.1　消息链路 contextBridge.exposeInMainWorld　'aieyra'
```

## preview-preload.cjs

`核心/OS/Client/Desktop/host/preview-preload.cjs`

产品与共享层 · 符号清单

```text
16.1　消息链路 contextBridge.exposeInMainWorld　'__aieyraPageDialog'
16.76　消息链路 ipcRenderer.sendSync　'aieyra-page-dialog'
25.57　消息链路 contextBridge.executeInMainWorld　{func:install}
41.22　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
52.22　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
55.18　消息链路 ipcRenderer.invoke('workspace:dropFiles',{ticket,cancel:true}).catch　()=>{}
55.18　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
```

## profile.cjs

`核心/OS/Client/Desktop/host/profile.cjs`

产品与共享层 · 符号清单 · 直接引用 replays.cjs、browser.cjs、main.cjs、window-theme.cjs、role-profile.cjs 等 6 处

```text
199.20　公共接口 createProfileStore
199.39　公共接口 identityPalette
```

## program-agent-overlay.cjs

`核心/OS/Client/Desktop/host/program-agent-overlay.cjs`

产品与共享层 · 符号清单 · 直接引用 extensions.cjs、main.cjs

```text
265.17　公共接口 createProgramOverlayBridge
265.44　公共接口 programShellCall
```

## program-domains.cjs

`核心/OS/Client/Desktop/host/program-domains.cjs`

产品与共享层 · 符号清单 · 直接引用 extensions.cjs、main.cjs

```text
16.17　公共接口 domain
16.24　公共接口 topLevel
```

## program-drafts.cjs

`核心/OS/Client/Desktop/host/program-drafts.cjs`

产品与共享层 · 符号清单 · 直接引用 canvas-windows.cjs、extensions.cjs、folded-overlay.cjs、main.cjs

```text
67.17　公共接口 createProgramDrafts
```

## program-evidence.cjs

`核心/OS/Client/Desktop/host/program-evidence.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
105.17　公共接口 createProgramEvidence
```

## program-service-authority.cjs

`核心/OS/Client/Desktop/host/program-service-authority.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
55.17　公共接口 createProgramServiceAuthority
```

## program-wallpaper.cjs

`核心/OS/Client/Desktop/host/program-wallpaper.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、profile.cjs、self-settings.cjs

```text
78.17　公共接口 corner
78.24　公共接口 programs
78.33　公共接口 ranges
78.40　公共接口 pinKeys
78.48　公共接口 checkPins
78.58　公共接口 mergeWalls
78.69　公共接口 programWallpaper
```

## project-files.cjs

`核心/OS/Client/Desktop/host/project-files.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
330.17　公共接口 createProjectFiles
```

## project-index.cjs

`核心/OS/Client/Desktop/host/project-index.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、character-store.cjs、desktop-store.cjs

```text
227.17　公共接口 projectIndex
227.30　公共接口 plainDirectory
227.45　公共接口 readJSON
227.54　公共接口 atomic
227.61　公共接口 clean
```

## prompts.cjs

`核心/OS/Client/Desktop/host/prompts.cjs`

产品与共享层 · 符号清单 · 直接引用 role-profile.cjs、self-settings.cjs

```text
230.20　公共接口 createPromptEditor
```

## repository-updates.cjs

`核心/OS/Client/Desktop/host/repository-updates.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
336.17　公共接口 createRepositoryUpdates
```

## request-records.cjs

`核心/OS/Client/Desktop/host/request-records.cjs`

产品与共享层 · 符号清单 · 直接引用 cultivation-store.mjs、runtime-telemetry.mjs、main.cjs、sera.cjs

```text
304.17　公共接口 irisUsage
304.27　公共接口 OFFICIAL_HOST
304.41　公共接口 readLedger
304.52　公共接口 summarize
304.62　公共接口 local
304.68　公共接口 session
304.76　公共接口 allRows
304.84　公共接口 ledgerVersion
381.1　公共接口 module.exports.scoped
396.1　公共接口 module.exports.forWorkspace
```

## resources.cjs

`核心/OS/Client/Desktop/host/resources.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
301.17　公共接口 createResources
301.33　公共接口 bundle
301.40　公共接口 manifest
301.49　公共接口 name
```

## runtime-handoff.cjs

`核心/OS/Client/Desktop/host/runtime-handoff.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
231.19　公共接口 handoffFile
231.32　公共接口 computeHandoffPlan
231.52　公共接口 mainWindowPlacement
231.73　公共接口 mainPresenter
231.88　公共接口 writeHandoff
231.102　公共接口 clearHandoff
231.116　公共接口 consumeHandoff
231.132　公共接口 windowOwners
231.146　公共接口 chatRequest
231.159　公共接口 checkOfficeDraft
```

## runtime-prompts.cjs

`核心/OS/Client/Desktop/host/runtime-prompts.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、role-profile.cjs、self-settings.cjs

```text
125.17　公共接口 createRuntimePromptEditor
```

## servers-program.cjs

`核心/OS/Client/Desktop/host/servers-program.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
30.5　消息链路 options.emit　owner
166.17　公共接口 createServersAdapter
```

## settings-updates.cjs

`核心/OS/Client/Desktop/host/settings-updates.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
200.17　公共接口 createSettingsUpdates
200.39　公共接口 updateStatus
200.52　公共接口 updateToolReply
```

## settings-watch.cjs

`核心/OS/Client/Desktop/host/settings-watch.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
19.17　公共接口 watchSettings
```

## shell-window-preload.cjs

`核心/OS/Client/Desktop/host/shell-window-preload.cjs`

产品与共享层 · 符号清单

```text
12.1　消息链路 contextBridge.exposeInMainWorld　'aieyraShell'
12.78　消息链路 ipcRenderer.invoke　'shell-window:action'
12.188　消息链路 ipcRenderer.on　'shell-window:theme'
12.239　消息链路 ipcRenderer.removeListener　'shell-window:theme'
12.354　消息链路 ipcRenderer.on　'shell-window:status'
12.406　消息链路 ipcRenderer.removeListener　'shell-window:status'
```

## shell-window.cjs

`核心/OS/Client/Desktop/host/shell-window.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、official-account.cjs

```text
20.2　消息链路 ipcMain.handle　'shell-window:action'
70.150　消息链路 this.emit　name
73.144　消息链路 this.emit　'closed'
92.46　消息链路 this.emit　'ready-to-show'
94.58　消息链路 this.emit　'page-title-updated'
120.17　公共接口 ShellWindow
120.29　公共接口 SHELL_BAR
```

## shutdown.cjs

`核心/OS/Client/Desktop/host/shutdown.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
92.19　公共接口 createShutdown
92.35　公共接口 releaseServices
```

## software-api.cjs

`核心/OS/Client/Desktop/host/software-api.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
103.17　公共接口 createSoftwareAPI
```

## style-reload.cjs

`核心/OS/Client/Desktop/host/style-reload.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
55.5　消息链路 window.dispatchEvent　new CustomEvent('aieyra:presentation-updated', {detail})
317.19　公共接口 watchStyles
```

## surface-lifecycle.cjs

`核心/OS/Client/Desktop/host/surface-lifecycle.cjs`

产品与共享层 · 符号清单 · 直接引用 extensions.cjs

```text
17.17　公共接口 closeSurface
```

## surface-menu-preload.cjs

`核心/OS/Client/Desktop/host/surface-menu-preload.cjs`

产品与共享层 · 符号清单

```text
12.1　消息链路 contextBridge.exposeInMainWorld　'aieyraSurfaceMenu'
13.18　消息链路 ipcRenderer.invoke　'surface-menu:action'
14.114　消息链路 ipcRenderer.on　'surface-menu:frame'
14.171　消息链路 ipcRenderer.removeListener　'surface-menu:frame'
```

## surface-menu.cjs

`核心/OS/Client/Desktop/host/surface-menu.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
176.2　消息链路 electron.ipcMain.handle　'surface-menu:action'
240.109　消息链路 electron.ipcMain.removeHandler　'surface-menu:action'
242.17　公共接口 createSurfaceMenu
```

## theme-image-decoder.cjs

`核心/OS/Client/Desktop/host/theme-image-decoder.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
128.17　公共接口 createThemeImageDecoder
128.41　公共接口 webpSize
```

## theme-preset-files.cjs

`核心/OS/Client/Desktop/host/theme-preset-files.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
71.17　公共接口 themePresetFile
```

## tip-preload.cjs

`核心/OS/Client/Desktop/host/tip-preload.cjs`

产品与共享层 · 符号清单

```text
12.1　消息链路 contextBridge.exposeInMainWorld　'aieyraTip'
13.16　消息链路 ipcRenderer.invoke　'tip:size'
14.114　消息链路 ipcRenderer.on　'tip:frame'
14.162　消息链路 ipcRenderer.removeListener　'tip:frame'
```

## tip-window.cjs

`核心/OS/Client/Desktop/host/tip-window.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、surface-menu.cjs

```text
50.2　消息链路 channel.handle　'tip:size'
184.2　消息链路 electron.ipcMain.handle　'ui:tip'
190.3　消息链路 electron.ipcMain.removeHandler　'ui:tip'
194.17　公共接口 createTipWindow
194.33　公共接口 listenTips
```

## titlebar-drag.cjs

`核心/OS/Client/Desktop/host/titlebar-drag.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
61.17　公共接口 createTitlebarDrag
```

## together-theme.cjs

`核心/OS/Client/Desktop/host/together-theme.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
39.20　公共接口 createTogetherTheme
```

## tool-operations.cjs

`核心/OS/Client/Desktop/host/tool-operations.cjs`

产品与共享层 · 符号清单 · 直接引用 mod-packages.cjs、software-api.cjs

```text
160.17　公共接口 createToolOperations
160.38　公共接口 digest
160.45　公共接口 error
```

## view-theme.cjs

`核心/OS/Client/Desktop/host/view-theme.cjs`

产品与共享层 · 符号清单

```text
53.17　公共接口 appearanceCSS
53.31　公共接口 followViewAppearance
```

## visual-readability.cjs

`核心/OS/Client/Desktop/host/visual-readability.cjs`

产品与共享层 · 符号清单 · 直接引用 live-diagnostics.cjs

```text
46.17　公共接口 visualReadability
```

## window-theme.cjs

`核心/OS/Client/Desktop/host/window-theme.cjs`

产品与共享层 · 符号清单 · 直接引用 browser.cjs、extensions.cjs、main.cjs、official-account.cjs、program-agent-overlay.cjs 等 6 处

```text
56.17　公共接口 createWindowTheme
```

## windows-program-identity.cjs

`核心/OS/Client/Desktop/host/windows-program-identity.cjs`

产品与共享层 · 符号清单 · 直接引用 program-launchers.cjs、extensions.cjs、first-run.cjs、main.cjs

```text
56.17　公共接口 appId
56.23　公共接口 programEntry
56.36　公共接口 programIcon
56.48　公共接口 setProgramWindowIdentity
```
