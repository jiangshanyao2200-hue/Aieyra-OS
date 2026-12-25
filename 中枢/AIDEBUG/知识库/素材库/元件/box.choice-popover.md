# 选择浮层与焦点

- **分类**：浮层与容器
- **登记 ID**：`box.choice-popover`
- **源码**：[interaction.mjs](../../../../../核心/OS/Client/Desktop/ui/interaction.mjs)
- **接口**：`setupChoicePopover`

## 状态
- 实现状态：`open`、`close`、`keyboard-focus`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 对话或群聊的选择动作不是普通悬停提示。
- 点击打开、选一项，再按 Escape 验证触发按钮恢复。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 有选择行为的原生 popover 共用，关闭时恢复触发语义。
- 等待选择时可交互，关闭不接收迟到的旧高亮。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
