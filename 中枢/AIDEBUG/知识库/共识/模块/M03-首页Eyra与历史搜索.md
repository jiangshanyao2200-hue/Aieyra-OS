---
module_id: M03
status: active
zone: runtime.chat
---
# M03 首页 Eyra 与历史搜索

搜索命中错误和阅读位置跳动可能同时发生。先确认请求所属的会话，再比较命中的消息、所在页和渲染后的阅读位置。

## 1. 从哪里开始

在中枢搜索 `eyra.history`，对应的源码入口是 `核心/OS/Client/Desktop/ui/history.mjs`。`setupHistory` 创建历史列表和回到最新消息的入口。

## 2. 调用路径

- 同目录的 `history-pages.mjs` 负责分页，`history-search.mjs` 处理搜索，`history-selection.mjs` 处理选区。先核对命中的消息，再查看列表如何恢复锚点。
- `chat-reading.mjs` 处理阅读意图，`chat-history-layout.mjs` 计算较早消息的布局。
- `核心/OS/Core/conversation_history.go` 的 `conversationHistory` 读取会话历史。切换模型后的历史适配另见 `核心/OS/Core/model_handover.go`。

## 3. 行为约束

- chat.reading-vs-follow · 只有纵向阅读意图暂停追尾；发送开始新的读位代次
- chat.history-owner · 读历史前后都核对所属会话；打开档案不启动任何任务

## 4. 修改示例

给历史列表加入新的行样式时，构造两条时间接近、正文等长的不同消息。先向上滚动并保留选区，再让旧行高度迟到。确认阅读锚点仍对应同一消息，回到底部后新回复可继续跟随。

## 5. 离线检查

在仓库根目录运行。检查历史行尺寸、滚动意图、过期更新和中断后的段落恢复。

```powershell
node --test 核心/OS/Client/Desktop/test/chat-history-layout.test.cjs 核心/OS/Client/Desktop/test/chat-reading-intent.test.cjs 核心/OS/Client/Desktop/test/transcript-recovery.test.cjs
```

## 6. 联测

相关回放场景为 `eyra`、`reading`、`pages`、`handover`。在合成历史中定位较早消息，翻页后切换会话。等首个查询返回，确认当前会话没有混入旧结果。打开档案期间检查任务数和工具调用数保持不变。

## 7. 接手说明

留下合成消息的排列、查询词、页码、手势方向和触发跳动的更新顺序。若模型切换也参与复现，附上切换发生时该轮回复是否结束。

[模块矩阵](../03-模块共识矩阵.md) · [知识库目录](../../INDEX.md)
