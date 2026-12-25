# 滚动边缘更新与移除

- **分类**：动效与过渡
- **登记 ID**：`motion.edge-trim`
- **源码**：[scroll-edges.mjs](../../../../../核心/OS/Client/Desktop/ui/scroll-edges.mjs)
- **接口**：`setupScrollEdges`、`retireNode`、`retainNode`

## 状态
- 实现状态：`enter`、`leave`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 设置和聊天读区复用边缘观察与离开后的清理。
- 移出记录后立刻恢复，旧退场不得删回到列表的节点。
- 样件只操作临时数据；复验要回到真实消费者。

## 硬红线
- 复用边缘监听及退场所有权；离开或移除须释放观察者。
- 退出界面后释放观察、定时器和可取消的动画。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
