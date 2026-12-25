---
module_id: M08
status: active
zone: dev.aidebug
---
# M08 中枢双区与 AIDEBUG 治理

从中枢的工程地图找到代码后，先分清源码登记、静态依赖与已完成回放。某个节点存在，只说明地图收录了该入口，运行结果还需查看对应证据。

## 1. 从哪里开始

在中枢搜索 `hub.engine`，对应的源码入口是 `中枢/AIDEBUG/hub.mjs`。从 `buildGraph` 跟踪节点、依赖、检查和设计标注。首次构建按根目录 README 执行，构建过程会生成工程索引。

## 2. 调用路径

- `networkOf` 生成节点和关联，`readCityGraph` 汇集源码与 Go 包。输出位于 `中枢/AIDEBUG/network.json` 和 `中枢/AIDEBUG/code-city.json`。
- 同目录的 `module-ledger.mjs` 解析模块资料，`knowledge-links.mjs` 解析文档链接和查询，`desktop-status.mjs` 响应桌面读取。
- `coverage.mjs` 负责覆盖情况，`evidence.mjs` 核对回放证据。

## 3. 行为约束

- audit.asserted-input · 实际观察到控件不等于验证过其动作；点击不能代替悬停与拖动
- audit.replay-provenance · 实窗收据与 EXE、资产、源码和采集文件同批才可判为通过
- audit.impact-reachability · 直接调用与实际入口分开统计；未达不等于无人使用

## 4. 修改示例

修改一条源码设计标注后，在已安装依赖的开发目录运行 `node 中枢/AIDEBUG/hub.mjs build-network`。检查有无重复编号和断开的文档路径。再用 `node 中枢/AIDEBUG/hub.mjs consensus M08` 查看手册。工程索引由源码生成，改动应落在声明或生成逻辑中。

## 5. 离线检查

在仓库根目录运行。先完成构建或刷新工程索引。检查验证结果分类、地图交互与状态映射。

```powershell
node --test 中枢/AIDEBUG/verification.test.mjs 中枢/AIDEBUG/city-index.test.mjs 中枢/AIDEBUG/desktop-status.test.mjs
```

## 6. 联测

相关回放场景为 `center`。在地图中搜索 `hub.engine`，打开模块资料后迅速切到另一个节点，观察迟到的正文是否覆盖当前选择。再用 `node 中枢/AIDEBUG/hub.mjs library box.infinite-canvas` 对照组件登记。

## 7. 接手说明

交接时列出改动的声明编号、所属文件、索引是否重建和实际运行过的测试。单独标明缺少运行件、尚未回放或收据与当前构建不匹配的项目。

[模块矩阵](../03-模块共识矩阵.md) · [知识库目录](../../INDEX.md)
