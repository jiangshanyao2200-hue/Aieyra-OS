<!-- Path index maintained by docs/维护索引.mjs -->
# Client/Desktop/host · 代码地图

参见 [Client/Desktop/host/AGENTS.md](AGENTS.md) 和[工程地图](../../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### agent-template-export.cjs

[Client/Desktop/host/agent-template-export.cjs](agent-template-export.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`MAX`、`RESERVED_WIN_SEG`、`isUncOrDevicePath`、`ordinary`、`exportAgentTemplate`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-security-stage108.test.cjs`、`Client/Desktop/test/theme-host-wave108.test.cjs`

### attachment-references.cjs

[Client/Desktop/host/attachment-references.cjs](attachment-references.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`hashPattern`、`FORBIDDEN_KEYS`、`TRANSIENT`、`isTransient`、`pause`、`digest`、`canonical`、`ordinaryDirectory`、`readRefFileOnce`、`readRefFile`、`durableJSON`、`hashes`、`createAttachmentReferences`

导入　`Client/Desktop/src/paths.cjs`

引用方　`Client/Desktop/host/attachments.cjs`、`Client/Desktop/host/composer-draft.cjs`、`Client/Desktop/host/group-draft.cjs`、`Client/Desktop/test/attachment-references-wave109.test.cjs`、`Client/Desktop/test/browser-and-refs-wave77.test.cjs`、`Client/Desktop/test/host-attachments-browser-stage98.test.cjs`、`Client/Desktop/test/host-storage-wave74.test.cjs`、`Client/Desktop/test/persistence-durability-wave2.test.cjs`

### attachments.cjs

[Client/Desktop/host/attachments.cjs](attachments.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`FILE_LIMIT`、`isUncOrDevicePath`、`canonical`、`imageMime`、`validateSelection`、`createAttachmentStore`

导入　`Client/Desktop/host/attachment-references.cjs`、`Client/Desktop/src/paths.cjs`、`Contracts/storage/profile.cjs`

引用方　`Client/Desktop/host/composer-draft.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-attachments-browser-stage98.test.cjs`、`Client/Desktop/test/host-src-wave92-security.test.cjs`、`Client/Desktop/test/persistence-durability-wave2.test.cjs`

### bridge.cjs

[Client/Desktop/host/bridge.cjs](bridge.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`http`、`validateDescriptor`、`supportsWorkspaceAction`、`unsupportedAction`、`requestCore`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/src/update-probe.cjs`、`Client/Desktop/test/host-lifecycle-and-streams.test.cjs`

### browser-bridge.cjs

[Client/Desktop/host/browser-bridge.cjs](browser-bridge.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`http`、`equalSecretPath`、`startBrowserBridge`

引用方　`Client/Desktop/host/chat-browser.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/browser-bridge.test.cjs`、`Client/Desktop/test/iris-workbench.test.cjs`、`Client/Desktop/test/src-security-stage90.test.cjs`

### browser.cjs

[Client/Desktop/host/browser.cjs](browser.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`createEmbeddedBrowser`

导入　`Client/Desktop/host/extension-layout.cjs`、`Client/Desktop/host/json-storage.cjs`、`Client/Desktop/host/module-window.cjs`、`Client/Desktop/host/profile.cjs`、`Client/Desktop/host/window-theme.cjs`、`Client/Desktop/src/browser-runtime.cjs`、`Client/Desktop/src/interface-zoom.cjs`、`Client/Desktop/src/paths.cjs`、`Client/Desktop/src/window-presentation.cjs`

引用方　`Client/Desktop/host/main.cjs`

链 `browser-instance`：浏览器服务和Navi共用真实浏览器能力，按owner、工作实例及登录身份隔离冲突。

- owner是会话授权归属，group_id是工作实例，profile是登录身份，三者不能互相替代。
- 同一实例动作串行；并行工作不能抢固定Navi正在使用的实例。只有同owner明确可复用时才能复用，否则新建独立实例。
- 多实例无明确group_id时拒绝任选；保留真人直接输入、旧快照、取消和代次围栏。

实际场景：`floating-work-user`。

链 `projection`：真实工具或程序的只读背景投影，复用原服务与完整回执，不再执行副作用。

- 来源包含持久会话、Agent、代次、调用和真实程序实例；迟到结果不能发布到新scope。
- 工具窗口无标签页，保留窗口顶栏；聊天在透明前景，工具在背景，不改变聊天几何。
- 隐藏同步停止读取并释放媒体，恢复读事实；投影不创建第二执行器或抢其他实例控制。

实际场景：`core-tool-visuals-user`, `floating-work-user`。

### canvas-windows.cjs

[Client/Desktop/host/canvas-windows.cjs](canvas-windows.cjs)

源码声明　`canvasPage`、`createCanvasWindows`

导入　`Client/Desktop/host/dock-surfaces.cjs`、`Client/Desktop/host/program-drafts.cjs`

引用方　`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/canvas-windows-electron.cjs`、`Client/Desktop/test/canvas-windows.test.cjs`

### center-bridge.cjs

[Client/Desktop/host/center-bridge.cjs](center-bridge.cjs)

源码声明　`fs`、`path`、`crypto`、`execFileAsync`、`NOVA_HOST_TOOLS`、`VEX_HOST_TOOLS`、`actionableError`、`createCenterBridge`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/paths.cjs`、`Program/official/link/product/desktop/office-process.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/center-surface.test.cjs`、`Client/Desktop/test/desktop-center-updates-wave123.test.cjs`、`Client/Desktop/test/host-hardening-stage87.test.cjs`、`Client/Desktop/test/host-src-wave92-security.test.cjs`、`Client/Desktop/test/program-evidence.test.cjs`、`Client/Desktop/test/vex-desk-contract.test.cjs`、`中枢/AIDEBUG/system-error-records.test.mjs`

### center-diagnostics.cjs

[Client/Desktop/host/center-diagnostics.cjs](center-diagnostics.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`readBoard`、`readCenterSurface`

导入　`Client/Desktop/host/dock-surfaces.cjs`

引用方　`Client/Desktop/host/main.cjs`

链 `aidebug`：从实际程序与Core事实集中观察、留证、收集问题、正常退出，再集中修复并受影响复验。

- Next 验收从开发程序启动，绑定该次选定的资料目录、Core 和桌面宿主。
- 窗口操作核对进程和窗口句柄，程序截图核对实际视图，后台观察同一进程。
- 按原会话和代次核对回执，保持未知结果可回查。

实际场景：按模块影响选择，不能从地图推定通过。

### center-revisions.cjs

[Client/Desktop/host/center-revisions.cjs](center-revisions.cjs)

源码声明　`fs`、`digest`、`revisionOwner`、`readBoundedOrdinaryJson`、`hasOrdinaryParents`、`recordChange`、`roomSteps`、`canvasSteps`、`ipcDiagnostic`、`recordDiagnostic`、`directoryInventory`、`observations`、`observeChanges`

导入　`Client/Desktop/host/conversation-diagnostic.cjs`、`Client/Desktop/src/paths.cjs`、`Contracts/storage/ownership.cjs`、`Contracts/storage/profile.cjs`、`Core/platform/config-file.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/profile.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/test/center-revisions.test.cjs`、`Client/Desktop/test/theme-desktop-wave114.test.cjs`、`Client/Desktop/test/theme-host-wave108.test.cjs`、`Theme/runtime/settings.cjs`、`中枢/AIDEBUG/runtime-health-sensing.test.mjs`、`中枢/AIDEBUG/runtime-health.test.mjs`

### center-telemetry.cjs

[Client/Desktop/host/center-telemetry.cjs](center-telemetry.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`defaultFs`、`defaultOs`、`GIB`、`MIB`、`DEFAULT_MIN_INTERVAL_MS`、`GPU_RETRY_COOLDOWN_MS`、`safeErrCode`、`round2`、`cpuTicks`、`sampleNetwork`、`classifyAnomalies`、`createCenterTelemetry`、`SAFE_RESOURCE_STATES`、`SAFE_SENSOR_STATES`、`SAFE_ANOMALY_SEVERITIES`、`LEGACY_ANOMALY_SEVERITY_MAP` 等 27 项

导入　`Client/Desktop/host/json-storage.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/center-telemetry.test.cjs`

### center-worker.cjs

[Client/Desktop/host/center-worker.cjs](center-worker.cjs)

源码声明　`path`、`createCenterWorker`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-hardening-stage87.test.cjs`

### chat-browser.cjs

[Client/Desktop/host/chat-browser.cjs](chat-browser.cjs)

源码声明　`dns`、`net`、`isPrivateIPv4`、`isBlockedHost`、`startChatBrowser`

导入　`Client/Desktop/host/browser-bridge.cjs`

引用方　`Client/Desktop/test/desktop-host-preload-stage141.test.cjs`、`Client/Desktop/test/desktop-security-stage116.test.cjs`、`Client/Desktop/test/host-hardening-stage87.test.cjs`、`Client/Desktop/test/host-security-stage109.test.cjs`

### chat-layer-preferences.cjs

[Client/Desktop/host/chat-layer-preferences.cjs](chat-layer-preferences.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`materialValues`、`assertOrdinaryAncestors`、`createChatLayerPreferences`

导入　`Client/Desktop/host/json-storage.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/chat-layer-preferences.test.cjs`、`Client/Desktop/test/host-attachments-browser-stage98.test.cjs`、`Client/Desktop/test/host-wave76-inspect-and-link-desktop.test.cjs`

### cloud-updates.cjs

[Client/Desktop/host/cloud-updates.cjs](cloud-updates.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`createCloudUpdates`

导入　`Client/Desktop/src/managed-update-bootstrap.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-lifecycle-and-streams.test.cjs`、`Client/Desktop/test/host-prompts-community-wave58.test.cjs`

### cockpit-actions.cjs

[Client/Desktop/host/cockpit-actions.cjs](cockpit-actions.cjs)

源码声明　`createErrorJournal`、`witnessArgs`、`foregroundHome`、`perform`、`createActions`

导入　`Client/Desktop/host/conversation-diagnostic.cjs`、`Client/Desktop/host/dock-surfaces.cjs`、`中枢/AIDEBUG/desktop-probe.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/center-surface.test.cjs`、`Client/Desktop/test/eyra-window-witness.test.cjs`、`Client/Desktop/test/vex-desk-contract.test.cjs`、`中枢/AIDEBUG/cockpit.test.mjs`、`中枢/AIDEBUG/replays.cjs`、`中枢/AIDEBUG/runtime-health-sensing.test.mjs`

### code-documents.cjs

[Client/Desktop/host/code-documents.cjs](code-documents.cjs)

源码声明　`drafts`、`actions`、`expired`、`requireString`、`pathOf`、`discard`、`documentRequest`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/code-desk-browser.cjs`、`Client/Desktop/test/code-project-ownership.test.cjs`

### community.cjs

[Client/Desktop/host/community.cjs](community.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`OFFICIAL`、`hash`、`pathSegment`、`untilAbort`、`discardBody`、`responseBytes`、`desktopAuthorization`、`cancelled`、`uncertainWrite`、`cloudHttpError`、`createCommunityClient`、`startCommunityBridge`

导入　`Theme/runtime/media-preferences.cjs`

引用方　`AIDEBUG/settings-controls/gallery-pages.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/host/official-account.cjs`、`Client/Desktop/src/update-probe.cjs`、`Client/Desktop/test/community-connect-watchdog.test.cjs`、`Client/Desktop/test/community-growth-offline.test.cjs`、`Client/Desktop/test/community-growth-retry.test.cjs`、`Client/Desktop/test/community-startup-retry.test.cjs`、`Client/Desktop/test/community.test.cjs`、`Client/Desktop/test/host-lifecycle-and-streams.test.cjs` 等 14 项

### composer-draft.cjs

[Client/Desktop/host/composer-draft.cjs](composer-draft.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`limit`、`empty`、`validate`、`hashesOf`、`TRANSIENT`、`isTransient`、`pause`、`createComposerDraft`

导入　`Client/Desktop/host/attachment-references.cjs`、`Client/Desktop/host/attachments.cjs`、`Client/Desktop/host/draft-write-lock.cjs`、`Client/Desktop/src/paths.cjs`、`Contracts/storage/profile.cjs`、`Program/contract/reference-context.cjs`

引用方　`AIDEBUG/ui-probe/home-cold.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/desktop-storage-wave120.test.cjs`、`Client/Desktop/test/draft-config-wave83.test.cjs`、`Client/Desktop/test/partner-chat.test.cjs`、`Client/Desktop/test/persistence-durability-wave2.test.cjs`、`Client/Desktop/test/program-draft-conflict.test.cjs`、`Client/Desktop/test/shared-draft.test.cjs`

### connection.cjs

[Client/Desktop/host/connection.cjs](connection.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`cfg`、`providers`、`catalog`、`contextParameters`、`profileInfo`、`savedConnection`、`draftProfile`、`visibleParameters`、`createConnection`

导入　`Client/Desktop/src/api.cjs`、`Client/Desktop/src/bailian.cjs`、`Client/Desktop/src/catalog-store.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-catalog.cjs`、`Client/Desktop/src/model-observation.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/provider-settings.cjs` 等 15 项

引用方　`AIDEBUG/desktop-wire.cjs`、`AIDEBUG/ui-probe/matrix-vision-replay.mjs`、`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/system-settings.cjs`、`Client/Desktop/test/host-security-stage81.test.cjs`、`中枢/AIDEBUG/live-coding-suite.cjs`

### contacts-room.cjs

[Client/Desktop/host/contacts-room.cjs](contacts-room.cjs)

源码声明　`createContactsRoom`

导入　`Client/Desktop/host/growth-surface.cjs`

引用方　`AIDEBUG/ui-probe/contacts-layout.cjs`、`AIDEBUG/ui-probe/link.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/community-growth-offline.test.cjs`、`Client/Desktop/test/community-growth-retry.test.cjs`、`Client/Desktop/test/contacts-draft-lifecycle.test.cjs`、`Client/Desktop/test/contacts-room.test.cjs`、`中枢/AIDEBUG/runtime-health.test.mjs`

### conversation-diagnostic.cjs

[Client/Desktop/host/conversation-diagnostic.cjs](conversation-diagnostic.cjs)

源码声明　`steps`、`conversationStep`、`recordedConversationStep`

引用方　`Client/Desktop/host/center-revisions.cjs`、`Client/Desktop/host/cockpit-actions.cjs`、`中枢/AIDEBUG/runtime-health.mjs`

### desk-park.cjs

[Client/Desktop/host/desk-park.cjs](desk-park.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`createDeskPark`

导入　`Client/Desktop/host/module-window.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/window-session-ownership.test.cjs`

### desktop-tools.cjs

[Client/Desktop/host/desktop-tools.cjs](desktop-tools.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`linoOffice`、`createDesktopTools`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/link-lino.test.cjs`、`Client/Desktop/test/link-participation.test.cjs`

### dock-surfaces.cjs

[Client/Desktop/host/dock-surfaces.cjs](dock-surfaces.cjs)

源码声明　`inlineState`、`hubState`、`resolveSurface`、`assertCurrent`、`linkSeatState`、`readLinkSurface`、`hubHealth`、`waitForPage`

引用方　`Client/Desktop/host/canvas-windows.cjs`、`Client/Desktop/host/center-diagnostics.cjs`、`Client/Desktop/host/cockpit-actions.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/canvas-windows.test.cjs`、`Client/Desktop/test/link-observation.test.cjs`、`Client/Desktop/test/vex-desk-contract.test.cjs`、`中枢/AIDEBUG/cockpit.test.mjs`

### dockable-view.cjs

[Client/Desktop/host/dockable-view.cjs](dockable-view.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`alive`、`DockableView`

导入　`Client/Desktop/host/module-window.cjs`

引用方　`AIDEBUG/settings-controls/program-switch.cjs`、`Client/Desktop/host/extensions.cjs`、`Client/Desktop/test/host-security-stage109.test.cjs`、`Client/Desktop/test/runtime-handoff.test.cjs`、`Client/Desktop/test/window-session-ownership.test.cjs`

### draft-write-lock.cjs

[Client/Desktop/host/draft-write-lock.cjs](draft-write-lock.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`pause`、`busy`、`RESERVED_WIN_SEG`、`assertValidLockPath`、`assertOrdinaryLockLeaf`、`gate`、`read`、`dead`、`acquireDraftWriteLock`

引用方　`Client/Desktop/host/composer-draft.cjs`、`Client/Desktop/host/group-draft.cjs`、`Client/Desktop/test/desktop-storage-wave120.test.cjs`、`Client/Desktop/test/draft-write-lock.test.cjs`、`Client/Desktop/test/host-storage-wave74.test.cjs`

### edition.cjs

[Client/Desktop/host/edition.cjs](edition.cjs)

源码声明　`fs`、`path`、`normalizeId`、`parseList`、`findEditionsDir`、`readJson`、`loadRegistry`、`listEditions`、`loadRecipe`、`assertNoCycles`、`resolveEdition`、`buildModuleMatcher`、`toRuntimeManifest`、`readRuntimeEdition`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/plugins.cjs`、`Client/Desktop/host/windows-program-identity.cjs`、`Client/Desktop/test/canvas-windows.test.cjs`、`中枢/AIDEBUG/hub.mjs`、`中枢/AIDEBUG/module-ledger.mjs`、`中枢/AIDEBUG/program-agent-inventory.mjs`、`中枢/Core/tools/module-check.mjs`、`中枢/Core/tools/stage-edition.test.mjs`

### entry.mjs

[Client/Desktop/host/entry.mjs](entry.mjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`mountDesktop`

导入　`Client/Desktop/ui/app.mjs`、`Client/Desktop/ui/canvas-window.mjs`、`Client/Desktop/ui/contacts-module.mjs`、`Client/Desktop/ui/module-container.mjs`、`Client/Desktop/ui/settings.mjs`、`Halo/runtime/desktop.mjs`

引用方　`Client/Desktop/test/wallpaper-motion.test.cjs`、`Client/Desktop/ui/index.html`

### extension-layout.cjs

[Client/Desktop/host/extension-layout.cjs](extension-layout.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`clamp`、`fit`、`railLayout`、`attachedBounds`

引用方　`Client/Desktop/host/browser.cjs`、`Client/Desktop/host/extensions.cjs`

### extension-preload.cjs

[Client/Desktop/host/extension-preload.cjs](extension-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`invoke`、`listen`、`codePage`、`workspacePage`、`contacts`

### extension-settings.cjs

[Client/Desktop/host/extension-settings.cjs](extension-settings.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`createExtensionSettings`

导入　`Theme/runtime/projection.cjs`

引用方　`Client/Desktop/host/main.cjs`

### extensions.cjs

[Client/Desktop/host/extensions.cjs](extensions.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`SETTINGS`、`successful`、`programIdentities`、`appSpec`、`embedded`、`attachedPage`、`createExtensions`、`state`、`settingsAttempt`、`settingsFirstLayout`、`prepareSettingsFrame`、`prepareDetachedRoom`

导入　`Client/Desktop/host/canvas-windows.cjs`、`Client/Desktop/host/dockable-view.cjs`、`Client/Desktop/host/extension-layout.cjs`、`Client/Desktop/host/json-storage.cjs`、`Client/Desktop/host/module-catalog.cjs`、`Client/Desktop/host/module-window.cjs`、`Client/Desktop/host/observation.cjs`、`Client/Desktop/host/program-agent-overlay.cjs`、`Client/Desktop/host/program-domains.cjs`、`Client/Desktop/host/program-drafts.cjs` 等 15 项

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/canvas-windows-electron.cjs`、`Client/Desktop/test/extension-broadcast.test.cjs`、`Client/Desktop/test/host-and-bootstrap-wave12.test.cjs`、`Client/Desktop/test/window-session-ownership.test.cjs`

### eyra-presence-preload.cjs

[Client/Desktop/host/eyra-presence-preload.cjs](eyra-presence-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`listen`

### eyra-presence.cjs

[Client/Desktop/host/eyra-presence.cjs](eyra-presence.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`avatarLayout`、`states`、`publicFrame`、`profileFrame`、`presenceGeometry`、`createEyraPresence`

导入　`Client/Desktop/ui/chat-layout-schema.mjs`、`Client/Desktop/ui/eyra-presence-geometry.mjs`、`Halo/contract/definition.mjs`、`Halo/official/effects.mjs`、`Theme/runtime/projection.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/desktop-security-stage84.test.cjs`、`Client/Desktop/test/host-wave84-security-and-persistence.test.cjs`

### file-drop-preload.cjs

[Client/Desktop/host/file-drop-preload.cjs](file-drop-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`publish`、`observe`

### file-drop-router.cjs

[Client/Desktop/host/file-drop-router.cjs](file-drop-router.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`canvasSurfaces`、`canvasDrop`、`dropParts`、`createFileDropRouter`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/program-agent-overlay.cjs`、`Client/Desktop/test/attachment-intake.test.cjs`、`Client/Desktop/test/host-security-stage108.test.cjs`

### first-run.cjs

[Client/Desktop/host/first-run.cjs](first-run.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`OPEN_NOFOLLOW_RDONLY`、`readOptional`、`installationSettings`、`ensureDesktopShortcut`

导入　`Client/Desktop/host/json-storage.cjs`、`Client/Desktop/host/windows-program-identity.cjs`、`Client/Desktop/src/paths.cjs`、`Contracts/storage/migration.cjs`、`Contracts/storage/ownership.cjs`

引用方　`Client/Desktop/test/host-servers-wave118.test.cjs`

### folded-overlay.cjs

[Client/Desktop/host/folded-overlay.cjs](folded-overlay.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`portalReading`、`path`、`routes`、`overlayRoute`、`removeOverlayRoutes`、`createFoldedOverlay`

导入　`Client/Desktop/host/program-drafts.cjs`、`Theme/runtime/projection.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/program-agent-overlay.cjs`、`Client/Desktop/test/folded-lifecycle.test.cjs`、`Client/Desktop/test/window-session-ownership.test.cjs`

### folded-preload.cjs

[Client/Desktop/host/folded-preload.cjs](folded-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`listen`、`retiringInput`、`programFrame`、`sameOwner`、`receive`

### forum-sync.cjs

[Client/Desktop/host/forum-sync.cjs](forum-sync.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`createForumSync`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-security-stage108.test.cjs`

### group-draft.cjs

[Client/Desktop/host/group-draft.cjs](group-draft.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`maxBytes`、`validId`、`maxRecordBytes`、`TRANSIENT`、`isTransient`、`pause`、`submissionFields`、`createGroupDraftStore`

导入　`Client/Desktop/host/attachment-references.cjs`、`Client/Desktop/host/draft-write-lock.cjs`、`Client/Desktop/src/paths.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/contacts-draft-lifecycle.test.cjs`、`Client/Desktop/test/desktop-storage-wave120.test.cjs`、`Client/Desktop/test/draft-config-wave83.test.cjs`、`Client/Desktop/test/persistence-durability-wave2.test.cjs`

### growth-device.cjs

[Client/Desktop/host/growth-device.cjs](growth-device.cjs)

源码声明　`fs`、`MAX_KEY_BYTES`、`writeKeyAtomic`、`readKeyRegular`、`installationKeys`、`desktopInstallationKeys`

导入　`Client/Desktop/src/browser-runtime.cjs`、`Contracts/storage/ownership.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-hardening-stage87.test.cjs`、`Client/Desktop/test/host-src-wave89-security-durability.test.cjs`、`Client/Desktop/test/link-agenda.test.cjs`

### growth-surface.cjs

[Client/Desktop/host/growth-surface.cjs](growth-surface.cjs)

源码声明　`actions`、`growthSurface`、`directoryPage`、`observations`、`sampleLifetime`、`ensureObservationCache`、`recordDirectoryPage`、`observeDirectory`、`observeSurfaceDirectory`、`readGrowthObservation`、`growthAgenda`、`readAgenda`

引用方　`AIDEBUG/ui-probe/link-standalone.test.cjs`、`AIDEBUG/ui-probe/link.cjs`、`Client/Desktop/host/contacts-room.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/community-growth-offline.test.cjs`、`Client/Desktop/test/community-growth-retry.test.cjs`、`Client/Desktop/test/community-startup-retry.test.cjs`、`Client/Desktop/test/growth-observation.test.cjs`、`Client/Desktop/test/growth-surface.test.cjs`、`Client/Desktop/test/link-agenda.test.cjs`

### image-library.cjs

[Client/Desktop/host/image-library.cjs](image-library.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`MAX_BYTES`、`TRANSIENT`、`isTransient`、`pause`、`digest`、`clean`、`isUncOrDevicePath`、`boundedOnceWithStat`、`boundedWithStat`、`boundedOnce`、`bounded`、`preDecodeImageDimensions`、`createImageCodec`、`createImageLibrary`

导入　`Client/Desktop/src/paths.cjs`、`Contracts/storage/ownership.cjs`、`Contracts/storage/profile.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-security-stage108.test.cjs`、`Client/Desktop/test/host-src-wave92-security.test.cjs`、`Client/Desktop/test/image-library.test.cjs`

### inbox-reading.cjs

[Client/Desktop/host/inbox-reading.cjs](inbox-reading.cjs)

源码声明　`validRows`、`homeInboxReading`

导入　`Client/Desktop/host/json-storage.cjs`

引用方　`Client/Desktop/host/main.cjs`

### iris-workbench.cjs

[Client/Desktop/host/iris-workbench.cjs](iris-workbench.cjs)

源码声明　`crypto`、`hash`、`valid`、`cleanSizes`、`keyLabel`、`imageFamily`、`workbenchOffers`、`createIrisWorkbench`

引用方　`Client/Desktop/host/official-account.cjs`、`Client/Desktop/test/host-src-wave89-security-durability.test.cjs`、`Client/Desktop/test/iris-workbench.test.cjs`

### json-storage.cjs

[Client/Desktop/host/json-storage.cjs](json-storage.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`DEFAULT_MAX_JSON_BYTES`、`MAX_CONFIGURED_JSON_BYTES`、`SHA256_PATTERN`、`TRANSIENT_READ_RETRY_CODES`、`RESERVED_WIN_SEG`、`JsonStorageError`、`storageFailure`、`hasReservedWinSegment`、`resolveFilePath`、`assertOrdinaryAncestors`、`sha256Buffer`、`normalizeMaximumBytes`、`waitForTransientReadRetry`、`transientReadError`、`readDescriptorWithRetry` 等 35 项

引用方　`Client/Desktop/host/browser.cjs`、`Client/Desktop/host/center-telemetry.cjs`、`Client/Desktop/host/chat-layer-preferences.cjs`、`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/first-run.cjs`、`Client/Desktop/host/inbox-reading.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/host/modules/registry.cjs`、`Client/Desktop/host/plugins.cjs`、`Client/Desktop/host/runtime-handoff.cjs` 等 22 项

### link-agenda.cjs

[Client/Desktop/host/link-agenda.cjs](link-agenda.cjs)

源码声明　`fs`、`path`、`stationId`、`publicTitle`、`publicRows`、`fitEntries`、`linkAgenda`、`officeMeter`

引用方　`AIDEBUG/ui-probe/link-standalone.test.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/link-agenda.test.cjs`、`中枢/AIDEBUG/agent-handoff.test.mjs`

### link-office-status.cjs

[Client/Desktop/host/link-office-status.cjs](link-office-status.cjs)

源码声明　`fs`、`path`、`runFile`、`canvasScript`、`proofScript`、`isOfficePage`、`canvasReads`、`readCanvasIdentity`、`transientNavigation`、`ensureOfficeCanvas`、`linkProductRoot`、`officeCommand`、`officeEnvironment`、`createLinkOfficeStatus`、`controlLinkOffice`、`startLinkOffice` 等 20 项

导入　`Client/Desktop/ui/operation-evidence.mjs`

引用方　`AIDEBUG/ui-probe/link-standalone.test.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/link-observation.test.cjs`、`Client/Desktop/test/link-window-recovery.test.cjs`、`Client/Desktop/tools/check.cjs`、`中枢/AIDEBUG/operation-evidence.test.mjs`

### link-participation.cjs

[Client/Desktop/host/link-participation.cjs](link-participation.cjs)

源码声明　`fs`、`path`、`digest`、`choices`、`answers`、`welcome`、`invitation`、`positive`、`negative`、`createLinkParticipation`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/link-participation.test.cjs`

### live-diagnostics.cjs

[Client/Desktop/host/live-diagnostics.cjs](live-diagnostics.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`hashes`、`identityFields`、`startedAt`、`MAX_EXECUTABLE_BYTES`、`isUnsafePath`、`normFs`、`hasUrlPrefix`、`decodeNativeHandle`、`evalWithTimeout`、`hashRegularFileAsync`、`hashRegularFileSync`、`executableIdentityAsync`、`runtimeIdentityAsync`、`executableIdentity`、`runtimeIdentity` 等 21 项

导入　`Client/Desktop/host/visual-readability.cjs`、`中枢/AIDEBUG/situation.mjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/center-surface.test.cjs`、`Client/Desktop/test/host-src-hardening-stage96.test.cjs`、`Client/Desktop/test/host-wave84-security-and-persistence.test.cjs`、`Client/Desktop/test/runtime-diagnostics.test.cjs`、`Client/Desktop/test/settings-observation.test.cjs`、`中枢/AIDEBUG/operation-evidence.test.mjs`、`中枢/AIDEBUG/replays.cjs`、`中枢/AIDEBUG/situation.test.mjs`、`中枢/AIDEBUG/ui-outcomes.test.mjs`

链 `aidebug`：从实际程序与Core事实集中观察、留证、收集问题、正常退出，再集中修复并受影响复验。

- Next 验收从开发程序启动，绑定该次选定的资料目录、Core 和桌面宿主。
- 窗口操作核对进程和窗口句柄，程序截图核对实际视图，后台观察同一进程。
- 按原会话和代次核对回执，保持未知结果可回查。

实际场景：按模块影响选择，不能从地图推定通过。

链 `development`：从私人任务恢复，经有界代码上下文定位共同所有者，再以真实观察、持久分诊和对应复验形成开发闭环。

- 任务原文、证据和活动资源只保存在私人任务或工程外；上下文包只输出索引范围内导航，改来源和规则后必须失效。
- 检查点与分诊追加原件、保留旧证据；固定版本摘要防止覆盖，不执行记录中的动作或自动重放未知副作用。
- fixed与verified分开，复验必须沿原套件核验来源、场景、回执和实看；旧失败不能改写成通过。

实际场景：`floating-work-user`, `core-tool-visuals-user`, `theme-sessions-user`。

### live-reload-status.cjs

[Client/Desktop/host/live-reload-status.cjs](live-reload-status.cjs)

源码声明　`fs`、`path`、`officeRevision`、`maxHistory`、`createReloadMonitor`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/live-reload.test.cjs`

### live-services.cjs

[Client/Desktop/host/live-services.cjs](live-services.cjs)

源码声明　`fs`、`path`、`Module`、`nameKey`、`snapshot`、`compile`、`bindings`、`createLiveServices`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/live-services.test.cjs`

### main.cjs

[Client/Desktop/host/main.cjs](main.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`fs`、`crypto`、`decodeImage`、`appStartedAt`、`initial`、`root`、`edition`、`productName`、`officialPrograms`、`hasProgram`、`updatesEnabled`、`attachmentStore`、`imageLibrary`、`tipWindow`、`guardedSessions` 等 100 项

导入　`AIDEBUG/desktop-wire.cjs`、`AIDEBUG/settings-controls/run.cjs`、`Client/Desktop/host/agent-template-export.cjs`、`Client/Desktop/host/attachments.cjs`、`Client/Desktop/host/bridge.cjs`、`Client/Desktop/host/browser-bridge.cjs`、`Client/Desktop/host/browser.cjs`、`Client/Desktop/host/canvas-windows.cjs`、`Client/Desktop/host/center-bridge.cjs`、`Client/Desktop/host/center-diagnostics.cjs` 等 111 项

### media-preview.cjs

[Client/Desktop/host/media-preview.cjs](media-preview.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`mediaType`、`previewAttachmentMedia`

引用方　`Client/Desktop/host/main.cjs`

### mod-packages.cjs

[Client/Desktop/host/mod-packages.cjs](mod-packages.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`storage`、`hash`、`isUncOrDevice`、`hasControlChars`、`isWithinRoot`、`readPackageFile`、`readPackage`、`readEntrypointJSON`、`createModPackages`

导入　`Client/Desktop/host/tool-operations.cjs`、`Contracts/storage/paths.cjs`、`Halo/contract/definition.mjs`、`Program/runtime/desktop.cjs`、`Theme/contract/definition.mjs`、`Theme/runtime/assets.cjs`、`Theme/runtime/preview.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/native-program-verification.cjs`、`Client/Desktop/test/host-core-wave75.test.cjs`、`Client/Desktop/test/host-persistence-resilience.test.cjs`、`Client/Desktop/test/host-storage-theme-stage99.test.cjs`、`Client/Desktop/test/theme-host-wave108.test.cjs`、`Halo/test/packages.test.cjs`

### module-background-preload.cjs

[Client/Desktop/host/module-background-preload.cjs](module-background-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

### module-catalog.cjs

[Client/Desktop/host/module-catalog.cjs](module-catalog.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`entries`、`path`、`desktopOrder`、`position`、`MODULES`、`moduleSpec`

导入　`Program/official/catalog.cjs`

引用方　`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/host/module-drag-preview.cjs`、`Client/Desktop/host/module-order.cjs`、`Client/Desktop/host/module-runtime.cjs`、`Client/Desktop/host/software-api.cjs`、`Client/Desktop/test/canvas-windows.test.cjs`、`Client/Desktop/test/host-attachments-browser-stage98.test.cjs`、`Client/Desktop/test/titlebar-controls-electron.cjs`、`Client/Desktop/test/vex-desk-contract.test.cjs`

### module-dock.cjs

[Client/Desktop/host/module-dock.cjs](module-dock.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`registry`、`paths`、`walk`、`actions`、`board`、`queries`、`readOnly`、`steps`、`operations`、`schema`、`oneOf`、`string`、`choice`、`createHandlers`、`createModuleDock`

导入　`Client/Desktop/host/modules/registry.cjs`、`Client/Desktop/src/paths.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/canvas-windows.test.cjs`、`Client/Desktop/test/desktop-center-updates-wave123.test.cjs`、`Client/Desktop/test/link-observation.test.cjs`、`Client/Desktop/test/vex-desk-contract.test.cjs`、`中枢/AIDEBUG/cockpit.test.mjs`、`中枢/AIDEBUG/situation.test.mjs`

链 `aidebug`：从实际程序与Core事实集中观察、留证、收集问题、正常退出，再集中修复并受影响复验。

- Next 验收从开发程序启动，绑定该次选定的资料目录、Core 和桌面宿主。
- 窗口操作核对进程和窗口句柄，程序截图核对实际视图，后台观察同一进程。
- 按原会话和代次核对回执，保持未知结果可回查。

实际场景：按模块影响选择，不能从地图推定通过。

### module-drag-preload.cjs

[Client/Desktop/host/module-drag-preload.cjs](module-drag-preload.cjs)

源码声明　`start`

### module-drag-preview.cjs

[Client/Desktop/host/module-drag-preview.cjs](module-drag-preview.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`createModuleDragPreview`

导入　`Client/Desktop/host/module-catalog.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/module-drag-preview.test.cjs`

### module-order.cjs

[Client/Desktop/host/module-order.cjs](module-order.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`OPEN_NOFOLLOW_RDONLY`、`createModuleOrder`

导入　`Client/Desktop/host/module-catalog.cjs`、`Contracts/storage/ownership.cjs`、`Core/platform/config-file.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-servers-wave118.test.cjs`、`Client/Desktop/test/module-drag-preview.test.cjs`

### module-runtime.cjs

[Client/Desktop/host/module-runtime.cjs](module-runtime.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`createModuleRuntime`

导入　`Client/Desktop/host/module-catalog.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/canvas-windows.test.cjs`、`Client/Desktop/test/host-attachments-browser-stage98.test.cjs`、`Client/Desktop/test/vex-desk-contract.test.cjs`

### module-window.cjs

[Client/Desktop/host/module-window.cjs](module-window.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`moduleWindowSpec`、`bestWindowSize`、`restoreModuleBounds`

导入　`Client/Desktop/src/resources.cjs`

引用方　`Client/Desktop/host/browser.cjs`、`Client/Desktop/host/desk-park.cjs`、`Client/Desktop/host/dockable-view.cjs`、`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/browser-host.test.cjs`

### native-development.cjs

[Client/Desktop/host/native-development.cjs](native-development.cjs)

源码声明　`fs`、`path`、`os`、`binding`、`enabled`、`watchSources`

引用方　`Client/Desktop/host/main.cjs`

### native-modal.cjs

[Client/Desktop/host/native-modal.cjs](native-modal.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`channel`、`createNativeModal`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/browser-host.test.cjs`

### native-program-verification.cjs

[Client/Desktop/host/native-program-verification.cjs](native-program-verification.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`createNativeProgramVerification`

导入　`Client/Desktop/host/mod-packages.cjs`、`Program/official/catalog.cjs`

引用方　`Client/Desktop/host/main.cjs`

### observation.cjs

[Client/Desktop/host/observation.cjs](observation.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`validBinding`、`bindingKey`、`matches`、`scopedArguments`、`createObservationHub`、`createDefaultObservationHub`

导入　`Client/Desktop/ui/model.mjs`

引用方　`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-src-wave89-security-durability.test.cjs`

### official-account.cjs

[Client/Desktop/host/official-account.cjs](official-account.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`OFFICIAL`、`wiredAccountSessions`、`metadataRetryDelays`、`retryDelay`、`ACCOUNT_HOST`、`digest`、`tokenMetadata`、`officialLog`、`createOfficialAccount`

导入　`Client/Desktop/host/community.cjs`、`Client/Desktop/host/iris-workbench.cjs`、`Client/Desktop/host/shell-window.cjs`、`Client/Desktop/host/window-theme.cjs`、`Client/Desktop/src/catalog-store.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/model-catalog.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/provider-settings.cjs`、`Client/Desktop/src/user-connections.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/src/update-probe.cjs`、`Client/Desktop/test/community.test.cjs`、`Client/Desktop/test/desktop-program-stage117.test.cjs`、`Client/Desktop/test/host-wave84-security-and-persistence.test.cjs`、`Client/Desktop/test/iris-workbench.test.cjs`、`Client/Desktop/test/official-account.test.cjs`、`Client/Desktop/test/runtime-lifecycle-stage92.test.cjs`

### onboarding.cjs

[Client/Desktop/host/onboarding.cjs](onboarding.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`providers`、`cfg`、`api`、`createOnboarding`、`probeNative`

导入　`Client/Desktop/host/connection.cjs`、`Client/Desktop/src/api.cjs`、`Client/Desktop/src/bailian.cjs`、`Client/Desktop/src/catalog-store.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/native-protocols.cjs`、`Client/Desktop/src/provider-settings.cjs`、`Client/Desktop/src/provider-url.cjs` 等 11 项

引用方　`Client/Desktop/src/system-settings.cjs`、`Client/Desktop/test/theme-host-wave108.test.cjs`

### page-dialog-preload.cjs

[Client/Desktop/host/page-dialog-preload.cjs](page-dialog-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`install`

### page-dialog.cjs

[Client/Desktop/host/page-dialog.cjs](page-dialog.cjs)

源码声明　`path`、`wiredDialogSessions`、`wellFormed`、`askPageDialog`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/desktop-security-stage116.test.cjs`、`Client/Desktop/test/host-hardening-stage87.test.cjs`、`Client/Desktop/test/page-dialog-stage112.test.cjs`

### plugin-preload.cjs

[Client/Desktop/host/plugin-preload.cjs](plugin-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`modalToken`、`publishModal`

### plugins.cjs

[Client/Desktop/host/plugins.cjs](plugins.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`officialPrograms`、`officialTools`、`defaultDockSummaries`、`MODULE_SUMMARY`、`programUse`、`isUnsafePath`、`assertOrdinaryAncestors`、`normalizeIdList`、`createPlugins`

导入　`Client/Desktop/host/edition.cjs`、`Client/Desktop/host/json-storage.cjs`、`Contracts/storage/paths.cjs`、`Core/platform/config-file.cjs`、`Program/official/catalog.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-core-wave75.test.cjs`、`Client/Desktop/test/host-persistence-resilience.test.cjs`、`Client/Desktop/test/host-storage-theme-stage99.test.cjs`

### popup-material.cjs

[Client/Desktop/host/popup-material.cjs](popup-material.cjs)

源码声明　`os`、`applied`、`setPopupMaterial`

### popup-paint.cjs

[Client/Desktop/host/popup-paint.cjs](popup-paint.cjs)

源码声明　`createPopupPaint`

引用方　`Client/Desktop/host/surface-menu.cjs`、`Client/Desktop/host/tip-window.cjs`、`Client/Desktop/test/host-hardening-stage89.test.cjs`

### preload.cjs

[Client/Desktop/host/preload.cjs](preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`invoke`、`listen`

### preview-preload.cjs

[Client/Desktop/host/preview-preload.cjs](preview-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`install`

### profile.cjs

[Client/Desktop/host/profile.cjs](profile.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`cfg`、`identityPalette`、`recommendedKeys`、`forbiddenLayoutKeys`、`isUnsafePath`、`assertOrdinaryAncestors`、`createProfileStore`

导入　`Client/Desktop/host/center-revisions.cjs`、`Client/Desktop/host/program-wallpaper.cjs`、`Client/Desktop/src/resources.cjs`、`Client/Desktop/ui/chat-layout-schema.mjs`、`Core/platform/config-file.cjs`、`Halo/official/effects.mjs`、`Theme/runtime/media-preferences.cjs`

引用方　`Client/Desktop/host/browser.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/host/window-theme.cjs`、`Client/Desktop/src/role-profile.cjs`、`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/test/agent-sidebar.test.mjs`、`Client/Desktop/test/host-core-wave75.test.cjs`、`Client/Desktop/test/host-persistence-resilience.test.cjs`、`Client/Desktop/test/host-storage-theme-stage99.test.cjs`、`Client/Desktop/test/program-wallpaper.test.cjs` 等 11 项

### program-agent-overlay.cjs

[Client/Desktop/host/program-agent-overlay.cjs](program-agent-overlay.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`createProgramOverlayBridge`、`programShellCall`

导入　`Client/Desktop/host/file-drop-router.cjs`、`Client/Desktop/host/folded-overlay.cjs`、`Client/Desktop/host/window-theme.cjs`、`Contracts/program-partners.cjs`、`Halo/runtime/settings.cjs`

引用方　`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/canvas-windows.test.cjs`、`Client/Desktop/test/folded-lifecycle.test.cjs`、`Client/Desktop/test/window-session-ownership.test.cjs`

链 `native-chat`：共同聊天动效、原生几何及可见视口确认只有一个所有者。

- 先获得同一已就绪视口的源/目标坐标，再交接绘制；waiting时不露出旧完整布局。
- 反向从当前几何接续；隐藏、减少动效、scope切换、close释放原动画与观察器。
- 检查开始/中间/结束、DOM身份与原生实际可见性；节点有尺寸不代表已绘制。

实际场景：`core-upgrade-fold-user`, `layered-theme-user`。

### program-domains.cjs

[Client/Desktop/host/program-domains.cjs](program-domains.cjs)

源码声明　`programs`、`groups`、`domain`、`topLevel`

引用方　`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/main.cjs`

### program-drafts.cjs

[Client/Desktop/host/program-drafts.cjs](program-drafts.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`createProgramDrafts`

引用方　`Client/Desktop/host/canvas-windows.cjs`、`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/folded-overlay.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/test/window-session-ownership.test.cjs`

### program-evidence.cjs

[Client/Desktop/host/program-evidence.cjs](program-evidence.cjs)

源码声明　`permitted`、`category`、`outcome`、`failure`、`requestKey`、`createProgramEvidence`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/center-surface.test.cjs`、`Client/Desktop/test/code-project-ownership.test.cjs`、`Client/Desktop/test/program-evidence.test.cjs`

### program-service-authority.cjs

[Client/Desktop/host/program-service-authority.cjs](program-service-authority.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`ACTION_REQUIRED_TOOL`、`hasToolGrant`、`createProgramServiceAuthority`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-security-stage109.test.cjs`、`Client/Desktop/test/link-lino.test.cjs`、`Client/Desktop/test/link-participation.test.cjs`、`Client/Desktop/test/server-host-result.test.cjs`

链 `program`：程序定义、共同人机服务、固定Agent、独立OS会话、窗口与投影构成一套接入体系。

- 先复用服务和共同聊天；固定program_session与联系人OS sessions、任务、草稿和权限分开。
- 程序内操作真实程序本体，不重复自投影；其他会话按实际owner/实例投影。
- 不可凭包名/native字段授予官方权限；新包遵循原签名摘要、版本与安装生命周期。

实际场景：`program-agents-user`, `program-delegation-user`, `floating-work-user`。

### program-wallpaper.cjs

[Client/Desktop/host/program-wallpaper.cjs](program-wallpaper.cjs)

源码声明　`ranges`、`programs`、`record`、`checkProgram`、`checkField`、`mergeWalls`、`pinKeys`、`checkPins`、`projection`、`programWallpaper`、`corner`

导入　`Client/Desktop/ui/chat-layout-schema.mjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/profile.cjs`、`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/test/host-security-stage108.test.cjs`、`Client/Desktop/test/program-wallpaper.test.cjs`

### project-files.cjs

[Client/Desktop/host/project-files.cjs](project-files.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`LIMIT`、`META_LIMIT`、`RESERVED_NAME`、`isUnsafePath`、`failure`、`normPath`、`samePath`、`underPath`、`readPrivateText`、`writeDurable`、`moveFileExclusive`、`createProjectFiles`

导入　`Core/platform/config-file.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-hardening-stage89.test.cjs`、`Client/Desktop/test/host-persistence-resilience.test.cjs`、`Client/Desktop/test/host-src-hardening-stage96.test.cjs`、`Client/Desktop/test/host-wave84-security-and-persistence.test.cjs`

### project-index.cjs

[Client/Desktop/host/project-index.cjs](project-index.cjs)

源码声明　`fs`、`key`、`clean`、`MAX_JSON_BYTES`、`TRANSIENT`、`isTransient`、`pause`、`digest`、`RESERVED_WIN_SEG`、`canonicalCase`、`isUnsafePath`、`assertNoSymlinkAncestors`、`readRegularBytesOnce`、`readJSON`、`snapshotHashOnce`、`snapshotHash` 等 20 项

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/canvas-windows-electron.cjs`、`Client/Desktop/test/code-split.test.mjs`、`Client/Desktop/test/host-wave84-security-and-persistence.test.cjs`、`Client/Desktop/test/workspace-storage-wave125.test.cjs`、`Program/workspace/character-store.cjs`、`Program/workspace/desktop-store.cjs`

### prompts.cjs

[Client/Desktop/host/prompts.cjs](prompts.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`path`、`crypto`、`cfg`、`titles`、`createPromptEditor`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/prompt-sections.cjs`、`Client/Desktop/src/resources.cjs`、`Core/platform/config-file.cjs`

引用方　`Client/Desktop/src/role-profile.cjs`、`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/test/host-persistence-resilience.test.cjs`、`Client/Desktop/test/host-prompts-community-wave58.test.cjs`、`Client/Desktop/test/host-src-wave89-security-durability.test.cjs`、`Client/Desktop/test/prompt-sections.test.cjs`

### repository-updates.cjs

[Client/Desktop/host/repository-updates.cjs](repository-updates.cjs)

源码声明　`path`、`f`、`sha`、`revision`、`validDigest`、`repoName`、`createRepositoryUpdates`

导入　`Client/Desktop/src/managed-update-files.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/community.test.cjs`、`Client/Desktop/test/repository-updates.test.cjs`

### request-records.cjs

[Client/Desktop/host/request-records.cjs](request-records.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`OFFICIAL_HOST`、`MAX_SCAN_SESSIONS`、`OPEN_NOFOLLOW_RDONLY`、`num`、`compareAt`、`timingFields`、`OUTCOMES`、`USAGE_STATUSES`、`MAX_LEDGER_CACHE`、`ledgerCache`、`cacheLedger`、`safeCategory`、`readLedgerFileSync`、`imageSources`、`readLedger` 等 30 项

导入　`Contracts/storage/ownership.cjs`、`Contracts/storage/paths.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/src/sera.cjs`、`Client/Desktop/test/host-security-stage108.test.cjs`、`Client/Desktop/test/request-records.test.cjs`、`Client/Desktop/test/theme-desktop-wave114.test.cjs`、`中枢/AIDEBUG/cultivation-store.mjs`、`中枢/AIDEBUG/cultivation.test.mjs`、`中枢/AIDEBUG/deepseek-usage.test.mjs`、`中枢/AIDEBUG/runtime-telemetry.mjs`、`中枢/AIDEBUG/runtime-telemetry.test.mjs`

### resources.cjs

[Client/Desktop/host/resources.cjs](resources.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`hash`、`idPattern`、`consent`、`SENSITIVE_PUBLISH_NAME`、`SENSITIVE_PUBLISH_EXT`、`SENSITIVE_PUBLISH_SEG`、`OPEN_NOFOLLOW_RDONLY`、`plain`、`canonicalPath`、`isWithinRoot`、`assertPublishableFile`、`name`、`atomicBytes`、`atomic`、`openPlainRegular` 等 21 项

导入　`Client/Desktop/src/os-appearance.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/desktop-center-updates-wave123.test.cjs`、`Client/Desktop/test/desktop-security-stage116.test.cjs`、`Client/Desktop/test/host-lifecycle-and-streams.test.cjs`、`Client/Desktop/test/host-security-stage109.test.cjs`

### runtime-handoff.cjs

[Client/Desktop/host/runtime-handoff.cjs](runtime-handoff.cjs)

源码声明　`fs`、`path`、`SCHEMA`、`DEFAULT_MAX_AGE_MS`、`VALID_MODULE_ID`、`CHAT_KEY`、`chatKeys`、`chatRequest`、`windowOwners`、`canLeaveOffice`、`checkOfficeDraft`、`handoffFile`、`uniqueModules`、`computeHandoffPlan`、`rectangle`、`mainWindowState` 等 23 项

导入　`Client/Desktop/host/json-storage.cjs`、`Client/Desktop/src/paths.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-security-stage109.test.cjs`、`Client/Desktop/test/runtime-handoff.test.cjs`

### runtime-prompts.cjs

[Client/Desktop/host/runtime-prompts.cjs](runtime-prompts.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`resources`、`createRuntimePromptEditor`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/resources.cjs`、`Contracts/storage/profile.cjs`、`Core/platform/config-file.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/src/role-profile.cjs`、`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/test/host-prompts-community-wave58.test.cjs`、`Client/Desktop/test/host-src-wave89-security-durability.test.cjs`

### servers-program.cjs

[Client/Desktop/host/servers-program.cjs](servers-program.cjs)

源码声明　`path`、`loadModule`、`createServersAdapter`

导入　`Contracts/storage/paths.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/native-program-verification.test.cjs`

### settings-updates.cjs

[Client/Desktop/host/settings-updates.cjs](settings-updates.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`QUICK_STEPS`、`updateStatus`、`updateToolReply`、`createSettingsUpdates`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/community.test.cjs`、`Client/Desktop/test/snow-release.test.cjs`、`Client/Desktop/test/snow-updates.test.cjs`

### settings-watch.cjs

[Client/Desktop/host/settings-watch.cjs](settings-watch.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`watchSettings`

引用方　`Client/Desktop/host/main.cjs`

### shell-window-preload.cjs

[Client/Desktop/host/shell-window-preload.cjs](shell-window-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

### shell-window.cjs

[Client/Desktop/host/shell-window.cjs](shell-window.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`BAR`、`listening`、`listen`、`ShellWindow`

导入　`Theme/runtime/projection.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/official-account.cjs`、`Client/Desktop/test/desktop-security-stage116.test.cjs`、`Client/Desktop/test/desktop-ui-host-wave36.test.cjs`

### shutdown.cjs

[Client/Desktop/host/shutdown.cjs](shutdown.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`releaseServices`、`createShutdown`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/runtime-lifecycle-stage92.test.cjs`、`Client/Desktop/test/settings-startup.test.mjs`

### software-api.cjs

[Client/Desktop/host/software-api.cjs](software-api.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`operations`、`copy`、`createSoftwareAPI`

导入　`Client/Desktop/host/module-catalog.cjs`、`Client/Desktop/host/tool-operations.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-security-stage109.test.cjs`、`Client/Desktop/test/host-security-stage81.test.cjs`

### style-reload.cjs

[Client/Desktop/host/style-reload.cjs](style-reload.cjs)

源码声明　`fs`、`path`、`updateDocument`、`inside`、`regular`、`children`、`bounded`、`importIndex`、`watchStyles`

导入　`Program/official/catalog.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/style-reload.test.cjs`

### surface-lifecycle.cjs

[Client/Desktop/host/surface-lifecycle.cjs](surface-lifecycle.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`closeSurface`

引用方　`Client/Desktop/host/extensions.cjs`

### surface-menu-preload.cjs

[Client/Desktop/host/surface-menu-preload.cjs](surface-menu-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

### surface-menu.cjs

[Client/Desktop/host/surface-menu.cjs](surface-menu.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`createSurfaceMenu`

导入　`Client/Desktop/host/popup-paint.cjs`、`Client/Desktop/host/tip-window.cjs`、`Theme/runtime/projection.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-hardening-stage89.test.cjs`、`Client/Desktop/test/host-src-hardening-stage96.test.cjs`、`Client/Desktop/test/topbar-surface-menu.test.cjs`

### theme-image-decoder.cjs

[Client/Desktop/host/theme-image-decoder.cjs](theme-image-decoder.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`MAX_PIXELS`、`webpSize`、`render`、`createThemeImageDecoder`

导入　`Theme/runtime/official-library.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/host-hardening-stage89.test.cjs`、`Client/Desktop/test/host-src-hardening-stage96.test.cjs`

### theme-preset-files.cjs

[Client/Desktop/host/theme-preset-files.cjs](theme-preset-files.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`RESERVED_WIN_SEG`、`isUnsafePresetPath`、`ordinary`、`themePresetFile`

导入　`Theme/runtime/presets.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/desktop-security-stage116.test.cjs`、`Client/Desktop/test/desktop-storage-wave120.test.cjs`、`Client/Desktop/test/host-security-stage81.test.cjs`

### tip-preload.cjs

[Client/Desktop/host/tip-preload.cjs](tip-preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

### tip-window.cjs

[Client/Desktop/host/tip-window.cjs](tip-window.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`instances`、`trustedTipSender`、`listen`、`forget`、`createTipWindow`、`locate`、`listenTips`

导入　`Client/Desktop/host/popup-paint.cjs`、`Client/Desktop/ui/model-card.mjs`、`Client/Desktop/ui/preview-card.mjs`、`Client/Desktop/ui/tooltip-content.mjs`、`Theme/runtime/projection.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/surface-menu.cjs`、`Client/Desktop/test/desktop-host-preload-stage141.test.cjs`、`Client/Desktop/test/host-hardening-stage89.test.cjs`、`Client/Desktop/test/host-src-hardening-stage96.test.cjs`

### titlebar-drag.cjs

[Client/Desktop/host/titlebar-drag.cjs](titlebar-drag.cjs)

源码声明　`createTitlebarDrag`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/titlebar-drag.test.cjs`

### together-theme.cjs

[Client/Desktop/host/together-theme.cjs](together-theme.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`createTogetherTheme`

导入　`Client/Desktop/host/window-theme.cjs`、`Theme/runtime/projection.cjs`

引用方　`Client/Desktop/host/main.cjs`

### tool-operations.cjs

[Client/Desktop/host/tool-operations.cjs](tool-operations.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`error`、`clone`、`canonical`、`digest`、`isUnsafePath`、`assertOrdinaryAncestors`、`readRegularFile`、`createToolOperations`

导入　`Client/Desktop/host/json-storage.cjs`

引用方　`Client/Desktop/host/mod-packages.cjs`、`Client/Desktop/host/software-api.cjs`、`Client/Desktop/test/host-core-wave75.test.cjs`、`Client/Desktop/test/host-security-stage81.test.cjs`

### view-theme.cjs

[Client/Desktop/host/view-theme.cjs](view-theme.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`bundled`、`fontCache`、`fontCSS`、`appearanceCSS`、`followViewAppearance`

导入　`Client/Desktop/src/os-appearance.cjs`

引用方　`Client/Desktop/test/runtime-lifecycle-stage92.test.cjs`

### visual-readability.cjs

[Client/Desktop/host/visual-readability.cjs](visual-readability.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`visualReadability`

引用方　`Client/Desktop/host/live-diagnostics.cjs`

### window-theme.cjs

[Client/Desktop/host/window-theme.cjs](window-theme.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`sharedWatchers`、`createWindowTheme`

导入　`Client/Desktop/host/profile.cjs`、`Client/Desktop/src/os-appearance.cjs`

引用方　`Client/Desktop/host/browser.cjs`、`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/host/official-account.cjs`、`Client/Desktop/host/program-agent-overlay.cjs`、`Client/Desktop/host/together-theme.cjs`、`Client/Desktop/test/canvas-windows-electron.cjs`、`Client/Desktop/test/host-storage-theme-stage99.test.cjs`、`Client/Desktop/test/topbar-surface-menu.test.cjs`

### windows-program-identity.cjs

[Client/Desktop/host/windows-program-identity.cjs](windows-program-identity.cjs)

源码声明　`path`、`fs`、`programs`、`root`、`edition`、`productName`、`executable`、`appIdPrefix`、`pixels`、`appId`、`programEntry`、`programIcon`、`setProgramWindowIdentity`

导入　`Client/Desktop/host/edition.cjs`

引用方　`AIDEBUG/settings-controls/program-launchers.cjs`、`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/first-run.cjs`、`Client/Desktop/host/main.cjs`

## 原路径记录

下列文件已不在本目录。原路径只用于核对历史，移动和退役情况见工程地图。

- `apps.cjs`
- `control.cjs`
- `link-agent.cjs`
- `link-product.cjs`
- `link.cjs`
- `remote-link.cjs`
- `servers.cjs`
