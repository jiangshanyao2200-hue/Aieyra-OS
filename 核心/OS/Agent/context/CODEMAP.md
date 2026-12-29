<!-- Path index maintained by docs/维护索引.mjs -->
# Agent/context · 代码地图

参见 [Agent/context/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### budget.go

[Agent/context/budget.go](budget.go) · agent.context · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`rawJSON`、`Budget`、`InputLimit`、`WorkingLimit`、`Threshold`、`CompactionReady`、`CompactionRetryAfter`、`AccommodateRequiredInput`、`scrubOpaqueWireValue`、`scrubOpaqueWireJSON`、`EstimateMessages`、`TokenMeter`、`Estimate`、`ObserveRequest`、`Observe`

导入　`Contracts/protocol` 包

引用方　`Agent/context/contract` 包、`Agent/context/history` 包、`Agent/context/structured` 包、`Agent/official/Eyra/context` 包、`Core/memoryservice` 包、`Core` 包

### budget_compat_test.go

[Agent/context/budget_compat_test.go](budget_compat_test.go) · agent.context · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestBudgetReservesOutputAndCalibrates`、`TestKnownPrefixUsesActualTokens`、`TestTokenMeterRelayPrefixDoesNotMultiplyNewContent`、`TestRequiredInputAutomaticallyFitsWorkingBudget`

导入　`Contracts/protocol` 包

### budget_test.go

[Agent/context/budget_test.go](budget_test.go) · agent.context · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestChangedToolArgumentsInvalidateObservedTokenCount`、`TestMeterPrefixOwnsNestedMessageData`、`TestEstimateMessagesIgnoresOpaqueSignaturesAndInlineData`、`TestTokenMeterAndThresholdResistNaNInfAndNonPositivePercent`

导入　`Contracts/protocol` 包
