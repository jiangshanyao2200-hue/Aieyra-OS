<!-- Path index maintained by docs/维护索引.mjs -->
# API/images · 代码地图

参见 [API/images/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### aieyra_test.go

[API/images/aieyra_test.go](aieyra_test.go)

源码声明　`canvasTestTransport`、`RoundTrip`、`TestAieyraCanvasParameters`

导入　`Contracts/protocol` 包、`Contracts` 包

### generator.go

[API/images/generator.go](generator.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Hooks`、`Generator`、`isLoopbackImageHost`、`hasHeaderControlChars`、`NewGenerator`

导入　`API/catalog` 包、`Contracts/protocol` 包

引用方　`Core` 包

### generator_test.go

[API/images/generator_test.go](generator_test.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestImageUnsupportedEditCannotSilentlyBecomeGeneration`、`TestPaidResponseIsRetainedBeforeValidationAndNeverRetried`、`TestImageSubmissionRequiresPersistedUnknownAndOutputValidator`、`TestImageDownloadDoesNotForwardCredentialsAndRedirectNeverFollows`、`TestImageUsageRequiresBothReportedSides`、`TestImageEditMultipartContentTypeAndFilename`

导入　`Contracts/protocol` 包

### muse_test.go

[API/images/muse_test.go](muse_test.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`museImageTransport`、`RoundTrip`、`TestMuseImageURLUsesMinimalFieldsAndNeverForwardsCredentials`

导入　`Contracts/protocol` 包

### recovery.go

[API/images/recovery.go](recovery.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`PaidResponseByteLimit`、`paidResponse`、`Recovery`、`readPaidResponse`、`receiptUsage`、`ReceiptUsage`、`disallowedImagePrefixes`、`isDisallowedImageIP`、`guardedImageRoundTripper`、`RoundTrip`、`unwrapImageHTTPTransport`、`isBlockedImageHost`、`isExplicitLocalOriginHost`、`safeImageTransport`、`Recover`

导入　`API/catalog` 包、`Contracts/protocol` 包

引用方　`Core` 包

### recovery_test.go

[API/images/recovery_test.go](recovery_test.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPaidURLRecoveryNeverResubmitsOrForwardsCredentials`、`TestPaidRecoveryRequiresAdmissionAndNeverFollowsRedirects`、`TestPaidReceiptUsageDoesNotTrustUnknownOriginsOrMuseEstimates`、`TestPaidRecoveryBlocksCrossOriginPrivateAndLoopbackSSRF`

导入　`Contracts/protocol` 包

### recovery_wave82_test.go

[API/images/recovery_wave82_test.go](recovery_wave82_test.go)

源码声明　`TestWave82DisallowedImageIPBlocksIPv6Tunnels`

### request.go

[API/images/request.go](request.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`sanitizeMultipartToken`、`imagePartMeta`、`requestBody`

导入　`Contracts/protocol` 包

引用方　`Core` 包

### stage107_images_test.go

[API/images/stage107_images_test.go](stage107_images_test.go)

源码声明　`TestRecoverBlocksHTTPSDowngradeAndTestNetIPs`、`TestGeneratorMarks3xxRedirectAsUnknownToPreventDoubleBilling`、`TestImagePartMetaStripsWindowsDirectoriesOnAllOS`

导入　`Contracts/protocol` 包

### stage118_images_test.go

[API/images/stage118_images_test.go](stage118_images_test.go)

源码声明　`noopRoundTripper`、`RoundTrip`、`TestStage118GeneratorRejectsControlCharsBeforeSubmit`、`TestStage118SanitizeMultipartTokenAndGuardedRoundTripper`

导入　`Contracts/protocol` 包

### stage130_ssrf_test.go

[API/images/stage130_ssrf_test.go](stage130_ssrf_test.go)

源码声明　`TestStage130SafeImageTransportUnwrapsTraceTransport`、`TestStage130GuardedImageRoundTripperNilBaseFailsClosed`

导入　`API/transport` 包

### usage.go

[API/images/usage.go](usage.go) · api.images · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ParseUsage`

导入　`Contracts/protocol` 包

引用方　`Core` 包

### wave97_generator_test.go

[API/images/wave97_generator_test.go](wave97_generator_test.go)

源码声明　`TestWave97NewGeneratorRejectsPlaintextRemoteHTTPAndAllowsLoopback`
