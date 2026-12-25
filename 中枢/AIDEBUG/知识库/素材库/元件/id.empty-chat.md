# 空会话底部身份呈现

- **分类**：身份、光圈与动效
- **登记 ID**：`id.empty-chat`
- **源码**：[role-identity.mjs](../../../../../中枢/UI/role-identity.mjs)
- **接口**：`createEmptyChatIdentity`

## 状态
- 实现状态：`empty`、`hidden`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 空会话与程序会话使用同一身份组件。
- 切换角色预览，再从真会话开始输入验证空态退出。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 新建/空会话底部身份展示复用 createEmptyChatIdentity，保持与 Eyra 一致视觉。
- 有消息时保留实际作者，不以默认身份覆盖历史。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
