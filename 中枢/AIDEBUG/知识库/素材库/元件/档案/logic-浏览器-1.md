# 功能 · 浏览器

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## manifest.json

`核心/OS/Program/official/browser/manifest.json`

产品与共享层 · 符号清单

```text
1.1　模块 manifest.json
```

## browser-actions.cjs

`核心/OS/Program/official/browser/service/browser-actions.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
201.17　公共接口 targetPoint
201.29　公共接口 keyTarget
201.39　公共接口 safeKey
201.47　公共接口 pointer
201.55　公共接口 trajectory
201.66　公共接口 afterInput
201.77　公共接口 mayLeave
201.86　公共接口 scrollSteps
201.98　公共接口 scrollFrame
201.110　公共接口 preventDragClick
```

## browser-artifacts.cjs

`核心/OS/Program/official/browser/service/browser-artifacts.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
60.4　消息链路 ses.protocol.handle　'https'
68.17　公共接口 artifactSource
68.32　公共接口 createArtifactHandler
68.54　公共接口 createArtifactOrigins
```

## browser-bookmarks.cjs

`核心/OS/Program/official/browser/service/browser-bookmarks.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
118.17　公共接口 createBookmarks
```

## browser-control.cjs

`核心/OS/Program/official/browser/service/browser-control.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
16.17　公共接口 initialize
16.28　公共接口 lease
16.34　公共接口 assert
16.41　公共接口 take
16.46　公共接口 release
16.54　公共接口 dispatch
16.63　公共接口 run
16.101　公共接口 actor
```

## browser-development.cjs

`核心/OS/Program/official/browser/service/browser-development.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-plugins.cjs

```text
92.17　公共接口 development
```

## browser-external-access.cjs

`核心/OS/Program/official/browser/service/browser-external-access.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
124.17　公共接口 createBrowserExternalAccess
124.45　公共接口 argumentsFor
124.58　公共接口 ACTIONS
```

## browser-library.cjs

`核心/OS/Program/official/browser/service/browser-library.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
91.17　公共接口 createLibrary
```

## browser-observation.cjs

`核心/OS/Program/official/browser/service/browser-observation.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
136.17　公共接口 createTimeline
136.32　公共接口 describe
```

## browser-overview.cjs

`核心/OS/Program/official/browser/service/browser-overview.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
63.17　公共接口 pressure
63.26　公共接口 agentPressure
63.40　公共接口 capacity
63.49　公共接口 selectPages
63.61　公共接口 plan
63.66　公共接口 rendererMemory
```

## browser-passwords.cjs

`核心/OS/Program/official/browser/service/browser-passwords.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
188.19　公共接口 createBrowserPasswords
188.42　公共接口 credentialOrigin
```

## browser-permissions.cjs

`核心/OS/Program/official/browser/service/browser-permissions.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
16.17　公共接口 permissionKeys
```

## browser-plugins.cjs

`核心/OS/Program/official/browser/service/browser-plugins.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-library.cjs、browser-runtime.cjs

```text
262.17　公共接口 compile
262.25　公共接口 collect
262.33　公共接口 createPluginWorkspace
```

## browser-preferences.cjs

`核心/OS/Program/official/browser/service/browser-preferences.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
77.17　公共接口 createBrowserPreferences
77.42　公共接口 ENGINES
77.50　公共接口 searchEngines
```

## browser-profiles.cjs

`核心/OS/Program/official/browser/service/browser-profiles.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-passwords.cjs、browser-runtime.cjs

```text
173.17　公共接口 profileId
173.27　公共接口 fingerprint
173.39　公共接口 createProfiles
173.54　公共接口 proxyAddress
```

## browser-proxy-reputation.cjs

`核心/OS/Program/official/browser/service/browser-proxy-reputation.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
60.17　公共接口 dropListURL
60.29　公共接口 readDropList
```

## browser-runtime.cjs

`核心/OS/Program/official/browser/service/browser-runtime.cjs`

产品与共享层 · 符号清单

```text
24.26　消息链路 ipcMain.on　name
1287.2　消息链路 tab.wc.debugger.emit　'message'
1937.35　消息链路 ipcMain.removeListener　name
1978.17　公共接口 createBrowserRuntime
```

## browser-semantics.cjs

`核心/OS/Program/official/browser/service/browser-semantics.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
121.17　公共接口 observe
121.25　公共接口 condition
121.35　公共接口 referenceRegion
121.51　公共接口 revealReference
```

## browser-socks-proxy.cjs

`核心/OS/Program/official/browser/service/browser-socks-proxy.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
160.19　公共接口 startSocksProxy
```

## browser-storage-lease.cjs

`核心/OS/Program/official/browser/service/browser-storage-lease.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
115.17　公共接口 acquireBrowserStorage
```

## browser-table.cjs

`核心/OS/Program/official/browser/service/browser-table.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
170.17　公共接口 tableStep
```

## browser-toolbar.cjs

`核心/OS/Program/official/browser/service/browser-toolbar.cjs`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
27.17　公共接口 createPageActivity
```

## browser-navigation.js

`核心/OS/Program/official/browser/ui/browser-navigation.js`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
43.91　公共接口 module.exports
```

## browser-presence.js

`核心/OS/Program/official/browser/ui/browser-presence.js`

产品与共享层 · 符号清单 · 直接引用 browser-runtime.cjs

```text
56.17　公共接口 mountPointer
```

## browser-proxy-input.js

`核心/OS/Program/official/browser/ui/browser-proxy-input.js`

产品与共享层 · 符号清单

```text
70.52　公共接口 module.exports
```

## browser-toolbar.js

`核心/OS/Program/official/browser/ui/browser-toolbar.js`

产品与共享层 · 符号清单

```text
36.49　公共接口 createToolbarIdle
36.67　公共接口 chromeInset
```
