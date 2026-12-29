<!-- Path index maintained by docs/维护索引.mjs -->
# Contracts/storage · 代码地图

参见 [Contracts/storage/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### migration.cjs

[Contracts/storage/migration.cjs](migration.cjs) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`barrier`、`key`、`isSafeMigrationPath`、`read`、`resolve`、`receivedProfile`

导入　`Contracts/storage/origins.cjs`、`Contracts/storage/ownership.cjs`

引用方　`Client/Desktop/host/first-run.cjs`、`Client/Desktop/test/contracts-storage-stage107.test.cjs`、`Client/Desktop/test/storage-contract-wave111.test.cjs`、`Contracts/storage/profile.cjs`

### migration.go

[Contracts/storage/migration.go](migration.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`MigrationReceiptFile`、`migrationSHA`、`Migration`、`ReadMigration`、`ResolveConfig`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### origins.cjs

[Contracts/storage/origins.cjs](origins.cjs) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`file`、`key`、`normalized`、`readBounded`、`DOC_KEYS`、`MAP_KEYS`、`read`、`relocate`

导入　`Contracts/storage/ownership.cjs`

引用方　`Client/Desktop/test/contracts-storage-stage107.test.cjs`、`Client/Desktop/test/contracts-storage-wave64.test.cjs`、`Client/Desktop/test/profile-boundary.test.cjs`、`Client/Desktop/test/storage-contract-wave111.test.cjs`、`Contracts/storage/migration.cjs`、`Contracts/storage/profile.cjs`

### origins.go

[Contracts/storage/origins.go](origins.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`OriginsFile`、`Origin`、`OriginDocument`、`originSet`、`cleanOriginPath`、`originKey`、`hasASCIIControl`、`isNTObjectPrefix`、`ValidateOrigins`、`readOrigins`、`Relocate`、`Origins`、`PreviousPaths`、`previousPaths`、`IdentityConfig`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### origins_test.go

[Contracts/storage/origins_test.go](origins_test.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOriginMappingPreservesUnicodeSuffixAndExternalPaths`、`TestPreviousPathsExcludeShadowedMappingsAndRetainAllMovedIdentities`、`TestOriginRelocateBlocksPosixBackslashTraversalAndPreservesUNC`、`TestOriginRelocateBlocksWindowsADSNULStrictDecodeCanonicalSortAndUNCPreviousPaths`

### ownership.cjs

[Contracts/storage/ownership.cjs](ownership.cjs) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`barrier`、`key`、`checkPath`、`available`、`enter`

引用方　`Client/Desktop/host/center-revisions.cjs`、`Client/Desktop/host/first-run.cjs`、`Client/Desktop/host/growth-device.cjs`、`Client/Desktop/host/image-library.cjs`、`Client/Desktop/host/module-order.cjs`、`Client/Desktop/host/request-records.cjs`、`Client/Desktop/src/agent-computer.cjs`、`Client/Desktop/src/catalog-store.cjs`、`Client/Desktop/src/matrix-window-profile.cjs`、`Client/Desktop/src/paths.cjs` 等 27 项

### ownership.go

[Contracts/storage/ownership.go](ownership.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`MigrationBarrier`、`OwnerDirectory`、`Owner`、`ownerLease`、`ownerLeases`、`CheckAvailable`、`Enter`、`enterProfile`、`Owners`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### ownership_test.go

[Contracts/storage/ownership_test.go](ownership_test.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProfileOwnershipRefcountsAndMigrationBarrier`、`TestProfileOwnersIncludeNodeAndReleaseAfterExit`、`TestOwnersIgnoresDotTempStagingFilesAndRejectsOversized`

### paths.cjs

[Contracts/storage/paths.cjs](paths.cjs) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`path`、`definition`、`areas`、`root`、`describe`

导入　`Contracts/storage/profile.cjs`

引用方　`Client/Desktop/host/mod-packages.cjs`、`Client/Desktop/host/modules/registry.cjs`、`Client/Desktop/host/plugins.cjs`、`Client/Desktop/host/request-records.cjs`、`Client/Desktop/host/servers-program.cjs`、`Client/Desktop/src/paths.cjs`、`Client/Desktop/test/host-servers-wave118.test.cjs`、`Client/Desktop/test/request-records.test.cjs`、`Program/os/servers/service.cjs`、`中枢/AIDEBUG/agent-canvas-fixture.mjs` 等 17 项

### paths.go

[Contracts/storage/paths.go](paths.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`definition`、`Area`、`Mount`、`areas`、`byID`、`init`、`Root`、`RootInLayout`、`Describe`、`Paths`、`Resolve`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### paths_test.go

[Contracts/storage/paths_test.go](paths_test.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPrivateAreasResolveWithoutCreatingOrMovingData`

### process_other.go

[Contracts/storage/process_other.go](process_other.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ProcessAbsent`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### process_windows.go

[Contracts/storage/process_windows.go](process_windows.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ProcessAbsent`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### products.go

[Contracts/storage/products.go](products.go)

源码声明　`GeneratedRoot`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### products_test.go

[Contracts/storage/products_test.go](products_test.go)

源码声明　`TestGeneratedRootIsolatesProfilesAndInstallations`

### profile.cjs

[Contracts/storage/profile.cjs](profile.cjs) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`marker`、`key`、`readMarker`、`bind`、`scope`、`previousRoots`、`use`

导入　`Contracts/storage/migration.cjs`、`Contracts/storage/origins.cjs`、`Contracts/storage/ownership.cjs`

引用方　`Client/Desktop/host/attachments.cjs`、`Client/Desktop/host/center-revisions.cjs`、`Client/Desktop/host/composer-draft.cjs`、`Client/Desktop/host/image-library.cjs`、`Client/Desktop/host/main.cjs`、`Client/Desktop/host/runtime-prompts.cjs`、`Client/Desktop/src/config.cjs`、`Client/Desktop/src/main.cjs`、`Client/Desktop/src/paths.cjs`、`Client/Desktop/src/resources.cjs` 等 28 项

### profile.go

[Contracts/storage/profile.go](profile.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ProfileMarker`、`ProfileSchema`、`Marker`、`Profile`、`profileID`、`profiles`、`pathKey`、`ParseMarker`、`ReadMarker`、`legacyProfile`、`Bind`、`Inspect`、`Bound`、`profileRootBound`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### profile_path.go

[Contracts/storage/profile_path.go](profile_path.go)

源码声明　`IsUnsafeLocalPath`、`isUncOrDevicePath`、`hasDotDotSegment`、`CheckProfilePath`、`IsRedirectedEntry`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### profile_test.go

[Contracts/storage/profile_test.go](profile_test.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`profileFixture`、`TestProfileBindingAndScopeStayIsolated`、`TestProfileDamageCannotFallBackToLegacy`、`makeRedirectedDir`、`TestRedirectedRootRejectedEvenWhenMetadataAbsent`、`TestResolveConfigRejectsEmptyAndReadMigrationValidatesHexSHA`

### redirect_other.go

[Contracts/storage/redirect_other.go](redirect_other.go)

源码声明　`redirected`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### redirect_windows.go

[Contracts/storage/redirect_windows.go](redirect_windows.go)

源码声明　`redirectTag`、`windowsLookupPath`、`redirected`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### redirect_windows_test.go

[Contracts/storage/redirect_windows_test.go](redirect_windows_test.go)

源码声明　`TestWindowsProfileRedirectTags`、`TestWindowsLookupPathHandlesTrailingSlashAndLongPaths`

### scope.go

[Contracts/storage/scope.go](scope.go) · contracts.storage · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`resourceScope`、`Use`、`Active`

引用方　`Core/extensionhost` 包、`Core/host` 包、`Core/memoryservice` 包、`Core/modules` 包、`Core/platform` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包、`Tool/base/official/apply_patch` 包、`Tool/base/official/fs` 包 等 19 项

### stage107_storage_test.go

[Contracts/storage/stage107_storage_test.go](stage107_storage_test.go)

源码声明　`TestCheckProfilePathRejectsUNCDeviceAndDotDotSegments`

### stage126_path_test.go

[Contracts/storage/stage126_path_test.go](stage126_path_test.go)

源码声明　`TestStage126IsUnsafeLocalPathAndCheckProfilePath`

### wave111_storage_test.go

[Contracts/storage/wave111_storage_test.go](wave111_storage_test.go)

源码声明　`TestWave111PreAbsCheckProfilePathRejectsDotDotAndNTPrefix`、`TestWave111ReadMigrationRejectsDotDotInMigrationFields`、`TestWave111OriginsRejectsControlCharsAndNTObjectPrefix`

### wave86_storage_test.go

[Contracts/storage/wave86_storage_test.go](wave86_storage_test.go)

源码声明　`TestWave86CheckProfilePathRejectsControlCharsBeforeTrim`、`TestWave86ReadMigrationRejectsUNCAndControlCharDestinations`
