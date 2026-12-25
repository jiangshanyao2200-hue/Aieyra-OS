# 精密磁吸滑条

- **分类**：基础交互控件
- **登记 ID**：`ctrl.range`
- **源码**：[tidy-range.mjs](../../../../../核心/OS/Client/Desktop/ui/tidy-range.mjs)
- **接口**：`bindTidyRange`

## 状态
- 实现状态：`default`、`recommended`、`disabled`
- 边界：禁用期间不提交精确值，父级恢复时重新采用滑条当前值。

## 复用与验收
- 对话布局与外观预览的精确参数。
- 键盘调节轨道，比较数值、填充与推荐点，反复拉动不改其他行。
- `appearance.sliders` 检查真实拖动与参数归属。

## 硬红线
- 连续参数复用磁吸逻辑。禁用原始滑条时，精确数字框同步停用。
- 不要重建正在操作的输入；布局归属不得跨角色。

## 2026-12-19 状态复核

- 用数字框改值，在同一帧禁用并再次输入。恢复后核对数值和输入事件数。
- 使用独立资料运行 `node 中枢/AIDEBUG/hub.mjs replay foundation --isolated`，查找 `foundation.range` 的当版记录。

## 2026-12-18 历史审查（修复前）
- **已验证能力**：离线单测已核验 `tidyValue` 边界裁剪与 `magneticValue` 推荐点磁吸（`cultivation.test.mjs`）；全部 3 个登记消费者（`chat-layout.mjs`、`connection.mjs`、`profile-media.mjs`）均命中 `bindTidyRange`。
- **缺口实证**：`tidy-range.mjs`（L23–66）生成伴随精确输入框 `.range-number`（L31），但未将原生 `input.disabled` 同步至 `number.disabled`，也未在 `disabled` 时阻断伴随输入框更新。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
