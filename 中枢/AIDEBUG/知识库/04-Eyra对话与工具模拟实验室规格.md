# Eyra 对话与工具模拟实验室规格

实验室用于复验首页正文、工具行和历史面板如何共同变化。用同一份界面观察短内容、长文本、连续工具、展开详情、切换历史和回到当前回合。涉及真实工具执行与持久化的结果，另走[桌面调试与 AIDEBUG](05-Aieyra-OS-Debug版本与AIDEBUG融合执行计划.md)。

## 宿主和界面

| 路径 | 责任 |
| --- | --- |
| `中枢/AIDEBUG/simulator/main.cjs` | 创建窗口、准备内存状态、注册实验接口、装载桌面页面和注入实验控件 |
| `中枢/AIDEBUG/simulator/eyra-tool-stream.mjs` | 管理回合、工具批次、等待与结束，协调滚动与历史面板 |
| `中枢/AIDEBUG/simulator/eyra-tool-stream.css` | 实验界面的行距、动效、工具预览和触顶状态 |
| `核心/OS/Client/Desktop/ui/history.mjs` | 桌面历史入口和读取流程 |
| `中枢/UI/chat-tool-stream.mjs` | 产品共用工具事件分类、批次、展示和资源清理 |

`createWindow` 使用桌面预载脚本，打开上下文隔离、沙箱与网页安全，关闭页面内的 Node 集成。宿主拒绝额外窗口和页面跳转。页面完成加载后由 `injectResearchUI` 接入实验控制器。实验样例必须独立于日用数据，核验记录只包含动作、状态和尺寸。

## 复现实验的顺序

1. 从空视口开始，加入一轮合成输入和一段短回复。确认内容使用上方可用空间，短内容不会随每次更新整体跳动。
2. 连续加入读取、搜索和一条较长的命令输出。滚动尚未溢出时保留自然高度，溢出后检查工作区域与输入区的边界。
3. 展开长内容、收起并加入一份新的计划状态。核对当前批次的操作顺序、折叠位置和焦点。
4. 在输出期间打开历史、切页、定位记录，然后切回当前回合。避免上一个回合的计时器覆写当前内容。
5. 最后核对完成和中断两条路径。进入下一轮之前，旧的等待状态和工具过程应已结束或明确标示中断。

## 工具展示样例

| 研发控制器入口 | 观察重点 |
| --- | --- |
| `mountReadTool`、`mountSearchTool` | 多项读取与搜索的短说明、返回数量与局部展开 |
| `mountShellTool` | 长输出逐行增长、预览行数、展开与收回 |
| `mountPatchTool` | 多行修改摘要、路径展示和最终结果 |
| `mountWebSearchTool` | 搜索过程中多次更新，旧批次不会替代当前批次 |
| `mountImageTool` | 图像预览的尺寸、加载失败和阅读位置 |
| `mountPlanSnapshot` | 计划发生变化时显示完整步骤和当前进展 |
| `mountAskUserTool` | 选项的键盘可达性、确认和待答状态 |

这里只验证界面反应。工具示例不授予执行权限，也不要求向远端发起请求。

## 历史与回执的契约

`registerResearchIPC` 对接内存样本。`history_segment` 在同一实验历史内保持稳定，历史行用独立 ID 和排序键定位。

- `history` 先按 `query` 过滤正文、摘要和标题，再处理定位、游标或页码。默认每页 30 项。指定 `locate_id` 后，命中应返回所在页与 `located=true`，未命中返回空列表和 `located=false`。
- `before` 用于向前取较早记录，保留当前批次的首项排序键和 `has_more`。普通分页未指定有效页码时读取最新页。数据不足一页时仍能显示当前页。
- `receipt` 分开处理输入、输出两个 UTF-8 字节偏移。偏移放在各自长度之内，响应带 `input_size`、`output_size`、`next_input`、`next_output` 与 `receipt_version`。实验端一次返回剩余内容，后续偏移归零。
- 用中文、换行、空文本和较长结果核对边界。切换记录后上一条的偏移不得带入另一条。实验端的默认回执只为显示样件服务。

## 迁回正式页面

先在 `中枢/UI/chat-tool-stream.test.mjs` 补最小状态样例，再将可复用逻辑放到共用实现。画面依赖的字体和间距服从宿主主题。重新走真实输入、切页、隐藏和重开，核对是否有迟到的动画、失效焦点或重复操作。实验代码留在 `simulator` 目录。

```powershell
node --test 中枢/UI/chat-tool-stream.test.mjs 核心/OS/Client/Desktop/test/stream-receipt-isolation.test.cjs
```
