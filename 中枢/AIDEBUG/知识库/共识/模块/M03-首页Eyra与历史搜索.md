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

### 源文件与职责

| 文件相对路径 | 职责 | 对应 AI-NODE（含所属链路） |
| --- | --- | --- |
| 核心/OS/Program/os/launcher.mjs | 公共工具 | os.desktop |
| 核心/OS/Program/os/servers/app-servers.mjs | 档案、图表和 SSH 终端 | os.servers、workspace.servers |
| `核心/OS/Program/os/app.mjs` | 首页装配与发送 | `os.home` |
| `核心/OS/Client/Desktop/ui/chat-column.mjs` | 按回合渲染 | `eyra.chat-column` |
| `核心/OS/Client/Desktop/ui/history.mjs` | 历史动作与作用域 | `eyra.history` |
| `核心/OS/Client/Desktop/ui/history-search.mjs` | 作者、正文与定位 | `eyra.search` |
| `核心/OS/Client/Desktop/ui/history-pages.mjs` | 代次隔离与分页 | `eyra.pages` |
| `核心/OS/Core/workspace_message_revision.go` | 原档追加修订 | `core.history` |

### 上下游调用关系

首页 → setupHistory → createHistorySearch / HistoryPages → workspace.history → 原档；选区修改 → reviseHistory → message_revision 追加 → 下一轮按修订还原。

### 数据与状态变化

首页工具执行流以 Core 会话、执行者实例、代次和当前输入为归属。新独立轮次确认前保持实时工具流为空，同一执行内补充输入沿用该执行的归属。工作日志先更新再投影。思考时长使用 Core 发布的毫秒边界，显示在同一条状态行中。已结束执行的实时工具流与最终正文在同一次布局更新中交接，回执仍可从历史读取。

分页 scope 由 core_epoch、session_id、history_segment 确定；搜索携 task_id、segment、query、match_authors。复制不写原档；message_mark 是阅读标记，message_edit 才改变之后采用的正文。

**历史页码：已统一裁决为每组 10 页（`PAGE_WINDOW = 10`）。**
- [共用分页](../../../../UI/pagination.mjs) 渲染至多 10 个连续页码，与请求记录、主题选择共用数字按钮和忙态。历史用 [history-pages.mjs](../../../../../核心/OS/Client/Desktop/ui/history-pages.mjs) 独立维护页组和档案读取；左右按钮 ±10 移动窗口中心，重叠数字保留节点，点击页号才读取档案。

### 容易复现的问题

连续相同文字错改另一条 → 用原件身份、选区和版本回验；切会话迟到结果不能覆盖新页。

### 离线恢复与可见性

在隔离的归档场景里，回执确认后同时核对当前窗口的待发送列表和保存的草稿。断线重载时，已确认的消息应保持移除。若同一编号已对应新条目，旧回执不能移除替换项。重新打开主窗时，检查输入框和面板的可见性、透明度及交互状态，再核对草稿正文。宿主窗口可见只证明容器已显示。

参见 [homearchive.recovery 回放](../../../../../核心/OS/AIDEBUG/ui-probe/home-cold.cjs)和[首页启动测试](../../../../../核心/OS/Client/Desktop/test/home-bootstrap.test.mjs)。

## 7. 接手说明

留下合成消息的排列、查询词、页码、手势方向和触发跳动的更新顺序。若模型切换也参与复现，附上切换发生时该轮回复是否结束。

[模块矩阵](../03-模块共识矩阵.md) · [知识库目录](../../INDEX.md)
