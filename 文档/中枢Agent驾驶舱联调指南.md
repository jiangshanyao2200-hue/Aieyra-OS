# 中枢Agent驾驶舱联调指南

本页保留工程设计与复核方法。当前实现以仓库内的源码和测试结果为准。

## 一次跑完验收

```powershell
& ./中枢/AIDEBUG/quiet.ps1 {
    node --test --test-concurrency=1 ./中枢/Agent/agent-bridge.test.mjs ./中枢/Agent/cockpit-sandbox.test.mjs
}
```

第一组覆盖四协议。第二组启动私有桌面，检查两种窗口和两个模块名称、六个导航目标、六类工程查询、真实控件提交、工具回传、逐轮用量与详情卡更新。最后一次测试对 Gemini 流内注入 503，确认当前卡片显示故障、没有缓存百分比，自动重试成功后仍可看到上次失败。缓存 34% 来自本地写入的 3,400 / 10,000，不能作为真实供应商命中率。完整验收还需执行 `中枢/Core/build.ps1 -VerifyOnly` 与 `node 中枢/AIDEBUG/hub.mjs replay center --isolated`。

## 自己定位一个问题

以下示例在项目根目录的 Node ESM 环境执行。它只进入独立窗口环境，实际主板默认停靠在该环境的首页。

```js
import {launchIsolatedShell} from './中枢/Agent/sandbox-runner.mjs';

const shell = await launchIsolatedShell({realisticModels: true});
try {
  const d = shell.desktop;
  const mode = await d.describe();
  if (!mode.isolated_sandbox || !mode.write_actions_enabled) throw Error('需要隔离资料');
  const deadline = Date.now() + 15000;
  while (!(await d.uiObserve()).surfaces.some(s => s.visible && s.view === 'home' && !s.shellPending)) {
    if (Date.now() >= deadline) throw Error('隔离首页未就绪');
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  await d.uiAct({action: 'navigate', module: 'hub'});
  const nodeId = 'core.provider';
  const card = await d.uiAct({action: 'hub_select', nodeId});
  const {data} = await d.hubQuery({action: 'module', nodeId});
  const {data: context} = await d.hubQuery({action: 'context', targets: [nodeId]});
  console.log(card.selected, card.zoom, data.node.entry, context.suggested);
  await d.uiAct({action: 'hub_trace', nodeId});
  await d.uiAct({action: 'hub_reset'});
} finally {
  await shell.close();
}
```

已有隔离实例时，也可用 `node 中枢/Agent/cli.mjs shell desktop describe --profile-dir <临时资料目录>` 查询该实例提供的动作。命令行接受 `--args-file` 指向 JSON 参数文件。截图沿用 `shell capture --module hub --out <输出文件> --profile-dir <临时资料目录>`。旧在线窗口需要等用户正常重启，才会使用新通道。

## 读结果时先分清归属

| 现象 | 先读哪项 | 如何处理 |
| --- | --- | --- |
| 无法截图 | `state().modules.hub` | 打开后等待 visible。停靠时对照首页编号，拆窗时对照独立页面编号。放回顶栏后可重新打开。 |
| 捕获到其他页面 | `programCheck({module:'hub',operation:'surface'})` | 核对 contents_id、docked、selected、viewport 和 zoom。页面切换中应拒绝过期截图。 |
| 需要看最新回复 | `uiAct({action:'expand_chat'})` | 用 read_dom 复读 latestReply、streaming、messageCount 与 toolCards。只有隔离资料返回最新回复节选。不要重复提交。 |
| 查不到代码 | `hubQuery({action:'find',query:'请求响应'})` | 使用返回的 ID 查 module、trace 和 impact。city 以共用元件的登记、具名导入和来源行为依据。 |
| 主板有待验证项 | `programCheck({module:'hub',operation:'health'})` | 检查 build.aligned 和 situation。随包拓扑没有同版实窗证据时保持未知。 |
| 协议有告警 | `surface.telemetry` 与 `shell.core.turnUsage({limit:20})` | 比对协议、异常字段、首个分叉位置和可用的源码行。先区分估算与回执，再对照缓存。没有前缀采样时保留空值。 |

本地协议摘要只保留最近 64 条，主板打开时按修订更新。模拟网关自行计算用量时显示“估算缓存”，只有完整用量回执才显示“缓存”。诊断事件不计入工程检查通过数。`hub.agent-bridge` 的独立验收入口在本页第一组命令，工程索引里的待验证标记保留原义。日常实例的新单步接口只接受 read_dom 和 console_errors，不接收任意脚本。工具回执卡挂在真实消息流节点 `eyra.chat-column`。更多细节参见 [M08](../中枢/AIDEBUG/知识库/共识/模块/M08-中枢双区与AIDEBUG治理.md)。
