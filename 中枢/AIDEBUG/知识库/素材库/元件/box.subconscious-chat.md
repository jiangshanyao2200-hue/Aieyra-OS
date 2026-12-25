# 已退役的中枢副窗

2026-12-13 起取消独立入口，[协同记录](../../共识/07-协同记录与执行依据.md) 归开发知识库。以下为旧版归档，不再用于实现与验收。

# 中枢横屏等比潜意识对话窗

- **分类**：浮层与容器
- **登记 ID**：`box.subconscious-chat`
- **源码**：[map.mjs](../../../../../中枢/AIDEBUG/map.mjs) · [map.css](../../../../../中枢/AIDEBUG/map.css)
- **接口**：`.hub-sub-rail`、`.hub-sub-resize-corner`、`.hub-local-llm-dock`、`.hub-sub-fab-dock`

## 状态
- 实现状态：`collapsed-orbs`、`expanded-landscape`、`resizing-proportional`、`model-starting`、`model-running`、`model-error`

## 设计契约与硬红线
1. **Eyra 对话的横屏等比微缩版**：默认打开为 `560×364`（`1.54:1` 横屏黄金比例），拖动左上角热区时锁定该比例等比缩放，确保消息列与输入栏永远舒展协调。
2. **100% 复用基建元件**：光圈复用 `id.role-ring`、对话流复用 `id.chat-column`、底栏复用 `ctrl.composer`、表面材质直取 `var(--ui-topbar-surface)` 与 `var(--ui-radius)`。
3. **同心圆角缩放光弧**：左上角缩放热区（`.hub-sub-resize-corner`）以 `calc(var(--ui-radius, 18px) - 5px)` 绘制同心柔和纯白光弧，悬停浮现、无生硬直角。
4. **收起极简联动**：展开时顶部栏无缝承接本地模型光圈、名称、简短人话状态与可折叠运行记录；收起后自动退化为右上角小光圈 + 极简一行状态字与右下角潜意识触发光圈。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
