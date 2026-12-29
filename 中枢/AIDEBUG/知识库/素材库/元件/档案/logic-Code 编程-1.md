# 功能 · Code 编程

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## activity-flow.mjs

`核心/OS/Program/code/activity-flow.mjs`

产品与共享层 · 符号清单 · 直接引用 code.mjs

```text
139.1　导出 flowSnapshot　board, live, {projectName='',mapped=false}={}
269.1　导出 canvasData　board, live
368.1　导出 selectLaneEntries　entries, notes
377.1　导出 createActivityFlow　viewport
```

## code-desk.mjs

`核心/OS/Program/code/code-desk.mjs`

产品与共享层 · 符号清单

```text
8.1　导出 syntaxProblem　path, text
27.1　导出 combineDraft　base, local, remote
42.1　导出 setupCodeDesk　root, api, {active,signal,refresh,board}
```

## code.mjs

`核心/OS/Program/code/code.mjs`

产品与共享层 · 符号清单 · 直接引用 app.mjs、canvas-window.mjs

```text
10.1　导出 setupCodeProgram　navigation, doc, api
139.5　消息链路 doc.dispatchEvent　new win.CustomEvent('code-project-change',{detail:{projectId:id}})
```

## map-inspection.mjs

`核心/OS/Program/code/map-inspection.mjs`

产品与共享层 · 符号清单 · 直接引用 code.mjs

```text
3.1　导出 setupMapInspection　viewport, read, active, signal, {onFocus=()=>{}}={}
```

## project-map.mjs

`核心/OS/Program/code/project-map.mjs`

产品与共享层 · 符号清单 · 直接引用 code.mjs

```text
38.1　导出 receiptKey　s
39.1　导出 graphKey　nodes=[]
57.1　导出 indexState　data
92.1　导出 mapLayout　nodes=[], edges=[], {portrait=false,activity=[]}={}
144.1　导出 inspectMap　model, key
218.1　导出 portraitMap　world
227.1　导出 layoutWorkspace　layout, w, h
283.1　导出 paintMap　world, data, prior={}, holdLayout=false
```

## project-menu.mjs

`核心/OS/Program/code/project-menu.mjs`

产品与共享层 · 符号清单

```text
3.1　导出 setupProjectMenu　root, api, {active,signal,warn,refresh,select}
```
