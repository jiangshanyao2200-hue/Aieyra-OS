<!-- Path index maintained by docs/维护索引.mjs -->
# Core/modules · 代码地图

参见 [Core/modules/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### defaults.go

[Core/modules/defaults.go](defaults.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`errRegistryBusy`、`registryWriteWait`、`lockRegistry`、`waitForRegistry`、`storeObject`、`ensureDefaults`、`defaultUpdate`

导入　`Contracts/storage` 包

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### defaults_test.go

[Core/modules/defaults_test.go](defaults_test.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`defaultFixture`、`withDefaults`、`registryBytes`、`TestDefaultsRegisterDependencyGraphOnceAndRetainRemovedObjects`、`TestDefaultsMigrateLegacyRegistryWithoutReplacingUserState`、`TestNewDefaultDoesNotReviveDisabledOrRemovedDependency`、`TestNewCompiledDefaultDoesNotUpdateExistingBinding`、`TestDefaultsFailureAndCancellationDoNotCommitPartialRegistry`、`TestDefaultsDeferUnsupportedHostWithoutConsumingRegistration`、`TestDefaultsRejectCompleteGraphCyclesAtomically`、`TestDefaultsDeferUnsupportedDependenciesTransitively`、`TestDefaultsConcurrentFirstReadersShareOneRegistration`、`TestDefaultsCancelWhileAnotherWriterHoldsRegistry`、`TestDefaultsReaderWaitsForSlowFirstCommit`、`TestLockRegistryRejectsUNCAndDecodeManifestRejectsCaseCollisionsControlsAndBlank`

### files_unix.go

[Core/modules/files_unix.go](files_unix.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`linked`、`singleFile`

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### files_windows.go

[Core/modules/files_windows.go](files_windows.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`isNameSurrogateReparseTag`、`linked`、`singleFile`

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### host.go

[Core/modules/host.go](host.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`toolScope`、`httpsOriginHost`、`cgnatPrefix`、`isRestrictedOriginAddr`、`validHTTPSOrigin`、`validScope`

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### host_test.go

[Core/modules/host_test.go](host_test.go)

源码声明　`TestValidScopeRejectsCSPInjectionNetworkOrigins`

### lock_unix.go

[Core/modules/lock_unix.go](lock_unix.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`openRegistryLockFile`、`lockFile`、`lockContended`

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### lock_windows.go

[Core/modules/lock_windows.go](lock_windows.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`openRegistryLockFile`、`lockFile`、`lockContended`

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### manager.go

[Core/modules/manager.go](manager.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Release`、`Installed`、`receipt`、`registry`、`Snapshot`、`Request`、`Result`、`Manager`、`New`、`read`、`write`、`directory`、`installedManifests`、`check`、`Inspect`、`OfficialCatalogError` 等 22 项

导入　`Core/internal/privatefile` 包

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### manager_test.go

[Core/modules/manager_test.go](manager_test.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`testHost`、`fixture`、`checked`、`install`、`mutate`、`TestInstallWaitsForRegistryWriter`、`TestLifecyclePersistsReplayAndRollback`、`TestDependencySnapshotsAndAtomicRejection`、`TestRevisionDigestAndPermissionGuards`、`TestPublisherSignatureAndContinuity`、`TestUntrustedPathsIntegrityAndInterruptedImport`、`TestOptionalDisabledDependencyAndCorruptRollback`、`TestRollbackPrunesExcessGrantsAndGuardsMissingPreviousPermission`、`BenchmarkManifestValidate`、`TestManifestRejectsDirectoryCaseAndPrefixCollisions`、`TestEnableRejectsOptionalDependencyCycle` 等 17 项

### manifest.go

[Core/modules/manifest.go](manifest.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Schema`、`MaxFiles`、`MaxBytes`、`MaxManifest`、`idPattern`、`publisherPattern`、`platformPattern`、`digestPattern`、`reservedName`、`isWindowsReservedBase`、`File`、`Dependency`、`Permission`、`View`、`DataContract`、`Signature` 等 31 项

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### object.go

[Core/modules/object.go](object.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`LoadObject`

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### package.go

[Core/modules/package.go](package.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Package`、`loadSource`、`isUNCSource`、`ReadSourceFile`、`ordinaryPath`、`boundedRead`、`newPackageCollector`、`readZipArchive`、`LoadZipBytes`、`Load`、`FromFiles`、`write`

导入　`Contracts/storage` 包

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### read_snapshot_test.go

[Core/modules/read_snapshot_test.go](read_snapshot_test.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestRegistryReaderDoesNotBlockAtomicActivation`

导入　`Core/internal/privatefile` 包

### retired_test.go

[Core/modules/retired_test.go](retired_test.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestWithdrawnPackageCannotBeDiscoveredOrExecutedAndRetainsData`

### sdk_signing_test.go

[Core/modules/sdk_signing_test.go](sdk_signing_test.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSDKSignaturesMatchCoreForEverySampleAndOptionalFields`

### snapshot.go

[Core/modules/snapshot.go](snapshot.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Resolution`、`ResolveSnapshot`、`validateRelease`、`relock`、`resolve`

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### snapshot_test.go

[Core/modules/snapshot_test.go](snapshot_test.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestResolveSnapshotRetainsOneRevisionAndStillValidatesObjects`

### stage113_manifest_test.go

[Core/modules/stage113_manifest_test.go](stage113_manifest_test.go)

源码声明　`TestDecodeManifestRejectsNestedDuplicateKeysAndAllowsMixedCaseFileNames`

### stage126_modules_test.go

[Core/modules/stage126_modules_test.go](stage126_modules_test.go)

源码声明　`TestStage126FileNameBlocksExtendedWindowsReservedDeviceNames`、`TestStage126LockRegistryRejectsNonRegularLockAndAcquiresCleanly`

### version.go

[Core/modules/version.go](version.go) · core.modules · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`version`、`parseVersion`、`compare`、`Satisfies`

引用方　`Core/extensionhost` 包、`Core` 包、`中枢/Core/desktop` 包

### wave100_modules_test.go

[Core/modules/wave100_modules_test.go](wave100_modules_test.go)

源码声明　`TestWave100ValidScopeBlocksLoopbackPrivateLinkLocalCGNATAndLocalhost`、`TestWave100PackageCollectorEnforcesExactMaxFilesAndRejectsControlPath`

### wave105_modules_test.go

[Core/modules/wave105_modules_test.go](wave105_modules_test.go)

源码声明　`TestWave105GrantedRejectsDuplicatesAndEnableStoresCanonicalGrants`、`TestWave105LoadDirWalksOpenRootCleanly`
