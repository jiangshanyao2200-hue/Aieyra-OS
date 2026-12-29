<!-- Path index maintained by docs/维护索引.mjs -->
# Core/tools · 代码地图

参见 [Core/AGENTS.md](../AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### install-ripgrep.ps1

[Core/tools/install-ripgrep.ps1](install-ripgrep.ps1) · core · 环0 · 自有源码，顶部注释链由本工具维护

区域：初始化与声明；直接阅读源码。

### shell_guard.go

[Core/tools/shell_guard.go](shell_guard.go) · core · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`isPosixShellName`、`isPowerShellCommandFlag`、`isPowerShellEncodedFlag`、`decodePowerShellEncodedCommand`、`posixShellScriptIndex`、`shellVariable`、`rawDisk`、`CatastrophicCommand`、`CatastrophicCommandWithEnv`、`cloneVars`、`isPosixShellCmdFlag`、`supportsPowerShellWhatIf`、`supportsWindowsHelpSlash`、`hasDryRunFlag`、`extractCommandSubstitutions`、`unescapeBacktickBody` 等 30 项

导入　`Core/platform` 包

引用方　`Core` 包

### shell_guard_test.go

[Core/tools/shell_guard_test.go](shell_guard_test.go)

源码声明　`TestProtectedHomeDirectories`、`TestGuardDoesNotMutatePreparedEnv`、`TestCatastrophicGuardBypasses`

### stage105_guard_test.go

[Core/tools/stage105_guard_test.go](stage105_guard_test.go)

源码声明　`TestCatastrophicCommandBlocksStage105Bypasses`、`TestCatastrophicCommandStillAllowsBenignHelpAndLocalCleanup`

### stage114_shell_guard_test.go

[Core/tools/stage114_shell_guard_test.go](stage114_shell_guard_test.go)

源码声明　`TestStage114ShellGuardBlocksSingleArgQuotedCmdAndPwshScripts`

### stage122_shell_guard_test.go

[Core/tools/stage122_shell_guard_test.go](stage122_shell_guard_test.go)

源码声明　`TestStage122WindowsDriveCdEnvCmdPwshWslAndNtDeviceBypasses`

### wave124_shell_guard_test.go

[Core/tools/wave124_shell_guard_test.go](wave124_shell_guard_test.go)

源码声明　`encodeWave124PS`、`TestWave124CatastrophicGuardCoversPosixFlagsExtraShellsAndPowerShellPrefixes`

## 原路径记录

下列文件已不在本目录。原路径只用于核对历史，移动和退役情况见工程地图。

- `build-resources.ps1`
