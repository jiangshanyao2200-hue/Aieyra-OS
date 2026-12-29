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

### 源文件与职责

| 文件相对路径 | 职责 | 对应 AI-NODE（含所属链路） |
| --- | --- | --- |
| `中枢/AIDEBUG/hub.mjs` | 扫描、校验与命令入口 | `hub.engine` |
| `中枢/AIDEBUG/desktop-status.mjs` | 读取经复核的快照、模块证据和现有知识库文档 | `hub.map` |
| `中枢/AIDEBUG/launch-status.mjs`、`live.mjs` | 解析桌面快捷方式，核对磁盘发布，观测在线宿主与窗口 | `core.launch`、`hub.live` |
| `中枢/AIDEBUG/evidence.mjs`、`suite.mjs` | 校验封存收据，执行并保存整轮验收 | `hub.engine`、`hub.replays` |
| `中枢/AIDEBUG/module-ledger.mjs` | 从节点连接模块协约、设计、路线图和现成的检查 | `hub.engine`、`hub.map` |
| `中枢/AIDEBUG/replays.cjs` | 显式隔离实窗 | `hub.replays` |
| `中枢/AIDEBUG/coverage.mjs` | 发现控件与绑定 | `hub.coverage` |
| `中枢/AIDEBUG/local/cli.py` | 脱敏观测与显式训练 | `hub.local` |
| `中枢/AIDEBUG/map.mjs` | 只读地图、素材库预览与协同记录 | `hub.map`、`hub.subconscious` |
| `核心/OS/Tool/base/official/center/center.go`、`核心/OS/Core/center_tools.go` | 中枢双角色（Nova `center` 只读诊断 / Vex `center_lab` 隔离沙箱验证）一等扁平工具与深度 1 DAG 委派 | `hub.engine` |
| `核心/OS/Client/Desktop/host/center-bridge.cjs`、`核心/OS/Contracts/program-partners.cjs` | 宿主主进程 `_center`/`_center_lab` 通道隔离、跨窗 `board_hint` 控镜与双角色搭档契约 | `hub.desktop-host` |
| `中枢/Agent/mcp-server.mjs`、`中枢/Agent/config-sanitizer.mjs`、`中枢/Agent/center-eval.test.mjs` | 零依赖 stdio MCP 2025/2026 服务（工具注解、`structuredContent`、进度通知、只读 Resources）、脱敏克隆器与 20-Case 评测套件 | `hub.mcp-server`、`hub.ecosystem` |

### 上下游调用关系

AIDEBUG.cmd → hub.mjs → 源码注释／Go 构建／收据。构建期 `build-network` 只更新随包的静态网络；日常 EXE 的 `check` 发布 `desktop-network.json` 给只读地图。候选 `check --exe` 不会替换日常快照或控件基线。开发区包含 aidebug、knowledge、library 和 functions。UI 基建素材库和功能基建素材库各有独立的中心。运行区 core、shell、chat、settings、immune。

### 数据与状态变化

AI-NODE 声明身份，AI-CHAIN 声明因果，AI-CHECK 声明断言；declared 不等于 observed。陈旧证据不能算本构建通过，未解析、静态未达、风险和断链各自计数。

**收据如何判读。** `evidence.mjs / verifyEvidence` 核对 observation、trace 和采集文件的摘要，同时核对检查编号和所归属的场景。EXE、运行资源、场景源码或实际加载文件变化会记录过期原因。有效通过需要实际桌面首页的加载记录。每个场景优先采用与当前构建相符的最新收据，同构建中的后来失败会更新当前状态。本地摘要用于核对本机证据的一致性。

**构建与运行资源分列。** `build.ps1` 在 Go 链接阶段写入桌面发布资源指纹；`-build-info` 和宿主启动描述共用同一值。范围包括运行源码、字体、内置主题媒体和内置提示文本，不包含用户资料或 Electron 分发本体。`check` 分别报告在线构建、磁盘构建和当前资源；相同构建 ID 不证明资源相同。旧 EXE 需要与二进制 SHA 对得上的发布收据。回放发现指纹不符会在创建窗口前停下；记录桌面发布指纹并不等于逐文件证明在线进程加载了相同字节。

**桌面入口与现场。** `AIDEBUG.cmd launch --json` 解析当前 Windows 用户桌面的实际快捷方式，读磁盘 EXE 与发布收据，并独立核对在线实例返回的构建和资源指纹。执行者入口的观测包含图标、可见性、中心点命中、矩形和工作台打开状态。窗口观测和磁盘发布分别给出状态与采样时间。实屏取证由 `capture` 单独取得。

#### 从隔离桌面读取主板和模型请求

- 先调用本地模块通道的 `describe`。只有诊断启动器建立的临时资料会开放写入型 `ui_act`。日常窗口允许 `read_dom` 读取几何和数量、`console_errors` 读取最近错误的类型和行号。写操作不会因为传入一个布尔参数而解锁。
- `module_action` 打开 `hub` 后读取 `state.modules.hub`。停靠时页面归首页，拆窗时归独立表面。放回顶栏后若未选中，先重新打开再截图。`program_capture` 和 `program_check` 都识别 `center` 别名。后者用 `surface` 读实际镜头和详情，`health` 读当前检查与构建归属。随包拓扑未实测的检查保留在 unknown。
- `hub_query` 返回的 data 复用工程索引。用 `find` 查源码入口，用 `module` 读检查、知识库文件与上下游，用 `context` 看建议回放，用 `trace` 和 `impact` 查静态影响，用 `city` 核对共用件。隔离查询的上下文只取公开工程和自身资料，Go 包关系来自随包索引。
- `workspace.turn_usage` 只取当前首页本次启动的用量，按 `before` 和 `limit` 读取。前缀采集仅在启用诊断时提供。旧的 `session_usage` 保留其会话归属约定。模型名预设用于本地模拟真实协议分支，缓存比例来自这一轮的用量回执。
- 实现入口为 `核心/OS/Client/Desktop/host/module-dock.cjs`、`中枢/AIDEBUG/cockpit-query.mjs`、`中枢/Agent/sandbox-runner.mjs` 与 `核心/OS/Core/workspace_observe.go`。调用示例和验收断言见 `中枢/Agent/cockpit-sandbox.test.mjs`。完整联调通过 `node --test --test-concurrency=1 中枢/Agent/agent-bridge.test.mjs 中枢/Agent/cockpit-sandbox.test.mjs` 单独运行。

#### 保存后如何找到受影响的入口

- `node 中枢/AIDEBUG/hub.mjs context 中枢/AIDEBUG/map.mjs --json` 也可接节点、元件或多个相对路径。省略目标时列出当前待处理的影响。命令只读，输出格式为 `aieyra.hub.context/1`。从 `scope.nodes` 找模块、源码行、共识与检查，从 `scope.files[].direct` 看直接使用方，`scope.consumers` 保留传递引用。沿每条引用路径就近找登记了入口的模块，防止共享启动文件把无关入口全部加进来。跨模块连接仍单列相关场景。
- 新文件、改名和移除都对比内容摘要和旧索引。查看 `scope.gaps` 里的未关联文件和缺少检查的节点，结合 `diagnostics` 补齐真实入口和检查。静态分析不能穷举动态注册或运行中的调用，Go 包关系沿用最近构建，Go 源码变动后需重新构建核实。建议命令不会自行执行。`queue` 把失败过的场景、改动关联场景和高风险余项排在前面。
- 桌面只在主板可见时轻量核对修订。代码变化合并后在工作线程生成地图，不执行待分析的应用入口。首份比较依据来自随包源码，日常 `check` 稳定发布后改用文件指纹与引用索引。独立记录变化和验证状态，旧失败优先提示，未知和历史均不计为通过。当前构建的快照复核通过后，现场观察日常回放目录里新封存的回执。对构建身份、实际加载资源、日志、图片与场景重新校验。新回执只更新对应场景，保留原来的整体验证时间。故障演示和不匹配回执不计入通过。`incoming` 提供新收据的检查数、场景和错误数。保存文档和检查源码都不会触发自动写入业务代码或自动跑实窗。

### 容易复现的问题

- `center.neural` 在实窗核对 100%、125%、150% 和 200% 显示比例下的名称、遮挡和命中。按住 W、D 检查缩放和平移，再按 S、A 反向移动，失焦后检查是否停稳。复查右键拖动与方向键均不改变平面方向，不会因右拖打开节点。按 0 返回，比较所有节点的平面坐标。另查调用链、图形恢复和订单状态。记录首帧、帧间隔中位数、第 95 百分位、最大值与超过 33.4 毫秒的次数，单列绘制压力结果。
用总分掩盖未测、用截图代替切页性能 → 查看具体边/断言及指纹。地图阈值以清晰度判断，固定数值不是所有设备上的体验契约。

二阶段看图时把两件事分开：缩小后能否读懂区域与主关系，属于导航；某一条发亮的线路能否对应当时的事件或观测，属于状态真实性。前者顺眼不证明后者成立；没有运行事件时不应让静态关系看起来像实时流量。

## 7. 接手说明

交接时列出改动的声明编号、所属文件、索引是否重建和实际运行过的测试。单独标明缺少运行件、尚未回放或收据与当前构建不匹配的项目。

[模块矩阵](../03-模块共识矩阵.md) · [知识库目录](../../INDEX.md)
