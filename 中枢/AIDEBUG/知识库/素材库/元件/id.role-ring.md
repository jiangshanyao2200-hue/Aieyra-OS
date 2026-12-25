# 统一角色头像光圈（6 效全集）

- **分类**：身份、光圈与动效
- **登记 ID**：`id.role-ring`
- **源码**：[role-identity.mjs](../../../../../中枢/UI/role-identity.mjs)
- **接口**：`createRoleRing`、`paintRoleRing`、`CONTACT_EFFECT_FIELDS`、`normalizeContactEffects`、`applyContactEffects`

## 状态
- 实现状态：`idle`、`thinking`、`waiting`、`tool`、`reduced-motion`、`hidden-paused`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 角色头像、会话、程序 Agent 和外观预览使用。
- 切换静息/思考/工作，减少动效时状态仍可区分。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 全 OS 任意角色光圈与 6 项动效覆盖必须经由 中枢/UI/role-identity.mjs 渲染。
- 角色可有光圈；Link 工位不是角色光圈，不使用本效果。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
