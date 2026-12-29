<!-- Path index maintained by docs/维护索引.mjs -->
# Agent/contract · 代码地图

参见 [Agent/contract/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### definition.go

[Agent/contract/definition.go](definition.go) · agent.contract · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Definition`、`TeamMember`、`Team`、`identifier`、`version`、`rawMessageType`、`structJSONFields`、`validateStrictJSONObject`、`validateStrictJSONObjectBody`、`validateStrictJSONValue`、`decode`、`validNames`、`validPrompt`、`hasAgentControlChar`、`ParseDefinition`、`ParseTeam` 等 17 项

导入　`Contracts/context` 包

引用方　`Agent/official` 包、`Core/extensionhost` 包、`Core` 包

### definition_test.go

[Agent/contract/definition_test.go](definition_test.go) · agent.contract · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fixtureDefinition`、`TestDefinitionRejectsInvalidDefaultsAndResourceReferences`、`TestTeamRejectsUnknownMembersAndDuplicateRoleOrSetting`、`TestStrictAgentContractRejectsNullDuplicatesAndCaseFoldedFields`

### delivery.go

[Agent/contract/delivery.go](delivery.go) · agent.contract · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`AgentContract`、`AgentArtifact`、`AgentDelivery`、`AgentReceiptRef`、`AgentCriterionCheck`、`AgentReview`、`AgentOutcome`、`CloneContract`、`hasDeliverableControlChar`、`hasMultilineContractControlChar`、`isReservedDeliverableSegment`

引用方　`Agent/official` 包、`Core/extensionhost` 包、`Core` 包

### delivery_test.go

[Agent/contract/delivery_test.go](delivery_test.go) · agent.contract · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestContractBoundsPathsAndCopy`

### instance.go

[Agent/contract/instance.go](instance.go) · agent.contract · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`InstanceDefinition`、`Instance`、`WorkflowBinding`

引用方　`Agent/official` 包、`Core/extensionhost` 包、`Core` 包

### package.go

[Agent/contract/package.go](package.go) · agent.contract · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`PackageRuntime`、`ModelRequirements`、`AgentBudget`、`AgentPolicy`、`AgentView`、`Package`、`Validate`、`validPackageFile`、`packagePrompt`、`DecodePackage`

引用方　`Agent/official` 包、`Core/extensionhost` 包、`Core` 包

### package_test.go

[Agent/contract/package_test.go](package_test.go) · agent.contract · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`packageFixture`、`decodeFixture`、`TestAgentPackageReadsOnlyExplicitPublicFilesAndSections`、`TestAgentPackageRejectsIncompleteOrUnsafeContracts`、`TestAgentPackageLegacyAliasesRemainPackageLocalAndCloneIndependent`

导入　`Contracts/context` 包

### stage119_agent_contract_test.go

[Agent/contract/stage119_agent_contract_test.go](stage119_agent_contract_test.go)

源码声明　`TestStage119AgentDefinitionAndViewRejectControlChars`

### task.go

[Agent/contract/task.go](task.go) · agent.contract · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`AgentSpec`

导入　`Contracts/context` 包、`Contracts/protocol` 包

引用方　`Agent/official` 包、`Core/extensionhost` 包、`Core` 包

### time.go

[Agent/contract/time.go](time.go) · agent.contract · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`AgentRunInterval`、`AgentRunTime`

引用方　`Agent/official` 包、`Core/extensionhost` 包、`Core` 包

### wave115_delivery_test.go

[Agent/contract/wave115_delivery_test.go](wave115_delivery_test.go)

源码声明　`TestWave115CloneContractRejectsControlCriteriaDotDotAndExtendedReservedNames`
