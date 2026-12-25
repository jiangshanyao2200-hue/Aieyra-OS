# 思维涌现流组件

- **分类**：身份、光圈与动效
- **登记 ID**：`id.thought-view`
- **源码**：[thought-view.mjs](../../../../../核心/OS/Client/Desktop/ui/thought-view.mjs)
- **接口**：`createThoughtView`

## 状态
- 实现状态：`idle-shimmer`、`streaming`、`flow`、`fade`、`register`、`unfold`、`reveal`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 对话流、折叠投影和外观展示共用思考呈现。
- 切换输入/结果，节点离开撤下流式视图及动画。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 实时思考展示与动效预览统一复用 createThoughtView，确保预览与真实对话一致。
- 预览不启模型、不把思考文本当最终答复。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
