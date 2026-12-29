# 编程Agent全面升级执行计划

本页保留工程设计与复核方法。当前实现以仓库内的源码和测试结果为准。

## 核心升级与验收对照表

| 模块 | 落地内容与关键文件 |
|---|--- |
| **1. 开放非防御型 `CodingHarness`** | `核心/OS/Agent/coding/`（`prompt.go`、`micro_compact.go`、`guard_hooks.go`、`explore.go`、`helpers.go`、`coding_test.go`）<br>- **零硬编码道德/防御墙**：内置 `<coding_craft>` 仅为非强制工程引导，所有个人边界/道德规则完全交由用户可编辑提示词 / 云端配置（`UserBoundaries`）自定义。<br>- 自动识别 GPT/Claude/Gemini 三家族给温和建议、自动加载工作区 `AGENTS.md`/`CLAUDE.md`。<br>- 已接入 `Core/matrix_agent_runtime.go` 主循环冻结前缀。 |
| **2. 三厂云端缓存优化 + 粘性路由** | - **GPT Responses**：`API/request/responses.go`（`tools` 确定性排序 + `prompt_cache_retention: "24h"`）、`API/transport/client.go` + `Core/responses.go` + `Core/matrix_agents.go` + `Core/matrix_agent_runtime.go`（跨工具轮与跨回合会话级 `x-codex-turn-state` 粘性路由 + `session_id`/`session-id` 双头）、`Core/eyra_context.go`（重型静态观测上移冻结前缀 + 日历级时钟 `fastDateClock`）。<br>- **Claude Messages**：`API/request/native.go` 注入三断点 `cache_control: {"type":"ephemeral"}`（排序工具尾、结构化 system 块、历史滚动锚点）。<br>- **Gemini Native**：`API/request/native.go` 确定性排序 `functionDeclarations` + 完整保留 `thoughtSignature`。 |
| **3. Go 原生编程四件套 + 编辑后静默快检** | `核心/OS/Tool/base/official/fs/`（`fs.go`、`edit.go`、`syntax_check.go`、`fs_test.go`）<br>- `read_file` / `grep_search` / `glob_files` / `edit_file`（4 级渐进容错匹配、省略号占位符拦截、CRLF/LF 保留、失败附 `nearest_lines` 真实行号纠错），只读三件套默认并行执行。<br>- **编辑后静默快检**：`edit_file` 落盘后自动跑 `<800ms` 语法检查（Go `go/parser`、JSON `encoding/json`、JS `node --check`、Python `py_compile`），把结果直接挂在 `syntax_check` 回执里，不阻塞写入。 |
| **4. 进阶大招全套落地** | ① **L2 零成本微压缩**：`Core/matrix_agent_runtime.go` 在上下文超 65% 水位时触发 `coding.MicroCompact`，零 LLM 调用折叠早期大块只读输出，不破坏正常轮缓存；<br>② **独立只读 Explore 子 Agent**：`Agent/coding/explore.go`（`RunExplore`），隔离上下文且仅开放只读工具；<br>③ **Codex Responses WebSocket v2**：`API/transport/responses_ws.go` + `responses_ws_test.go`（零三方依赖纯 Go RFC 6455 客户端，`previous_response_id` 增量发送 + 不支持时自动返回 `ErrWSFallback` 无缝降级 HTTP SSE）；<br>④ **终端 / Plan / Vision 强化**：`Core/shell.go` 显式 `status`/`command_ok` + 空轮询 5s 下限 + 防分页器环境变量；`update_plan` 报错附当前有效 `plan_id`/`revision`；`view_image` 显式区分 `native_vision`/`auxiliary_vision`/`ocr_fallback`。 |
| **5. 桌面 UI 6 大痛点 + 工作中途持续发消息** | ① 移除首页左上角固定 Plan（`current-work.mjs` / `companion.mjs`）；<br>② `#voice` 改为单槽“现在进行时”，不再竖向叠堆历史中间播报；<br>③ `中枢/UI/chat-tool-stream.mjs` 适配四件套人类摘要，终端非零退出/超时/取消绝对优先标红；<br>④ `ask-user.css` 统一全局磨砂玻璃小弹窗（`max-width: 540px`）+ **修复 `#pending-supplements` 待送达补充条浅色壁纸隐形问题**（改为高对比度统一玻璃条 + 绿色送达指示灯）；<br>⑤ `shell-workspace.mjs` + `work-surface.css` 升级为 `pty-float` 可拖拽/可右下角缩放/位置持久化/不挤压聊天的悬浮终端窗。 |
| **6. AIDEBUG 真实云端模型实战套件** | 新增 `中枢/AIDEBUG/live-coding-suite.cjs` 并接入 `中枢/AIDEBUG/hub.mjs live-coding --isolated`（显式放行外网、密钥经环境变量 `AIEYRA_LIVE_TOKENS_FILE` 注入，绝不落盘进仓库），一键在隔离桌面窗里给 GPT / Gemini / Claude 派发真实修 Bug + 跑测试 + **工作中途持续发消息**任务，同步抓 UI 截图与 `usage.jsonl` 账本。 |
