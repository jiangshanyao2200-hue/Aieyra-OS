<!-- Path index maintained by docs/维护索引.mjs -->
# API/transport · 代码地图

参见 [API/transport/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### client.go

[API/transport/client.go](client.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`NewClient`、`customCATLSConfig`、`FinishEventStream`、`streamActivityKey`、`WithStreamActivity`、`activityTransport`、`RoundTrip`、`CloseIdleConnections`、`activityBody`、`Read`、`sessionKey`、`WithSession`、`SessionID`、`TurnState`、`NewTurnState`、`Get` 等 22 项

引用方　`API/codec` 包、`API/search` 包、`API/transport` 包、`Core` 包

### client_test.go

[API/transport/client_test.go](client_test.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestFinishEventStreamBoundsAnUnfinishedTrailer`、`TestRedirectDoesNotReplayCredentialsOrBody`、`TestSessionPartitionsAreStableAndHeadersAreScoped`、`TestHTTPErrorClassificationSurvivesWrapping`

### diagnostic.go

[API/transport/diagnostic.go](diagnostic.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`DiagnosticJSON`

引用方　`API/codec` 包、`API/search` 包、`API/transport` 包、`Core` 包

### errors.go

[API/transport/errors.go](errors.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`APIError`、`Error`、`Hint`、`ParseAPIError`、`gatewayStatusText`、`summarizeHTMLError`、`SummarizeHTMLError`、`RetryAfter`、`TransientRequestError`

引用方　`API/codec` 包、`API/search` 包、`API/transport` 包、`Core` 包

### errors_html_test.go

[API/transport/errors_html_test.go](errors_html_test.go)

源码声明　`TestParseAPIErrorSummarizesHTMLGatewayPages`

### messages_endpoint_test.go

[API/transport/messages_endpoint_test.go](messages_endpoint_test.go)

源码声明　`TestMessagesEndpointIsolation`

导入　`Contracts/protocol` 包

### request.go

[API/transport/request.go](request.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`DeepSeekBaseURL`、`NormalizeBaseURL`、`Connection`、`routePath`、`Endpoint`、`NewRequest`

导入　`API/adapter` 包、`Contracts/protocol` 包

引用方　`API/codec` 包、`API/search` 包、`API/transport` 包、`Core` 包

### request_test.go

[API/transport/request_test.go](request_test.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProtocolRoutesHeadersAndBody`、`TestRequestRejectsUnknownProtocolAndInvalidBodyBeforeIO`、`TestGoogleOfficialAuthAndEndpointNormalization`、`TestNormalizeBaseURL`

导入　`API/transport` 包、`Contracts/protocol` 包

### responses_ws.go

[API/transport/responses_ws.go](responses_ws.go)

源码声明　`ErrWSFallback`、`ResponsesWSTracker`、`NewResponsesWSTracker`、`Disabled`、`Disable`、`Record`、`IncrementalDelta`、`ResponsesWSURL`、`WSConn`、`DialResponsesWS`、`computeWSAccept`、`WriteText`、`writeFrame`、`ReadText`、`Close`、`BuildResponsesWSCreateFrame`

引用方　`API/codec` 包、`API/search` 包、`API/transport` 包、`Core` 包

### responses_ws_test.go

[API/transport/responses_ws_test.go](responses_ws_test.go)

源码声明　`TestResponsesWSClientHandshakeAndIncrementalFrame`、`TestResponsesWSFallbackOnNonUpgradeHTTP`

### trace.go

[API/transport/trace.go](trace.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Trace`、`traceTransport`、`traceFileLimit`、`CloseIdleConnections`、`RoundTrip`、`traceBody`、`Read`、`Close`

引用方　`API/codec` 包、`API/search` 包、`API/transport` 包、`Core` 包

### trace_test.go

[API/transport/trace_test.go](trace_test.go) · api.transport · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProviderTraceKeepsBodiesButNotHeaders`
