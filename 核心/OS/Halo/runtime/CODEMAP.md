<!-- Path index maintained by docs/维护索引.mjs -->
# Halo/runtime · 代码地图

参见 [Halo/runtime/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### desktop.css

[Halo/runtime/desktop.css](desktop.css) · halo.runtime · 环1 · 自有源码，顶部注释链由本工具维护

导入　`Halo/official/instrument.css`

区域：.halo-custom; body :is(#eyra-trigger,.role-trigger):has(:is(#presence,.role-instrument)[data-halo-custom])::after; body[data-visible=false] :is(.halo,.halo-custom) *,body[data-visible=false] .halo-surface::before,body[data-visible=false] .halo-surface::after; body.reduce-motion .halo-custom *; @media(prefers-reduced-motion:reduce); body[data-halo-hidden=true] .halo-surface *,body[data-visible=false] .halo-surface *; body:is([data-ui-hidden=true],.native-eyra-overlay,[data-view=browser-view],[data-view$=-module-view],[data-view=conversation-view]) #screen #conversation .halo-surface::after。

### desktop.mjs

[Halo/runtime/desktop.mjs](desktop.mjs) · halo.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`runtimes`、`namespace`、`motionCSS`、`drawing`、`haloRuntime`、`connectHalo`

导入　`Halo/contract/definition.mjs`、`Halo/official/instrument.mjs`、`Halo/runtime/idle.mjs`

引用方　`Client/Desktop/host/entry.mjs`、`Client/Desktop/ui/conversation.mjs`、`Client/Desktop/ui/eyra-presence.mjs`、`Client/Desktop/ui/folded-overlay.mjs`

### idle.mjs

[Halo/runtime/idle.mjs](idle.mjs)

源码声明　`createHaloRest`

引用方　`Halo/runtime/desktop.mjs`、`scripts/halo-idle.test.mjs`

### settings.cjs

[Halo/runtime/settings.cjs](settings.cjs) · halo.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`fs`、`cfg`、`createHaloStore`

导入　`Contracts/storage/ownership.cjs`、`Core/platform/config-file.cjs`、`Halo/contract/definition.mjs`

引用方　`Client/Desktop/host/main.cjs`、`Client/Desktop/host/program-agent-overlay.cjs`、`Client/Desktop/test/desktop-ui-stage106.test.cjs`、`Client/Desktop/test/halo-settings-wave97.test.cjs`、`Client/Desktop/test/program-halo-wave57.test.cjs`、`Halo/test/contract.test.cjs`、`Halo/test/packages.test.cjs`、`Halo/test/state.test.cjs`

### transition.mjs

[Halo/runtime/transition.mjs](transition.mjs) · halo.runtime · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`relocateHalo`

导入　`Halo/official/pulsar-burst.mjs`

引用方　`Client/Desktop/test/folded-position.test.cjs`、`Client/Desktop/ui/desktop-shell.mjs`、`Client/Desktop/ui/layered-chat.mjs`、`Halo/test/transition.test.cjs`
