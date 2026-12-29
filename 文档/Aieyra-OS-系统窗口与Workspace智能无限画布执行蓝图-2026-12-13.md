# 系统窗口与 Workspace 无限画布

## 对象和坐标的归属

窗口负责可用区域、焦点、停放与恢复。画布负责镜头、卡片、分组、引用和连线。生成任务持有输入版本与预留位置。拆开这三类状态，窗口移动时就无需重写每张卡片的位置。

| 入口 | 操作 | 应保持的条件 |
| --- | --- | --- |
| `os-window-shell.mjs` | 恢复、拖动、最大化 | 位置落在可用区域，原普通窗口大小可恢复 |
| `infinite-canvas.mjs` | 投影、反投影、缩放 | 指针对应的世界点保持稳定 |
| `gesture.mjs` | 开始、移动、中止 | 取消后清理捕获与临时状态 |
| `scene.mjs` | 创建、编组、连接、回收 | 对象身份稳定，引用可追溯 |
| `connections.mjs` | 拖出与重连 | 重连后仅保留目标关系 |

## 从放入图片到续画

1. 将两张合成图放入画布。用 `pictureSize`、`slot` 和 `openSpace` 核对尺寸、落点和空位。缩放后重复一次，检查落点使用世界坐标。
2. 通过 `reference` 和 `resolveReference` 确定输入版本。显示名相同的图片仍需分别引用。
3. 用 `reservations` 和 `drawingFrame` 检查生成占位。运行中移动占位，等待 `acceptResult` 处理结果。结果应归入原任务，保留原图。
4. 使用 `connectCards`、`reconnectCard` 和 `disconnectCards` 连接和拆线。连接前检查 `linkConflict`，取消手势后恢复原来的有效关系。
5. 通过 `makeFolder`、`moveInto` 和 `dissolve` 验证分组前后的引用与位置。用 `restoreCards` 检查回收恢复，再核对历史中的撤销边界。

## 并行、恢复与性能

让两个生成任务逆序完成。先完成的任务只更新自己的占位。中断时区分已知失败、结果未知和仍在排队，重新打开画布后先核对已有结果再决定是否重试。

拖动一组卡片时先批量读取几何信息，再在同一帧提交位置和连线变化。平移镜头单独处理。比较空画布、密集分组和连线交错时的事件次数与布局次数。回归可从 `workspace-connections.test.mjs`、`infinite-canvas.test.mjs` 和 `canvas-artist-identity.test.cjs` 开始。
