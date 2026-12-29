<!-- Path index maintained by docs/维护索引.mjs -->
# Halo/official · 代码地图

参见 [Halo/official/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### effects.mjs

[Halo/official/effects.mjs](effects.mjs) · halo.official · 环3 · 自有源码，顶部注释链由本工具维护

源码声明　`EFFECTS`、`effectIDs`、`effect`、`presenceCode`、`presenceLabels`、`signals`、`signalText`、`PresenceWait`、`haloState`

引用方　`Client/Desktop/host/eyra-presence.cjs`、`Client/Desktop/host/profile.cjs`、`Client/Desktop/src/self-settings.cjs`、`Client/Desktop/ui/presence.mjs`、`Halo/official/instrument.mjs`、`Halo/test/state.test.cjs`、`Theme/runtime/library-builtins.mjs`、`中枢/UI/role-identity.mjs`

### identity.css

[Halo/official/identity.css](identity.css) · halo.official · 环3 · 自有源码，顶部注释链由本工具维护

导入　`Halo/official/instrument.css`

引用方　`Client/Desktop/ui/theme-library.css`、`Client/Desktop/ui/ui-system.css`

区域：.role-ring; .role-ring .role-face; .role-ring:not([data-state=idle]) .role-face; body #onboarding #avatar-eyra.halo-surface; body #onboarding #avatar-eyra.halo-surface img; body #onboarding #avatar-eyra.halo-surface:not([data-state=idle]) img。

### instrument.css

[Halo/official/instrument.css](instrument.css) · halo.official · 环3 · 自有源码，顶部注释链由本工具维护

引用方　`Client/Desktop/ui/work-surface.css`、`Client/Desktop/ui/workspace.css`、`Halo/official/identity.css`、`Halo/runtime/desktop.css`、`Program/code/code.css`

区域：.halo; .halo-soft; .halo-edge; body .halo-surface[data-state] .halo; body .halo-surface .halo-edge; .halo-wave, .halo-orbit, .halo-cursor; .halo-code; body .halo-surface[data-state="thinking"] .halo-wave, body .halo-surface[data-state="compacting"] .halo-wave; body .halo-surface[data-state="compacting"] .halo-wave; body .halo-surface[data-state="waiting"] .halo-orbit, body .halo-surface[data-state="connecting"] .halo-orbit, body .halo-surface[data-state="preparing"] .halo-orbit; body .halo-surface[data-long-wait="true"] .halo-orbit; body .halo-surface[data-state="tool"] .halo-orbit; body .halo-surface[data-state="preparing"] .halo-orbit; body .halo-surface[data-state="tool"][data-effect="search"] .halo-orbit; body .halo-surface[data-state="tool"][data-effect="terminal"] .halo-code; body .halo-surface[data-state="tool"][data-effect="terminal"] .halo-orbit; body .halo-surface[data-state="waiting_user"] .halo-wave; body .halo-surface[data-state="error"] .halo-cursor, body .halo-surface[data-state="offline"] .halo-cursor; body .halo-surface[data-state="cancelling"] .halo-orbit; @keyframes eyra-ripple; 0%; 18%; 78%; 100%; @keyframes halo-wait-breathe; 0%, 100%; 50%; @keyframes eyra-code; 0%; 50%; 100%; @keyframes eyra-caret; 50%; body .halo-surface .halo-reader, body .halo-surface .halo-long; body .halo-surface .halo-wait; body .halo-surface[data-state="waiting"] .halo-orbit, body .halo-surface[data-state="connecting"] .halo-orbit; body .halo-surface[data-state="waiting"] .halo-wait, body .halo-surface[data-state="connecting"] .halo-wait; body .halo-surface[data-long-wait="true"] .halo-wait; body .halo-surface[data-long-wait="true"] .halo-long; body .halo-surface[data-state="tool"][data-effect="reader"] .halo-reader, body .halo-surface[data-state="tool"][data-effect="browser"] .halo-reader; body .halo-surface[data-state="tool"][data-effect="reader"] .halo-wave, body .halo-surface[data-state="tool"][data-effect="browser"] .halo-wave; .halo-scan; body .halo-surface[data-state="tool"]:is([data-effect="reader"],[data-effect="browser"]) .halo-scan; .halo-surface; .halo-surface > .halo; .halo-surface .halo :is(circle,path,polygon,polyline); body .halo-surface .halo-edge; .halo-surface::before,.halo-surface::after; .halo-surface::before; .halo-surface::after; .halo-surface:not([data-state=idle]); .halo-surface .halo-flow; .halo-surface[data-state=idle] .halo-flow; .halo-surface[data-state=idle] .halo-edge; .halo-surface[data-state=waiting_user]; .halo-surface:is([data-state=error],[data-state=offline]); .halo-surface:is([data-state=queued],[data-state=confirming],[data-state=boot]) .halo-wait; .halo-surface:is([data-state=error],[data-state=offline])::before; .halo-surface:is([data-state=error],[data-state=offline])::after; [data-inner-animation=pulse]; [data-inner-animation=orbit]; [data-inner-animation=wave]; [data-inner-animation=spark]; [data-inner-animation=vernier]; .halo-surface[data-state=idle] .halo-flow; .halo-surface .halo-edge; .halo-surface::before; .halo-surface[data-state=idle][data-halo-live=false] *, .halo-surface[data-state=idle][data-halo-live=false]::before,.halo-surface[data-state=idle][data-halo-live=false]::after; .halo-surface[data-state=idle][data-halo-live=false] .halo-flow; .halo-surface[data-state=idle][data-halo-live=false]::after; @keyframes halo-flow; @keyframes halo-spin; @keyframes halo-idle; @keyframes pulsar-beat; @keyframes pulsar-wave; body.reduce-motion .halo-surface *,body.reduce-motion .halo-surface::before,body.reduce-motion .halo-surface::after; @media(prefers-reduced-motion:reduce); [data-spread-animation=ripple]; [data-spread-animation=echo]; [data-spread-animation=tide]; [data-spread-animation=step]; [data-spread-animation=ellipse]; @keyframes halo-tide; @keyframes halo-step; @keyframes halo-ellipse; [data-spread-animation=none]; .halo-surface:not([data-halo-custom]):not([data-state=error],[data-state=offline],[data-halo-live=false])::after; @keyframes halo-echo; [data-work-animation=signal]; [data-work-animation=scan]; [data-work-animation=index]; [data-work-animation=pivot]; [data-work-animation=press]; [data-work-animation=still]; body .halo-surface[data-state=tool]:not([data-halo-custom]) :is(.halo-code,.halo-orbit,.halo-cursor,.halo-scan); body .halo-surface[data-state=tool]:not([data-halo-custom])>.halo; @keyframes halo-tool-scan; @keyframes halo-tool-index; @keyframes halo-tool-pivot; @keyframes halo-tool-press; .pulsar-layer; .pulsar-layer .pulsar-dot; .pulsar-layer .pulsar-ring; body.reduce-motion .halo-surface:is([data-state=thinking],[data-state=compacting],[data-state=waiting_user]) .halo-wave; @media(prefers-reduced-motion:reduce); body .received .halo-surface:not([data-halo-custom])::before,body .halo-surface.received:not([data-halo-custom])::before; @keyframes halo-received; body.reduce-motion .received .halo-surface::before; @media(prefers-reduced-motion:reduce)。

### instrument.mjs

[Halo/official/instrument.mjs](instrument.mjs) · halo.official · 环3 · 自有源码，顶部注释链由本工具维护

源码声明　`toolMarks`、`toolGeometry`、`rim`、`workingLayers`、`halo`、`resting`、`unfinished`、`mountHaloInstrument`、`activate`、`clocks`、`paintHaloState`

导入　`Halo/official/effects.mjs`

引用方　`Client/Desktop/ui/eyra-instrument.mjs`、`Client/Desktop/ui/presence.mjs`、`Client/Desktop/ui/role-settings.mjs`、`Client/Desktop/ui/work-surface.mjs`、`Halo/runtime/desktop.mjs`、`Halo/test/state.test.cjs`、`Program/code/project-map.mjs`、`中枢/AIDEBUG/cultivation.test.mjs`、`中枢/UI/role-identity.mjs`

### package.go

[Halo/official/package.go](package.go) · halo.official · 环3 · 自有源码，顶部注释链由本工具维护

源码声明　`manifest`、`definition`、`ClassicPackage`

引用方　`Core/extensionhost` 包

### pulsar-burst.mjs

[Halo/official/pulsar-burst.mjs](pulsar-burst.mjs) · halo.official · 环3 · 自有源码，顶部注释链由本工具维护

源码声明　`COUNT`、`pulsarBurst`

引用方　`Halo/runtime/transition.mjs`
