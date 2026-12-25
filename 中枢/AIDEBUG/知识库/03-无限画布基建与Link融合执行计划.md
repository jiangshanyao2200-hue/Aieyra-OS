# 03-无限画布基建与Link融合执行计划

- canvas.coordinates · 缩放以指针所指世界点为锚；DOM 与 SVG 使用同一个世界到视图变换
- canvas.interruption · 同一相机只有当前一段动效；新输入从当前帧接管，旧目标不得迟到
- knowledge.read-owner · 异步文档响应只允许更新仍处于阅读焦点的节点
- hub.inspect-framing · 节点固定于同一平面。悬浮详情仅取一次屏幕坐标，缩放不改变字号与面板位置。
- link.office-isolation · 独立窗口和 OS 内嵌页共用研发办公室，拒绝复用旧版端口和其他资料
- link.station-vector · 矢量工位保留姓名、职责、动态状态和点击展开
- link.station-observe · 点击悬浮详情，工位与镜头保持原位，整图响应滚轮
