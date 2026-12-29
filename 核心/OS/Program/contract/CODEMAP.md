<!-- Path index maintained by docs/维护索引.mjs -->
# Program/contract · 代码地图

参见 [Program/contract/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### definition.go

[Program/contract/definition.go](definition.go) · program.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`Operation`、`Desktop`、`Navigation`、`Definition`、`Decode`、`hasDisallowedControl`、`validProgramEntry`、`rejectDuplicateJSONKeys`、`checkJSONValueNoDup`

引用方　`Core/extensionhost` 包、`中枢/Core/desktop` 包

链 `program`：程序定义、共同人机服务、固定Agent、独立OS会话、窗口与投影构成一套接入体系。

- 先复用服务和共同聊天；固定program_session与联系人OS sessions、任务、草稿和权限分开。
- 程序内操作真实程序本体，不重复自投影；其他会话按实际owner/实例投影。
- 不可凭包名/native字段授予官方权限；新包遵循原签名摘要、版本与安装生命周期。

实际场景：`program-agents-user`, `program-delegation-user`, `floating-work-user`。

### definition_test.go

[Program/contract/definition_test.go](definition_test.go) · program.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`TestNativeProcessUsesModuleEntryWithoutWeakeningSandbox`、`TestConvertLegacyRejectsCSPInjectionOrigins`、`TestDecodeRejectsInvalidUTF8AndBlankOrControlDescriptions`

### legacy.go

[Program/contract/legacy.go](legacy.go) · program.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`legacyOriginHost`、`blockedLegacyPrefixes`、`isPublicLegacyAddr`、`validLegacyHTTPSOrigin`、`ConvertLegacy`

引用方　`Core/extensionhost` 包、`中枢/Core/desktop` 包

### reference-context.cjs

[Program/contract/reference-context.cjs](reference-context.cjs) · program.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`validateProgramContext`

引用方　`Client/Desktop/host/composer-draft.cjs`、`Program/workspace/project-references.cjs`

### stage109_legacy_test.go

[Program/contract/stage109_legacy_test.go](stage109_legacy_test.go)

源码声明　`TestConvertLegacyRejectsPrivateAndLocalHTTPSOrigins`、`TestConvertLegacyRejectsFileDirectoryPrefixCollision`

### wave101_program_contract_test.go

[Program/contract/wave101_program_contract_test.go](wave101_program_contract_test.go)

源码声明　`TestWave101ProgramDecodeDuplicateKeysAndEntryValidation`、`TestWave101ConvertLegacyDuplicateKeysAndDirCaseCollision`、`itoa`
