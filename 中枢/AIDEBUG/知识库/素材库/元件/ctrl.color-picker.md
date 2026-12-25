# 玻璃取色器

- **分类**：基础交互控件
- **登记 ID**：`ctrl.color-picker`
- **源码**：[glass-color.mjs](../../../../../核心/OS/Client/Desktop/ui/glass-color.mjs)
- **接口**：`colorField`、`validHex`

## 状态
- 实现状态：`default`、`open`、`invalid-hex`、`focus-visible`、`disabled`
- 边界：禁用立即关闭颜色板，旧面板及无效颜色不能改写原值。

## 复用与验收
- 系统外观的颜色值预览；取消后仍保留已保存值。
- 尝试预设值和非法十六进制，确认触发值与反馈。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 统一使用 colorField。可传 disabled，后续通过返回按钮的 disabled 更新。
- 输入无效不写入，不能把预览值当成持久化。

## 2026-12-19 状态复核

- 打开后输入非法颜色，随即禁用并尝试改值。再打开，确认旧面板的输入无效。
- 使用独立资料运行 `node 中枢/AIDEBUG/hub.mjs replay foundation --isolated`，查找 `foundation.color` 的当版记录。

## 2026-12-18 历史审查（修复前）
- **已验证能力**：离线单测已核验 `validHex` 合法/非法十六进制校验；`glass-color.mjs`（L40–51）在非法输入时设置 `aria-invalid="true"`、`aria-describedby` 与 `.glass-color-error` 并保留原值，支持 Escape/Tab/Enter 回焦（L73–82）；消费者 `look.mjs` 命中 `colorField`。
- **缺口实证**：`colorField(doc, {value, label, onChange, dropdown})` 未暴露统一 `disabled` 入参或禁用切换接口。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
