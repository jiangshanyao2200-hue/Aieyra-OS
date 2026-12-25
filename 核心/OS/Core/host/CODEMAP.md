<!-- Path index maintained by docs/维护索引.mjs -->
# Core/host · 代码地图

参见 [Core/host/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### app.go

[Core/host/app.go](app.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Version`、`BuildID`、`SourceDigest`、`RuntimeDigest`、`BuiltAt`、`DesktopEdition`、`BuildProvenance`、`LoadSettings`、`DefaultConfigPath`、`LoadChatSettings`、`ConfigCandidates`、`ApplyModelOverride`、`PrintModels`、`LoadPrompts`、`ShowPrompt`、`PrintPrompts` 等 18 项

导入　`Contracts/storage` 包、`Core/platform` 包、`Core/userdata` 包、`Core` 包

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### app_test.go

[Core/host/app_test.go](app_test.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestConfigCandidatesOrder`、`TestUserConfigPathIsAbsolute`、`TestLoadSettingsExplicitWins`、`TestLoadSettingsFallsBackToUserConfigTarget`、`TestApplyModelOverride`、`TestLoadPromptsFromDir`、`TestVersionIsSet`

导入　`Core` 包

### browser_secret_other.go

[Core/host/browser_secret_other.go](browser_secret_other.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`runBrowserSecretWorker`

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### browser_secret_windows.go

[Core/host/browser_secret_windows.go](browser_secret_windows.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`runBrowserSecretWorker`

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### browser_secret_windows_test.go

[Core/host/browser_secret_windows_test.go](browser_secret_windows_test.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestBrowserSecretDesktopWorker`

### control_other.go

[Core/host/control_other.go](control_other.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`LaunchControlGUI`

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### control_paths_test.go

[Core/host/control_paths_test.go](control_paths_test.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestIndependentControlWindowIsRetired`

### control_windows.go

[Core/host/control_windows.go](control_windows.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`LaunchControlGUI`

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### desktop_bootstrap.go

[Core/host/desktop_bootstrap.go](desktop_bootstrap.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`RunDesktopMaintenance`、`RunDesktopWorker`、`OpenDesktopSettings`

导入　`Core` 包

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### desktop_bootstrap_test.go

[Core/host/desktop_bootstrap_test.go](desktop_bootstrap_test.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestDesktopWorkersDispatchBeforeModuleSelection`、`TestDesktopMaintenanceIsHandledWithoutStartingAWorkspace`

导入　`Core` 包

### install_windows.go

[Core/host/install_windows.go](install_windows.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`installerBaseline`、`installerArchiveLimit`、`installerManifest`、`InstallProgress`、`installVersion`、`installerManifestFrom`、`installDirectory`、`emptyInstallRoot`、`containsInstallPath`、`installStageParent`、`installerEntries`、`extractInstallFile`、`InstallWindows`、`installShortcuts`

导入　`Core/userdata` 包

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### managed_update.go

[Core/host/managed_update.go](managed_update.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`updateFile`、`updatePlan`、`updateDeviceName`、`updateMediaPath`、`updatePublicPrompt`、`updateProductPath`、`updatePromptSidecar`、`updateDatabaseName`、`spreadsheetThemePath`、`updatePublicConfig`、`updatePath`、`updateDigest`、`checkUpdateFiles`、`writeUpdateJSON`、`copyUpdateFile`、`loadUpdatePlan` 等 29 项

导入　`Contracts` 包、`Core/extensionhost` 包

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### managed_update_cli_test.go

[Core/host/managed_update_cli_test.go](managed_update_cli_test.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestManagedUpdateDualEntryAllowlist`

### managed_update_other.go

[Core/host/managed_update_other.go](managed_update_other.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`hideUpdateProcess`、`rejectUpdateHardlink`、`waitUpdateParent`

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### managed_update_test.go

[Core/host/managed_update_test.go](managed_update_test.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`testUpdatePlan`、`TestManagedUpdateTransactionAndRollback`、`TestManagedUpdateRecoveryPreservesLaterEdit`、`TestManagedUpdateRejectsConcurrentEdit`、`TestManagedUpdateRejectsCandidateTamper`、`TestManagedUpdatePartialJournalRecovery`、`TestManagedUpdateProtectsPersonalPaths`、`TestManagedUpdatePreservesFileAddedAfterBackup`、`TestManagedUpdateRejectsHardLink`、`TestManagedUpdatePublicDocumentsAndModulePaths`、`BenchmarkUpdatePath`

### managed_update_windows.go

[Core/host/managed_update_windows.go](managed_update_windows.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`hideUpdateProcess`、`rejectUpdateHardlink`、`waitUpdateParent`

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### regress_test.go

[Core/host/regress_test.go](regress_test.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestLoadSettingsExplicitMissingErrors`、`TestLoadPromptsExplicitMissingErrors`、`TestLoadPromptsAfterMigrationWithoutSource`、`TestSavePreservesFileKeyWhenEnvKey`

导入　`Core/userdata` 包、`Core` 包

### terminal_windows_test.go

[Core/host/terminal_windows_test.go](terminal_windows_test.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestIntegratedFirstLaunchCanOpenSettingsBeforeConfigExists`、`TestPrepareTerminalConsolePreservesPipes`

### win.go

[Core/host/win.go](win.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ConfigDirName`、`ElectronDir`、`findElectron`、`isSafeElectronName`、`LaunchConfigGUI`、`EnsureConsoleUTF8`、`AttachParentConsole`、`EnsureChatConsole`、`ReportStartupError`、`handleUsable`、`PrepareTerminalConsole`

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### win_other.go

[Core/host/win_other.go](win_other.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ConfigDirName`、`ElectronDir`、`LaunchConfigGUI`、`AttachParentConsole`、`EnsureConsoleUTF8`、`EnsureChatConsole`、`ReportStartupError`、`PrepareTerminalConsole`

引用方　`中枢/Core/cmd/aieyra-os` 包、`中枢/Core/desktop` 包

### win_test.go

[Core/host/win_test.go](win_test.go) · core.host · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestFindElectronUsesPathTxt`、`TestFindElectronFallsBackToConvention`、`TestFindElectronErrorIsActionable`、`TestFindElectronIgnoresDirectory`、`TestEnsureConsoleUTF8SetsCodePage`、`TestElectronDirReportsMissingConfig`

## 原路径记录

下列文件已不在本目录。原路径只用于核对历史，移动和退役情况见工程地图。

- `module_runtime.go`
- `module_runtime_other.go`
- `module_runtime_test.go`
- `module_runtime_windows.go`
- `workspace.go`
- `workspace_lease.go`
- `workspace_lease_test.go`
- `workspace_other.go`
- `workspace_windows.go`
- `workspace_windows_test.go`
