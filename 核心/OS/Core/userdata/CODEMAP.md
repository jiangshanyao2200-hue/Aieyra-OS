<!-- Path index maintained by docs/维护索引.mjs -->
# Core/userdata · 代码地图

参见 [Core/userdata/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### init.go

[Core/userdata/init.go](init.go) · core.userdata · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`lockName`、`ordinary`、`hasControlChars`、`rejectUnsafeRawPath`、`Init`、`initialize`、`validateConfig`、`writeMarker`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包、`Core/sessionservice` 包

引用方　`Core/host` 包、`Core` 包、`中枢/Core/editions` 包

### init_test.go

[Core/userdata/init_test.go](init_test.go) · core.userdata · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProfileInitAndRecovery`、`TestProfileRejectsUnknownFilesDamageAndActiveInitialization`、`TestProfileRejectsRedirectedDestination`

导入　`Contracts/storage` 包、`Core/sessionservice` 包

### installed_migrating_wave77_test.go

[Core/userdata/installed_migrating_wave77_test.go](installed_migrating_wave77_test.go)

源码声明　`TestWave77InstalledProfileRejectsMigratingAndUnknownStates`

导入　`Contracts/storage` 包

### installed_profile.go

[Core/userdata/installed_profile.go](installed_profile.go) · core.userdata · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`installedProfileFile`、`installationProfile`、`installedProfile`、`PrepareInstalledProfile`

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包

引用方　`Core/host` 包、`Core` 包、`中枢/Core/editions` 包

### inventory.go

[Core/userdata/inventory.go](inventory.go) · core.userdata · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`transferFile`、`inventory`、`legacyInventory`、`mapTarget`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`Core` 包、`中枢/Core/editions` 包

### junction_windows_test.go

[Core/userdata/junction_windows_test.go](junction_windows_test.go)

源码声明　`testProfileJunction`、`TestWindowsProfileRejectsJunction`、`TestWindowsMigrationRejectsJunction`、`TestWindowsMigrationRejectsNestedSourceJunction`、`TestWindowsProfileRejectsRedirectedBindings`

导入　`Contracts/storage` 包

### migrate.go

[Core/userdata/migrate.go](migrate.go) · core.userdata · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`migrationLock`、`journalName`、`transferWork`、`transferJournal`、`migrationHooks`、`Migrate`、`migrate`、`samePath`、`overlaps`、`sourceRoots`、`nonce`、`writeJSON`、`inventorySHA`、`readJournal`、`sourceReader`、`sourceHash` 等 24 项

导入　`Contracts/storage` 包、`Core/internal/privatefile` 包、`Core/platform` 包、`Core/sessionservice` 包

引用方　`Core/host` 包、`Core` 包、`中枢/Core/editions` 包

### migrate_test.go

[Core/userdata/migrate_test.go](migrate_test.go) · core.userdata · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`offlineHooks`、`migrationFixture`、`assertOriginals`、`TestMigrationPreservesOpaqueHistoryAndRepeatedMove`、`TestMigrationResumesEveryDurableBoundary`、`TestMigrationRefusesOwnersLocksAndOldProcesses`、`TestMigrationConflictsAndChangedSourceStayFenced`、`TestMigrationRefusesUnknownNonemptyAndOverlap`、`TestMigrationRejectsDestinationLink`、`TestMigrationCorruptCompletedReceiptCannotRedirect`、`TestMigrationLegacyMemoryAndFlatLayout`、`TestMigrationCancellationRetainsBothCopiesAndCannotUndoReady`、`TestMigrationKeepsActualComposerDraftScopeAcrossMoves`、`TestMigrationRoundTripMoveBackAndAncestorMove`、`TestMigrationPublishesWhenHardLinksUnsupportedAndNeverClobbersExisting`

导入　`Contracts/storage` 包、`Core/sessionservice` 包

### portable.go

[Core/userdata/portable.go](portable.go) · core.userdata · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`PreparePortable`、`preparePortable`、`writablePortable`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`Core` 包、`中枢/Core/editions` 包

### portable_test.go

[Core/userdata/portable_test.go](portable_test.go) · core.userdata · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPortableProfilesAreLocalAndRetainUserBytes`、`TestPortableLegacyAndUnknownDataAreNotMigratedImplicitly`、`TestPortableReadonlyFallbackIsStableAndPerInstallation`、`TestPortableResumesOwnInitializationAndRefusesDamagedMarker`、`TestPortableReadonlyFallbackFollowsExplicitMigration`、`TestPrepareInstalledProfileNormalizesRelativeDataRootAndPersistsAtomically`

导入　`Contracts/storage` 包

### stage128_userdata_test.go

[Core/userdata/stage128_userdata_test.go](stage128_userdata_test.go)

源码声明　`TestStage128RejectUnsafeRawPathBlocksMixedUNCAndNTDevice`

### stage134_migrate_acl_test.go

[Core/userdata/stage134_migrate_acl_test.go](stage134_migrate_acl_test.go)

源码声明　`TestStage134PublishMigrationFileFallbackPreservesExclusivity`

### userdata_wave75_test.go

[Core/userdata/userdata_wave75_test.go](userdata_wave75_test.go)

源码声明　`TestWave75ValidateConfigRejectsInvalidUTF8AndRedirect`、`TestWave75InstalledProfileRejectsUnknownFieldsTrailingAndControlChars`、`TestWave75PrepareInstalledProfileRejectsBlankStageAndUnsafePaths`、`TestWave75CancelMigrationRejectsBlankDestination`、`TestWave75PortableRejectsRelativeOrBlankUserDirAndControlInstall`、`TestWave75VerifyDestinationRejectsSymlinkedDirectory`
