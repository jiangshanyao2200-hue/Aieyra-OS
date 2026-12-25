# 菜单悬停滑行

- **分类**：动效与过渡
- **登记 ID**：`motion.hover-glide`
- **源码**：[glide.mjs](../../../../../核心/OS/Client/Desktop/ui/glide.mjs)
- **接口**：`hoverGlide`

## 状态
- 实现状态：`hover`、`leave`、`focus-visible`、`reduced-motion`
- 边界：减弱动效时省去用于启动过渡的布局读取。禁用项不保留高亮。

## 复用与验收
- 相邻菜单项移动的是承托底片，选项节点保持。
- 从第一项直接跨到第三项，观察快速反向和焦点。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 相邻控件共用滑动高亮。关闭动效时直接定位，不改变焦点和选中语义。
- 底片不拦真实点击，选中语义不随着 hover 混用。

## 2026-12-19 状态复核

- 开启减弱动效，依次移入可用项与禁用项。核对跳转及隐藏标记。
- 使用独立资料运行 `node 中枢/AIDEBUG/hub.mjs replay foundation --isolated`，查找 `foundation.hover` 的当版记录。

## 2026-12-18 历史审查（修复前）
- **已验证能力**：`glide.mjs`（L13–41）通过共享 `span.glide` 底片与 `plate.style.translate` 跟随悬停及 `:focus-visible`（L29–30），显式跳过 `[aria-disabled=true]`（L27）并在 `close()` 撤除监听与底片；4 个登记消费者均命中 `hoverGlide`。
- **缺口实证**：模块未引入 `motionAllowed`（仅首次显示设 `dataset.jump='true'`，L20–23），减少动效完全依赖全局 CSS `transition:none!important`（`ui-foundation.css` L86–87），需与全局退化规则联合复验。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
