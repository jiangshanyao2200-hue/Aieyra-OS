<!-- Path index maintained by docs/维护索引.mjs -->
# Tool/presentation/text · 代码地图

参见 [Tool/presentation/AGENTS.md](../AGENTS.md) 和[工程地图](../../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### preview.go

[Tool/presentation/text/preview.go](preview.go) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`maxPreviewBytes`、`Preview`

导入　`Tool/contract` 包

### preview_test.go

[Tool/presentation/text/preview_test.go](preview_test.go)

源码声明　`TestPreviewRejectsDuplicateCaseFoldedAndNonObjectReceipts`
