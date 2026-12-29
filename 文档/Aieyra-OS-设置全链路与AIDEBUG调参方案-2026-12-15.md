# 设置全链路与 AIDEBUG 调参方案

## 从控件追到实际使用处

设置页的入口在 `settings-controller.mjs`。检查一项设置时，先确认正在编辑的对象，再分别记录草稿、写入回执、重新读取和实际效果。对于新请求才会读取的参数，用新建的合成请求验证，保留原有工作状态。

| 区域 | 主要入口 | 可观察结果 |
| --- | --- | --- |
| 资料与媒体 | `setupProfileSettings`、`profile-media.mjs` | 缩略预览、取消恢复、重开后的一致性 |
| 外观 | `setupLook`、`chat-layout.mjs` | 颜色、背景、阅读列和独立窗口同步 |
| 服务与模型 | `connection.mjs`、`model-editor.mjs` | 当前模型、可用能力和生效范围 |
| 请求与提示词 | `request-records.mjs`、`prompts.mjs` | 新请求采用当前配置，历史记录保持原状 |
| 更新 | `setupUpdates` | 当前版本、可用操作和检查结果 |

## 保存成功但效果没变

1. 确认控件确实更新了当前草稿。切换页面后检查回调仍指向原编辑对象。
2. 查看 `checkSettings` 的错误分支。返回对象含有显式失败时，应保留草稿并显示错误。
3. 对比读取基线与最新已保存版本。外观编辑可从 `matchesAppearanceBase` 追踪并发修改。遇到冲突先保留两侧有效内容。
4. 检查 `settings-watch.cjs` 对变化的处理，区分即时生效、下次请求生效和重新打开窗口生效。
5. 在最后消费该设置的程序中核对实际结果。控件回显只能说明编辑页面知道这个值。

## 隔离实验

固定窗口尺寸和语言，先记录默认状态。每轮只调整一项，按应用、取消、再次应用、重新打开的顺序检查。再从第二个窗口修改同一设置，验证冲突处理。最后恢复测试基线。

自动化可从 `settings-controller-state.test.cjs`、`settings-canvas.test.cjs` 和 `appearance-store-hardening.test.cjs` 开始。运行摘要保留选项类别、操作、结果和耗时即可。
