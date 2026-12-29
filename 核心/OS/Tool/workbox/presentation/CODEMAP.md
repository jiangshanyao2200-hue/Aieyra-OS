<!-- Path index maintained by docs/维护索引.mjs -->
# Tool/workbox/presentation · 代码地图

参见 [Tool/workbox/AGENTS.md](../AGENTS.md) 和[工程地图](../../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### desktop.css

[Tool/workbox/presentation/desktop.css](desktop.css) · tool.workbox · 环1 · 自有源码，顶部注释链由本工具维护

区域：.workbox-digest; .workbox-digest ol; .workbox-digest li; .workbox-digest pre; .workbox-digest .digest-error; .workbox-digest summary; .workflow-form,.workflow-field; .workflow-form; .workflow-list; .workflow-create > summary; .workflow-create[open] > summary; .workflow-pager; .workflow-dialog; .workflow-dialog .workflow-panel; .workflow-content; .workflow-panel > h2,.workflow-panel > button,.workflow-panel > footer。

### desktop.mjs

[Tool/workbox/presentation/desktop.mjs](desktop.mjs) · tool.workbox · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`resultLabels`、`labels`、`labelOf`、`renderWorkflowDigest`

导入　`Tool/presentation/frame.mjs`、`Tool/presentation/value.mjs`

引用方　`Tool/presentation/desktop.mjs`、`Tool/workbox/presentation/desktop.test.cjs`

### desktop.test.cjs

[Tool/workbox/presentation/desktop.test.cjs](desktop.test.cjs) · tool.workbox · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`test`、`fixture`

导入　`Client/Desktop/ui/tool-digest.mjs`、`Tool/workbox/presentation/desktop.mjs`
