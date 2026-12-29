<!-- Path index maintained by docs/维护索引.mjs -->
# Core/platform · 代码地图

参见 [Core/platform/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### config-file.cjs

[Core/platform/config-file.cjs](config-file.cjs) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`TRANSIENT`、`isTransient`、`waitTransient`、`assertParentOrdinary`、`MAX_CONFIG_HASH_BYTES`、`versionOnce`、`version`、`unlinkLockWithRetry`、`openLockWithRetry`、`withWriteLock`、`replaceConfigFile`

导入　`Contracts/storage/ownership.cjs`

引用方　`Client/Desktop/host/center-revisions.cjs`、`Client/Desktop/host/module-order.cjs`、`Client/Desktop/host/plugins.cjs`、`Client/Desktop/host/profile.cjs`、`Client/Desktop/host/project-files.cjs`、`Client/Desktop/host/prompts.cjs`、`Client/Desktop/host/runtime-prompts.cjs`、`Client/Desktop/src/appearance-settings.cjs`、`Client/Desktop/src/catalog-store.cjs`、`Client/Desktop/src/config.cjs` 等 22 项

### layout.go

[Core/platform/layout.go](layout.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Layout`、`LegacyDataDir`、`ResolveLayout`、`ModuleRoot`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`Core/tools` 包、`Core/userdata` 包、`Core` 包、`中枢/Core/desktop` 包

### layout_test.go

[Core/platform/layout_test.go](layout_test.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestLayoutPreservesExistingPrivateRoots`

### paths.go

[Core/platform/paths.go](paths.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`isUnsafePlatformPath`、`AppRoot`、`ElectronPath`、`DefaultOSWorkdir`、`writableWorkdir`、`defaultOSWorkdir`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`Core/tools` 包、`Core/userdata` 包、`Core` 包、`中枢/Core/desktop` 包

### paths_test.go

[Core/platform/paths_test.go](paths_test.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestDefaultOSWorkdirHonoursOverrideAndCreatesIt`、`TestReadOnlyInstallationUsesWritableUserWorkspace`、`TestExplicitUnwritableWorkspaceNeverFallsBack`、`TestDefaultOSWorkdirLivesBesideTheApp`

### process.go

[Core/platform/process.go](process.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ShellWordName`、`Process`、`TerminalProcess`、`ProcessRequest`

引用方　`Core/host` 包、`Core/tools` 包、`Core/userdata` 包、`Core` 包、`中枢/Core/desktop` 包

### profile_processes.go

[Core/platform/profile_processes.go](profile_processes.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`profileProcess`、`ActiveProfileProcesses`、`splitProfileCommand`、`stripExtendedPathPrefix`、`matchingProfileProcesses`

引用方　`Core/host` 包、`Core/tools` 包、`Core/userdata` 包、`Core` 包、`中枢/Core/desktop` 包

### profile_processes_linux.go

[Core/platform/profile_processes_linux.go](profile_processes_linux.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`isIgnorableProcReadErr`、`profileProcesses`

引用方　`Core/host` 包、`Core/tools` 包、`Core/userdata` 包、`Core` 包、`中枢/Core/desktop` 包

### profile_processes_other.go

[Core/platform/profile_processes_other.go](profile_processes_other.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`profileProcesses`

引用方　`Core/host` 包、`Core/tools` 包、`Core/userdata` 包、`Core` 包、`中枢/Core/desktop` 包

### profile_processes_test.go

[Core/platform/profile_processes_test.go](profile_processes_test.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestProfileProcessExplicitConfigMustBeAnExactArgument`、`TestUnixShellStopAfterWaitAndLinuxProcTolerance`、`TestProfileProcessesDataFlagsApostrophesAndEmptyBounds`

### profile_processes_windows.go

[Core/platform/profile_processes_windows.go](profile_processes_windows.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`isSafeWindowsRoot`、`anchoredWindowsPowerShell`、`profileProcesses`

引用方　`Core/host` 包、`Core/tools` 包、`Core/userdata` 包、`Core` 包、`中枢/Core/desktop` 包

### shell_other.go

[Core/platform/shell_other.go](shell_other.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`setNonBlockingPTYSize`、`DefaultShell`、`DesktopDirectory`、`nativeShellProcess`、`StartShellProcess`、`Write`、`Stop`、`Wait`、`Close`、`Resize`

引用方　`Core/host` 包、`Core/tools` 包、`Core/userdata` 包、`Core` 包、`中枢/Core/desktop` 包

### shell_other_test.go

[Core/platform/shell_other_test.go](shell_other_test.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPTYTerminalEnvironment`

### shell_windows.go

[Core/platform/shell_windows.go](shell_windows.go) · core.platform · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`anchoredWindowsExecutable`、`DefaultShell`、`DesktopDirectory`、`windowsShellProcess`、`envKeyUpper`、`encodeWindowsEnvBlock`、`StartShellProcess`、`closeConsole`、`Write`、`Stop`、`Wait`、`Resize`、`Close`

导入　`Contracts/storage` 包

引用方　`Core/host` 包、`Core/tools` 包、`Core/userdata` 包、`Core` 包、`中枢/Core/desktop` 包

### shell_windows_test.go

[Core/platform/shell_windows_test.go](shell_windows_test.go)

源码声明　`TestWindowsShellProcessCloseClearsConsoleAndRejectsResize`、`TestWindowsEnvBlockEncodingAndNilInherit`、`utf16ToRunes`、`TestWindowsShellProcessConcurrentResizeWaitAndClose`、`TestWindowsShellProcessDoesNotMutateCallerEnvironment`

### shell_windows_wave82_test.go

[Core/platform/shell_windows_wave82_test.go](shell_windows_wave82_test.go)

源码声明　`syncBuffer`、`Write`、`TestWave82WindowsShellConcurrentWaitAndCloseNoInvalidHandle`

### stage131_shell_other_test.go

[Core/platform/stage131_shell_other_test.go](stage131_shell_other_test.go)

源码声明　`TestStage131NativeShellProcessKillsOrphanProcessGroupOnWait`

### wave100_platform_test.go

[Core/platform/wave100_platform_test.go](wave100_platform_test.go)

源码声明　`TestWave100PlatformPathsRejectsUNCAndControlChars`

### wave105_platform_test.go

[Core/platform/wave105_platform_test.go](wave105_platform_test.go)

源码声明　`TestWave105SplitProfileCommandEscapedQuotesAndExtendedPrefix`、`TestWave105DefaultShellIgnoresWritablePathHijackOnWindows`
