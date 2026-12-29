---
module_id: M10
status: active
zone: runtime.shell
---
# M10 Link 工位与交接

排查工位重复、交接后待办数变化或简报显示错误时，先核对工位标识、当前负责人和任务归属，再看布局。

## 1. 从哪里开始

在中枢搜索 `link.canvas`，对应的源码入口是 `核心/OS/Program/official/link/product/office/web/link.mjs`。检查页面收到的是测试快照还是实时数据，之后再追踪工位分配和显示顺序。

## 2. 调用路径

- 在同目录 `station-map.mjs` 查 `stationMap` 和 `layout`，区分工位数据与画布位置。`project-feed.mjs` 的 `buildProjectFeed` 由公开快照生成项目动态。
- 桌面简报由 `核心/OS/Client/Desktop/host/link-office-status.cjs` 的 `stationBriefs` 整理。排查 Lino 的操作范围时，查看同目录 `program-service-authority.cjs` 如何核对程序会话。

## 3. 行为约束

- 负责人兼任 Link 时保留同一个工位，交接后逐项核对负责人、简报与待办数。项目动态依据实际快照呈现，省去私有凭据、回执和检查点。
- 工位回收要核对当前版本、桌面选择和绑定。迟到的旧会话结果不能替代当前授权。

## 4. 修改示例

基于 `link-observation.test.cjs` 的合成工位样本，在交接前后分别记录 `stationMap` 的工位数量和 `stationBriefs` 的内容。先替换负责人，再单独改变待办数，判断重复项来自快照整理还是布局。

## 5. 离线检查

在仓库根目录运行。测试用合成工位和会话核对简报、待办队列、Lino 调用范围与交接条件。

```powershell
node --test 核心/OS/Client/Desktop/test/link-observation.test.cjs 核心/OS/Client/Desktop/test/link-lino.test.cjs
```

## 6. 联测

相关回放场景为 `link`、`partners`。将多人协作的模拟成员与工位表逐一核对。检查报工失效和成员离开后，桌面简报与项目动态是否一致。使用合成快照即可，避免连接实际办公室或发送消息。

### 源文件与职责

从 `核心/OS/Program/official/link/product/office/web/link.mjs` 的 `link.canvas` 进入。同目录 station-map.mjs 组装卡片。service/fixed_stations.py 校验岗位版本，station_archive.py 核对回收条件，scripts/link-office.py 处理工位命令。

### 上下游调用关系

工位先加入项目，再登记职责。看板读取在办范围和计划，画布按工位汇总。离岗前交回范围与工单，接续未完成计划，核对原会话状态后归档。

### 数据与状态变化

原生会话只代表该工位。固定岗位、成员状态、计划版本、工单和范围分别读回。同一人兼岗共用一张卡。成员已回收时只保留档案。

### 容易复现的问题

同一人兼岗只显示一张卡，职责顺序固定为总负责、Link、中枢。不同人拆开后各自显示。历史作者和旧版签认保持原样。

旧搜索页的 Lino 演练只证明历史入口。检查现行操作从右下角打开项目动态。用同一原单分别模拟按需查收、已签收未接手、接手后无新进展。即使有简报也不可补造执行人。

**历史构建 9021a3fd**　当时工位查找、共享及复制接入命令位于右上，背景和镜头控件位于右下。现行入口以上文只读视图为准。头像和弹层要避让工具，调节背景时工位选择和镜头保持不变。

## 7. 接手说明

写明哪次交接改变了负责人、哪个待办数先发生偏差、是否只在桌面简报出现。附上最小合成快照，省去真实人员、项目和对话。

[模块矩阵](../03-模块共识矩阵.md) · [知识库目录](../../INDEX.md)
