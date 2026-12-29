<!-- Path index maintained by docs/维护索引.mjs -->
# Core/extensionhost · 代码地图

参见 [Core/extensionhost/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### agent.go

[Core/extensionhost/agent.go](agent.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Agent`

导入　`Agent/contract` 包、`Core/modules` 包

引用方　`Core/host` 包、`Core` 包

### agent_test.go

[Core/extensionhost/agent_test.go](agent_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`bundledAgent`、`TestOfficialAgentsUseCompleteCommonPackageContract`、`TestAgentManifestCannotOmitGrantsOrChangeDefinitionIdentity`

导入　`Agent/contract` 包、`Agent/official` 包、`Core/modules` 包

### desktop.go

[Core/extensionhost/desktop.go](desktop.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Desktop`、`New`、`Context`、`Tool`、`nativeTool`

导入　`API/adapter` 包、`Agent/context/packaged` 包、`Core/modules` 包、`Halo/contract` 包、`Program/contract` 包、`Theme/contract` 包、`Tool/contract` 包、`Tool` 包

引用方　`Core/host` 包、`Core` 包

### desktop_test.go

[Core/extensionhost/desktop_test.go](desktop_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestAuthorExampleUsesSharedProgramContract`、`TestAuthorThemeUsesSharedCompatibilityAndRejectsMissingSlots`、`TestThemeAssetsUseCommonAdmissionAndVersionNegotiation`、`TestHaloUsesIndependentContractAndSharedPackageLifecycle`

导入　`Core/modules` 包

### legacy.go

[Core/extensionhost/legacy.go](legacy.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`isUNCSource`、`hasDotSegment`、`validateOrdinaryLegacySource`、`loadSource`

导入　`Contracts/storage` 包、`Core/modules` 包、`Program/contract` 包

引用方　`Core/host` 包、`Core` 包

### legacy_test.go

[Core/extensionhost/legacy_test.go](legacy_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`legacySource`、`TestLegacyProgramUsesCommonLifecycleAndOriginalReceipts`、`TestLegacyProgramRejectsIntegrityPathsAndBroadAuthority`、`TestLegacyNetworkIsExplicitAndRequiresCommonGrants`、`TestLegacyLoadSourceHandlesModernZipAndDirectoryWithAieyraSuffix`、`TestLegacyLoadSourceRejectsRelativeUNCAndRedirectedAieyraBeforeStat`

导入　`Core/modules` 包

### official.go

[Core/extensionhost/official.go](official.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`OfficialPackages`、`shippedPackages`、`officialDigests`

导入　`Agent/official` 包、`Core/modules` 包、`Halo/official` 包、`Program/official` 包、`Tool` 包

引用方　`Core/host` 包、`Core` 包

### official_agents_test.go

[Core/extensionhost/official_agents_test.go](official_agents_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`beforeFloatingPackage`、`TestOfficialEyraRetainsBeforeFloatingBindings`、`TestOfficialBrowserUpgradesBeforeFloatingBindings`、`officialCatalogSource`、`TestOfficialSpecialistsRetainPre114Bindings`、`TestOfficialCotaRetainsBeforeReportBindings`、`officialCatalogSnapshot`、`TestOfficialAgentCatalogAdmitsExactOwnerPackages`、`TestOfficialAgentCatalogRejectsForgedIdentityAndUnknownDigest`、`eyraBeforeRetiredNotesCleanup`、`TestOfficialEyraRetainsPreRetiredNotesCleanupBindings`、`eyraBeforeCodingManual`、`TestOfficialEyraRetainsPreCodingManualBindings`、`TestOfficialEyraRetainsPreWorkspaceManualBindings`、`TestOfficialEyraRetainsPrePromptCleanupBindings`、`assertOfficialEyraRetainsBindings` 等 18 项

导入　`Core/modules` 包

### official_browser_absent_test.go

[Core/extensionhost/official_browser_absent_test.go](official_browser_absent_test.go)

源码声明　`TestLightweightBrowserAbsent`

导入　`Program/official` 包

### official_browser_edition_test.go

[Core/extensionhost/official_browser_edition_test.go](official_browser_edition_test.go)

源码声明　`TestResearchBrowserProvisioned`

导入　`Core/modules` 包

### official_browser_lifecycle104_test.go

[Core/extensionhost/official_browser_lifecycle104_test.go](official_browser_lifecycle104_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOfficialBrowserUpgradePreLifecycle104Bindings`、`TestOfficialBrowserUpgradePreRecovery104Bindings`、`verifyFrozenBrowserUpgrade`

导入　`Core/modules` 包

### official_program_rework_upgrade_test.go

[Core/extensionhost/official_program_rework_upgrade_test.go](official_program_rework_upgrade_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCodingAndSurfaceUpgrade`、`TestOfficialFusedToolBindings`、`TestOfficialProgramReworkPreviousPackages`

导入　`Core/modules` 包

### official_program_upgrade_test.go

[Core/extensionhost/official_program_upgrade_test.go](official_program_upgrade_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestBundledNativeProgramsUpgradeWithoutRevivingRemovedOrDisabled`

导入　`Core/modules` 包

### official_programs_test.go

[Core/extensionhost/official_programs_test.go](official_programs_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`assertRetiredProgramUnavailable`、`TestRetiredProgramsAreNotProvisioned`、`TestNativeProgramDeclarationDoesNotGrantHostPrivileges`

导入　`Core/modules` 包

### official_programs_upgrade_test.go

[Core/extensionhost/official_programs_upgrade_test.go](official_programs_upgrade_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOfficialBrowserUpgradeFrom1156`、`TestOfficialBrowserUpgradeFrom1165`、`TestOfficialServersUpgradePreLifecycleFixBindings`、`TestOfficialServersUpgradeSharedShellBindings`、`TestOfficialWorkspaceRejoinsCoding`、`verifyOfficialProgramUpgrade`、`TestOfficialWorkspacePreviousInstalledPayloadUpgrade`

导入　`Core/modules` 包

### official_test.go

[Core/extensionhost/official_test.go](official_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOfficialHaloUsesSharedRegistryWithoutTrustingImportClaims`

导入　`Core/modules` 包

### official_tools_test.go

[Core/extensionhost/official_tools_test.go](official_tools_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOfficialToolsRegisterExactPayloadAndPreserveDisable`、`TestOfficialNativeToolRejectsModifiedPayloadAndOldHost`、`TestOfficialTerminalPreviousInstalledPayloadUpgrade`、`TestOfficialTerminalUpgradeBeforeTranscriptHandoff`

导入　`Core/modules` 包、`Tool` 包

### stage105_symlink_test.go

[Core/extensionhost/stage105_symlink_test.go](stage105_symlink_test.go)

源码声明　`TestValidateOrdinaryLegacySourceRejectsDotSegmentsBeforeClean`

### theme_sounds_test.go

[Core/extensionhost/theme_sounds_test.go](theme_sounds_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestThemeSoundPackageAdmission`

导入　`Core/modules` 包

### tools_test.go

[Core/extensionhost/tools_test.go](tools_test.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestToolPackagesRequireImplementationManualViewsAndExactPermissions`

导入　`Core/modules` 包

### wave101_extensionhost_test.go

[Core/extensionhost/wave101_extensionhost_test.go](wave101_extensionhost_test.go)

源码声明　`TestWave101LegacyIsUNCSourceRejectsDeviceAndControlChars`、`TestWave101ThemePackageRejectsCapabilities`

导入　`Core/modules` 包

### workbox.go

[Core/extensionhost/workbox.go](workbox.go) · core.extensionhost · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Workbox`

导入　`Core/modules` 包、`Tool/workbox` 包

引用方　`Core/host` 包、`Core` 包
