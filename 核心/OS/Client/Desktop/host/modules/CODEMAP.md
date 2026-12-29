<!-- Path index maintained by docs/维护索引.mjs -->
# Client/Desktop/host/modules · 代码地图

参见 [Client/Desktop/host/AGENTS.md](../AGENTS.md) 和[工程地图](../../../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### lease.cjs

[Client/Desktop/host/modules/lease.cjs](lease.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`net`、`ACK`、`ownerEnvironment`、`openLease`

引用方　`Client/Desktop/test/host-hardening-stage87.test.cjs`

### preload.cjs

[Client/Desktop/host/modules/preload.cjs](preload.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`invoke`、`listen`、`onEvent`、`onNamed`

### registry.cjs

[Client/Desktop/host/modules/registry.cjs](registry.cjs) · desktop.host · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`PROTOCOL`、`MODULES`、`LINE_LIMIT`、`CAPTURE_BYTES`、`moduleId`、`registryDirectory`、`recordFile`、`validRecord`、`OPEN_NOFOLLOW_RDONLY`、`readBoundedTextSync`、`readRecord`、`alive`、`removeIfStale`、`lineReader`、`publish` 等 17 项

导入　`Client/Desktop/host/json-storage.cjs`、`Contracts/storage/paths.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/module-dock.cjs`、`Client/Desktop/test/host-resilience-stage71.test.cjs`、`Client/Desktop/test/host-security-stage109.test.cjs`、`Client/Desktop/test/runtime-handoff.test.cjs`、`Client/Desktop/test/vex-desk-contract.test.cjs`、`中枢/AIDEBUG/agent-proof.test.mjs`、`中枢/AIDEBUG/hub.mjs`、`中枢/AIDEBUG/live-watch.test.mjs`、`中枢/AIDEBUG/live.mjs` 等 11 项

链 `aidebug`：从实际程序与Core事实集中观察、留证、收集问题、正常退出，再集中修复并受影响复验。

- Next 验收从开发程序启动，绑定该次选定的资料目录、Core 和桌面宿主。
- 窗口操作核对进程和窗口句柄，程序截图核对实际视图，后台观察同一进程。
- 按原会话和代次核对回执，保持未知结果可回查。

实际场景：按模块影响选择，不能从地图推定通过。

## 原路径记录

下列文件已不在本目录。原路径只用于核对历史，移动和退役情况见工程地图。

- `main.cjs`
