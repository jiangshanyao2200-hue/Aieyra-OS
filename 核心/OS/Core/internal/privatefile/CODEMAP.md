<!-- Path index maintained by docs/维护索引.mjs -->
# Core/internal/privatefile · 代码地图

参见 [Core/internal/AGENTS.md](../AGENTS.md) 和[工程地图](../../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### file.go

[Core/internal/privatefile/file.go](file.go) · core.internal · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Write`、`CreateExclusive`、`RenameExclusive`、`WriteExclusive`、`write`

引用方　`Core/modules` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包

### file_test.go

[Core/internal/privatefile/file_test.go](file_test.go) · core.internal · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestCredentialReplacementAndFailedWriteKeepOriginal`、`TestOpenSnapshotReadsRegularFileAndRejectsDirectoryOrSymlink`

### file_unix.go

[Core/internal/privatefile/file_unix.go](file_unix.go) · core.internal · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`winExtendedPath`、`createTemp`、`createExclusive`、`renameExclusive`

引用方　`Core/modules` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包

### file_windows.go

[Core/internal/privatefile/file_windows.go](file_windows.go) · core.internal · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`winExtendedPath`、`privateDescriptor`、`createTemp`、`createExclusive`、`renameExclusive`

引用方　`Core/modules` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包

### file_windows_test.go

[Core/internal/privatefile/file_windows_test.go](file_windows_test.go) · core.internal · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPrivateDACLReplacesBroadInheritance`、`assertPrivateDACL`、`TestSnapshotReplacementKeepsPrivateDACL`

### snapshot.go

[Core/internal/privatefile/snapshot.go](snapshot.go) · core.internal · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`WriteSnapshot`

引用方　`Core/modules` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包

### snapshot_other.go

[Core/internal/privatefile/snapshot_other.go](snapshot_other.go) · core.internal · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`OpenSnapshot`

引用方　`Core/modules` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包

### snapshot_windows.go

[Core/internal/privatefile/snapshot_windows.go](snapshot_windows.go) · core.internal · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`OpenSnapshot`

引用方　`Core/modules` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包

### stage128_privatefile_test.go

[Core/internal/privatefile/stage128_privatefile_test.go](stage128_privatefile_test.go)

源码声明　`TestStage128PrivateFileLongPathAndSnapshotDiskCheck`

### stage134_exclusive_test.go

[Core/internal/privatefile/stage134_exclusive_test.go](stage134_exclusive_test.go)

源码声明　`TestStage134CreateRenameWriteExclusive`

### temporary.go

[Core/internal/privatefile/temporary.go](temporary.go) · core.internal · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`CreateTemporary`

引用方　`Core/modules` 包、`Core/sessionservice` 包、`Core/userdata` 包、`Core` 包
