# 全 OS 共用聊天消息列

- **分类**：身份、光圈与动效
- **登记 ID**：`id.chat-column`
- **源码**：[chat-column.mjs](../../../../../核心/OS/Client/Desktop/ui/chat-column.mjs) · [forms.css](../../../../../核心/OS/Client/Desktop/ui/forms.css) · [conversation-shared.css](../../../../../核心/OS/Client/Desktop/ui/conversation-shared.css)
- **接口**：`setupChatColumn`、`.shared-chat-messages`、`.chat-entry`、`.chat-main`、`.chat-text`

## 状态
- 实现状态：`empty`、`streaming`、`assistant`、`user`、`tool-receipt`、`scaled-compact`

## 两人各自完成时

同一条输入只保留一行，每位成员按自己的执行编号更新。停止其中一位只改变该成员行。收到另一位的回执、加载图片或调整窗口时，保留已有行、文本选区和上翻锚点。

`paintModelBoundary` 绑定已确认的切换记录。新回复从光圈区进入历史列后仍保留分隔线，切换菜单的预告不能作为历史事实。复验 `partners.home`、`reading.anchor` 和 `handover.stop`。

## 设计契约与硬红线
1. **唯一对话排版来源**：Eyra 首页、联系人/程序 Agent 对话以及中枢潜意识小窗均直接调用 `setupChatColumn`，禁止为新对话框手写另一套消息气泡 HTML/CSS。
2. **用户外观全量继承**：角色名、助手正文、用户正文分别继承 `--os-identity-*`、`--os-assistant-*`、`--os-user-*`；紧凑窗口仅通过 `--sub-scale` 统一缩放，保留原汁原味的头像光圈、间距和字体气韵。
3. **零消息框噪点**：正文直接落于透明表面，不套外层气泡卡片。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
