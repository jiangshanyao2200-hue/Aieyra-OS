# 功能 · 偏好与模型

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## model-card.mjs

`核心/OS/Client/Desktop/ui/model-card.mjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs、tip-window.cjs、model-ui.mjs、tooltip-window.mjs、tooltip.mjs

```text
12.1　导出 modelCardData　model
29.1　导出 modelCardText　model
30.1　导出 renderModelCard　host, model
```

## model-context.mjs

`核心/OS/Client/Desktop/ui/model-context.mjs`

产品与共享层 · 符号清单 · 直接引用 model-parameters.cjs、connection.mjs、session-status.mjs、surface-menu.mjs、contacts.mjs 等 6 处

```text
14.1　导出 COMPACT_MIN
14.1　导出 COMPACT_MAX
16.1　导出 compactPosition
17.1　导出 compactValue
23.1　导出 compactLabel
25.1　导出 parseCompact　raw
36.1　导出 compactStep　value, key
43.1　导出 compactHint　value, follow, threshold
52.1　导出 formatTokens　v
62.1　导出 windowHint　value
67.1　导出 officialWindow　row
```

## model-editor.mjs

`核心/OS/Client/Desktop/ui/model-editor.mjs`

产品与共享层 · 原登记消费 box.dialog、ctrl.control-icon · 直接引用 connection.mjs

```text
65.1　导出 openModelEditor　{model,call,opener,onSaved}
```

## model-endpoint.mjs

`核心/OS/Client/Desktop/ui/model-endpoint.mjs`

产品与共享层 · 符号清单 · 直接引用 image-capabilities.cjs、provider-url.cjs、model-editor.mjs

```text
2.1　导出 normalizeBaseUrl　raw
8.1　导出 endpointPath　protocol, stream=false
13.1　导出 modelEndpoint　base, protocol, model, path='', stream=false
```

## model-filter.mjs

`核心/OS/Client/Desktop/ui/model-filter.mjs`

产品与共享层 · 符号清单 · 直接引用 surface-menu.mjs、model-picker.mjs

```text
2.1　导出 normalizeModelQuery
4.1　导出 createModelFilter　doc, listID
```

## model-ui.mjs

`核心/OS/Client/Desktop/ui/model-ui.mjs`

产品与共享层 · 原登记消费 ctrl.switch、box.dialog、box.native-tip · 直接引用 account.mjs、model-editor.mjs、providers-page.mjs、session-status.mjs、model-picker.mjs 等 6 处

```text
20.1　导出 ICONS
37.1　导出 svg
39.1　导出 passwordWrap　input
53.1　导出 hoverCard
54.1　导出 showModelDetails
55.1　导出 hideModelDetails
58.1　导出 keyRow　{id,name,mask,enabled,meta,hint,disabled,onToggle,onFetch,fetching,onRemove,armed,managed}
77.1　导出 openModelPicker　{title,sources,ctx,opener}
233.1　导出 sessionModelChoices　models, {pool=[],active='',inheritLabel=''}={}
248.1　导出 modelMenuLabel　value
256.1　导出 displayModelName　value
```

## model.mjs

`核心/OS/Client/Desktop/ui/model.mjs`

产品与共享层 · 符号清单 · 直接引用 observation.cjs、update-probe.cjs、ask-user.mjs、companion.mjs、conversation.mjs 等 18 处

```text
11.1　导出 roles
16.1　导出 activeStates
22.1　导出 attentionStates
32.1　导出 shellSceneKind　command
47.1　导出 sceneKind　item
77.1　导出 toolHaloEffect　item
81.1　导出 haloReceipt　item
86.1　导出 brief　item
123.1　导出 WorkspacePresentation
230.1　导出 cleanTerminal
```

## pool-ui.mjs

`核心/OS/Client/Desktop/ui/pool-ui.mjs`

产品与共享层 · 符号清单 · 直接引用 account.mjs、connection.mjs、model-editor.mjs、model-ui.mjs、providers-page.mjs

```text
12.1　导出 el　tag, props={}, ...children
23.1　导出 protocolSelect　label, value='', options=Object.keys(protocolNames), inherit='自动识别'
30.1　导出 protocolName
34.1　导出 modelPickerActions　ctx, statusId
47.1　导出 formatWindow
49.1　导出 chip　model, {onRemove,onEdit,label,tag,title,disabled}={}
56.1　导出 poolArea　{title,models,onRemove,onEdit,disabled,empty,decorate=n=>n}
65.1　导出 catalogPanel　{models,onAdd,pending,disabled,label}
84.1　导出 modelSelect　{id,label,models,value,empty,placeholder,onChange,disabled}
```

## profile-media.mjs

`核心/OS/Client/Desktop/ui/profile-media.mjs`

产品与共享层 · 原登记消费 ctrl.range、id.image-crop、fb.busy-control · 直接引用 chat-layout.mjs、settings-controller.mjs

```text
18.1　导出 profileMedia
21.1　导出 fillRange　input
27.1　导出 setupProfileMedia　api, check, {notice,changed=()=>{}}
```

## prompt-library.mjs

`核心/OS/Client/Desktop/ui/prompt-library.mjs`

产品与共享层 · 符号清单 · 直接引用 prompts.mjs、contacts.mjs

```text
4.1　导出 promptLibraryCall　api, op, fields = {}
10.1　导出 historyItems　history, saved
27.1　导出 openPromptLibrary　{doc, api, kind, title, target, saved, initial, defaultText, isCurrent, apply}
```

## prompt-sections.mjs

`核心/OS/Client/Desktop/ui/prompt-sections.mjs`

产品与共享层 · 符号清单 · 直接引用 prompt-library.cjs、prompt-sections.cjs、role-profile.cjs、contacts.mjs

```text
12.1　导出 PROMPT_LAYERS
21.1　导出 promptSections　text=''
38.1　导出 joinPromptSections　rows
54.1　导出 editPromptSection　row, value
```

## prompts.mjs

`核心/OS/Client/Desktop/ui/prompts.mjs`

产品与共享层 · 原登记消费 ctrl.tabs、fb.inline-feedback · 直接引用 settings-controller.mjs

```text
14.1　导出 setupPromptSettings　api, check, {doc=document}={}
```

## settings-page.mjs

`核心/OS/Client/Desktop/ui/settings-page.mjs`

产品与共享层 · 符号清单 · 直接引用 browser.mjs、conversation-surface.mjs、module-container.mjs、module-page.mjs、app.mjs

```text
16.1　导出 visibleViewportBounds　bounds, win
32.1　导出 setupSettingsPage　api, navigation, {doc=document,onError=()=>{}}={}
```

## settings-sync.mjs

`核心/OS/Client/Desktop/ui/settings-sync.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs

```text
12.1　导出 subscribeSettingsUpdates　api, {profile=()=>{},appearance=()=>{},connection=()=>{},onError=()=>{},doc=globalThis.document}={}
```

## settings-window.mjs

`核心/OS/Client/Desktop/ui/settings-window.mjs`

产品与共享层 · 符号清单

```text
19.2　消息链路 document.dispatchEvent　new Event('workspace-theme-change')
```

## settings.mjs

`核心/OS/Client/Desktop/ui/settings.mjs`

产品与共享层 · 原登记消费 motion.edge-trim · 直接引用 entry.mjs

```text
19.1　导出 setupSettingsWindow　api, extension, {doc=document,notice=()=>{},onVisibility=()=>{}}={}
106.1　导出 readSettingsBootstrap　api
113.1　导出 mountSettings　api, extension
```

## theme-library-pagination.mjs

`核心/OS/Client/Desktop/ui/theme-library-pagination.mjs`

产品与共享层 · 符号清单 · 直接引用 theme-library.mjs

```text
12.1　导出 pageCapacity　category, width
18.1　导出 createCatalogue　fetchPage, size=24
```

## theme-library-viewer.mjs

`核心/OS/Client/Desktop/ui/theme-library-viewer.mjs`

产品与共享层 · 符号清单 · 直接引用 theme-library.mjs

```text
11.1　导出 coverImageSize　width, height, naturalWidth, naturalHeight
18.1　导出 clampView　view, width, height, contentWidth=width, contentHeight=height
22.1　导出 zoomView　view, scale, x, y, width, height, contentWidth=width, contentHeight=height
27.1　导出 createThemeViewport　viewport
```

## theme-library.mjs

`核心/OS/Client/Desktop/ui/theme-library.mjs`

产品与共享层 · 原登记消费 ctrl.capsule-button、ctrl.tabs、ctrl.pagination、box.dialog、id.role-ring、ctrl.control-icon · 直接引用 profile-media.mjs、contacts.mjs

```text
32.1　导出 createThemeSelection　{select,isCurrent,onBusy,onSuccess,onError}
44.1　导出 mountThemeLibrary　host, {call,category:initial='background',locked=false,pickerHead=null,onSelect=null,onSelected=null,selectLabel='应用',notice=()=>{}}=…
257.1　导出 pickTheme　api, {target='avatar'}={}
```
