# 03-无限画布基建与Link融合执行计划

## 一个坐标系

`中枢/UI/infinite-canvas.mjs` 把相机保存为平移量 `x`、`y` 和正比例 `scale`。设世界点为 P，相机平移为 T，缩放为 s，视口坐标为 V。正向投影为 `V = T + s × P`，逆向为 `P = (V − T) / s`。鼠标位置先减去容器矩形左上角，再交给相机。设备像素比只用于绘制缓冲区。

缩放前在锚点 A 做一次逆投影，得到该处世界点。新比例为 t 时，平移应为 `A + (T − A) × t / s`。先将目标比例限制在允许范围，再用实际比例求偏移。这样到达上下限时也能保持光标下的点不动。

| 接口 | 使用位置 | 回归重点 |
| --- | --- | --- |
| `project`、`unproject`、`zoomAt` | 正反投影与定点缩放 | 同一点往返、非零原点、缩放边界 |
| `createCanvasCamera` | 视野状态和过渡 | 新输入中断旧动画，不回跳旧目标 |
| `bindCanvasPan` | 指针拖动 | 正常抬起、取消、失去捕获都结束本次操作 |
| `canvasScrollOwner`、`onCanvasScrollbar` | 画布内可滚动内容 | 滚动详情、列表或滚动条时不误拖画布 |
| `createCanvasToolbar` | 缩放、复位与显示 | 不重复注册控件，焦点留在可操作项 |
| `reframeViews` | 中枢窗口形变 | 概览、进入分区、检查及追踪的返回视野一致 |

## 中枢的输入顺序

按下并拖动后，指针移动依据开始时的基准连续计算。此时若允许滚轮改写基准，下一次移动会跳回旧轨迹。检查 `map.mjs` 的 `zoomCanvas` 和 `pan.active`，拖动结束再接受定点缩放。缩放、方向键移动和复位都可从当前显示帧接管过渡。

选择一条关系线后依次进入检查、追踪和返回。在横屏、竖屏间切换时，`neural-scene.mjs` 的 `reframeViews` 应一并处理当前视野和各层来源视野。详情面板以屏幕坐标固定。绘图上下文丢失、完全裁掉或从未绘出的图元应退出命中范围。

## Link 如何放置工位

`核心/OS/Program/official/link/product/office/web/station-map.mjs` 中，`teamStations` 与 `teamGrid` 管理固定团队。项目工位可以进入 `collaboration` 布局。`collaborationOrder` 和 `placeCollaborators` 消费关系权重与已有位置，组织项目工位。已有用户排序和固定团队的排位分别保留。切换模式后检查同一工位的详情仍能对应原对象。

- `stationMap` 分开保存已分配工作和已确认的活动工作。`includePlanned` 默认关闭。开启后只把权属符合当前工位的分配项加入范围比对，工位报工状态保持独立。
- `sharedPaths` 用归一化的文件和目录路径求交集。相近前缀要按目录边界区分。共享目录、文件依赖和阻塞可以共同存在。范围交集只提示协调需要。
- `currentInteraction` 核对不同的参与方、绑定与任职起点。连通性检查和静默探测不产生互动。`stationRoutes` 按无向工位对合并同一路径，保留实际事件的方向与阶段数据。
- `createDeskRouter` 在当前工位几何上计算路径。直接曲线与避障结果均需核对头像边缘、文字区域和缩放后的位置。布局关系可以帮助排位，真实互动才提供可见的互动依据。

## 可重复复核

在两组项目下分别放置相邻文件、共享目录和独立任务。切换到协作布局，重复刷新同一批数据，再增加一项无关任务。检查原工位尽量保持位置、固定团队未换位、没有凭范围生成交流线。加入一条有效的合成互动，检查同一对工位只有一条路径。切换工位归属后旧事件应退出当前关系。

```powershell
node --test 中枢/UI/infinite-canvas.test.mjs 中枢/AIDEBUG/neural-plane.test.mjs
node --test 核心/OS/Client/Desktop/test/link-collaboration-layout.test.cjs 核心/OS/Client/Desktop/test/link-member-layout.test.cjs
```

[中枢双区](00-中枢双区与OS体验全面进化蓝图.md) · [生长与并发共创](共识/08-中枢观察与并发共创.md)

## 源码标识

- canvas.coordinates · 缩放以指针所指世界点为锚；DOM 与 SVG 使用同一个世界到视图变换
- canvas.interruption · 同一相机只有当前一段动效；新输入从当前帧接管，旧目标不得迟到
- knowledge.read-owner · 异步文档响应只允许更新仍处于阅读焦点的节点
- hub.inspect-framing · 节点固定于同一平面。悬浮详情仅取一次屏幕坐标，缩放不改变字号与面板位置。
- link.office-isolation · 独立窗口和 OS 内嵌页共用研发办公室，拒绝复用旧版端口和其他资料
- link.station-vector · 矢量工位保留姓名、职责、动态状态和点击展开
- link.station-observe · 点击悬浮详情，工位与镜头保持原位，整图响应滚轮
