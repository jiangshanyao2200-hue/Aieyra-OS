# 居中玻璃提问弹窗

- **分类**：浮层与容器
- **登记 ID**：`box.ask-user`
- **源码**：[ask-user.mjs](../../../../../核心/OS/Client/Desktop/ui/ask-user.mjs) · [ask-user.css](../../../../../核心/OS/Client/Desktop/ui/ask-user.css)
- **接口**：`setupAskUser`、`#ask-user`、`.ask-modal-card`、`.ask-option`、`.ask-custom-input`

## 状态
- 实现状态：`centered-modal`、`single-select`、`free-text`、`paged`、`submitted-receipt`、`composer-decoupled`

## 设计契约与硬红线
1. **居中独立弹窗**：首页与独立会话中以居中玻璃模态弹窗呈现，包含可点选项卡（含推荐标记、双击直发）与独立底部自定义输入框（Enter 发送，Shift+Enter 换行）。
2. **与主输入框彻底解耦**：绝不读写或劫持 `#composer` 的内容与 `normalDraft`，提交完成后立刻从 `closed` 与 `sessionStorage` 清理，杜绝已回答问题反复弹出。
3. **回执归流**：用户提交回答后，以标准工具回执形态落回共用聊天流，不再残留孤立弹窗。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
