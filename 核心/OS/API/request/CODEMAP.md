<!-- Path index maintained by docs/维护索引.mjs -->
# API/request · 代码地图

参见 [API/request/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### cache_optimization_test.go

[API/request/cache_optimization_test.go](cache_optimization_test.go)

源码声明　`TestResponsesToolsDeterministicallySortedAndRetentionSet`、`TestNativeClaudeInjectsThreeEphemeralCacheBreakpointsAndSortsTools`、`TestNativeGoogleSortsFunctionDeclarationsAndStripsAdditionalProperties`

导入　`API/request` 包、`Contracts/protocol` 包

### chat.go

[API/request/chat.go](chat.go) · api.request · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Thinking`、`ResponseFormat`、`StreamOptions`、`ChatRequest`、`BuildChat`、`requestUser`、`TextOnly`、`UseDeepSeekChat`、`SetPromptCacheKey`、`PromptCacheKey`、`SetPromptCacheRetention`、`PromptCacheRetention`、`SetParallelToolCalls`、`withoutExtraContent`、`runtimeSystemAsUser`、`mergeLeadingSystem`

引用方　`API/request` 包、`Core` 包

### deepseek_chat_test.go

[API/request/deepseek_chat_test.go](deepseek_chat_test.go)

源码声明　`TestDeepSeekChatEmptyToolResult`

导入　`API/request` 包、`Contracts/protocol` 包

### discovery.go

[API/request/discovery.go](discovery.go)

源码声明　`deferableTools`、`EnableDiscovery`、`Features`、`discoverySchema`、`toolQueries`、`queries`、`lookup`、`DiscoveryDeclarations`、`discoveryInput`

导入　`API/codec` 包、`Contracts/protocol` 包

引用方　`API/request` 包、`Core` 包

### discovery_ownership_test.go

[API/request/discovery_ownership_test.go](discovery_ownership_test.go)

源码声明　`TestDiscoveryVisibleDeclarations`

### discovery_test.go

[API/request/discovery_test.go](discovery_test.go)

源码声明　`TestDiscoveryRecomputesAuthorizedToolsOnReplay`、`TestNativePatchReplayAndFallback`

### gpt_gemini_request_test.go

[API/request/gpt_gemini_request_test.go](gpt_gemini_request_test.go)

源码声明　`TestResponsesGPTParallelToolsSchemaAndEncryptedReasoning`、`TestResponsesImageDetailOmittedWhenDisabled`、`TestGoogleNativeImagesUserAndToolInlineData`、`TestGoogleSchemaSanitizationComprehensive`、`TestChatSameOriginPreservesExtraContentAndReasoningDetails`、`TestPrepareChatToolsAndChatCacheKeyHelpers`

导入　`API/request` 包、`Contracts/protocol` 包

### images.go

[API/request/images.go](images.go) · api.request · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Image`、`ResolveImages`、`chatImages`、`messagesImageBlocks`、`googleImageParts`、`responseImageContent`

引用方　`API/request` 包、`Core` 包

### marshal.go

[API/request/marshal.go](marshal.go) · api.request · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`cloneOptions`、`cloneValue`、`mergeRequestOptions`、`MarshalJSON`、`MergeParameterMaps`

引用方　`API/request` 包、`Core` 包

### model_switch_test.go

[API/request/model_switch_test.go](model_switch_test.go)

源码声明　`TestMixedOriginToolPairsSurviveReturn`、`TestForeignHostedStepsDoNotBecomeEmptyTurns`、`TestUnscopedArchiveProjectsOnlyPortableData`

导入　`Contracts/protocol` 包

### muse_test.go

[API/request/muse_test.go](muse_test.go) · api.request · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestTextOnlyWireCannotAcquireToolsFromHistoryOrLateOptions`

导入　`API/request` 包、`Contracts/protocol` 包

### native.go

[API/request/native.go](native.go) · api.request · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`BuildNative`、`nativePartsMatchProtocol`、`unmarshalUseNumber`、`BuildNativeWithImages`

导入　`API/codec` 包

引用方　`API/request` 包、`Core` 包

### native_cache_control_test.go

[API/request/native_cache_control_test.go](native_cache_control_test.go)

源码声明　`assertNoInvalidAnthropicCacheControl`、`TestNativeAnthropicSkipsNonCacheableBlocksForRollingBreakpoint`

导入　`API/request` 包、`Contracts/protocol` 包

### native_images_test.go

[API/request/native_images_test.go](native_images_test.go)

源码声明　`TestMessagesImageToolBatchAndFallback`、`TestResponsesRespectsSupportsImagesAndTextOnly`

导入　`Contracts/protocol` 包

### profile.go

[API/request/profile.go](profile.go) · api.request · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Message`、`ToolCall`、`ToolDefinition`、`ChatToolDefinition`、`Profile`

导入　`API/codec` 包、`Contracts/protocol` 包

引用方　`API/request` 包、`Core` 包

### request_test.go

[API/request/request_test.go](request_test.go) · api.request · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`wire`、`TestChatNormalizesHistoryBeforeImagesAndPreservesToolBatch`、`TestProviderContinuationAndCacheAreRequestLocal`、`TestResponsesRuntimeUpdatesKeepRelayInstructionsAndToolHistoryStable`、`TestNativeReplayRepairsLegacyIDsAndCombinesResults`、`TestBuildNativePreserves64BitIntegersInSameOriginAndCrossOriginToolCalls`

导入　`API/request` 包、`Contracts/protocol` 包

### requests_schema_test.go

[API/request/requests_schema_test.go](requests_schema_test.go)

源码声明　`TestSchemaKeywordsAreNotParameterNames`、`TestSchemaWireIsolationAndIntegers`、`TestGoogleNullableUnionDeterministic`、`TestStableToolOrderAndResponsesUser`、`BenchmarkBuildResponsesToolset`、`TestSchemaPreservesLiteralListsAndOmittedRequired`、`TestBuildNativeAnthropicSanitizesInputSchemaAndDetachesCaller`

### responses.go

[API/request/responses.go](responses.go) · api.request · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ResponseReasoning`、`ResponsesRequest`、`EnableNativePatch`、`NativePatch`、`rawJSON`、`BuildResponses`、`appendUnsupportedImageText`、`SetPromptCacheKey`、`PromptCacheKey`、`SetPromptCacheRetention`、`PromptCacheRetention`

引用方　`API/request` 包、`Core` 包

### runtime_context.go

[API/request/runtime_context.go](runtime_context.go) · api.request · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`labelRuntimeObservations`

引用方　`API/request` 包、`Core` 包

### runtime_context_test.go

[API/request/runtime_context_test.go](runtime_context_test.go) · api.request · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestRuntimeSectionsAndRemovalSurviveEveryWireProtocol`

导入　`API/request` 包、`Contracts/protocol` 包

### sanitizer.go

[API/request/sanitizer.go](sanitizer.go)

源码声明　`sameOrigin`、`normalizeToolCallID`、`sanitizeCrossProtocolToolIDs`

引用方　`API/request` 包、`Core` 包

### sanitizer_test.go

[API/request/sanitizer_test.go](sanitizer_test.go)

源码声明　`TestCrossProtocolContextSanitizerFiveHopSwitch`

导入　`Contracts/protocol` 包

### schema.go

[API/request/schema.go](schema.go)

源码声明　`IsGPTFamilyModel`、`IsGPTReasoningModel`、`IsGeminiFamilyModel`、`decodeSchemaNode`、`hasRegexLookaround`、`orderedTools`、`schemaFormat`、`SanitizeOpenAIToolSchema`、`sanitizeGoogleSchema`、`root`、`value`、`named`、`unionType`、`nullRequired`、`object`、`PrepareChatTools`

引用方　`API/request` 包、`Core` 包

### stage105_request_test.go

[API/request/stage105_request_test.go](stage105_request_test.go)

源码声明　`TestBuildNativeSkipsEmptySystemAndEmptyToolResultCacheControl`、`TestSanitizeCrossProtocolToolIDsUsesFIFOQueueForDuplicateForeignIDs`、`TestCloneValueDetachesStringMapAndMergeRequestOptionsPropagatesMarshalError`

导入　`Contracts/protocol` 包

### wave122_request_test.go

[API/request/wave122_request_test.go](wave122_request_test.go)

源码声明　`TestWave122UnansweredForeignToolCallDoesNotPoisonLaterSameIDResult`、`TestWave122MergeRequestOptionsPreservesStandardWireFields`

导入　`Contracts/protocol` 包

### wave97_sanitizer_test.go

[API/request/wave97_sanitizer_test.go](wave97_sanitizer_test.go)

源码声明　`TestWave97UntaggedLegacyDoesNotCrossIntoNamedProviderAndDiscoveryRequiresAssistantRole`
