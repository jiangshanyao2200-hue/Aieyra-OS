<!-- Path index maintained by docs/维护索引.mjs -->
# API/search · 代码地图

参见 [API/search/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### deepseek.go

[API/search/deepseek.go](deepseek.go)

源码声明　`DeepSeekWeb`、`deepSeekSource`、`sourceHits`、`parseDeepSeekWeb`

导入　`API/codec` 包、`Contracts/search` 包

引用方　`Core` 包

### deepseek_test.go

[API/search/deepseek_test.go](deepseek_test.go)

源码声明　`dsRoundTrip`、`RoundTrip`、`TestDeepSeekTools`

### search.go

[API/search/search.go](search.go) · api.search · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`WebSearchHit`、`WebSearchRound`、`WebSearchResult`、`Config`、`Client`、`utf8Prefix`、`hasControlChar`、`Kind`、`validGeminiSearchModel`、`defaultSearchTransport`、`New`、`searchModel`、`Search`、`Body`、`searchErrorCode`、`UnmarshalJSON` 等 30 项

导入　`API/catalog` 包、`API/codec` 包、`API/transport` 包、`Contracts/privacy` 包、`Contracts/protocol` 包、`Contracts/search` 包

引用方　`Core` 包

### search_numeric_error_test.go

[API/search/search_numeric_error_test.go](search_numeric_error_test.go)

源码声明　`TestGeminiNumericCodeErrorTriggersFallbackAndPreservesDiagnostic`

### search_test.go

[API/search/search_test.go](search_test.go) · api.search · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSearchTransportSourcesAndIsolation`、`TestFallbackRequiresExplicitUnsupportedAndRedactsErrors`、`TestSearchRedirectAndCancellationNeverFallback`、`TestSearchRequiresActualCompletionEvidence`、`TestSearchNewNormalizesGeminiAndOpenAIEndpoints`、`TestParseGeminiIncludesThoughtsTokenCountAndCacheBounds`、`TestQwenResponsesSearchPreservesModelAndEndpoint`

导入　`Contracts/protocol` 包

### stage107_search_test.go

[API/search/stage107_search_test.go](stage107_search_test.go)

源码声明　`TestGeminiSearchRejectsTraversalModelIdentifier`

导入　`Contracts/protocol` 包

### stage130_search_test.go

[API/search/stage130_search_test.go](stage130_search_test.go)

源码声明　`TestStage130SearchSharedTransportAndDeepSeekKeyValidation`、`TestStage130ParseOpenAIAndAnthropicUsageClampingAndCacheMiss`

### wave85_search_test.go

[API/search/wave85_search_test.go](wave85_search_test.go)

源码声明　`TestWave85SearchKindAndClientRejectControlCharsAndMalformedOrigins`

导入　`Contracts/protocol` 包
