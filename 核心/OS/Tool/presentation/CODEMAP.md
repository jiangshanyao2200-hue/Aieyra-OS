<!-- Path index maintained by docs/维护索引.mjs -->
# Tool/presentation · 代码地图

参见 [Tool/presentation/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### desktop.css

[Tool/presentation/desktop.css](desktop.css) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

导入　`Tool/presentation/receipt-reader.css`

引用方　`Client/Desktop/ui/ui-system.css`、`Client/Desktop/ui/workspace.css`

区域：body .tool-receipts; body .tool-receipt; body .tool-receipt summary; body .tool-receipt[data-state=failed]>summary; body .tool-digest; body .tool-digest .digest-error; body .tool-digest .digest-lead; body .tool-digest .digest-facts; body .tool-digest .digest-facts div; body .tool-digest .digest-facts dt; body .tool-digest .digest-facts dd; body .tool-digest .digest-section; body .tool-digest .digest-section h4; body .tool-digest .digest-text; body .tool-digest .digest-tail; body .tool-digest .digest-gap; body .tool-digest .digest-gap:hover; body .tool-digest .digest-note; body .tool-digest .digest-open; body .tool-digest .digest-open:hover; body .tool-receipt-body。

### desktop.mjs

[Tool/presentation/desktop.mjs](desktop.mjs) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`packageID`、`parse`、`object`、`display`、`states`、`packageReceipt`、`renderPackageDigest`

导入　`Tool/presentation/frame.mjs`、`Tool/presentation/value.mjs`、`Tool/workbox/presentation/desktop.mjs`

引用方　`Client/Desktop/test/desktop-ui-stage106.test.cjs`、`Client/Desktop/ui/tool-digest.mjs`、`Tool/presentation/desktop.test.cjs`

### desktop.test.cjs

[Tool/presentation/desktop.test.cjs](desktop.test.cjs) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`test`、`id`、`receipt`、`fixture`

导入　`Client/Desktop/ui/activity.mjs`、`Client/Desktop/ui/tool-digest.mjs`、`Tool/presentation/desktop.mjs`

### frame.mjs

[Tool/presentation/frame.mjs](frame.mjs) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`resultFrame`

引用方　`Client/Desktop/ui/tool-digest.mjs`、`Tool/presentation/desktop.mjs`、`Tool/workbox/presentation/desktop.mjs`

### projection.css

[Tool/presentation/projection.css](projection.css) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

引用方　`Client/Desktop/ui/work-surface.css`

区域：.tool-work-surface; .tool-work-surface .projection-toolbar; .tool-work-surface :is(.projection-overview,.projection-restore,.projection-control,.projection-decision); .tool-work-surface button:focus-visible; .tool-work-surface button:hover; .tool-work-surface .projection-control; .tool-work-surface .projection-grid; .tool-work-surface .projection-grid[data-count="1"]; .tool-work-surface[data-overview=true] .projection-grid; .tool-work-surface[data-focused=true] .projection-grid; .tool-work-surface .projection-pane; .tool-work-surface .projection-pane:is([data-state=failed],[data-state=timed_out],[data-state=interrupted_unknown]); .tool-work-surface .stage-head; .tool-work-surface .projection-brief; .tool-work-surface .projection-glyph; .tool-work-surface .stage-title; .tool-work-surface .projection-title; .tool-work-surface .stage-state; .tool-work-surface .projection-body; .tool-work-surface[data-overview=true][data-focused=false] .projection-pane :where(*); .tool-work-surface .projection-visual; .tool-work-surface .projection-pane[data-kind=terminal] .projection-visual; .tool-work-surface .projection-receipt; .projection-receipt>summary; .tool-projection; .projection-content; .projection-content:empty; .projection-list; .projection-card; .projection-card>strong; .projection-card>span; .projection-card>p; .projection-note; .projection-error; .projection-question; .projection-decision; .projection-capability; .projection-symbol; .projection-capability[data-action=close] .projection-symbol; .projection-capability>strong; .projection-flow; .projection-flow>li; .projection-flow>li:not(:last-child)::after; .projection-flow-dot; .projection-flow>li:is([data-state=running],[data-state=in_progress],[data-state=in_flight]) .projection-flow-dot; .projection-flow>li[data-state=completed] .projection-flow-dot; .projection-flow strong; .projection-media; .projection-media:has(.projection-image:nth-child(2)); .projection-image; .projection-image .projection-note,.projection-image .projection-error; .projection-media img; .tool-projection progress; .tool-work-surface .desktop-terminal-view; .tool-work-surface .desktop-terminal-view :is(.terminal-view-toolbar,.terminal-view-empty,.run-time); .tool-work-surface .desktop-terminal-view .terminal-view-running; .tool-work-surface :is(.digest-note,.digest-label,.digest-facts dt,.digest-facts dd,.hx-state,.hx-more,.search-meta,.hit-site,.hit-url,.hit-snippet); .tool-work-surface .search-pane; .tool-work-surface .patch-diff; .tool-work-surface .patch-no; .tool-work-surface [hidden]; @media(max-width:620px); @media(prefers-reduced-motion:reduce); .projection-program; .projection-program-content; .projection-browser-bar; .projection-browser-bar>span; .projection-browser-image; .projection-contact; .tool-work-surface .projection-pane; .tool-work-surface .stage-head; .tool-work-surface .projection-glyph; @keyframes brief-signal; .brief-journal; .brief-journal section[data-writing=true] pre::after; @keyframes brief-caret; .brief-journal section; .brief-journal small; .brief-journal pre; .tool-work-surface .projection-visual:empty; body.reduce-motion .tool-work-surface .projection-glyph。

### projection.mjs

[Tool/presentation/projection.mjs](projection.mjs) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`parse`、`officeActions`、`projectionTitles`、`toolNames`、`projectionKind`、`projectionIdentity`、`ownValue`、`projectionLabel`、`stateLabels`、`projectionState`、`createToolProjection`

导入　`Tool/base/official/update_plan/presentation/model.mjs`、`Tool/presentation/receipt.mjs`、`Tool/presentation/retained-dom.mjs`、`Tool/presentation/state.mjs`

引用方　`Client/Desktop/test/desktop-ui-stage106.test.cjs`、`Client/Desktop/test/link-lino.test.cjs`、`Client/Desktop/test/markdown-thinking-projection.test.cjs`、`Client/Desktop/ui/brief-projection.mjs`、`Client/Desktop/ui/work-surface.mjs`

链 `projection`：真实工具或程序的只读背景投影，复用原服务与完整回执，不再执行副作用。

- 来源包含持久会话、Agent、代次、调用和真实程序实例；迟到结果不能发布到新scope。
- 工具窗口无标签页，保留窗口顶栏；聊天在透明前景，工具在背景，不改变聊天几何。
- 隐藏同步停止读取并释放媒体，恢复读事实；投影不创建第二执行器或抢其他实例控制。

实际场景：`core-tool-visuals-user`, `floating-work-user`。

### receipt-reader.css

[Tool/presentation/receipt-reader.css](receipt-reader.css) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

引用方　`Client/Desktop/ui/folded-overlay.html`、`Tool/presentation/desktop.css`

区域：body .hx-receipt-body; body .hx-receipt-body small; body .hx-io; body .hx-more; body .hx-pages; body .hx-receipt; body .hx-receipt-body; body .hx-pages; body .hx-receipt-body .hx-state; body .hx-receipt > summary:focus-visible; body :is(.hx,.hx-receipt) :is(.hx-retry,.hx-page); body :is(.hx,.hx-receipt) :is(.hx-retry,.hx-page):hover:not(:disabled); body :is(.hx,.hx-receipt) .hx-page:disabled; body .hx-receipt .hx-page:focus-visible。

### receipt-reader.mjs

[Tool/presentation/receipt-reader.mjs](receipt-reader.mjs) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`bytes`、`offset`、`validateReceiptPage`、`ReceiptPages`、`createReceiptReader`

引用方　`Client/Desktop/test/stream-receipt-isolation.test.cjs`、`Client/Desktop/ui/agent-dock.mjs`、`Client/Desktop/ui/brief-projection.mjs`、`Client/Desktop/ui/history.mjs`、`Client/Desktop/ui/operation-terminal.mjs`、`Client/Desktop/ui/tool-digest.mjs`

### receipt.mjs

[Tool/presentation/receipt.mjs](receipt.mjs) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`activityData`

引用方　`Client/Desktop/ui/activity.mjs`、`Client/Desktop/ui/receipt-preview.mjs`、`Tool/base/official/terminal/presentation/desktop.mjs`、`Tool/base/official/update_plan/presentation/model.mjs`、`Tool/base/official/view_image/presentation/desktop.mjs`、`Tool/base/official/web_search/presentation/desktop.mjs`、`Tool/presentation/projection.mjs`、`Tool/presentation/state.mjs`、`中枢/AIDEBUG/replays.cjs`、`中枢/UI/chat-tool-stream.mjs`

### retained-dom.mjs

[Tool/presentation/retained-dom.mjs](retained-dom.mjs) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`identity`、`textNode`、`readingNode`、`reconcilePresentation`

引用方　`Client/Desktop/ui/tool-digest.mjs`、`Tool/presentation/projection.mjs`、`中枢/UI/chat-tool-stream.mjs`

### state.mjs

[Tool/presentation/state.mjs](state.mjs) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`operationPriority`、`activeOperation`、`activityStates`、`groupActivityState`

导入　`Tool/presentation/receipt.mjs`

引用方　`Client/Desktop/test/chat-surface.test.cjs`、`Client/Desktop/ui/brief-projection.mjs`、`Client/Desktop/ui/chat-status.mjs`、`Client/Desktop/ui/current-work.mjs`、`Client/Desktop/ui/receipt-preview.mjs`、`Client/Desktop/ui/stage.mjs`、`Client/Desktop/ui/work-surface.mjs`、`Client/Desktop/ui/work-transcript.mjs`、`Tool/presentation/projection.mjs`

### value.mjs

[Tool/presentation/value.mjs](value.mjs) · tool.presentation · 环1 · 自有源码，顶部注释链由本工具维护

源码声明　`object`、`parse`、`display`、`renderToolValue`

引用方　`Client/Desktop/test/desktop-ui-stage106.test.cjs`、`Tool/presentation/desktop.mjs`、`Tool/workbox/presentation/desktop.mjs`
