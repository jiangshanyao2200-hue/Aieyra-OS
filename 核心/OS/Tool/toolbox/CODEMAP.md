<!-- Path index maintained by docs/维护索引.mjs -->
# Tool/toolbox · 代码地图

参见 [Tool/toolbox/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### catalog.go

[Tool/toolbox/catalog.go](catalog.go) · tool.toolbox · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`CatalogVersion`、`DiscoveryInstructions`、`Capability`、`Catalog`、`Names`、`Find`、`Describe`、`DescribeIndex`、`describeSummary`、`SystemSection`、`SystemTarget`、`SectionTarget`、`PublicSection`

引用方　`Core` 包

### schema.go

[Tool/toolbox/schema.go](schema.go) · tool.toolbox · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`Query`、`textInput`、`enumInput`、`integerInput`、`pageInput`、`query`、`Queries`

引用方　`Core` 包
