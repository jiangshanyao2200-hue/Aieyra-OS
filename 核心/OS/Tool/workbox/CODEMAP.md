<!-- Path index maintained by docs/维护索引.mjs -->
# Tool/workbox · 代码地图

参见 [Tool/workbox/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### bindings.go

[Tool/workbox/bindings.go](bindings.go) · tool.workbox · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`pointerParts`、`Select`、`reference`、`validateBindings`、`Bind`、`bind`

引用方　`Core/extensionhost` 包、`Core` 包

### definition.go

[Tool/workbox/definition.go](definition.go) · tool.workbox · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`Schema`、`StateSchema`、`MaxSteps`、`identifier`、`Tool`、`Condition`、`Step`、`AgentTemplate`、`Definition`、`Package`、`strict`、`Decode`、`Validate`

导入　`Tool/contract` 包

引用方　`Core/extensionhost` 包、`Core` 包

### request.go

[Tool/workbox/request.go](request.go) · tool.workbox · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`Request`、`DecodeRequest`、`RequestSchema`、`CommandManual`

引用方　`Core/extensionhost` 包、`Core` 包

### state.go

[Tool/workbox/state.go](state.go) · tool.workbox · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`StepState`、`LockedTool`、`Instance`、`New`、`CompletedResults`、`Next`、`Prepare`、`Interrupted`、`Finish`

导入　`Contracts/protocol` 包、`Tool/contract` 包

引用方　`Core/extensionhost` 包、`Core` 包

### workbox_test.go

[Tool/workbox/workbox_test.go](workbox_test.go) · tool.workbox · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`sample`、`instance`、`TestWorkflowAdmissionAndReviewBoundary`、`TestInterruptedEffectsNeverReturnToPending`、`TestConditionsUseActualResultsAndUnavailableBindingsFail`、`TestDefinitionRejectsUndeclaredToolsAndDependencies`、`TestAcceptedInputAndDefinitionAreIndependentSnapshots`
