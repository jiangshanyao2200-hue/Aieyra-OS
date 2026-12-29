<!-- Path index maintained by docs/维护索引.mjs -->
# Agent/context/history · 代码地图

参见 [Agent/context/AGENTS.md](../AGENTS.md) 和[工程地图](../../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### policy.go

[Agent/context/history/policy.go](policy.go) · agent.context · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`RecentUserLimit`、`Originals`、`isRecall`、`IsUserOriginal`、`CompactCut`、`CompactWorkCut`、`KeepUserOriginals`、`Recall`

导入　`Agent/context` 包、`Contracts/protocol` 包

引用方　`Agent/context/contract` 包、`Agent/context/packaged` 包、`Agent/official/Eyra/context` 包、`Core` 包

### policy_test.go

[Agent/context/history/policy_test.go](policy_test.go)

源码声明　`TestCompactCutIgnoresEmptyToolCallIDAndPreservesCompleteToolBatches`、`TestRecallMixedASCIICJKAndBudgetBounds`

导入　`Contracts/protocol` 包

### wave122_recall_test.go

[Agent/context/history/wave122_recall_test.go](wave122_recall_test.go)

源码声明　`TestWave122RecallBoundsHugeCJKQueryAndHistory`

导入　`Contracts/protocol` 包
