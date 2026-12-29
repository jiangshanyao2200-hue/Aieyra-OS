<!-- Path index maintained by docs/维护索引.mjs -->
# Tool/contract · 代码地图

参见 [Tool/contract/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### custom.go

[Tool/contract/custom.go](custom.go) · tool.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`CustomTool`、`customName`、`customID`、`CustomDigest`、`ValidCustomID`、`ValidateCustom`

导入　`Contracts/protocol` 包

引用方　`Core/extensionhost` 包、`Core` 包、`Tool/presentation/text` 包、`Tool/runtime` 包、`Tool/workbox` 包

### custom_test.go

[Tool/contract/custom_test.go](custom_test.go) · tool.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fixture`、`TestExistingToolVersionIdentityAndPresentationArePreserved`、`TestInvalidSchemasCannotPanicOrAcceptArguments`、`TestViewCompatibilityRejectsExecutableOrUnsafeFields`、`TestValidateCustomRejectsUnsupportedOrDuplicateCapabilities`、`TestStrictToolPackageRejectsNullDuplicateAndCaseFoldedFields`

导入　`Contracts/protocol` 包

### native.go

[Tool/contract/native.go](native.go) · tool.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`NativeTool`、`DecodeNative`

引用方　`Core/extensionhost` 包、`Core` 包、`Tool/presentation/text` 包、`Tool/runtime` 包、`Tool/workbox` 包

### package.go

[Tool/contract/package.go](package.go) · tool.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`PackageTool`、`packageID`、`ParsePackageID`、`ValidPackageID`、`VersionedID`、`BaseCapability`、`rawMessageType`、`structJSONFields`、`validateStrictJSONObject`、`validateStrictJSONObjectBody`、`validateStrictJSONValue`、`strictJSON`、`validToolEntryPath`、`DecodePackage`

导入　`Contracts/protocol` 包

引用方　`Core/extensionhost` 包、`Core` 包、`Tool/presentation/text` 包、`Tool/runtime` 包、`Tool/workbox` 包

### presentation.go

[Tool/contract/presentation.go](presentation.go) · tool.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`presentationKey`、`ValidatePresentation`

导入　`Contracts/protocol` 包

引用方　`Core/extensionhost` 包、`Core` 包、`Tool/presentation/text` 包、`Tool/runtime` 包、`Tool/workbox` 包

### schema.go

[Tool/contract/schema.go](schema.go) · tool.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`ValidateSchema`、`ValidateArguments`、`validateSchema`、`validateValue`、`hasControlChar`

引用方　`Core/extensionhost` 包、`Core` 包、`Tool/presentation/text` 包、`Tool/runtime` 包、`Tool/workbox` 包

### stage112_schema_test.go

[Tool/contract/stage112_schema_test.go](stage112_schema_test.go)

源码声明　`TestStage112SchemaRejectsPrototypePropertyKeys`

### stage119_contract_test.go

[Tool/contract/stage119_contract_test.go](stage119_contract_test.go)

源码声明　`TestStage119ToolPresentationCustomAndPackageEntryHardening`

导入　`Contracts/protocol` 包
