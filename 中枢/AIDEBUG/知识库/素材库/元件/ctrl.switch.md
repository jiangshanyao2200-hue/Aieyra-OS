# 胶囊滑动开关

- **分类**：基础交互控件
- **登记 ID**：`ctrl.switch`
- **源码**：[ui-foundation.css](../../../../../核心/OS/Theme/official/default/ui-foundation.css)
- **接口**：`.template-toggle`、`.key-switch`

## 状态
- 实现状态：`unchecked`、`checked`、`hover`、`active`、`focus-visible`、`disabled`、`reduced-motion`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 模型连接的布尔状态依附原控件；样件用同样的轨道和拇指。
- 切换一次，再快速反向，核对位置和 aria-checked。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 布尔开关优先复用 .template-toggle / .key-switch 轨道与弹性拇指过渡。
- 失败回退保留控件节点；禁用不能继续切换。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
