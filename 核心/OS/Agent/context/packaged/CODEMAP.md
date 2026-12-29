<!-- Path index maintained by docs/维护索引.mjs -->
# Agent/context/packaged · 代码地图

参见 [Agent/context/AGENTS.md](../AGENTS.md) 和[工程地图](../../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### provider.go

[Agent/context/packaged/provider.go](provider.go) · agent.context · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Definition`、`allowedDefinitionKeys`、`validateStrictDefinitionJSON`、`Decode`、`Provider`、`New`、`Cut`、`Compact`

导入　`Agent/context/contract` 包、`Agent/context/history` 包、`Agent/context/summary` 包、`Contracts/context` 包、`Contracts/protocol` 包

引用方　`Core/extensionhost` 包、`Core` 包

### provider_test.go

[Agent/context/packaged/provider_test.go](provider_test.go) · agent.context · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fixture`、`TestPackagePolicyUsesFullSourceAndValidatedSummary`、`TestPackagePolicyRetainsNamespacedStateAndRequestBytes`、`TestPackagePolicyCutPreservesBaseTurnRetentionWhenKeepTurnsExceedsHistory`、`TestPackagePolicyDecodeRejectsNullDuplicateAndCaseFoldedKeys`

导入　`Agent/context/contract` 包、`Contracts/context` 包、`Contracts/protocol` 包
