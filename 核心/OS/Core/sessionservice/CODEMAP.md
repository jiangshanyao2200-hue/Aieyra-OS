<!-- Path index maintained by docs/维护索引.mjs -->
# Core/sessionservice · 代码地图

参见 [Core/sessionservice/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### archive.go

[Core/sessionservice/archive.go](archive.go) · core.sessionservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`IDExpression`、`MaxArchiveBytes`、`idPattern`、`Record`、`Recovery`、`Path`、`NewPath`、`Encode`、`ensureArchiveRegularFileInRoot`、`ensureArchiveRegularFile`、`Append`、`Replay`、`ReplayMemory`、`replay`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/userdata` 包、`Core` 包、`中枢/Core/editions` 包

### archive_test.go

[Core/sessionservice/archive_test.go](archive_test.go) · core.sessionservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestReplayRepairsOnlyUnterminatedTailAndKeepsRejectedBytes`、`TestAppendRejectsInvalidRecordWithoutOpeningOrChangingArchive`、`TestAppendRejectsMultilineNewlineInjectionAndSymlinks`

### archive_wave82_test.go

[Core/sessionservice/archive_wave82_test.go](archive_wave82_test.go)

源码声明　`TestWave82ReplayDoesNotGrowArchivePastMaxArchiveBytes`

### catalog.go

[Core/sessionservice/catalog.go](catalog.go) · core.sessionservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`hasControlChar`、`isUnsafeDirPath`、`MaxCatalogBytes`、`catalogFile`、`Identity`、`IdentifiedSession`、`Catalog`、`Validate`、`catalogBytes`、`catalogDigest`、`LoadCatalog`、`CommitCatalog`

导入　`Contracts/storage` 包

引用方　`Core/userdata` 包、`Core` 包、`中枢/Core/editions` 包

### catalog_test.go

[Core/sessionservice/catalog_test.go](catalog_test.go) · core.sessionservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`catalogFixture`、`SessionIdentity`、`TestCatalogCommitReopenAndStaleWriterPreservePayload`、`TestCatalogRejectsCrossSessionArchiveAndBrokenPointers`、`TestCatalogDoesNotReplaceBlockedPointer`

### cleanup.go

[Core/sessionservice/cleanup.go](cleanup.go) · core.sessionservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Target`、`CleanupStep`、`Retained`、`CleanupReceipt`、`cleanupDir`、`cleanupPath`、`readCleanup`、`ReadCleanup`、`saveCleanup`、`validateTargets`、`Cleanup`

引用方　`Core/userdata` 包、`Core` 包、`中枢/Core/editions` 包

### cleanup_test.go

[Core/sessionservice/cleanup_test.go](cleanup_test.go) · core.sessionservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCleanupResumesCompletedStepsAndPreservesUnownedFiles`、`TestCleanupRejectsInconsistentCompletedReceipt`、`TestCleanupRejectsCaseVariantCleanupDirTarget`

### lock_other.go

[Core/sessionservice/lock_other.go](lock_other.go) · core.sessionservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`InUse`、`Lock`、`OpenLocked`

引用方　`Core/userdata` 包、`Core` 包、`中枢/Core/editions` 包

### lock_test.go

[Core/sessionservice/lock_test.go](lock_test.go)

源码声明　`TestOpenLockedExcludesConcurrentOwnerAndRejectsNonRegular`

### lock_windows.go

[Core/sessionservice/lock_windows.go](lock_windows.go) · core.sessionservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`InUse`、`Lock`、`OpenLocked`

引用方　`Core/userdata` 包、`Core` 包、`中枢/Core/editions` 包

### records.go

[Core/sessionservice/records.go](records.go) · core.sessionservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`MaxRecordBytes`、`RecordFile`、`path`、`regular`、`Read`、`Write`、`ReadRecord`、`WriteRecord`、`LoadRecordDirectory`、`readBoundedFromRoot`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/userdata` 包、`Core` 包、`中枢/Core/editions` 包

### records_test.go

[Core/sessionservice/records_test.go](records_test.go) · core.sessionservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`recordFixture`、`fixtureRecord`、`TestRecordReplacementPreservesOpenReaderAndRejectsInvalidWrites`、`TestRecordDirectoryRejectsDamagedSelectedFileWithoutPartialResults`、`TestRecordRejectsLinksDirectoriesOversizeAndEscapingName`

导入　`Core/internal/privatefile` 包

### stage126_sessionservice_test.go

[Core/sessionservice/stage126_sessionservice_test.go](stage126_sessionservice_test.go)

源码声明　`TestStage126SessionServiceRejectsMixedUNCAndNTDevicePaths`、`TestStage126SessionServiceArchiveAndRecordsRoundTrip`

### wave86_sessionservice_test.go

[Core/sessionservice/wave86_sessionservice_test.go](wave86_sessionservice_test.go)

源码声明　`wave86Session`、`SessionIdentity`、`TestWave86CatalogCleanupRecordsRejectUNCControlCharsAndFixedTempCollision`
