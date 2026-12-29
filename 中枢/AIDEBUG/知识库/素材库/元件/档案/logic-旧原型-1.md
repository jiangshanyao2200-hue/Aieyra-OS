# 功能 · 旧原型

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## controls.mjs

`中枢/库/controls.mjs`

旧原型 · 符号清单 · 直接引用 conversation.mjs、media.mjs、desktop.mjs、home.mjs、inbox.mjs 等 6 处

```text
3.1　导出 el　tag, className = '', text
11.1　导出 icon　name
23.1　导出 iconButton　glyph, label, { id, tip = true, className = '' } = {}
32.1　导出 setIconLabel　node, label, tip = 'tip' in node.dataset
37.1　导出 actionButton　text, { primary = false, submit = false, glyph } = {}
45.1　导出 tabBar　root, entries, onSelect, { iconsOnly = false, vertical = false } = {}
81.1　导出 field　label, input
87.1　导出 rangeField　label, { min, max, step = 1, unit = '' }, change
116.1　导出 createDialog　title
152.1　导出 menuFor　trigger
194.1　导出 installTips
```

## conversation.mjs

`中枢/库/conversation.mjs`

旧原型 · 符号清单 · 直接引用 home.mjs、settings.mjs

```text
6.1　导出 messageRow　{ name, source, text = '', author, at, preview = false, extra }
```

## effects.mjs

`中枢/库/effects.mjs`

旧原型 · 符号清单 · 直接引用 instrument.mjs

```text
11.1　导出 EFFECTS
12.1　导出 effectIDs
13.1　导出 effect
14.1　导出 presenceCode　now, reduced=false
16.1　导出 presenceLabels
18.1　导出 signalText　effect
19.1　导出 PresenceWait
34.1　导出 haloState　value
```

## icons.mjs

`中枢/库/icons.mjs`

旧原型 · 符号清单 · 直接引用 controls.mjs

```text
2.1　导出 icons
```

## instrument.mjs

`中枢/库/instrument.mjs`

旧原型 · 符号清单 · 直接引用 media.mjs

```text
25.1　导出 halo
28.1　导出 mountHaloInstrument　node
34.1　导出 paintHaloState　node, state='idle', effect='generic', {now=performance.now(),reduced=false,recent}={}
```

## media.mjs

`中枢/库/media.mjs`

旧原型 · 符号清单 · 直接引用 conversation.mjs、desktop.mjs、home.mjs、inbox.mjs、settings.mjs

```text
4.1　导出 mediaSource　catalog, value
10.1　导出 avatar　node, { name, source, ring = true, state = 'idle', live = false }
43.1　导出 applyLook　node, look
126.1　导出 mediaField　label, catalog, category, { onChange, allowNone = false } = {}
```

## defaults.cjs

`核心/defaults.cjs`

旧原型 · 符号清单 · 直接引用 eyra.cjs

```text
2.3　公共接口 prompt
3.3　公共接口 context
4.3　公共接口 profile
8.3　公共接口 appearance
12.3　公共接口 connection
13.3　公共接口 limits
```

## eyra.cjs

`核心/eyra.cjs`

旧原型 · 符号清单 · 直接引用 main.cjs、workspace.cjs

```text
73.20　公共接口 UserError
73.31　公共接口 defaults
73.41　公共接口 endpointFor
73.54　公共接口 buildMessages
73.69　公共接口 requestText
```

## main.cjs

`核心/main.cjs`

旧原型 · 符号清单

```text
63.5　消息链路 ipcMain.handle　'research:read'
64.5　消息链路 ipcMain.handle　'research:act'
71.5　消息链路 ipcMain.handle　'research:window'
```

## preload.cjs

`核心/preload.cjs`

旧原型 · 符号清单

```text
3.1　消息链路 contextBridge.exposeInMainWorld　'aieyra'
4.15　消息链路 ipcRenderer.invoke　'research:read'
5.27　消息链路 ipcRenderer.invoke　'research:act'
8.5　消息链路 ipcRenderer.on　'research:state'
9.18　消息链路 ipcRenderer.removeListener　'research:state'
11.21　消息链路 ipcRenderer.invoke　'research:window'
```

## prepare-runtime.cjs

`核心/prepare-runtime.cjs`

旧原型 · 符号清单

```text
1.1　模块 prepare-runtime.cjs
```

## workspace.cjs

`核心/workspace.cjs`

旧原型 · 符号清单 · 直接引用 main.cjs

```text
235.20　公共接口 openWorkspace
235.35　公共接口 sessionLabel
```

## home.mjs

`程序/home.mjs`

旧原型 · 符号清单 · 直接引用 desktop.mjs、inbox.mjs

```text
7.1　导出 identityFor　state, session
19.1　导出 createHome　{ read, act, configure }
```

## inbox.mjs

`程序/inbox.mjs`

旧原型 · 符号清单 · 直接引用 desktop.mjs

```text
8.1　导出 createDrawer　{ read, act, enterHome }
```

## settings.mjs

`程序/settings.mjs`

旧原型 · 符号清单 · 直接引用 desktop.mjs

```text
247.1　导出 createSettings　root, { read, act }
```
