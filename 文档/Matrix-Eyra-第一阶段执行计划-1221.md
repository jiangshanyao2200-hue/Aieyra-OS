# Matrix 与 Eyra 的执行与恢复验证

本页给出从首页输入到工具结果的最小验证计划。使用合成数据和独立工作目录，分别验证提交、执行、显示与中断恢复。每步只依赖上一步已确认的回执。

## 从发送到显示

| 阶段 | 责任入口 | 核对点 |
| --- | --- | --- |
| 输入 | [发送队列](../核心/OS/Client/Desktop/ui/send-queue.mjs) | 消息先进入可持久化的队列，派发前转为待确认 |
| 请求 | [首页](../核心/OS/Program/os/app.mjs) | 获取当前代次和会话，发送前完成草稿保存 |
| 执行 | [Core 工作区](../核心/OS/Core/workspace.go) | 结果属于当前执行成员和当前代次，最终回复保留所属输入 |
| 工具 | [活动投影](../核心/OS/Core/matrix_activity.go) | 工具调用、派发、结果和后台更新可回到同一操作 |
| 显示 | [聊天列](../核心/OS/Client/Desktop/ui/companion.mjs) | 进度和终态分离，显示后再做可见性检查 |

## 中断时的决策

- 保存失败发生在派发前时，核对输入是否仍可恢复。修复本地保存条件后再重试。
- 派发后丢失响应时，查询同一请求的接收结果。状态未知期间不能新建一个看似相同的请求重发。明确拒收时才进入可编辑处理。
- 新输入已开启下一代时，上一代的迟到回复、取消和工具进度不得覆盖当前轮。即使同一代存在多次输入，也要按回复归属区分。
- 工具尚未返回就中断，保留未知结果。恢复后先检查原操作和已有副作用，尤其是文件写入和长时间运行的命令。

## 验收顺序

先在 Core 核对过期代次、快照分页与工具回执，再验证桌面错误恢复和最终显示。

```powershell
go -C 核心/OS/Core test -run '^Test(MatrixGenerationGuardPreservesNewTurn|MatrixActivity|ActivityPartialTail)' .
node --test 核心/OS/Client/Desktop/test/turn-scope.test.cjs 中枢/AIDEBUG/daily-conversation.test.mjs
```

每组记录测试输入的类别、触发动作、预期终态、观察结果与遗漏项。禁止把排队、窗口启动或尚未观察到错误当成完整执行成功。显示层的独立核验见 [Eyra 双向观察](Eyra内外双向体验.md)。
