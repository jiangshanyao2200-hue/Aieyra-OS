<!-- Path index maintained by docs/维护索引.mjs -->
# API/catalog · 代码地图

参见 [API/catalog/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### catalog_test.go

[API/catalog/catalog_test.go](catalog_test.go) · api.catalog · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fixture`、`TestCatalogScopesProviderAndDetachesQueryResults`、`TestNativeModelNamesPreservePublisherAndVariantBoundaries`、`TestEndpointRulesRejectLookalikesAndUnexpectedRoutes`

导入　`API/catalog` 包、`Contracts/protocol` 包

### endpoints.go

[API/catalog/endpoints.go](endpoints.go) · api.catalog · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Provider`、`gatewayHost`、`GatewayGPTResponses`、`hasUnsafeURLChars`、`VerifiedGateway`、`bailianWorkspaceHost`、`VerifiedBailianEndpoint`

导入　`Contracts` 包

引用方　`API/adapter` 包、`API/catalog` 包、`API/images` 包、`API/search` 包、`API/videos` 包、`Core` 包

### image.go

[API/catalog/image.go](image.go)

源码声明　`ImageRoute`、`ResolveImageRoute`、`IsCanvasImageName`、`NativeImageOutput`、`CanvasNativeSize`

引用方　`API/adapter` 包、`API/catalog` 包、`API/images` 包、`API/search` 包、`API/videos` 包、`Core` 包

### image_test.go

[API/catalog/image_test.go](image_test.go)

源码声明　`TestImageRouteKeepsEndpointAndNativeTemplateBoundaries`

### muse.go

[API/catalog/muse.go](muse.go) · api.catalog · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`MuseKind`

引用方　`API/adapter` 包、`API/catalog` 包、`API/images` 包、`API/search` 包、`API/videos` 包、`Core` 包

### muse_test.go

[API/catalog/muse_test.go](muse_test.go) · api.catalog · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMuseCapabilitiesStayWithExactEndpointAndModel`

### query.go

[API/catalog/query.go](query.go) · api.catalog · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Entries`、`rule`、`ReviewedSpec`、`nativeModel`、`grokBuildVariant`、`capacity`、`lookup`

导入　`API/parameters` 包

引用方　`API/adapter` 包、`API/catalog` 包、`API/images` 包、`API/search` 包、`API/videos` 包、`Core` 包

### types.go

[API/catalog/types.go](types.go) · api.catalog · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Entry`、`ReasoningOption`、`Profile`、`Catalog`、`Parse`、`Count`、`rawJSON`、`detached`、`NativeModel`、`LookupProfile`、`Capacity`、`Rule`

导入　`API/parameters` 包

引用方　`API/adapter` 包、`API/catalog` 包、`API/images` 包、`API/search` 包、`API/videos` 包、`Core` 包
