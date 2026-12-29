# 功能 · 设置

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## look-layout.mjs

`核心/OS/Program/settings/look-layout.mjs`

产品与共享层 · 符号清单 · 直接引用 look.mjs

```text
16.1　导出 arrangeLookFields　root, tab, create, {reuse=false}={}
```

## look.mjs

`核心/OS/Program/settings/look.mjs`

产品与共享层 · 原登记消费 token.motion、ctrl.tabs、ctrl.color-picker、id.role-ring、id.thought-view、fb.inline-feedback · 直接引用 settings-controller.mjs

```text
29.1　导出 cssUrlValue　raw
52.1　导出 matchesAppearanceBase　latest, read, baseline
64.1　导出 setupLook　api, {profile,saveLayout,onApply=()=>{}}
```

## memory-preferences.mjs

`核心/OS/Program/settings/memory-preferences.mjs`

产品与共享层 · 符号清单

```text
2.1　导出 setupMemoryPreferences　api, doc
```

## settings-canvas.mjs

`核心/OS/Program/settings/settings-canvas.mjs`

产品与共享层 · 符号清单 · 直接引用 settings.mjs

```text
3.1　导出 bindSettingsScroll　doc
```

## settings-controller.mjs

`核心/OS/Program/settings/settings-controller.mjs`

产品与共享层 · 原登记消费 ctrl.tabs、ctrl.glass-select、fb.inline-feedback · 直接引用 settings-controller.mjs

```text
24.1　导出 checkSettings　result
31.1　导出 setupProfileSettings　api, {doc=document,media,mediaValue=profileMedia,roleMedia=null,check=checkSettings,onApply=()=>{}}
99.1　导出 setupSettingsController　api, {notice=()=>{},doc=document}={}
```

## updates.mjs

`核心/OS/Program/settings/updates.mjs`

产品与共享层 · 符号清单 · 直接引用 settings-controller.mjs

```text
8.1　导出 setupUpdates　api, doc
```
