---
module_id: M09
status: active
zone: runtime.shell
---
# M09 Workspace 与 Iris 绘图订单

在 Workspace 里，先确认异常出现在画布数据、连线绘制还是 Iris 绘图回执。只排查卡片和连线时可以离线复现，无需配置图像服务。

## 1. 从哪里开始

在中枢搜索 `workspace.canvas`，对应的源码入口是 `核心/OS/Client/Desktop/ui/index.html`。找到 `workspace-module-view` 容器后，转到 `核心/OS/Program/workspace/workspace.mjs` 的 `setupWorkspaceProgram`。以下文件均在这个程序目录中。

## 2. 调用路径

- `board.mjs` 管理画布。卡片关系出错时，在 `scene.mjs` 查 `connectCards` 与 `disconnectCards`。
- 连线穿过图片时，依次查 `wire-routing.mjs` 的 `createWireRouter` 和 `connections.mjs` 的 `cable`。比较端点方向、卡片边界和缩放比例。
- Iris 的入口在 `artist.mjs`。`orders.cjs` 的 `checkedImages` 会核对参考图所属项目、卡片、作品、版本与文件。

## 3. 行为约束

- 复制同一作品后，两张卡片的位置仍应独立。修改连线时要保留卡片和版本之间的关系。
- 绘图请求发出前保留订单意图。遇到中断先按原订单检查回执，避免因刷新或重开页面而重复提交。

## 4. 修改示例

构造两张相连的卡片，在中间放一张遮挡图。缩放画布并拖动遮挡图，核对弯折处与图边的距离。将端点卡片移入文件夹、移出、撤销，再保存和重读场景，检查连接关系是否随操作正确恢复。

## 5. 离线检查

在仓库根目录运行。检查连线几何、遮挡、场景保存后重读与 Iris 参考图权限。测试用合成样本，无需真实绘图。

```powershell
node --test 核心/OS/scripts/workspace-connections.test.mjs 核心/OS/scripts/workspace-iris.test.mjs
```

## 6. 联测

相关回放场景为 `workspace`、`studio`、`capacity`。用不同宽高比的本地样图同时检查画布、作品预览和缩略图。对照移动前后的原图和版本索引，确认画布位置的变化没有改写原件。

## 7. 接手说明

保留最小场景的卡片坐标、连线端点、缩放比例和复现顺序。涉及绘图时附上合成订单状态，以及参考版本在请求前后是否被替换。

[模块矩阵](../03-模块共识矩阵.md) · [知识库目录](../../INDEX.md)
