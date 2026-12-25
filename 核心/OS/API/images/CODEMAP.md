<!-- Path index maintained by docs/维护索引.mjs -->
# API/images · 代码地图

参见 [API/images/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### generator.go

[API/images/generator.go](generator.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Hooks`、`Generator`、`museImageSlots`、`NewGenerator`

导入　`API/catalog` 包、`Contracts/protocol` 包

引用方　`Core` 包

### generator_test.go

[API/images/generator_test.go](generator_test.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestImageUnsupportedEditCannotSilentlyBecomeGeneration`、`TestPaidResponseIsRetainedBeforeValidationAndNeverRetried`、`TestImageSubmissionRequiresPersistedUnknownAndOutputValidator`、`TestImageDownloadDoesNotForwardCredentialsAndRedirectNeverFollows`、`TestImageUsageRequiresBothReportedSides`

导入　`Contracts/protocol` 包

### muse_test.go

[API/images/muse_test.go](muse_test.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`museImageTransport`、`RoundTrip`、`TestMuseImageURLUsesMinimalFieldsAndNeverForwardsCredentials`

导入　`Contracts/protocol` 包

### recovery.go

[API/images/recovery.go](recovery.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`PaidResponseByteLimit`、`paidResponse`、`Recovery`、`readPaidResponse`、`receiptUsage`、`ReceiptUsage`、`Recover`

导入　`API/catalog` 包、`Contracts/protocol` 包

引用方　`Core` 包

### recovery_test.go

[API/images/recovery_test.go](recovery_test.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPaidURLRecoveryNeverResubmitsOrForwardsCredentials`、`TestPaidRecoveryRequiresAdmissionAndNeverFollowsRedirects`、`TestPaidReceiptUsageDoesNotTrustUnknownOriginsOrMuseEstimates`

导入　`Contracts/protocol` 包

### request.go

[API/images/request.go](request.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`requestBody`

导入　`Contracts/protocol` 包

引用方　`Core` 包

### usage.go

[API/images/usage.go](usage.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ParseUsage`

导入　`Contracts/protocol` 包

引用方　`Core` 包
