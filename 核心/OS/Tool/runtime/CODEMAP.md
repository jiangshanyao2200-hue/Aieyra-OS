<!-- Path index maintained by docs/维护索引.mjs -->
# Tool/runtime · 代码地图

参见 [Tool/runtime/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### javascript.go

[Tool/runtime/javascript.go](javascript.go) · tool.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`maxJavaScriptInputBytes`、`validateUniqueJSONInput`、`walkUniqueJSONValue`、`JavaScript`

导入　`Tool/contract` 包

引用方　`Core` 包

### javascript_test.go

[Tool/runtime/javascript_test.go](javascript_test.go)

源码声明　`TestJavaScriptRejectsDuplicateKeysTrailingJSONAndInvalidUTF8`

导入　`Tool/contract` 包
