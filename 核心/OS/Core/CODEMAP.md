<!-- Path index maintained by docs/维护索引.mjs -->
# Core · 代码地图

参见 [Core/AGENTS.md](AGENTS.md) 和[工程地图](../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### activity_report_preview_test.go

[Core/activity_report_preview_test.go](activity_report_preview_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestReportActivityCarriesContent`

### activity_title_test.go

[Core/activity_title_test.go](activity_title_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestToolboxActivitySaysWhatItDid`

### agent_budget.go

[Core/agent_budget.go](agent_budget.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`tokenBudgetReached`、`requestBudgetError`、`repairBudgetError`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_budget_test.go

[Core/agent_budget_test.go](agent_budget_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestInteractiveBudgetDistinctFromExplicitTaskLimit`、`TestBudgetTokenFailurePreservesPlanAndExplicitChildLimit`、`TestBudgetWorkspaceTokenFailureRequiresExplicitNewTurn`、`TestBudgetRejectedResponseRetainedWithoutToolExecution`

### agent_care_test.go

[Core/agent_care_test.go](agent_care_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestModelsReadinessMatchesImageExecution`、`TestMemoryLookupShowsLateMatchAndReadReference`

### agent_contracts.go

[Core/agent_contracts.go](agent_contracts.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`AgentSpec`、`AgentContract`、`AgentArtifact`、`AgentDelivery`、`AgentReceiptRef`、`AgentCriterionCheck`、`AgentReview`、`AgentOutcome`、`AgentRunInterval`、`AgentRunTime`

导入　`Agent/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_delivery_recovery.go

[Core/agent_delivery_recovery.go](agent_delivery_recovery.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`pendingDeliveryBoundary`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_delivery_recovery_test.go

[Core/agent_delivery_recovery_test.go](agent_delivery_recovery_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAgentRecoversPrematureDeliveryWithoutRestartingProcess`

### agent_failure.go

[Core/agent_failure.go](agent_failure.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`AgentFailure`、`classifyAgentFailure`、`htmlTitlePattern`、`extractHTMLTitle`、`sanitizeFailureCredentials`、`localErrorText`、`failureHeading`、`modelAvailabilityFailure`、`upstreamErrorText`

导入　`API/codec` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_failure_test.go

[Core/agent_failure_test.go](agent_failure_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestFailureRetainsLongThinkingRecoveryReason`、`TestFailureOriginRequiresEvidence`、`TestFailureStructuredServerErrorPreservesSpecificDecisions`、`TestFailureCompletionBoundaryRequiresLocalEvidence`、`TestFailureTitlesTellModelProblems`

### agent_official_upgrade_test.go

[Core/agent_official_upgrade_test.go](agent_official_upgrade_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestFixedRoleRetainsPreviousOfficialPromptPackage`

导入　`Core/extensionhost` 包、`Core/modules` 包

### agent_open_requests_test.go

[Core/agent_open_requests_test.go](agent_open_requests_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestLegacyRequestLimitAllowsMoreThan128RequestsAnd16Turns`、`TestStartupCompactionProcessesMoreThanEightBatches`、`TestCompletedHistoryDoesNotLimitNewTasksOrRestart`、`TestResolvedHumanRequestsDoNotLimitFutureQuestions`

### agent_package_boundary_test.go

[Core/agent_package_boundary_test.go](agent_package_boundary_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAgentPackageFinalBoundaryRacesMessageAdmission`、`TestAgentPackageRecoveryDrainPreservesNewTurnMessages`、`TestAgentPackageCreationReceiptSurvivesPackageChanges`、`TestAgentPackageRecoveredMessagesPrecedeNewUserTurn`、`TestTurnRestoresHistoryAndUsesCurrentProgramScope`、`TestPackageProgramRejectsFoldedKeysAndDisabledParent`

导入　`Agent/contract` 包

### agent_package_cancel_test.go

[Core/agent_package_cancel_test.go](agent_package_cancel_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAgentPackageCancellationReachesOwnedMemberAndRejectsUnrelated`

### agent_package_export.go

[Core/agent_package_export.go](agent_package_export.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`maxAgentTemplateBytes`、`agentTemplateExport`、`exportAgentTemplate`、`archiveAgentTemplate`

导入　`Core/extensionhost` 包、`Core/modules` 包、`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_export_test.go

[Core/agent_package_export_test.go](agent_package_export_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAgentPackageExportPreservesSignatureAndBounds`、`TestAgentPackageExportPublicOnlyAndFreshImport`、`TestAgentPackageExportExactDisabledOldSourceAndFailures`

导入　`Agent/contract` 包、`Core/modules` 包

### agent_package_host.go

[Core/agent_package_host.go](agent_package_host.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ensurePackageAgentHost`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_instance.go

[Core/agent_package_instance.go](agent_package_instance.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`packageAgentKey`、`validatePackageInstance`、`packageAgentCreation`、`createPackageAgent`、`createSupervisedPackageAgent`

导入　`Agent/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_management.go

[Core/agent_package_management.go](agent_package_management.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`packageManagementActorLocked`、`packageManagementPermission`、`packageFixedRoleEnabled`

导入　`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_management_test.go

[Core/agent_package_management_test.go](agent_package_management_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAgentPackagePrimaryManagementIsScopedAndCannotReenable`、`TestAgentPackageManagedChildCannotManageSiblingOrDisabledFixedRole`、`TestAgentPackageManagedRoleAdmissionIsAtomic`、`TestAgentPackageSendCannotBypassSupervisorsCurrentTools`、`TestPackageSupervisorCannotDropAgentsToolWhileSubordinatesMounted`

### agent_package_memory.go

[Core/agent_package_memory.go](agent_package_memory.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`packageMemoryWorkspace`、`instanceMemoryWorkspace`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_messages.go

[Core/agent_package_messages.go](agent_package_messages.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`queuePackageMessageLocked`、`queueAgentMessageLocked`、`hasPackageMessages`、`hasPackageMessagesLocked`、`sealPackageTurn`、`packageNoticeTargetLocked`、`drainPackageMessages`、`drainPackageMessagesBefore`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_official_test.go

[Core/agent_package_official_test.go](agent_package_official_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAgentPackageOfficialDisableBlocksCreationAndExistingInstance`、`TestAgentPackageOfficialDisableRejectsNewSteeringButKeepsAdmittedTurn`

导入　`Core/modules` 包

### agent_package_program.go

[Core/agent_package_program.go](agent_package_program.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`packageRuntimeKey`、`packageRuntimeContext`、`program`

导入　`Agent/contract` 包、`Core/modules` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_service.go

[Core/agent_package_service.go](agent_package_service.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`agentPackageCommand`、`agentPackageSources`、`packageAgentsCall`、`packageAgentCommand`、`changePackageAgent`、`changePackageAgentFor`

导入　`Core/modules` 包、`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_source.go

[Core/agent_package_source.go](agent_package_source.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`compiledAgents`、`compiledAgentPackages`、`loadCompiledAgentPackages`、`admitFixedRole`、`fixedRolePackageError`、`checkAgentModel`、`resolveAgentPackage`、`admitPackageAgent`、`admitPackageSteering`

导入　`Agent/contract` 包、`Agent/official` 包、`Core/extensionhost` 包、`Core/modules` 包、`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_team.go

[Core/agent_package_team.go](agent_package_team.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`validatePackageTeamLocked`、`validatePackageTeamIdentityLocked`

导入　`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_test.go

[Core/agent_package_test.go](agent_package_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`packageAgentFixture`、`agentPackageVersion`、`TestAgentPackageVersionPinSteeringAndPrivateOverride`、`TestAgentPackageMemberOutboxAndModelRequirements`、`TestAgentPackageOfficialPACAndReportsStayInstanceOwned`、`newPackageAgent`、`changePackageAgent`、`TestAgentPackageIdleExecutionPrivateMemoryAndRestart`、`TestAgentPackageExplicitTeamAuthorityAndPrivateOverrides`

导入　`Agent/contract` 包、`Core/modules` 包

### agent_package_tool.go

[Core/agent_package_tool.go](agent_package_tool.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`packageAgentTool`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_workflow.go

[Core/agent_package_workflow.go](agent_package_workflow.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`packageWorkflowBindingKey`、`packageWorkflowRunnerKey`、`packageWorkflowRunner`、`validateWorkflowBinding`、`admitBoundWorkflowTurn`、`createWorkflowPackageAgent`、`workflow`、`register`、`cancelWorkflowSpecialist`

导入　`Agent/contract` 包、`Tool/contract` 包、`Tool/workbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_package_workflow_test.go

[Core/agent_package_workflow_test.go](agent_package_workflow_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`standardWorkflowFixture`、`createStandardWorkflow`、`TestAgentPackageWorkboxActualPortIsolationAndRestart`、`TestAgentPackageWorkboxCreationRecoversUnlinkedIdleReceipt`、`standardImageWorkflow`、`TestAgentPackageWorkboxCancellationOutlivesSpecialistTurn`、`TestAgentPackageWorkboxOwnerCancellationStopsActiveSpecialist`

导入　`Core/modules` 包、`Tool/workbox` 包

### agent_tool.go

[Core/agent_tool.go](agent_tool.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`AgentToolDefinition`、`executeAgents`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_vision.go

[Core/agent_vision.go](agent_vision.go)

源码声明　`visionImageGrant`、`agentVisionTurn`、`toolVisionAdmissionKey`、`toolVisionAdmission`、`visionToolAllowed`、`admit`、`bind`、`recordNativeToolImages`、`project`、`workerVisionBinding`、`restoreWorkerVision`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### agent_vision_test.go

[Core/agent_vision_test.go](agent_vision_test.go)

源码声明　`astraFixtureReply`、`assertVisionToolReceipt`、`TestAstraVisionAgentRequest`、`TestAstraVisionWorkerScope`、`TestAstraVisionTurnScope`、`TestAstraVisionRetryOriginalAttachment`、`TestAstraVisionRepeatedAttachment`、`TestNativeToolImageTurnScope`

### api.go

[Core/api.go](api.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Thinking`、`ResponseFormat`、`StreamOptions`、`ChatRequest`、`BuildRequest`、`buildChatRequest`、`APIError`、`EventKind`、`Event`、`Client`、`New`、`newModelClient`、`NormalizeBaseURL`、`Endpoint`、`newRequest`、`Stream` 等 24 项

导入　`API/adapter` 包、`API/codec` 包、`API/request` 包、`API/transport` 包、`Contracts/protocol` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### api_adapter.go

[Core/api_adapter.go](api_adapter.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`apiAdapterSelection`、`sameAdapter`、`resolveAPIAdapter`、`modelRequest`

导入　`API/adapter` 包、`API/transport` 包、`Core/extensionhost` 包、`Core/modules` 包、`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### api_adapter_test.go

[Core/api_adapter_test.go](api_adapter_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`adapterFixture`、`TestAPIAdapterActualRequestDisableAndDamagedPackage`、`TestAPIAdapterWorkerSnapshotAndCancellation`、`RunWorkerMissingAdapterForTest`、`TestAPIAdapterControlAdmissionAndSettingsHandoff`

导入　`API/adapter` 包、`Core/extensionhost` 包、`Core/modules` 包、`Core/platform` 包

### api_live_test.go

[Core/api_live_test.go](api_live_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`liveSettings`、`TestLiveStreamBasic`、`TestLiveReasoning`、`TestLiveThinkingModeIgnoresTemperature`、`TestLiveMultiTurn`、`TestLiveUnknownModelIsRejected`、`TestLiveLegacyModelNameStillServed`、`TestLiveBadKeyIsRejected`、`TestLiveJSONMode`

### api_test.go

[Core/api_test.go](api_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestChatCompatibilityOmitsStoredResponseMetadata`、`TestDisabledSSEReturnsCompleteReplyAndUsage`、`TestBuildRequestOmitsDeprecatedParams`、`TestBuildRequestThinkingMode`、`TestBuildRequestNonThinkingMode`、`TestBuildRequestJSONModeAndUserID`、`TestNewNormalizesBaseURL`、`TestAPIErrorHint`、`TestUsageString`、`TestStreamChunkParsing`

### attachment_contract.go

[Core/attachment_contract.go](attachment_contract.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ComposerAttachment`

导入　`Contracts/protocol` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### attachment_gc.go

[Core/attachment_gc.go](attachment_gc.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`isOpaqueMediaFile`、`attachmentGCResult`、`readBoundedGCFile`、`attachmentUsagePath`、`attachmentLease`、`collectAttachments`、`scanAttachmentReferences`、`rememberAttachmentJSON`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### attachment_gc_test.go

[Core/attachment_gc_test.go](attachment_gc_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`gcFixture`、`gcAsset`、`gcWrite`、`gcExists`、`TestAttachmentGCReferencesAndLegacy`、`TestAttachmentGCConservativeFailures`、`TestAttachmentGCRetainedModuleReferences`、`TestAttachmentGCModuleDamageOrLiveWriterRetainsAll`、`TestAttachmentGCContextLifetimes`、`TestAttachmentLeaseHelper`、`TestAttachmentGCNativeProcessLocks`、`TestAttachmentGCScansSQLite3AndCaseInsensitiveExtensions`

### attachment_lock_other.go

[Core/attachment_lock_other.go](attachment_lock_other.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`lockAttachmentUsage`、`attachmentProcessAbsent`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### attachment_lock_windows.go

[Core/attachment_lock_windows.go](attachment_lock_windows.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`lockAttachmentUsage`、`attachmentProcessAbsent`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### base_tools.go

[Core/base_tools.go](base_tools.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`baseToolMode`、`baseToolNames`、`toolboxCapabilities`、`baseToolPermissions`、`toolboxAvailable`、`workflowAvailable`、`baseToolsSentence`、`baseContractTail`、`baseMatrixContract`、`baseTerminalContract`

导入　`Tool/contract` 包、`Tool/toolbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### base_tools_report_test.go

[Core/base_tools_report_test.go](base_tools_report_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`baseReportWorkspace`、`baseReportContext`、`baseReportCall`、`definitionNames`、`TestBaseReportToolOnOSDesktopHost`、`TestBaseReportToolAbsentOnTerminalHost`、`TestBaseToolsSentenceMentionsReportConditionally`

### base_tools_test.go

[Core/base_tools_test.go](base_tools_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`baseModeRun`、`TestBaseToolModeMatrixRequestAndCompletion`、`TestFullToolModeStillGatesPlannedDelivery`、`TestBaseToolPermissionsKeepOnlyGrantedBaseTools`、`TestTerminalHostUsesBaseToolsAndTerminalContract`、`TestEmptyFinalUsesLastCommentaryOrNudgesOnce`

### base_url_security_test.go

[Core/base_url_security_test.go](base_url_security_test.go)

源码声明　`testOpenAISettings`、`TestSettingsValidateRejectsPlaintextHTTPUinfoBypassAndMalformedURLs`、`TestSettingsValidateAcceptsLoopbackIPv6AndValidHTTPS`、`TestIsLoopbackBaseURLStrictChecks`

### cancel_persistence_test.go

[Core/cancel_persistence_test.go](cancel_persistence_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`cancelPersistenceBlockedDirectory`、`cancelPersistenceManager`、`cancelPersistenceJob`、`cancelPersistenceDenyRecord`、`TestCancelPersistenceFailureReachesProviderAndPreservesSibling`、`TestWorkspaceCancelSnapshotFailureStopsEveryRoleAndRetainsRequest`、`TestCoreLinkCancelPersistenceFailureStopsVerifiedServices`

### canvas_authority.go

[Core/canvas_authority.go](canvas_authority.go)

源码声明　`canvasGrant`、`canvasDirectory`、`canvasGrantFor`、`canvasSetAccess`、`allowed`、`canvasAccounting`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### canvas_authority_test.go

[Core/canvas_authority_test.go](canvas_authority_test.go)

源码声明　`TestCanvasMemberRevocationAndIsolatedBilling`、`TestCanvasOrderRepairLedger`、`TestCanvasGrantRejectsOversizedOrNonRegularFileAndInvalidUsageID`

### canvas_clipboard.go

[Core/canvas_clipboard.go](canvas_clipboard.go)

源码声明　`canvasClipboardRequest`、`canvasClipboardResult`、`canvasClipboard`、`canvasDropFiles`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### canvas_clipboard_other.go

[Core/canvas_clipboard_other.go](canvas_clipboard_other.go)

源码声明　`platformCanvasClipboard`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### canvas_clipboard_test.go

[Core/canvas_clipboard_test.go](canvas_clipboard_test.go)

源码声明　`TestCanvasDropFilesPreservesNames`、`TestCanvasClipboardRejectsForeignBeforeAccess`

### canvas_clipboard_windows.go

[Core/canvas_clipboard_windows.go](canvas_clipboard_windows.go)

源码声明　`canvasUser`、`canvasKernel`、`canvasQueryDrop`、`canvasSequence`、`platformCanvasClipboard`、`canvasAllocateDrop`、`canvasReadDrop`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### canvas_clipboard_windows_test.go

[Core/canvas_clipboard_windows_test.go](canvas_clipboard_windows_test.go)

源码声明　`TestCanvasPrivateStationFiles`、`TestCanvasFileListNativeShell`

### canvas_expert.go

[Core/canvas_expert.go](canvas_expert.go)

源码声明　`defaultArtistName`、`legacyArtistName`、`artistFile`、`artistFileLimit`、`drawingProfile`、`drawingRegistration`、`drawingIntent`、`digest`、`valid`、`displayName`、`accepts`、`errArtistProfile`、`readDrawingRegistration`、`artistIntentDigest`、`drawingExpertView`、`drawingMember` 等 17 项

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### canvas_expert_test.go

[Core/canvas_expert_test.go](canvas_expert_test.go)

源码声明　`TestPortableDrawingMember`、`TestPortableDrawingMigration`、`TestPortableMemberProjects`、`TestPortableVeraDigest`、`TestDrawingNameIsNotASessionKey`

### canvas_iris.go

[Core/canvas_iris.go](canvas_iris.go)

源码声明　`irisChatParameters`、`irisTurn`、`irisID`、`chatModelProfile`、`irisModelHint`、`irisBinding`、`irisGuide`、`irisTurnScope`、`irisOps`、`irisCode`、`irisPermissions`、`irisTools`、`irisDecision`、`irisCharacterOption`、`irisCharacterTools`、`irisModelDecision` 等 25 项

导入　`API/catalog` 包、`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### canvas_iris_test.go

[Core/canvas_iris_test.go](canvas_iris_test.go)

源码声明　`irisCall`、`TestIrisInspectionAndBatchPermissions`、`TestIrisToolContract`、`TestIrisModelIsolation`、`TestIrisEphemeralPreview`、`TestIrisNativeDialogueAndFunctionCalling`、`TestIrisContactSheetPreservesInputOrder`、`TestIrisRequiredToolToCanvasOrder`、`TestIrisZoomScope`、`TestIrisScopedViewReplacesSheet`、`TestIrisMissingVisionStopsBeforeRequest`、`TestIrisCharacterChoiceIsLimitedToThisCatalogue`、`TestIrisCapabilityCountsWithoutTools`、`TestIrisActionScopeMatchesFinalTools`

### canvas_live_test.go

[Core/canvas_live_test.go](canvas_live_test.go)

源码声明　`oneShotImageTransport`、`RoundTrip`、`TestCanvasAuthorizedGateway`

### canvas_offers.go

[Core/canvas_offers.go](canvas_offers.go)

源码声明　`canvasOffer`、`canvasCloud`、`canvasCloudKey`、`canvasOffers`、`canvasCloudPrefix`、`profile`、`choice`、`resolveCanvasChoice`、`canvasRouteSizes`、`joinCanvasOffers`

导入　`API/catalog` 包、`Contracts` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### canvas_shellcopy_windows_test.go

[Core/canvas_shellcopy_windows_test.go](canvas_shellcopy_windows_test.go)

源码声明　`TestCanvasRealShellCopyIsolated`

### canvas_snapshot.go

[Core/canvas_snapshot.go](canvas_snapshot.go)

源码声明　`canvasLocation`、`canvasShortAddress`、`parseCanvasLocation`、`canvasSnapshot`、`readCanvasSnapshot`、`canvasArtworkNumber`、`placementNumber`、`lookup`、`selectWork`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### canvas_snapshot_test.go

[Core/canvas_snapshot_test.go](canvas_snapshot_test.go)

源码声明　`TestCanvasSnapshotAddressAndDigest`、`TestCanvasPublicNumberFollowsPlacementAndVersion`

### canvas_view.go

[Core/canvas_view.go](canvas_view.go)

源码声明　`canvasReadArtifact`、`canvasViewTicket`、`canvasViewAllowed`、`readCanvasPixels`、`attach`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### canvas_view_test.go

[Core/canvas_view_test.go](canvas_view_test.go)

源码声明　`TestPortableCanvasPixelTransport`、`TestReadCanvasPixelsUsesRootLstatAndSameFileWithoutEvalSymlinksAncestorBreak`

### canvas_workbench.go

[Core/canvas_workbench.go](canvas_workbench.go)

源码声明　`canvasWorkbench`、`defaultSize`、`canvasUpload`、`payload`、`generate`

导入　`API/images` 包、`Contracts/protocol` 包、`Contracts` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### canvas_workbench_test.go

[Core/canvas_workbench_test.go](canvas_workbench_test.go)

源码声明　`TestCanvasWorkbenchOrderViaDesktop`、`TestCanvasWorkbenchReferencesAndQuality`、`TestCanvasKeyOfferUsesEnabledConnectionOnly`

导入　`Contracts/protocol` 包、`Contracts` 包

### center_tools.go

[Core/center_tools.go](center_tools.go)

源码声明　`centerProgram`、`centerToolDefinitions`、`centerToolTitle`、`centerActivityPreview`、`centerActionableFailure`、`executeCenterTool`、`decodeCenterReceipt`、`firstNonEmpty`

导入　`Agent/program` 包、`Tool/base/official/center` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### center_tools_test.go

[Core/center_tools_test.go](center_tools_test.go)

源码声明　`TestCenterProgramToolsMigrationAndStrictIsolation`、`TestCenterCrossRoleBlockedAndDAGDelegation`、`TestCenterActivityPreview`、`TestCenterDelegateDAGSendResultCancel`、`TestCenterReceiptFailureWithoutMessage`

导入　`Tool/base/official/center` 包

### chat_images_test.go

[Core/chat_images_test.go](chat_images_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`goImageSettings`、`TestImageCapabilityRequiresVerifiedEndpointModelProtocol`、`TestBailianImageCapabilityRequiresVerifiedCombination`、`TestChatImageToolBatchOrderSnapshotPrefixAndReasoning`、`TestImageSnapshotMetadataDetailAndByteLimits`、`TestChatImagesFollowMergedSystemHistory`

### chat_reasoning_wire_test.go

[Core/chat_reasoning_wire_test.go](chat_reasoning_wire_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAlphaEmptyReasoningWireAndProviderIsolation`、`TestAlphaStrictThinkingToolRoundTrip`

### chat_retry.go

[Core/chat_retry.go](chat_retry.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`chatRetryRequest`、`retryChat`、`chatRetryRequestID`、`chatRetryReadOnlyTool`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### chat_retry_test.go

[Core/chat_retry_test.go](chat_retry_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestChatRetryUsesOneOriginalInputAndOneExecution`、`TestWorkspaceRetryChatBlockedDuringManualCompactionAndContextClean`、`TestConversationReportsRejectsNonDirectoryReportPath`、`TestChatRetryEnforcesSingleWorkspaceObserverMutexAndResetsRunStarted`

### chat_system_merge_test.go

[Core/chat_system_merge_test.go](chat_system_merge_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestChatRequestMergesLeadingSystemMessages`

### chat_tool_failure_test.go

[Core/chat_tool_failure_test.go](chat_tool_failure_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestInvalidChatToolRetainsFinishUsageAndFailureIdentity`

### chat_tools.go

[Core/chat_tools.go](chat_tools.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ChatToolDefinition`、`InvalidToolResponseError`、`singleFunctionKey`、`requiresSingleFunction`、`StreamChatTools`

导入　`API/codec` 包、`API/request` 包、`API/transport` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### child_prompts.go

[Core/child_prompts.go](child_prompts.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`childPromptID`、`childPromptFile`、`loadChildPrompt`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### code_split_test.go

[Core/code_split_test.go](code_split_test.go)

源码声明　`TestCodeOldGrantsDoNotReopenArtistOrMemberActions`

### codex_sub2_fidelity.go

[Core/codex_sub2_fidelity.go](codex_sub2_fidelity.go)

源码声明　`sub2APIKeyPattern`、`isSub2APIKeyFormat`、`isSub2GatewayTarget`、`isSub2GPTRoute`、`isOfficialOpenAIEndpoint`、`gptSupportsCacheRetention24h`

导入　`API/request` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### codex_sub2_fidelity_test.go

[Core/codex_sub2_fidelity_test.go](codex_sub2_fidelity_test.go)

源码声明　`TestIsSub2GPTRoute`、`TestSub2ProtocolAutoUpgradesToResponses`、`TestSub2GPTRouteZeroSpoofingRoundTripAndTurnState`、`TestGPTPromptCacheRetentionMatrix`、`TestNonSub2RouteKeepsDefaultAieyraUserAgent`、`TestLiveSub2GPTResponses`

导入　`API/transport` 包

### coding_dispatch.go

[Core/coding_dispatch.go](coding_dispatch.go)

源码声明　`codingDispatchKey`、`codingProjectInfo`、`codingProjects`、`codingDispatch`、`workerProgressSummary`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### coding_receipts.go

[Core/coding_receipts.go](coding_receipts.go)

源码声明　`codingEditLimit`、`codingEditLog`、`codingSource`、`valid`、`codingEdit`、`codingEditTask`、`recordCodingStep`、`codingResultEvidence`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### coding_receipts_test.go

[Core/coding_receipts_test.go](coding_receipts_test.go)

源码声明　`TestCodingTaskResultEdits`、`TestCodingEditOwnershipAndLimit`

### compaction_recovery.go

[Core/compaction_recovery.go](compaction_recovery.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`compactionMustStop`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### compaction_recovery_test.go

[Core/compaction_recovery_test.go](compaction_recovery_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCompactionRecoveryRespectsLimitsAndProviderDecisions`

### compaction_window.go

[Core/compaction_window.go](compaction_window.go)

源码声明　`fitCompactionCut`、`pacSummaryPrefix`、`pacInputCost`、`summaryWindow`、`fit`、`pac`、`structured`

导入　`Agent/context/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### compaction_window_test.go

[Core/compaction_window_test.go](compaction_window_test.go)

源码声明　`TestCompactionWindowKeepsParallelToolReceiptsTogether`、`TestCompactionWindowPreservesPrefixAndExactMaintenance`、`TestCompactionWindowSizesStructuredTranscript`

导入　`Agent/context/structured` 包、`Agent/official/Eyra/context` 包

### contact_human_race_test.go

[Core/contact_human_race_test.go](contact_human_race_test.go)

源码声明　`TestContactHumanDeletionPending`、`TestContactHumanDeletionPendingReplay`、`deletionAfterContactSnapshot`、`TestContactDeleteStaleAdmission`

### context.go

[Core/context.go](context.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ContextBudget`、`TokenMeter`、`EstimateMessages`、`CompactCut`、`CompactWorkCut`、`CompactSummary`、`ContextCompression`、`Checkpoint`、`compactSourceTokens`、`keepUserOriginals`、`compactRequiredTokens`、`Message`、`CompletionFunc`、`compactionSettings`、`compactInstruction`、`summaryProjection` 等 24 项

导入　`Agent/context/contract` 包、`Agent/context/structured` 包、`Agent/context/summary` 包、`Agent/context` 包、`Agent/official/Eyra/context` 包、`Contracts/storage` 包、`Core/sessionservice` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### context_checkpoint_history_test.go

[Core/context_checkpoint_history_test.go](context_checkpoint_history_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestContextCheckpointPreservesDisplayedHistory`

### context_compaction.go

[Core/context_compaction.go](context_compaction.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`CompactionState`、`contextCompactionKey`、`compactBoundaryKey`、`memoryEditHistoryKey`、`contextCompaction`、`cloneCompaction`、`snapshot`、`set`、`compactionPending`、`validateCompaction`、`requestContextCompaction`、`scheduledCompaction`、`record`、`begin`、`completed`、`commitContextCheckpoint` 等 22 项

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### context_compaction_test.go

[Core/context_compaction_test.go](context_compaction_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMemoryEditCompactionRuntime`、`TestMemoryEditPermitCancellationAndRecovery`、`TestManualCompactionRuntime`、`TestCompactionBoundaryIdentityAndRecovery`、`TestScheduledCompactionRestoresPortableJournalPrepare`

### context_compaction_view.go

[Core/context_compaction_view.go](context_compaction_view.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`checkpointText`、`compactionMessageText`、`compactionTextPage`、`compactionSourcePage`、`compactionKey`、`compactionPhaseText`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### context_compaction_view_test.go

[Core/context_compaction_view_test.go](context_compaction_view_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCompactionActivityCommittedContentAndHistoryPages`、`TestCompactionFailureAndForeignActorNeverBecomeCompletion`、`TestIdentityActivityProjectsTaskWithoutPrivatePrompt`

### context_legacy_alias_test.go

[Core/context_legacy_alias_test.go](context_legacy_alias_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestLegacyContextAliasesUseCurrentCompactionAndDurableReceipt`

### context_memory_test.go

[Core/context_memory_test.go](context_memory_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkingContextBudgetSeparateFromCapacity`、`TestLongSingleTurnCompactsAndCompletesWithoutReplayingTools`、`TestLargeRequiredAssignmentContinuesWithinModelCapacity`、`TestFixedPromptDoesNotCompactTinyToolExchange`、`TestNonReducingCheckpointKeepsExactContextAndContinues`、`TestCompactionSavingExcludesExactTaskAndPlan`、`TestFailedCompactionRetainsExactContextAndCanFinish`、`TestExplicitProviderRejectionDuringCompactionStopsWithoutBypass`、`TestCompactionCooldownRetainsRecentEvidenceWithoutExceedingModel`、`TestArchiveRecallReadsBoundedRecentPages`、`TestCompactWithinToolLoopRetainsUserAndDoesNotSplitPendingCalls`、`TestAstraMigrationAndStatelessToolReasoning`、`TestGPTFastUsesWireTierAndExplicitDefault`

### context_package.go

[Core/context_package.go](context_package.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`contextPackageRegistry`、`resolveContextPackage`、`availableContextProviders`

导入　`Agent/context/contract` 包、`Agent/context/packaged` 包、`Contracts/context` 包、`Core/extensionhost` 包、`Core/modules` 包、`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### context_package_test.go

[Core/context_package_test.go](context_package_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`contextPackageFixture`、`TestContextPackageActualTurnUnavailableReopenAndRecovery`、`writeContextFixturePackage`、`TestContextPackageDigestRollbackAndAgentDependency`

导入　`Agent/context/packaged` 包、`Agent/context/structured` 包、`Agent/contract` 包、`Contracts/context` 包、`Core/modules` 包、`Tool/contract` 包

### context_provider.go

[Core/context_provider.go](context_provider.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`contextProviders`、`resolveContextProvider`、`legacyContextProvider`、`contextProviderMigration`、`validateSessionContextProvider`、`contextProviderSource`、`contextProviderView`、`hydrateContextCheckpoint`、`switchContextProvider`

导入　`Agent/context/contract` 包、`Agent/context/structured` 包、`Agent/official/Eyra/context` 包、`Agent/official` 包、`Contracts/context` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### context_provider_test.go

[Core/context_provider_test.go](context_provider_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestContextProviderMigrationRetainsBytesScopeRollbackAndReopen`、`TestContextProviderUnavailableStaleAndWriteFailurePreserveSelection`、`TestContextProviderArchiveRejectsRewrittenSourceAndCrossSession`、`TestContextProviderPACMigrationHydratesFullSummary`、`TestSwitchContextProviderAllowsEmptyNewSessionWithoutENOENT`

导入　`Agent/context/structured` 包、`Agent/official/Eyra/context` 包、`Contracts/context` 包

### context_test.go

[Core/context_test.go](context_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`summaryFor`、`TestCompactValidatesBeforeReplacingContext`、`TestCompactPreservesToolGroupsAndRecentTurns`、`TestArchiveRetainsExactOriginalAndRecallsDetails`、`TestRecallLongParagraphAndTurnBoundaries`

### context_user_originals_test.go

[Core/context_user_originals_test.go](context_user_originals_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`userOriginals`、`TestCheckpointKeepsUserOriginals`、`TestCheckpointUserOriginalsKeepLongInstructions`、`TestUserOriginalsReachTheModelAndStayStable`、`TestSummaryProjectionCannotDiscardExecutionOriginals`

### contracts.go

[Core/contracts.go](contracts.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Message`、`ToolCall`、`FunctionCall`、`Usage`、`ImageAttachment`、`ToolDefinition`、`WorkspaceEvent`、`WorkspaceCursor`、`WorkspaceGreeting`、`WorkspaceDocument`、`ToolPresentation`、`ToolPresentationColumn`、`WorkspaceLive`、`AgentUsage`、`AgentRequestTiming`

导入　`Contracts/protocol` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### control_registration.go

[Core/control_registration.go](control_registration.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`hasControlDotDot`、`validateControlPath`、`controlTools`、`registerControl`、`writeControlRegistration`、`controlRegistrationDirectory`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### control_registration_test.go

[Core/control_registration_test.go](control_registration_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestControlRegistrationExistingStorage`

### conversation_agents.go

[Core/conversation_agents.go](conversation_agents.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationOwner`、`conversationManager`、`conversationCall`、`conversationToolImage`、`conversationCreate`、`conversationPromptHash`、`conversationTextProjection`、`loadConversationPrompt`、`configureConversation`、`conversationSearchSettings`、`conversationImageSettings`、`conversationHelper`、`conversationTools`、`conversationSnapshot`、`conversationMessages`

导入　`Agent/program` 包、`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_agents_test.go

[Core/conversation_agents_test.go](conversation_agents_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestConversationIdleIndependentHistoryAndRestart`、`TestConversationPromptCASAndInFlightSnapshot`、`TestConversationCannotAcquireExecutionCapabilities`、`TestConversationTextModelProjectionPreservesArchive`、`TestConversationRejectsUnadvertisedExecutionTool`、`TestConversationImageCallHandlesMissingJobWithoutPanicOrLockLeak`、`TestConversationConfigureAndSessionModelRejectLinkMemberAndInvalidTitle`

### conversation_avatar.go

[Core/conversation_avatar.go](conversation_avatar.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`contactMediaID`、`contactMediaDigest`、`cleanContactAvatarRotation`、`contactAvatarRevision`、`occupiedAvatarIDs`、`initializeContactAvatar`、`initializeAvatarInBatch`

导入　`Agent/program` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包、`Theme/official` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_avatar_test.go

[Core/conversation_avatar_test.go](conversation_avatar_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestContactInnerRingCreateUpdateReopen`、`TestGroupAvatarEditsAndRetries`、`TestContactDefaultMediaKeepsExplicitRemovalAndReopen`、`TestContactAvatarRotationPersistsAndRejectsStaleDelivery`、`TestContactAvatarRotationValidation`

### conversation_builtin.go

[Core/conversation_builtin.go](conversation_builtin.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`builtinContactNames`、`builtinContactID`、`ensureBuiltinContacts`、`builtinProfile`、`defaultMotherModel`、`builtinModel`、`builtinTools`、`checkConversationAuthority`、`currentConversationToolAllowed`、`conversationPrompt`、`resolveConversationSpec`、`newBuiltinSession`、`contactSessionTemplate`

导入　`Agent/official` 包、`Agent/program` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_builtin_test.go

[Core/conversation_builtin_test.go](conversation_builtin_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestConversationQueuedRequestChecksFrozenModelAfterRebinding`、`TestBuiltinRevocationDuringResponsePreventsToolExecution`、`TestContactToolRevocationDuringResponsePreventsWrite`、`TestBuiltinContactsExistWithoutModelOrSession`、`TestBuiltinConversationFreezesModelForTurnAndFollowsNextBinding`、`TestGroupCanInviteBuiltinWithoutPrivateSession`

### conversation_chat_page.go

[Core/conversation_chat_page.go](conversation_chat_page.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`chatPageCursor`、`addRound`、`conversationChatPage`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_chat_page_conversation_test.go

[Core/conversation_chat_page_conversation_test.go](conversation_chat_page_conversation_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestChatPageConversationPagesRoundsFromArchive`、`TestChatPageWorkingConversationKeepsProgressInsideWorkTranscript`

### conversation_chat_page_test.go

[Core/conversation_chat_page_test.go](conversation_chat_page_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestChatPageGroupPagesBackwardsWithoutLossOrDuplicates`、`TestChatPageGroupDoesNotSplitRoundAcross200MessageChunk`

### conversation_compaction.go

[Core/conversation_compaction.go](conversation_compaction.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationCompaction`、`cloneConversationCompaction`、`conversationCompactionPending`、`validateConversationCompactions`、`conversationCompactionStatus`、`requestConversationCompaction`、`adoptConversationCompaction`、`settleConversationCompaction`、`conversationMaintenanceDone`、`finishConversationMaintenance`、`recoverConversationCompaction`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_compaction_test.go

[Core/conversation_compaction_test.go](conversation_compaction_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMotherConversationCompactionRuntime`、`TestMotherConversationCompactionCrashRecoveryDoesNotCallModel`、`TestMotherConversationCompactionToolRuntime`、`TestConversationCompactionRejectsPersistenceFailedState`

### conversation_contacts.go

[Core/conversation_contacts.go](conversation_contacts.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationCallerKey`、`contactProfileCreateKey`、`conversationContactsMu`、`contactEffects`、`conversationContact`、`builtinConversationRole`、`conversationPromptID`、`contactDir`、`readBoundedContactSnapshot`、`readContact`、`writeAvatar`、`writeContact`、`decodeContactAvatar`、`validContactText`、`contactPatch`、`thinkingParameterKeys` 等 54 项

导入　`Agent/program` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包、`Core/sessionservice` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_contacts_test.go

[Core/conversation_contacts_test.go](conversation_contacts_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`testAvatarURL`、`TestBuiltinContactCannotDeleteOrConfigureModelThroughSession`、`TestContactReopenUsesMessageTimeAfterModelChange`、`TestSessionActivityFollowsInboxPreview`、`TestContactReopenSkipsPendingAndConvergesAcrossWindows`、`TestConversationContactsSessionsSharedPromptAndArchive`、`TestConversationContactWorkTools`、`ordinaryContactViews`、`builtinContactViews`、`TestIdleContactOrderRemainsStableAcrossPolling`、`TestConversationListTiesUsePersistentIdentity`、`TestInboxPreviewPreservesLongEndingAndExistingSummary`、`TestContactEffectsPersistAndValidate`、`TestUpdateContactRollbackPreservesConcurrentTurnCompletion`

### conversation_defaults_test.go

[Core/conversation_defaults_test.go](conversation_defaults_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestConversationDefaultModelFollowsMotherAndKeepsSessionOverride`、`TestGroupInheritedModelCreateAddHandoffAndActualSend`

### conversation_greeting.go

[Core/conversation_greeting.go](conversation_greeting.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationGreeting`、`greetConversation`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_group_attachments_test.go

[Core/conversation_group_attachments_test.go](conversation_group_attachments_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestGroupAttachmentsPersistDeliverAndRejectConflictingRetry`

### conversation_group_host_test.go

[Core/conversation_group_host_test.go](conversation_group_host_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestGroupHostChangeKeepsInstancesAndCommittedRouting`

### conversation_groups.go

[Core/conversation_groups.go](conversation_groups.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationGroupsMu`、`errGroupMissing`、`groupMember`、`conversationGroup`、`groupMessage`、`groupDir`、`readGroupSnapshot`、`readGroup`、`coordinatorKey`、`coordinatorContact`、`groupChangeCoordinator`、`writeGroup`、`groupLog`、`maxGroupLogCacheEntries`、`groupLogs`、`storeGroupLogLocked` 等 60 项

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_groups_reliability_test.go

[Core/conversation_groups_reliability_test.go](conversation_groups_reliability_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestGroupSnapshotReaderDoesNotBlockCommit`、`groupFixture`、`newGroupFixture`、`call`、`must`、`group`、`settle`、`checkSeqs`、`TestGroupLogIsTheCommitPoint`、`TestGroupIndexRejectsOversizedLineAndReadGroupRejectsOversizedSnapshot`、`TestGroupPostIsIdempotent`、`TestGroupSettleAfterInterruptedReleasePostsOnce`、`TestGroupBacklogPagesWithoutDropping`、`TestGroupHistoryPagesBackAndHostCountsAsActive`、`TestContactUpdateRollsBackOnFailure`、`TestContactThinkingChoice` 等 22 项

导入　`Core/internal/privatefile` 包

### conversation_groups_test.go

[Core/conversation_groups_test.go](conversation_groups_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestConversationGroupHostMentionsAndLazyBacklog`、`TestGroupMentionsPreferLongerNames`

### conversation_history.go

[Core/conversation_history.go](conversation_history.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationHistory`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_history_test.go

[Core/conversation_history_test.go](conversation_history_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestConversationFullHistoryIsPagedScopedAndReadOnly`、`TestConversationChatPageReconcilesLiveIDsWithoutCollapsingRepeatedTurns`

### conversation_human_test.go

[Core/conversation_human_test.go](conversation_human_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestConversationHumanReplyRetainsPrivateBinding`

### conversation_link.go

[Core/conversation_link.go](conversation_link.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationLinkBinding`、`conversationLinkOrigin`、`conversationLinkCreateKey`、`conversationLinkOriginKey`、`conversationLinkCallerKey`、`conversationLinkRecoveryKey`、`conversationLinkCaller`、`linkLogID`、`CoreLinkToolDefinition`、`coreLinkDefinition`、`CoreCollaborationToolDefinition`、`coreLinkCapable`、`linkScope`、`linkRoom`、`linkMembers`、`linkMember` 等 35 项

导入　`Contracts/storage` 包、`Core/sessionservice` 包、`InternalLink` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

链 `chat`：全部聊天、协作Brief、折叠投影与会话入口共用身份、外观、输入和阅读生命周期。

- 个人外观保存、订阅、所有消费者及原生投影保持同一配方；小头像按共同头像比例派生。
- 工作Brief沿真实消息ID与作者；归档作者只提供历史身份，不恢复席位或执行权限；沟通原文只进历史和完整回执。
- 折叠只减少当前轮数；工作保留当前姓名/状态/正文，空闲只显示头像；唯一输入、草稿、附件和读位保留。

实际场景：`theme-sessions-user`, `team-lifecycle-user`, `core-upgrade-fold-user`, `status-orbit-user`, `chat-reading-intent-user`。

### conversation_link_package_test.go

[Core/conversation_link_package_test.go](conversation_link_package_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCoreLinkPackageDelegatesWithoutSharingPrivateContextOrPermissions`

### conversation_link_test.go

[Core/conversation_link_test.go](conversation_link_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCoreLinkReopenRecoversReceiptWithoutReplayingWork`、`TestCoreLinkIndependentInviteQueueReceiptsAndPrivateScope`、`TestCoreLinkCommittedResultRecoveryAndCancellationFence`、`TestFlushLinkInboxDeliversMultipleSameGenerationMessagesWithoutDroppingSecond`

### conversation_memory_test.go

[Core/conversation_memory_test.go](conversation_memory_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestConversationMemoryCompactionAndReopen`、`TestAllConversationIdentitiesHaveOwnMemoryWithoutMotherTools`

### conversation_model.go

[Core/conversation_model.go](conversation_model.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`configureSessionModel`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_project.go

[Core/conversation_project.go](conversation_project.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`isConversationToolContext`、`conversationProject`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_project_test.go

[Core/conversation_project_test.go](conversation_project_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestConversationProjectIndexesWorkProductsWithoutPrivateStores`、`TestToolboxProjectUsesSelectedConversationDirectoryAndRespectsRevocation`

### conversation_prompt_layers_test.go

[Core/conversation_prompt_layers_test.go](conversation_prompt_layers_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestBuiltinEyraConversationUsesSharedPromptLayers`

### conversation_receipts.go

[Core/conversation_receipts.go](conversation_receipts.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationReceiptRequest`、`page`、`conversationReceipt`、`conversationReceiptTarget`、`receiptRecord`、`privateReceiptTarget`、`groupReceiptTarget`、`groupReceipt`、`readSessionReceipt`、`homeReceiptMember`、`linkMemberReceipt`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_receipts_test.go

[Core/conversation_receipts_test.go](conversation_receipts_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`receiptConversationFixture`、`receiptConversationSession`、`receiptConversationRead`、`TestConversationReceiptIsReadOnlyAndNeverInitializesService`、`TestConversationReceiptOwnSessionAndActualLinkMembership`、`TestConversationReceiptGroupUsesGroupIDAndRealMemberSession`、`TestConversationReceiptLoadedArchiveKeepsOldGenerationWithoutRuntime`、`receiptWorkspaceFixture`、`TestWorkspaceReceiptScopesEpochViewAndOriginalGeneration`、`TestWorkspaceReceiptMemberUsesOnlySelectedContextRoom`

### conversation_reports.go

[Core/conversation_reports.go](conversation_reports.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationReportScope`、`conversationReports`、`conversationDocument`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_reports_test.go

[Core/conversation_reports_test.go](conversation_reports_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestBuiltinCotaReportDefaultAndExplicitRestriction`、`TestConversationReportsKeepSessionOwnershipAndCloseRevision`、`TestConversationSnapshotSurvivesCorruptReportMetadata`

导入　`Core/internal/privatefile` 包

### conversation_results.go

[Core/conversation_results.go](conversation_results.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`saveConversationResult`、`conversationResult`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_session_experience_test.go

[Core/conversation_session_experience_test.go](conversation_session_experience_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`sessionExperienceCall`、`sessionExperienceModels`、`TestSessionModelIsLocalDurableAndUsedByActualRequest`、`TestConversationGreetingOnceAndRapidCreationUsesLocal`、`TestConversationUsageAggregatesScopeWithoutSiblingOrPrivateText`、`TestConversationUsageSensingSemanticsAndPrivacy`、`TestConversationGreetingStopsOnUserBoundary`、`TestConversationEmptyContactSurvivesRestart`、`TestConversationUsageRejectsNegativeTokensAndSortsMixedTimezones`

### conversation_terminal.go

[Core/conversation_terminal.go](conversation_terminal.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationTerminal`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### conversation_terminal_test.go

[Core/conversation_terminal_test.go](conversation_terminal_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestConversationTerminalReadsBeyondOriginalWithoutExecution`、`TestConversationTerminalDoesNotInitializeService`、`TestConversationTerminalWaitsForProcessAndRetainsRejectedReceipt`、`TestConversationPrivateTerminalOwnReceiptWithoutExecution`

### conversation_usage.go

[Core/conversation_usage.go](conversation_usage.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`conversationUsageScope`、`conversationUsage`、`conversationUsageSince`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### core_concurrency_wave4_test.go

[Core/core_concurrency_wave4_test.go](core_concurrency_wave4_test.go)

源码声明　`TestCoreConcurrencyWave4OrchestrationAbortStartReleasesTimerAndFD`、`TestCoreConcurrencyWave4CompactionSaveFailureRollsBackMemory`、`TestCoreConcurrencyWave4MatrixControlActionTimeout`、`TestCoreConcurrencyWave4CompanionGreetingRevisionAndMissingReportDir`、`TestCoreConcurrencyWave4GroupWatchTrackedByClose`、`TestCoreConcurrencyWave4GroupRetryStateMachine`

### core_reliability_wave3_test.go

[Core/core_reliability_wave3_test.go](core_reliability_wave3_test.go)

源码声明　`TestCoreReliabilityWave3MatrixWorkerProtocolDialectAndEnv`、`TestCoreReliabilityWave3AttachmentGCOpaqueMedia`、`TestCoreReliabilityWave3TranscriptOutboxPreservesSessionRouteAcrossRetry`

导入　`API/codec` 包

### core_security_and_isolation_r2_test.go

[Core/core_security_and_isolation_r2_test.go](core_security_and_isolation_r2_test.go)

源码声明　`TestMemoryToolBlocksConsolidateAndHostOnlyActions`、`TestSettingsServiceCallMemoryDoesNotHoldServiceLockAcrossSQLite`、`TestPartnerDelegateRejectsBusyVexAndReturnsOriginalGenerationOnReplay`、`TestCoreLinkInviteReplayWithSessionAliasCanonicalizesContact`、`TestMemoryToolRecallRedactsConfiguredAPIKey`

### deepseek_accounting_test.go

[Core/deepseek_accounting_test.go](deepseek_accounting_test.go)

源码声明　`TestDeepSeekReceiptAccounting`、`TestDeepSeekExtendedSearchAdmission`

导入　`API/codec` 包

### deepseek_browser_live_test.go

[Core/deepseek_browser_live_test.go](deepseek_browser_live_test.go)

源码声明　`TestLiveDeepSeekNavi`

### deepseek_cache_live_test.go

[Core/deepseek_cache_live_test.go](deepseek_cache_live_test.go)

源码声明　`syntheticDeepSeek`、`TestLiveDeepSeekCacheTape`

### deepseek_cache_prefix_test.go

[Core/deepseek_cache_prefix_test.go](deepseek_cache_prefix_test.go)

源码声明　`TestDeepSeekAppendOnlyHomePrefix`

### deepseek_chat_tools_test.go

[Core/deepseek_chat_tools_test.go](deepseek_chat_tools_test.go)

源码声明　`deepSeekChatFixture`、`RoundTrip`、`deepSeekChatSettings`、`TestDeepSeekChatToolChoice`、`TestDeepSeekChatTurnContinuity`、`TestDeepSeekChatInterruptedWork`

### deepseek_discovery_live_test.go

[Core/deepseek_discovery_live_test.go](deepseek_discovery_live_test.go)

源码声明　`TestLiveDeepSeekDiscovery`

### deepseek_modes_live_test.go

[Core/deepseek_modes_live_test.go](deepseek_modes_live_test.go)

源码声明　`TestLiveDeepSeekModes`、`TestLiveDeepSeekProSearch`

### deepseek_patch_live_test.go

[Core/deepseek_patch_live_test.go](deepseek_patch_live_test.go)

源码声明　`TestLiveDeepSeekPatch`

### deepseek_responses_live_test.go

[Core/deepseek_responses_live_test.go](deepseek_responses_live_test.go)

源码声明　`TestLiveDeepSeekVision`、`TestLiveDeepSeekChatVision`、`TestLiveDeepSeekMessagesVision`、`verifyDeepSeekImage`、`TestLiveDeepSeekFunctions`、`TestLiveDeepSeekChatFunctions`、`TestLiveDeepSeekMessagesFunctions`、`verifyDeepSeekFunction`、`TestLiveDeepSeekProFunctions`、`TestLiveDeepSeekReceiptHandoff`、`verifyDeepSeekReceipt`

### deepseek_responses_tools_test.go

[Core/deepseek_responses_tools_test.go](deepseek_responses_tools_test.go)

源码声明　`deepSeekResponsesFixture`、`TestDeepSeekResponsesToolLifecycle`、`TestDeepSeekResponsesInvalidTools`

### deepseek_switch_live_test.go

[Core/deepseek_switch_live_test.go](deepseek_switch_live_test.go)

源码声明　`TestLiveDeepSeekDispatch`、`TestLiveDeepSeekHandoff`

### deepseek_tools_live_test.go

[Core/deepseek_tools_live_test.go](deepseek_tools_live_test.go)

源码声明　`TestLiveDeepSeekHome`

### deepseek_vera_live_test.go

[Core/deepseek_vera_live_test.go](deepseek_vera_live_test.go)

源码声明　`TestLiveDeepSeekVera`

### deepseek_web_live_test.go

[Core/deepseek_web_live_test.go](deepseek_web_live_test.go)

源码声明　`TestLiveDeepSeekWeb`

### deepseek_web_switch_live_test.go

[Core/deepseek_web_switch_live_test.go](deepseek_web_switch_live_test.go)

源码声明　`TestLiveDeepSeekProCitations`

### deepseek_workspace_test.go

[Core/deepseek_workspace_test.go](deepseek_workspace_test.go)

源码声明　`TestDeepSeekWorkspaceThinking`、`TestDeepSeekWorkspaceToolBatch`

导入　`API/codec` 包

### desktop_receipt_channel_test.go

[Core/desktop_receipt_channel_test.go](desktop_receipt_channel_test.go)

源码声明　`TestDesktopReceiptChannelAndReconnection`

### dynamic_prompt.go

[Core/dynamic_prompt.go](dynamic_prompt.go)

源码声明　`dynamicPromptFile`、`dynamicPromptID`、`dynamicPromptEntry`、`dynamicPromptSnapshot`、`dynamicPromptFileState`、`legacyDynamicPromptPath`、`validateDynamicPromptEntry`、`cloneDynamicEntries`、`normalizeDynamicState`、`readDynamicPrompts`、`saveDynamicPrompts`、`dynamicPromptView`、`dynamicPromptVersion`、`dynamicPromptCall`、`dynamicPromptContext`

导入　`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### dynamic_prompt_mother_test.go

[Core/dynamic_prompt_mother_test.go](dynamic_prompt_mother_test.go)

源码声明　`TestDynamicPromptArchivedOutsideRequests`、`TestDynamicPromptMotherToolBoundaries`

### dynamic_prompt_profile.go

[Core/dynamic_prompt_profile.go](dynamic_prompt_profile.go)

源码声明　`sharedDynamicPrompts`、`dynamicPromptPath`、`dynamicProfileKey`、`lockDynamicPrompts`、`dynamicVisibleState`、`loadDynamicPromptContextState`、`loadDynamicPrompts`、`migratedDynamicPromptCandidates`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### dynamic_prompt_profile_test.go

[Core/dynamic_prompt_profile_test.go](dynamic_prompt_profile_test.go)

源码声明　`promptResult`、`TestDynamicPromptRevocationWhenHistoryIsFull`、`TestDynamicPromptGlobalSurvivesHostReopen`、`TestDynamicPromptDeclaredProfileMigratesLegacyOnce`、`TestDynamicPromptConversationOwnershipAndRevocation`、`TestDynamicPromptConcurrentCASAndProfileIsolation`、`TestDynamicPromptSurvivesLegacyToUnifiedMigration`

导入　`Contracts/storage` 包

### dynamic_prompt_test.go

[Core/dynamic_prompt_test.go](dynamic_prompt_test.go)

源码声明　`dynamicPromptFixture`、`TestDynamicPromptCASRestoreAndContext`、`TestDynamicPromptTailDoesNotRewriteStablePrefix`、`TestDynamicPromptOfflineDegradesToExplicitTailState`、`TestDynamicPromptRPCRequiresExplicitVersionBeforeMutating`、`TestDynamicPromptWorkspaceRPCUsesTheSameCASStore`、`TestDynamicPromptDesktopRPCUsesTheSameCASStore`、`TestDynamicPromptScopesAndExpiryFilterTail`、`TestDynamicPromptRejectsInvalidExpiresAtAndRestoreIDConflict`、`TestDynamicPromptRejectsNullRPCAndCrossScopeHijack`

### executor_test.go

[Core/executor_test.go](executor_test.go)

源码声明　`TestExecutorDispatchInShellStage`、`verifyExecutorDispatch`

### eyra_context.go

[Core/eyra_context.go](eyra_context.go)

源码声明　`eyraHistoryView`、`archiveCut`、`eyraExecutionNames`、`eyraEphemeral`、`forArchive`、`eyraHistory`、`eyraSnapshotRead`、`eyraDialogueHistory`、`eyraNativeNames`、`eyraResultText`、`eyraToolWord`、`eyraInstruction`、`eyraContextUpdate`、`deepSeekAppendOnly`、`prefixAppendOnly`、`eyraSplitFrozenObservations`

导入　`API/catalog` 包、`API/request` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### eyra_context_test.go

[Core/eyra_context_test.go](eyra_context_test.go)

源码声明　`TestEyraOldNativeToolHistoryKeepsPairingAndPositions`、`TestEyraHomeCurrentContextAcrossReopen`

### eyra_departments_test.go

[Core/eyra_departments_test.go](eyra_departments_test.go)

源码声明　`TestMatrixHomeDispatch`

### eyra_home_runtime_test.go

[Core/eyra_home_runtime_test.go](eyra_home_runtime_test.go)

源码声明　`TestHomeManualCompactWhileForegroundIdle`、`TestHomeResetPreservesHistoryAndOnlyDismissesReviewedErrors`、`TestHomeDirectWorkTools`、`homeToolProbe`、`checkHomeTools`

### eyra_journal.go

[Core/eyra_journal.go](eyra_journal.go)

源码声明　`eyraJournal`、`exclusivePACCall`、`pacMaintenanceHint`、`journalPreparationOnly`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### eyra_journal_test.go

[Core/eyra_journal_test.go](eyra_journal_test.go)

源码声明　`TestMatrixHomeJournalMerge`、`TestMatrixHomeJournalShortTurn`、`TestMatrixHomeJournalRevision`

### eyra_link_boundary_test.go

[Core/eyra_link_boundary_test.go](eyra_link_boundary_test.go)

源码声明　`eyraLinkFixture`、`has`、`receipt`、`eyraFixtureTool`、`TestEyraLinoDelegationRoundTrip`、`TestEyraForegroundRecoveryUsesDeclaredTool`、`TestEyraLinkReadDuringDeliveredResult`

### eyra_office.go

[Core/eyra_office.go](eyra_office.go)

源码声明　`eyraOfficeTools`、`matchesTool`、`matrixProgram`、`matrixPrograms`、`matrixService`、`eyraPrograms`、`eyraContactIntentKey`、`eyraMembers`

导入　`Agent/program` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### eyra_office_test.go

[Core/eyra_office_test.go](eyra_office_test.go)

源码声明　`TestMatrixHomeFreshSituation`、`TestMatrixHomePriorReceipts`、`TestMatrixHomeProfileBudget`、`TestMatrixHomeMemoryToggleAcrossTurns`、`TestMatrixHomePortableToolboxPrefix`、`TestHomePortableToolboxChanges`、`TestMatrixHomeOffice`、`TestMatrixHomeJournal`

### eyra_tools.go

[Core/eyra_tools.go](eyra_tools.go)

源码声明　`eyraToolNames`、`eyraWorkActions`、`eyraInternalName`、`eyraGrantNames`、`eyraPublicName`、`eyraToolDefinitions`、`eyraDelegatedWork`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### feature_stage.go

[Core/feature_stage.go](feature_stage.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ReleaseStage`、`CurrentReleaseStage`、`FirstRingOnly`、`firstRingWorkTools`、`IsFirstRingCoreTool`、`stageToolAllowed`、`toolboxCapabilityEnabled`

导入　`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### feature_stage_test.go

[Core/feature_stage_test.go](feature_stage_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`stageTestResources`、`useTestStage`、`TestStageConfigRejectsNonBooleanAndMissingValues`、`TestBasicStageToolExposureAndStaleCalls`、`TestBasicStageDirectAgentsDurableCreateAndReplay`、`TestBasicStageMemoryAndSubconscious`

导入　`Contracts/resources` 包

### goal_completion.go

[Core/goal_completion.go](goal_completion.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`goalCompletionBoundary`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### goal_completion_test.go

[Core/goal_completion_test.go](goal_completion_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestGoalCompletionBoundaryPreservesPriorTaskAndOrdinaryPlan`

### gpt_gemini_adaptation_test.go

[Core/gpt_gemini_adaptation_test.go](gpt_gemini_adaptation_test.go)

源码声明　`TestGPTAndGeminiAppendOnlyHomePrefixStability`、`TestGPTChatCompletionsToolLoopCacheKeyAndParallelTools`、`TestGeminiNativeOfficialAndRelayLoopback`、`TestGeminiOpenAICompatRelayLoopback`

导入　`API/request` 包、`API/transport` 包

### group_members_and_delegation_test.go

[Core/group_members_and_delegation_test.go](group_members_and_delegation_test.go)

源码声明　`TestGroupSetMembersDeduplicatesContactsAndPreservesState`、`TestPartnerDelegateResultCancelCascadesToVex`

### handover_minimum.go

[Core/handover_minimum.go](handover_minimum.go)

源码声明　`handoverReceiptName`、`explicitConstraint`、`handoverAsset`、`handoverDelivery`、`handoverVersion`、`handoverHash`、`constraintExcerpts`、`handoverRef`、`canvasExcerpt`、`handoverText`、`typedHistoryFact`、`minimumSize`、`handoverSizes`、`switchMinimum`、`minimumDialogue`、`fitHandover` 等 17 项

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### handover_minimum_test.go

[Core/handover_minimum_test.go](handover_minimum_test.go)

源码声明　`minimumReference`、`minimumTestHistory`、`TestPortableMinimumPreservesBounds`、`TestPortableFitHandoverUsesCurrentTailAndMeter`、`TestPortableMinimumPrioritizesUnfinishedAndLatestState`

### handover_window_test.go

[Core/handover_window_test.go](handover_window_test.go)

源码声明　`TestPortableTightWindowReopensOriginal`、`portableTightWindow`

### history_artifacts_test.go

[Core/history_artifacts_test.go](history_artifacts_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestDeliveredFilesSurviveRestartInHistory`

### history_display.go

[Core/history_display.go](history_display.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`attachmentNoteMarker`、`historyAttachmentManifest`、`historyImageAttachments`、`historyUserDisplay`、`attachmentDisplay`、`historyAssistantDisplay`、`changesDisplay`、`artifactNoteRow`、`artifactNoteFiles`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### history_display_test.go

[Core/history_display_test.go](history_display_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestHistoryRestoresImageReferencesFromSavedUserRows`、`TestHistoryDisplayProjectsHostWrappers`、`TestHistoryRecognizesLegacyAttachmentObservation`

### host_plugins.go

[Core/host_plugins.go](host_plugins.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`LinkToolDefinition`、`hostPluginTool`、`capabilityRow`、`capabilityReference`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### image_batch_actions.go

[Core/image_batch_actions.go](image_batch_actions.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`listImageBatches`、`imageRecoveryOrigin`、`recoverImageBatch`

导入　`API/images` 包、`Contracts/protocol` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### image_batch_lock_unix.go

[Core/image_batch_lock_unix.go](image_batch_lock_unix.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`lockImageBatch`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### image_batch_lock_windows.go

[Core/image_batch_lock_windows.go](image_batch_lock_windows.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`lockImageBatch`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### image_batches.go

[Core/image_batches.go](image_batches.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`imageBatchArgs`、`imageBatch`、`imageBatchID`、`imageRequestIdentityKey`、`imagePaidResponseKey`、`imageExpectedRouteKey`、`imageChoiceFingerprint`、`imageBatchToken`、`saveImageBatch`、`readBoundedSnapshotFile`、`loadImageBatch`、`normalizeImageBatchInput`、`runImageGen`、`summarizeImageBatch`

导入　`API/catalog` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### image_batches_test.go

[Core/image_batches_test.go](image_batches_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestImageDurableBatchResumesOnlyUnsentAndDefaultsHigh`、`TestImageBatchLockAndBoundedConcurrency`、`TestImageInterruptedBatchNeverReplaysAndPreservesDamagedRecord`、`TestImagePaidOutputCanRecoverLocallyWithoutChargingAgain`、`TestImageBatchWriteSnapshotUnderConcurrentOpenReader`

导入　`Core/internal/privatefile` 包

### image_catalog.go

[Core/image_catalog.go](image_catalog.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`readGeneratedIndex`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### image_contracts.go

[Core/image_contracts.go](image_contracts.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`imageGenRequest`、`imageEditInput`、`imageGenError`、`imageGenFunc`、`generatedImageByteLimit`、`imageEditByteLimit`、`generatedImage`、`imageGenFailure`、`imageGenResult`、`imageBatchInput`、`imageBatchItem`、`imageBatchSummary`

导入　`Contracts/protocol` 包、`Tool/toolbox/official/imagegen/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### image_fallback_test.go

[Core/image_fallback_test.go](image_fallback_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestImageFallbackAcrossRuntimeRoles`、`TestAuxiliaryVisionUsesActualRequestAndUsage`

导入　`Core/modules` 包、`Tool/base/official/view_image` 包

### image_generation.go

[Core/image_generation.go](image_generation.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`imageGenTaskKey`、`ImageGenToolDefinition`、`readEditInput`、`inspectGeneratedImage`、`generatedIndex`、`imageIndexLocks`、`imageIndexLock`、`readLegacyGeneratedIndex`、`saveGeneratedImage`、`runImageGenImmediate`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包、`Tool/toolbox/official/imagegen` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### image_generation_contract_test.go

[Core/image_generation_contract_test.go](image_generation_contract_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestImageGenEditMultipartAndImmutableAlbum`、`TestImageGenUnknownStopsBatchAndKeepsSuccess`、`TestImageGenCancellationStopsSubmittedRequestWithoutReplay`、`TestImageGenRejectsInvalidBeforeCharging`、`TestModelsDiscoveryDoesNotExposeCredentials`、`TestViewImageContactSheetMappingAndAlpha`、`TestImageIndexLockCaseInsensitiveAndMetaRejectsDirectory`

### image_labels_test.go

[Core/image_labels_test.go](image_labels_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestUserImagesCarryTheirNames`、`TestComposerLabelsAreStable`

### image_recovery_test.go

[Core/image_recovery_test.go](image_recovery_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestImagePaidURLBatchRecoversWithoutAnotherCharge`、`retainedImageFixture`、`TestImageRecoveryAccountsRetainedReceiptBeforeDeletingEvidence`、`TestImageURLRecoveryHonorsRouteAndEnabledBoundaries`、`TestImageRecoveryUpdatesOnlyTheOriginalTaskLedger`、`TestImageLegacyReceiptRecoveryKeepsCreationDigestAndExplicitZeroUsage`、`TestImageRecoveryRejectsOversizedOrNonRegularPaidResponseAndLock`

### image_tool.go

[Core/image_tool.go](image_tool.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`imageByteLimit`、`imageRequestByteLimit`、`ImageRequest`、`ImageResult`、`toolImageInterpreterKey`、`toolImageObservation`、`toolImageInterpreter`、`SupportsToolImages`、`toolImagesKey`、`WithToolImages`、`ImageToolDefinition`、`viewImage`、`imageTools`、`imageToolAvailable`、`localImageObservation`、`imageLabel` 等 19 项

导入　`API/request` 包、`Contracts/storage` 包、`Tool/base/official/view_image/contract` 包、`Tool/base/official/view_image` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### image_tool_test.go

[Core/image_tool_test.go](image_tool_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`imageFixture`、`TestImageToolWireSnapshotAndBudget`、`TestImageToolExecRequiresImageEmission`、`TestImageInterpreterReturnsObservationAndHonestCancellation`、`TestViewImageReleasesMutexDuringInterpretationAndAtomicSnapshot`

### image_usage.go

[Core/image_usage.go](image_usage.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`imageUsageObserverKey`、`imageUsageWriterKey`、`imageUsageOwnerKey`、`imageUsageRecoveryKey`、`parseImageUsage`、`observeImageUsage`、`recordImageUsage`、`recoverImageUsage`、`imageUsageRows`

导入　`API/images` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### image_usage_test.go

[Core/image_usage_test.go](image_usage_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestImageUsagePresenceAndChatCacheIsolation`、`TestImageBatchCountsUsageAndFailureRecovery`、`TestImageUsagePersistenceFailureDoesNotResubmit`、`TestImageUsagePersistsOnceInUnifiedSchedulerMetadata`

### inline_thinking.go

[Core/inline_thinking.go](inline_thinking.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`inlineThinking`、`asciiLower`、`feed`、`normalizeInlineThinking`、`inlineThinkingEvents`、`inlineThinkingStream`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### inline_thinking_http_test.go

[Core/inline_thinking_http_test.go](inline_thinking_http_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestInlineThinkingPublicClients`

### inline_thinking_test.go

[Core/inline_thinking_test.go](inline_thinking_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestInlineThinkingFragmentation`、`TestInlineThinkingLiteralAndIncomplete`、`TestInlineThinkingResponsesWorkspaceStagesAndCorrection`

导入　`API/codec` 包

### iris_vision.go

[Core/iris_vision.go](iris_vision.go)

源码声明　`visionRouteKey`、`visionResult`、`astraModel`、`probeVisionRoute`、`visionAuthorized`、`irisCanView`、`verifySelectedVision`、`visionCheck`、`visionChallenge`、`visionProbe`

导入　`API/catalog` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### iris_vision_test.go

[Core/iris_vision_test.go](iris_vision_test.go)

源码声明　`irisVisionFixture`、`irisVisionPixelAnswer`、`visionPixelAnswer`、`TestIrisVisionProbe`、`TestIrisVisionDenials`、`TestIrisVisionFailure`、`TestIrisVisionConnectionChange`、`TestIrisVisionConcurrentCancellation`

### iris_workspace_test.go

[Core/iris_workspace_test.go](iris_workspace_test.go)

源码声明　`TestIrisWorkspaceImageBrief`、`TestIrisWorkspaceModelDecision`、`irisWorkspaceRequest`、`TestIrisWorkspaceModelSelectionTurn`、`TestIrisWorkspaceChatParameters`、`TestIrisWorkspaceTextDelivery`

### known_models.go

[Core/known_models.go](known_models.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`upgradeKnownProfile`、`enrichNativeThinking`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### legacy_file_history.go

[Core/legacy_file_history.go](legacy_file_history.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`legacyFileRequest`、`legacyFileLine`、`legacyFileMatch`、`LegacyFileResult`、`IsLegacyFileTool`、`LegacyFilePreview`、`Display`、`legacyFileDefault`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### legacy_file_history_test.go

[Core/legacy_file_history_test.go](legacy_file_history_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestRetiredFileToolsRejectNewCallsAndDisappearFromBridge`、`TestLegacyFileHistoryRestoresWithoutReadingSource`、`TestNativeReadFileHistoryRestoresContentWithoutSource`

### link_public.go

[Core/link_public.go](link_public.go)

源码声明　`internalLinkPrivate`、`publicSeatText`、`publicSeatBrief`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### link_public_test.go

[Core/link_public_test.go](link_public_test.go)

源码声明　`TestLinkPublicSummaryBoundary`

### lino_development.go

[Core/lino_development.go](lino_development.go)

源码声明　`linoDirect`、`errLinoDenied`、`linoRunKey`、`withLinoTask`、`linoOfficeGrants`、`linoAccess`、`linoSelected`、`linoAllowed`、`linoSchema`、`linoTools`、`linoRequest`、`linoQuery`、`linoReceipt`、`linoBadInput`、`linoStepEvent`

导入　`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### lino_development_test.go

[Core/lino_development_test.go](lino_development_test.go)

源码声明　`linoStep`、`replayLino`、`linoExpected`、`TestLinoWire`、`TestLinoLegacyWire`、`TestLinoReadCurrentProjectTwice`、`TestLinoMissingExercise`、`TestLinoVerifySearch`、`TestLinoReadOnlyQuery`、`TestLinoLeaseAndSwitches`、`TestLinoCopyAndEvidence`、`TestLinoTerminalWire`、`TestLinoTerminal`

### lino_office_test.go

[Core/lino_office_test.go](lino_office_test.go)

源码声明　`TestLinoPortableOffice`

### lino_terminal.go

[Core/lino_terminal.go](lino_terminal.go)

源码声明　`linoTerminal`、`reap`、`close`、`linoEngine`、`start`、`run`、`invoke`

导入　`Tool/base/official/terminal` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### lino_workspace.go

[Core/lino_workspace.go](lino_workspace.go)

源码声明　`linoUnit`、`linoWeb`、`linoProbe`、`linoTask`、`linoReport`、`close`、`available`、`linoFixtureFiles`、`linoFixturePresent`、`errLinoConflict`、`errLinoCopy`、`linoRead`、`linoBaseline`、`prepare`、`linoPatch`、`linoFile` 等 19 项

导入　`Core/platform` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_activity.go

[Core/matrix_activity.go](matrix_activity.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`AgentActivity`、`mergeShellPreview`、`ActivityPatch`、`activityPatch`、`shellSnapshotKey`、`makeShellSnapshotKey`、`agentActivityCache`、`newAgentActivityCache`、`put`、`activityBatchIDs`、`activityArgs`、`activityText`、`internalActivityID`、`rawActivityToolNames`、`activityBriefText`、`linkActionTitle` 等 21 项

导入　`Tool/base/official/center` 包、`Tool/contract` 包、`Tool/toolbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_activity_continuation_test.go

[Core/matrix_activity_continuation_test.go](matrix_activity_continuation_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCompletedContinuationDoesNotBecomeUnknownAtTurnEnd`、`TestContinuationStillReportsRealCancellation`

### matrix_activity_test.go

[Core/matrix_activity_test.go](matrix_activity_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`activityFixture`、`TestMatrixActivityReadsOwnedArchiveAndLegacyFallback`、`TestMatrixActivityKeepsRuntimeOwnerAcrossScanPages`、`TestMatrixActivityHomeSnapshotShowsCommittedToolWhileNextRequestRuns`、`TestActivityPreservesActualToolStartForSkippedDisplayPhases`、`TestActivityShellContinuationKeepsSessionBeforeReceipt`、`TestActivitySemanticTargetsForWorkspaceAndToolbox`、`TestBrowserActivityPreservesScriptButWaitsForSafeFillReceipt`、`TestMatrixActivityCoreLinkProjectsTaskFromOwnedReceipt`、`TestMatrixActivityPlanTurnKeepsGenerationAndCommittedUpdates`、`TestMatrixActivityPatchKeepsBoundedOriginalDiffAndNoRepeat`、`TestMatrixActivityProjectsRealNestedShellAndPatchReceipts`、`activityPage`、`TestMatrixActivityReflectsIntentDispatchReceiptAndIncrementalRead`、`TestMatrixActivityNestedErrorsAndBackgroundPollUpdateOriginal`、`TestActivityPartialTailDoesNotReplayAndPendingIsUnknownAfterExit` 等 19 项

导入　`Tool/base/official/apply_patch` 包

### matrix_agent_retry_test.go

[Core/matrix_agent_retry_test.go](matrix_agent_retry_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAlphaMatrixRetryIgnoresLegacyRequestBudget`

### matrix_agent_runtime.go

[Core/matrix_agent_runtime.go](matrix_agent_runtime.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`turnSettings`、`programTurnTools`、`historyAfterCheckpoint`、`homeToolboxPosition`、`place`、`run`、`toolDoomTracker`、`isDoomToolError`、`observe`、`restoredCompletedTask`、`publishTaskPlan`、`bindProvider`、`agentRequest`、`agentRequestClock`、`mark`、`snapshot` 等 32 项

导入　`API/transport` 包、`Agent/coding` 包、`Agent/context/contract` 包、`Contracts/context` 包、`Tool/base/official/center` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_agents.go

[Core/matrix_agents.go](matrix_agents.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`MatrixAgentManual`、`AgentContext`、`AgentRecord`、`agentJob`、`AgentManager`、`NewAgentManager`、`newAgentManager`、`activeAgent`、`Close`、`saveLocked`、`validateAgentSessionRecord`、`refTypeCache`、`typeHasRefs`、`computeTypeHasRefs`、`deepCloneValue`、`copyRecord` 等 64 项

导入　`API/transport` 包、`Agent/contract` 包、`Contracts/context` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包、`Core/sessionservice` 包、`Tool/base/official/center` 包、`Tool/base/official/fs` 包、`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_agents_test.go

[Core/matrix_agents_test.go](matrix_agents_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`testMatrixOwner`、`matrixTestManager`、`memoryTestManager`、`configuredTestManager`、`fixtureAnswer`、`fixtureSizedAnswer`、`TestMatrixAgentToolRoundtripResumeAndOwnership`、`TestMatrixAgentPermissionBudgetAndCancellation`、`TestMatrixAgentCancelDuringRequestAndRecoverUnknown`、`TestLoadSnapshotSettingsTracksEnvChangesAndAvoidsFreshTickCachePoisoning`、`TestAgentManagerCallOnlyForwardsIDScopedActionsAndFinishCancelsSettledChildShells`

### matrix_computer.go

[Core/matrix_computer.go](matrix_computer.go)

源码声明　`matrixProject`、`matrixRecord`、`matrixComputer`、`pcRequest`、`matrixName`、`matrixKey`、`matrixToken`、`newMatrixComputer`、`save`、`computer`、`interrupt`、`close`、`reaper`、`remove`、`prepare`、`sampleUsage` 等 24 项

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_computer_test.go

[Core/matrix_computer_test.go](matrix_computer_test.go)

源码声明　`TestMatrixComputerLimitsAndRestart`、`TestMatrixComputerWindows`、`runMatrixTerminal`、`TestMatrixComputerLive`、`TestMatrixComputerResourceGate`、`TestDesktopToolsDirectoryMatchesAgents`

### matrix_contract.go

[Core/matrix_contract.go](matrix_contract.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`collectDelivery`、`containedArtifact`、`collectAgentDelivery`、`reviewReceipt`、`ReviewWithChecks`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_contract_test.go

[Core/matrix_contract_test.go](matrix_contract_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`contractFixture`、`TestMatrixContractAcceptanceRequiresIndependentFreshEvidenceAndUnchangedArtifacts`、`TestMatrixReworkPreservesOriginalContractDeliveryAndReviewHistory`、`TestMatrixDeliveryMissingFileAndEscapingLinkAreNotCollected`

### matrix_contract_windows_test.go

[Core/matrix_contract_windows_test.go](matrix_contract_windows_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`testMatrixJunction`、`TestMatrixComputerRejectsRedirectedStorage`、`TestMatrixDeliveryRejectsEscapingDirectoryJunction`

### matrix_control.go

[Core/matrix_control.go](matrix_control.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`MatrixCommand`、`MatrixCommandResult`、`MatrixControl`、`agentActivityRequest`、`NewMatrixControl`、`WriteMatrixJSON`、`Close`、`matrixControlActionTimeout`、`redactMatrixReply`、`redactMatrixResponseJSON`、`serve`、`Call`、`SetWindowOpener`

导入　`Contracts/privacy` 包、`Contracts/protocol` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_control_scope.go

[Core/matrix_control_scope.go](matrix_control_scope.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`taskManager`、`scopedHuman`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_control_test.go

[Core/matrix_control_test.go](matrix_control_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMatrixReplyLoadsSecretsOncePerResponse`、`TestMatrixControlAuthenticationAndRedaction`、`TestMatrixToolFactoryVersionedInputAndNestedPermissions`、`mustProjectRoot`、`TestMatrixEventsPagingRedactionAndPartialTail`

### matrix_engine.go

[Core/matrix_engine.go](matrix_engine.go)

源码声明　`matrixBaseSHA`、`matrixOwnerLabel`、`matrixHostLabel`、`engineScope`、`matrixDigest`、`matrixEngine`、`matrixCLI`、`binding`、`argv`、`run`、`matrixBuffer`、`Write`、`matrixCommand`、`matrixLocalEngine`、`matrixBaseFile`、`verifyMatrixBase` 等 29 项

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_events.go

[Core/matrix_events.go](matrix_events.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`events`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_faults_test.go

[Core/matrix_faults_test.go](matrix_faults_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMatrixAgentConcurrencyCancellationAndCompactList`、`TestMatrixSavedParentCycleRejected`、`TestMatrixCredentialPatchNeverArchived`、`TestMatrixCustomManifestIntegrity`

导入　`Tool/contract` 包

### matrix_generation_test.go

[Core/matrix_generation_test.go](matrix_generation_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMatrixGenerationGuardPreservesNewTurn`

### matrix_human.go

[Core/matrix_human.go](matrix_human.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`HumanManual`、`errHumanWaiting`、`humanIDPattern`、`HumanOption`、`HumanInput`、`HumanQuestion`、`HumanDecision`、`HumanReply`、`HumanRequest`、`humanBoundaryKey`、`humanHash`、`decodeHuman`、`cloneHuman`、`humanOpen`、`humanState`、`requestHuman` 等 26 项

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_human_test.go

[Core/matrix_human_test.go](matrix_human_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`humanTestQuestion`、`humanToolAnswer`、`waitingHuman`、`humanTestReply`、`TestHumanSameGenerationArchiveAndDuplicateDecision`、`TestHumanRejectsOldBindingsOptionsAndModelReply`、`TestHumanFreeAnswerKeepsQuestionBindingAndIdempotency`、`TestHumanWaitingSurvivesRestartWithoutPolling`、`TestHumanCancelledExpiredAndDecisionCrashNeverReplay`、`TestHumanRejectsBatchedRequestAndUnknownHostFields`

### matrix_install.go

[Core/matrix_install.go](matrix_install.go)

源码声明　`matrixEngineArchive`、`matrixInstallPayload`、`matrixInstallation`、`matrixBoundDirectory`、`distroDir`、`installation`、`check`、`validMatrixStage`、`checkpoint`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_install_test.go

[Core/matrix_install_test.go](matrix_install_test.go)

源码声明　`TestMatrixReimportChecksRemainingSpace`、`TestMatrixInstallDiagnosisAndRecovery`、`matrixIdleProbe`、`run`、`TestMatrixReaperChecksUsersAndPrivateGuest`、`matrixWakeFixture`、`TestMatrixLifetimeHealthAndFirstReading`、`TestMatrixImageOwnershipAndLegacyRead`、`TestMatrixImportVerifiesStreamedDigestAndCleansUpTamperedImage`

### matrix_ledger.go

[Core/matrix_ledger.go](matrix_ledger.go)

源码声明　`matrixArchive`、`matrixLedgerRow`、`matrixLedgerPage`、`verifyMatrixArtifact`、`archivePath`、`matrixTask`、`record`、`matrixEnsureDir`、`matrixOptionalFile`、`matrixReadFile`、`ledgerBlock`、`ledger`、`matrixArtifactName`、`artifact`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_ledger_test.go

[Core/matrix_ledger_test.go](matrix_ledger_test.go)

源码声明　`TestMatrixSelectionRejectsChangedEnvironment`、`TestMatrixBoundReceiptRejectsOldGrantsAndChecksOutput`、`TestMatrixShelfRejectsIncompleteIndex`、`TestMatrixLedgerRotationRestartAndIntegrity`、`TestMatrixLedgerGrantAndTask`、`TestMatrixComputerUserHandoff`、`TestMatrixShelfStaleIndexKeepsNewerReceipts`

### matrix_library.go

[Core/matrix_library.go](matrix_library.go)

源码声明　`matrixDraft`、`matrixAsset`、`matrixGrant`、`matrixReceipt`、`matrixShelf`、`matrixToolArgs`、`matrixToolID`、`matrixVersion`、`matrixSHA`、`shelfRoot`、`shelf`、`saveShelf`、`validateMatrixDraft`、`propose`、`asset`、`grant` 等 18 项

导入　`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_library_test.go

[Core/matrix_library_test.go](matrix_library_test.go)

源码声明　`sampleMatrixTool`、`TestMatrixLibraryStaticAndRecovery`、`TestMatrixLibraryLive`

### matrix_lifetime.go

[Core/matrix_lifetime.go](matrix_lifetime.go)

源码声明　`matrixLifetime`、`alive`、`releaseGuest`、`needsGuest`、`retainGuest`、`saveProjectState`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_lifetime_test.go

[Core/matrix_lifetime_test.go](matrix_lifetime_test.go)

源码声明　`TestMatrixLifetimePerComputer`、`observeMatrixIdle`、`TestMatrixResumeIdleFixture`、`TestMatrixLifetimeStubChild`、`TestReleaseGuestKillsUnresponsiveProcess`

### matrix_pressure_other.go

[Core/matrix_pressure_other.go](matrix_pressure_other.go)

源码声明　`matrixAvailableMemory`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_pressure_windows.go

[Core/matrix_pressure_windows.go](matrix_pressure_windows.go)

源码声明　`matrixMemStatus`、`matrixAvailableMemory`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_preview.go

[Core/matrix_preview.go](matrix_preview.go)

源码声明　`matrixPreview`、`close`、`info`、`sharePreview`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_provider_meter_test.go

[Core/matrix_provider_meter_test.go](matrix_provider_meter_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAgentProviderMeterFollowsActualChannel`、`testProviderMeterChannel`

### matrix_run_time.go

[Core/matrix_run_time.go](matrix_run_time.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`cloneRunTime`、`checkpointRunTime`、`recoverRunTime`、`startsExecution`、`nestedExecutionObserverKey`、`observeNestedExecution`、`startExecution`、`toolStartObserver`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_run_time_test.go

[Core/matrix_run_time_test.go](matrix_run_time_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestRunTimeFirstExecutionParallelAndPreparation`、`TestRunTimeWaitResumeOfflineAndRollback`、`TestRunTimeExecutionCellStartsAtNestedDispatchAndNeverReplay`、`TestRunTimeHumanReplyKeepsGenerationAndObservedInterval`、`TestRunTimeToolRoundtripNewTurnAndPureChat`、`TestRunTimeHumanWaitCancelAndRestart`、`TestRunTimeFinalMessageAndOSPrivacy`

### matrix_runner_cancel_test.go

[Core/matrix_runner_cancel_test.go](matrix_runner_cancel_test.go)

源码声明　`cancellingTestEngine`、`binding`、`argv`、`run`、`TestMatrixRunnerCancelledBeforeStart`

### matrix_shell.go

[Core/matrix_shell.go](matrix_shell.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`newPrivateShellManager`、`shellOwnerLocked`、`shellForRun`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_shell_lifecycle_test.go

[Core/matrix_shell_lifecycle_test.go](matrix_shell_lifecycle_test.go)

源码声明　`shellLifecycleFixture`、`TestShellLifecycleRejectsDetachedOrStaleRun`、`TestShellLifecycleImageReadNeverInitializesRuntime`、`TestShellLifecycleCurrentGenerationKeepsSingleOwner`、`TestShellLifecycleDeletionCannotRecreateStorage`

### matrix_shell_test.go

[Core/matrix_shell_test.go](matrix_shell_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`terminalToolAnswer`、`awaitTerminalExit`、`TestMatrixBackgroundTerminalSurvivesTurnsAndCloses`、`TestTerminalBackgroundNoticeStableAndPrivate`、`TestWindowsTerminalEnvironmentUsesSystemDesktop`、`TestMatrixForegroundTerminalCannotMasqueradeAsDelivery`、`TestMatrixUnfinishedExecutionCannotMasqueradeAsDelivery`、`TestMatrixBackgroundTerminalHumanPauseAndResume`、`TestMatrixBackgroundTerminalHumanCancelAndExpiry`

### matrix_storage_other.go

[Core/matrix_storage_other.go](matrix_storage_other.go)

源码声明　`matrixFreeSpace`、`matrixRegistered`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_storage_windows.go

[Core/matrix_storage_windows.go](matrix_storage_windows.go)

源码声明　`matrixFreeSpace`、`matrixRegistered`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_system.go

[Core/matrix_system.go](matrix_system.go)

源码声明　`installStep`、`bundled`、`mayCollect`、`idleGuest`、`hibernate`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_task_isolation_test.go

[Core/matrix_task_isolation_test.go](matrix_task_isolation_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCancelGenerationStopsSubtreeAndPreservesSibling`、`TestChildHumanResumeCannotResetSameGenerationPlan`

### matrix_terminal.go

[Core/matrix_terminal.go](matrix_terminal.go)

源码声明　`projectPath`、`desktopTerminal`、`activeTerminals`、`hasTerminal`、`waitTerminal`、`mounts`、`sameMatrixDir`、`terminalProfile`、`findNamedShell`、`validWSLDistro`、`discoverWSLDistros`、`terminalProfiles`、`terminalCompletionItem`、`terminalComplete`、`lastShellToken`、`splitCompletionPath` 等 22 项

导入　`Contracts/storage` 包、`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_terminal_upgrade_test.go

[Core/matrix_terminal_upgrade_test.go](matrix_terminal_upgrade_test.go)

源码声明　`TestInteractiveShellEnvironmentSeparation`、`TestMatrixTerminalProfilesAndComplete`、`TestMatrixTerminalMultiShellAndLongPoll`

### matrix_tool_factory.go

[Core/matrix_tool_factory.go](matrix_tool_factory.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ToolFactoryManual`、`toolPath`、`customTool`、`toolFactory`

导入　`Contracts/storage` 包、`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_tool_runner.go

[Core/matrix_tool_runner.go](matrix_tool_runner.go)

源码声明　`runAsset`、`runToolContainer`、`journal`、`recoverRunner`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_window.go

[Core/matrix_window.go](matrix_window.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`readMatrixWindowLine`、`acceptMatrixWindowBridge`、`MatrixWindow`、`TaskWindow`、`Open`、`Hide`、`commandLocked`、`Close`

导入　`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_window_test.go

[Core/matrix_window_test.go](matrix_window_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMatrixTaskWindowRealBridge`、`TestMatrixWindowBridgeRejectsOversizedLineAndSurvivesRoguePeer`

### matrix_work.go

[Core/matrix_work.go](matrix_work.go)

源码声明　`matrixWorkDefinition`、`veraDispatchReady`、`computerProgram`、`matrixWorkCaller`、`workEpoch`、`waitWork`、`executeMatrixWork`

导入　`Agent/program` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_work_test.go

[Core/matrix_work_test.go](matrix_work_test.go)

源码声明　`TestVeraSharedPreview`、`TestMatrixPreviewOwnerAndReplacement`、`TestVeraProgramGateway`、`TestMatrixWorkOrinIdentityAndLibraryGrant`、`TestMatrixPreviewCloseBeforeTimerAndRejectsOversizedOutput`

### matrix_worker.go

[Core/matrix_worker.go](matrix_worker.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`MatrixWorkerFlag`、`modelWorkerRequest`、`modelWorkerFrame`、`modelWorkerProtocolDialectError`、`modelWorkerUsageState`、`observe`、`modelWorkerAPIError`、`setError`、`modelWorkerTransportedError`、`Error`、`Unwrap`、`decodedError`、`RunMatrixModelWorker`、`completeAgentProcess`、`drainModelWorkerProcess`、`modelWorkerSettings` 等 17 项

导入　`API/adapter` 包、`API/codec` 包、`API/transport` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_worker_other.go

[Core/matrix_worker_other.go](matrix_worker_other.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`hideModelWorker`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_worker_shutdown_test.go

[Core/matrix_worker_shutdown_test.go](matrix_worker_shutdown_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`modelWorkerShutdownPrefix`、`modelWorkerShutdownSpec`、`runModelWorkerTestEntrypoint`、`runModelShutdownCase`、`TestModelWorkerOwnedShutdown`

### matrix_worker_shutdown_windows_test.go

[Core/matrix_worker_shutdown_windows_test.go](matrix_worker_shutdown_windows_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestModelWorkerKernelShutdown`

### matrix_worker_test.go

[Core/matrix_worker_test.go](matrix_worker_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestModelWorkerPreservesProviderFailure`、`TestModelWorkerPreservesResponsesFailedMetadata`、`TestModelWorkerResponsesFailureWireRequiresTypedEvidence`、`TestModelWorkerPreservesLongThinkingDecision`、`TestModelWorkerErrorWireCompatibility`、`TestModelWorkerContextErrorWireRequiresTypedEvidence`、`TestModelWorkerContextErrorPreservesOtherTypedCauses`、`TestModelWorkerRequestContextErrorWhileParentRemainsActive`、`TestMain`、`runCoreTests`、`TestMatrixOSChildProcessToolsAndArchive`、`TestModelWorkerCancellationAndParentEOF`、`TestModelWorkerMinimalCredentials`、`TestMatrixOSProcessRetryAccountingAndBudget`、`TestMatrixOSConcurrentProcessesAndGeneration`

### matrix_worker_windows.go

[Core/matrix_worker_windows.go](matrix_worker_windows.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`hideModelWorker`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### matrix_wsl.go

[Core/matrix_wsl.go](matrix_wsl.go)

源码声明　`wslName`、`wslCommand`、`ownsDistro`、`engine`、`awaitMatrixEngine`、`importDistro`、`beginInstall`、`bootstrap`、`sleepDistro`、`psSingleQuoteEscaper`、`matrixQuote`、`matrixShell`、`uninstall`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### media_parameters.go

[Core/media_parameters.go](media_parameters.go)

源码声明　`mediaValues`、`mediaTemplate`、`mediaParameterSettings`、`mediaProtocol`

导入　`API/catalog` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### media_parameters_test.go

[Core/media_parameters_test.go](media_parameters_test.go)

源码声明　`TestImageAliasUsesHighestQualityAndExplicitSize`、`TestImageProviderDefaultUsesHighestAvailableWithoutAnExplicitOverride`、`TestVideoTemplateDefaultsReachAliasRequestAndKeepOriginalJob`

### memory.go

[Core/memory.go](memory.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`memoryStore`、`memoryRow`、`openMemoryStore`、`memString`、`memInt`、`memoryTerms`、`fastPendingDefault`、`deepSearchTerms`

导入　`Core/memoryservice` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### memory_helpers_test.go

[Core/memory_helpers_test.go](memory_helpers_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`nativeMemory`、`memoryCall`、`pacTestStore`、`pacTestTranscript`、`pacTestSeal`

### memory_history_test.go

[Core/memory_history_test.go](memory_history_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMemoryHistoryPagesSurviveReopenAndExcludeCurrent`、`TestHistoryAllIncludesPreCompressionPublicMessagesWithoutRecordDuplicates`、`TestMemoryHistoryOriginalKeepsSurroundingWhitespace`、`TestRecallArchiveCaseExpansionAndShrinkingNoPanic`、`TestMemoryHistoryPagedSearchAbove51AndEnvelopeErrorPropagation`

### memory_interop_test.go

[Core/memory_interop_test.go](memory_interop_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestNativeLegacyDesktopMemoryInteroperability`

### model_catalog.go

[Core/model_catalog.go](model_catalog.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ModelCatalogEntry`、`ModelReasoningOption`、`ModelCatalogRule`、`catalogProfile`、`ModelCatalog`、`catalogRule`、`reviewedParameterSpec`、`nativeModelReference`、`profileCapacityReference`、`lookupCatalogProfile`、`verifiedCatalogGateway`、`verifiedBailianEndpoint`、`enrichCatalogProfile`、`profileContextLimit`、`upgradeCatalogProfile`

导入　`API/catalog` 包、`API/parameters` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_catalog_context.go

[Core/model_catalog_context.go](model_catalog_context.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fmtCatalogParameter`、`RecommendedCompactAtTokens`、`profileOutputReservation`、`profileConfiguredOutput`、`migrateProfileCompact`、`validateCatalogContext`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_catalog_context_test.go

[Core/model_catalog_context_test.go](model_catalog_context_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`catalogInt`、`TestSelectedContextWindowControlsCompaction`、`TestUnknownModelWorkingTargetStartsCompactionAtEightyPercent`、`TestCatalogCompactRecommendation`、`TestCatalogCompactMigrationAndProfileSwitch`、`TestCatalogCompactExplicitZeroAndClone`、`TestCatalogContextTuningAndOutputReservation`、`TestCatalogPublicDataDetachedAndSummariesBounded`、`TestCatalogTemporaryOutputReservationDoesNotInvalidateSavedCompact`

### model_catalog_endpoint_test.go

[Core/model_catalog_endpoint_test.go](model_catalog_endpoint_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCatalogRuntimeRulesRequireReviewedEndpoint`

### model_catalog_fixture_test.go

[Core/model_catalog_fixture_test.go](model_catalog_fixture_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`setTestProfileCompact`

### model_catalog_gateway_test.go

[Core/model_catalog_gateway_test.go](model_catalog_gateway_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestGatewayThinkingFollowsMeasuredContract`、`TestGatewayGeminiParallelToolsAfterEarlyFinish`

导入　`API/codec` 包

### model_catalog_live_test.go

[Core/model_catalog_live_test.go](model_catalog_live_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCatalogIsolatedGeminiLive`

### model_catalog_maintenance.go

[Core/model_catalog_maintenance.go](model_catalog_maintenance.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`applyCatalogMaintenanceSettings`

导入　`API/parameters` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_catalog_maintenance_test.go

[Core/model_catalog_maintenance_test.go](model_catalog_maintenance_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCatalogMaintenancePreservesProfileAndPositiveGeminiBudget`、`TestCatalogMaintenanceThinkingFollowsProviderContract`

### model_catalog_options.go

[Core/model_catalog_options.go](model_catalog_options.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`validateCatalogThinking`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_catalog_subconscious.go

[Core/model_catalog_subconscious.go](model_catalog_subconscious.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`subconsciousPoolProfile`、`clearInvalidSubconsciousProfile`、`SubconsciousSettings`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_catalog_subconscious_test.go

[Core/model_catalog_subconscious_test.go](model_catalog_subconscious_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCatalogSubconsciousDetachedConnectionAndBudget`、`TestCatalogSubconsciousInvalidSelectionIsCleared`

### model_catalog_test.go

[Core/model_catalog_test.go](model_catalog_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestNativeReferenceExactIdentityAndMissingControls`、`catalogGeminiFixture`、`catalogRoundTripper`、`RoundTrip`、`TestCatalogGeminiPlaceholderCanSend`、`TestCatalogMigrationPreservesDeclaredLimitsAndExactIdentity`、`TestCatalogDoesNotClampPriorGPTMigration`、`TestCatalogAstraSavedEffort`

### model_catalog_wire_test.go

[Core/model_catalog_wire_test.go](model_catalog_wire_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`catalogWireFixture`、`TestCatalogThinkingWire`、`TestCatalogRejectsUnsupportedOrConflictingThinking`

导入　`API/parameters` 包

### model_diagnostic_worker.go

[Core/model_diagnostic_worker.go](model_diagnostic_worker.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ModelDiagnosticWorkerFlag`、`modelDiagnosticRequest`、`modelDiagnosticReply`、`diagnosticSecretVariants`、`redactDiagnosticReplyJSON`、`modelDiagnostic`、`RunModelDiagnosticWorker`

导入　`API/adapter` 包、`API/transport` 包、`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_diagnostic_worker_test.go

[Core/model_diagnostic_worker_test.go](model_diagnostic_worker_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestModelDiagnosticBoundTransportAndAdmission`、`TestModelDiagnosticActualSettingsServiceUsesCore`、`cfg`、`service`、`settings`、`ping`、`picker`、`diagnostic`、`probe`、`TestModelDiagnosticWorkerEOFReleasesHTTPRequest`、`TestModelDiagnosticRedactsSecretInReplyAndEncodedError`

导入　`Core/modules` 包

### model_discovery.go

[Core/model_discovery.go](model_discovery.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ModelsToolDefinition`、`discoverModels`、`discoverRoleModels`、`containsImageProfile`、`modelConfigurationReady`

导入　`API/catalog` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_handover.go

[Core/model_handover.go](model_handover.go)

源码声明　`switchHistory`、`switchRefs`、`modelBoundary`、`switchLabel`、`noteModel`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_handover_test.go

[Core/model_handover_test.go](model_handover_test.go)

源码声明　`TestPortableHistoryFacts`、`TestPortableOldOrderKeepsIdentity`、`TestPortableModelReturn`、`TestDisplayedSwitchUsesOnlyConfirmedCompletedGeneration`

### model_maintenance_capability_test.go

[Core/model_maintenance_capability_test.go](model_maintenance_capability_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPooledMaintenanceRespectsAdvertisedEffort`

### model_options.go

[Core/model_options.go](model_options.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`samplingParameter`、`genericOptions`

导入　`API/parameters` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_pool.go

[Core/model_pool.go](model_pool.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ProviderConnection`、`ParameterSpec`、`validateRequestSettings`、`rejectedModelStream`、`activePoolProfile`、`ValidatePoolRequest`、`validModelOption`、`numberOption`、`applyPoolProfile`

导入　`API/catalog` 包、`API/parameters` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_pool_test.go

[Core/model_pool_test.go](model_pool_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestModelPoolBlocksDisabledMissingAndUnselectedRequests`、`TestModelPoolAllowsUntestedChatWithoutInventingCapabilityEvidence`、`TestModelPoolLoadUsesConnectionAndIndependentModelOptions`、`TestModelPoolReusedClientRejectsNewlyDisabledModel`、`TestGenericModelOptionsRequestOwnsLearnedArrays`、`TestLegacyOpenCodeRequestsSummaryWithoutSavingUserConfig`、`TestGenericModelOptionsMapToNativeProtocols`、`summaryItem`、`TestResponsesSummaryStreamsImmediatelyAndReplaysOpaqueReasoning`、`TestApplyPoolProfileClearsStaleCompactAtTokensForAutoProfiles`、`TestDisabledProviderConnectionBlockedAcrossPoolApplyValidateAndSubconscious`

导入　`API/codec` 包

### model_runtime_capabilities.go

[Core/model_runtime_capabilities.go](model_runtime_capabilities.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`modelRuntimePrefix`、`textOnlyRuntimePrefix`、`textOnlyObservations`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### model_switch_test.go

[Core/model_switch_test.go](model_switch_test.go)

源码声明　`TestModelSwitchConnectionIsolation`、`TestModelSwitchHelperPrefersSelectedConnection`、`TestModelSwitchAdaptiveTools`、`TestModelSwitchHomeRoundTrip`

导入　`API/transport` 包

### model_thinking_context_test.go

[Core/model_thinking_context_test.go](model_thinking_context_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`nativeModelConfigFixture`、`modelConfigBody`、`TestNativeModelConfigurationUsesRealCapacityAndExactEffort`、`TestNativeModelContextMigratesUserBudgetsAndPreservesInputCeilings`、`TestCatalogCapacityMigrationKeepsProviderCeilingsAndExactCompact`、`TestLegacyModelSamplingNeverReachesAnyProtocol`、`TestDeepSeekChatRelayUsesNativeThinkingToggle`、`TestObsoleteModelThinkingDefaultsMigrateWithoutBlockingOtherProfiles`

### muse_contract_test.go

[Core/muse_contract_test.go](muse_contract_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`museCoreTransport`、`TestMuseRuntimeDescribesActualTextOnlyTransport`、`RoundTrip`、`TestMuseChatUsesMinimalWireAndUnverifiedUsageCannotBecomeRealZero`、`TestMuseMediaAndUnsupportedProtocolCannotEnterChatTransport`

### muse_image_media_test.go

[Core/muse_image_media_test.go](muse_image_media_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMuseWebPOriginalSurvivesDownloadAlbumAndImageReference`

导入　`API/images` 包、`Contracts/protocol` 包

### muse_live_trace_test.go

[Core/muse_live_trace_test.go](muse_live_trace_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestLiveMuseProtocolTrace`、`museTrace`、`add`、`museTraceTransport`、`RoundTrip`、`museTraceBody`、`Read`

导入　`API/parameters` 包

### native_protocols.go

[Core/native_protocols.go](native_protocols.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`BuildNativeRequest`、`nativeHTTP`、`CompleteNative`、`StreamNative`

导入　`API/codec` 包、`API/request` 包、`API/transport` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### navi_plugins.go

[Core/navi_plugins.go](navi_plugins.go)

源码声明　`validateNaviCandidate`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### navi_plugins_test.go

[Core/navi_plugins_test.go](navi_plugins_test.go)

源码声明　`TestNaviBrowserActivity`、`TestNaviObservableArguments`、`TestNaviBrowserCandidateArguments`、`TestNaviDevelopmentPromptUpgrade`、`TestNaviDevelopmentDoesNotRestoreRevokedBrowser`

### official_roles_test.go

[Core/official_roles_test.go](official_roles_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`changeOfficialPackage`、`TestOfficialFixedRolesRespectRegistryWithoutChangingSessions`

导入　`Agent/official` 包、`Core/modules` 包

### opencode_workspace_test.go

[Core/opencode_workspace_test.go](opencode_workspace_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOpenCodeThinkingReceiptKindsAndUnknownUsage`、`TestOpenCodeChatToggleMapping`、`TestOpenCodeSummaryIdentityFromResponsePayload`、`TestOpenCodeChatOmitsInternalNamesWithoutMutatingHistory`

导入　`API/codec` 包

### operations_boost_test.go

[Core/operations_boost_test.go](operations_boost_test.go)

源码声明　`TestOperationsCompactContracts`、`TestOperationsGuideRespectsGrants`、`TestOperationsSingleCommitAndProjection`、`TestOperationsRevokeDuringSetup`

### operations_canvas.go

[Core/operations_canvas.go](operations_canvas.go)

源码声明　`opsWidget`、`opsSample`、`opsProject`、`opsBoard`、`opsRequest`、`opsMu`、`opsKey`、`opsKinds`、`opsSources`、`opsAccents`、`opsCommands`、`opsID`、`opsDefault`、`opsText`、`opsWithin`、`opsNum` 等 22 项

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### operations_canvas_test.go

[Core/operations_canvas_test.go](operations_canvas_test.go)

源码声明　`TestOperationsBoardEdits`、`TestOperationsConcurrentEdits`

### operations_guide.go

[Core/operations_guide.go](operations_guide.go)

源码声明　`opsShortGuide`、`opsCompactDefinitions`、`opsGuide`

导入　`Tool/base/official/apply_patch` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### operations_module.go

[Core/operations_module.go](operations_module.go)

源码声明　`opsMaxData`、`opsModule`、`opsFeed`、`opsAction`、`opsPending`、`opsBinding`、`opsField`、`opsSensitive`、`opsEndpoint`、`opsClass`、`opsTemplateTag`、`opsBindingPattern`、`opsSafeField`、`opsSafePath`、`opsURLPart`、`action` 等 20 项

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### operations_module_test.go

[Core/operations_module_test.go](operations_module_test.go)

源码声明　`TestOperationsModuleLifecycle`、`TestOperationsModuleValidation`、`TestOperationsLegacyReadThroughAndRevoke`、`TestOperationsLegacyModuleCanvasHydratesAndMigratesCleanly`

导入　`Contracts/storage` 包

### operations_publish.go

[Core/operations_publish.go](operations_publish.go)

源码声明　`opsFromDraft`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### operations_publish_test.go

[Core/operations_publish_test.go](operations_publish_test.go)

源码声明　`TestOperationsPublishProjectFiles`

### operations_server.go

[Core/operations_server.go](operations_server.go)

源码声明　`opsSampleLimit`、`setupServer`、`recordSample`、`checkSamples`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### operations_server_test.go

[Core/operations_server_test.go](operations_server_test.go)

源码声明　`TestOperationsSetupServer`、`TestOperationsReceiptKeepsOnlyVerbAndStatus`

### operations_storage.go

[Core/operations_storage.go](operations_storage.go)

源码声明　`opsDigest`、`opsCanvasFile`、`opsMaxBoard`、`opsRoot`、`opsWorkdir`、`opsVersionPath`、`opsHash`、`opsReadFile`、`opsReadModule`、`opsPublishModule`、`opsHydrate`、`opsPersist`、`opsLoadBoard`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### operations_tools.go

[Core/operations_tools.go](operations_tools.go)

源码声明　`opsTarget`、`opsReadRows`、`opsUndo`、`opsNeedsSnapshot`、`operationsCanvasDefinition`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### orchestration.go

[Core/orchestration.go](orchestration.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`orchestrationWorker`、`executionRuntime`、`executionCell`、`cellEvent`、`newExecutionRuntime`、`apply`、`append`、`execFailure`、`execute`、`abortStart`、`wait`、`advanceCursor`、`closeLog`、`stop`、`finish`、`orchestrationHost` 等 25 项

导入　`Core/platform` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/terminal` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### orchestration_cancel104_test.go

[Core/orchestration_cancel104_test.go](orchestration_cancel104_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`execution104Heartbeat`、`execution104Beat`、`execution104Started`、`execution104NestedDone`、`execution104Cancel`、`TestExecution104CancelOwnsOnlyStartedCommands`、`TestExecution104ExistingTerminalActionsDoNotTakeOwnership`

### orchestration_other.go

[Core/orchestration_other.go](orchestration_other.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`configureExecutionProcess`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### orchestration_test.go

[Core/orchestration_test.go](orchestration_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`portableTestCode`、`executionCall`、`runCell`、`selectedText`、`TestExecutionNestedToolAndEmitterContract`、`TestExecutionUnsupportedNestedToolFailsWithoutSideEffects`、`TestExecutionJavaScriptParallelAndDependencies`、`TestExecutionWaitDeltasCancelAndRestore`、`TestExecutionSyntaxErrorAndPersistenceFailure`、`TestExecutionActualParallelProcesses`、`TestExecutionSmallBudgetAndCancelOwnedProcess`、`TestExecutionInterruptedLogAndReplayNeverRerun`、`TestExecutionNestedJournalFailureStopsBeforeMutation`、`TestShellEnvironmentScrubsProviderKeysAndFailureTruncatesValidUTF8`、`TestOrchestrationWorkerIsolatesBridgeAndScrubsProviderEnv`、`TestOrchestrationWorkerBlocksDynamicImportEscapeGetterAndJSONTampering`

### orchestration_tools.go

[Core/orchestration_tools.go](orchestration_tools.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ExecRequest`、`WaitRequest`、`ExecOutput`、`NestedToolRecord`、`ExecResult`、`IsRuntimeTool`、`IsDisplayTool`、`executionNestedTools`、`OrchestrationToolDefinitions`、`Display`、`InspectorText`、`RuntimeToolPreview`、`ToolDisplayResult`

导入　`Tool/base/official/view_image/contract` 包、`Tool/base/official/view_image/presentation/text` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### orchestration_windows.go

[Core/orchestration_windows.go](orchestration_windows.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`configureExecutionProcess`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### orchestration_worker.cjs

[Core/orchestration_worker.cjs](orchestration_worker.cjs) · core · 环0 · 自有源码，顶部注释链由本工具维护

### output_continuation.go

[Core/output_continuation.go](output_continuation.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`OutputLimitError`、`Error`、`outputContinuation`、`explicitOutput`、`apply`、`next`、`completedText`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### output_continuation_test.go

[Core/output_continuation_test.go](output_continuation_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`truncatedFixture`、`configureOutputFixture`、`TestOutputAutomaticAcceptsAnswerBeyondLocalReservation`、`TestOutputContinuationRetainsTextUsageAndUnexecutedCalls`、`TestOutputContinuationStopsAtBoundAndPreservesExplicitBudget`、`TestOutputLimitWorkerRetainsTypedCauseAndPartialAnswer`、`TestOutputContinuationHonorsTaskBudgetAndDoesNotExecutePartialTools`、`TestOutputContinuationWindowAndModelOverrides`、`TestOutputLimitStreamingChatKeepsPartialArguments`、`TestOutputContinuationCanBeCancelledDuringNextRequest`、`TestOutputLimitNativeProtocolsKeepOnlyAuditCalls`

导入　`API/codec` 包

### pac_delivery_live_test.go

[Core/pac_delivery_live_test.go](pac_delivery_live_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`livePACPaths`、`TestLivePACCurrentQwenSearchAndToolRoundTrip`、`TestLivePACLocalSearchFallback`

### parameter_descriptors.go

[Core/parameter_descriptors.go](parameter_descriptors.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`validParameterPath`、`validProfileParameterPath`

导入　`API/parameters` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### parameter_descriptors_test.go

[Core/parameter_descriptors_test.go](parameter_descriptors_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestBailianThinkingDescriptorPreservesFalseAndProviderDefault`、`TestLearnedParametersSurviveEachProtocolAndDoNotReplaceCoreFields`、`TestLearnedDeepSeekOptionsMergeWithStandardReasoning`

### partner_receipt_test.go

[Core/partner_receipt_test.go](partner_receipt_test.go)

源码声明　`TestPartnerCancelledReceiptPersistsWithoutAssistantOutput`

### partner_scope.go

[Core/partner_scope.go](partner_scope.go)

源码声明　`homeDispatchKey`、`partnerScope`、`empty`、`partnerKey`、`pairedProgram`、`partnerLead`、`privatePartnerLead`、`isCenterPartnerRecord`、`isPartnerSurfaceRecord`、`delegatedPartnerTurnLocked`、`checkPartnerAction`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### partner_scope_test.go

[Core/partner_scope_test.go](partner_scope_test.go)

源码声明　`programTaskFixture`、`TestPartnerScope`、`TestCodingDispatchTaskResultProgressAndActivityBrief`

### patch_integration_test.go

[Core/patch_integration_test.go](patch_integration_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`patchCall`、`TestPatchToolReplayAndRecoveryNeverReexecute`

### plan.go

[Core/plan.go](plan.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`PlanRevision`、`ResumeCondition`、`PlanStep`、`PlanPhase`、`AcceptanceResult`、`PlanState`、`PlanOperation`、`PlanUpdate`、`PlanChange`、`PlanTransition`、`PlanError`、`SnapshotStep`、`planText`、`planError`、`ClonePlan`、`ValidatePlan` 等 18 项

导入　`Contracts/protocol` 包、`Tool/base/official/update_plan/contract` 包、`Tool/base/official/update_plan` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### plan_adapter.go

[Core/plan_adapter.go](plan_adapter.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`adaptUpdate`

导入　`Tool/base/official/update_plan` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### plan_dependencies_test.go

[Core/plan_dependencies_test.go](plan_dependencies_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPlanPhaseBlueprintCapacityAndAliases`、`TestPlanMultiplePrerequisitesBlockedWorkAndReplacement`、`TestPlanDependencyEditsAreAtomicAndDetectMixedCycles`

### plan_snapshot_test.go

[Core/plan_snapshot_test.go](plan_snapshot_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPlanSnapshotAdapterPreservesEvidenceCASAndAcceptance`、`TestPlanSnapshotAdapterRejectsUnknownAndMixedFormats`

### plan_task_boundary_test.go

[Core/plan_task_boundary_test.go](plan_task_boundary_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPlanNewTaskPreservesUnfinishedHistoryAndCannotResetSameTask`、`TestPlanContinuationConsumesNewTaskBoundaryAndStaleStateRejects`、`TestPlanRecoveredUnknownReceiptDoesNotErasePriorUserTaskBoundary`、`TestPlanWireSchemaIncludesBothFormsAndNewTask`、`TestPlanCompletedHostRolloverAtSameGeneration`

### plan_test.go

[Core/plan_test.go](plan_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`samplePlanUpdate`、`initialPlan`、`applyPlan`、`TestPlanToolAtomicPersistenceAndSessionRecovery`、`TestPlanParallelMutationsRejectStaleRevision`、`TestPlanCallConflictCannotCorruptArchive`

### plan_usability_test.go

[Core/plan_usability_test.go](plan_usability_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPlanCurrentTargetAndActionableErrors`、`TestPlanSimpleFormUsesRequestSnapshotAndEvidence`、`TestPlanActionSynonymsAndUnknownActionHint`

### portable_control.go

[Core/portable_control.go](portable_control.go)

源码声明　`portableGrant`、`declared`、`personalExtras`、`currentEpoch`、`enabledLocked`、`changedLocked`、`toolDirectoryChanged`、`stampLocked`、`isOpen`、`currentManualLocked`、`closeManualLocked`、`closeManual`、`resetManuals`、`consumeManual`、`resumeManualLocked`、`issue` 等 21 项

导入　`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### portable_control_test.go

[Core/portable_control_test.go](portable_control_test.go)

源码声明　`TestPortableOuterCalls`、`TestPortableManualReceiptBoundary`、`TestPortableBatchedServiceReceipts`、`TestPortableOldPersonalAssignments`、`TestPortableLiveDirectory`、`TestPortableCatalogueAttribution`

### portable_inbox.go

[Core/portable_inbox.go](portable_inbox.go)

源码声明　`errLinkLedger`、`briefFile`、`readBriefs`、`projectInboxView`、`projectInboxHint`、`scopedBriefs`、`inboxPage`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### portable_inbox_test.go

[Core/portable_inbox_test.go](portable_inbox_test.go)

源码声明　`linkFixture`、`TestPortableInboxOwnershipAndPaging`、`TestPortableDamagedInboxesStayReadOnly`

### portable_manual.go

[Core/portable_manual.go](portable_manual.go)

源码声明　`projectManuals`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### portable_manual_test.go

[Core/portable_manual_test.go](portable_manual_test.go)

源码声明　`TestPortableManualProjection`、`TestPortableManualKeepsBusinessReceipts`

### portable_services.go

[Core/portable_services.go](portable_services.go)

源码声明　`portableManual`、`portableArgs`、`deliveryLock`、`portableRequest`、`portableOrder`、`errCanvasOrderNotFound`、`portableHash`、`service`、`projectRoot`、`canvasRead`、`member`、`veraMember`、`memberCard`、`linkBrief`、`audience`、`deliver` 等 19 项

导入　`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### portable_tools.go

[Core/portable_tools.go](portable_tools.go)

源码声明　`portableEntry`、`portableCatalogue`、`portableID`、`portableRegistered`、`toolSwitches`、`portableStamp`、`toolControl`、`load`、`toolEnabled`、`portableOffice`、`portableKey`、`portableRun`、`portable`、`portableContext`、`finish`、`extras` 等 31 项

导入　`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### portable_tools_test.go

[Core/portable_tools_test.go](portable_tools_test.go)

源码声明　`TestPortableVera`、`TestPortableReceipts`

### portable_window.go

[Core/portable_window.go](portable_window.go)

源码声明　`windowLease`、`windowServiceReady`、`release`、`windowOperation`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### portable_window_test.go

[Core/portable_window_test.go](portable_window_test.go)

源码声明　`TestPortableComputerSelection`、`portableWindowTest`、`windowBox`、`TestPortableComputerGrant`、`verifyPortableWindowBridge`、`verifyVeraWindowTurn`

### program_agent_tools.go

[Core/program_agent_tools.go](program_agent_tools.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`centerContactsManual`、`serviceCall`、`primaryWorkspace`、`manage`、`routed`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

链 `program`：程序定义、共同人机服务、固定Agent、独立OS会话、窗口与投影构成一套接入体系。

- 先复用服务和共同聊天；固定program_session与联系人OS sessions、任务、草稿和权限分开。
- 程序内操作真实程序本体，不重复自投影；其他会话按实际owner/实例投影。
- 不可凭包名/native字段授予官方权限；新包遵循原签名摘要、版本与安装生命周期。

实际场景：`program-agents-user`, `program-delegation-user`, `floating-work-user`。

### program_agents.go

[Core/program_agents.go](program_agents.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`programAgentCreateKey`、`programAgentContextKey`、`programAgentContext`、`programContactID`、`currentProgramPrompt`、`embeddedProgram`、`ensureProgramContacts`、`programModel`、`selectedProgramModel`、`chatProgram`、`linoOfficeEnabled`、`programUsesTools`、`programRoleOptions`、`editedProgramTools`、`programToolList`、`programPermissions` 等 23 项

导入　`Agent/program` 包、`Contracts/storage` 包、`Core/extensionhost` 包、`Core/modules` 包、`Core/platform` 包、`Tool/base/official/center` 包、`Tool/base/official/fs` 包、`Tool/toolbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

链 `browser-instance`：浏览器服务和Navi共用真实浏览器能力，按owner、工作实例及登录身份隔离冲突。

- owner是会话授权归属，group_id是工作实例，profile是登录身份，三者不能互相替代。
- 同一实例动作串行；并行工作不能抢固定Navi正在使用的实例。只有同owner明确可复用时才能复用，否则新建独立实例。
- 多实例无明确group_id时拒绝任选；保留真人直接输入、旧快照、取消和代次围栏。

实际场景：`floating-work-user`。

链 `program`：程序定义、共同人机服务、固定Agent、独立OS会话、窗口与投影构成一套接入体系。

- 先复用服务和共同聊天；固定program_session与联系人OS sessions、任务、草稿和权限分开。
- 程序内操作真实程序本体，不重复自投影；其他会话按实际owner/实例投影。
- 不可凭包名/native字段授予官方权限；新包遵循原签名摘要、版本与安装生命周期。

实际场景：`program-agents-user`, `program-delegation-user`, `floating-work-user`。

### program_agents_test.go

[Core/program_agents_test.go](program_agents_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProgramBrowserKeepsDesktopBridgeWithPrivateMemory`、`TestResearchProgramChatOnly`、`TestProgramDisableDuringModelRequestFencesToolsAndPreservesSession`、`TestProgramBrowserChatsWithClosedBrowserCapability`、`TestProgramContactShowsEffectiveToolsBeforeAndAfterEdit`、`TestProgramNamesMigrateOnlyUneditedDefaults`、`TestRetiredThemeAgentLeavesArchiveButCannotResume`、`TestMergedProgramsKeepOldAuthorsAndShareOnlyTheNewBinding`、`TestEveryProgramAgentOpensWithShippingToolSelection`、`TestProgramAgentsFollowEyraWithoutCopyingModelsAndKeepIdentity`、`TestProgramDelegationUsesPersistentSessionAndMotherMailbox`、`TestProgramAgentCapabilitiesCannotBeAcquiredByOrdinaryConversation`、`TestProgramModelSelectionBeforeSessionUsesRevisionAndFollowsCurrentMother`、`TestProgramHumanUpgradePreservesEditedCapabilities`、`TestProgramAndOSChatsBindIndependentlyAndCanDeleteOnlyOSChat`、`TestCanvasPromptStockUpgradesPreservePersonalText` 等 17 项

导入　`Agent/program` 包、`Core/modules` 包

### program_browser.go

[Core/program_browser.go](program_browser.go)

源码声明　`scopedProgramTools`、`browserReady`、`naviBinding`、`browserFields`、`browserInteger`、`naviToolDefinition`、`browserArguments`、`executeNaviBrowser`

导入　`Agent/program` 包、`Tool/base/official/center` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### program_browser_test.go

[Core/program_browser_test.go](program_browser_test.go)

源码声明　`TestNaviScopeAndArguments`、`TestNaviShellOnlyBridge`、`TestNaviHomeDelegation`、`TestAriaRepairThenNaviVerification`、`checkBrowserDelegation`、`TestNaviReducedModulesKeepDirectWorkTools`

### program_coding.go

[Core/program_coding.go](program_coding.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`codingScopeID`、`codingGroupCreateKey`、`codingRecord`、`codingCanvasContact`、`codingModel`、`codingProgram`、`retryCodingMember`、`retryGroupExecution`、`retryGroupMember`、`codingGroupAction`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### program_coding_delegation_test.go

[Core/program_coding_delegation_test.go](program_coding_delegation_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMotherDelegatesToCodingHostAndReceivesTheRealResult`、`TestCodingMemberLinkProjectsOnlyPublicBriefs`、`TestProgramResultReadMatchesOnlyCompletedMemberGeneration`、`TestCodingGatewayFailureBriefKeepsPrivateErrorOut`

### program_coding_project.go

[Core/program_coding_project.go](program_coding_project.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`codingProjectState`、`sameCodingProjectRoot`、`readCodingProject`、`codingProjectCall`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### program_coding_project_test.go

[Core/program_coding_project_test.go](program_coding_project_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCodingProjectSelectionPersistsWithoutModelAndRejectsStaleMutation`、`TestCodingProjectWorkingDirectoryAndUserContextReachNextTurn`、`TestCodingProjectSwitchPersistsOperationBoundary`

### program_coding_test.go

[Core/program_coding_test.go](program_coding_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCodingBindingUsesExistingContactsAndFollowsEyra`、`TestCodingScopeCannotBeCreatedThroughGenericGroupAPI`、`TestCodingCanvasChecksCurrentAuthorityBeforeDesktop`

### program_computer_test.go

[Core/program_computer_test.go](program_computer_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestComputerSpecialistDirectSessionsAndReopen`

导入　`Agent/program` 包

### program_delegation.go

[Core/program_delegation.go](program_delegation.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`executorDispatchSource`、`browserDispatchReady`、`executorDispatchDefinition`、`specialistDispatchDefinition`、`departmentReady`、`homeDispatchRoutes`、`dispatchAllowed`、`dispatchSchema`、`motherProgramCall`、`motherProgramCallWithSession`、`ownsProgramDelegation`、`programAssignmentBrief`、`programDelegationAction`、`programReceiptInput`、`programReceiptOutput`、`pendingProgramResult` 等 33 项

导入　`Agent/program` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### program_image_scope.go

[Core/program_image_scope.go](program_image_scope.go)

源码声明　`canvasImageOwner`、`canvasImageModel`、`canvasImageBinding`、`canvasImageReply`、`canvasImageKey`、`canvasArtist`、`canvasProjectID`、`canvasCoordinate`、`canvasOwner`、`canvasModel`、`canvasImageOption`、`canvasImageOptions`、`canvasOptionsWithOffers`、`canvasSupportsEdit`、`prepare`、`canvasAssetName` 等 21 项

导入　`API/catalog` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### program_image_scope_test.go

[Core/program_image_scope_test.go](program_image_scope_test.go)

源码声明　`openCanvasHost`、`canvasTestCommand`、`canvasTestCall`、`TestCanvasOrderOwnerSwitchAndRecovery`、`TestCanvasOrderCancelBeforeAndAfterSubmit`、`TestCanvasOrderReferenceAndVersion`

### program_image_view.go

[Core/program_image_view.go](program_image_view.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`programToolImages`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### program_image_view_test.go

[Core/program_image_view_test.go](program_image_view_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCanvasImageReceiptUsesSharedPixelTransportAndPermissions`、`TestProgramImageConfigurationTracksConnectionWithoutPublishingCredentials`

### program_images.go

[Core/program_images.go](program_images.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`programImageRun`、`programImageConfiguration`、`programImages`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### program_operations_test.go

[Core/program_operations_test.go](program_operations_test.go)

源码声明　`TestOperationsManualSession`

### program_portrait_test.go

[Core/program_portrait_test.go](program_portrait_test.go)

源码声明　`TestProgramPortraitAssignmentsDoNotCollideOrRepaint`

导入　`Theme/official` 包

### program_roles_code_iris_test.go

[Core/program_roles_code_iris_test.go](program_roles_code_iris_test.go)

源码声明　`TestCodeIrisStopStaysOnItsCanvas`、`TestCodeIrisFailedReadOnlyTurnCanRecover`、`TestCodeIrisCodingRetryChecksOriginalReceipt`、`TestCodeIrisMiraDispatchAndAriaReceipt`

### program_roles_test.go

[Core/program_roles_test.go](program_roles_test.go)

源码声明　`TestProgramRoleSurvivesEditing`、`TestProgramRoleStockPromptOverlay`、`TestLinkProgramDesks`

### program_videos.go

[Core/program_videos.go](program_videos.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`programVideoSession`、`programVideos`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### program_videos_test.go

[Core/program_videos_test.go](program_videos_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProgramVideoUsesActualIdleSessionWithoutChatModelAndKeepsOwnership`、`TestProgramVideoSessionBindsCanonicalProgramSessionAndSurvivesOtherSessionDelete`

### project_board.go

[Core/project_board.go](project_board.go)

源码声明　`mapStep`、`mapLog`、`mapCard`、`boardNode`、`boardData`、`boardStamp`、`boardLog`、`boardShelf`、`isMapDoc`、`recentMapSteps`、`projectBoard`、`boardCommand`、`mapPath`、`mapReceipt`、`recordMapReceipt`、`attachMapFileVersion` 等 17 项

导入　`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_board_roles_test.go

[Core/project_board_roles_test.go](project_board_roles_test.go)

源码声明　`TestCodeMapRolesRetainChronology`、`TestCodeMapRolesSingleSeatUsesFreeSpace`、`TestCodeMapRolesCoverageCounters`、`TestCodeMapRolesToolboxRequiresSuccessfulReceipt`、`TestCodeMapRolesProbeUsesResolvedMatches`、`TestCodeMapRolesProbeNeverProjectsQuery`、`TestCodeMapRolesContinueWithCursor`、`BenchmarkCodeMapRolesDesktop`

### project_board_test.go

[Core/project_board_test.go](project_board_test.go)

源码声明　`saveMapSteps`、`TestProjectBoardFileReceipts`、`TestProjectBoardReadRange`、`TestProjectBoardObservesConfirmedEdits`、`TestProjectBoardCardLifecycle`、`TestProjectBoardFocusRequiresConfirmedSelection`、`TestCodeMapDirectoryReceipts`、`TestCodeMapExecCommandReceipts`、`TestCodeMapProjectionBudget`

### project_document.go

[Core/project_document.go](project_document.go)

源码声明　`codeDocumentDependency`、`codeDocumentRequest`、`codeDocument`、`codeDocumentAllowed`、`codeDocumentDigest`、`codeDocumentBytes`、`readCodeVersion`、`encode`、`codeList`、`codeSearch`、`documentCurrent`、`projectDocument`

导入　`Core/projectcog` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_document_commit.go

[Core/project_document_commit.go](project_document_commit.go)

源码声明　`codeDocumentTicket`、`codeDocumentTickets`、`documentTicket`、`documentChange`、`documentDependencies`、`checkDocumentDependencies`、`validDocumentBuffer`、`codeDocumentReceipt`、`receiptScope`、`matchesReceipt`、`inspectDocumentReceipt`、`answer`、`codeDocumentWrites`、`documentWriteLock`、`reviewDocument`、`commitDocument`

导入　`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_document_other.go

[Core/project_document_other.go](project_document_other.go)

源码声明　`codeDocumentIdentity`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_document_proposal.go

[Core/project_document_proposal.go](project_document_proposal.go)

源码声明　`pairedNavigationDefinition`、`codeProposalInput`、`codeProposal`、`codeProposals`、`clearDocumentProposals`、`dropDocumentProposal`、`liveDocumentProposal`、`queueDocumentProposal`、`proposeDocument`、`checkDocumentProposal`、`pendingDocumentProposal`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_document_proposal_test.go

[Core/project_document_proposal_test.go](project_document_proposal_test.go)

源码声明　`TestCodeDocumentProposalAuthority`、`TestCodeDocumentAriaReviewFlow`、`TestCodeDocumentProposalDiscardExpiryAndDrift`

### project_document_test.go

[Core/project_document_test.go](project_document_test.go)

源码声明　`codeTestArgs`、`codeTestProject`、`makeCodeTestProject`、`makeCodeAgentProject`、`write`、`expect`、`grant`、`call`、`invoke`、`reject`、`proposed`、`approveCodeTest`、`TestCodeDocumentReadGrantAndScope`、`TestCodeDocumentPreviewApplyAndReplay`、`TestCodeDocumentLostAcknowledgement`、`TestCodeDocumentRejectsDriftAndRevocation` 等 19 项

### project_document_windows.go

[Core/project_document_windows.go](project_document_windows.go)

源码声明　`codeDocumentIdentity`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_documents.go

[Core/project_documents.go](project_documents.go)

源码声明　`probeDocument`、`locateDocument`

导入　`Core/projectcog` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_documents_test.go

[Core/project_documents_test.go](project_documents_test.go)

源码声明　`trialDocx`、`trialPDF`、`TestProjectResearchDocuments`

### project_evidence.go

[Core/project_evidence.go](project_evidence.go)

源码声明　`investigationRecord`、`openResearchDB`、`researchLedger`、`applyLedger`、`recordBasis`、`recheckRecord`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_experiment_live_test.go

[Core/project_experiment_live_test.go](project_experiment_live_test.go)

源码声明　`liveTrial`、`TestLiveWorkspacePair`、`TestLiveWorkspaceLongPrefix`、`TestLiveWorkspaceFocused`、`TestLiveWorkspaceTraced`、`TestLiveWorkspaceLinked`、`compareProjectCases`、`trialReceipt`、`openTrial`、`run`、`TestLiveWorkspaceKeywords`

### project_experiment_test.go

[Core/project_experiment_test.go](project_experiment_test.go)

源码声明　`trialQuestions`、`pairedCase`、`pairedCorpus`、`retrievalCase`、`retrievalCases`、`trialNoise`

### project_impact.go

[Core/project_impact.go](project_impact.go)

源码声明　`current`、`surveyGraph`、`graph`、`basis`、`evidenceGraph`、`surveyTestPath`、`surveyLocation`、`impact`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_impact_test.go

[Core/project_impact_test.go](project_impact_test.go)

源码声明　`TestProjectSurveyInvalidatesOnVerificationAndKeepsUnrelatedEvidence`、`TestProjectImpactBoundsAndAmbiguity`

### project_navigation.go

[Core/project_navigation.go](project_navigation.go)

源码声明　`navigationGrant`、`navigationKey`、`navigationRequest`、`navigationLocks`、`navigationLock`、`navigationDir`、`navigationLoad`、`navigationIndex`、`navigationSave`、`projectNavigation`、`navigationBinding`、`visitedCurrent`、`navigationContext`、`activeNavigation`、`navigationDefinition`、`sourceReference` 等 19 项

导入　`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_navigation_test.go

[Core/project_navigation_test.go](project_navigation_test.go)

源码声明　`TestProjectMapBriefVerify`、`TestProjectMapVerifyEditReceipt`、`TestProjectMapPairReference`、`TestProjectMapNoteReceipt`、`TestProjectMapNoteReceiptFailure`、`TestProjectSurveyResumeRenameConflict`、`TestProjectNavigationGrant`

### project_pair_test.go

[Core/project_pair_test.go](project_pair_test.go)

源码声明　`TestProjectSurveyPairedEdit`

### project_plan.go

[Core/project_plan.go](project_plan.go)

源码声明　`projectPlanAction`、`projectSection`、`projectBook`、`projectSheet`、`planNames`、`planBinding`、`planScope`、`loadProjectBook`、`save`、`view`、`append`、`projectPlan`、`planTool`

导入　`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_plan_test.go

[Core/project_plan_test.go](project_plan_test.go)

源码声明　`planTestHost`、`TestProjectPlanPairedMemberTools`、`planCall`、`TestProjectPlanChangedRequirements`、`TestProjectPlanNoFolder`

### project_probe.go

[Core/project_probe.go](project_probe.go)

源码声明　`ResearchOptions`、`researchItem`、`projectResearchDefinition`、`researchKind`、`limit`、`researchMatch`、`researchCoverage`、`researchPage`、`researchText`、`researchExcerpt`、`probeTerms`、`probeFile`、`probeExact`、`scanPage`、`checkResearchItem`、`locate` 等 17 项

导入　`Core/projectcog` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_probe_test.go

[Core/project_probe_test.go](project_probe_test.go)

源码声明　`TestProjectProbeCallerSwitch`

### project_research_test.go

[Core/project_research_test.go](project_research_test.go)

源码声明　`researchFixture`、`TestProjectResearchProbePages`、`TestProjectResearchSheet`、`TestProjectResearchLedger`、`TestProjectResearchPairedTools`、`TestProjectResearchBoundaries`、`TestProjectResearchScale`、`TestProjectResearchHistory`、`TestProjectResearchEmptyAndLateCandidate`

### project_retrieval.go

[Core/project_retrieval.go](project_retrieval.go)

源码声明　`considerPassage`、`usePassage`、`probe`、`emptySearch`、`confirmEmpty`、`freshSurvey`

导入　`Core/projectcog` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_retrieval_test.go

[Core/project_retrieval_test.go](project_retrieval_test.go)

源码声明　`retrievalCorpus`、`TestProjectResearchFirstEvidence`、`TestProjectResearchConfigCandidates`、`TestProjectResearchConfigTrace`、`TestProjectResearchNegativeScope`、`TestProjectResearchRankPassagesOffline`、`TestProjectResearchRankedPages`、`TestProjectResearchBilingual`、`TestProjectResearchLongDocuments`、`TestProjectResearchLocalRanks`

导入　`Core/projectcog` 包

### project_review.go

[Core/project_review.go](project_review.go)

源码声明　`explicitPlanReviewKey`、`confirmedPlanReview`、`reviewStamp`、`pending`、`key`、`reviewOrigin`、`reviewTurn`、`planPacket`、`controlReview`、`runPlanReview`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_review_test.go

[Core/project_review_test.go](project_review_test.go)

源码声明　`TestProjectPlanReview`、`TestProjectPlanReviewReplayRejectsMismatchedRevisionOrBinding`

### project_search_receipt_test.go

[Core/project_search_receipt_test.go](project_search_receipt_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProjectSearchKeepsDigestPaginationAndLongUnicodeLine`、`BenchmarkProjectMatchDigest`

### project_survey.go

[Core/project_survey.go](project_survey.go)

源码声明　`surveyMaxSize`、`surveyFile`、`surveyEvidence`、`surveyIndex`、`surveySymbol`、`surveyImport`、`surveySensitive`、`surveyAllowed`、`surveySource`、`surveySizeLimit`、`openRoot`、`surveyOpen`、`surveyRead`、`advance`、`review`、`refreshSurveyFile`

导入　`Core/projectcog` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### project_tables.go

[Core/project_tables.go](project_tables.go)

源码声明　`cellVisitor`、`tableColumn`、`tableHeader`、`researchTable`、`sheetText`、`text`、`sheetRow`、`errSheet`、`researchWorkbook`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### prompt.go

[Core/prompt.go](prompt.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Layer`、`Empty`、`LayerIDs`、`layerSpec`、`PromptLayer`、`promptLayerFile`、`LoadPromptLayers`、`readLayerSet`、`DefaultPromptResourceDir`、`LoadPromptLayersWithDefaults`、`loadPromptLayers`、`AssemblePrompt`、`NormalizePrompt`、`ResolvePromptDir`、`DefaultPromptDir`、`PromptStatus` 等 19 项

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### prompt_locations.go

[Core/prompt_locations.go](prompt_locations.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`promptLocationCache`、`runtimePromptIndex`、`promptResourcePath`

导入　`Contracts/resources` 包、`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### prompt_locations_test.go

[Core/prompt_locations_test.go](prompt_locations_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestDefaultLayersResolveIndividuallyAndKeepEmptyOverrides`、`TestMappedPromptsUsePackageBytesAndPreserveLegacyOverrides`、`TestPackagedProgramPromptsResolve`

导入　`Agent/program` 包

### prompt_sections.go

[Core/prompt_sections.go](prompt_sections.go)

源码声明　`fixedEyraPrompt`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### prompt_sections_test.go

[Core/prompt_sections_test.go](prompt_sections_test.go)

源码声明　`TestEyraPromptSectionsOneGeneration`

### prompt_test.go

[Core/prompt_test.go](prompt_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestThreePromptCategoriesArchiveThinking`、`TestPromptDefaultsPreserveExplicitEmptyAndCustomFiles`

### provider.go

[Core/provider.go](provider.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`SnapshotActiveProfile`、`APIProfile`、`GenericAdapter`、`modelRoute`、`adapterStamp`、`ProviderIdentity`、`ModelName`

导入　`API/adapter` 包、`Contracts/protocol` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### provider_cache_chat_test.go

[Core/provider_cache_chat_test.go](provider_cache_chat_test.go)

源码声明　`TestSyncedOfficialModelConfigReachesRequests`、`TestOfficialGPTResponsesRoundTrip`、`TestCustomEndpointAndCacheIsolation`、`TestResponsesPromptCacheKeyAndToolPrefixStabilityAcrossModels`

导入　`API/transport` 包、`Contracts` 包

### provider_cache_live_test.go

[Core/provider_cache_live_test.go](provider_cache_live_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestLiveProviderCacheSequence`、`providerCacheTrace`、`stage`、`add`、`writeJSON`、`providerCacheTransport`、`RoundTrip`、`providerCacheBody`、`Read`

### provider_cache_retention_continuation_live_test.go

[Core/provider_cache_retention_continuation_live_test.go](provider_cache_retention_continuation_live_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestLiveProviderCacheRetentionContinuation`

导入　`API/codec` 包

### provider_cache_retention_live_test.go

[Core/provider_cache_retention_live_test.go](provider_cache_retention_live_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestLiveProviderCacheRetention`、`providerCacheRetentionTransport`、`RoundTrip`、`TestProviderCacheRetentionExactEndpoint`、`providerCacheRetentionGuardProbe`

### provider_google_empty_test.go

[Core/provider_google_empty_test.go](provider_google_empty_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestGoogleEmptyTextToolRoundTrip`、`TestGoogleLegacyEmptyTextReplayPreservesOpaqueParts`

### provider_http.go

[Core/provider_http.go](provider_http.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`WithProviderSession`、`WithProviderTurnState`、`OpenCode`、`OpenRouter`、`ChatReasoningField`、`NativeOutputLimit`、`providerHeaders`、`providerSessionIdentity`、`withPromptCacheKey`、`withChatPromptCacheKey`

导入　`API/request` 包、`API/transport` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### provider_images.go

[Core/provider_images.go](provider_images.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`requestImages`

导入　`API/request` 包、`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### provider_protocols_test.go

[Core/provider_protocols_test.go](provider_protocols_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`nativeTestSettings`、`nativeSSE`、`anthropicToolEvents`、`TestAnthropicToolStreamAndSignatureReplay`、`TestAnthropicRejectsTruncationAndInvalidTools`、`TestGoogleToolStreamAndThoughtSignature`、`TestNativeHTTPToolRoundTrip`、`TestOpenRouterReasoningReplayAndIsolation`、`TestNativeCredentialArchiveDropsOpaqueCopies`、`TestProviderHeadersStableSessionAndNoCrossOriginLeak`、`TestAnthropicRejectsInvalidBlockIdentity`、`TestNativeRuntimeManualStaysAtRequestTail`、`TestStreamNativeEmitsUsageOnRejectedGoogleAndAnthropicResponses`

导入　`API/codec` 包

### provider_request.go

[Core/provider_request.go](provider_request.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`parameterProfile`、`requestProfile`

导入　`API/catalog` 包、`API/parameters` 包、`API/request` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### redaction_json.go

[Core/redaction_json.go](redaction_json.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`redactSecretEncodings`

导入　`Contracts/privacy` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### redaction_json_test.go

[Core/redaction_json_test.go](redaction_json_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestTranscriptPayloadRedactsNestedEscapedCredentials`、`TestSettingsRedactionSecretsCoversLegacyAndProfileKeys`

### request_retry.go

[Core/request_retry.go](request_retry.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`RetryInfo`、`longThinkingCutoff`、`firstModelResponseTimeout`、`modelResponseTimeout`、`Error`、`Unwrap`、`LongThinkingError`、`markGeminiTransient`、`retryContextKey`、`retryOptions`、`WithResponseRetry`、`withResponseRetryCallbacks`、`withoutRequestRetry`、`retryAfter`、`transientRequestError`、`streamAttempt` 等 18 项

导入　`API/transport` 包、`Contracts/protocol` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### request_retry_accounting_test.go

[Core/request_retry_accounting_test.go](request_retry_accounting_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`retryAccountingFixture`、`writeRetryAccountingStream`、`readRetryAccountingLedger`、`TestBackgroundUsageRotatesSharedLedger`、`assertRetryAccountingUsage`、`TestRetryBackoffCancelAccountsOriginalAttemptOnce`、`TestRetryAccountingBudgetAndSaveFailureDoNotReplay`、`TestRetryAccountsEachActualAttemptAndKeepsUnknownCache`、`TestDeliveredStreamUsageSurvivesCancellationAndWorkerLoss`、`TestCancelledNextAttemptCannotBorrowPreviousUsage`、`TestModelWorkerDelayedRetryFramesDoNotReassignUsage`、`TestZeroOutputRetryDoesNotBillPhantomTokensOrExhaustBudget`、`TestPartialStreamRetryEstimatesOutputTokensInsteadOfRawBytes`、`TestAgentRequestLedgerSeparatesOutcomesTTFTAndUnknownUsage`、`readAllUsageLedgerRows`、`TestBackgroundModelCallsRecordTTFTAndNoPhantomUsage` 等 17 项

### request_retry_test.go

[Core/request_retry_test.go](request_retry_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fastRetryContext`、`TestAlphaResponseRetryDiscardsUncommittedToolsAndReusesRequest`、`TestChatUpstreamReadErrorRetriesWithoutCommittingPartialTool`、`TestEmptyStreamErrorRetriesBothProtocols`、`TestAlphaRetryBoundsAndRejections`、`TestAlphaRetryCancelAndBudgetGuard`、`TestAlphaRetryAfterParsesAndKeepsUpperBound`、`TestAlphaRetryAttemptTimeoutIsBounded`、`TestStreamFirstResponseIgnoresHeadersAndHeartbeats`、`TestStreamIdleTimeoutAfterEffectiveResponse`、`TestStartedStreamHeartbeatsExtendIdleTimeout`、`TestRetryStopsAfterLongThinkingWithoutCommittedResponse`

### response_tools_test.go

[Core/response_tools_test.go](response_tools_test.go)

源码声明　`offlineSearchWire`、`RoundTrip`、`TestToolSearchExplicitFallbacks`、`TestToolSearchRoundTrip`

### responses.go

[Core/responses.go](responses.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Protocol`、`ResponseReasoning`、`ResponsesRequest`、`rawJSON`、`searchEnabled`、`declaredTools`、`BuildResponsesRequest`、`responsesHTTP`、`CompleteResponses`、`responsesUsage`、`responsesErrorWithHTTPStatus`、`pingResponses`、`StreamResponses`

导入　`API/codec` 包、`API/request` 包、`API/transport` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### responses_activity_test.go

[Core/responses_activity_test.go](responses_activity_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestResponsesOpaqueReasoningActivityLifecycle`、`TestResponsesReasoningStartDoesNotResurrectLaterPhases`、`TestResponsesSummaryStartReplacesPriorRequestThought`、`TestEmptyReasoningPlaceholderDoesNotInventActivity`、`TestResponsesTerminalOnlyOpaqueItemDoesNotInventActivity`、`TestResponsesConsecutiveOpaqueItemsHaveIndependentLifetimes`、`TestReasoningActivityHonorsVisibilityAndGeneration`

导入　`API/codec` 包

### responses_live_order_test.go

[Core/responses_live_order_test.go](responses_live_order_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestResponsesNewReasoningReplacesEarlierLiveBody`、`TestResponsesLateReasoningPreservesCurrentBodyAndCompleteTranscript`、`TestResponsesNewBodyAfterReasoningStartsFreshLiveText`

导入　`API/codec` 包

### responses_test.go

[Core/responses_test.go](responses_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`responseFrame`、`responseCall`、`responseTextItem`、`terminalFrame`、`parseResponseFixture`、`responsesFailedMessage`、`responsesFailedFixture`、`assertResponsesFailedError`、`assertResponsesFailedUsage`、`TestResponsesFailedHTTPPathsMetadataAndNoRetry`、`TestResponsesFailedEnvelopePrefersProviderError`、`TestResponsesInterleavingAndDoneDeduplication`、`TestResponsesRejectCorruptOrUnfinishedTools`、`TestResponsesRetainTerminalUsageOnFailure`、`TestResponsesObservedFailureRetainsUsage`、`TestResponsesRequestReplayAndSnapshot` 等 26 项

导入　`API/codec` 包

### responsive_thoughts_test.go

[Core/responsive_thoughts_test.go](responsive_thoughts_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestResponsesReasoningDoneBeforeCompletion`、`TestResponsesToolItemImmediatelySignalsPreparation`

导入　`API/codec` 包

### role_media.go

[Core/role_media.go](role_media.go)

源码声明　`mediaOwner`、`mediaSelection`、`mediaDefaults`、`mediaContact`、`mediaCaller`、`resolve`、`mediaFor`、`roleImageDefaults`、`mediaImageChoice`、`boundImageChoice`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### role_media_test.go

[Core/role_media_test.go](role_media_test.go)

源码声明　`TestRoleMediaSources`、`TestRoleMediaArtistWithNoEyraDefault`、`TestRoleMediaVideoExplicitAndFollow`

### runtime_context.go

[Core/runtime_context.go](runtime_context.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`runtimeContextNames`、`runtimeContextUpdate`、`validate`、`runtimeContextRemoved`、`runtimeContextDelta`、`runtimeDelta`、`restorePortableScope`、`decodeRuntimeContext`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### runtime_context_test.go

[Core/runtime_context_test.go](runtime_context_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestRuntimeContextRegisteredProducers`、`TestRuntimeContextDeltaPersistsAndClearsWithoutReplacingHistory`、`TestPortableScopeOnProviderWire`、`TestRuntimeContextAtWireTailPreservesSubmittedPrefix`、`TestRuntimeContextRealExecutorOpenCloseResumeKeepsRequestPrefix`、`TestShellSituationUsesNativeObserverWithoutTimestampChurn`、`TestWorkspaceSituationConsumesProfileCenterAdvisory`、`TestSituationReceiptFollowsFinalModelRequestAndSession`

导入　`Agent/context/history` 包

### runtime_credential_test.go

[Core/runtime_credential_test.go](runtime_credential_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestShellDoesNotInheritRuntimeCredential`、`TestRuntimeCredentialBoundProfileOriginAndNeverSaved`

### runtime_hygiene.go

[Core/runtime_hygiene.go](runtime_hygiene.go)

源码声明　`runtimeHygieneGrace`、`runtimeHygieneResult`、`settingsObservedPattern`、`sweepRuntimeHygiene`、`sweepRuntimeHygieneAt`、`sweepStaleMatrixAPI`、`sweepOrphanRuntimeLocks`、`sweepStaleSettingsObserved`、`removeEmptyRuntimeLock`

导入　`Contracts/storage` 包、`Core/sessionservice` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### runtime_hygiene_test.go

[Core/runtime_hygiene_test.go](runtime_hygiene_test.go)

源码声明　`TestRuntimeHygieneActiveLockHelper`、`TestRuntimeHygieneReclaimsStaleAndProtectsActiveAndUserFiles`、`TestOSRuntimeLifecycleLeavesZeroOrphanLocks`

### runtime_prompt_edit_test.go

[Core/runtime_prompt_edit_test.go](runtime_prompt_edit_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestFixedTeamReadsEveryEditablePromptLayer`、`TestEditedRuntimePromptHasNoEmbeddedFallbackOrFormatArtifacts`

### runtime_resources.go

[Core/runtime_resources.go](runtime_resources.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ResourceRoot`、`readPromptResource`、`runtimePrompt`、`formatPromptText`、`jsonResourceCache`、`jsonResource`、`catalogResource`、`catalogResourceCache`、`currentCatalog`、`configResource`、`ReadRuntimeConfig`、`validatePromptResources`、`validateRuntimeResources`、`DataDir`、`UsePrivateProfile`、`ValidatePrivateProfile` 等 17 项

导入　`API/catalog` 包、`Contracts/storage` 包、`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### runtime_resources_night_test.go

[Core/runtime_resources_night_test.go](runtime_resources_night_test.go)

源码声明　`TestRuntimeConfigResourceIsolation`

### runtime_resources_test.go

[Core/runtime_resources_test.go](runtime_resources_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestRuntimeResourcesAndChildPromptReload`、`TestCompanionContractUsesEditableResourceRoot`、`TestLoadChildPromptConcurrentAtomicPublish`

### sera.go

[Core/sera.go](sera.go)

源码声明　`seraManual`、`ownPrompt`、`seraStockTools`、`seraEnabled`、`sera`、`settingsReceipt`

导入　`Agent/program` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### sera_adapters.go

[Core/sera_adapters.go](sera_adapters.go)

源码声明　`seraAdapter`

导入　`API/adapter` 包、`Core/extensionhost` 包、`Core/modules` 包、`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### sera_adapters_test.go

[Core/sera_adapters_test.go](sera_adapters_test.go)

源码声明　`TestSeraAdapterDiscoveryPreviewAndCAS`

### sera_development_test.go

[Core/sera_development_test.go](sera_development_test.go)

源码声明　`TestSeraSingleDeveloperUpgrade`

导入　`Agent/program` 包

### sera_test.go

[Core/sera_test.go](sera_test.go)

源码声明　`TestSeraPortableSettingsHost`、`TestSeraReplacesOnlyStockPrompts`、`TestSeraGrantIsScoped`

导入　`Core/platform` 包

### session.go

[Core/session.go](session.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`sessionIDPattern`、`SessionState`、`RestoredSession`、`SessionPath`、`ID`、`Lock`、`Close`、`RestoreSession`、`read`、`decodeArchiveMessage`、`readMessageAt`、`applyToolTurn`、`Start`

导入　`Contracts/context` 包、`Core/sessionservice` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### session_catalog_test.go

[Core/session_catalog_test.go](session_catalog_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestContextCatalogExternalChangeCannotBeOverwritten`、`TestContextCatalogSharedArchiveRejectsStartupAndReleasesLease`

### session_cold_test.go

[Core/session_cold_test.go](session_cold_test.go)

源码声明　`TestSessionArchiveMessagePreservesJSON`、`TestSessionArchiveLargeRecordsAndStreamBoundaries`、`BenchmarkHomeArchiveReplay`

导入　`Core/sessionservice` 包

### session_lock.go

[Core/session_lock.go](session_lock.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`sessionInUse`、`lockSession`

导入　`Core/sessionservice` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### session_model.go

[Core/session_model.go](session_model.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`SessionModelPath`、`ApplySessionModel`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### session_records_test.go

[Core/session_records_test.go](session_records_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkboxSessionSnapshotBindsRecordToDirectory`、`TestSessionDirectoryRejectsInvalidTreeBeforeRecoveryWrites`、`TestApplyToolTurnDuplicateAndPartialReceiptsNoPanicAndPreservesMutationFence`、`TestSessionArchiveStartClosesLockAndGCLeaseOnAppendFailure`

### session_test.go

[Core/session_test.go](session_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSessionRestoresOriginalCheckpointAndInterruptedReply`、`TestSessionLegacyTailRecoveryAndCorruption`、`TestSessionRestoresPACPacketCheckpoint`

### settings_api_adapter.go

[Core/settings_api_adapter.go](settings_api_adapter.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`apiAdapterCall`、`testBoundAPIAdapter`

导入　`API/adapter` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### settings_browser.go

[Core/settings_browser.go](settings_browser.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`blockedBrowserAgentActions`、`pathInsidePrivateRoot`、`hasPathControlChars`、`sameFileOrAncestor`、`browserPrivateRoots`、`validateBrowserUploadPath`、`validateBrowserCallArgs`、`SetBrowserBridge`、`browserSession`、`browserToolSession`、`callBrowser`、`postDesktop`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### settings_browser_test.go

[Core/settings_browser_test.go](settings_browser_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestBrowserWorkspaceIdentityBeforeFirstTurn`、`TestEmbeddedBrowserRoutingAndCancellation`、`TestEmbeddedBrowserRegistrationRejectsNonlocalEndpoints`

### settings_memory.go

[Core/settings_memory.go](settings_memory.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`callMemory`、`existingMemoryProjects`、`memoryStoreLocked`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### settings_memory_test.go

[Core/settings_memory_test.go](settings_memory_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMemoryLookupHonorsDisabledService`、`TestMemoryServicePreservesUnmigratedLegacyDatabase`

### settings_other.go

[Core/settings_other.go](settings_other.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`hideSettingsProcess`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### settings_profile_image.go

[Core/settings_profile_image.go](settings_profile_image.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`isUNCOrDevicePath`、`checkOrdinaryLocalAncestors`、`samePathCaseAware`、`relCaseAware`、`profileImagePatch`、`profileImage`

导入　`Contracts/storage` 包、`Tool/base/official/view_image` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### settings_profile_image_test.go

[Core/settings_profile_image_test.go](settings_profile_image_test.go)

源码声明　`makeTestPNG`、`TestProfileImagePatchDownscalesAndNestsRoleAvatar`、`TestProfileImagePatchRejectsInvalidArgsOversizedAndExtremeDimensions`

### settings_service.go

[Core/settings_service.go](settings_service.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`SettingsService`、`SetCommunityBridge`、`Community`、`callCommunity`、`NewSettingsService`、`admitProfile`、`address`、`settingsStartWaitError`、`startAddress`、`drainSettingsProcess`、`waitSettingsProcess`、`Close`、`closeResult`、`Call`、`CallTool`、`callMethod` 等 20 项

导入　`Contracts/storage` 包、`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### settings_service_shutdown_test.go

[Core/settings_service_shutdown_test.go](settings_service_shutdown_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`settingsShutdownFixture`、`trace`、`mode`、`record`、`TestSettingsServiceOwnedShutdown`、`TestSettingsProcessDelayedWaitReceipt`、`TestSettingsServiceExternalShutdownKeepsServer`、`TestSettingsServiceCancelledStartDoesNotRacePipeAndWait`

导入　`Core/platform` 包

### settings_service_shutdown_windows_test.go

[Core/settings_service_shutdown_windows_test.go](settings_service_shutdown_windows_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSettingsServiceNativeShutdown`

导入　`Core/platform` 包

### settings_service_test.go

[Core/settings_service_test.go](settings_service_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSettingsServicePersistentProbeConfigure`

### settings_update_bridge_test.go

[Core/settings_update_bridge_test.go](settings_update_bridge_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestUpdateBridgeUsesTrustedRouteOnly`、`TestRetiredFeedbackCannotReachAnyNetworkRoute`

### settings_windows.go

[Core/settings_windows.go](settings_windows.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`hideSettingsProcess`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### settings_workspace.go

[Core/settings_workspace.go](settings_workspace.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceSettings`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### settings_workspace_test.go

[Core/settings_workspace_test.go](settings_workspace_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceSettingsUsesExistingThemeWithCASValidationAndRecovery`

### shell.go

[Core/shell.go](shell.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ShellCommand`、`ShellInput`、`ShellRead`、`ShellError`、`ShellResult`、`Pending`、`shellFailure`、`shellJob`、`ShellManager`、`shellMetaFileLimit`、`isAllowedShellBinary`、`isTrustedShellLocation`、`isShellOnSystemPath`、`readBoundedShellFile`、`NewShellManager`、`Environment` 等 48 项

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包、`Core/platform` 包、`Core/tools` 包、`Tool/base/official/terminal/contract` 包、`Tool/base/official/terminal` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### shell_output.go

[Core/shell_output.go](shell_output.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`CleanShellText`、`Write`、`boundedShellText`、`readShellRange`、`restoreShellOutput`、`completeShellPrefix`、`completeShellSuffix`、`snapshot`、`populateShellOutcome`、`read`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### shell_recovery104_test.go

[Core/shell_recovery104_test.go](shell_recovery104_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`shell104Poll`、`shell104Command`、`shell104Payload`、`TestShell104Helper`、`shell104WriteRecord`、`shell104AssertPages`、`TestShell104RecoverExistingLog`、`TestShell104RecoveryLogBoundaries`、`TestShell104ActualHostCrashLogRecovery`

### shell_runtime.go

[Core/shell_runtime.go](shell_runtime.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`bundledShellToolDir`、`shellToolDirBeside`、`bundledShellToolsNotice`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### shell_test.go

[Core/shell_test.go](shell_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`BenchmarkShellSearchSnapshots`、`TestShellHelper`、`TestShellWaitTimeoutGuidancePreservesExecution`、`shellTestManager`、`shellTestCommand`、`shellDone`、`TestShellRealExitEncodingAndStreams`、`TestShellWindowsPythonPreservesUnicodeOutput`、`TestShellOutputBudgetAndReadWithoutRerun`、`TestShellSummaryPreservesUTF8AndExactOmittedOffsets`、`TestShellYieldInputTimeoutAndCancellation`、`TestShellCallReplayAndInterruptedRecovery`、`TestShellCatastrophicBoundary`、`TestShellOutputControlSequencesAndQuota`、`TestShellInteractiveTerminalAndIndependentCancel`、`TestShellTTYJSONCarriageReturnAndLiteralEscape` 等 26 项

导入　`Core/tools` 包

### shell_tools.go

[Core/shell_tools.go](shell_tools.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`timeSinceMS`、`ShellToolDefinitions`、`legacyShellToolDefinitions`、`IsShellTool`

导入　`Tool/base/official/terminal` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### shell_tty_encoding_windows_test.go

[Core/shell_tty_encoding_windows_test.go](shell_tty_encoding_windows_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestShellTTYPowerShellReadsChineseInput`

### shell_unwrap.go

[Core/shell_unwrap.go](shell_unwrap.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`unwrapSelfShell`、`leadingWord`、`quotedScript`、`backtickEscape`

导入　`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### shell_unwrap_test.go

[Core/shell_unwrap_test.go](shell_unwrap_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestUnwrapSelfShell`、`TestExecuteUnwrapsRedundantPowerShell`、`TestBackgroundCommandUsesPipesUnlessTTYRequested`

导入　`Core/platform` 包

### software_api.go

[Core/software_api.go](software_api.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`softwareAPICall`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### software_api_test.go

[Core/software_api_test.go](software_api_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestToolboxRejectsMalformedNestedArgumentsBeforeDispatch`、`TestSoftwareAPIDesktopScopeAndStableInvocation`、`TestSoftwareAPISettingsDelegatesSameWorkspaceVersionAndRecovery`、`TestSoftwareAPIFailedHostReceiptRetainsCodeAndDoesNotBecomeSuccess`、`TestSoftwareAPIUpdatesUsesExistingServiceWithoutCloudCapability`、`TestSoftwareAPIProgramPermissionCannotBeBypassedByJSONEscapes`

### stage101_runtime_test.go

[Core/stage101_runtime_test.go](stage101_runtime_test.go)

源码声明　`TestSettingsRedactionSecretsSkipsTrivialPlaceholders`、`TestClassifyAgentFailureRedactsProviderTokensAndUserinfo`、`TestSessionArchiveLockAndCloseAreRaceSafe`、`TestSessionArchiveAppendUsesOExclAndRejectsSymlink`、`TestDoStreamEnforcesFirstResponseIdleTimeout`、`TestContextDirectoryHashKeyNormalizesWindowsCase`

导入　`Core/sessionservice` 包

### stage111_core_test.go

[Core/stage111_core_test.go](stage111_core_test.go)

源码声明　`TestStage111CommunityDirectCallRequiresConfirmedForMutations`、`TestStage111RelCaseAwareUnicodeCaseFoldingNoPanic`、`TestStage111HistoryAndSubconsciousCompleteSecretRedaction`、`TestStage111TerminalReadShortFileNoSlicePanic`、`TestStage111OrchestrationAdvanceCursorNoRaceErrorOrFDLeak`、`TestStage111MatrixQuoteSmartQuotesAndNoMutation`、`TestStage111ExecutePlanToolsDoesNotOverwritePlanDocOnPersistFailure`、`TestStage111ResearchExcerptHandlesRuneExpandingUnicode`、`TestStage111WaitTeamBoundaryNilJobDoesNotPanic`

导入　`Contracts/privacy` 包

### stage114_core_security_test.go

[Core/stage114_core_security_test.go](stage114_core_security_test.go)

源码声明　`TestStage114PackageWorkflowRejectsDisabledDeletingAndCancellingAgent`、`TestStage114ShellEnvCaseCollisionAndUppercaseEXEShellClassification`、`TestStage114DecodeContactAvatarBoundsFormatAndBody`、`TestStage114AttachmentLockAndRemoveEmptyRuntimeLock`

导入　`Agent/contract` 包、`Core/platform` 包、`Core/sessionservice` 包

### stage117_groups_test.go

[Core/stage117_groups_test.go](stage117_groups_test.go)

源码声明　`TestStage117GroupToolIdempotencyAndSecretRedaction`

### stage126_coding_project_test.go

[Core/stage126_coding_project_test.go](stage126_coding_project_test.go)

源码声明　`TestStage126ValidContactWorkdirRejectsUnsafeAndRelativePaths`、`TestStage126CodingProjectBoundsPathLengthAndDraftsMap`

### stage131_shell_hardening_test.go

[Core/stage131_shell_hardening_test.go](stage131_shell_hardening_test.go)

源码声明　`TestStage131ShellRejectsUnsafeWorkdirAndNonShellBinaries`、`TestStage131ShellSnapshotPreservesSplitMultibyteUTF8`、`TestStage131UnsafePathsInShellFilesAndProfileImage`、`TestStage131DrainModelWorkerProcessCleanDrain`

### stage134_runtime_window_test.go

[Core/stage134_runtime_window_test.go](stage134_runtime_window_test.go)

源码声明　`TestStage134AcceptMatrixWindowBridgeResistsPreAuthSlowloris`

### stage140_core_hardening_test.go

[Core/stage140_core_hardening_test.go](stage140_core_hardening_test.go)

源码声明　`TestStage140WorkspaceStreamPartsAndCorrectionBounded`、`TestStage140ConversationHistoryRejectsFoldedKeys`、`TestStage140ProgramAndWorkflowAuthRejectDeletedInactiveAndStaleGen`、`TestStage140ConversationResultRedactsLocalPathAndBlocksOversize`、`TestStage140SettingsServiceValidatesBrowserWithoutEmbeddedBridge`、`TestStage140DeleteContactSessionDoesNotHoldContactsMuAcrossWait`、`TestStage140GroupSettleClearsAwaitWhenDownstreamDispatchFails`

导入　`Agent/contract` 包、`Contracts/protocol` 包

### stage95_security_test.go

[Core/stage95_security_test.go](stage95_security_test.go)

源码声明　`TestStage95ProfileImageAndImageGenRejectUNCAndSymlink`、`TestStage95BrowserCallBlocksPrivilegedActionsAndPrivateUploads`、`TestStage95CaseAwarePathHelpers`、`TestStage95OrchestrationClosesLogFDWhenTerminalAndDrained`

### stage97_durability_test.go

[Core/stage97_durability_test.go](stage97_durability_test.go)

源码声明　`TestStage97IrisPreviewUsesPrivateDirAndCleansUp`、`TestStage97WorkspaceMapLockRecoversStaleAndBlocksLive`

### strict_json.go

[Core/strict_json.go](strict_json.go)

源码声明　`decodeStrictJSONObject`、`strictCanonicalString`、`strictCanonicalBool`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### strict_json_test.go

[Core/strict_json_test.go](strict_json_test.go)

源码声明　`TestStrictJSONBlocksCaseFoldedPolicyBypasses`、`TestStrictJSONBlocksSoftwareAPICapabilityBypass`、`TestStrictJSONBlocksHostPluginConsentBypass`、`TestStrictJSONBlocksCoreLinkPermittedCallBypass`、`TestSensitiveSubprocessEnvStripsInternalBridgesAndOwnerSecrets`

### subconscious_presentation_test.go

[Core/subconscious_presentation_test.go](subconscious_presentation_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestRetiredSubconsciousSnapshotKeepsReadCompatibility`

### team_async_test.go

[Core/team_async_test.go](team_async_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`waitTrue`、`plannedContext`、`TestTeamDispatchReturnsAtOnceAndNotifies`、`TestTeamWaitYieldsToUserMessage`、`TestDeleteConversationSession`、`TestDeleteConversationCleanupFailureSurvivesRestart`、`TestEyraIndependentSessions`、`TestDeleteConversationWaitsForFinalization`

### team_roles.go

[Core/team_roles.go](team_roles.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`teamRoleNames`、`teamHost`、`homeTeamRetired`、`retireFixedExecution`、`primaryDesktopWorkTools`、`teamPermissions`、`teamGrantableToolbox`、`grantTeamToolbox`、`teamRoleTools`、`collaborationReady`、`teamRoleOn`、`teamReadinessNow`、`teamReadiness`、`teamReadyCache`、`collaborationReadiness`、`rolePoolProfile` 等 33 项

导入　`Agent/official` 包、`Agent/program` 包、`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### team_roles_test.go

[Core/team_roles_test.go](team_roles_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`setTeamProfiles`、`TestTeamReadyWithoutRoleModels`、`TestTeamRoleToolLists`、`TestTeamToolboxOnlyByDispatchGrant`、`TestTeamRoleSwitches`、`TestRuntimeSystemKeepsPrefixStable`、`TestTeamRoleModelsComeFromSettings`、`TestTeamDispatchRequiresPlan`、`TestTeamVisionRequestCarriesOwnIdentity`、`TestToolboxRoutedPublishingNeedsConsent`、`TestPromptCacheKeyPerRole`、`TestPromptCachePartitionSurvivesHomeExecutorReopen`、`TestTeamRoleTerminalsReadable`、`TestChatToolsToleratesGatewayGeminiShapes`

导入　`API/codec` 包

### team_talk.go

[Core/team_talk.go](team_talk.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`internalTeamNotification`、`teamTalkLimit`、`talkBriefLimit`、`briefText`、`defaultBrief`、`resultBrief`、`talk`、`talkResult`、`talkResultLocked`、`awaitTeamResult`、`settleTeamAwait`、`deliverTeamResultsLocked`、`appendTalkLocked`、`teamTalkLocked`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### terminal_tool.go

[Core/terminal_tool.go](terminal_tool.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TerminalToolDefinition`、`canonicalTerminalCall`

导入　`Tool/base/official/terminal` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### terminal_tool_test.go

[Core/terminal_tool_test.go](terminal_tool_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`terminalCall`、`TestUnifiedTerminalLifecycleUsesOneOwnedProcessAndLog`、`TestUnifiedTerminalStopAndPermissions`、`TestTerminalDescriptionPreservesOwnedProcessAndStrictArguments`、`TestShellOnlyStageExposesOnlyShellToolWithGenerousBudget`、`TestOfficialTerminalPackageAutoUpgradesFromOldDigest`

### tool_contracts.go

[Core/tool_contracts.go](tool_contracts.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`PatchRequest`、`PatchError`、`PatchLine`、`PatchHunk`、`PatchFile`、`PatchResult`、`CustomTool`

导入　`Tool/base/official/apply_patch/contract` 包、`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### tool_doom_loop_test.go

[Core/tool_doom_loop_test.go](tool_doom_loop_test.go)

源码声明　`TestToolDoomTrackerCircuitBreaksIdenticalFailuresAndResetsOnProgress`、`TestCopyRecordDeepCloneIsolatesAllNestedReferencesAndMatchesJSON`、`BenchmarkCopyRecord`

导入　`Agent/contract` 包

### tool_execution.go

[Core/tool_execution.go](tool_execution.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ToolIntent`、`ToolArgumentHash`、`toolStartedObserverKey`、`toolInvocationKey`、`WithToolStartedObserver`、`ExecuteToolTurn`、`parallelToolBatchEnd`、`interruptedToolTurn`

导入　`Tool/base/official/apply_patch` 包、`Tool/base/official/center` 包、`Tool/base/official/fs` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### tool_factory_lifecycle_test.go

[Core/tool_factory_lifecycle_test.go](tool_factory_lifecycle_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCustomToolLifecycleThroughToolbox`、`TestToolFactoryRemoveEnforcesCallerPermissionsAndRegisterVerifiesExistingIntegrity`

### tool_official.go

[Core/tool_official.go](tool_official.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`officialToolAdmissionKey`、`officialToolConfigKey`、`officialToolUnavailableError`、`Error`、`officialToolStore`、`officialToolEnabled`、`withOfficialToolAdmission`、`officialToolContinuation`、`admitOfficialToolCall`、`officialToolVisible`

导入　`Core/extensionhost` 包、`Core/modules` 包、`Core/platform` 包、`Tool/base/official/terminal` 包、`Tool` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### tool_official_failure_test.go

[Core/tool_official_failure_test.go](tool_official_failure_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOfficialToolUnavailableHasLocalFailureClassification`

### tool_official_test.go

[Core/tool_official_test.go](tool_official_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOfficialToolDisableBlocksAliasesButKeepsOwnedContinuation`、`TestOfficialToolWorkflowRefreshesInheritedAdmissionBeforeNextStep`、`TestOfficialToolDisablePreservesReceiptReplayAndRejectsNewPlan`、`TestOfficialToolDisableBlocksNestedPatchWithoutTouchingFile`、`TestOfficialToolConfiguredShellGatesDirectPatchWithoutManagerContext`

导入　`Core/modules` 包

### tool_package_preview.go

[Core/tool_package_preview.go](tool_package_preview.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`continuePackagePreview`、`boundedPackagePreview`、`boundedWorkflowPreview`、`packageValuePreview`

导入　`Tool/contract` 包、`Tool/workbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### tool_packages.go

[Core/tool_packages.go](tool_packages.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`toolPackages`、`versionedTool`、`versionedToolPermitted`、`packageToolCatalogue`、`waitSchemaLatchKey`、`packageWaitAvailable`

导入　`Contracts/protocol` 包、`Core/extensionhost` 包、`Core/modules` 包、`Core/platform` 包、`Tool/contract` 包、`Tool/workbox` 包、`Tool` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### tool_packages_test.go

[Core/tool_packages_test.go](tool_packages_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`toolSample`、`packageMutation`、`toolPackageCall`、`awaitPackage`、`TestToolPackagesLifecyclePermissionsAndRealExecution`、`TestToolPackageNestedGrantAndDurableReplay`、`TestToolPackageRunningCancellationAndActivityContinuation`、`TestToolPackageDefaultRoleAndAssignedMemberUseOwnedWait`、`TestToolPackagePreviewBoundAndRepeatedContinuation`、`TestToolPackageFinalPageClearsPendingOutput`

导入　`Core/modules` 包

### tool_parallel_test.go

[Core/tool_parallel_test.go](tool_parallel_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`parallelFixture`、`TestToolTurnReallyRunsConcurrentAndKeepsPairing`、`TestParallelPersistenceFailureDoesNotDispatchNextBatch`、`TestParallelBoundariesProtectStateAndSessionIO`、`TestCancelledMixedTurnPreservesPlanAndDoesNotReplayEffects`、`TestParallelTurnKeepsActualSessionInputAndReadsOrdered`、`blockedShellInput`、`Wait`、`Write`、`Stop`、`Close`、`TestShellCancellationUnblocksFullStdin`、`TestIndependentToolsRefillVacantSlotBeforeSlowPeerEnds`、`TestMixedTurnRecoveryKeepsShellAndPlanPositions`

### tool_permissions.go

[Core/tool_permissions.go](tool_permissions.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`toolPermissionsKey`、`liveToolPermissionKey`、`toolDefinitionRoleKey`、`projectOnDemand`、`WithToolPermissions`、`toolAllowed`、`permittedCall`、`CodingToolDefinitions`、`FilterToolDefinitions`

导入　`Agent/program` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/center` 包、`Tool/base/official/fs` 包、`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### tool_plan_cancel_test.go

[Core/tool_plan_cancel_test.go](tool_plan_cancel_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPlanOnlyCancelledTurnKeepsStateAndDurableReceipt`

### tool_receipt_read.go

[Core/tool_receipt_read.go](tool_receipt_read.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`toolReceiptRequest`、`toolReceiptSource`、`receiptUnavailable`、`receiptChanged`、`validReceiptCall`、`validReceiptPage`、`initReceiptIndex`、`bindReceiptIdentity`、`receiptOutputRef`、`resolveReceiptIdentity`、`receiptCellSources`、`indexReceiptSources`、`receiptText`、`receiptPage`、`historyChunk`、`workspaceReceiptView` 等 20 项

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### tool_receipt_read_test.go

[Core/tool_receipt_read_test.go](tool_receipt_read_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestToolReceiptMemoryRedactionSizesMatchPagedPublicBytes`、`receiptAppend`、`receiptMeta`、`receiptIntent`、`receiptIndexed`、`receiptMap`、`TestToolReceiptUTF8IndependentPagesAndFixedSHA`、`TestToolReceiptVersionChangeDoesNotReturnMixedBody`、`TestProgramToolReceiptsKeepOriginalsOutOfPublicViews`、`TestToolReceiptPartialTailRemainsPendingUntilComplete`、`TestToolReceiptOriginalIdentitySurvivesLateOutputAndRejectsCollisions`、`TestToolReceiptNestedNeedsRealParentAndKeepsOriginalGeneration`、`TestToolReceiptMissingOrForeignMetaCannotClaimCurrentIdentity`

### tool_workflow_preview_test.go

[Core/tool_workflow_preview_test.go](tool_workflow_preview_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestLargeWorkflowPreviewRetainsStepsAndNamedOutputs`、`TestWorkflowPreviewBoundsAllAdmittedStepsAndOutputs`、`TestContinuePackagePreviewNullDataNoPanicAndBoundedNonExecPayload`

### toolbox.go

[Core/toolbox.go](toolbox.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ToolboxCatalog`、`toolboxManual`、`ToolboxDefinition`、`ToolboxState`、`Clone`、`Details`、`details`、`ToolboxResult`、`Execute`、`imageReceiptSummary`、`failWithData`、`toolboxDescription`、`toolboxDescribe`、`toolboxContextKey`、`toolboxExecution`、`WithToolbox` 等 18 项

导入　`Tool/contract` 包、`Tool/runtime` 包、`Tool/toolbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### toolbox_credentials.go

[Core/toolbox_credentials.go](toolbox_credentials.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`foldedStringMatch`、`isCredentialArgKey`、`archiveToolCall`、`archiveToolMessage`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### toolbox_discovery.go

[Core/toolbox_discovery.go](toolbox_discovery.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`toolboxDiscoveryEntry`、`toolboxDirectEntry`、`toolboxContextEnabled`、`toolboxDiscoveryHost`、`centerContactManager`、`toolboxBuiltinVisible`、`toolboxDiscovery`、`text`、`toolboxPublicRows`、`toolboxDiscoveryText`、`toolboxDiscoveryIndex`、`eyraToolboxCatalogue`、`toolboxContextDefinition`、`toolboxOpenedDescription`

导入　`Tool/toolbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### toolbox_discovery_test.go

[Core/toolbox_discovery_test.go](toolbox_discovery_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`discoveryQueryCall`、`discoveryQueryFixture`、`TestToolboxDiscoveryOpenQuerySameResponseAndReplay`、`TestToolboxDiscoveryFailedBoundaryDoesNotDispatchQuery`、`TestToolboxDiscoveryUsesActualCallerPermissions`、`TestToolboxDiscoveryKeepsHiddenStageAndCLIHidden`、`TestToolboxDiscoveryDisabledImagesRetainBatchQueries`、`TestToolboxDiscoveryPreservesInputAndWriteGuards`、`TestToolboxDiscoveryKeepsManualOverridesOutOfReceipts`、`TestToolboxDiscoveryMetadataIsIndependentAndBounded`、`TestToolboxDiscoveryDoesNotRepeatSchemasInSystemCatalogue`

导入　`Tool/toolbox` 包

### toolbox_image.go

[Core/toolbox_image.go](toolbox_image.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ImageGenManual`、`newImageGenerator`、`imageGenChoice`、`imageGenSetupHint`、`readImageGenKeys`、`resolveImageGenChoice`、`resolveImageGenSettings`、`imageGenFactory`

导入　`API/images` 包、`Contracts/protocol` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包、`Tool/toolbox/official/imagegen` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### toolbox_image_test.go

[Core/toolbox_image_test.go](toolbox_image_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`imageGenTestPNG`、`imageGenTestConfig`、`TestImageGenRefusesWithoutDefault`、`TestImageGenUsesDefaultOrAnyAvailablePoolModel`、`TestImageGenSavesGeneratedImages`、`TestImageToolPreparedReceiptDoesNotClaimOutput`

### toolbox_interaction_test.go

[Core/toolbox_interaction_test.go](toolbox_interaction_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestInteractionToolboxRoutesAndPreservesFailure`

### toolbox_stage_selection_test.go

[Core/toolbox_stage_selection_test.go](toolbox_stage_selection_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSelectiveToolboxCatalogueAndStaleRestoration`、`TestDesktopSettingsToolIsDiscoverableAndDispatchable`

### toolbox_system_test.go

[Core/toolbox_system_test.go](toolbox_system_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`systemCall`、`TestSystemToolboxKeepsDomainGrantsAndRestore`、`TestSystemToolboxCredentialArchiveAndIdentity`、`TestArchiveToolCallRedactsCaseInsensitiveKeys`、`TestProgramToolboxKeepsIndependentGrantsAndLegacyManuals`、`TestSystemToolboxDiscoverySavings`

导入　`Tool/toolbox` 包

### toolbox_test.go

[Core/toolbox_test.go](toolbox_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`toolboxCall`、`TestToolboxCredentialArchivePreservesReceiptsWithoutRawKey`、`TestToolboxTransactionalLifecycleAndRecovery`、`TestProviderSwitchDoesNotLeakRawReasoning`、`TestChatToolStreamCompleteAndInterrupted`、`TestChatToolStreamGatewayFraming`

导入　`API/codec` 包

### tools.go

[Core/tools.go](tools.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`schemaObject`、`schemaString`、`schemaStrings`、`schemaEnum`、`PlanToolDefinition`、`ToolReceipt`、`PlanEngine`、`ToolTurn`、`PlanToolResult`、`Clone`、`apply`、`applyContext`、`syncPlanDocIfNeeded`、`applyContextOptions`、`ExecutePlanTools`、`executePlanTools` 等 18 项

导入　`Contracts/protocol` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/update_plan` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### types.go

[Core/types.go](types.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`DefaultBaseURL`、`ModelMeta`、`Models`、`LegacyModelAliases`、`LookupModel`、`ModelIDs`、`IsLegacyModel`、`Settings`、`Defaults`、`EffectiveSystemPrompt`、`SetLoadedPrompt`、`UsePrompt`、`LoadedPrompt`、`HasPrompt`、`UsingExternalPrompt`、`CollaborationOn` 等 48 项

导入　`API/parameters` 包、`API/transport` 包、`Contracts/protocol` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### types_test.go

[Core/types_test.go](types_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestDefaultsValidate`、`TestValidateRejectsOutOfRange`、`TestSanitizeSelfHeals`、`TestEffectiveMaxTokens`、`TestNormalizedEffort`、`TestSanitizeKeepsEveryValidEffort`、`TestValidEffortRejectsUnknown`、`TestWarningsMatchOfficialSemantics`、`TestMaskKeyNeverLeaks`、`TestSaveLoadRoundTrip`、`TestLoadMissingFileReturnsDefaults`、`TestLoadCorruptFileReportsError`、`TestEnvironmentOverride`、`TestCloneIsDeep`、`TestLegacyModelNameGivesActionableError`、`TestModelsHaveUniqueIDs` 等 28 项

### usage_presence_test.go

[Core/usage_presence_test.go](usage_presence_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestUsagePresenceSurvivesWorkerJSONRoundtrip`、`TestUsageUnknownCacheNeverEntersHitRateDenominator`、`TestUsageCacheWirePreservesEachFieldIndependently`、`TestResponsesAndNativeUsagePresence`

导入　`API/codec` 包

### user_connections_test.go

[Core/user_connections_test.go](user_connections_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSettingsPreserveHumanConnectionsAndLogin`

### userdata_migration_test.go

[Core/userdata_migration_test.go](userdata_migration_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMigrationPreservesCLIOnlyProjectMemory`、`TestMigrationRestoresManagedConversationWhenWorkdirMoves`、`TestMigrationActualArchiveAttachmentsAndNodeGalleryWithoutSource`

导入　`Contracts/storage` 包、`Core/userdata` 包

### userdata_profile_test.go

[Core/userdata_profile_test.go](userdata_profile_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestUserDataServicesUseDeclaredRoot`、`TestUserDataIncompleteProfileRejectsEveryAdmissionBeforeEffects`、`TestUserDataPromptDefaultsAndOverridesRemainSeparate`

导入　`Contracts/storage` 包、`Core/userdata` 包

### userdata_sessions_test.go

[Core/userdata_sessions_test.go](userdata_sessions_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMigrationRestoresSessionOwnersWithoutReplaying`

导入　`Core/userdata` 包、`Tool/workbox` 包

### video_tasks.go

[Core/video_tasks.go](video_tasks.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`VideoGenManual`、`videoArgs`、`videoRecord`、`videoResult`、`videoListPage`、`videoScope`、`defaultVideoProfile`、`videoChoice`、`resolveVideoChoice`、`videoClientFactory`、`saveVideoRecord`、`readVideoRecord`、`videoSummary`、`applyVideoTask`、`runVideoGen`、`inspectVideoFile` 等 18 项

导入　`API/catalog` 包、`API/videos` 包、`Contracts/protocol` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包、`Tool/toolbox/official/videogen` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### video_tasks_test.go

[Core/video_tasks_test.go](video_tasks_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`videoTestTransport`、`RoundTrip`、`videoTestFixture`、`videoTestResponse`、`videoTestMedia`、`TestVideoTaskDurableLifecycleDoesNotRechargeOnPollFailureOrReopen`、`TestVideoTaskUnknownSubmissionRecoveryAndPinnedConnection`、`TestVideoTaskToolboxDispatchCancellationAndPackageDisable`、`TestVideoListToolReceiptsCountOnlySavedTasks`、`TestVideoDefaultSelectionAndExistingRequestBinding`、`TestVideoTaskCleansPartialOnCorruptDownloadAndRejectsOversizedRecovery`、`TestVideoTaskWriteSnapshotUnderConcurrentOpenReader`

导入　`API/videos` 包、`Core/internal/privatefile` 包

### vision_team_test.go

[Core/vision_team_test.go](vision_team_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestLegacyExecutionSettlesOnlyWhenTeamClosed`、`TestCotaTakesScopedWorkWithBriefs`

### wave102_core_hardening_test.go

[Core/wave102_core_hardening_test.go](wave102_core_hardening_test.go)

源码声明　`TestWave102SettingsServiceCallMethodStatusOverflowAndURL`、`TestWave102SnapshotRedactionDraftsCookiesEnvAndBoundedCache`、`TestWave102ToolboxImageBaseURLMismatchDoesNotPollute`、`TestWave102SettingsMemoryRejectsNonRegularSidecar`

### wave106_core_media_cred_test.go

[Core/wave106_core_media_cred_test.go](wave106_core_media_cred_test.go)

源码声明　`TestWave106ProfileImageRejectsNTDeviceControlDotDotAndDuplicateKeys`、`TestWave106ToolboxCredentialsRedactsTokensSecretsCookiesAndNestedMaps`、`TestWave106CleanContactAvatarRotationRejectsDuplicateKeys`

### wave113_core_runtime_test.go

[Core/wave113_core_runtime_test.go](wave113_core_runtime_test.go)

源码声明　`TestWave113ControlRegistrationRejectsUNCNTAndOversizedLocator`、`TestWave113BuiltinProfileIgnoresNonRegularAndLoadsCleanSnapshot`、`TestWave113LoadConversationPromptRejectsNonRegularAndPersistsCleanly`、`TestWave113CanvasClipboardRejectsUnsafePathBeforeOS`

### wave119_canvas_group_test.go

[Core/wave119_canvas_group_test.go](wave119_canvas_group_test.go)

源码声明　`createWave119RedirectedDir`、`makeWave119TinyJPEG`、`TestWave119DrawingRegistrationRejectsRedirectedDirAndOversizedFile`、`TestWave119IrisDecisionValueLimitTrailingAndPreviewDir`、`TestWave119GroupAndLinkRejectRedirectedGroupDir`、`TestWave119GroupIndexInvalidatesOnReplacedLogAndBoundsCache`

### wave121_browser_account_test.go

[Core/wave121_browser_account_test.go](wave121_browser_account_test.go)

源码声明　`TestWave121ValidateBrowserCallArgsBlocksAieyraAccountProfile`

### wave124_core_runtime_test.go

[Core/wave124_core_runtime_test.go](wave124_core_runtime_test.go)

源码声明　`TestWave124ShellRejectsRelativeAndUntrustedPathShellBinary`、`TestWave124WorkspaceMapLockSerializesWithoutUnlinkRaceAndRejectsRedirectedDir`、`TestWave124MatrixComputerReaperStopsWhenClosed`、`TestWave124OpsReadAndSummaryRejectRedirectedDirectory`

### wave77_browser_profile_race_test.go

[Core/wave77_browser_profile_race_test.go](wave77_browser_profile_race_test.go)

源码声明　`TestWave77ValidateBrowserUploadPathBlocksHardlinkControlCharsAndPrivateRoots`

### wave78_durability_concurrency_test.go

[Core/wave78_durability_concurrency_test.go](wave78_durability_concurrency_test.go)

源码声明　`TestWave78WorkboxStoreLockRejectsRedirectedLockAndDirectory`、`TestWave78MatrixRecoverRunnerRejectsOversizedOrNonRegularJournal`、`TestWave78VideoDownloadPreservesSentinelAtPredictablePartial`

### wave82_groups_test.go

[Core/wave82_groups_test.go](wave82_groups_test.go)

源码声明　`TestWave82GroupViewBoundsAfterPageAndAppendRejectsNonRegularLog`

### wave87_workspace_test.go

[Core/wave87_workspace_test.go](wave87_workspace_test.go)

源码声明　`TestWave87ArtifactPathBlocksPrivateStateDotfilesAndSymlinks`、`TestWave87ReopenReceiptBoundsSizeAndRejectsNonRegularTargets`

### wave91_core_security_test.go

[Core/wave91_core_security_test.go](wave91_core_security_test.go)

源码声明　`TestWave91ModelDiagnosticRejectsGoogleMapMergeAndChatDualLimits`、`TestWave91OpsPublishConcurrentAndPersistNoPreCommitMutation`、`TestWave91WorkspaceProjectMemoryAndGlobChars`、`TestWave91MatrixControlRejectsSameSiteContentEncodingAndRedactsJSONEscapedSecrets`、`TestWave91ImageBatchesRejectsUNCAndSymlinkDest`

导入　`API/adapter` 包

### wave96_core_security_test.go

[Core/wave96_core_security_test.go](wave96_core_security_test.go)

源码声明　`TestWave96WebReferenceBlocksDuplicateKeysAndCanonicalizes`、`TestWave96SystemErrorRecordsFailClosedOnRedactionError`、`TestWave96CanvasAuthorityStaleRevisionAndReservedUsageID`、`TestWave96PrepareOSRuntimeDoesNotDeleteDirOnMarkerFailure`、`TestWave96TranscriptOutboxRetainsRowsOnSettingsReadError`

### wave98_attachment_gc_test.go

[Core/wave98_attachment_gc_test.go](wave98_attachment_gc_test.go)

源码声明　`TestWave98AttachmentGCNoStrayLocksAndVirtualTableSafety`

### web_search.go

[Core/web_search.go](web_search.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`WebSearchRequest`、`WebSearchHit`、`WebSearchRound`、`WebSearchResult`、`webSearchKey`、`webSearchUsageWriterKey`、`webSearchSystem`、`SupportsWebSearch`、`WithWebSearch`、`WebSearchToolDefinition`、`webOperations`、`webSearchDefinitionFor`、`extractSearchHTTPStatus`、`classifyWebSearchOutcome`、`webSearch`

导入　`Contracts/protocol` 包、`Tool/base/official/web_search/contract` 包、`Tool/base/official/web_search` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### web_search_compat_test.go

[Core/web_search_compat_test.go](web_search_compat_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`parseWebSearch`、`parseOpenAISearch`、`parseGeminiSearch`、`parseQwenSearch`、`safeSearchURL`

导入　`API/search` 包

### web_search_local.go

[Core/web_search_local.go](web_search_local.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`localSearchPython`、`localSearchAvailable`、`localWebSearch`

导入　`Tool/base/official/web_search` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### web_search_native.go

[Core/web_search_native.go](web_search_native.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`webSearchMaxUses`、`webSearcher`、`searchConfig`、`nativeSearchKind`、`extendedWeb`、`newWebSearcher`、`adapter`、`search`、`searchBody`

导入　`API/search` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### web_search_native_test.go

[Core/web_search_native_test.go](web_search_native_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestNativeSearchProtocolsAndCitations`、`TestNativeSearchFallbackOnlyForExplicitUnsupported`、`TestNativeSearchDoesNotInventGroundingOrTrustRelayName`、`TestQwenMultimodalSearchStreamRequiresCompleteSourceEvidence`、`TestQwenNativeWithoutSourcesUsesResponsesReceipt`、`TestWebSearchRecordsOutcomeUsageStatusAndTTFT`

### web_search_receipt_test.go

[Core/web_search_receipt_test.go](web_search_receipt_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestNativeSearchRejectsFailedOrUnfinishedToolReceipts`、`TestNativeSearchCompletedEmptyResultIsStillARealSearch`、`TestNativeSearchToolLevelUnsupportedUsesFallbackOnlyWhenExplicit`、`TestSearchCitationKeepsTheWholeValidatedURL`、`TestLocalSearchToolReceiptDistinguishesResultsEmptyAndFailure`

### web_search_test.go

[Core/web_search_test.go](web_search_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWebSearchPairsServerCallsWithResultsAndKeepsTheFinalBrief`、`TestWebSearchOnlyOnTheOfficialDeepSeekEntry`、`TestSearchOnlyTurnsRunAsToolsInParallel`

### wire_summary.go

[Core/wire_summary.go](wire_summary.go)

源码声明　`wireSummaryFile`、`wireSummary`、`digestWireValue`、`cacheRequestPrefix`、`trackCachePrefix`、`wireRequestID`、`wireJSON`、`summarizeWireRequest`、`appendWireSummary`、`wireSummaryContainsSensitiveText`

导入　`Contracts/protocol` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### wire_summary_test.go

[Core/wire_summary_test.go](wire_summary_test.go)

源码声明　`TestWireSummaryRedactsContentAndCapturesRuntimeVersions`、`TestWireSummaryMarksDegradedDynamicPrompt`、`TestWireSummaryAtMotherRequestBoundary`

### workbox_cancel104_test.go

[Core/workbox_cancel104_test.go](workbox_cancel104_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workflowCancel104Fixture`、`workflowCancel104`、`workflowWait104`、`read`、`start`、`TestWorkboxCancel104StopsBeforeRunnerRegistration`、`TestWorkboxCancel104SaveFailureStopsValidatedWork`、`TestWorkboxCancel104BusyStateDoesNotBypassValidation`、`TestWorkboxCancel104AcceptedWorkflowOutlivesCaller`、`TestWorkboxCancel104OldRequestDoesNotStopNewRun`、`TestWorkboxCancel104NativeParentStopsBeforeRunnerRegistration`、`TestWorkboxCancel104UnrelatedActorStopPreservesAdmission`、`TestWorkboxCancel104NativeRouteStopsBeforeRunnerRegistration`、`TestWorkboxCancel104RejectedBoundAdmissionSettlement`

导入　`Tool/workbox` 包

### workbox_execution.go

[Core/workbox_execution.go](workbox_execution.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`executionByKey`、`stopExecutionKey`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workbox_host.go

[Core/workbox_host.go](workbox_host.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`openWorkboxHost`、`ensureWorkboxHost`、`primaryWorkflowActor`、`workflowSupervisorKey`、`workflowTarget`、`taskManager`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workbox_host_test.go

[Core/workbox_host_test.go](workbox_host_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workboxHostFixture`、`nativeWorkbox`、`retainedWorkbox`、`TestWorkboxPrimaryRestartKeepsInstanceSpecialistAndTaskProjection`、`TestWorkboxPrimaryCancellationReachesInflightImageWithoutShell`、`TestWorkboxListPaginatesMetadataWithoutReceiptBodies`

导入　`Core/modules` 包、`Tool/workbox` 包

### workbox_notifications.go

[Core/workbox_notifications.go](workbox_notifications.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workboxNotice`、`deliverWorkboxResultsLocked`、`deliverServiceResultsLocked`、`prepareAgentNoticeLocked`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workbox_output121_test.go

[Core/workbox_output121_test.go](workbox_output121_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkboxLongJSONKeepsLogicalOutputAcrossRestart`、`TestWorkboxSeparateTextCallsRemainSeparateResults`

导入　`Tool/runtime` 包、`Tool/workbox` 包

### workbox_packages.go

[Core/workbox_packages.go](workbox_packages.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`nativeWorkflowKey`、`nativeWorkflowCapabilities`、`workflowPackage`、`workflowCapabilities`、`workflowAdmit`

导入　`Core/extensionhost` 包、`Core/modules` 包、`Tool/contract` 包、`Tool/workbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workbox_runner.go

[Core/workbox_runner.go](workbox_runner.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workflowTouch`、`workflowRun`、`workflowExecute`、`workflowImageResult`、`workflowCellResult`、`workflowRecover`

导入　`Tool/runtime` 包、`Tool/workbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workbox_service.go

[Core/workbox_service.go](workbox_service.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workflowAgentKey`、`workflowRunControl`、`workflowRouteAdmissionKey`、`workflowRouteAdmission`、`cancelWorkflowRunsLocked`、`workflowAgentAuthority`、`workflowOwner`、`workflowCall`、`workflowRejectAdmission`、`workflowCommand`、`workflowCommit`、`workflowCreate`、`workflowCreateAgent`

导入　`Contracts/storage` 包、`Tool/workbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workbox_store.go

[Core/workbox_store.go](workbox_store.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workboxDocument`、`workboxStore`、`workflowHash`、`workflowNow`、`workflowStore`、`validWorkflowID`、`lock`、`runnerLease`、`recordFile`、`validateIdentity`、`read`、`validateDocument`、`write`、`update`

导入　`Contracts/storage` 包、`Core/sessionservice` 包、`Tool/workbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workbox_summary.go

[Core/workbox_summary.go](workbox_summary.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workboxSummary`、`summary`

导入　`Core/sessionservice` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workbox_test.go

[Core/workbox_test.go](workbox_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`packageSamplePath`、`installWorkflowSample`、`workflowTestCall`、`workflowTestWait`、`workflowCommandArgs`、`TestWorkboxRealToolsReviewRestartAndIdempotency`、`TestWorkboxDependencyChangesBlockNewStepsAndPreserveResults`、`TestWorkboxImagePauseRecoveryNeverResubmits`、`TestWorkboxSpecialistUsesExistingManagerAndIsolatedTemplate`、`TestWorkboxNativeServiceUsesSameOwnerReceiptsAndRejectsCrossTask`、`TestWorkboxUnknownImageNeverReplaysAcrossCommands`、`TestWorkboxCompletionOutboxRetainsEveryGeneration`、`TestWorkboxImageGenRejectsNullArgumentsWithoutPanic`、`TestWorkboxRecoverPreservesCancelRequested`、`TestWorkboxCancelReplayDoesNotKillResumedSpecialistAndRecoverPreservesPreDispatchFailed`

导入　`Core/modules` 包、`Tool/workbox` 包

### workbox_toolbox.go

[Core/workbox_toolbox.go](workbox_toolbox.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`savedWorkflow`、`workflowResult`

导入　`Contracts/protocol` 包、`Tool/workbox` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace.go

[Core/workspace.go](workspace.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Workspace`、`workspaceMessage`、`workspaceState`、`workspaceTalk`、`workspaceContextKey`、`workspaceTrustedKey`、`workspaceContext`、`workspaceID`、`validWorkspaceRole`、`workspacePermissions`、`NewWorkspace`、`newWorkspace`、`newWorkspaceWithSplit`、`Close`、`stop`、`saveLocked` 等 36 项

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_apps_test.go

[Core/workspace_apps_test.go](workspace_apps_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceAppsCapabilitiesAndBridge`、`TestCommunityToolDeclaresEveryTaughtCenterAction`

### workspace_artifacts.go

[Core/workspace_artifacts.go](workspace_artifacts.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`WorkspaceArtifact`、`fileStamp`、`artifactSkipDirs`、`artifactStateNames`、`artifactStatePaths`、`privateStateRoots`、`scanWorkdir`、`artifactKind`、`diffArtifacts`、`artifactPathBlocked`、`artifactPath`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_artifacts_test.go

[Core/workspace_artifacts_test.go](workspace_artifacts_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestTurnArtifactsListCreatedAndChangedFiles`、`TestTurnArtifactsAreBounded`、`TestArtifactPathStaysInsideWorkdir`、`TestTurnArtifactsSkipOSState`

### workspace_ask.go

[Core/workspace_ask.go](workspace_ask.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`WorkspaceAskOption`、`WorkspaceAskRequest`、`cloneWorkspaceAsks`、`AskUserToolDefinition`、`askUserAvailable`、`askUser`、`askUserReceipt`、`pendingAsksLocked`、`parseAskAnswerBody`、`askAnswerDisplay`、`replyAsk`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_ask_display_test.go

[Core/workspace_ask_display_test.go](workspace_ask_display_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAskAnswerDisplayMatchesReplyAskWrapper`

### workspace_ask_test.go

[Core/workspace_ask_test.go](workspace_ask_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`askFixture`、`fixtureAsk`、`TestAskUserDurableOwnershipAndReceipts`、`TestAskUserCatalogFailureRollsBackQuestionAndAnswer`、`TestAskUserImmediateBoundedAndIdempotent`、`TestAskUserExplicitEmptySubmissionAcceptsRecommendation`、`TestAskUserReplayReportsCurrentStateWithoutRedelivery`、`TestAskUserOnlyPrimaryDesktopAndArgumentValidation`、`TestAskUserTextOptionLaterSkipAndReplyReceipts`、`TestAskUserContinuesToolsAndAnswerDrainsThenStartsNextRound`

### workspace_attachments.go

[Core/workspace_attachments.go](workspace_attachments.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`composerLabel`、`composerSendRejection`、`Error`、`Unwrap`、`attachmentMessageHash`、`attachmentContent`、`decodeStrictJSONValue`、`decodeStrictWebRefObject`、`prepareComposerAttachments`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_attachments_test.go

[Core/workspace_attachments_test.go](workspace_attachments_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`composerAsset`、`TestComposerSnapshotValidationAndImageCapabilities`、`TestComposerPrimaryChildAndSplitLoopback`、`TestComposerRequestIdentitySurvivesRetirementAndMissingSnapshot`、`TestComposerAgentCreateAndContinuationIdentity`、`TestComposerSteeringDrainValidatesBeforeAcknowledging`、`TestComposerUserImageWireOnceAndCorruptionNotice`、`TestBrowserReferenceIsBoundToImmutableSnapshot`、`TestPrepareComposerAttachmentsRejectsRedirectedV2Directory`

### workspace_audit_test.go

[Core/workspace_audit_test.go](workspace_audit_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceDocumentRestoredMetadataAndSizeBoundary`、`TestMatrixRPCStrictHeaderAndBodyBoundary`

### workspace_center_recall.go

[Core/workspace_center_recall.go](workspace_center_recall.go)

源码声明　`centerRecallSession`、`centerRecallDefinition`、`centerRecall`、`centerQualitySummary`、`readCenterWorker`

导入　`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_changes.go

[Core/workspace_changes.go](workspace_changes.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`noteChanges`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_chat.go

[Core/workspace_chat.go](workspace_chat.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceChatTurns`、`workspaceRetiredMessage`、`workspaceTextHash`、`workspaceChatInput`、`workspaceChatOutput`、`workspacePendingInput`、`retainChatLocked`、`snapshotMessagesLocked`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_chat_test.go

[Core/workspace_chat_test.go](workspace_chat_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`chatFixture`、`chatInputs`、`TestOSChatRetentionCountsSubmissions`、`TestOSChatRetentionProtectsOutstandingRequests`、`TestOSChatSnapshotSeparatesLongProcessFromChat`、`TestOSChatRetiredRequestDoesNotReplay`、`TestOSChatEnqueueAndCompletionRetentionBoundaries`、`TestOSChatRetryUpdatesOnlyOriginalTurn`

### workspace_collaboration.go

[Core/workspace_collaboration.go](workspace_collaboration.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceCollaboration`、`collaborationModeLocked`、`collaborationRoleLocked`、`collaborationContract`、`collaborationToolDefinition`、`collaborationCall`、`collaborationSnapshot`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_collaboration_contract_test.go

[Core/workspace_collaboration_contract_test.go](workspace_collaboration_contract_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCollaborationTopLevelActualTemplateDispatch`、`boolCount`、`TestCollaborationPendingAssignmentStillBlocksSwitch`、`TestCollaborationHostContractsRemainScoped`、`TestCollaborationFullCompactionLossRetainsArchive`

### workspace_collaboration_lifecycle_test.go

[Core/workspace_collaboration_lifecycle_test.go](workspace_collaboration_lifecycle_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCollaborationActualRolesShareStationUntilLastCompletion`、`TestCollaborationRequestLossBlocksRetryAndMaintenance`、`TestCollaborationLostStationPreventsReturnedShell`

### workspace_collaboration_test.go

[Core/workspace_collaboration_test.go](workspace_collaboration_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`collaborationFixture`、`confirmedStation`、`TestCollaborationProjectionTracksActualRolesAndHelpers`、`TestCollaborationStationRejectsStaleOrLateConfirmation`、`TestCollaborationLostStationPreventsReturnedPatch`、`createTestSplit`、`waitSplitRecord`、`TestCollaborationSplitEnrollmentRetryAndSingleSubmission`、`TestCollaborationCancelAndCloseDuringJoin`、`TestCollaborationStationConcurrentRunsAndFailure`、`TestCollaborationStationRejectsUnconfirmedBeforeModel`、`TestCollaborationParentCancelDoesNotCancelSplit`、`collaborationArchive`、`TestCollaborationTaskScopeHistoryHumansAndNavigation`

### workspace_compact_runtime_test.go

[Core/workspace_compact_runtime_test.go](workspace_compact_runtime_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceCompactRuntime`、`workspaceCompactWire`、`workspaceCompactFixture`、`counts`、`releaseLate`、`serve`、`workspaceCompactHost`、`workspaceCompactSend`、`workspaceCompactArchive`、`workspaceCompactPairs`、`workspaceCompactUsage`、`workspaceCompactEvidence`、`workspaceCompactSnapshot`、`testWorkspaceCompactRuntime`、`TestManualCompactCancelledOnWorkspaceClose`

### workspace_companion.go

[Core/workspace_companion.go](workspace_companion.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`startupGreetingSettings`、`companionContract`、`greet`、`acceptConnectionResponse`、`greetingAnchorLocked`、`shortSpeech`、`profileContext`、`publishDocumentLocked`、`publishMessageLocked`、`resumeReportLocked`、`publishRedactedLocked`、`notice`、`reportRedactionKeys`、`redactRequired`、`deliveryDigest`、`validDeliveryKey` 等 20 项

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_companion_test.go

[Core/workspace_companion_test.go](workspace_companion_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceGreetingOfflineDeduplicatesAndRetries`、`TestStartupGreetingUsesAdvertisedReasoningWithoutChangingTaskSettings`、`TestWorkspaceReportsKeepCompleteContentAndRejectPaths`、`TestWorkspaceArchivedOutputKeepsBodyIdentityAndText`

### workspace_context.go

[Core/workspace_context.go](workspace_context.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`eyraContextSession`、`contextStatistics`、`eyraContextBook`、`SessionIdentity`、`contextCleaning`、`contextDirectory`、`contextSessionLocked`、`loadContextBookLocked`、`contextArchivePath`、`saveContextBookLocked`、`persistContextChatLocked`、`contextArchiveLocked`、`contextIdleLocked`、`contextSourceLocked`、`contextEditableText`、`contextViewLocked` 等 25 项

导入　`Agent/context/contract` 包、`Contracts/context` 包、`Contracts/storage` 包、`Core/internal/privatefile` 包、`Core/sessionservice` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_context_path.go

[Core/workspace_context_path.go](workspace_context_path.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`contextDirectoryHashKey`、`sameContextWorkdir`、`resolveContextDirectory`、`memoryProject`、`memoryProjectIdentity`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_context_projection_test.go

[Core/workspace_context_projection_test.go](workspace_context_projection_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ordinaryChatSnapshot`、`ordinaryChatTurn`、`TestWorkspaceSnapshotKeepsOrdinaryChatWhileCompactionRemainsEffective`、`TestWorkspaceSnapshotIgnoresLegacyContextVersionAndKeepsMessageCursor`

### workspace_context_test.go

[Core/workspace_context_test.go](workspace_context_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`contextTestView`、`TestEyraReusesProviderConnectionAcrossHomeTurns`、`TestEyraReusesStreamingConnectionAcrossHomeTurns`、`checkStreamingConnectionAcrossHomeTurns`、`TestContextStatisticsRestoreWithoutReplayingRequests`、`TestEyraContextProjectReferencesDoNotLockFinishedWork`、`TestEyraContextCleaningUsesFreshRequestAndRejectsLateApply`、`TestEyraContextCleaningNativeAdapterReturnsEditableText`、`contextTestAction`、`contextTestTurn`、`TestEyraContextFreshEditRestoreSwitchAndReopen`、`TestEyraContextVersionConflictAndWriteFailureKeepOriginal`、`TestGroupLongResultCanBeRetrievedThroughActualMemberConversation`、`TestEyraContextRestoreIncludesMemorySetting`、`TestEyraContextMutationWaitsForRunningTask`、`TestEyraContextCleaningFailureAndCancellationPreserveOriginal` 等 22 项

### workspace_continuity.go

[Core/workspace_continuity.go](workspace_continuity.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`continuitySnapshot`、`readContinuity`、`rememberOSContinuity`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_continuity_test.go

[Core/workspace_continuity_test.go](workspace_continuity_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOSPACMigratesContinuityWithoutPerTurnMaintenance`

### workspace_control.go

[Core/workspace_control.go](workspace_control.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceMessageHash`、`controlSend`、`controlSendScoped`、`linkNotice`、`controlStatus`、`controlCancel`、`controlEvents`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_control_test.go

[Core/workspace_control_test.go](workspace_control_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceControlOriginalMessageHashSurvivesRecovery`、`TestWorkspaceControlHumanCancellationAndExpiryFinalizeOnce`、`TestWorkspaceControlReconcileRequiresFinishedMatchingGeneration`、`TestWorkspaceControlHashKeepsRedactedMessagesDistinct`、`TestLinkNoticeQueuesWithOriginAndStaysIdempotent`、`TestControlEventsReadsUnifiedContextArchiveAndNextCursor`

### workspace_core_link.go

[Core/workspace_core_link.go](workspace_core_link.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceLinkMailbox`、`workspaceLinkCallerKey`、`errCoreLinkStopped`、`checkCoreLinkMessageLocked`、`coreLinkScopeLocked`、`explicitMotherTurnLocked`、`primaryCoreLink`、`coreLinkActor`、`coreLinkActorLocked`、`routeCoreLink`、`workspaceLinkRecord`、`bindWorkspaceLink`、`workspaceLinkProjection`、`resumeCoreLink`、`scheduleWorkspaceLink`、`deliverWorkspaceLink` 等 21 项

导入　`InternalLink` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_core_link_test.go

[Core/workspace_core_link_test.go](workspace_core_link_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`openCoreLinkHome`、`waitCoreLink`、`TestCoreLinkHomeDelegatesThroughRealInbox`

### workspace_delivery_progress_test.go

[Core/workspace_delivery_progress_test.go](workspace_delivery_progress_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkflowContinuationRetainsProvisionalBodyAndContext`

### workspace_delivery_test.go

[Core/workspace_delivery_test.go](workspace_delivery_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceDispatchFailurePersistsWithoutReplay`、`TestWorkspaceReviewParsesTimestampPrecision`、`TestWorkspaceEmptyOutputPersistsCompletion`、`TestWorkspacePromptReloadKeepsSettingsPrecedence`、`TestWorkspaceSnapshotExpiresHumanWithoutModel`、`TestWorkspaceRecoveryReconcilesDeliveredReceiptsWithoutReplay`

### workspace_desktop.go

[Core/workspace_desktop.go](workspace_desktop.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceDesktopAction`、`desktopToolDefinition`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_desktop_test.go

[Core/workspace_desktop_test.go](workspace_desktop_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestDesktopHostToolsAndBridge`

### workspace_direct_execution_test.go

[Core/workspace_direct_execution_test.go](workspace_direct_execution_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMotherDirectExecutionDoesNotRequireSpecialistOrTeam`、`TestMotherTaskComplexityRejectsInventedReferenceAndTakeover`

### workspace_events.go

[Core/workspace_events.go](workspace_events.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceFeed`、`publish`、`read`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_events_test.go

[Core/workspace_events_test.go](workspace_events_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceFeedReplayAndReset`

### workspace_failure.go

[Core/workspace_failure.go](workspace_failure.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`failureDirectory`、`failureReport`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_failure_test.go

[Core/workspace_failure_test.go](workspace_failure_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestFailureRecordOutlivesOSRuntimeDirectory`、`TestFailureRecordRetainsActualRequestTelemetry`、`TestFailureSummaryDistinguishesMissingFinishAndAutomaticLimit`、`TestFailureReportShowsCaptureEvidenceValidityState`

### workspace_fastmemory.go

[Core/workspace_fastmemory.go](workspace_fastmemory.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`transcriptRoute`、`fastMemory`、`transcriptRow`、`fastSegment`、`fastSnapshot`、`fastKeepTurns`、`fastMemoryOn`、`transcriptKey`、`transcriptRows`、`readFastMemory`、`fastWeekdays`、`fastClock`、`fastDateClock`、`fastTime`、`fastSegmentHeading`、`renderFastMemory` 等 20 项

导入　`Agent/official/Eyra/context` 包、`Core/memoryservice` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_fastmemory_test.go

[Core/workspace_fastmemory_test.go](workspace_fastmemory_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fastCall`、`TestFastMemoryStoreMigratesAppendsAndFindsPendingTail`、`TestFastMemoryRenderIsAppendOnly`、`fastWire`、`TestPACBudgetCompactionPreservesRequestPrefix`

### workspace_forum.go

[Core/workspace_forum.go](workspace_forum.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`forumSurface`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_greeting_scope_test.go

[Core/workspace_greeting_scope_test.go](workspace_greeting_scope_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestReopenedGreetingKeepsMessageBoundaryAcrossGenerationReuse`、`TestGreetingAnchorSkipsInvisibleFailuresAndWithdrawals`、`TestGreetingBeforeAnyMessageHasExplicitEmptyBoundary`

### workspace_history.go

[Core/workspace_history.go](workspace_history.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`historySource`、`historyRef`、`historyEntry`、`workspaceHistory`、`resetHistoryLocked`、`historySources`、`historyScan`、`recordReasoning`、`visit`、`indexHistoryLocked`、`historyRead`、`receiptText`、`historyReadSession`、`newHistoryReadSession`、`close`、`redact` 等 29 项

导入　`Contracts/privacy` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_history_chat.go

[Core/workspace_history_chat.go](workspace_history_chat.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`managedHistoryMessage`、`historyChatKey`、`managedHistoryChat`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_history_chat_test.go

[Core/workspace_history_chat_test.go](workspace_history_chat_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestManagedHistoryReconcilesAttachmentIdentityAndMultiplicity`、`TestManagedHistoryAttachmentSendAndColdReopen`、`TestManagedHistoryRepeatedArchiveRecordsSurvivePrefixCopies`

### workspace_history_compaction.go

[Core/workspace_history_compaction.go](workspace_history_compaction.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`compactionReceipt`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_history_context_test.go

[Core/workspace_history_context_test.go](workspace_history_context_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestManagedHistoryColdReopenKeepsReceiptsAndDoesNotDuplicateMemory`、`TestManagedHistoryRetainsOriginalsBeyondChatTail`、`TestManagedSelectionPreservesOriginalAndRevisesNextRequest`、`verifySelectionRequest`、`TestBeginContextBookSetsHistorySegment`

### workspace_history_search_test.go

[Core/workspace_history_search_test.go](workspace_history_search_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestHistorySearchFindsMessagesNewestFirstAndPages`、`seedArchivedHistory`、`TestHistoryPaginatedSearchRedactionAndScale`、`BenchmarkHistoryPaginatedSearch`

### workspace_history_summary.go

[Core/workspace_history_summary.go](workspace_history_summary.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`historySummaryRunes`、`patchFileLine`、`historyToolSummary`、`historyPlanChanges`、`historyPatchFiles`、`historyFirstLine`、`historyClip`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_history_summary_test.go

[Core/workspace_history_summary_test.go](workspace_history_summary_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestHistoryToolSummaryReadsTheMeaningfulArgument`、`repeat`

### workspace_history_terminal.go

[Core/workspace_history_terminal.go](workspace_history_terminal.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`historyTerminalKey`、`historyTerminalState`、`historyTerminalLifecycle`、`recordTerminal`、`projectHistoryTerminals`、`projectReceiptTerminals`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_history_terminal_test.go

[Core/workspace_history_terminal_test.go](workspace_history_terminal_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestManagedHistoryRetainsLiveTerminalOwnerAndNestedCells`、`appendHistoryTerminal`、`historyTerminalRows`、`TestWorkspaceHistoryTerminalLaterReceiptAndOriginalPaging`、`TestWorkspaceHistoryTerminalNaturalExitAfterAgentFinished`、`historySnapshotShell`、`TestWorkspaceHistoryTerminalOwnerAndOriginalGeneration`、`TestWorkspaceHistoryTerminalFailureAndPendingCancellation`、`TestWorkspaceHistoryTerminalReadFailureAndMissingIdentity`

### workspace_history_test.go

[Core/workspace_history_test.go](workspace_history_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`historyFixture`、`TestNumberedHistoryKeepsTenWholeTurnsAndSearchResults`、`TestWorkspaceHistoryKeepsInternalTeamInputOutOfConversation`、`TestWorkspaceHistoryPublicThinkingIsPagedOriginalAndNotDuplicatedByToolTurn`、`TestWorkspaceHistoryStablePagesAndCompactBoundary`、`TestWorkspaceHistoryOriginalReceiptPagingAndOwnership`、`TestWorkspaceHistoryNestedAndPartialArchive`、`TestWorkspaceHistoryScanBudgetExcludesSystemActions`、`TestWorkspaceHistorySeparatesNoticesFromReportsAndCompaction`、`TestWorkspaceHistoryLongMessagesAndDamagedSource`、`TestWorkspaceHistoryExcludesDurableHostActionsAndKeepsUnavailableMessages`、`TestWorkspaceNoticeSharedRetryAndCollision`、`TestCenterErrorRecordsFollowBellAcrossPages`、`TestWorkspaceHistoryKeepsDeliveredFiles`、`TestWorkspaceHistoryArchivedFileChangeIsReadableWithExactReceipt`、`TestAccountServiceNotice` 等 20 项

### workspace_home_selection_test.go

[Core/workspace_home_selection_test.go](workspace_home_selection_test.go)

源码声明　`homeSelectionFixture`、`seedHomeSelection`、`unchangedHomeFiles`、`TestHomeResetChoosesOnlyInstalledWorkdir`、`TestHomeResetNeverBorrowsOnlyUnrelatedCatalog`、`TestHomeResetRespectsMigrationAndRefusesAmbiguity`、`addHomeConflict`、`TestHomeResetRejectsConflictingWindowsCaseCatalogs`

导入　`Contracts/storage` 包、`Core/userdata` 包

### workspace_host.go

[Core/workspace_host.go](workspace_host.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`WorkspaceHost`、`NewWorkspaceHost`、`SetVersion`、`SetTerminal`、`SetModuleOnly`、`isTerminal`、`roleContract`、`terminalToolboxCatalog`、`workspaceToolboxCatalog`、`terminalWorkspaceAction`、`toolDefinition`、`permissions`、`reportViewerAvailable`、`hostPermissions`、`requestPrompt`、`Open` 等 19 项

导入　`Agent/program` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_identity.go

[Core/workspace_identity.go](workspace_identity.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`motherIdentityState`、`motherIdentityKey`、`motherTakeover`、`motherIdentityRequestKey`、`motherIdentityRequest`、`motherIdentity`、`cloneMotherIdentity`、`identityOpen`、`snapshot`、`active`、`save`、`restoreMotherIdentity`、`finish`、`recover`、`target`、`allowed` 等 27 项

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_identity_coding_test.go

[Core/workspace_identity_coding_test.go](workspace_identity_coding_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMotherIdentityRefusesCodingMembers`、`withLegacyHomeTeam`、`TestHomeMotherHasNoTeamDispatch`、`TestRetiredHomeTeamSettlesLeftoverWork`

### workspace_identity_recovery_test.go

[Core/workspace_identity_recovery_test.go](workspace_identity_recovery_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMotherIdentityCrashRecoveryRetainsEvidenceWithoutReplaying`、`TestMotherIdentityRejectsActivationWithoutMatchingCheckpoint`、`TestMotherTakeoverFencesFailedGeneration`

### workspace_identity_runtime_test.go

[Core/workspace_identity_runtime_test.go](workspace_identity_runtime_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMotherIdentityRuntime`

### workspace_identity_test.go

[Core/workspace_identity_test.go](workspace_identity_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceModelIdentityFollowsRequestThenSelection`

### workspace_index.go

[Core/workspace_index.go](workspace_index.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`MapSymbol`、`MapFile`、`ProjectMap`、`mapSkip`、`mapLanguage`、`mapParse`、`acquireWorkspaceMapLock`、`index`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包、`Core/projectcog` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_index_test.go

[Core/workspace_index_test.go](workspace_index_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProjectMapIncrementalFreshnessAndSourceBoundSummary`、`TestProjectMapPrivatePathsIsolationCancellationAndCorruption`、`TestProjectGuardProtectsModuleStoresBesideExternalConfig`

### workspace_instance_scope_test.go

[Core/workspace_instance_scope_test.go](workspace_instance_scope_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceStreamSeparatesRestoredInstancesWithEqualGenerations`、`TestWorkspaceOutputPreservesInstanceAndSubmittedTurn`、`TestWorkspaceLiveBodyKeepsInputOwnerAcrossSupplementCompaction`

### workspace_internal_stream_test.go

[Core/workspace_internal_stream_test.go](workspace_internal_stream_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceInternalRequestNeverBecomesChat`

### workspace_link_board.go

[Core/workspace_link_board.go](workspace_link_board.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`internalLinkSeat`、`internalLinkBrief`、`internalProgramDesk`、`deskProgram`、`linkProgramDesks`、`internalLinkBoard`

导入　`Agent/program` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_matrix_test.go

[Core/workspace_matrix_test.go](workspace_matrix_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMatrixNarrationSurvivesToolsAndNewRequest`、`TestShellContinuationKeepsOutputWithoutLiveProcess`、`TestMatrixPlanActivityAcceptsStructuredPlanState`

### workspace_memory.go

[Core/workspace_memory.go](workspace_memory.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`memoryContract`、`MemoryToolDefinition`、`archiveMemoryKey`、`ephemeralArchiveKey`、`lowerByteOffsetToByteIndex`、`recallArchive`、`memory`、`memorySurface`、`memorySettingsContract`、`rememberEpisode`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_memory_cursor_test.go

[Core/workspace_memory_cursor_test.go](workspace_memory_cursor_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceContextRoutesOpaqueMemoryCursors`

### workspace_memory_history.go

[Core/workspace_memory_history.go](workspace_memory_history.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`memoryHistoryEnabled`、`memoryHistoryChunk`、`memoryHistory`、`maxHistoryScanRows`、`historyPageMemory`、`memoryHistoryRow`、`projectMemoryRows`、`historySupplementText`、`memoryHistoryOriginal`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_memory_prompt_test.go

[Core/workspace_memory_prompt_test.go](workspace_memory_prompt_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCLIModelRequestRetrievesSharedOSMemory`

### workspace_message_revision.go

[Core/workspace_message_revision.go](workspace_message_revision.go)

源码声明　`messageMark`、`messageRevision`、`apply`、`reviseHistory`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_mode.go

[Core/workspace_mode.go](workspace_mode.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`HostMode`、`SetMode`、`SetControl`、`Mode`、`unified`、`workspaceDirectory`、`managerDirectory`、`ListCLIWorkspaces`、`listSessions`、`CloseSession`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_mode_test.go

[Core/workspace_mode_test.go](workspace_mode_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`modeWorkspace`、`TestOSConversationEphemeralAndLiveContextRetained`、`TestOSReportsSharedRevisionAndCleanup`、`TestOSReportSnapshotCacheAndExplicitRefresh`、`TestOSPrimarySurvivesCorruptReportIndex`、`TestUnifiedHostsHaveOnePrimaryAndRejectSavedSessions`

导入　`Core/internal/privatefile` 包

### workspace_model_inheritance_test.go

[Core/workspace_model_inheritance_test.go](workspace_model_inheritance_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceExistingRoleFollowsDefaultAtRequestBoundary`

### workspace_module_startup_test.go

[Core/workspace_module_startup_test.go](workspace_module_startup_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestModuleOnlyStartupReconnectRequestsGreetingOnly`、`TestModuleOnlyStartupAllowsExplicitUserTask`、`TestModuleOnlyStartupKeepsOfficeNoticePending`

### workspace_modules.go

[Core/workspace_modules.go](workspace_modules.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`packagesCall`

导入　`Core/extensionhost` 包、`Core/modules` 包、`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_modules_test.go

[Core/workspace_modules_test.go](workspace_modules_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPackageRPCIsPrimaryHostScoped`

### workspace_mother.go

[Core/workspace_mother.go](workspace_mother.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`validateMotherAudit`、`motherConversationCall`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_mother_packages.go

[Core/workspace_mother_packages.go](workspace_mother_packages.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`motherPackageManagementKey`、`motherPackageCall`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_mother_test.go

[Core/workspace_mother_test.go](workspace_mother_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMotherInterventionIsAttributedScopedAndAudited`、`TestMotherWorkstationDelegationAvoidsLockOrderDeadlock`

### workspace_observe.go

[Core/workspace_observe.go](workspace_observe.go)

源码声明　`workspaceDescribe`、`workspaceDescribeWithArgs`、`turnUsage`、`safeTurnErrorCategory`、`normalizeTurnOutcome`、`normalizeTurnUsageStatus`、`normalizeTurnErrorAndHTTP`、`cloneInt64Ptr`、`cloneTurnTiming`、`turnUsagePage`

导入　`Core/modules` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_observe_test.go

[Core/workspace_observe_test.go](workspace_observe_test.go)

源码声明　`TestDesktopWorkspaceCatalog`、`isIdentifier`、`TestOperationsCatalogTracksHostAndRequest`、`TestDesktopTurnUsagePage`、`TestTurnUsagePageSensingSemanticsAndPrivacy`、`TestDescribeAgentActivity`、`TestDescribeCompactAndLazySchema`

### workspace_os_storage.go

[Core/workspace_os_storage.go](workspace_os_storage.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`classifyNoticeError`、`noticeErrorCategoryLocked`、`systemErrorsLocked`、`systemErrorRecords`、`compareReportPosition`、`reportDirectory`、`cachedOSReportStamp`、`refreshSnapshotReportsLocked`、`refreshReportsLocked`、`loadOSReport`、`errCorruptReportMetadata`、`loadOSReportWithInfo`、`saveReportLocked`、`workflowDirectory`、`readEphemeralMarker`、`prepareOSRuntime` 等 17 项

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包、`Program/development/center/situation` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_pac.go

[Core/workspace_pac.go](workspace_pac.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`pacPacket`、`pacSnapshot`、`memoryResult`、`readPAC`、`refreshPACProfile`、`renderPAC`、`renderPACProfile`、`pacBoundaryKey`、`pacBoundary`、`pacCompleteRange`、`sealPAC`、`pacCheckpoint`、`pacSealReceiptObservation`、`pacTool`、`persistPACOriginals`、`recoverPAC` 等 17 项

导入　`Agent/official/Eyra/context` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_pac_recovery_test.go

[Core/workspace_pac_recovery_test.go](workspace_pac_recovery_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPACAutomaticCompactionTemporaryFailureKeepsOriginalWork`

### workspace_pac_test.go

[Core/workspace_pac_test.go](workspace_pac_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPACMainLoopSealsBeforeReplyAndRetainsOriginal`、`TestPACSealReceiptObservationBoundsAndRedaction`、`TestPACSealRejectsMixedBatchAndPartialToolGroup`、`TestPACMainLoopFailedSealKeepsOriginal`、`TestPACRecoveryVerifiesOriginalBeforeAdvancing`、`TestPACTaggedToolTurnAdvancesOriginalPositions`、`TestPACSealsConflictingLegacyPositionsWithoutOverwriting`、`TestPACProfileCorrectionDoesNotChangePacketPrefix`、`TestPACWorkingBudgetUsesConfiguredTargetAndRespectsDisabledCompaction`、`TestPACBudgetMatchesModelTargetAndSafetyCeiling`、`TestPACMainLoopSeesExternalPreferenceCorrectionAtNextRequest`、`TestPACMainLoopMergesHierarchyAtThreshold`

### workspace_preferences.go

[Core/workspace_preferences.go](workspace_preferences.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`cloneWorkspaceModels`、`mergeWorkspaceUsage`、`backgroundUsageScopeLocked`、`recordBackgroundUsageLocked`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_preferences_test.go

[Core/workspace_preferences_test.go](workspace_preferences_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`homeTestModels`、`homeTestChoose`、`homeTestSnapshot`、`homeTestSave`、`homeTestUsage`、`TestHomeModelChoiceSurvivesReopenAndStaysInConversation`、`TestHomeUsageSurvivesReopenAndContinuedRequests`、`TestHomeBackgroundUsageKeepsSourceAcrossSwitch`、`TestHomePreferenceSaveFailurePreservesModelAndReceipt`、`TestHomeUsageMergePreservesPartialCacheAndImageCounts`、`TestHomeUnavailableModelCanBeExplicitlyReplacedAfterReopen`、`homeLedgerReceipt`、`homeTestLedger`、`TestHomeLedgerScopeSurvivesReopenAndDoesNotMixConversations`、`TestHomeGreetingOnlyReopenRetainsReceiptAndShownGreeting`、`TestHomeInitialAccountingFailureKeepsUnattributedReceipt`

### workspace_project.go

[Core/workspace_project.go](workspace_project.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceHash`、`projectWorkdir`、`projectPathGuard`、`project`、`readBoundedWorkspaceFile`、`ListWorkspaces`、`listWorkspaceDirectory`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包、`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_project_root_test.go

[Core/workspace_project_root_test.go](workspace_project_root_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProjectDefaultAndExplicitOSRootsRemainSeparate`

### workspace_reasoning_history_test.go

[Core/workspace_reasoning_history_test.go](workspace_reasoning_history_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceHistoryRestoresPublicReasoningCategories`

### workspace_reasoning_retention_test.go

[Core/workspace_reasoning_retention_test.go](workspace_reasoning_retention_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPublicReasoningSnapshotDoesNotExpireOrMutateLiveState`、`TestWorkspaceBodyUpdateTimeTracksNewContentNotReadsOrEmptyChunks`

### workspace_reasoning_time_test.go

[Core/workspace_reasoning_time_test.go](workspace_reasoning_time_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestReasoningCancelledRequestClosesPrimaryAndSplitSpans`、`TestReasoningBoundariesUseFirstEventAndDoNotInventPublicText`、`TestReasoningSpanClosingAndBoundedSnapshot`

### workspace_reasoning_window_test.go

[Core/workspace_reasoning_window_test.go](workspace_reasoning_window_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceReasoningWindowRetainsDelayedReaderText`、`TestWorkspaceReasoningWindowBoundsUTF8AndKeepsCorrections`、`TestWorkspaceReasoningWindowPreservesVisibilityAndResetBoundaries`

### workspace_recent.go

[Core/workspace_recent.go](workspace_recent.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ErrWorkspaceInUse`、`DesktopStartupWorkspace`、`startupWorkdirMatches`、`startupWorkspaceState`、`rememberActive`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_recent_test.go

[Core/workspace_recent_test.go](workspace_recent_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestDesktopStartupRestoresOnlyVisibleWorkspace`、`TestDesktopStartupRejectsInvalidPointer`

### workspace_reliability_test.go

[Core/workspace_reliability_test.go](workspace_reliability_test.go)

源码声明　`blockingWriteProcess`、`Write`、`Wait`、`Stop`、`Close`、`TestShellManagerCloseWaitsForInFlightUserInput`、`TestNewExecutionRuntimeClosesOpenedLogsOnSubsequentError`、`TestTranscriptOutboxReleasesConsumedQueueBacking`

### workspace_reopen.go

[Core/workspace_reopen.go](workspace_reopen.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`reopenPolicy`、`shutdownStamp`、`startupReopenPolicy`、`reopenReceiptName`、`maxReopenReceiptBytes`、`reopenDir`、`reopenFile`、`recentShutdown`、`consumeRecentShutdown`、`saveNormalShutdown`、`resumeRecentReopen`、`shownGreeting`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_reopen_test.go

[Core/workspace_reopen_test.go](workspace_reopen_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestRecentShutdownUsesCloseTimeAndRejectsInvalidClock`、`TestRecentReopenSkipsGreetingAndStartup`、`TestRecentReopenInheritsTheGreetingStillOnScreen`

### workspace_repairs.go

[Core/workspace_repairs.go](workspace_repairs.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`motherRepairEvent`、`motherRepairRun`、`motherRepairNotice`、`matches`、`motherRepairRunKey`、`motherRepairTargetKey`、`errMotherRepairStopped`、`repairRunRequest`、`repairEpisode`、`repairFailure`、`matchesSource`、`undeliveredInterruptedRepair`、`repairBlockedCode`、`motherRepairHome`、`repairServiceLocked`、`independentRepairSource` 等 27 项

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_repairs_test.go

[Core/workspace_repairs_test.go](workspace_repairs_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMotherRepairIndependentFailureUsesOriginalMother`、`TestMotherRepairQueueCoalescesBoundsAndRecoversWithoutExecution`、`TestMotherRepairReopenDeliversOnlyUncommittedNoticeOnUserTurn`、`TestMotherRepairSourceCommitSurvivesMissingInboxWrite`、`TestMotherRepairDoesNotInterveneAfterUserRetriesSameGeneration`、`TestMotherRepairBudgetDoesNotReplaceNormalUserBudget`、`TestMotherRepairExplicitHelpHasRuntimeBudgetAndUserCanContinue`、`TestConcurrentMotherRepairsKeepSeparateRuns`、`logMotherRepairFixture`、`TestMotherRepairWorkflowOutboxRetainsCancelledAndFailedGenerations`、`TestMotherRepairPackageFailureUsesBoundedOutbox`、`TestMotherRepairChecksCancellationAfterNetworkSlotWait`、`TestMotherRepairGroupOnlyEscalatesCoordinatorFailure`

### workspace_report_delivery_test.go

[Core/workspace_report_delivery_test.go](workspace_report_delivery_test.go)

源码声明　`TestWorkspaceReportDeliveryOrderingAndAccess`、`TestConversationReportDeliverySurvivesReadAndReopen`、`TestConversationReportResumesInterruptedDelivery`、`TestInterruptedReportRespectsNewerDeliveryInSharedStore`、`TestReportDeliveryKeysAreScopedInSharedOSStore`、`TestWorkspaceReportRejectsUnreadableRedactionConfiguration`

### workspace_reports_test.go

[Core/workspace_reports_test.go](workspace_reports_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceReportReadPinRecallPreservesOriginal`、`TestWorkspaceReportIdempotentDeliveryAndConflict`、`TestOSReportsSnapshotConcurrentWriteAndVanishedEntry`、`TestPublishRedactedSystemEvictionRespectsLockAndPinnedDiskState`

导入　`Core/internal/privatefile` 包

### workspace_runtime_fixture_test.go

[Core/workspace_runtime_fixture_test.go](workspace_runtime_fixture_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fixtureReportCall`、`fixtureReportFile`、`assertFixtureReport`

### workspace_runtime_other.go

[Core/workspace_runtime_other.go](workspace_runtime_other.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ordinaryRuntimeDirectory`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_runtime_windows.go

[Core/workspace_runtime_windows.go](workspace_runtime_windows.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ordinaryRuntimeDirectory`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_runtime_windows_test.go

[Core/workspace_runtime_windows_test.go](workspace_runtime_windows_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOSRuntimeCleanupPreservesWindowsJunction`

### workspace_send_original_hash_test.go

[Core/workspace_send_original_hash_test.go](workspace_send_original_hash_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceSendOriginalHashMatchesReceiptAfterRedactionAndReopen`、`TestSendReceiptRetiredRedactedOriginalUsesPreservedHash`

### workspace_send_receipt.go

[Core/workspace_send_receipt.go](workspace_send_receipt.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`otherContextHasInputLocked`、`sendReceipt`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_send_receipt_test.go

[Core/workspace_send_receipt_test.go](workspace_send_receipt_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSendReceiptIsReadOnlyAndRetainsExactContentAcrossContextsAndReopen`、`TestHomeSendRejectsOtherSessionRequestAfterSwitchAndReopen`、`TestSendReceiptMatchesRetiredContentHashWithoutRevivingWork`、`TestCodingContactsRejectNewStandaloneSessionsAndKeepExistingRecords`

### workspace_send_recovery_test.go

[Core/workspace_send_recovery_test.go](workspace_send_recovery_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`composerRPC`、`TestComposerHTTPRejectionAndAcceptedReplay`、`TestComposerRejectionNeverMasksOwnerOrGenerationErrors`、`TestComposerNotAdmittedHTTPReceiptAndAcceptedReplay`、`TestComposerNotAdmittedDisabledRoleStillReplaysAcceptedInput`、`TestComposerNotAdmittedNeverLabelsOtherErrorsAsRejected`

### workspace_shutdown.go

[Core/workspace_shutdown.go](workspace_shutdown.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`beginShutdown`、`shutdownStatus`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_shutdown_test.go

[Core/workspace_shutdown_test.go](workspace_shutdown_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceShutdownWaitsForEveryStationAndKeepsRPCAndProfile`、`TestWorkspaceShutdownRejectsTaskScopeAndRetainsMemoryFailure`

### workspace_situation.go

[Core/workspace_situation.go](workspace_situation.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`readCenterSample`、`shellSituation`、`situationAgents`、`liveAgentManagers`、`situation`、`agentOverview`

导入　`Agent/program` 包、`Core/internal/privatefile` 包、`Program/development/center/situation` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_situation_receipt.go

[Core/workspace_situation_receipt.go](workspace_situation_receipt.go)

源码声明　`situationReceipt`、`situationAdviceView`、`situationFromModelRequest`、`situationScopeLocked`、`situationReceiptLocked`

导入　`Program/development/center/situation` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_situation_test.go

[Core/workspace_situation_test.go](workspace_situation_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMotherOverviewAndPackageAdministration`

### workspace_snapshot.go

[Core/workspace_snapshot.go](workspace_snapshot.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Snapshot`、`snapshot`、`workspaceRoleStatus`、`workspaceRoleStatusSince`、`workspaceJobStatus`、`workspaceJobStatusSince`、`workspaceRecordStatus`、`workspaceRecordStatusSince`、`filterUsageSince`、`workspaceUsageSince`、`workspaceUsage`、`messagePage`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_snapshot_perf_test.go

[Core/workspace_snapshot_perf_test.go](workspace_snapshot_perf_test.go)

源码声明　`TestWorkspaceSnapshotFastPathRedactionAndConfigRefresh`、`TestWorkspaceStreamLateBodyBeforeAndAfterToolCall`、`TestPartnerPairsStopAndRetryIsolation`、`TestSettingsCloneDeepCopiesAllMutableFields`、`TestWorkspaceStreamMultiPartPrefixAndTailBounds`、`TestActivityIdlePollPreservesBackgroundRetentionAndRedaction`、`TestStreamNativeKeepAliveConnectionReuse`、`BenchmarkWorkspaceStreamResponsesDeltas`、`BenchmarkWorkspaceStreamResponsesReasoning`、`BenchmarkActivityIncrementalPoll`

导入　`API/codec` 包、`API/transport` 包、`Contracts/protocol` 包

### workspace_split.go

[Core/workspace_split.go](workspace_split.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceSplit`、`workspaceMembership`、`splitTarget`、`splitWorkspaces`、`splitRow`、`splitCall`、`startSplit`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_startup.go

[Core/workspace_startup.go](workspace_startup.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`startupCompressionThreshold`、`startupCompactTimeout`、`startStartupLocked`、`startupArchive`、`startupHistoryDigest`、`prepareStartup`、`finishStartup`、`startupBoundary`、`awaitStartup`、`startupStatusLocked`、`recordStartupUsage`、`startupCompactCut`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_startup_boundary_test.go

[Core/workspace_startup_boundary_test.go](workspace_startup_boundary_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestStartupBoundaryRejectsChangedPrefixAndClonesNestedCheckpoint`、`TestStartupStaleEpochCannotPublish`、`TestStartupAwaitCancellationLeavesBackgroundAlive`、`TestStartupRetryKeepsOriginalPrefix`、`TestStartupLateGreetingCannotReplaceUserWork`

### workspace_startup_test.go

[Core/workspace_startup_test.go](workspace_startup_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`startFixturePreparation`、`TestStartupSkipKeepsBackgroundRunningWithoutCommittingHistory`、`TestStartupSkipBeforeGreetingResumesQueuedInput`、`TestStartupRequestErrorsHaveNoAutomaticRetry`、`TestStartupDeadlineDoesNotWaitForStalledProvider`、`TestStartupMaintenanceDisablesMessagesThinkingWithoutEditingSettings`、`seedStartupHistory`、`seedStartupMessages`、`startupCompactRequest`、`startupFixtureSummary`、`TestLegacyStartupCompactsOnceAndKeepsDreamArchived`、`TestStartupMalformedSummaryPreservesHistoryAndExplicitRetryRecovers`、`TestStartupCloseCancelsProviderAndPreservesArchive`、`TestStartupNewInputWaitsForOversizedHistoryAndUsesCommittedSummary`、`waitStartupTask`、`TestStartupCompressionStrictThreshold`

### workspace_station.go

[Core/workspace_station.go](workspace_station.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceStationScript`、`stationProfile`、`stationPython`、`stationOutput`、`Write`、`stationErrorCode`、`workspaceStation`、`splitStationBoundary`、`splitStationRun`、`splitStationBoundaryLocked`、`splitStationData`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_station.py

[Core/workspace_station.py](workspace_station.py) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`save_memory`、`run`

### workspace_status_test.go

[Core/workspace_status_test.go](workspace_status_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkspaceUsageReceiptsPreserveUnknownAndRetryCache`、`TestWorkspaceOpenCurrentSessionDoesNotDeadlockAndFeedsOnlySource`、`TestContextCompressionSurvivesCheckpointAndRecordCopies`、`TestWorkspaceRoleSnapshotIsolatedFromFullHistory`、`TestWorkspaceExecutionBoundaryUsesDispatchWithoutMutatingCheckpoint`、`BenchmarkWorkspaceRoleStatusLongHistory`

### workspace_steering_test.go

[Core/workspace_steering_test.go](workspace_steering_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSteeringDrainsInOrderOnceWithoutReplacingObjective`、`TestSteeringWithdrawAndMixedProvenance`、`TestSteeringArchiveFailureFreezesBatchAcrossRetry`、`TestSteeringStorageFailureAndWithdrawalRollBack`

### workspace_stream.go

[Core/workspace_stream.go](workspace_stream.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceStreamTextLimit`、`startWorkspaceReasoning`、`finishWorkspaceReasoning`、`stream`、`taskStream`、`streamLocked`、`requestStart`、`toolTurnWriter`、`taskRequestStart`、`compactionStart`、`finishBoundary`、`workspaceMaxStreamParts`、`workspacePartIndex`、`appendWorkspaceBodyPart`、`appendWorkspaceThoughtPart`、`workspacePartsPrefix` 等 21 项

导入　`Contracts/protocol` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_stream_interleave_test.go

[Core/workspace_stream_interleave_test.go](workspace_stream_interleave_test.go)

源码声明　`TestWorkspaceInterleavedResponseDisplay`

导入　`API/codec` 包

### workspace_stress_test.go

[Core/workspace_stress_test.go](workspace_stress_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`requireStress`、`TestStressNativeProcessCancellationAndReceipts`、`TestStressWorkspaceCapacityRecoveryAndPaging`

### workspace_subconscious.go

[Core/workspace_subconscious.go](workspace_subconscious.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`subActivity`、`subDiary`、`subconscious`、`subconsciousView`、`diaryAction`、`isSubconsciousTool`、`filterSubconsciousTools`

导入　`Contracts/privacy` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_subconscious_regression_test.go

[Core/workspace_subconscious_regression_test.go](workspace_subconscious_regression_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestFastMemoryAppendRangeIdempotency`、`TestPACRuntimeInvalidSummaryAndNarrowWindow`

### workspace_subconscious_test.go

[Core/workspace_subconscious_test.go](workspace_subconscious_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSubconsciousStoreOrganizesDiariesDreamsAndDeepSearch`、`TestSubconsciousToolsFollowMemoryAndHost`、`subconsciousConfig`、`TestPACIgnoresLegacySubconsciousAndCompactsWithEyra`、`TestSharedDiaryReadThroughWorkspaceCall`

### workspace_task_scope.go

[Core/workspace_task_scope.go](workspace_task_scope.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`taskOwner`、`scopedWorkspaceAction`、`scopedTaskCall`、`navigationSnapshot`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_task_window.go

[Core/workspace_task_window.go](workspace_task_window.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`openTaskWindow`、`hideTaskWindow`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_tasks.go

[Core/workspace_tasks.go](workspace_tasks.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`taskList`、`localTaskList`、`childTask`、`taskMessageHash`、`taskRequestRows`、`taskStatus`、`taskSnapshot`、`taskCall`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_tasks_test.go

[Core/workspace_tasks_test.go](workspace_tasks_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`childSnapshot`、`TestTaskRawHashRetriesOwnershipAndLateStream`、`TestTaskPlanProjectionCommittedPerGeneration`

### workspace_terminal_screen_test.go

[Core/workspace_terminal_screen_test.go](workspace_terminal_screen_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestTerminalStreamVTUTF8AndCredentialBoundaries`、`recordingTerminalProcess`、`Write`、`Wait`、`Stop`、`Close`、`value`、`TestTerminalSequencedKeysBeyondFormLimitAndNoReplay`、`TestTerminalNativePTYResizeAndInput`

### workspace_terminals.go

[Core/workspace_terminals.go](workspace_terminals.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceTerminalRequest`、`terminalCall`、`terminalRead`、`resize`、`userInput`

导入　`Core/platform` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_terminals_test.go

[Core/workspace_terminals_test.go](workspace_terminals_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`waitTerminalInput`、`TestWorkspaceTerminalInputIndependentCursorAndDisconnect`、`TestWorkspaceTerminalPrivateInputSuppressesRealEcho`、`TestWorkspaceTerminalScopesAndGeneration`、`TestWorkspaceTerminalBlockedInputAndDurableIntent`、`TestWorkspaceTerminalPersistenceFailureDoesNotSend`

### workspace_test.go

[Core/workspace_test.go](workspace_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`testWorkspace`、`TestWorkspaceRolePermissionsAndReadConfinement`、`TestWorkspaceMatrixDirectDeliveryAndNoTeam`、`TestWorkspaceThemeRejectsCodeAndPreservesRollback`、`TestWorkspacePeerMessagesDoNotEscalateIntoIdleExecution`、`TestWorkspaceSnapshotDeltaAndSuccessfulActivity`

### workspace_test_reset.go

[Core/workspace_test_reset.go](workspace_test_reset.go)

源码声明　`HomeTestStatus`、`homeTestDirectory`、`PrepareHomeTest`

导入　`Contracts/storage` 包、`Core/sessionservice` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_tools.go

[Core/workspace_tools.go](workspace_tools.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workspaceRoleContract`、`communityToolDescription`、`WorkspaceToolDefinitions`、`ReportToolDefinition`、`reportAction`、`reportCall`、`isWorkspaceTool`、`executeWorkspaceTool`、`team`、`workspaceTeamResult`、`workspaceReview`、`WorkspaceTheme`、`defaultWorkspaceTheme`、`workspaceColor`、`configure`

导入　`Tool/toolbox/official/videogen` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_transcript_outbox.go

[Core/workspace_transcript_outbox.go](workspace_transcript_outbox.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`maxTranscriptQueueRows`、`transcriptEnvelope`、`transcriptOutboxDirectory`、`transcribe`、`transcriptObserver`、`transcribeAt`、`drainTranscript`、`flushTranscript`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_transcript_outbox_test.go

[Core/workspace_transcript_outbox_test.go](workspace_transcript_outbox_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestTranscriptOutboxSurvivesUnavailableStoreAndWorkspaceRecovery`、`TestTranscriptOutboxReadFailureRetainsNewRows`、`TestReopenedHistoryProjectsSupplementWithoutChangingOriginal`

### workspace_transcript_retry_test.go

[Core/workspace_transcript_retry_test.go](workspace_transcript_retry_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestTranscriptOutboxBadBatchDoesNotBlockHealthyOriginals`

### workspace_updates.go

[Core/workspace_updates.go](workspace_updates.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`freezeForUpdate`、`admissionFrozen`、`updateNotice`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_updates_test.go

[Core/workspace_updates_test.go](workspace_updates_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestUpdateFreezeIncludesPrivateConversationAndBlocksNewAdmission`、`TestUpdateFreezeRetainsNativeManagerAdmissionAndContextCatalog`、`TestUpdateToolCanPinUserDecisionToReviewedRelease`、`TestUpdateToolCanPinRoundAcrossLocalBridge`、`TestUpdateFreezeCoversMediaRunsAndWorkflowAdmission`

### workspace_wait.go

[Core/workspace_wait.go](workspace_wait.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`waitTeamBoundary`

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_workboxes.go

[Core/workspace_workboxes.go](workspace_workboxes.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workboxesCall`

导入　`Tool/contract` 包

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_workflow.go

[Core/workspace_workflow.go](workspace_workflow.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`workflowContextKey`、`workflowContext`、`WorkflowFile`、`WorkflowCapture`、`WorkflowEvidence`、`WorkflowDelivery`、`WorkflowState`、`workflowVisible`、`atomicWorkspaceFile`、`loadWorkflowLocked`、`workflowMarkdown`、`saveWorkflowLocked`、`workflowUnknown`、`syncWorkflow`、`bindPlanTaskBoundary`、`workflowFiles` 等 24 项

引用方　`Core/host` 包、`中枢/Core/cmd/aidebug-home` 包、`中枢/Core/cmd/aieyra-link` 包、`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### workspace_workflow_prefix_test.go

[Core/workspace_workflow_prefix_test.go](workspace_workflow_prefix_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkflowRevisionPreservesConversationRequestPrefix`

### workspace_workflow_test.go

[Core/workspace_workflow_test.go](workspace_workflow_test.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWorkflowEvidenceCurrentVersionsAndDurableDelivery`、`TestWorkflowRejectsOldReceiptEscapeCASAndCorruption`、`TestWorkflowRealShellReceiptAndPostInterruptionReconciliation`、`TestWorkflowSeesDurableEarlierReceiptWithinSameToolTurn`、`TestWorkflowVisibleOmitsInternalReceiptMembershipWithoutChangingArchive`、`TestWorkflowReceiptRefsPreserveEvidenceGuards`、`TestWorkflowRejectsPrivateRootsStaleReconciliationAndBadCaptureTime`

## 原路径记录

下列文件已不在本目录。原路径只用于核对历史，移动和退役情况见工程地图。

- `build.ps1`
