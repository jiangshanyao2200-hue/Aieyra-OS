# 模态玻璃弹窗

- **分类**：浮层与容器
- **登记 ID**：`box.dialog`
- **源码**：[interaction.mjs](../../../../../核心/OS/Client/Desktop/ui/interaction.mjs)
- **接口**：`bindDialog`

## 状态
- 实现状态：`open`、`close`、`escape`、`return-focus`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 用于模型编辑/挑选、附件、历史选区等真模态。
- 打开、按 Escape、再打开执行确认，检查回焦。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 所有模态窗口统一用原生 <dialog class='ui-dialog'> + bindDialog，保障 Esc 回焦与 IME 安全。
- 打开时保留 IME；只有关闭完成才能销毁所在表单。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
