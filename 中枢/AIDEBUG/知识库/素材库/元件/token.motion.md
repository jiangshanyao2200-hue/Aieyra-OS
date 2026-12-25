# 统一动效曲线与 WAAPI 引擎

- **分类**：动效与过渡
- **登记 ID**：`token.motion`
- **源码**：[motion.mjs](../../../../../核心/OS/Client/Desktop/ui/motion.mjs)
- **接口**：`animateUI`、`cancelMotion`、`motionAllowed`、`moveWorkspace`

## 状态
- 实现状态：`enter`、`leave`、`fast`、`reduced-motion`、`hidden-paused`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 选择器、工具提示、对话和联系人切换调用此引擎。
- 点动效样件的进入/离开，再切换到其他节点观察是否有旧动画迟到。
- `appearance.reduced` 检查全局减少动效入口。

## 硬红线
- JS 驱动动画统一通过 animateUI 发出，自动遵守减少动效与窗口可见性暂停。
- 隐藏窗口暂停；状态正确不能依赖动画正常播完。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
