<!-- Path index maintained by docs/维护索引.mjs -->
# API/parameters · 代码地图

参见 [API/parameters/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### catalog.go

[API/parameters/catalog.go](catalog.go) · api.parameters · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`setCatalogPath`、`detachOptionValue`、`ApplyCatalog`、`slicesHas`

引用方　`API/adapter` 包、`API/catalog` 包、`API/parameters` 包、`Core` 包

### generic.go

[API/parameters/generic.go](generic.go) · api.parameters · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`validReasoningEffort`、`validReasoningBudget`、`validServiceTier`、`validReasoningSummary`、`Sampling`、`stripSamplingOptions`、`ApplyGeneric`、`upperASCII`

引用方　`API/adapter` 包、`API/catalog` 包、`API/parameters` 包、`Core` 包

### learned.go

[API/parameters/learned.go](learned.go) · api.parameters · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`validLearnedSpec`、`Learned`

引用方　`API/adapter` 包、`API/catalog` 包、`API/parameters` 包、`Core` 包

### parameters_test.go

[API/parameters/parameters_test.go](parameters_test.go) · api.parameters · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCloneOptionsDetachesSnapshotAndKeepsExplicitValues`、`TestGenericMappingsKeepExplicitFalseAndZero`、`TestReviewedRuleWinsAndStreamConstraintIsPerRequest`、`TestDescriptorRejectsIdentityAndNonFiniteValues`、`TestSnapshotMatchesJSON`、`BenchmarkModelOptionsSnapshot`、`TestCatalogEdgeCasesInvalidBudgetEmptyWirePathAndAdaptiveAlwaysThinking`

导入　`API/parameters` 包

### paths.go

[API/parameters/paths.go](paths.go) · api.parameters · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`parameterIdentifier`、`reservedWireSegments`、`isReservedWireSegment`、`safeWirePath`、`ValidPath`

引用方　`API/adapter` 包、`API/catalog` 包、`API/parameters` 包、`Core` 包

### profile.go

[API/parameters/profile.go](profile.go) · api.parameters · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Spec`、`Rule`、`Profile`

导入　`Contracts/protocol` 包

引用方　`API/adapter` 包、`API/catalog` 包、`API/parameters` 包、`Core` 包

### stage105_params_test.go

[API/parameters/stage105_params_test.go](stage105_params_test.go)

源码声明　`TestLearnedEnforcesNestedDenylistAndStructuralChecks`、`TestApplyGenericSetsGoogleResponseMimeTypeBeforeCatalogReturn`

### values.go

[API/parameters/values.go](values.go) · api.parameters · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`CloneOptions`、`snapshotValue`、`ValidValue`、`Number`

引用方　`API/adapter` 包、`API/catalog` 包、`API/parameters` 包、`Core` 包

### wave122_parameters_test.go

[API/parameters/wave122_parameters_test.go](wave122_parameters_test.go)

源码声明　`TestWave122ReservedWireSegmentsAndGenericValidation`

导入　`API/parameters` 包

### wave97_parameters_test.go

[API/parameters/wave97_parameters_test.go](wave97_parameters_test.go)

源码声明　`TestWave97ParametersBlocksBillingAndControlFieldsAndCleansThinking`
