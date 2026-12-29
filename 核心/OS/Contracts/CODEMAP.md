<!-- Path index maintained by docs/维护索引.mjs -->
# Contracts · 代码地图

参见 [Contracts/AGENTS.md](AGENTS.md) 和[工程地图](../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### layout.go

[Contracts/layout.go](layout.go) · contracts · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`layoutJSON`、`developmentJSON`、`development`、`layout`、`init`、`ModuleSource`、`LegacyUpdateFile`、`DevelopmentDocument`

引用方　`API/catalog` 包、`API/images` 包、`Core/host` 包、`Core` 包

### official-services.mjs

[Contracts/official-services.mjs](official-services.mjs) · contracts · 环0 · 自有源码，顶部注释链由本工具维护

引用方　`Client/Desktop/test/official-services.test.cjs`

### official_services.go

[Contracts/official_services.go](official_services.go) · contracts · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`officialServicesJSON`、`OfficialServices`、`official`、`init`、`Official`、`OfficialGatewayHostPath`

引用方　`API/catalog` 包、`API/images` 包、`Core/host` 包、`Core` 包

### program-partners.cjs

[Contracts/program-partners.cjs](program-partners.cjs)

源码声明　`PARTNER_PAIRS`、`normalizeProgram`、`partnerFor`、`ownedPrograms`、`isPartnerOwner`

引用方　`Client/Desktop/host/program-agent-overlay.cjs`、`中枢/AIDEBUG/runtime-health.test.mjs`
