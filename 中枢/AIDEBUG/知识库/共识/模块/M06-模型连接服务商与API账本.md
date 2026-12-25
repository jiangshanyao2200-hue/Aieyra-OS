# M06-模型连接服务商与API账本

- model.parameter-paint · 参数切换就地更新并静默同步，不在读回前重建整树
- ledger.atomic-paint · 保留已呈现记录至当前来源与筛选响应返回；旧响应不得覆盖新查询
- model.snapshot-owner · 现有客户端不得混入热更新后的模型或连接；在途请求保留自身快照
