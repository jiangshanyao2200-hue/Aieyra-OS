<!-- Path index maintained by docs/维护索引.mjs -->
# Contracts/protocol · 代码地图

参见 [Contracts/protocol/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### accounting.go

[Contracts/protocol/accounting.go](accounting.go) · contracts.protocol · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`AdapterStamp`、`ServerToolUse`、`AgentUsage`、`CachePrefixTrace`、`AgentRequestTiming`

引用方　`API/adapter` 包、`API/catalog` 包、`API/codec` 包、`API/images` 包、`API/parameters` 包、`API/request` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Agent/coding` 包 等 32 项

### attachment.go

[Contracts/protocol/attachment.go](attachment.go) · contracts.protocol · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ComposerAttachment`

引用方　`API/adapter` 包、`API/catalog` 包、`API/codec` 包、`API/images` 包、`API/parameters` 包、`API/request` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Agent/coding` 包 等 32 项

### document_test.go

[Contracts/protocol/document_test.go](document_test.go)

源码声明　`TestReportDeliveryMetadataRoundTrip`、`TestCloneMessagesOwnsExtraContent`

### image.go

[Contracts/protocol/image.go](image.go) · contracts.protocol · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ImageEditInput`、`imageSizes`、`GeneratedImageByteLimit`、`ImageEditByteLimit`、`ImageRequest`、`ImageProviderError`、`Error`、`Validate`、`ImageUsage`

引用方　`API/adapter` 包、`API/catalog` 包、`API/codec` 包、`API/images` 包、`API/parameters` 包、`API/request` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Agent/coding` 包 等 32 项

### model.go

[Contracts/protocol/model.go](model.go) · contracts.protocol · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`RetryInfo`、`EventKind`、`Event`

引用方　`API/adapter` 包、`API/catalog` 包、`API/codec` 包、`API/images` 包、`API/parameters` 包、`API/request` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Agent/coding` 包 等 32 项

### schema.go

[Contracts/protocol/schema.go](schema.go) · contracts.protocol · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`SchemaObject`、`SchemaString`、`SchemaStrings`、`SchemaEnum`

引用方　`API/adapter` 包、`API/catalog` 包、`API/codec` 包、`API/images` 包、`API/parameters` 包、`API/request` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Agent/coding` 包 等 32 项

### snapshot.go

[Contracts/protocol/snapshot.go](snapshot.go) · contracts.protocol · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`CloneMessages`、`cloneCalls`

引用方　`API/adapter` 包、`API/catalog` 包、`API/codec` 包、`API/images` 包、`API/parameters` 包、`API/request` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Agent/coding` 包 等 32 项

### stage119_protocol_test.go

[Contracts/protocol/stage119_protocol_test.go](stage119_protocol_test.go)

源码声明　`TestStage119ImageRequestValidateHardening`

### stage130_usage_test.go

[Contracts/protocol/stage130_usage_test.go](stage130_usage_test.go)

源码声明　`TestStage130UsageUnmarshalClampsNegativeTokens`

### terminal.go

[Contracts/protocol/terminal.go](terminal.go) · contracts.protocol · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TerminalSession`、`TerminalOptions`、`TerminalSettingsVersion`、`TerminalSettingsRequest`、`TerminalSettingsResponse`、`TerminalAPIRequest`、`TerminalAPIConnection`、`TerminalAPIModel`、`TerminalAPIState`、`TerminalRunner`

引用方　`API/adapter` 包、`API/catalog` 包、`API/codec` 包、`API/images` 包、`API/parameters` 包、`API/request` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Agent/coding` 包 等 32 项

### text.go

[Contracts/protocol/text.go](text.go) · contracts.protocol · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ValidSingleLineText`

引用方　`API/adapter` 包、`API/catalog` 包、`API/codec` 包、`API/images` 包、`API/parameters` 包、`API/request` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Agent/coding` 包 等 32 项

### types.go

[Contracts/protocol/types.go](types.go) · contracts.protocol · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Message`、`ReasoningPart`、`PublicReasoning`、`ToolCall`、`FunctionCall`、`Usage`、`usageWire`、`UnmarshalJSON`、`MarshalJSON`、`CachedTokens`、`ImageAttachment`、`ToolDefinition`、`WorkspaceEvent`、`WorkspaceCursor`、`WorkspaceGreeting`、`WorkspaceDocument` 等 23 项

引用方　`API/adapter` 包、`API/catalog` 包、`API/codec` 包、`API/images` 包、`API/parameters` 包、`API/request` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Agent/coding` 包 等 32 项

### video.go

[Contracts/protocol/video.go](video.go) · contracts.protocol · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`VideoRequest`、`Validate`、`VideoTask`、`VideoProviderError`、`Error`、`GeneratedVideoByteLimit`

引用方　`API/adapter` 包、`API/catalog` 包、`API/codec` 包、`API/images` 包、`API/parameters` 包、`API/request` 包、`API/search` 包、`API/transport` 包、`API/videos` 包、`Agent/coding` 包 等 32 项

### video_test.go

[Contracts/protocol/video_test.go](video_test.go)

源码声明　`TestVideoRequestValidateRejectsControlModelAndCountsPromptRunes`
