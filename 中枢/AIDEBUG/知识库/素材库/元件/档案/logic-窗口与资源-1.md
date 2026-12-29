# 功能 · 窗口与资源

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## manifest.json

`核心/OS/Client/Desktop/assets/fonts/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## identity.json

`核心/OS/Client/Desktop/assets/programs/identity.json`

产品与共享层 · 符号清单 · 直接引用 program-launchers.cjs、extensions.cjs、first-run.cjs、plugins.cjs、program-domains.cjs 等 6 处

```text
1.1　模块 identity.json
```

## activity-view.js

`核心/OS/Client/Desktop/renderer/activity-view.js`

产品与共享层 · 符号清单

```text
113.62　公共接口 Timeline
```

## agent-computer.cjs

`核心/OS/Client/Desktop/src/agent-computer.cjs`

产品与共享层 · 符号清单 · 直接引用 service.cjs

```text
189.17　公共接口 createComputer
```

## agent-connections.cjs

`核心/OS/Client/Desktop/src/agent-connections.cjs`

产品与共享层 · 符号清单 · 直接引用 model-setup.cjs、sera.cjs、system-settings.cjs

```text
72.17　公共接口 update
72.24　公共接口 edit
72.29　公共接口 remove
```

## agent-interaction.cjs

`核心/OS/Client/Desktop/src/agent-interaction.cjs`

产品与共享层 · 符号清单 · 直接引用 service.cjs

```text
90.17　公共接口 createInteraction
```

## api.cjs

`核心/OS/Client/Desktop/src/api.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、onboarding.cjs、capability-probe.cjs、model-diagnostics.cjs、service.cjs 等 6 处

```text
313.3　公共接口 providerSessionHeaders
314.3　公共接口 normalizeBaseUrl
315.3　公共接口 endpointOf
316.3　公共接口 hintFor
317.3　公共接口 ping
318.3　公共接口 sample
319.3　公共接口 requestModel
320.3　公共接口 listModels
321.3　公共接口 redactSecrets
322.3　公共接口 requestPreview
```

## appearance-settings.cjs

`核心/OS/Client/Desktop/src/appearance-settings.cjs`

产品与共享层 · 符号清单 · 直接引用 system-settings.cjs

```text
148.17　公共接口 read
148.22　公共接口 update
```

## bailian.cjs

`核心/OS/Client/Desktop/src/bailian.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、onboarding.cjs、agent-connections.cjs、image-capabilities.cjs、model-capabilities.cjs 等 9 处

```text
37.17　公共接口 DEFAULT_BASE_URL
37.34　公共接口 matches
37.42　公共接口 assertEndpoint
37.57　公共接口 specs
37.63　公共接口 contextMetadata
```

## browser-guard-preload.cjs

`核心/OS/Client/Desktop/src/browser-guard-preload.cjs`

产品与共享层 · 符号清单

```text
15.2　消息链路 ipcRenderer.on　channel
16.13　消息链路 ipcRenderer.removeListener　channel
18.1　消息链路 contextBridge.exposeInMainWorld　'aieyraTakeover'
18.54　消息链路 ipcRenderer.send　'agent-browser:takeover'
19.1　消息链路 contextBridge.exposeInMainWorld　'aieyraBrowserIcon'
20.11　消息链路 ipcRenderer.send　'agent-browser:programIcon'
```

## browser-page-preload.cjs

`核心/OS/Client/Desktop/src/browser-page-preload.cjs`

产品与共享层 · 符号清单

```text
14.2　消息链路 contextBridge.executeInMainWorld　{func:()=>{delete window.prompt;}}
15.2　消息链路 contextBridge.exposeInMainWorld　'prompt'
15.66　消息链路 ipcRenderer.sendSync　'agent-browser:page-prompt'
79.3　消息链路 ipcRenderer.sendSync　'agent-browser:password-candidate'
82.54　消息链路 ipcRenderer.send　'agent-browser:password-page'
84.2　消息链路 ipcRenderer.on　'agent-browser:password-fill'
85.29　消息链路 ipcRenderer.send　'agent-browser:password-fill-complete'
169.9　消息链路 ipcRenderer.invoke('workspace:dropFiles',{paths,files:[]}).catch　()=>{}
169.9　消息链路 ipcRenderer.invoke　'workspace:dropFiles'
```

## browser-runtime.cjs

`核心/OS/Client/Desktop/src/browser-runtime.cjs`

产品与共享层 · 符号清单 · 直接引用 browser.cjs、growth-device.cjs

```text
132.17　公共接口 createBrowserRuntime
137.4　公共接口 wrapBrowserElectron
137.24　公共接口 isRemoteHttp
137.37　公共接口 credentialStorage
```

## browser-shell-preload.cjs

`核心/OS/Client/Desktop/src/browser-shell-preload.cjs`

产品与共享层 · 符号清单

```text
15.2　消息链路 ipcRenderer.on　channel
16.13　消息链路 ipcRenderer.removeListener　channel
18.1　消息链路 contextBridge.exposeInMainWorld　'aieyraBrowserActivity'
19.1　消息链路 contextBridge.exposeInMainWorld　'aieyraBrowserTitlebar'
19.126　消息链路 ipcRenderer.send　'agent-browser:focusIcon'
20.1　消息链路 contextBridge.exposeInMainWorld　'aieyraBrowser'
21.13　消息链路 ipcRenderer.invoke　'ui:tip'
23.17　消息链路 ipcRenderer.send　'agent-browser:command'
25.16　消息链路 ipcRenderer.send　'agent-browser:layout'
26.28　消息链路 ipcRenderer.send　'agent-browser:backdrop-painted'
```

## capability-probe.cjs

`核心/OS/Client/Desktop/src/capability-probe.cjs`

产品与共享层 · 符号清单 · 直接引用 provider-settings.cjs

```text
54.17　公共接口 probe
54.23　公共接口 candidates
```

## catalog-store.cjs

`核心/OS/Client/Desktop/src/catalog-store.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、official-account.cjs、onboarding.cjs、model-reference-sync.cjs、provider-settings.cjs

```text
69.17　公共接口 createStore
```

## computer-input.cs

`核心/OS/Client/Desktop/src/computer-input.cs`

产品与共享层 · 符号清单

```text
236.17　协议分支 CTRL
237.17　协议分支 SHIFT
238.17　协议分支 ALT
```

## config.cjs

`核心/OS/Client/Desktop/src/config.cjs`

产品与共享层 · 符号清单 · 直接引用 handover.cjs、live-coding-suite.cjs、partners-members.cjs、replays.cjs、sera.cjs 等 43 处

```text
319.3　公共接口 KNOWN_KEYS
320.3　公共接口 PROMPT_FILES
321.3　公共接口 load
322.3　公共接口 save
323.3　公共接口 update
324.3　公共接口 version
325.3　公共接口 withWriteLock
326.3　公共接口 mtime
327.3　公共接口 rememberKey
328.3　公共接口 promptStatus
329.3　公共接口 normalizePrompt
```

## connection-recovery.cjs

`核心/OS/Client/Desktop/src/connection-recovery.cjs`

产品与共享层 · 符号清单 · 直接引用 system-settings.cjs

```text
81.17　公共接口 createRecovery
```

## gateway-reference.cjs

`核心/OS/Client/Desktop/src/gateway-reference.cjs`

产品与共享层 · 符号清单 · 直接引用 provider-settings.cjs

```text
64.17　公共接口 normalizeGateway
```

## image-capabilities.cjs

`核心/OS/Client/Desktop/src/image-capabilities.cjs`

产品与共享层 · 符号清单 · 直接引用 replays.cjs、runtime-health.mjs、model-pool.cjs、model-setup.cjs、native-protocols.cjs 等 6 处

```text
30.17　公共接口 supportsImages
30.32　公共接口 features
30.41　公共接口 verifiedProtocols
```

## interface-zoom-preload.cjs

`核心/OS/Client/Desktop/src/interface-zoom-preload.cjs`

产品与共享层 · 符号清单

```text
14.1　消息链路 ipcRenderer.invoke('aieyra-ui-zoom:enabled').then(enabled=>{ if(!enabled)return; window.addEventListener('wheel',event=>{ if(!e…　()=>{}
14.1　消息链路 ipcRenderer.invoke('aieyra-ui-zoom:enabled').then　enabled=>{ if(!enabled)return; window.addEventListener('wheel',event=>{ if(!event.isTrusted||!event.ctrlKey||!Number.isFinite(e…
14.1　消息链路 ipcRenderer.invoke　'aieyra-ui-zoom:enabled'
21.3　消息链路 ipcRenderer.send　'aieyra-ui-zoom:change'
26.73　消息链路 ipcRenderer.send　'aieyra-ui-zoom:change'
```

## interface-zoom.cjs

`核心/OS/Client/Desktop/src/interface-zoom.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-link.cjs、drawer-context.cjs、browser.cjs、main.cjs、browser-runtime.cjs 等 9 处

```text
165.4　消息链路 ipcMain.handle　'aieyra-ui-zoom:enabled'
166.4　消息链路 ipcMain.on　'aieyra-ui-zoom:change'
224.17　公共接口 MIN
224.21　公共接口 MAX
224.25　公共接口 STEP
224.30　公共接口 clamp
224.36　公共接口 fit
224.40　公共接口 preferenceFile
224.55　公共接口 readPreference
224.70　公共接口 writePreference
224.86　公共接口 forConfig
224.96　公共接口 inherit
```

## jsonc.cjs

`核心/OS/Client/Desktop/src/jsonc.cjs`

产品与共享层 · 符号清单 · 直接引用 appearance-settings.cjs

```text
39.17　公共接口 parse
```

## known-models.cjs

`核心/OS/Client/Desktop/src/known-models.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、model-capabilities.cjs、model-pool.cjs、model-reference-sync.cjs、model-setup.cjs 等 7 处

```text
98.17　公共接口 lookup
98.24　公共接口 upgrade
98.32　公共接口 protocolFor
98.44　公共接口 changeProtocol
```

## main.cjs

`核心/OS/Client/Desktop/src/main.cjs`

产品与共享层 · 符号清单

```text
208.3　消息链路 ipcMain.handle　'win:close-confirmed'
213.3　消息链路 ipcMain.handle　'win:confirm-discard'
222.5　消息链路 ipcMain.handle　method
237.3　消息链路 ipcMain.handle　'win:action'
```

## managed-update-archive.cjs

`核心/OS/Client/Desktop/src/managed-update-archive.cjs`

产品与共享层 · 符号清单 · 直接引用 managed-updates.cjs

```text
57.17　公共接口 extractArchive
```

## managed-update-bootstrap.cjs

`核心/OS/Client/Desktop/src/managed-update-bootstrap.cjs`

产品与共享层 · 符号清单 · 直接引用 cloud-updates.cjs

```text
171.17　公共接口 promoteBootstrap
```

## managed-update-files.cjs

`核心/OS/Client/Desktop/src/managed-update-files.cjs`

产品与共享层 · 符号清单 · 直接引用 repository-updates.cjs、managed-update-archive.cjs、managed-update-bootstrap.cjs、managed-updates.cjs、update-integrity.cjs

```text
260.17　公共接口 diskFS
260.27　公共接口 BOOTSTRAP
260.37　公共接口 hash
260.42　公共接口 safeName
260.51　公共接口 plainPath
260.61　公共接口 fileMeta
260.70　公共接口 fileHash
260.79　公共接口 read
260.84　公共接口 validateFiles
260.98　公共接口 verifySigned
260.111　公共接口 inventory
260.121　公共接口 inventoryAsync
260.136　公共接口 sourceNames
260.148　公共接口 same
260.153　公共接口 compare
260.161　公共接口 atomicJSON
260.172　公共接口 requireSpace
260.185　公共接口 fileIdentity
```

## managed-updates.cjs

`核心/OS/Client/Desktop/src/managed-updates.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、service.cjs、update-probe.cjs

```text
706.17　公共接口 createManagedUpdates
```

## matrix-window-preload.cjs

`核心/OS/Client/Desktop/src/matrix-window-preload.cjs`

产品与共享层 · 符号清单

```text
12.1　消息链路 contextBridge.exposeInMainWorld　'matrix'
12.51　消息链路 ipcRenderer.invoke　'matrix:call'
12.98　消息链路 ipcRenderer.invoke　'matrix:locale'
12.144　消息链路 ipcRenderer.send　'matrix:close'
12.248　消息链路 ipcRenderer.on　'matrix:presentation'
12.295　消息链路 ipcRenderer.send　'matrix:presentation-ready'
12.352　消息链路 ipcRenderer.removeListener　'matrix:presentation'
12.495　消息链路 ipcRenderer.on　'matrix:visibility'
12.540　消息链路 ipcRenderer.send　'matrix:visibility-ready'
12.595　消息链路 ipcRenderer.removeListener　'matrix:visibility'
```

## matrix-window-profile.cjs

`核心/OS/Client/Desktop/src/matrix-window-profile.cjs`

产品与共享层 · 符号清单 · 直接引用 matrix-window.cjs

```text
34.17　公共接口 prepare
34.25　公共接口 confirm
```

## matrix-window.cjs

`核心/OS/Client/Desktop/src/matrix-window.cjs`

产品与共享层 · 符号清单

```text
72.3　消息链路 ipcMain.handle　'matrix:call'
84.3　消息链路 ipcMain.handle　'matrix:locale'
85.3　消息链路 ipcMain.on　'matrix:close'
86.3　消息链路 ipcMain.on　'matrix:presentation-ready'
89.3　消息链路 ipcMain.on　'matrix:visibility-ready'
```

## media-parameters.cjs

`核心/OS/Client/Desktop/src/media-parameters.cjs`

产品与共享层 · 符号清单 · 直接引用 model-setup.cjs

```text
81.19　公共接口 projection
81.31　公共接口 select
81.39　公共接口 edit
```

## model-capabilities.cjs

`核心/OS/Client/Desktop/src/model-capabilities.cjs`

产品与共享层 · 符号清单 · 直接引用 matrix-vision-params.mjs、connection.cjs、onboarding.cjs、capability-probe.cjs、known-models.cjs 等 16 处

```text
220.17　公共接口 specs
220.23　公共接口 forProfile
220.34　公共接口 get
220.38　公共接口 edit
220.43　公共接口 validate
220.52　公共接口 fields
220.59　公共接口 apply
220.65　公共接口 checkValue
220.76　公共接口 labels
220.83　公共接口 bundled
220.116　公共接口 isSampling
220.127　公共接口 stripSampling
```

## model-catalog.cjs

`核心/OS/Client/Desktop/src/model-catalog.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、official-account.cjs、known-models.cjs、media-parameters.cjs、model-capabilities.cjs 等 11 处

```text
304.17　公共接口 museKind
304.26　公共接口 provider
304.35　公共接口 gatewayGPT
304.46　公共接口 find
304.51　公共接口 rule
304.56　公共接口 nativeReference
304.72　公共接口 canonicalID
304.84　公共接口 capacityReference
304.102　公共接口 contextLimit
304.115　公共接口 contextMinimum
304.130　公共接口 compactTargetLimit
304.149　公共接口 definitions
304.161　公共接口 trustedSpec
304.173　公共接口 outputReservation
304.191　公共接口 compactBudget
304.205　公共接口 compactInputLimit
304.223　公共接口 recommendedCompact
304.242　公共接口 upgrade
304.250　公共接口 initialize
304.261　公共接口 validateContext
304.277　公共接口 editContext
304.289　公共接口 editManualContext
304.307　公共接口 contextFields
304.321　公共接口 describe
304.330　公共接口 rows
304.335　公共接口 validateThinking
304.352　公共接口 migrateThinking
304.368　公共接口 apply
304.374　公共接口 info
```

## model-data-center.cjs

`核心/OS/Client/Desktop/src/model-data-center.cjs`

产品与共享层 · 符号清单

```text
321.3　公共接口 SCHEMA_VERSION
321.19　公共接口 SNAPSHOT_FILE
321.34　公共接口 TYPE_ORDER
321.46　公共接口 cleanText
321.57　公共接口 normalizeModalities
321.78　公共接口 modalityLabels
322.3　公共接口 summaryZh
322.14　公共接口 normalizedPrice
322.31　公共接口 roundEstimate
322.46　公共接口 valueScore
322.58　公共接口 exactKey
322.68　公共接口 mapSourceRecords
323.3　公共接口 applyRecord
323.16　公共接口 enrichRow
323.27　公共接口 enrichRows
323.39　公共接口 sortRows
323.49　公共接口 buildPriceFromOpenRouter
323.75　公共接口 buildPriceFromLiteLLM
324.3　公共接口 buildPriceFromMetadata
324.27　公共接口 recordFromMetadata
324.47　公共接口 recordFromOpenRouter
324.69　公共接口 loadSnapshot
324.83　公共接口 bundled
325.3　公共接口 enrichBundledRows
```

## model-diagnostic-worker.cjs

`核心/OS/Client/Desktop/src/model-diagnostic-worker.cjs`

产品与共享层 · 符号清单 · 直接引用 api.cjs、service.cjs

```text
64.17　公共接口 withOwner
64.27　公共接口 request
```

## model-diagnostics.cjs

`核心/OS/Client/Desktop/src/model-diagnostics.cjs`

产品与共享层 · 符号清单 · 直接引用 system-settings.cjs

```text
81.17　公共接口 diagnose
81.26　公共接口 usage
```

## model-observation.cjs

`核心/OS/Client/Desktop/src/model-observation.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、model-diagnostics.cjs

```text
66.17　公共接口 observe
66.25　公共接口 observeUsage
```

## model-pool.cjs

`核心/OS/Client/Desktop/src/model-pool.cjs`

产品与共享层 · 符号清单 · 直接引用 live-coding-suite.cjs、replays.cjs、desktop-wire.cjs、coding-team.cjs、sera.cjs 等 25 处

```text
214.17　公共接口 PARAM_KEYS
214.28　公共接口 parameters
214.39　公共接口 connectionID
214.52　公共接口 withPoolDefaults
214.69　公共接口 migrate
214.77　公共接口 activate
214.86　公共接口 synchronize
214.98　公共接口 validate
214.107　公共接口 editDraft
214.117　公共接口 openEditor
214.128　公共接口 action
214.135　公共接口 clearSubconscious
214.153　公共接口 clearRoles
214.164　公共接口 validateRoles
214.178　公共接口 kindOf
214.185　公共接口 setRole
214.193　公共接口 assignRoles
```

## model-reference-sync.cjs

`核心/OS/Client/Desktop/src/model-reference-sync.cjs`

产品与共享层 · 符号清单 · 直接引用 model-capabilities.cjs、model-setup.cjs

```text
242.17　公共接口 referenceSync
242.31　公共接口 normalize
242.41　公共接口 match
242.47　公共接口 withReference
242.61　公共接口 template
242.70　公共接口 parameterKeys
242.84　公共接口 apply
```

## model-setup.cjs

`核心/OS/Client/Desktop/src/model-setup.cjs`

产品与共享层 · 符号清单 · 直接引用 replays.cjs、model-reference-sync.cjs、role-profile.cjs、self-settings.cjs、sera.cjs 等 6 处

```text
686.17　公共接口 GATEWAY
686.25　公共接口 AIEYRA
686.32　公共接口 PRESETS
686.40　公共接口 ROLE_KEYS
686.50　公共接口 isImageModel
686.63　公共接口 hint
686.68　公共接口 mask
686.73　公共接口 view
686.78　公共接口 entry
686.84　公共接口 info
686.89　公共接口 connections
686.101　公共接口 catalogRow
686.112　公共接口 bindAieyra
686.123　公共接口 bindAieyraKey
686.137　公共接口 setKeyEnabled
686.151　公共接口 addKey
686.158　公共接口 removeKeys
686.169　公共接口 contactModels
686.183　公共接口 setRoles
686.192　公共接口 setThinking
686.204　公共接口 setParam
686.213　公共接口 setContext
686.224　公共接口 imageEntry
686.235　公共接口 modelEditor
686.247　公共接口 createModelSetup
```

## native-config.cjs

`核心/OS/Client/Desktop/src/native-config.cjs`

产品与共享层 · 符号清单 · 直接引用 service.cjs

```text
42.17　公共接口 fields
```

## native-protocols.cjs

`核心/OS/Client/Desktop/src/native-protocols.cjs`

产品与共享层 · 符号清单 · 直接引用 onboarding.cjs、spec.cjs

```text
38.17　公共接口 buildRequest
38.30　公共接口 endpointMissing
```

## os-appearance.cjs

`核心/OS/Client/Desktop/src/os-appearance.cjs`

产品与共享层 · 符号清单 · 直接引用 resources.cjs、view-theme.cjs、window-theme.cjs、self-settings.cjs、system-settings.cjs

```text
12.1　公共接口 module.exports
```

## parameter-descriptors.cjs

`核心/OS/Client/Desktop/src/parameter-descriptors.cjs`

产品与共享层 · 符号清单 · 直接引用 capability-probe.cjs、model-capabilities.cjs、spec.cjs

```text
44.17　公共接口 validate
44.26　公共接口 apply
```

## paths.cjs

`核心/OS/Client/Desktop/src/paths.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-portrait.cjs、neural-check.cjs、partners.cjs、replays.cjs、studio.cjs 等 40 处

```text
73.17　公共接口 profile
73.25　公共接口 appRoot
73.33　公共接口 userConfigPath
73.48　公共接口 userPromptDir
73.62　公共接口 dataDir
73.70　公共接口 privatePath
73.82　公共接口 privateStorage
73.97　公共接口 portableConfigPath
73.116　公共接口 configCandidates
73.133　公共接口 resolveConfigPath
73.151　公共接口 resolvePromptDir
```

## preload.cjs

`核心/OS/Client/Desktop/src/preload.cjs`

产品与共享层 · 符号清单

```text
33.1　消息链路 contextBridge.exposeInMainWorld　'aieyra'
35.20　消息链路 ipcRenderer.invoke　'config:bootstrap'
38.41　消息链路 ipcRenderer.invoke　'config:save'
39.35　消息链路 ipcRenderer.invoke　'config:draft-state'
40.28　消息链路 ipcRenderer.invoke　'win:confirm-discard'
41.19　消息链路 ipcRenderer.invoke　'win:close-confirmed'
42.115　消息链路 ipcRenderer.on　'win:request-close'
42.163　消息链路 ipcRenderer.removeListener　'win:request-close'
43.223　消息链路 ipcRenderer.invoke　ch
44.207　消息链路 ipcRenderer.invoke　ch
45.34　消息链路 ipcRenderer.invoke　'config:draft-profile'
48.27　消息链路 ipcRenderer.invoke　'config:validate'
51.26　消息链路 ipcRenderer.invoke　'config:preview'
54.23　消息链路 ipcRenderer.invoke　'api:ping'
57.29　消息链路 ipcRenderer.invoke　'api:models'
60.26　消息链路 ipcRenderer.invoke　'prompt:reload'
65.23　消息链路 ipcRenderer.invoke　'config:reset'
68.20　消息链路 ipcRenderer.invoke　'win:action'
74.5　消息链路 ipcRenderer.on　'config:changed-externally'
75.18　消息链路 ipcRenderer.removeListener　'config:changed-externally'
```

## prompt-library.cjs

`核心/OS/Client/Desktop/src/prompt-library.cjs`

产品与共享层 · 符号清单 · 直接引用 role-profile.cjs

```text
157.17　公共接口 createPromptLibrary
```

## prompt-sections.cjs

`核心/OS/Client/Desktop/src/prompt-sections.cjs`

产品与共享层 · 符号清单 · 直接引用 prompts.cjs

```text
100.17　公共接口 library
```

## provider-settings.cjs

`核心/OS/Client/Desktop/src/provider-settings.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、official-account.cjs、onboarding.cjs、agent-connections.cjs、model-pool.cjs 等 9 处

```text
371.17　公共接口 PROVIDERS
371.27　公共接口 identity
371.36　公共接口 provider
371.45　公共接口 catalogID
371.55　公共接口 normalizeCustomCatalog
371.78　公共接口 normalizeCatalog
371.95　公共接口 convertMetadata
371.111　公共接口 applyZenPublic
371.126　公共接口 createProviderSettings
371.149　公共接口 jsonRequest
371.161　公共接口 textRequest
```

## provider-url.cjs

`核心/OS/Client/Desktop/src/provider-url.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、onboarding.cjs、agent-connections.cjs、api.cjs、known-models.cjs 等 11 处

```text
46.19　公共接口 baseURL
46.28　公共接口 isLoopbackURL
46.43　公共接口 normalizeBaseUrl
46.61　公共接口 addressProtocol
46.78　公共接口 protocols
46.89　公共接口 endpointPath
46.102　公共接口 modelEndpoint
```

## release-check.cjs

`核心/OS/Client/Desktop/src/release-check.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
80.17　公共接口 localRelease
```

## resources.cjs

`核心/OS/Client/Desktop/src/resources.cjs`

产品与共享层 · 符号清单 · 直接引用 foundation.cjs、connection.cjs、main.cjs、module-window.cjs、profile.cjs 等 21 处

```text
95.17　公共接口 root
95.22　公共接口 read
95.27　公共接口 defaults
95.36　公共接口 prompt
95.43　公共接口 promptIndex
95.55　公共接口 promptPath
95.66　公共接口 runtimeOverrideRoot
95.86　公共接口 releaseStage
```

## role-media.cjs

`核心/OS/Client/Desktop/src/role-media.cjs`

产品与共享层 · 符号清单 · 直接引用 model-pool.cjs、model-setup.cjs、sera.cjs

```text
115.17　公共接口 validate
115.26　公共接口 contacts
115.35　公共接口 contact
115.43　公共接口 describe
115.52　公共接口 selections
115.63　公共接口 merge
115.69　公共接口 assign
```

## role-profile.cjs

`核心/OS/Client/Desktop/src/role-profile.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、sera.cjs、system-settings.cjs

```text
119.17　公共接口 createRoleProfile
```

## runtime-credential.cjs

`核心/OS/Client/Desktop/src/runtime-credential.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、api.cjs、model-diagnostic-worker.cjs、model-diagnostics.cjs

```text
28.17　公共接口 keyFor
28.24　公共接口 identity
```

## runtime-paths.cjs

`核心/OS/Client/Desktop/src/runtime-paths.cjs`

产品与共享层 · 符号清单 · 直接引用 agent-interaction.cjs

```text
16.17　公共接口 electronPath
```

## self-settings.cjs

`核心/OS/Client/Desktop/src/self-settings.cjs`

产品与共享层 · 符号清单 · 直接引用 sera.cjs、system-settings.cjs

```text
201.17　公共接口 createSelfSettings
201.36　公共接口 mergeObject
201.48　公共接口 publicValue
```

## sera.cjs

`核心/OS/Client/Desktop/src/sera.cjs`

产品与共享层 · 符号清单 · 直接引用 system-settings.cjs

```text
346.17　公共接口 createSera
```

## service.cjs

`核心/OS/Client/Desktop/src/service.cjs`

产品与共享层 · 符号清单 · 直接引用 computer-check.cjs、main.cjs、terminal-server.cjs、update-probe.cjs

```text
288.17　公共接口 createService
```

## session-model.cjs

`核心/OS/Client/Desktop/src/session-model.cjs`

产品与共享层 · 符号清单 · 直接引用 system-settings.cjs

```text
71.17　公共接口 filename
71.26　公共接口 read
71.31　公共接口 select
```

## sessions.cjs

`核心/OS/Client/Desktop/src/sessions.cjs`

产品与共享层 · 符号清单 · 直接引用 terminal-server.cjs

```text
109.17　公共接口 list
109.22　公共接口 restore
109.30　公共接口 fileFor
109.38　公共接口 describe
```

## settings-draft.cjs

`核心/OS/Client/Desktop/src/settings-draft.cjs`

产品与共享层 · 符号清单 · 直接引用 service.cjs

```text
24.17　公共接口 dirty
```

## settings-observation.cjs

`核心/OS/Client/Desktop/src/settings-observation.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、interface-zoom.cjs、self-settings.cjs

```text
113.17　公共接口 targets
113.25　公共接口 acknowledge
113.37　公共接口 observed
113.46　公共接口 release
```

## settings-recovery.cjs

`核心/OS/Client/Desktop/src/settings-recovery.cjs`

产品与共享层 · 符号清单 · 直接引用 self-settings.cjs、sera.cjs

```text
138.17　公共接口 createRecovery
```

## settings-runtime.cjs

`核心/OS/Client/Desktop/src/settings-runtime.cjs`

产品与共享层 · 符号清单 · 直接引用 self-settings.cjs、sera.cjs

```text
73.17　公共接口 createRuntimeStore
73.36　公共接口 fields
73.43　公共接口 validateType
73.56　公共接口 merge
```

## spec.cjs

`核心/OS/Client/Desktop/src/spec.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、api.cjs、capability-probe.cjs、config.cjs、model-capabilities.cjs 等 15 处

```text
635.3　公共接口 MAX_TOKENS_LIMIT
636.3　公共接口 MAX_TOKENS_THINK
637.3　公共接口 MAX_TOKENS_PLAIN
638.3　公共接口 DEFAULT_BASE_URL
639.3　公共接口 EFFORTS
640.3　公共接口 MODELS
641.3　公共接口 MODEL_IDS
642.3　公共接口 LEGACY_MODEL_ALIASES
643.3　公共接口 GROUPS
644.3　公共接口 FIELD_MAP
645.3　公共接口 lookupModel
646.3　公共接口 defaults
647.3　公共接口 resetSettings
648.3　公共接口 effectiveMaxTokens
649.3　公共接口 normalizedEffort
650.3　公共接口 maskKey
651.3　公共接口 validate
652.3　公共接口 warnings
653.3　公共接口 sanitize
654.3　公共接口 buildRequest
655.3　公共接口 buildResponsesRequest
656.3　公共接口 requestPreview
657.3　公共接口 renderSpec
658.3　公共接口 evaluateRule
659.3　公共接口 fieldState
```

## startup-error.cjs

`核心/OS/Client/Desktop/src/startup-error.cjs`

产品与共享层 · 符号清单

```text
1.1　模块 startup-error.cjs
```

## styled-dialog-preload.cjs

`核心/OS/Client/Desktop/src/styled-dialog-preload.cjs`

产品与共享层 · 符号清单

```text
12.1　消息链路 contextBridge.exposeInMainWorld　'aieyraDialog'
12.58　消息链路 ipcRenderer.invoke　'aieyra-dialog:data'
12.113　消息链路 ipcRenderer.invoke　'aieyra-dialog:answer'
```

## styled-dialog.cjs

`核心/OS/Client/Desktop/src/styled-dialog.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、startup-error.cjs

```text
13.1　消息链路 ipcMain.handle　'aieyra-dialog:data'
18.1　消息链路 ipcMain.handle　'aieyra-dialog:answer'
45.17　公共接口 show
```

## system-settings.cjs

`核心/OS/Client/Desktop/src/system-settings.cjs`

产品与共享层 · 符号清单 · 直接引用 service.cjs

```text
427.19　公共接口 createSystemSettings
427.41　公共接口 version
427.50　公共接口 profiles
427.60　公共接口 activate
427.70　公共接口 snapshotActive
427.86　公共接口 prepareUISettings
427.105　公共接口 redact
427.113　公共接口 baseURL
427.122　公共接口 probe
427.129　公共接口 parameters
```

## terminal-server.cjs

`核心/OS/Client/Desktop/src/terminal-server.cjs`

产品与共享层 · 符号清单

```text
74.17　公共接口 startServer
```

## update-integrity.cjs

`核心/OS/Client/Desktop/src/update-integrity.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
55.17　公共接口 createIntegrity
55.33　公共接口 inspect
55.41　公共接口 moduleName
```

## update-probe.cjs

`核心/OS/Client/Desktop/src/update-probe.cjs`

产品与共享层 · 符号清单

```text
1.1　模块 update-probe.cjs
```

## user-connections.cjs

`核心/OS/Client/Desktop/src/user-connections.cjs`

产品与共享层 · 符号清单 · 直接引用 connection.cjs、official-account.cjs、onboarding.cjs、model-setup.cjs

```text
61.17　公共接口 GATEWAY
61.25　公共接口 SLOTS
61.31　公共接口 slot
61.36　公共接口 matches
61.44　公共接口 find
61.49　公共接口 persist
61.57　公共接口 draft
61.63　公共接口 cache
61.69　公共接口 isAieyra
61.78　公共接口 disconnectOfficialAccount
```

## window-presentation.cjs

`核心/OS/Client/Desktop/src/window-presentation.cjs`

产品与共享层 · 符号清单 · 直接引用 browser.cjs、agent-computer.cjs、browser-runtime.cjs、matrix-window.cjs、styled-dialog.cjs 等 6 处

```text
21.17　公共接口 mode
21.22　公共接口 apply
```

## check.cjs

`核心/OS/Client/Desktop/tools/check.cjs`

工程工具 · 符号清单

```text
1.1　模块 check.cjs
```

## program-launcher.cs

`核心/OS/Client/Desktop/tools/program-launcher.cs`

工程工具 · 符号清单

```text
1.1　模块 program-launcher.cs
```
