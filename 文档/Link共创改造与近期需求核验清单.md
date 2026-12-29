# Link 共创界面核验清单

使用两个合成参与者、一个包含两项独立任务的样例项目，以及一个无关联的对照项目。以下每项都要观察刷新后的结果。表格是复核方法，不代表任一构建已经通过。

| 场景 | 操作 | 预期 |
| --- | --- | --- |
| 本地优先 | 延迟共创议程返回，在此期间更新本地报工 | 已有本地信息可读，远端回执到达后仍属于同一参与者 |
| 归属隔离 | 让不同参与者使用相同显示名 | 名称相同不会合并任务或授予操作权 |
| 身份切换 | 在首次读取未返回时切换身份 | 旧结果不能填入新身份的详情或清除新草稿 |
| 多项工作 | 给同一参与者登记多个范围 | 展示一份状态简报，保留全部相关任务与文件 |
| 项目动态 | 保留一条公开变更和一项无关工作 | 能直接辨认参与者与主要内容，阅读不会触发确认或派工 |
| 协作收件箱 | 交叉两个路径，再释放其中之一 | 能区分相交、释放和当前持有者，其他项目不计入 |
| 工位连线 | 先只有计划依赖，再加入有凭据的互动 | 依赖可参与排列，互动线必须有实际事件 |
| 连接变化 | 断开后恢复，等待新状态 | 过期工作与当前工作可以区分，旧图标不会冒充在线活动 |

## 布局与输入

在宽窗、窄窗和缩小视图中检查同一批样本。重点观察工位图标与标签是否重叠、悬停命中是否随缩放同步、拖动画布后选择是否仍指向同一参与者。拖动调整顺序后切换项目，再切回，检查排列只作用于对应范围。

在项目动态和收件箱中分别用滚轮、触控板和键盘浏览长列表。确认列表到达末项，刷新不会自动跳到其他项目。鼠标停在成员详情上时，其他成员的迟到读取不能覆盖当前详情。

## 自动测试入口

```powershell
node --test 核心/OS/scripts/link-growth-review.test.mjs
node --test 核心/OS/Client/Desktop/test/link-collaboration-layout.test.cjs 核心/OS/Client/Desktop/test/link-inbox.test.cjs 核心/OS/Client/Desktop/test/link-observation.test.cjs
```

对照 [议程视图](../核心/OS/Program/official/link/product/office/web/growth-office.mjs)、[项目动态](../核心/OS/Program/official/link/product/office/web/project-feed.mjs) 与 [协作收件箱](../核心/OS/Program/official/link/product/office/web/collaboration-inbox.mjs)。单测覆盖状态与投影，滚动手感和遮挡仍需在独立窗口检查。
