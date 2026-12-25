<!-- Path index maintained by docs/维护索引.mjs -->
# Agent/official · 代码地图

参见 [Agent/official/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### definitions.cjs

[Agent/official/definitions.cjs](definitions.cjs) · agent.official · 环3 · 自有源码，顶部注释链由本工具维护

源码声明　`profiles`、`team`、`byID`、`toolChoices`、`promptReferences`

引用方　`Agent/official/definitions.test.cjs`、`Client/Desktop/src/model-setup.cjs`、`Client/Desktop/test/model-reference.test.cjs`

### definitions.go

[Agent/official/definitions.go](definitions.go) · agent.official · 环3 · 自有源码，顶部注释链由本工具维护

源码声明　`resources`、`definitions`、`load`、`PackageFiles`、`PackageIDs`、`Team`、`Role`、`Name`、`Names`、`Prompt`

导入　`Agent/contract` 包

引用方　`Core/extensionhost` 包、`Core` 包

### definitions.test.cjs

[Agent/official/definitions.test.cjs](definitions.test.cjs) · agent.official · 环3 · 自有源码，顶部注释链由本工具维护

源码声明　`definitions`

导入　`Agent/official/definitions.cjs`、`Client/Desktop/src/model-setup.cjs`

### definitions_test.go

[Agent/official/definitions_test.go](definitions_test.go) · agent.official · 环3 · 自有源码，顶部注释链由本工具维护

源码声明　`TestOfficialPackageManifestsDescribeExactPayload`、`TestOfficialSpecialistPackageIncludesCompleteEditablePrompt`、`TestOfficialDefinitionsReturnIndependentSnapshots`

导入　`Agent/contract` 包
