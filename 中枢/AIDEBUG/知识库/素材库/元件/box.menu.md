# 顶层锚定菜单

- **分类**：浮层与容器
- **登记 ID**：`box.menu`
- **源码**：[interaction.mjs](../../../../../核心/OS/Client/Desktop/ui/interaction.mjs)
- **接口**：`positionMenu`、`positionTopbarMenu`、`bindMenuKeys`

## 状态
- 实现状态：`keyboard-focus`、`open`、`escape`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 账号、模型、媒体与联系人操作依锚定位。
- 在靠近边缘的锚点打开，再用 Escape 退出。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 下拉与右键菜单统一使用 Popover API 与 positionMenu/positionTopbarMenu，禁止手算溢出坐标。
- 放得下可交互项比固定在某个像素重要；不可裁剪末项。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
