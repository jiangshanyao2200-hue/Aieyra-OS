<!-- Path index maintained by docs/维护索引.mjs -->
# Theme/runtime · 代码地图

参见 [Theme/runtime/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### appearance.mjs

[Theme/runtime/appearance.mjs](appearance.mjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`THINKING_STYLE`、`effectColor`、`regionStyle`、`applyResourceTheme`、`applyTextOverrides`、`UI_SCALE_PRESETS`、`OPTIMAL_INTERFACE_STYLE`、`applyAppearance`、`nameScramblers`、`bindNameScramble`、`statusObservers`、`bindStatusMotion`、`appearanceFrames`、`applyAppearanceFrame`

导入　`Theme/contract/definition.mjs`、`Theme/runtime/layout.mjs`

引用方　`Client/Desktop/ui/appearance.mjs`

链 `chat`：全部聊天、协作Brief、折叠投影与会话入口共用身份、外观、输入和阅读生命周期。

- 个人外观保存、订阅、所有消费者及原生投影保持同一配方；小头像按共同头像比例派生。
- 工作Brief沿真实消息ID与作者；归档作者只提供历史身份，不恢复席位或执行权限；沟通原文只进历史和完整回执。
- 折叠只减少当前轮数；工作保留当前姓名/状态/正文，空闲只显示头像；唯一输入、草稿、附件和读位保留。

实际场景：`theme-sessions-user`, `team-lifecycle-user`, `core-upgrade-fold-user`, `status-orbit-user`, `chat-reading-intent-user`。

### assets.cjs

[Theme/runtime/assets.cjs](assets.cjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`createThemeAssets`

导入　`Theme/contract/definition.mjs`

引用方　`Client/Desktop/host/mod-packages.cjs`、`Client/Desktop/test/theme-api-wave55.test.cjs`

### control-geometry.mjs

[Theme/runtime/control-geometry.mjs](control-geometry.mjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`documents`、`setupControlGeometry`

引用方　`Client/Desktop/ui/motion.mjs`、`Program/official/browser/ui/browser-shell.html`

### copy-feedback.mjs

[Theme/runtime/copy-feedback.mjs](copy-feedback.mjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`pending`、`copyFeedback`

### layout.mjs

[Theme/runtime/layout.mjs](layout.mjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`documents`、`move`、`state`、`binding`、`snapshot`、`projectLayoutSlots`、`paint`、`collect`、`sheet`、`bind`、`bindThemeComponent`、`bindThemeGreeting`、`bindThemeRenderer`、`withThemeBatch`、`disposeThemeTree`、`applyLayoutTheme`

导入　`Theme/contract/assets.mjs`、`Theme/contract/definition.mjs`

引用方　`Client/Desktop/ui/attachments.mjs`、`Client/Desktop/ui/chat-column.mjs`、`Client/Desktop/ui/image-viewer.mjs`、`Client/Desktop/ui/stage.mjs`、`Client/Desktop/ui/tool-digest.mjs`、`Client/Desktop/ui/work-surface.mjs`、`Client/Desktop/ui/work-transcript.mjs`、`Theme/runtime/appearance.mjs`、`Theme/runtime/markdown.mjs`、`Theme/runtime/media.mjs` 等 12 项

### library-builtins.mjs

[Theme/runtime/library-builtins.mjs](library-builtins.mjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`BUILTIN_THEMES`

导入　`Halo/official/effects.mjs`

引用方　`Theme/runtime/official-library.cjs`

### markdown.mjs

[Theme/runtime/markdown.mjs](markdown.mjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`cache`、`component`、`wrapper`、`element`、`safeLink`、`CODE_KW`、`TOKEN_TAIL`、`TOKEN_RE_BASE`、`TOKEN_RE_HASH`、`TOKEN_RE_SQL`、`highlightCode`、`inline`、`cells`、`aligns`、`bullet`、`separator` 等 22 项

导入　`Theme/runtime/layout.mjs`

引用方　`Client/Desktop/test/markdown-thinking-projection.test.cjs`、`Client/Desktop/test/stream-receipt-isolation.test.cjs`、`Client/Desktop/ui/markdown.mjs`、`中枢/AIDEBUG/map.mjs`

### media-preferences.cjs

[Theme/runtime/media-preferences.cjs](media-preferences.cjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`ROLE_TARGETS`、`TARGETS`、`mediaValue`、`mediaPatch`、`MIN_SECONDS`、`ID`、`interval`、`selection`、`preferences`

引用方　`Client/Desktop/host/community.cjs`、`Client/Desktop/host/profile.cjs`、`Client/Desktop/src/role-profile.cjs`、`Theme/runtime/official-library.cjs`、`Theme/runtime/wallpaper-motion.cjs`、`scripts/portrait-rotation.test.cjs`

### media.mjs

[Theme/runtime/media.mjs](media.mjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`canPreviewMedia`、`setupMediaViewer`

导入　`Theme/runtime/layout.mjs`

引用方　`Client/Desktop/ui/attachments.mjs`、`Client/Desktop/ui/chat-attachment-viewer.mjs`、`Client/Desktop/ui/conversation.mjs`、`Program/os/app.mjs`

### official-library.cjs

[Theme/runtime/official-library.cjs](official-library.cjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`MEDIA_ROOT`、`BUILTIN_MEDIA`、`hash`、`MAX_IMAGE`、`CATALOGUE_TTL`、`clone`、`category`、`mediaDigest`、`describe`、`bytesOf`、`readRegularBounded`、`assertSafeExistingDir`、`writeFileDurable`、`backgroundJPEG`、`PNG_SIG` 等 22 项

导入　`Theme/runtime/library-builtins.mjs`、`Theme/runtime/media-preferences.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/theme-image-decoder.cjs`、`Client/Desktop/test/desktop-security-stage116.test.cjs`、`Client/Desktop/test/media-random.test.cjs`、`Client/Desktop/test/theme-api-wave55.test.cjs`、`Client/Desktop/test/theme-desktop-wave114.test.cjs`、`Client/Desktop/test/wallpaper-motion.test.cjs`、`scripts/portrait-rotation.test.cjs`

### overrides.cjs

[Theme/runtime/overrides.cjs](overrides.cjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`own`、`canonical`、`equal`、`keys`、`identity`、`digestValid`、`pathValid`、`valueAt`、`setAt`、`entries`、`validateBase`、`validateProfiles`、`materialize`、`difference`、`remember`、`prune` 等 20 项

导入　`Theme/contract/definition.mjs`

引用方　`Client/Desktop/test/appearance-store-hardening.test.cjs`、`Theme/runtime/presets.cjs`、`Theme/runtime/settings.cjs`

### presets.cjs

[Theme/runtime/presets.cjs](presets.cjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`own`、`idValid`、`assertPresetID`、`keys`、`nameValid`、`checkBase`、`validatePreset`、`resolve`、`parsePreset`、`validatePresets`、`savePreset`、`applyPreset`、`applyAuthorPreset`、`exportPreset`

导入　`Theme/contract/definition.mjs`、`Theme/runtime/overrides.cjs`

引用方　`Client/Desktop/host/theme-preset-files.cjs`、`Client/Desktop/test/appearance-store-hardening.test.cjs`、`Client/Desktop/test/theme-host-wave108.test.cjs`、`Theme/runtime/settings.cjs`

### preview.cjs

[Theme/runtime/preview.cjs](preview.cjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`crypto`、`createThemePreviews`

导入　`Theme/contract/definition.mjs`

引用方　`Client/Desktop/host/mod-packages.cjs`

### program-toolbar.css

[Theme/runtime/program-toolbar.css](program-toolbar.css) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

区域：:root; .os-program-toolbar; .module-command-bar.os-program-toolbar; .module-command-bar strong; .module-command-bar .program-context; .module-command-bar button; #rail.module-command-bar .ui-rail-button; @layer program-chrome; [data-program-row]; [data-program-title]; [data-program-actions]:not([hidden]); [data-program-action]:not([hidden]); [data-program-action]:hover:not(:disabled); [data-program-action]:is([aria-selected=true],[aria-current=page],[aria-pressed=true],[aria-expanded=true]); [data-program-action]:focus-visible; [data-program-action]:disabled; [data-program-action] svg; [data-program-action] span:not([hidden]); [data-program-action] :is(i,.ui-rail-icon); [data-program-action] .ui-rail-label; [data-program-row] [hidden]; @media (max-width:560px); [data-program-row]; [data-program-title]。

### program-toolbar.mjs

[Theme/runtime/program-toolbar.mjs](program-toolbar.mjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`stylesheet`、`mountProgramToolbar`

### projection.cjs

[Theme/runtime/projection.cjs](projection.cjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`publicAppearance`

引用方　`Client/Desktop/host/extension-settings.cjs`、`Client/Desktop/host/extensions.cjs`、`Client/Desktop/host/eyra-presence.cjs`、`Client/Desktop/host/folded-overlay.cjs`、`Client/Desktop/host/shell-window.cjs`、`Client/Desktop/host/surface-menu.cjs`、`Client/Desktop/host/tip-window.cjs`、`Client/Desktop/host/together-theme.cjs`

### recovery.cjs

[Theme/runtime/recovery.cjs](recovery.cjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`defaultTrustedContents`、`installThemeRecovery`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/browser-theme-wave88.test.cjs`

### settings.cjs

[Theme/runtime/settings.cjs](settings.cjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`cfg`、`ownership`、`themes`、`presets`、`fonts`、`regions`、`uiScales`、`thinkingAnimations`、`statusAnimations`、`motionChoices`、`fields`、`readingStyle`、`RECOMMENDED`、`defaults`、`own` 等 29 项

导入　`Client/Desktop/host/center-revisions.cjs`、`Contracts/storage/ownership.cjs`、`Core/platform/config-file.cjs`、`Theme/runtime/overrides.cjs`、`Theme/runtime/presets.cjs`

引用方　`Client/Desktop/src/os-appearance.cjs`、`Client/Desktop/test/appearance-store-hardening.test.cjs`、`Client/Desktop/test/desktop-security-stage84.test.cjs`、`Client/Desktop/test/programs-theme-stage102.test.cjs`、`Client/Desktop/test/theme-host-wave108.test.cjs`

### sounds.mjs

[Theme/runtime/sounds.mjs](sounds.mjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`active`、`failures`、`createThemeSounds`、`setupThemeSounds`

导入　`Theme/contract/assets.mjs`

引用方　`Program/os/app.mjs`

### thinking.mjs

[Theme/runtime/thinking.mjs](thinking.mjs) · theme.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`HEADING`、`MAX_TAIL`、`thoughtSections`、`clean`、`thoughtFrame`、`createThoughtView`

导入　`Theme/runtime/layout.mjs`

引用方　`Client/Desktop/test/markdown-thinking-projection.test.cjs`、`Client/Desktop/ui/thought-view.mjs`

### wallpaper-motion.cjs

[Theme/runtime/wallpaper-motion.cjs](wallpaper-motion.cjs)

源码声明　`fs`、`MiB`、`sha`、`defer`、`selection`、`validFile`、`film`、`slot`、`validateSet`、`verify`、`cache`、`createWallpaperMotion`

导入　`Theme/runtime/media-preferences.cjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/test/wallpaper-motion.test.cjs`
