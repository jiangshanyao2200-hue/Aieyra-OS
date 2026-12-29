<!-- Path index maintained by docs/维护索引.mjs -->
# API/transport · 代码地图

参见 [API/transport/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### client.go

[API/transport/client.go](client.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`maxCustomCABytes`、`hasControlChar`、`isUnsafeLocalPath`、`NewClient`、`customCATLSConfig`、`FinishEventStream`、`streamActivityKey`、`WithStreamActivity`、`activityTransport`、`Unwrap`、`RoundTrip`、`CloseIdleConnections`、`activityBody`、`Read`、`sessionKey`、`WithSession` 等 26 项

引用方　`API/codec` 包、`API/images` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Core` 包

### client_test.go

[API/transport/client_test.go](client_test.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestFinishEventStreamBoundsAnUnfinishedTrailer`、`TestRedirectDoesNotReplayCredentialsOrBody`、`TestSessionPartitionsAreStableAndHeadersAreScoped`、`TestHTTPErrorClassificationSurvivesWrapping`

### diagnostic.go

[API/transport/diagnostic.go](diagnostic.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`DiagnosticJSON`

引用方　`API/codec` 包、`API/images` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Core` 包

### errors.go

[API/transport/errors.go](errors.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`jsonErrorCode`、`UnmarshalJSON`、`APIError`、`Error`、`Hint`、`parseAPIErrorBody`、`ParseAPIError`、`gatewayStatusText`、`summarizeHTMLError`、`SummarizeHTMLError`、`RetryAfter`、`TransientRequestError`

引用方　`API/codec` 包、`API/images` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Core` 包

### errors_html_test.go

[API/transport/errors_html_test.go](errors_html_test.go)

源码声明　`TestParseAPIErrorSummarizesHTMLGatewayPages`

### errors_numeric_code_test.go

[API/transport/errors_numeric_code_test.go](errors_numeric_code_test.go)

源码声明　`TestParseAPIErrorNumericCodeQuotaGuardHintsAndUTF8`、`TestParseAPIErrorGeminiArrayWrappedEnvelope`

### errors_test.go

[API/transport/errors_test.go](errors_test.go)

源码声明　`TestTransientRequestErrorClassifiesOverloadedAndCloudflareStatuses`、`TestRetryAfterTrimsWhitespaceAndParsesDates`

### messages_endpoint_test.go

[API/transport/messages_endpoint_test.go](messages_endpoint_test.go)

源码声明　`TestMessagesEndpointIsolation`

导入　`Contracts/protocol` 包

### request.go

[API/transport/request.go](request.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`DeepSeekBaseURL`、`NormalizeBaseURL`、`Connection`、`routePath`、`httpHeaderToken`、`isForbiddenAdapterHeader`、`Endpoint`、`NewRequest`

导入　`API/adapter` 包、`Contracts/protocol` 包

引用方　`API/codec` 包、`API/images` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Core` 包

### request_test.go

[API/transport/request_test.go](request_test.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProtocolRoutesHeadersAndBody`、`TestRequestRejectsUnknownProtocolAndInvalidBodyBeforeIO`、`TestGoogleOfficialAuthAndEndpointNormalization`、`TestNormalizeBaseURL`

导入　`API/transport` 包、`Contracts/protocol` 包

### responses_ws.go

[API/transport/responses_ws.go](responses_ws.go)

源码声明　`ErrWSFallback`、`wsRandRead`、`ResponsesWSTracker`、`NewResponsesWSTracker`、`Disabled`、`Disable`、`hashWSInputPrefix`、`Record`、`RecordInput`、`IncrementalDelta`、`ResponsesWSURL`、`WSConn`、`wsDialAddress`、`DialResponsesWS`、`hasWSHeaderValueControlChar`、`validateWSHandshakeRequest` 等 28 项

引用方　`API/codec` 包、`API/images` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Core` 包

### responses_ws_test.go

[API/transport/responses_ws_test.go](responses_ws_test.go)

源码声明　`TestResponsesWSClientHandshakeAndIncrementalFrame`、`TestResponsesWSFallbackOnNonUpgradeHTTP`、`TestResponsesWSHardeningPrefixIPv6ContinuationAndCancel`、`TestResponsesWSDialCancelDoesNotBlockOrMisclassifyFallback`、`TestResponsesWSStreamContinuityChineseUTF8CancelAndOverflowNoResubmit`、`TestResponsesWSPingPongBlockedWriteCancelAndLegacyRecordFallback`、`TestResponsesWSNon101SlowBodyDoesNotStallOrMisclassifyCancel`、`TestResponsesWSHandshakeRejectsCRLFAndDeduplicatesBeta`、`TestBuildResponsesWSCreateFrameRejectsNullAndPreservesInt64`、`TestResponsesWSCloseDeadlineControlFramesAndCancelSafety`

### stage101_ws_test.go

[API/transport/stage101_ws_test.go](stage101_ws_test.go)

源码声明　`TestWSReadTextContextHonorsContextDeadlineOnPongAndPreservesWriteDeadline`

### stage105_transport_test.go

[API/transport/stage105_transport_test.go](stage105_transport_test.go)

源码声明　`TestConnectionEndpointValidatesSchemeUserinfoAndGoogleModelPrefix`

导入　`Contracts/protocol` 包

### stage129_transport_test.go

[API/transport/stage129_transport_test.go](stage129_transport_test.go)

源码声明　`TestStage129UnsafeLocalPathAndNilGuards`、`roundTripFunc`、`RoundTrip`、`TestStage129WSHandshakeValidationAndHopByHopStrip`、`TestStage129WSRandReadFailureIsPropagated`、`TestStage129WSReadTextContextBoundsNonProgressFrames`

### trace.go

[API/transport/trace.go](trace.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Trace`、`traceTransport`、`traceFileLimit`、`Unwrap`、`CloseIdleConnections`、`RoundTrip`、`traceBody`、`Read`、`Close`

引用方　`API/codec` 包、`API/images` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Core` 包

### trace_test.go

[API/transport/trace_test.go](trace_test.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProviderTraceKeepsBodiesButNotHeaders`、`TestTraceBodyFinishEventStreamNoRace`、`orderCheckReadCloser`、`Read`、`Close`、`TestTraceBodyClosesUnderlyingBeforeTraceFileAndIsIdempotent`

### transport_stage85_test.go

[API/transport/transport_stage85_test.go](transport_stage85_test.go)

源码声明　`TestEndpointRejectsModelDotSegmentTraversalAndInvalidBase`、`TestNewRequestTrimsAPIKeyAndOmitsEmptyProtocolHeaders`、`TestNewClientTransportUnwrapsToHTTPTransport`、`TestWSConnWriteTextContextHonorsDeadlineOnStalledPeer`

导入　`Contracts/protocol` 包

### wave85_transport_test.go

[API/transport/wave85_transport_test.go](wave85_transport_test.go)

源码声明　`TestWave85CustomCATLSRejectsUNCSymlinkAndOversized`、`TestWave85TurnStateAndProviderHeadersRejectControlChars`、`TestWave85NewRequestValidatesBaseURLModelAndControlChars`

导入　`Contracts/protocol` 包

### wave87_ws_request_test.go

[API/transport/wave87_ws_request_test.go](wave87_ws_request_test.go)

源码声明　`recordingDeadlineConn`、`SetWriteDeadline`、`lastWriteDeadline`、`TestWave87WSWriteFrameCancelLeavesZeroDeadline`、`TestWave87WSReadTextRejectsNonZeroRSVAndUnknownOpcodes`、`TestWave87RequestRejectsBaseURLQueryAndProtectedAdapterHeaders`

导入　`API/adapter` 包、`Contracts/protocol` 包
