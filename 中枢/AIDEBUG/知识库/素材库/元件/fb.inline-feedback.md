# 表单行内友好反馈条

- **分类**：运行免疫与反馈
- **登记 ID**：`fb.inline-feedback`
- **源码**：[feedback.mjs](../../../../../核心/OS/Client/Desktop/ui/feedback.mjs)
- **接口**：`feedbackSummary`、`feedbackContent`、`setFeedback`、`reportSystemError`

## 状态
- 实现状态：`summary`、`details-expanded`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 请求记录、设置保存、账号和会话错误就地反馈。
- 展开样例错误详情，再检查原操作是否仍可用。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 局部状态/错误摘要统一走 feedbackSummary 转为自然人话。
- 只显示安全摘要；第一次无结果和加载失败是不同状态。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
