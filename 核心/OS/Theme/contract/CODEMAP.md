<!-- Path index maintained by docs/维护索引.mjs -->
# Theme/contract · 代码地图

参见 [Theme/contract/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### assets.go

[Theme/contract/assets.go](assets.go) · theme.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`Asset`、`assetID`、`assetPath`、`assetRef`、`assetCall`、`validateAssets`、`assetProperty`、`ValidateFiles`、`validateWOFF2Header`

引用方　`Core/extensionhost` 包

### assets.mjs

[Theme/contract/assets.mjs](assets.mjs) · theme.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`idPattern`、`pathPattern`、`validateAssets`、`assetReference`、`assetProperty`、`assetURL`、`assetFamily`、`assetCSS`、`fontFaces`、`soundEvents`、`validateSounds`

引用方　`Theme/contract/definition.mjs`、`Theme/contract/theme-catalog.cjs`、`Theme/runtime/layout.mjs`、`Theme/runtime/sounds.mjs`

### assets_test.go

[Theme/contract/assets_test.go](assets_test.go) · theme.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`TestThemeAssetBytesAndReferences`

### definition.go

[Theme/contract/definition.go](definition.go) · theme.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`elements`、`Node`、`Rule`、`Definition`、`LayoutSpec`、`catalog`、`init`、`token`、`unsafeValue`、`hasControlChar`、`rejectDuplicateJSONKeys`、`checkJSONValueNoDup`、`balancedQuotes`、`css`、`exactKeys`、`validateRawRule` 等 21 项

引用方　`Core/extensionhost` 包

### definition.mjs

[Theme/contract/definition.mjs](definition.mjs) · theme.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`own`、`byteLength`、`object`、`keys`、`balancedQuotes`、`css`、`properties`、`validateTheme`、`applyThemeValues`、`resolvePreset`、`resolveThemePreset`

导入　`Theme/contract/assets.mjs`、`Theme/contract/elements.mjs`

引用方　`Client/Desktop/host/mod-packages.cjs`、`Client/Desktop/test/theme-api-wave55.test.cjs`、`Theme/runtime/appearance.mjs`、`Theme/runtime/assets.cjs`、`Theme/runtime/layout.mjs`、`Theme/runtime/overrides.cjs`、`Theme/runtime/presets.cjs`、`Theme/runtime/preview.cjs`

### definition_test.go

[Theme/contract/definition_test.go](definition_test.go) · theme.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`TestContentRendererAdmission`、`TestThemeContractExactKeysNullCoercionAndCSSBreakoutGuards`

### elements.mjs

[Theme/contract/elements.mjs](elements.mjs) · theme.contract · 环1 · generated

引用方　`Theme/contract/definition.mjs`

### presets.go

[Theme/contract/presets.go](presets.go) · theme.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`Preset`、`presetID`、`validatePresets`、`resolvePreset`

引用方　`Core/extensionhost` 包

### presets_test.go

[Theme/contract/presets_test.go](presets_test.go) · theme.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPresetInheritanceAdmission`

### sounds.go

[Theme/contract/sounds.go](sounds.go) · theme.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`validateSounds`、`validateSoundWAV`

引用方　`Core/extensionhost` 包

### sounds_test.go

[Theme/contract/sounds_test.go](sounds_test.go) · theme.contract · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`TestSoundAssetsAdmission`

### theme-catalog.cjs

[Theme/contract/theme-catalog.cjs](theme-catalog.cjs)

源码声明　`fs`、`path`、`sync`

导入　`Theme/contract/assets.mjs`

引用方　`Client/Desktop/tools/check.cjs`

### wave101_theme_contract_test.go

[Theme/contract/wave101_theme_contract_test.go](wave101_theme_contract_test.go)

源码声明　`TestWave101ThemeDecodeStrictJSONAndCSSGuards`、`TestWave101WOFF2HeaderBoundsAndFlavorValidation`
