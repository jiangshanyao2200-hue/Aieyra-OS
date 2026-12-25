# 轻量确认弹窗

- **分类**：浮层与容器
- **登记 ID**：`box.confirm`
- **源码**：[contacts.mjs](../../../../../核心/OS/Program/contacts/contacts.mjs)
- **接口**：`confirmDialog`

## 状态
- 实现状态：`open`、`danger`、`cancel-focused`、`reduced-motion`
- 边界：减弱动效时，关闭事件内直接移除弹窗。常规动效保留退场过渡。

## 复用与验收
- 联系人原地危险确认，不能替代可恢复的普通浮层。
- 打开后先检查取消焦点，再分别取消、确认样本。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 危险操作复用 confirmDialog。默认焦点在取消按钮上。
- 样件只改临时状态；危险动作等明确确认后才提交。

## 2026-12-19 状态复核

- 在减弱动效模式打开确认框。检查初始焦点，取消后核对返回值和节点移除。
- 使用独立资料运行 `node 中枢/AIDEBUG/hub.mjs replay foundation --isolated`，查找 `foundation.dialog` 的当版记录。

## 2026-12-18 历史审查（修复前）
- **已验证能力**：`contacts.mjs`（L1223）导出 `confirmDialog`，用于未保存修改放弃（L1686）等危险确认。
- **缺口实证**：`confirmDialog` 本地函数体未直接读取 `motionAllowed` 处理减少动效，目前完全依赖 `ui-foundation.css`（L86–87）全局 `body.reduce-motion` / `@media(prefers-reduced-motion:reduce)` 退化。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
