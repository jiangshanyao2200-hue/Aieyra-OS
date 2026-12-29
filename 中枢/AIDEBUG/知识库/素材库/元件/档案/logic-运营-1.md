# 功能 · 运营

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## connector.cjs

`核心/OS/Program/operations/connector.cjs`

产品与共享层 · 符号清单

```text
191.17　公共接口 exchange
191.26　公共接口 mappedRows
191.37　公共接口 target
191.44　公共接口 isDisallowedIP
191.59　公共接口 safeLookup
```

## editor.mjs

`核心/OS/Program/operations/editor.mjs`

产品与共享层 · 符号清单 · 直接引用 operations.mjs

```text
4.1　导出 createEditor　ui, {panel,api,save,board,view,context,focus,close,copy,viewport,say,reload,directory,currentRevision}
```

## module-editor.mjs

`核心/OS/Program/operations/module-editor.mjs`

产品与共享层 · 符号清单 · 直接引用 editor.mjs

```text
11.1　导出 makeModuleEditor　ui, {show,field,action,buttons,hide,save,focus,board,api,picker,edit,rev,currentEpoch=()=>0,view,context,servers,say,reload}
```

## module-view.mjs

`核心/OS/Program/operations/module-view.mjs`

产品与共享层 · 符号清单 · 直接引用 widgets.mjs

```text
8.1　导出 createModuleView　ui
```

## operations-data.mjs

`核心/OS/Program/operations/operations-data.mjs`

产品与共享层 · 符号清单 · 直接引用 editor.mjs、operations.mjs、widgets.mjs

```text
3.1　导出 kinds
4.1　导出 sources
5.1　导出 accents
6.1　导出 fmt
7.1　导出 pct
8.1　导出 stamp
9.1　导出 total
10.1　导出 margin
11.1　导出 metrics　w, project, snapshot
21.1　导出 brief　p, snapshot, bonus
40.1　导出 parseNumbers　raw
45.1　导出 serverSample　raw
51.1　导出 fitFrame　rect, view, all
56.1　导出 chartGeometry　values, width=360, height=88, percent=false
```

## operations.mjs

`核心/OS/Program/operations/operations.mjs`

产品与共享层 · 原登记消费 box.infinite-canvas

```text
10.1　导出 margin
12.1　导出 setupOperations　navigation, doc=document, api=doc.defaultView.aieyra
```

## reader.cjs

`核心/OS/Program/operations/reader.cjs`

产品与共享层 · 符号清单 · 直接引用 replays.cjs

```text
59.17　公共接口 readPortfolio
59.31　公共接口 project
```

## records.mjs

`核心/OS/Program/operations/records.mjs`

产品与共享层 · 符号清单 · 直接引用 module-editor.mjs、module-view.mjs、operations-data.mjs

```text
3.1　导出 parseSheet　raw, format=''
45.1　导出 numeric　v
50.1　导出 linkedValues　w, project
```

## ssh-profiles.cjs

`核心/OS/Program/operations/ssh-profiles.cjs`

产品与共享层 · 符号清单 · 直接引用 main.cjs

```text
49.17　公共接口 chooseProfiles
```

## widgets.mjs

`核心/OS/Program/operations/widgets.mjs`

产品与共享层 · 符号清单 · 直接引用 operations.mjs

```text
16.1　导出 elements　doc
32.1　导出 updateSampleAge　node, now=Date.now()
41.1　导出 widgetViews　ui
```
