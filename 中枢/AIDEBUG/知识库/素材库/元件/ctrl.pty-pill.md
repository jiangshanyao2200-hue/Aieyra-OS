# 终端最小化底部胶囊

- **分类**：基础交互控件
- **登记 ID**：`ctrl.pty-pill`
- **源码**：[shell-workspace.mjs](../../../../../核心/OS/Client/Desktop/ui/shell-workspace.mjs) · [work-surface.css](../../../../../核心/OS/Client/Desktop/ui/work-surface.css)
- **接口**：`setupShellWorkspace`、`.pty-minimized-pill`

[工作电脑](../../../../../核心/OS/Program/os/computer.mjs)与会话复用 createPtyController，按项目和终端实例连接。隐藏时先解除输入与输出订阅，恢复后按偏移补读。

## 状态
- 实现状态：`minimized`、`expanded`、`running`、`exited`

## 设计契约与硬红线
1. **彻底取代右侧分屏工位栏**：交互式终端平时收缩为底部轻量玻璃胶囊，不挤压对话主视口。
2. **一键展开/收起**：点击胶囊在原地平顺展开/收起实时 PTY 视图，退出后自动保持简洁状态提示。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
