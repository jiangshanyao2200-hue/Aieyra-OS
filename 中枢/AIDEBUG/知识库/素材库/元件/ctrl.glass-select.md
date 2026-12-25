# 玻璃下拉选择（无框/全框变体）

- **分类**：基础交互控件
- **登记 ID**：`ctrl.glass-select`
- **源码**：[glass-select.mjs](../../../../../核心/OS/Client/Desktop/ui/glass-select.mjs)
- **接口**：`setupGlassSelects`

## 状态
- 实现状态：`default`、`hover`、`focus-visible`、`expanded`、`disabled`、`selected`、`active`、`busy`
- 边界：普通、说明和目录三种列表都标出当前项。忙碌或禁用时收起列表，忽略迟到的点击。

## 复用与验收
- 联系人等普通页面复用无框版，模型参数使用全框版。
- 打开后用键盘选项，按 Escape 关闭并核对焦点。
- `models.controls` 核模型连接的全框控件。

## 硬红线
- 普通下拉保留无框样式。模型与服务商使用各自的全框样式。将请求状态写到原生 select 的 aria-busy。
- 显示层复用原生 select 值，不能抢写调用方的选择。

## 2026-12-19 状态复核

- 分别按住普通与服务商全框按钮核对反馈和位置。打开列表、切换忙态、重开，旧项不能提交。
- 使用独立资料运行 `node 中枢/AIDEBUG/hub.mjs replay foundation --isolated`，查找 `foundation.select` 的当版记录。

## 2026-12-18 历史审查（修复前）
- **已验证能力**：`glass-select.mjs`（L40–241）已将 `select.disabled` 同步至 `.glass-select` 按钮并关闭已展开浮层（L94–97），支持 `aria-expanded`、`aria-selected`、`aria-disabled` 及 `motionAllowed` 退场（L49）；全部 3 个登记消费者（`contacts.mjs`、`app.mjs`、`settings-controller.mjs`）均命中 `setupGlassSelects`。
- **缺口实证**：按钮 `active` 按下态未在无框/全框两套样式变体上逐项实窗核验；模块未镜像 `aria-busy`，忙态由外部触发控件承担。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
