# 清凉玻璃材质令牌

- **分类**：设计令牌与材质
- **登记 ID**：`token.glass`
- **源码**：[ui-foundation.css](../../../../../核心/OS/Theme/official/default/ui-foundation.css)
- **接口**：`--glass-surface`、`--glass-filter`、`--glass-edge`、`--glass-shadow`、`--ui-topbar-surface`

## 状态
- 实现状态：`default`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 中枢节点展板、设置选择器、Link 档案共用材质。
- 查看同一材质在亮背景和普通背景下的字形与边缘。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 所有浮层、卡片与弹窗优先引用 --glass-* / --ui-topbar-* 令牌，禁止硬编码厚实黑底。
- 动效不重算整块玻璃模糊；玻璃上不重复加框。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
