# 浏览器多页观察与隔离开发

## 从页面总览开始

先用 `browser-overview.cjs` 获取页面概况，选中目标后再读取细节。多个页面可能标题相同，页面导航也可能保留原来的显示名。执行动作前重新确认标签归属、主文档和目标元素是否有效。

`browser-observation.cjs` 中的 describe 在隔离环境内检查可见结构。它整理标签、位置、焦点和必要文字。目标元素已移除、隐藏或位于不可交互区域时，应重新观察当前页面。

## 有限时间内的性能观察

createTimeline 为单个任务建立同源主框架的观察窗口。有效期为 60 秒，结束后清理待处理项。可按游标分段获取结果。

| 参数或结果 | 约定 |
| --- | --- |
| after | 非负安全整数，只读取游标之后的事件 |
| limit | 默认 20，允许 1 到 40 |
| filter | all、data 或 errors，数据项覆盖 Fetch 与 XHR |
| has_more、cursor | 说明是否还有下一页及继续读取的位置 |
| dropped、unobserved_before_start | 说明样本可能不完整 |
| diagnostics | 区分最后一次文档加载后的事件和缺少文档起点的保留窗口 |

诊断仅保留事件类别、耗时、状态和受限错误分类。避免把请求内容、页面地址、请求头或表单内容写入报告。没有观察到错误时，还要核对时间窗和样本是否完整。

## 隔离边界与恢复

`browser-storage-lease.cjs` 管理存储使用范围，`browser-permissions.cjs` 处理能力许可。将页面观察、页面操作、外部访问和插件能力分别验证。关闭目标页或切换使用环境后，重新检查原动作是否仍有合法目标。

## 可复现实验

1. 用两张同名的本地示例页检查定位。关闭原目标后，另一页应保持不动。
2. 在一页中模拟成功、失败和未结束的请求，逐页读取摘要，核对计数与游标。
3. 让页面跳转后再使用旧元素引用，确认界面要求重新定位。
4. 重开窗口，核对存储归属与历史展示。检查插件关闭时核心浏览能力仍独立可用。

回归入口见 `browser-observation.test.cjs`、`browser-overview.test.cjs`、`browser-permissions.test.cjs`、`browser-storage-lease.test.cjs` 和 `browser-plugins.test.cjs`。
