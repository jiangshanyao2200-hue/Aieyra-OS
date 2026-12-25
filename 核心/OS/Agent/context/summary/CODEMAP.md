<!-- Path index maintained by docs/维护索引.mjs -->
# Agent/context/summary · 代码地图

参见 [Agent/context/AGENTS.md](../AGENTS.md) 和[工程地图](../../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### summary.go

[Agent/context/summary/summary.go](summary.go) · agent.context · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`CompletionFunc`、`Summary`、`Compact`

导入　`Contracts/protocol` 包

引用方　`Agent/context/contract` 包、`Agent/context/packaged` 包、`Agent/context/structured` 包、`Agent/official/Eyra/context` 包、`Core` 包

### summary_test.go

[Agent/context/summary/summary_test.go](summary_test.go) · agent.context · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSummaryKeepsSourceAndRejectsUnverifiedCandidates`

导入　`Contracts/protocol` 包
