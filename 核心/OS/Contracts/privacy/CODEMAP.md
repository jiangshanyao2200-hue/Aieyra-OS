<!-- Path index maintained by docs/维护索引.mjs -->
# Contracts/privacy · 代码地图

参见 [Contracts/privacy/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### text.go

[Contracts/privacy/text.go](text.go) · contracts.privacy · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`jsonStringNoEscapeHTML`、`isUpperHex`、`isHex`、`lowercasePercentEscapes`、`SecretVariants`、`RedactWithVariants`、`RedactSecretEncodings`

引用方　`API/search` 包、`Core` 包

### text_test.go

[Contracts/privacy/text_test.go](text_test.go)

源码声明　`TestRedactSecretEncodingsCoversURLAndSlashEscapedVariants`
