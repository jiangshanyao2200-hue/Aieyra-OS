# 滚动边缘渐隐

- **分类**：基础交互控件
- **登记 ID**：`ctrl.soft-scroll`
- **源码**：[workspace.css](../../../../../核心/OS/Client/Desktop/ui/workspace.css)
- **接口**：`.soft-scroll`

## 状态
- 实现状态：`default`、`fade-top`、`fade-bottom`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 对话、群聊与联系人内部读区保持普通滚动。
- 真实滚轮读到末项，核边缘渐隐是否只提示还能滚动。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 对话和群聊滚动区复用；边缘更新由 setupScrollEdges 管理，不屏蔽原生滚动。
- 不用遮罩替代实际滚动；表格横滚不触发外层纵读。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
