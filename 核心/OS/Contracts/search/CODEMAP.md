<!-- Path index maintained by docs/维护索引.mjs -->
# Contracts/search · 代码地图

参见 [Contracts/search/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### result.go

[Contracts/search/result.go](result.go) · contracts.search · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`WebSearchRequest`、`WebSearchHit`、`WebSearchRound`、`Citation`、`WebSearchResult`、`Error`

导入　`Contracts/protocol` 包

引用方　`API/search` 包、`Tool/base/official/web_search/contract` 包、`Tool/base/official/web_search` 包

### stage114_safeurl_test.go

[Contracts/search/stage114_safeurl_test.go](stage114_safeurl_test.go)

源码声明　`TestSafeURLBlocksSSRFPrivateAndControlBypass`

### stage138_safeurl_test.go

[Contracts/search/stage138_safeurl_test.go](stage138_safeurl_test.go)

源码声明　`TestStage138SafeURLBlocksNonCanonicalIPsSpecialRangesAndMultiDots`

### text.go

[Contracts/search/text.go](text.go) · contracts.search · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`blockedSearchPrefixes`、`isNumericOrHexLabel`、`isBlockedSearchHost`、`SafeURL`、`PrefixBytes`

引用方　`API/search` 包、`Tool/base/official/web_search/contract` 包、`Tool/base/official/web_search` 包

### text_test.go

[Contracts/search/text_test.go](text_test.go)

源码声明　`TestPrefixBytesHandlesNegativeZeroAndUTF8Boundaries`
