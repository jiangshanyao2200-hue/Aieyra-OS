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

## 7. 接手说明

写明哪次交接改变了负责人、哪个待办数先发生偏差、是否只在桌面简报出现。附上最小合成快照，省去真实人员、项目和对话。

[模块矩阵](../03-模块共识矩阵.md) · [知识库目录](../../INDEX.md)
