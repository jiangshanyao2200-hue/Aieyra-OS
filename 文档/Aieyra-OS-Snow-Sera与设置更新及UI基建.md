# 设置更新与共用界面组件

## 分清外观、配置与安装状态

外观编辑负责即时预览和保存，设置控制器负责各区域的装载与错误处理，更新页负责说明版本和可执行的操作。将三个状态拆开，避免一次保存成功使另一块未生效的配置也显示完成。

| 功能 | 源码入口 | 应观察的结果 |
| --- | --- | --- |
| 设置导航 | `settings-controller.mjs` | 切换标签后焦点与可见面板一致 |
| 外观编辑 | `look.mjs`、`look-layout.mjs` | 预览、取消和保存各自恢复正确基线 |
| 身份与动效 | `role-identity.mjs` | 当前资料与历史呈现各自匹配，静态状态可读 |
| 共用窗口 | `os-window-shell.mjs` | 改变尺寸后主操作仍可访问 |
| 更新页 | `updates.mjs`、`settings-updates.cjs` | 显示真实版本和当前允许的操作 |

## 界面细节

- 圆角、背景材质和裁切使用相同边界。分别检查明暗背景、高缩放、窄窗口和减少动态效果。
- 同组控件保持可辨识的间距。命中区域与视觉位置同步，拖动标题栏时不会触发邻近按钮。
- 图片裁切与页码使用共用组件 `image-crop.mjs`、`pagination.mjs`。核对首尾页、内容减少、取消裁切和恢复默认。
- 角色外观用 normalizeContactEffects 整理输入，再通过 applyContactEffects 应用。历史条目应按其可用快照恢复。

## 连接和更新

配置模型后按连接可达、模型可选、请求有效、结果可读四步核对。只通过连接检查时，图片能力、工具回传和流式显示仍需要各自验证。

公开构建的官方更新默认关闭。检查时同时核对版本配方和运行设置中的 official_updates_enabled。查看信息、检查可用性、准备更新与完成安装分别显示结果。取消或失败后应能辨认当前仍在运行的版本。

推荐用 `appearance-motion.test.cjs`、`program-wallpaper.test.cjs`、`settings-controller-state.test.cjs` 和 `ui-outcomes.test.mjs` 覆盖外观传播、面板状态和真实可见性。
