<!-- Path index maintained by docs/维护索引.mjs -->
# API/videos · 代码地图

参见 [API/videos/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### client.go

[API/videos/client.go](client.go) · api.videos · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`taskID`、`Hooks`、`Client`、`NewClient`、`Create`、`Status`、`request`、`DecodeTask`、`safeMediaURL`、`Download`

导入　`API/catalog` 包、`Contracts/protocol` 包

引用方　`Core` 包

### client_test.go

[API/videos/client_test.go](client_test.go) · api.videos · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fixtureTransport`、`RoundTrip`、`fixtureResponse`、`TestMuseVideoCreatePollAndMediaNeverMixIDsOrCredentials`、`TestMuseVideoUnknownSubmissionAndUnavailablePollNeverResubmit`、`TestMuseVideoRejectsBeforePaidBoundaryAndCapturesReceiptForOfflineRecovery`

导入　`Contracts/protocol` 包

### media.go

[API/videos/media.go](media.go) · api.videos · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Media`、`InspectMP4`

导入　`Contracts/protocol` 包

引用方　`Core` 包

### media_test.go

[API/videos/media_test.go](media_test.go) · api.videos · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`mediaBox`、`TestMP4InspectionReadsActualMetadataAndRejectsBrokenContainer`
