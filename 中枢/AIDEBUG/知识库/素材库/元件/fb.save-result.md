# 保存结果反馈

- **分类**：运行免疫与反馈
- **登记 ID**：`fb.save-result`
- **源码**：[ui-foundation.css](../../../../../核心/OS/Theme/official/default/ui-foundation.css)
- **接口**：`.settings-save[data-saved=true]`、`.settings-save[data-saved=false]`

## 状态
- 实现状态：`success`、`failure`、`reduced-motion`
- 边界：成功与失败各有文字和静态颜色。重试取消上次复原计时。

## 复用与验收
- 实际设置的成功/失败保存共用动画；样件只回放视觉。
- 分别点保存和失败状态；减少动效仍须辨别结果。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 用 saveWithFeedback 等待保存返回，再显示结果。失败时保留可重试状态。
- 不以动画完成作为保存成功，不把失败改成空状态。

## 2026-12-19 状态复核

- 关闭动画，模拟失败后立即重试成功，再模拟异常。核对文字、颜色和禁用状态。
- 使用独立资料运行 `node 中枢/AIDEBUG/hub.mjs replay foundation --isolated`，查找 `foundation.save` 的当版记录。

## 2026-12-18 历史审查（修复前）
- **已验证能力**：`connection.mjs`（L86–88）在真实保存结果返回后设置 `dataset.saved = ok ? 'true' : 'false'`；`ui-foundation.css`（L309–310）为 `[data-saved=true]` 提供了静态底色 `#dfe9e0`、深色字与 `::before` 勾选标记，在减少动效下仍可辨识。
- **缺口实证**：`ui-foundation.css`（L311）对 `[data-saved=false]` 仅声明 `animation:save-shake .36s ease`，缺少非动画静态提示（边框/色标/文字图标）；在 `body.reduce-motion` 或 `prefers-reduced-motion:reduce`（L86–87 禁用全部动画）下，失败态按钮无静态视觉反馈。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
