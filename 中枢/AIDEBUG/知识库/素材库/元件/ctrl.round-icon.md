# 圆形图标按钮

- **分类**：基础交互控件
- **登记 ID**：`ctrl.round-icon`
- **源码**：[ui-foundation.css](../../../../../核心/OS/Theme/official/default/ui-foundation.css)
- **接口**：`.ui-icon-button`

## 状态
- 实现状态：`default`、`hover`、`active`、`focus-visible`、`disabled`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 用在顶栏、返回、分页和媒体操作，不占文字按钮宽度。
- 从键盘聚焦图标并操作，核对按钮名称和反馈。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 所有关闭、搜索、翻页、缩放与顶栏小图标复用 32px 正圆按钮与居中 SVG 图标。
- 图标可见不等于可操作；空白视图不得吞按钮输入。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
