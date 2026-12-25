# 无限画布

- **分类**：浮层与容器
- **登记 ID**：`box.infinite-canvas`
- **源码**：[infinite-canvas.mjs](../../../../../中枢/UI/infinite-canvas.mjs)
- **接口**　`createCanvasCamera`、`bindCanvasPan`、`createCanvasToolbar`、`project`、`unproject`、`frameBounds`、`containViewport`、`levelAt`、`wheelPixels`

## 状态
- 实现状态　`idle`、`wheel-anchored`、`toolbar`、`stacked`、`zoom-limits`、`pan`、`pinch`、`framing`、`interrupted`、`reduced-motion`
- 边界：样件不代替实际调用方的窗口证据。

## 画布工具栏

世界坐标和屏幕坐标分开。将带可访问名称的工具栏置于世界变换之外。浏览器不挂背景工具。其他程序使用 `program-wallpaper.mjs` 和 `program-wallpaper.css`，将背景图标合入当前工具栏，查找、项目等命令留在原业务区。

调用 `createCanvasToolbar(root, {setControlIcon, zoom, fit, min, max, fitLabel})` 并在绘制时调用 `update(scale)`。右下角共五键，隐藏比例读数后仍同步数值与禁用状态。工具栏直接在 `data-corner` 记录显隐，浏览器只在调节期间预留空间。避免用祖先关系选择器向所有子节点推断状态，复测要覆盖 `reading.anchor` 的 2,000 条消息和 `capacity.workspace` 的大画布。页面离开和卸载时释放定时器与输入，复用时重新挂入当前工具栏。

在素材库画布样例中检查滚轮与按钮同步、禁用、焦点和减少动效，在 Link 检查原生头像、弹层避让与窄窗布局。

中枢在右下角使用同一个缩放组，范围 26% 至 7200%。复位收起详情、结束追踪并恢复初始相机。连续缩放、标题栏拖动中断和复位见 `center.wheel` 和 `center.city`。

## 复用与验收
- 中枢、Link 和顶栏 Workspace 共用镜头和拖动实现。中枢由左键平移画布，滚轮以指针为锚，WASD 移动。选中前后保持固定朝向，详情按设备像素排字。按 Esc 还原进入前的镜头。Workspace 通过 `workspace.canvas` 验收镜头操作。
- [设置画布](../../../../../核心/OS/Program/settings/settings-canvas.mjs) 保留原字段与滚位。用 canvasControl 判断操作对象，canvasScrollOwner 核对实际溢出，onCanvasScrollbar 区分滚动条。设置整页是无限画布。面板、标题、标签与行间留白可拖动。按下时保留点击，越过 4 个屏幕像素后平移。按钮、滑条、编辑区、菜单和滚动条保留原生操作。指针下沿滚动方向存在可滚范围时优先滚动，到两端也不交给画布。没有可滚范围时滚轮始终以指针为锚缩放。[首页](../../../../../核心/OS/Program/os/launcher.mjs) 和 [运营](../../../../../核心/OS/Program/operations/operations.mjs) 复用同一相机。
- 中枢、Link 与 Workspace 共享 `spatial-domain.mjs` 的展开、反向中断、收起和释放。相机变换世界内容，顶栏、角落工具和中枢详情保留屏幕比例。Iris 聊天列与作品、首页程序与图标各自共享所属世界的变换。坐标供人导航，内部标识用于追溯。
- 用样件拖动和缩放，再回真实入口核对层级、焦点与归位。`capacity.workspace` 同时报告滚轮帧间隔与首次响应。`capacity.sleep` 记录隐藏时的图像数量、回调与恢复镜头。
- `center.map`、`center.wheel`、`link.focus` 观察真实鼠标与前后帧。

## 硬红线
- 镜头、输入和坐标共用；业务层独立定义层级阈值、焦点与数据。配套 `infinite-canvas.css`，禁止为新入口复制镜头逻辑。
- **彻底去网点**：无限画布背景不得绘制任何点阵网格（`radial-gradient` 网点），在中枢与 Link 中保持纯净透明以无缝承接壁纸。
- **连续缩放**　同向输入按 `motion.to.scale` 累计距离，用当前可见帧确定指针下的世界点。若反向输入仍会朝旧目标移动，改从当前比例反向。用 `infinite-canvas.test.mjs` 检查移锚和反转，`link.zoom` 与 `center.wheel` 分别覆盖实际入口。
- 用同一镜头变换节点/连线/面板；动画能被用户接管。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
