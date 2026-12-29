# 功能 · 模拟器

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## eyra-tool-stream.mjs

`中枢/AIDEBUG/simulator/eyra-tool-stream.mjs`

工程工具 · 符号清单

```text
90.1　导出 mountEyraToolStreamLab　{autoScenario = '', captureMode = false} = {}
233.5　消息链路 document.dispatchEvent　new KeyboardEvent('keydown', { key: 'h', code: 'KeyH', ctrlKey: true, bubbles: true, cancelable: true, })
449.7　消息链路 row.dispatchEvent　new CustomEvent('eyra-row-expand', {detail: {expanded: next === 'true'}})
```

## main.go

`中枢/AIDEBUG/simulator/launcher/main.go`

工程工具 · 符号清单

```text
12.1　实现 findRepoRoot　(start string) string
27.1　实现 main　()
```

## main.cjs

`中枢/AIDEBUG/simulator/main.cjs`

工程工具 · 符号清单

```text
555.5　消息链路 ipcMain.handle　'workspace:' + method
806.7　消息链路 protocol.handle　scheme
```
