<!-- Path index maintained by docs/维护索引.mjs -->
# Halo/contract · 代码地图

参见 [Halo/contract/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### definition.go

[Halo/contract/definition.go](definition.go) · halo.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`Schema`、`states`、`identifier`、`color`、`Definition`、`Layer`、`Motion`、`Frame`、`bounded`、`noNull`、`exactKeys`、`exactDefinition`、`validateUniqueJSONKeys`、`Decode`、`Validate`

引用方　`Core/extensionhost` 包

### definition.mjs

[Halo/contract/definition.mjs](definition.mjs) · halo.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`STATES`、`object`、`number`、`optional`、`color`、`validateHalo`、`validateSelection`

引用方　`Client/Desktop/host/eyra-presence.cjs`、`Client/Desktop/host/mod-packages.cjs`、`Client/Desktop/test/halo-contract-stage118.test.mjs`、`Halo/runtime/desktop.mjs`、`Halo/runtime/settings.cjs`、`Halo/test/contract.test.cjs`

### definition_test.go

[Halo/contract/definition_test.go](definition_test.go) · halo.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSharedCases`

### stage118_halo_test.go

[Halo/contract/stage118_halo_test.go](stage118_halo_test.go)

源码声明　`TestStage118DecodeRejectsDuplicateKeysAndSpaceKeys`
