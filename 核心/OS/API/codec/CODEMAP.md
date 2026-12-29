<!-- Path index maintained by docs/维护索引.mjs -->
# API/codec · 代码地图

参见 [API/codec/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### backend_activity_test.go

[API/codec/backend_activity_test.go](backend_activity_test.go) · api.codec · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestBodyStreamsBeforeReasoningItemCloses`、`TestReasoningEndNotBlockedByAnotherOutput`、`TestBodyActivityDoesNotReorderBodyOrReleaseTools`、`TestResponsesMixedMessageAndReasoningItemEmitsPublicText`

### chat.go

[API/codec/chat.go](chat.go) · api.codec · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ChatToolDefinition`、`InvalidToolResponseError`、`Error`、`MarshalJSON`、`isNormalChatFinish`、`ChatIdentity`、`ReadChatTools`、`readChatTools`、`streamProviderError`、`parseNonSSEJSONError`、`inspectNonSSEPayload`、`utf8Prefix`

导入　`API/transport` 包

引用方　`API/request` 包、`API/search` 包、`Core` 包

### chat_framing_test.go

[API/codec/chat_framing_test.go](chat_framing_test.go) · api.codec · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`chatFramingProbe`、`Read`、`chatFramingChunk`、`TestChatSingleNewlineStreamsBeforeNextChunk`、`TestChatMultilineSSEPreservesPayloadAndRequiresTerminal`、`TestChatToolsPreservesThoughtSignatureAcrossNullDeltaAndDeferredReasoningSig`、`TestReadChatToolsBoundedEventLimitAndLargeSingleLine`

### chat_text.go

[API/codec/chat_text.go](chat_text.go) · api.codec · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ChatChunk`、`maxChatTextStreamBytes`、`ReadChat`

引用方　`API/request` 包、`API/search` 包、`Core` 包

### deepseek_chat.go

[API/codec/deepseek_chat.go](deepseek_chat.go)

源码声明　`ReadDeepSeekChatTools`、`DeepSeekChatIdentity`

导入　`API/transport` 包

引用方　`API/request` 包、`API/search` 包、`Core` 包

### deepseek_chat_test.go

[API/codec/deepseek_chat_test.go](deepseek_chat_test.go)

源码声明　`TestDeepSeekChatInvalidBatch`、`TestDeepSeekChatInterruptedStream`、`TestDeepSeekChatAmbiguousFragments`

### deepseek_responses_test.go

[API/codec/deepseek_responses_test.go](deepseek_responses_test.go)

源码声明　`TestDeepSeekResponsesObjectArguments`

### dialect.go

[API/codec/dialect.go](dialect.go)

源码声明　`ProtocolResponses`、`DialectCompat`、`DefaultRelayDialect`、`ProtocolDialectError`、`Error`、`Unwrap`

导入　`Contracts/protocol` 包

引用方　`API/request` 包、`API/search` 包、`Core` 包

### gpt_gemini_codec_test.go

[API/codec/gpt_gemini_codec_test.go](gpt_gemini_codec_test.go)

源码声明　`TestChatToolDefinitionOmitsStrictFalseAndDefaultsParameters`、`TestReadChatToolsRetainsMessageExtraContent`、`TestReadGoogleCoalescesTextPreservesSignaturesAndEmitsReasoningDone`、`TestGoogleNativeFinishReasonsAndInlineErrors`

导入　`API/transport` 包

### late_text_and_gateway_error_test.go

[API/codec/late_text_and_gateway_error_test.go](late_text_and_gateway_error_test.go)

源码声明　`TestFourProtocolsPreserveLateTrailingBodyAfterToolCall`、`TestFourProtocolsDirtyHTMLAndEmptyPayloadSummaries`、`TestReadChatStreamErrorsAndNonSSEJSONAcrossAllProtocols`、`TestResponsesEnvelopeNumericErrorCodePreservesUsage`、`TestReadChatToolsTrailingStopNeverOverwritesRestrictiveFinish`

导入　`API/transport` 包

### native.go

[API/codec/native.go](native.go) · api.codec · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`unmarshalPreserveNumbers`、`compatResponseID`、`EmptyGoogleTextPart`、`nativeEvents`、`StringValue`、`parseNativeFloat`、`nativeIndex`、`Numeric`、`nativeTokenCount`、`NativeMessage`、`anthropicAPIError`、`ParseAnthropic`、`AnthropicUsage`、`ReadSSE`、`ReadAnthropic`、`googleEnvelope` 等 22 项

引用方　`API/request` 包、`API/search` 包、`Core` 包

### native_usage_test.go

[API/codec/native_usage_test.go](native_usage_test.go) · api.codec · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestNativeUsagePresenceSurvivesDecodeAndWorkerJSON`、`TestAnthropicThinkingUsageAliasUsesValidValue`、`TestReadAnthropicHandlesCitationsDeltaAndSplitMessageDelta`、`TestReadAnthropicPreservesStartUsageAndRejectsNegativeOrFabricatedZero`

### protocol_chaos_test.go

[API/codec/protocol_chaos_test.go](protocol_chaos_test.go)

源码声明　`TestProtocolChaosDirtyGatewayMatrix`、`TestCompatResponseIDUniqueAcrossRoundsAndDuplicateNativeToolIDs`

### responses.go

[API/codec/responses.go](responses.go) · api.codec · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`NewResponseDecoder`、`responsePart`、`responseItem`、`UnmarshalJSON`、`ResponseFeatures`、`ResponseError`、`ResponseEnvelope`、`UsageValue`、`Message`、`hasResponseControlByte`、`MessageWithFeatures`、`responseSSE`、`ReasoningEvents`、`responseTextBuffer`、`responseSlot`、`argsString` 等 36 项

导入　`API/transport` 包、`Contracts/protocol` 包

引用方　`API/request` 包、`API/search` 包、`Core` 包

### responses_args_test.go

[API/codec/responses_args_test.go](responses_args_test.go) · api.codec · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestToolArgumentsAgree`、`TestResponsesEmptyArgumentsDoneRetainsStreamUntilFinalValidation`、`TestResponsesGatewayZeroOrRepeatedDeltaSequenceNumbers`、`TestResponsesGatewayRewrittenResponseIDAndItemID`、`ContentMsg`、`TestResponsesContentPartSummaryAndRefusalIsolation`、`TestReadAnthropicPreserves64BitIntegerToolArgs`、`TestSSEBoundedLineAndEventByteLimits`、`TestResponsesSeqZeroConsecutiveIdenticalDeltasAndStrictDialect`、`TestResponsesDrainWaitsForLeadingOutputIndexZero`、`TestNativeStreamingAndNonStreaming64BitPrecisionParityAndCancelStop`、`TestResponsesSettleTextRepeatedCorrectionNeverPanics`

### responses_features_test.go

[API/codec/responses_features_test.go](responses_features_test.go)

源码声明　`TestResponsesRejectUntrustedNativeTools`、`TestResponsesNativePatchFragments`

### responses_reasoning_test.go

[API/codec/responses_reasoning_test.go](responses_reasoning_test.go) · api.codec · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestResponsesPublicReasoningArchiveRoundtrip`、`TestPublicReasoningLegacyAndMismatchedItemsRemainUnclassified`

### responses_replay_test.go

[API/codec/responses_replay_test.go](responses_replay_test.go)

源码声明　`TestResponsesReplayAfterZeroHeader`

### responses_test.go

[API/codec/responses_test.go](responses_test.go)

源码声明　`infiniteByteReader`、`Read`、`TestReadBoundedLineAbortsImmediatelyWithoutUnboundedDrain`、`TestNewResponseDecoderHandlesNilSendAndEnforcesBounds`

### stage101_bounds_test.go

[API/codec/stage101_bounds_test.go](stage101_bounds_test.go)

源码声明　`TestReadChatDropsOversizedLineAndEventWithoutSmuggling`、`TestReadChatSkipsEntireEventOnBufferOverflowWithoutSmuggling`、`TestReadChatToolsEnforces32MiBCumulativeTextCap`、`TestReadAnthropicEnforces32MiBCumulativeTextCap`、`TestReadGoogleEnforces32MiBCumulativeTextCap`、`TestResponseDecoderAccountsNonDoneItemPartText`

### stage112_bounds_test.go

[API/codec/stage112_bounds_test.go](stage112_bounds_test.go)

源码声明　`TestStage112ChatCodecBoundsToolNameExtraContentAndDetails`、`TestStage112GoogleUsageClampsNegativeTokensAndResponsesCapsDoneArgs`

### stage130_codec_test.go

[API/codec/stage130_codec_test.go](stage130_codec_test.go)

源码声明　`TestStage130ChatParallelToolCallsZeroArgAndDuplicateID`、`TestStage130AnthropicWhitespaceInputDeltaPreservesEmptyObject`、`TestStage130ResponseEnvelopeClampsNegativeUsage`

### stage138_chat_text_test.go

[API/codec/stage138_chat_text_test.go](stage138_chat_text_test.go)

源码声明　`TestStage138ReadChatCountsOversizedFramesAndNoDoneAfterError`

### streaming_alloc_test.go

[API/codec/streaming_alloc_test.go](streaming_alloc_test.go)

源码声明　`measureAllocBytes`、`TestStreamingCodecsAvoidQuadraticAllocations`

### tool_query.go

[API/codec/tool_query.go](tool_query.go)

源码声明　`ToolSearchCall`、`Valid`、`ReadToolSearchCall`

引用方　`API/request` 包、`API/search` 包、`Core` 包

### tool_query_test.go

[API/codec/tool_query_test.go](tool_query_test.go)

源码声明　`TestResponsesSearchCallBoundary`

### types.go

[API/codec/types.go](types.go) · api.codec · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Message`、`ToolCall`、`FunctionCall`、`Usage`、`ToolDefinition`、`Event`、`EventKind`、`ReadCompletionBody`、`inspectRawProviderPayload`、`DecodeCompletion`、`rawJSON`

导入　`API/transport` 包、`Contracts/protocol` 包

引用方　`API/request` 包、`API/search` 包、`Core` 包

### wave115_responses_test.go

[API/codec/wave115_responses_test.go](wave115_responses_test.go)

源码声明　`TestWave115ResponsesEnvelopeCapsOutputItemsToolCallsAndControlIDs`
