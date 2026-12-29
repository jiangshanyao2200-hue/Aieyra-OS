---
module_id: M06
status: active
zone: runtime.settings
---
# M06 模型连接、服务商与 API 账本

模型选择、请求执行和用量统计各有自己的时间点。排查切换后仍显示旧模型或账本数值异常时，先对照请求发起时间、连接、协议和统计范围。

## 1. 从哪里开始

在中枢搜索 `api.models`，对应的源码入口是 `核心/OS/Client/Desktop/ui/connection.mjs`。沿 `setupConnection` 进入 `saveParam`，检查一次参数修改如何更新原控件、保存并读回。

## 2. 调用路径

- `核心/OS/Client/Desktop/src/model-pool.cjs` 处理模型配置。Go 端在 `核心/OS/Core/model_pool.go` 的 `validateRequestSettings` 核对请求路径和适配器。
- 桌面 `ui/request-records.mjs` 的 `load` 为每次查询分配序号，区分来源、页码、模型、角色与时间范围。汇总逻辑见 `host/request-records.cjs`。

## 3. 行为约束

- model.parameter-paint · 参数切换就地更新并静默同步，不在读回前重建整树
- ledger.atomic-paint · 保留已呈现记录至当前来源与筛选响应返回；旧响应不得覆盖新查询
- model.snapshot-owner · 现有客户端不得混入热更新后的模型或连接；在途请求保留自身快照

## 4. 修改示例

为账本增加筛选项时，让先发出的查询较晚返回。核对工具栏、列表与汇总仍显示第二次选择。准备有用量、缺用量和直接服务请求三类合成记录，检查未知值与零值分开统计。

## 5. 离线检查

在仓库根目录运行。测试用本地样本检查协议切换、能力判断、角色选择和账本汇总。真实服务连通性需另行验证。

```powershell
node --test 核心/OS/Client/Desktop/test/model-switch.test.cjs 核心/OS/Client/Desktop/test/model-selection.test.cjs 核心/OS/Client/Desktop/test/request-records.test.cjs
```

## 6. 联测

相关回放场景为 `models`、`pages`、`handover`。让模拟请求保持未完成，再切换协议和筛选条件。核对旧请求沿用原配置，新请求使用新选择。翻页前后，统计范围应与筛选项保持一致。

### 源文件与职责

| 文件相对路径 | 职责 | 对应 AI-NODE（含所属链路） |
| --- | --- | --- |
| `核心/OS/Client/Desktop/ui/connection.mjs` | 连接页与套用控制 | `api.models` |
| `核心/OS/Client/Desktop/ui/providers-page.mjs` | 服务商池 | `api.providers` |
| `核心/OS/Client/Desktop/ui/model-editor.mjs` | 按稳定身份编辑 | `settings.model-editor` |
| `核心/OS/Client/Desktop/ui/request-records.mjs` | 本地与官方账本 | `api.records` |
| `核心/OS/Client/Desktop/host/request-records.cjs` | 宿主本机记录 | `desktop.records` |
| `核心/OS/API/codec/responses.go` | Responses 事件解码 | `core.codec` |
| `核心/OS/API/codec/chat.go` | Chat 事件解码 | `core.codec` |

### 上下游调用关系

设置装配 → setupConnection → setupProviders / openModelEditor；请求记录 → api.account(requests_local 或 requests_official) → 分类展示。请求编解码属于 API 层，不由控件实现。

### 数据与状态变化

DeepSeek 官方通道使用已提交运行上下文的追加历史。Work、PAC 和工具箱等观察值只在发生变化或消失时追加记录。稳定工具表和历史消息在同一配置下保留原有顺序。启用工具的 DeepSeek 思考请求保留同源历轮推理字段。权限、协议或压缩边界改变时重新核对可复用前缀。

设置进程环境变量 `AIEYRA_CACHE_DIAGNOSTICS=1` 后，请求账本的 `usage.cache_prefix` 记录 Core 请求工具表与系统段的哈希、共享历史消息数、变化区段及尾部估算用量。实际命中比较同条账本中服务商返回的 `cached_tokens` 和 `input_tokens`。
本地查询 page/page_size/model/role/start/end；cached == null 显示未报告；数值 0 是有效用量。模型编辑异步 revision 废弃迟到回包，不能代替持久化冲突检查。

| 用户动作 | 取值边界及可复查位置 |
| --- | --- |
| 给某个模型套参数 | `connection.mjs / modelBox` 按当前模型 ID 和种类选来源，排除自己、不同种类及已套用其他模板的模型。保存操作使用 `id / kind / template_id`。取消选择目标、窄窗折行或候选为空，都不应凭视觉位置偷偷换成另一条关系。 |
| 给模型改名或选协议 | `model-editor.mjs` 的保存用稳定的 `model.id` 与 `expected_version`；展示别名不是新的请求 ID。聊天模型支持多个协议选项时，连接页才给协议控件；“跟随服务商”和显式覆盖应能区分。Responses 与 Chat 的事件由 API/codec 解读。 |
| 查价格或能力 | `connection.mjs` 请求 models.dev、OpenRouter 的参数与价格；`model-editor.mjs` 按字段标来源，区分官方基础价、参考价、按次或动态计价、暂无报价。成功拉到一项不能冒充两处都成功，缺报价不是免费。 |
| 核对实际请求 | `requests_local` 在桌面宿主按当前资料根读本机账本；`requests_official` 查询官方账号，费用与本机线路不是同一列。请求次数、余额、token M 与缓存占比分开解读。 |

角色卡沿个人/外观页的轻玻璃基准。主模型、套用来源、协议的全框选择器同高；上下行共享标签起点和控件起点，数值框与滑轨右端对齐。不把某个屏宽的列宽当成用户在所有窗口下的要求。

#### DeepSeek 与 Workspace 搭档

Aria 和 Mira 在支持历史追加的官方路由上，各自保留稳定前缀。待办只在本项目报告数量与回执号。独立工具可以同轮提出，调用和结果之间不插入新提示。实际文件修改与依赖前一步的验收仍依次执行。见 `TestDeepSeekWorkspaceThinking`、`TestDeepSeekWorkspaceToolBatch` 和 `Client/Desktop/test/deepseek-catalog.test.cjs`。这些为离线协议回归，外部效果须另行验证。

### 容易复现的问题

把无数据绘成 0% → 分别验缺失、真零、非零；混用官方费用与本机线路 → 对照来源切换后的列。模型连接行的标签轴、滑条终点和窄窗折行都属于验收。

## 7. 接手说明

提供合成配置中的连接编号、模型编号、协议、请求顺序与预期汇总。删除真实密钥、地址参数、消息和响应正文后再共享复现材料。

[模块矩阵](../03-模块共识矩阵.md) · [知识库目录](../../INDEX.md)
