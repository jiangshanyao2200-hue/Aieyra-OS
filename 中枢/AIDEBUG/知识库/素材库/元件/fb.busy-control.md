# 控件忙态

- **分类**：运行免疫与反馈
- **登记 ID**：`fb.busy-control`
- **源码**：[ui-foundation.css](../../../../../核心/OS/Theme/official/default/ui-foundation.css)
- **接口**：`[aria-busy=true]`

## 状态
- 实现状态：`busy`、`error`
- 边界：模型设置保存时锁定重复点击，异常路径也释放忙态并显示未保存。账号和媒体使用自己的错误提示。

## 复用与验收
- 账号、模型连接、头像更新的请求忙态。
- 点刷新观察忙态，清除后能再次点击。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 请求开始设 aria-busy，结束后清除。失败原因用独立反馈位说明，按钮显示结果。
- 忙态不能当错误、无结果或永久禁用；准备好再恢复。

## 2026-12-19 状态复核

- 连续点击两次只能提交一次。失败时检查未保存、解除忙态和再次提交。
- 使用独立资料运行 `node 中枢/AIDEBUG/hub.mjs replay foundation --isolated`，查找 `foundation.save` 的当版记录。

## 2026-12-18 历史审查（修复前）
- **已验证能力**：`ui-foundation.css`（L44）声明全局 `:where(button,input,textarea,select)[aria-busy=true]{cursor:progress}` 及 `.media-source[aria-busy=true]::after` 旋转指示（L240），`settings.css`（L396–398）为 `#aieyra-sync[aria-busy=true]` 提供减少动效退化；全部 3 个登记消费者（`account.mjs` L82、`connection.mjs` L121/139、`profile-media.mjs` L55–56）均按实际请求周期切替 `aria-busy`。
- **缺口实证**：`aria-busy=true` 仅表征进行中，不表达失败原因，错误提示须由独立反馈位（如 `fb.inline-feedback` / `fb.immune-notices`）承接。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
