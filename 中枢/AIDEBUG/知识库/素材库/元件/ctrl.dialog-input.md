# 弹窗文本输入

- **分类**：基础交互控件
- **登记 ID**：`ctrl.dialog-input`
- **源码**：[ui-foundation.css](../../../../../核心/OS/Theme/official/default/ui-foundation.css)
- **接口**：`.ui-dialog-input`

## 状态
- 实现状态：`default`、`focus-visible`、`invalid`
- 边界：错误边框持续到调用方清除错误或校验通过。错误原因由调用方说明。

## 复用与验收
- 独立原生弹窗的文本输入样式与表单语义。
- 在样件弹窗输入，再检查 Escape、回焦和非提交取消。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 输入无效时设置 aria-invalid 或触发浏览器原生校验，保留可编辑内容。
- 文本编辑时不要截获 IME 结束键；空和无效由表单区分。

## 2026-12-19 状态复核

- 切换 aria-invalid 后比较实际阴影。普通网页输入对话框保留原有输入语义。
- 使用独立资料运行 `node 中枢/AIDEBUG/hub.mjs replay foundation --isolated`，查找 `foundation.dialog` 的当版记录。

## 2026-12-18 历史审查（修复前）
- **已验证能力**：`ui-foundation.css`（L182）定义 `.ui-dialog-input` 基础尺寸、玻璃底与统一圆角，消费者 `page-dialog.html` 已引用。
- **缺口实证**：`ui-foundation.css` 中尚无 `.ui-dialog-input[aria-invalid=true]` 或 `:invalid` 专用错误态样式规则（已纳入 `cultivation.test.mjs` 实码缺口断言）。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
