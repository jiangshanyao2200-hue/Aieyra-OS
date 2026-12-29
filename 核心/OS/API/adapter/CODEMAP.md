<!-- Path index maintained by docs/维护索引.mjs -->
# API/adapter · 代码地图

参见 [API/adapter/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### builtin.go

[API/adapter/builtin.go](builtin.go)

源码声明　`Features`、`Route`、`builtinRule`、`builtinData`、`builtinRules`、`init`、`validateRoutes`、`ResolveRoute`、`ResolveBuiltins`

导入　`API/catalog` 包、`Contracts/protocol` 包

引用方　`API/transport` 包、`Core/extensionhost` 包、`Core` 包

### builtin_test.go

[API/adapter/builtin_test.go](builtin_test.go)

源码声明　`TestBuiltinRoutes`

导入　`Contracts/protocol` 包

### definition.go

[API/adapter/definition.go](definition.go) · api.adapter · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Selection`、`Field`、`Definition`、`identity`、`digest`、`route`、`header`、`Validate`、`hasASCIIControl`、`validModelIdentifier`、`rejectDuplicateAdapterKeys`、`checkAdapterJSONNoDup`、`Decode`、`validRoute`、`Prepare`

导入　`API/parameters` 包、`Contracts/protocol` 包

引用方　`API/transport` 包、`Core/extensionhost` 包、`Core` 包

### definition_test.go

[API/adapter/definition_test.go](definition_test.go) · api.adapter · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`example`、`TestPreparePreservesProtocolContentAndExplicitUserValues`、`TestAdmissionRejectsRoutingCredentialsAndProtocolMutation`、`TestNativeRouteKeepsModelEscapedAndOutputValuesIndependent`、`TestAdapterRejectsDotSegmentModelTraversal`

导入　`API/parameters` 包

### gpt_routes_test.go

[API/adapter/gpt_routes_test.go](gpt_routes_test.go)

源码声明　`TestGPTWireRoster`、`TestGeminiWireRoster`、`TestAmbiguousRoutes`

导入　`Contracts/protocol` 包

### stage112_adapter_test.go

[API/adapter/stage112_adapter_test.go](stage112_adapter_test.go)

源码声明　`TestStage112AdapterRejectsTraversalAndQueryCharsInModelAliasesAndRoutes`

### wave107_adapter_test.go

[API/adapter/wave107_adapter_test.go](wave107_adapter_test.go)

源码声明　`TestWave107AdapterRejectsDuplicateKeysExtraAuthHeadersAndRemotePlainHTTP`
