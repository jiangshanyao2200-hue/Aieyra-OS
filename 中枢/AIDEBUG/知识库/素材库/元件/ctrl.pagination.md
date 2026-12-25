# 滑动窗口分页条

- **分类**：基础交互控件
- **登记 ID**：`ctrl.pagination`
- **源码**：[pagination.mjs](../../../../../中枢/UI/pagination.mjs)
- **接口**：`PAGE_WINDOW`、`pageNumbers`、`bindPageNumbers`

## 状态
- 实现状态：`empty`、`numbered`、`busy`、`current`、`focus-visible`
- 边界：样件不代替实际调用方的窗口证据。

## 复用与验收
- 历史、主题和请求记录共用页码窗。
- 样件从第 4 页转到第 10 页，核焦点、窗口移动和当前页。
- `pages` 核 OS 三类分页；`center.library` 核点击后滑动页码窗口。

## 硬红线
- 统一至多 10 个连续号码、选中态和忙态，保留仍存在的节点与焦点；各入口拥有本身的查询和选页。
- 零项不伪造第一页；异步总数只能由该页数据响应确认。

[返回素材库](../UI基建索引.md) · [登记表](../registry.json)
