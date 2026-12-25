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

## 7. 接手说明

提供合成配置中的连接编号、模型编号、协议、请求顺序与预期汇总。删除真实密钥、地址参数、消息和响应正文后再共享复现材料。

[模块矩阵](../03-模块共识矩阵.md) · [知识库目录](../../INDEX.md)
