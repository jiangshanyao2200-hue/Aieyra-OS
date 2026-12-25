<!-- Path index maintained by docs/维护索引.mjs -->
# Client/Desktop/renderer · 代码地图

参见 [Client/Desktop/renderer/AGENTS.md](AGENTS.md) 和[工程地图](../../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### activity-view.css

[Client/Desktop/renderer/activity-view.css](activity-view.css) · desktop.renderer · 环2 · 自有源码，顶部注释链由本工具维护

引用方　`Client/Desktop/renderer/matrix-window.css`

区域：.activity-view; @keyframes orbit; .operation-command; @keyframes work-pulse; @media(prefers-reduced-motion:reduce)。

### activity-view.js

[Client/Desktop/renderer/activity-view.js](activity-view.js) · desktop.renderer · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`Timeline`、`element`、`ActivityView`

引用方　`Client/Desktop/renderer/matrix-window.html`

### index.html

[Client/Desktop/renderer/index.html](index.html) · desktop.renderer · 环2 · format

导入　`Client/Desktop/renderer/renderer.js`、`Client/Desktop/renderer/styles.css`、`Client/Desktop/renderer/terminal-bridge.js`、`Client/Desktop/renderer/tips.mjs`

区域：初始化与声明；直接阅读源码。

### matrix-window.css

[Client/Desktop/renderer/matrix-window.css](matrix-window.css) · desktop.renderer · 环2 · 自有源码，顶部注释链由本工具维护

导入　`Client/Desktop/renderer/activity-view.css`

引用方　`Client/Desktop/renderer/matrix-window.html`

区域：:root; .artifact-list。

### matrix-window.html

[Client/Desktop/renderer/matrix-window.html](matrix-window.html) · desktop.renderer · 环2 · format

导入　`Client/Desktop/renderer/activity-view.js`、`Client/Desktop/renderer/matrix-window.css`、`Client/Desktop/renderer/matrix-window.js`

区域：初始化与声明；直接阅读源码。

### matrix-window.js

[Client/Desktop/renderer/matrix-window.js](matrix-window.js) · desktop.renderer · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`$`、`english`、`stateNames`、`tr`、`state`、`node`、`showError`、`renderList`、`createDetail`、`renderDetail`、`loadActivity`、`loadOlder`、`loadDetail`、`refresh`

引用方　`Client/Desktop/renderer/matrix-window.html`

### renderer.js

[Client/Desktop/renderer/renderer.js](renderer.js) · desktop.renderer · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`api`、`S`、`tr`、`$`、`allKeys`、`labels`、`el`、`status`、`inactive`、`maxDefault`、`options`、`selection`、`set`、`renderSelect`、`renderField`、`providerAction` 等 32 项

引用方　`Client/Desktop/renderer/index.html`

### styled-dialog.css

[Client/Desktop/renderer/styled-dialog.css](styled-dialog.css) · desktop.renderer · 环2 · 自有源码，顶部注释链由本工具维护

引用方　`Client/Desktop/renderer/styled-dialog.html`

区域：main; .actions button:disabled; main,main *; :root; body; .dialog-symbol; .actions button; .actions button:hover; .actions .primary; button:focus-visible; ::-webkit-scrollbar-thumb。

### styled-dialog.html

[Client/Desktop/renderer/styled-dialog.html](styled-dialog.html) · desktop.renderer · 环2 · format

导入　`Client/Desktop/renderer/styled-dialog.css`、`Client/Desktop/renderer/styled-dialog.js`

区域：初始化与声明；直接阅读源码。

### styled-dialog.js

[Client/Desktop/renderer/styled-dialog.js](styled-dialog.js) · desktop.renderer · 环2 · 自有源码，顶部注释链由本工具维护

引用方　`Client/Desktop/renderer/styled-dialog.html`

### styles.css

[Client/Desktop/renderer/styles.css](styles.css) · desktop.renderer · 环2 · 自有源码，顶部注释链由本工具维护

引用方　`Client/Desktop/renderer/index.html`

区域：:root; *; .titlebar; .workspace; #api-page; .fields; .api-key-row; .actions; .toast; @media(max-width:860px); @media(max-width:720px); @media(max-width:590px); @media(prefers-reduced-motion:reduce); .terminal-embedded .titlebar; .terminal-embedded .workspace; .tab[aria-selected=false]; .pool-hint,.pool-empty,.pool-row,.pool-editor; @media(max-width:800px); .catalog; .aieyra-confirm。

### terminal-bridge.js

[Client/Desktop/renderer/terminal-bridge.js](terminal-bridge.js) · desktop.renderer · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`call`

引用方　`Client/Desktop/renderer/index.html`

### tips.mjs

[Client/Desktop/renderer/tips.mjs](tips.mjs) · desktop.renderer · 环2 · 自有源码，顶部注释链由本工具维护

源码声明　`native`

导入　`Client/Desktop/ui/tooltip.mjs`

引用方　`Client/Desktop/renderer/index.html`、`Program/official/browser/ui/browser-shell.html`

## 原路径记录

下列文件已不在本目录。原路径只用于核对历史，移动和退役情况见工程地图。

- `browser-guard.css`
- `browser-guard.html`
- `browser-navigation.js`
- `browser-shell.css`
- `browser-shell.html`
