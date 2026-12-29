<!-- Path index maintained by docs/维护索引.mjs -->
# Program/runtime · 代码地图

参见 [Program/runtime/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### desktop.cjs

[Program/runtime/desktop.cjs](desktop.cjs) · program.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`digest`、`modes`、`MIME_TYPES`、`cspOriginHost`、`isBlockedNetworkHost`、`assertNoSymlinkAncestors`、`validateNetworkOrigins`、`checkCancelled`、`filename`、`descriptor`、`verifyAllowedNetworkRequest`、`createProgramRuntime`

引用方　`Client/Desktop/host/mod-packages.cjs`、`Client/Desktop/test/desktop-program-stage117.test.cjs`、`Client/Desktop/test/host-security-stage109.test.cjs`、`Client/Desktop/test/operations-modules.test.cjs`、`Client/Desktop/test/program-halo-wave57.test.cjs`、`Client/Desktop/test/runtime-src-wave110.test.cjs`、`Client/Desktop/test/src-security-wave81.test.cjs`

链 `program`：程序定义、共同人机服务、固定Agent、独立OS会话、窗口与投影构成一套接入体系。

- 先复用服务和共同聊天；固定program_session与联系人OS sessions、任务、草稿和权限分开。
- 程序内操作真实程序本体，不重复自投影；其他会话按实际owner/实例投影。
- 不可凭包名/native字段授予官方权限；新包遵循原签名摘要、版本与安装生命周期。

实际场景：`program-agents-user`, `program-delegation-user`, `floating-work-user`。

### native.cjs

[Program/runtime/native.cjs](native.cjs) · program.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`catalog`、`createNativePrograms`

导入　`Program/official/catalog.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/native-programs.test.cjs`
