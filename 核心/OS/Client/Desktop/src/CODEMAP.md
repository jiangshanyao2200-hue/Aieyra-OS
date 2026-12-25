<!-- Path index maintained by docs/维护索引.mjs -->
# Client/Desktop/src · 代码地图

参见 [Client/Desktop/src/AGENTS.md](AGENTS.md) 和[工程地图](../../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### agent-computer.cjs

[Client/Desktop/src/agent-computer.cjs](agent-computer.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`presentation`、`createComputer`

导入　`Client/Desktop/src/paths.cjs`、`Client/Desktop/src/window-presentation.cjs`、`Contracts/storage/ownership.cjs`

引用方　`Client/Desktop/src/service.cjs`

### agent-connections.cjs

[Client/Desktop/src/agent-connections.cjs](agent-connections.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`update`、`remove`、`edit`

导入　`Client/Desktop/src/bailian.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/provider-settings.cjs`、`Client/Desktop/src/provider-url.cjs`

引用方　`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/sera.cjs`、`Client/Desktop/src/system-settings.cjs`

### agent-interaction.cjs

[Client/Desktop/src/agent-interaction.cjs](agent-interaction.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`createInteraction`

导入　`Client/Desktop/src/paths.cjs`、`Client/Desktop/src/runtime-paths.cjs`

引用方　`Client/Desktop/src/service.cjs`

### api.cjs

[Client/Desktop/src/api.cjs](api.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`spec`、`crypto`、`endpointOf`、`requestURL`、`hintFor`、`readError`、`providerSessionHeaders`、`postJson`、`ping`、`sample`、`requestModel`、`listModels`

导入　`Client/Desktop/src/model-diagnostic-worker.cjs`、`Client/Desktop/src/provider-url.cjs`、`Client/Desktop/src/runtime-credential.cjs`、`Client/Desktop/src/spec.cjs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/capability-probe.cjs`、`Client/Desktop/src/model-diagnostics.cjs`、`Client/Desktop/src/service.cjs`、`Client/Desktop/src/system-settings.cjs`

### appearance-settings.cjs

[Client/Desktop/src/appearance-settings.cjs](appearance-settings.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`cfg`、`profileID`、`builtins`、`schemes`、`filePath`、`boolean`、`number`、`string`、`oneOf`、`color`、`dimension`、`fields`、`load`、`active`、`read` 等 17 项

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/jsonc.cjs`、`Client/Desktop/src/resources.cjs`

引用方　`Client/Desktop/src/system-settings.cjs`

### bailian.cjs

[Client/Desktop/src/bailian.cjs](bailian.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`DEFAULT_BASE_URL`、`matches`、`assertEndpoint`、`contextSource`、`millionContextModels`、`contextMetadata`、`thinkingModels`、`specs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/agent-connections.cjs`、`Client/Desktop/src/image-capabilities.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-catalog.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/provider-settings.cjs`

### browser-guard-preload.cjs

[Client/Desktop/src/browser-guard-preload.cjs](browser-guard-preload.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

### browser-page-preload.cjs

[Client/Desktop/src/browser-page-preload.cjs](browser-page-preload.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`loginFields`

### browser-runtime.cjs

[Client/Desktop/src/browser-runtime.cjs](browser-runtime.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`browserRuntimePath`、`runtime`、`officialServices`、`electron`、`dpapiPrefix`、`credentialStorage`

导入　`Client/Desktop/host/json-storage.cjs`、`Client/Desktop/src/interface-zoom.cjs`、`Client/Desktop/src/window-presentation.cjs`

引用方　`Client/Desktop/host/browser.cjs`

### browser-shell-preload.cjs

[Client/Desktop/src/browser-shell-preload.cjs](browser-shell-preload.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

### capability-probe.cjs

[Client/Desktop/src/capability-probe.cjs](capability-probe.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`caps`、`crypto`、`candidates`、`sample`、`probe`

导入　`Client/Desktop/src/api.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/parameter-descriptors.cjs`、`Client/Desktop/src/spec.cjs`

引用方　`Client/Desktop/src/provider-settings.cjs`

### catalog-store.cjs

[Client/Desktop/src/catalog-store.cjs](catalog-store.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`createStore`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/paths.cjs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/official-account.cjs`、`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/model-reference-sync.cjs`、`Client/Desktop/src/provider-settings.cjs`

### computer-use.ps1

[Client/Desktop/src/computer-use.ps1](computer-use.ps1)

### config.cjs

[Client/Desktop/src/config.cjs](config.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`path`、`crypto`、`spec`、`paths`、`KNOWN_KEYS`、`mtime`、`load`、`pickUnknown`、`save`、`saveUnlocked`、`saveUnlockedOwned`、`rememberKey`、`PROMPT_FILES`、`normalizePrompt`、`promptStatus`

导入　`Client/Desktop/host/center-revisions.cjs`、`Client/Desktop/src/paths.cjs`、`Client/Desktop/src/resources.cjs`、`Client/Desktop/src/spec.cjs`、`Contracts/storage/profile.cjs`、`Core/platform/config-file.cjs`

引用方　`AIDEBUG/chat-layout-scoped.cjs`、`AIDEBUG/contact-new-session.cjs`、`AIDEBUG/desktop-wire.cjs`、`AIDEBUG/home-inbox.cjs`、`AIDEBUG/settings-controls/coding-team.cjs`、`AIDEBUG/settings-controls/contact-action.cjs`、`AIDEBUG/settings-controls/desktop-review.cjs`、`AIDEBUG/settings-controls/routing-states.cjs`、`AIDEBUG/settings-controls/sera.cjs`、`Client/Desktop/host/connection.cjs` 等 43 项

### connection-recovery.cjs

[Client/Desktop/src/connection-recovery.cjs](connection-recovery.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`createRecovery`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/model-pool.cjs`

引用方　`Client/Desktop/src/system-settings.cjs`

### gateway-reference.cjs

[Client/Desktop/src/gateway-reference.cjs](gateway-reference.cjs)

源码声明　`endpoints`、`prices`、`number`、`tier`、`pricing`、`normalizeGateway`

引用方　`Client/Desktop/src/provider-settings.cjs`

### image-capabilities.cjs

[Client/Desktop/src/image-capabilities.cjs](image-capabilities.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`bailian`、`rules`、`matchingRules`、`features`、`verifiedProtocols`、`supportsImages`

导入　`Client/Desktop/src/bailian.cjs`、`Client/Desktop/ui/model-endpoint.mjs`

引用方　`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/native-protocols.cjs`、`Client/Desktop/src/provider-settings.cjs`、`Client/Desktop/test/deepseek-catalog.test.cjs`、`Client/Desktop/test/model-switch.test.cjs`、`scripts/model-routes.test.mjs`、`中枢/AIDEBUG/replays.cjs`、`中枢/AIDEBUG/runtime-health.mjs`

### interface-zoom-preload.cjs

[Client/Desktop/src/interface-zoom-preload.cjs](interface-zoom-preload.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

### interface-zoom.cjs

[Client/Desktop/src/interface-zoom.cjs](interface-zoom.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`MIN`、`clamp`、`fit`、`preferenceFile`、`readPreference`、`writePreference`、`controllers`、`forConfig`、`inherit`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/paths.cjs`、`Client/Desktop/src/settings-observation.cjs`

引用方　`AIDEBUG/settings-controls/drawer-context.cjs`、`Client/Desktop/host/browser.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/src/browser-runtime.cjs`、`Client/Desktop/src/main.cjs`、`Client/Desktop/src/matrix-window.cjs`、`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/src/styled-dialog.cjs`

### jsonc.cjs

[Client/Desktop/src/jsonc.cjs](jsonc.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`parse`

引用方　`Client/Desktop/src/appearance-settings.cjs`

### known-models.cjs

[Client/Desktop/src/known-models.cjs](known-models.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`bundled`、`catalog`、`prefersResponses`、`protocolFor`、`changeProtocol`、`lookup`、`upgrade`

导入　`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-catalog.cjs`、`Client/Desktop/src/provider-url.cjs`、`Client/Desktop/src/resources.cjs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-reference-sync.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/provider-settings.cjs`、`Client/Desktop/src/system-settings.cjs`、`Client/Desktop/test/model-switch.test.cjs`

### main.cjs

[Client/Desktop/src/main.cjs](main.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`styledDialog`、`cfg`、`paths`、`parseConfigArg`、`explicitConfig`、`configFile`、`interfaceLanguage`、`showError`、`knownMtime`、`win`、`watcher`、`confirmedClose`、`quitting`、`gotSingleInstance`、`createWindow` 等 18 项

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/interface-zoom.cjs`、`Client/Desktop/src/paths.cjs`、`Client/Desktop/src/service.cjs`、`Client/Desktop/src/styled-dialog.cjs`、`Contracts/storage/profile.cjs`

### managed-update-archive.cjs

[Client/Desktop/src/managed-update-archive.cjs](managed-update-archive.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`table`、`extractArchive`

导入　`Client/Desktop/src/managed-update-files.cjs`

引用方　`Client/Desktop/src/managed-updates.cjs`

### managed-update-bootstrap.cjs

[Client/Desktop/src/managed-update-bootstrap.cjs](managed-update-bootstrap.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`f`、`io`、`privatePath`、`pending`、`committed`、`metadata`、`current`、`acquire`、`destinationParent`、`promoteBootstrap`

导入　`Client/Desktop/src/managed-update-files.cjs`

引用方　`Client/Desktop/host/cloud-updates.cjs`

### managed-update-files.cjs

[Client/Desktop/src/managed-update-files.cjs](managed-update-files.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`path`、`hash`、`BOOTSTRAP`、`LEGACY_BOOTSTRAP`、`protectedName`、`moduleExecutables`、`spreadsheetTheme`、`promptSidecar`、`moduleLayout`、`declaredFiles`、`moduleSource`、`developmentLayout`、`developmentDocuments`、`protectedPath`、`publicConfig` 等 33 项

导入　`Contracts/resources/prompts.cjs`

引用方　`Client/Desktop/src/managed-update-archive.cjs`、`Client/Desktop/src/managed-update-bootstrap.cjs`、`Client/Desktop/src/managed-updates.cjs`、`Client/Desktop/src/update-integrity.cjs`、`Client/Desktop/test/snow-release.test.cjs`

### managed-updates.cjs

[Client/Desktop/src/managed-updates.cjs](managed-updates.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`f`、`fs`、`OFFICIAL`、`selectPackages`、`createManagedUpdates`、`bounded`、`run`

导入　`Client/Desktop/src/managed-update-archive.cjs`、`Client/Desktop/src/managed-update-files.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/src/service.cjs`、`Client/Desktop/src/update-probe.cjs`、`Client/Desktop/test/snow-release.test.cjs`

### matrix-window-preload.cjs

[Client/Desktop/src/matrix-window-preload.cjs](matrix-window-preload.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

### matrix-window-profile.cjs

[Client/Desktop/src/matrix-window-profile.cjs](matrix-window-profile.cjs)

源码声明　`fs`、`paths`、`prepare`、`confirm`

导入　`Client/Desktop/src/paths.cjs`、`Contracts/storage/ownership.cjs`

引用方　`Client/Desktop/src/matrix-window.cjs`、`Client/Desktop/test/computer-presentation.test.cjs`

### matrix-window.cjs

[Client/Desktop/src/matrix-window.cjs](matrix-window.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`config`、`presentation`、`bridge`、`socket`、`input`

导入　`Client/Desktop/src/interface-zoom.cjs`、`Client/Desktop/src/matrix-window-profile.cjs`、`Client/Desktop/src/window-presentation.cjs`

### media-parameters.cjs

[Client/Desktop/src/media-parameters.cjs](media-parameters.cjs)

源码声明　`catalog`、`fields`、`saved`、`projection`、`store`、`select`、`edit`

导入　`Client/Desktop/src/model-catalog.cjs`

引用方　`Client/Desktop/src/model-setup.cjs`

### model-capabilities.cjs

[Client/Desktop/src/model-capabilities.cjs](model-capabilities.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`bundled`、`catalog`、`labels`、`canonical`、`samplingKeys`、`isSampling`、`stripSampling`、`specs`、`forProfile`、`baseForProfile`、`get`、`checkValue`、`validate`、`edit`、`fields`、`apply` 等 17 项

导入　`Client/Desktop/src/bailian.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/model-catalog.cjs`、`Client/Desktop/src/model-reference-sync.cjs`、`Client/Desktop/src/parameter-descriptors.cjs`、`Client/Desktop/src/resources.cjs`、`Client/Desktop/src/spec.cjs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/capability-probe.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/model-catalog.cjs`、`Client/Desktop/src/model-diagnostics.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-reference-sync.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/native-config.cjs` 等 16 项

### model-catalog.cjs

[Client/Desktop/src/model-catalog.cjs](model-catalog.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`GATEWAY`、`snapshot`、`clone`、`thinkingKey`、`provider`、`indexedSource`、`indexes`、`reference`、`gatewayGPT`、`museKind`、`find`、`rule`、`nativeReference`、`canonicalID`、`capacityReference`、`contextLimit` 等 35 项

导入　`Client/Desktop/src/bailian.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/resources.cjs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/official-account.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/media-parameters.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-reference-sync.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/parameter-descriptors.cjs`、`Client/Desktop/src/provider-settings.cjs` 等 12 项

### model-data-center.cjs

[Client/Desktop/src/model-data-center.cjs](model-data-center.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`path`、`SNAPSHOT_FILE`、`SCHEMA_VERSION`、`TYPE_ORDER`、`finite`、`positive`、`clone`、`hasValue`、`own`、`cleanText`、`sourceMeta`、`normalizeModalities`、`modalityLabels`、`summaryZh`、`normalizedPrice` 等 35 项

### model-diagnostic-worker.cjs

[Client/Desktop/src/model-diagnostic-worker.cjs](model-diagnostic-worker.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`owners`、`withOwner`、`executable`、`request`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/resources.cjs`、`Client/Desktop/src/runtime-credential.cjs`

引用方　`Client/Desktop/src/api.cjs`、`Client/Desktop/src/service.cjs`

### model-diagnostics.cjs

[Client/Desktop/src/model-diagnostics.cjs](model-diagnostics.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`usage`、`text`、`complete`、`toolCalls`、`diagnose`

导入　`Client/Desktop/src/api.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-observation.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/spec.cjs`

引用方　`Client/Desktop/src/system-settings.cjs`

### model-observation.cjs

[Client/Desktop/src/model-observation.cjs](model-observation.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`observeUsage`、`observe`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/src/model-diagnostics.cjs`

### model-pool.cjs

[Client/Desktop/src/model-pool.cjs](model-pool.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`spec`、`caps`、`catalog`、`PARAM_KEYS`、`parameters`、`identity`、`connectionID`、`metadata`、`validateKeyHistory`、`withPoolDefaults`、`migrate`、`kindOf`、`usable`、`clearSubconscious`、`clearRoles` 等 25 项

导入　`Client/Desktop/src/bailian.cjs`、`Client/Desktop/src/image-capabilities.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-catalog.cjs`、`Client/Desktop/src/provider-settings.cjs`、`Client/Desktop/src/provider-url.cjs`、`Client/Desktop/src/role-media.cjs`、`Client/Desktop/src/spec.cjs`

引用方　`AIDEBUG/desktop-wire.cjs`、`AIDEBUG/settings-controls/coding-team.cjs`、`AIDEBUG/settings-controls/sera.cjs`、`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/official-account.cjs`、`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/agent-connections.cjs`、`Client/Desktop/src/capability-probe.cjs`、`Client/Desktop/src/connection-recovery.cjs`、`Client/Desktop/src/model-diagnostic-worker.cjs` 等 27 项

### model-reference-sync.cjs

[Client/Desktop/src/model-reference-sync.cjs](model-reference-sync.cjs)

源码声明　`endpoints`、`efforts`、`hasNumber`、`validID`、`price`、`normalize`、`download`、`match`、`apply`、`selected`、`parameterKeys`、`gpt62`、`withReference`、`template`、`fetchDirectory`、`referenceSync`

导入　`Client/Desktop/src/catalog-store.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-catalog.cjs`、`Client/Desktop/src/model-setup.cjs`

引用方　`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/test/model-reference.test.cjs`

### model-setup.cjs

[Client/Desktop/src/model-setup.cjs](model-setup.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`spec`、`mediaParameters`、`PRESETS`、`LEGACY`、`KNOWN`、`ROLE_KEYS`、`ROLE_TOOLS`、`SHELL_TOOLS`、`IMAGE`、`trim`、`sameBase`、`fixedProviders`、`isImageModel`、`mediaKind`、`source` 等 65 项

导入　`Agent/official/definitions.cjs`、`Client/Desktop/host/connection.cjs`、`Client/Desktop/src/agent-connections.cjs`、`Client/Desktop/src/bailian.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/image-capabilities.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/media-parameters.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-catalog.cjs` 等 18 项

引用方　`Agent/official/definitions.test.cjs`、`Client/Desktop/src/model-reference-sync.cjs`、`Client/Desktop/src/role-profile.cjs`、`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/src/sera.cjs`、`Client/Desktop/src/system-settings.cjs`、`Client/Desktop/test/model-catalog-failure.test.cjs`、`Client/Desktop/test/model-switch.test.cjs`、`中枢/AIDEBUG/replays.cjs`

### native-config.cjs

[Client/Desktop/src/native-config.cjs](native-config.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`caps`、`fields`

导入　`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/provider-settings.cjs`

引用方　`Client/Desktop/src/service.cjs`

### native-protocols.cjs

[Client/Desktop/src/native-protocols.cjs](native-protocols.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`buildRequest`、`endpointMissing`

导入　`Client/Desktop/src/image-capabilities.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/spec.cjs`

引用方　`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/spec.cjs`、`Client/Desktop/test/model-switch.test.cjs`

### os-appearance.cjs

[Client/Desktop/src/os-appearance.cjs](os-appearance.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

导入　`Theme/runtime/settings.cjs`

引用方　`Client/Desktop/host/resources.cjs`、`Client/Desktop/host/view-theme.cjs`、`Client/Desktop/host/window-theme.cjs`、`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/src/system-settings.cjs`

### parameter-descriptors.cjs

[Client/Desktop/src/parameter-descriptors.cjs](parameter-descriptors.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`reserved`、`nested`、`validate`、`apply`

导入　`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-catalog.cjs`

引用方　`Client/Desktop/src/capability-probe.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/spec.cjs`

### paths.cjs

[Client/Desktop/src/paths.cjs](paths.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`os`、`appRoot`、`userConfigPath`、`userPromptDir`、`profile`、`dataDir`、`privatePath`、`privateStorage`、`configCandidates`、`portableConfigPath`、`preparePortableConfig`、`resolveConfigPath`、`matrixDir`、`cfgHasFlatPrompt`、`resolvePromptDir`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/resources.cjs`、`Contracts/storage/paths.cjs`、`Contracts/storage/profile.cjs`

引用方　`AIDEBUG/desktop-wire.cjs`、`AIDEBUG/settings-controls/branches.cjs`、`AIDEBUG/settings-controls/navi-workbench.cjs`、`AIDEBUG/ui-probe/link.cjs`、`Client/Desktop/host/attachment-references.cjs`、`Client/Desktop/host/attachments.cjs`、`Client/Desktop/host/browser.cjs`、`Client/Desktop/host/center-bridge.cjs`、`Client/Desktop/host/center-revisions.cjs`、`Client/Desktop/host/composer-draft.cjs` 等 40 项

### preload.cjs

[Client/Desktop/src/preload.cjs](preload.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

### prompt-sections.cjs

[Client/Desktop/src/prompt-sections.cjs](prompt-sections.cjs)

源码声明　`fs`、`cfg`、`titles`、`ids`、`hash`、`clean`、`check`、`library`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/ui/prompt-sections.mjs`

引用方　`Client/Desktop/host/prompts.cjs`

### provider-settings.cjs

[Client/Desktop/src/provider-settings.cjs](provider-settings.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`bundled`、`bailian`、`reviewed`、`PROVIDERS`、`tr`、`identity`、`provider`、`profileID`、`catalogID`、`endpointProtocols`、`declaredProtocols`、`inferProtocol`、`normalizeCustomCatalog`、`textRequest`、`jsonRequest` 等 23 项

导入　`Client/Desktop/src/bailian.cjs`、`Client/Desktop/src/capability-probe.cjs`、`Client/Desktop/src/catalog-store.cjs`、`Client/Desktop/src/gateway-reference.cjs`、`Client/Desktop/src/image-capabilities.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-catalog.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/provider-url.cjs` 等 12 项

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/official-account.cjs`、`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/agent-connections.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/native-config.cjs`、`Client/Desktop/src/service.cjs`、`Client/Desktop/src/system-settings.cjs`、`Client/Desktop/test/deepseek-catalog.test.cjs`

### provider-url.cjs

[供应商接口地址校验与归一化](provider-url.cjs)。

源码声明　`protocols`、`routes`、`addressProtocol`、`baseURL`、`isLoopbackURL`

导入　`Client/Desktop/ui/model-endpoint.mjs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/agent-connections.cjs`、`Client/Desktop/src/api.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/provider-settings.cjs`、`Client/Desktop/src/runtime-credential.cjs`、`Client/Desktop/src/system-settings.cjs` 等 11 项

### release-check.cjs

[Client/Desktop/src/release-check.cjs](release-check.cjs)

源码声明　`fs`、`localRelease`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/snow-release.test.cjs`

### resources.cjs

[Client/Desktop/src/resources.cjs](resources.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`cache`、`crypto`、`promptIndexes`、`root`、`read`、`defaults`、`promptIndex`、`promptPath`、`runtimeOverrideRoot`、`prompt`、`releaseStage`

导入　`Contracts/resources/prompts.cjs`、`Contracts/storage/profile.cjs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/host/module-window.cjs`、`Client/Desktop/host/profile.cjs`、`Client/Desktop/host/prompts.cjs`、`Client/Desktop/host/runtime-prompts.cjs`、`Client/Desktop/src/appearance-settings.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/model-capabilities.cjs` 等 21 项

### role-media.cjs

[Client/Desktop/src/role-media.cjs](role-media.cjs)

源码声明　`fs`、`artist`、`object`、`validID`、`validChoice`、`validate`、`contacts`、`contact`、`primary`、`selections`、`describe`、`merge`、`assign`

导入　`Client/Desktop/src/paths.cjs`

引用方　`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/sera.cjs`

### role-profile.cjs

[Client/Desktop/src/role-profile.cjs](role-profile.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`cfg`、`MEDIA_TARGETS`、`ROLES`、`createRoleProfile`

导入　`Client/Desktop/host/profile.cjs`、`Client/Desktop/host/prompts.cjs`、`Client/Desktop/host/runtime-prompts.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/paths.cjs`、`Client/Desktop/src/resources.cjs`、`Client/Desktop/ui/prompt-sections.mjs`、`Theme/runtime/media-preferences.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/src/sera.cjs`、`Client/Desktop/src/system-settings.cjs`

### runtime-credential.cjs

[Client/Desktop/src/runtime-credential.cjs](runtime-credential.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`identity`、`keyFor`

导入　`Client/Desktop/src/provider-url.cjs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/src/api.cjs`、`Client/Desktop/src/model-diagnostic-worker.cjs`、`Client/Desktop/test/model-switch.test.cjs`

### runtime-paths.cjs

[Client/Desktop/src/runtime-paths.cjs](runtime-paths.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`electronPath`

引用方　`Client/Desktop/src/agent-interaction.cjs`

### self-settings.cjs

[Client/Desktop/src/self-settings.cjs](self-settings.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`cfg`、`appearance`、`hash`、`object`、`scopes`、`roleFields`、`fieldType`、`error`、`mergeObject`、`publicValue`、`createSelfSettings`

导入　`Client/Desktop/host/profile.cjs`、`Client/Desktop/host/program-wallpaper.cjs`、`Client/Desktop/host/prompts.cjs`、`Client/Desktop/host/runtime-prompts.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/interface-zoom.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/os-appearance.cjs`、`Client/Desktop/src/paths.cjs` 等 17 项

引用方　`Client/Desktop/src/sera.cjs`、`Client/Desktop/src/system-settings.cjs`、`Client/Desktop/test/settings-snow.test.cjs`

### sera.cjs

[Client/Desktop/src/sera.cjs](sera.cjs)

源码声明　`cfg`、`object`、`take`、`scopes`、`definitions`、`forbidden`、`defaults`、`permitted`、`page`、`connectionData`、`editableFields`、`modelFields`、`modelData`、`modelView`、`connectionEdit`、`pages` 等 18 项

导入　`Client/Desktop/host/request-records.cjs`、`Client/Desktop/src/agent-connections.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/paths.cjs`、`Client/Desktop/src/role-media.cjs`、`Client/Desktop/src/role-profile.cjs`、`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/src/spec.cjs`

引用方　`Client/Desktop/src/system-settings.cjs`、`Client/Desktop/test/program-wallpaper.test.cjs`

### service.cjs

[Client/Desktop/src/service.cjs](service.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`spec`、`cfg`、`api`、`pool`、`assertCloneable`、`createService`、`interaction`、`computer`、`handlers`、`updates`、`providers`、`rendererSettings`、`uiResult`、`system`

导入　`Client/Desktop/src/agent-computer.cjs`、`Client/Desktop/src/agent-interaction.cjs`、`Client/Desktop/src/api.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/managed-updates.cjs`、`Client/Desktop/src/model-diagnostic-worker.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/native-config.cjs`、`Client/Desktop/src/provider-settings.cjs`、`Client/Desktop/src/settings-draft.cjs` 等 12 项

引用方　`AIDEBUG/settings-controls/computer-check.cjs`、`Client/Desktop/src/main.cjs`、`Client/Desktop/src/terminal-server.cjs`、`Client/Desktop/src/update-probe.cjs`

### session-model.cjs

[Client/Desktop/src/session-model.cjs](session-model.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`cfg`、`filename`、`read`、`select`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/model-pool.cjs`

引用方　`Client/Desktop/src/system-settings.cjs`

### sessions.cjs

[Client/Desktop/src/sessions.cjs](sessions.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`path`、`readline`、`validID`、`fileFor`、`active`、`describe`、`list`、`restore`

导入　`Client/Desktop/src/paths.cjs`

引用方　`Client/Desktop/src/terminal-server.cjs`

### settings-draft.cjs

[Client/Desktop/src/settings-draft.cjs](settings-draft.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`pool`、`stable`、`comparable`、`dirty`

导入　`Client/Desktop/src/model-pool.cjs`

引用方　`Client/Desktop/src/service.cjs`

### settings-observation.cjs

[Client/Desktop/src/settings-observation.cjs](settings-observation.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`targets`、`location`、`owned`、`drop`、`retire`、`receiptFile`、`release`、`cleanupRegistered`、`acknowledge`、`observed`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/paths.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/src/interface-zoom.cjs`、`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/test/settings-observation.test.cjs`

### settings-recovery.cjs

[Client/Desktop/src/settings-recovery.cjs](settings-recovery.cjs)

源码声明　`fs`、`valid`、`digest`、`max`、`active`、`createRecovery`

导入　`Client/Desktop/src/config.cjs`

引用方　`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/test/sera.test.cjs`、`Client/Desktop/test/settings-recovery.test.cjs`

### settings-runtime.cjs

[Client/Desktop/src/settings-runtime.cjs](settings-runtime.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`fields`、`validateType`、`merge`、`createRuntimeStore`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/resources.cjs`

引用方　`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/test/settings-snow.test.cjs`

### spec.cjs

[Client/Desktop/src/spec.cjs](spec.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`MAX_TOKENS_LIMIT`、`MAX_TOKENS_THINK`、`MAX_TOKENS_PLAIN`、`TOP_P_MIN`、`TOP_P_MAX`、`TEMP_MIN`、`TEMP_MAX`、`DEFAULT_BASE_URL`、`EFFORT_CANONICAL`、`EFFORT_ALIASES`、`EFFORTS`、`EFFORT_HELP`、`MODELS`、`LEGACY_MODEL_ALIASES`、`MODEL_IDS`、`lookupModel` 等 35 项

导入　`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/native-protocols.cjs`、`Client/Desktop/src/parameter-descriptors.cjs`、`Client/Desktop/src/resources.cjs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/src/api.cjs`、`Client/Desktop/src/capability-probe.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-diagnostics.cjs`、`Client/Desktop/src/model-pool.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/src/native-protocols.cjs`、`Client/Desktop/src/provider-settings.cjs` 等 18 项

### startup-error.cjs

[Client/Desktop/src/startup-error.cjs](startup-error.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`message`

导入　`Client/Desktop/src/styled-dialog.cjs`

### styled-dialog-preload.cjs

[Client/Desktop/src/styled-dialog-preload.cjs](styled-dialog-preload.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

### styled-dialog.cjs

[Client/Desktop/src/styled-dialog.cjs](styled-dialog.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`dialogs`、`show`

导入　`Client/Desktop/src/interface-zoom.cjs`、`Client/Desktop/src/window-presentation.cjs`

引用方　`Client/Desktop/src/main.cjs`、`Client/Desktop/src/startup-error.cjs`

### system-settings.cjs

[Client/Desktop/src/system-settings.cjs](system-settings.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`path`、`crypto`、`cfg`、`spec`、`pool`、`capabilities`、`catalog`、`sessionModels`、`version`、`parameters`、`redact`、`profiles`、`activate`、`snapshotActive`、`prepareUISettings` 等 19 项

导入　`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/agent-connections.cjs`、`Client/Desktop/src/api.cjs`、`Client/Desktop/src/appearance-settings.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/connection-recovery.cjs`、`Client/Desktop/src/known-models.cjs`、`Client/Desktop/src/model-capabilities.cjs`、`Client/Desktop/src/model-catalog.cjs` 等 22 项

引用方　`Client/Desktop/src/service.cjs`、`Client/Desktop/test/model-reference.test.cjs`、`Client/Desktop/test/sera.test.cjs`

### terminal-server.cjs

[Client/Desktop/src/terminal-server.cjs](terminal-server.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`http`、`crypto`、`fs`、`path`、`paths`、`cfg`、`sessions`、`startServer`

导入　`AIDEBUG/settings-controls/catalog-fixture.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/paths.cjs`、`Client/Desktop/src/service.cjs`、`Client/Desktop/src/sessions.cjs`、`Contracts/storage/profile.cjs`

### update-integrity.cjs

[Client/Desktop/src/update-integrity.cjs](update-integrity.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`files`、`moduleName`、`inspect`、`createIntegrity`

导入　`Client/Desktop/src/managed-update-files.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/update-integrity.test.cjs`

### update-probe.cjs

[Client/Desktop/src/update-probe.cjs](update-probe.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`temp`、`config`、`service`

导入　`Client/Desktop/host/bridge.cjs`、`Client/Desktop/host/community.cjs`、`Client/Desktop/host/official-account.cjs`、`Client/Desktop/src/managed-updates.cjs`、`Client/Desktop/src/service.cjs`、`Client/Desktop/ui/model.mjs`、`Client/Desktop/ui/status.mjs`

### user-connections.cjs

[Client/Desktop/src/user-connections.cjs](user-connections.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`GATEWAY`、`SLOTS`、`gateway`、`isAieyra`、`slot`、`matches`、`find`、`persist`、`draft`、`cache`、`disconnectOfficialAccount`

导入　`Client/Desktop/src/config.cjs`、`Client/Desktop/src/model-pool.cjs`

引用方　`Client/Desktop/host/connection.cjs`、`Client/Desktop/host/official-account.cjs`、`Client/Desktop/host/onboarding.cjs`、`Client/Desktop/src/model-setup.cjs`

### window-presentation.cjs

[Client/Desktop/src/window-presentation.cjs](window-presentation.cjs) · desktop.src · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`mode`、`apply`

引用方　`Client/Desktop/host/browser.cjs`、`Client/Desktop/src/agent-computer.cjs`、`Client/Desktop/src/browser-runtime.cjs`、`Client/Desktop/src/matrix-window.cjs`、`Client/Desktop/src/styled-dialog.cjs`、`Client/Desktop/src/system-settings.cjs`

## 原路径记录

下列文件已不在本目录。原路径只用于核对历史，移动和退役情况见工程地图。

- `agent-browser-host.cjs`
- `browser-bookmarks.cjs`
- `browser-control.cjs`
- `browser-permissions.cjs`
- `browser-preferences.cjs`
- `browser-profiles.cjs`
- `browser-semantics.cjs`
- `browser-storage-lease.cjs`
- `user-updates.cjs`
