<!-- Path index maintained by docs/维护索引.mjs -->
# Contracts/resources · 代码地图

参见 [Contracts/resources/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### prompts.cjs

[Contracts/resources/prompts.cjs](prompts.cjs) · contracts.resources · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`relative`、`logical`、`prefixes`、`agentPrompt`、`toolManual`、`toolManualSidecar`、`parse`

引用方　`Client/Desktop/src/managed-update-files.cjs`、`Client/Desktop/src/resources.cjs`、`Client/Desktop/tools/check.cjs`

### prompts.go

[Contracts/resources/prompts.go](prompts.go) · contracts.resources · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`PromptLocation`、`PromptIndex`、`sha256`、`Relative`、`logical`、`AgentPrompt`、`toolManualPattern`、`ToolManual`、`ParsePromptIndex`、`Lookup`、`Files`

引用方　`Core` 包

### prompts_test.go

[Contracts/resources/prompts_test.go](prompts_test.go) · contracts.resources · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPromptIndexMapsFragmentsAndRejectsConflicts`、`TestToolPromptPathsAreBoundedAndMapped`
