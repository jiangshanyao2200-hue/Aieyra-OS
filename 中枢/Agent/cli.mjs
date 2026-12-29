#!/usr/bin/env node
// 中枢 Agent · 外部 API 接入与双向联调统一 CLI
// 用法：node ./中枢/Agent/cli.mjs <shell|brain|sandbox|selftest> ...

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BrainGateway, BrainGatewayClient, defaultGatewayStateFile } from './brain-gateway.mjs';
import {
  bindExternalBrain,
  connectDesktop,
  discoverCore,
  inspectShell,
  resolveConfigPath,
  resolveResearchProfileDir,
  unbindExternalBrain,
} from './shell-client.mjs';
import { launchIsolatedShell } from './sandbox-runner.mjs';
import {
  ecosystemDoctor,
  ecosystemEvidencePlan,
  ecosystemGrowthStatus,
  ecosystemHealPlan,
  ecosystemManifest,
  ecosystemPulse,
  ecosystemReviewDigest,
  ecosystemStatus,
  ecosystemVerify,
} from './ecosystem.mjs';
import { runStdioMcpServer } from './mcp-server.mjs';

const DEFAULT_STATE_FILE = defaultGatewayStateFile();

export const BOOLEAN_FLAGS = new Set([
  'run', 'help', 'allow-live-write', 'pending', 'raw', 'no-risk', 'no-local',
  'enable-sandbox', 'realistic-models', 'no-stream', 'visible', 'replace',
]);

export function parseFlags(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const eq = token.indexOf('=');
      if (eq > 0) {
        const key = token.slice(2, eq);
        const rawVal = token.slice(eq + 1);
        if (BOOLEAN_FLAGS.has(key)) {
          const lower = rawVal.toLowerCase();
          if (lower === 'true' || lower === '1') flags[key] = true;
          else if (lower === 'false' || lower === '0') flags[key] = false;
          else throw new Error(`布尔参数 --${key} 仅支持 true/false，收到：${rawVal}`);
        } else {
          flags[key] = rawVal;
        }
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (BOOLEAN_FLAGS.has(key) || next === undefined || next.startsWith('--')) {
          flags[key] = true;
        } else {
          flags[key] = next;
          i++;
        }
      }
    } else {
      positional.push(token);
    }
  }
  return { positional, flags };
}

function readJsonArg(value, fileFlag) {
  if (fileFlag) {
    return JSON.parse(fs.readFileSync(fileFlag === '-' ? 0 : fileFlag, 'utf8'));
  }
  if (value !== undefined && value !== true) {
    return JSON.parse(String(value));
  }
  return {};
}

function printOut(data) {
  console.log(JSON.stringify(data, null, 2));
}

async function handleShell(args, flags) {
  const sub = args[0] || 'inspect';
  const profileDir = flags['profile-dir'] ? path.resolve(String(flags['profile-dir'])) : resolveResearchProfileDir();

  if (sub === 'inspect') {
    const report = await inspectShell(profileDir);
    printOut(report);
    if (!report.core.online && !report.desktop.online) process.exitCode = 1;
    return;
  }

  if (sub === 'rpc') {
    const action = args[1];
    if (!action) throw new Error('用法：shell rpc <action> [--args <json> | --args-file <path>] [--allow-live-write]');
    const rpcArgs = readJsonArg(flags.args, flags['args-file']);
    const coreRes = await discoverCore(profileDir, { allowLiveWrite: Boolean(flags['allow-live-write']) });
    if (!coreRes.online) throw new Error(`Core 不在线 (${coreRes.reason})`);
    const data = await coreRes.client.call(action, rpcArgs, { allowWrite: Boolean(flags['allow-live-write']) });
    printOut({ ok: true, action, sessionId: coreRes.info.sessionId, data });
    return;
  }

  if (sub === 'desktop') {
    const method = args[1] || 'describe';
    const methods = new Map([
      ['describe', 'describe'], ['state', 'state'], ['ui_observe', 'uiObserve'],
      ['ui_walk', 'uiWalk'], ['ui_act', 'uiAct'], ['module_action', 'moduleAction'],
      ['program_check', 'programCheck'], ['hub_query', 'hubQuery'],
    ]);
    if (!methods.has(method)) throw new Error('可用桌面操作 ' + [...methods.keys()].join(' / '));
    const params = readJsonArg(flags.args, flags['args-file']);
    const desk = await connectDesktop(profileDir);
    if (!desk.online) throw new Error('Desktop 模块不在线');
    try {
      const mode = await desk.describe();
      if (!mode.isolated_sandbox && (method === 'module_action' ||
          (method === 'ui_walk' && params.action !== 'inventory') ||
          (method === 'program_check' && !['health', 'surface'].includes(params.operation)))) {
        throw new Error('该命令需要隔离沙箱的 --profile-dir');
      }
      printOut(method === 'describe' ? mode : await desk[methods.get(method)](params));
    } finally { desk.close(); }
    return;
  }

  if (sub === 'capture') {
    const mod = String(flags.module || 'home');
    const out = flags.out ? path.resolve(String(flags.out)) : null;
    if (!out) throw new Error('用法：shell capture --module <home|hub|link|settings>（兼容 center） --out <file.png>');
    const desk = await connectDesktop(profileDir, { allowCapture: true });
    if (!desk.online) throw new Error(`Desktop 模块不在线 (${desk.reason})`);
    try {
      const cap = await desk.programCapture(mod === 'center' ? 'hub' : mod);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, Buffer.from(cap.png, 'base64'));
      const { png, ...meta } = cap;
      printOut({ ok: true, out, bytes: Buffer.from(png, 'base64').length, ...meta });
    } finally {
      desk.close();
    }
    return;
  }

  if (sub === 'bind-brain') {
    const stateFile = flags.state ? path.resolve(String(flags.state)) : DEFAULT_STATE_FILE;
    let gatewayOrigin = flags.gateway ? String(flags.gateway) : null;
    if (!gatewayOrigin && fs.existsSync(stateFile)) {
      gatewayOrigin = JSON.parse(fs.readFileSync(stateFile, 'utf8')).origin;
    }
    if (!gatewayOrigin) throw new Error('请指定 --gateway http://127.0.0.1:<port> 或先启动 brain start');
    const configPath = flags.config ? path.resolve(String(flags.config)) : resolveConfigPath(profileDir);
    const protoFlag = String(flags.protocol || 'all');
    const protocols = protoFlag === 'all' ? ['responses', 'google_generate', 'chat_completions', 'anthropic_messages'] : protoFlag.split(',');
    const activateProtocol = String(flags.activate || protocols[0]);
    const res = bindExternalBrain({
      configPath,
      gatewayOrigin,
      protocols,
      activateProtocol,
      realisticModels: Boolean(flags['realistic-models']),
      stream: flags['no-stream'] ? false : true,
      allowLiveWrite: Boolean(flags['allow-live-write']),
    });
    printOut(res);
    return;
  }

  if (sub === 'unbind-brain') {
    const configPath = flags.config ? path.resolve(String(flags.config)) : resolveConfigPath(profileDir);
    const res = unbindExternalBrain({
      configPath,
      allowLiveWrite: Boolean(flags['allow-live-write']),
    });
    printOut(res);
    return;
  }

  throw new Error(`未知 shell 子命令: ${sub}`);
}

async function handleBrain(args, flags) {
  const sub = args[0] || 'status';
  const stateFile = flags.state ? path.resolve(String(flags.state)) : DEFAULT_STATE_FILE;

  if (sub === 'start') {
    const port = Number(flags.port || 0);
    const mode = String(flags.mode || 'interactive');
    const upstream = flags.upstream ? String(flags.upstream) : '';
    const gw = new BrainGateway({ port, mode, upstream, stateFile });
    const snap = await gw.start();
    // 启动后打印一行就绪 JSON（脱敏 token）
    console.log(JSON.stringify({ ...snap, token: `[saved in ${stateFile}]`, stateFile }));
    const shutdown = async () => {
      await gw.stop();
      process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    await new Promise(() => {});
    return;
  }

  const client = BrainGatewayClient.fromStateFile(stateFile);
  if (sub === 'status') {
    printOut(await client.health());
    return;
  }
  if (sub === 'mode') {
    const payload = {};
    if (args[1]) payload.mode = args[1];
    if (flags.mode) payload.mode = String(flags.mode);
    if (flags.upstream) payload.upstream = String(flags.upstream);
    if (flags['script-file']) {
      payload.script = JSON.parse(fs.readFileSync(String(flags['script-file']), 'utf8'));
      payload.replace_script = Boolean(flags.replace);
    }
    printOut(await client.setMode(payload));
    return;
  }
  if (sub === 'turns') {
    printOut(await client.turns({
      pending: Boolean(flags.pending),
      raw: Boolean(flags.raw),
      limit: Number(flags.limit || 50),
    }));
    return;
  }
  if (sub === 'wait') {
    printOut(await client.waitTurn({
      timeoutMs: Number(flags.timeout || 30_000),
      protocol: flags.protocol ? String(flags.protocol) : null,
      raw: Boolean(flags.raw),
    }));
    return;
  }
  if (sub === 'turn') {
    const id = args[1];
    if (!id) throw new Error('用法：brain turn <turnId>');
    printOut(await client.getTurn(id));
    return;
  }
  if (sub === 'reply') {
    const id = args[1];
    if (!id) throw new Error('用法：brain reply <turnId> [--text ...] [--reasoning ...] [--tool-calls <json>] [--body-file <json>]');
    const spec = flags['body-file'] ? readJsonArg(undefined, flags['body-file']) : {};
    if (flags.text !== undefined) spec.text = String(flags.text);
    if (flags.reasoning !== undefined) spec.reasoning = String(flags.reasoning);
    if (flags['tool-calls']) spec.tool_calls = JSON.parse(String(flags['tool-calls']));
    if (flags['cached-tokens'] !== undefined) {
      spec.usage = { ...(spec.usage || {}), cached_tokens: Number(flags['cached-tokens']) };
    }
    if (flags.fault) spec.fault = JSON.parse(String(flags.fault));
    printOut(await client.replyTurn(id, spec));
    return;
  }
  if (sub === 'audit') {
    printOut(await client.audit());
    return;
  }
  if (sub === 'export') {
    printOut(await client.exportBundle({
      path: flags.out ? path.resolve(String(flags.out)) : undefined,
      include_raw: Boolean(flags.raw),
    }));
    return;
  }
  if (sub === 'stop') {
    printOut(await client.shutdown());
    return;
  }
  throw new Error(`未知 brain 子命令: ${sub}`);
}

async function handleSandbox(args, flags) {
  const sub = args[0] || 'start';
  if (sub !== 'start') throw new Error(`未知 sandbox 子命令: ${sub}`);
  const stateFile = flags.state ? path.resolve(String(flags.state)) : DEFAULT_STATE_FILE;
  const sandbox = await launchIsolatedShell({
    gatewayOptions: {
      port: Number(flags.port || 0),
      mode: String(flags.mode || 'interactive'),
      stateFile,
    },
    activateProtocol: String(flags.protocol || 'responses'),
    realisticModels: Boolean(flags['realistic-models']),
    stream: flags['no-stream'] ? false : true,
    visible: Boolean(flags.visible),
    timeoutSeconds: Number(flags.timeout || 600),
  });
  console.log(JSON.stringify({
    ok: true,
    pid: sandbox.pid,
    profileDir: sandbox.profileDir,
    configPath: sandbox.configPath,
    core: sandbox.coreInfo,
    desktopOnline: sandbox.desktop?.online ?? false,
    gateway: { ...sandbox.gatewayState, token: `[saved in ${stateFile}]`, stateFile },
    binding: sandbox.binding,
  }, null, 2));
  const stop = async () => {
    await sandbox.close();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  await new Promise(() => {});
}

async function handleEco(args, flags) {
  const sub = args[0] || 'manifest';
  const profileDir = flags['profile-dir'] ? path.resolve(String(flags['profile-dir'])) : resolveResearchProfileDir();
  const stateFile = flags.state ? path.resolve(String(flags.state)) : DEFAULT_STATE_FILE;

  if (sub === 'manifest') {
    printOut(ecosystemManifest());
    return;
  }
  if (sub === 'status') {
    printOut(await ecosystemStatus({ profileDir, gatewayStateFile: stateFile }));
    return;
  }
  if (sub === 'doctor') {
    printOut(await ecosystemDoctor({ profileDir, gatewayStateFile: stateFile }));
    return;
  }
  if (sub === 'evidence') {
    const rawLimit = flags.limit !== undefined ? Number(flags.limit) : 12;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(50, Math.floor(rawLimit)) : 12;
    printOut(ecosystemEvidencePlan({ profileDir, limit, withRisk: flags['no-risk'] !== true }));
    return;
  }
  if (sub === 'review') {
    printOut(ecosystemReviewDigest({ profileDir }));
    return;
  }
  if (sub === 'growth') {
    printOut(await ecosystemGrowthStatus({ profileDir, withLocal: flags['no-local'] !== true }));
    return;
  }
  if (sub === 'heal') {
    const rawLimit = flags.limit !== undefined ? Number(flags.limit) : 16;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(50, Math.floor(rawLimit)) : 16;
    printOut(await ecosystemHealPlan({ profileDir, gatewayStateFile: stateFile, limit, brief: flags.brief === true, withRisk: flags['no-risk'] !== true }));
    return;
  }
  if (sub === 'verify') {
    const targets = args.slice(1);
    if (![undefined, true, false, 'true', 'false'].includes(flags.run)) throw new Error('请使用 --run、--run=true 或 --run=false');
    const result = ecosystemVerify(targets, { run: flags.run === true || flags.run === 'true' });
    printOut(result);
    if (result.ok === false) process.exitCode = 1;
    return;
  }
  if (sub === 'pulse') {
    printOut(await ecosystemPulse({ profileDir, gatewayStateFile: stateFile }));
    return;
  }
  throw new Error(`未知 eco 子命令: ${sub}（可选 manifest | status | doctor | evidence | heal | review | growth | verify | pulse）`);
}

async function main() {
  const { positional, flags } = parseFlags(process.argv.slice(2));
  const group = positional[0];
  if (!group || group === 'help' || flags.help) {
    console.log([
      '中枢 Agent · 外部 API 双向接入与生态协同 CLI (中枢/Agent/cli.mjs)',
      '',
      '  eco manifest                                      输出 <2KB 极简 OS-中枢-Agent-Link 入驻清单',
      '  eco status [--profile-dir <dir>]                  单次汇聚 Core、Desktop、中枢、网关与 Link 全端态势',
      '  eco doctor [--profile-dir <dir>]                  扫描运行日志、失败转储、配置完整性与成熟区0检查盲区',
      '  eco evidence [--limit N]                          按节点覆盖与跨构建风险输出同版最小隔离回放规划',
      '  eco heal [--brief] [--limit N] [--profile-dir <dir>]        按需读取诊断、提报候选、待复验项目与补测建议，不自动派工',
      '  eco review [--profile-dir <dir>]                  只读汇总供养复核积压与阻塞原因（绝不自动批复）',
      '  eco growth [--profile-dir <dir>] [--no-local]     输出 OS 成长全景（供养计量/复核/潜意识模型/同版证据/程序联测）',
      '  eco verify [targets...] [--run]                   默认只规划，--run 执行本地静态检查和单测，构建与实窗单列',
      '  eco pulse [--profile-dir <dir>]                   采样脱敏协议/用量/Link 活跃脉动路由',
      '  shell inspect [--profile-dir <dir>]               读取在线/目标壳子的 Core、桌面与模型池状态',
      '  shell rpc <action> [--args <json>]                直接调用 Core /v1/rpc（日常资料默认只读护栏）',
      '  shell desktop [describe|ui_act|hub_query|program_check] [--args <json>] [--profile-dir <dir>]',
      '  shell capture --module <name> --out <png>         截取在线程序画面',
      '  shell bind-brain --gateway <url> [--protocol all] [--realistic-models] 绑定外部大脑四协议到配置（自动备份原配置）',
      '  shell unbind-brain [--config <path>]              卸载外部大脑并还原原配置',
      '  brain start [--port 0] [--mode interactive|auto|proxy] [--upstream <url>]',
      '  brain status | turns | wait | turn <id> | reply <id> | audit | export | stop',
      '  sandbox start [--realistic-models] [--protocol responses|google_generate|chat_completions|anthropic_messages]',
      '  mcp [--enable-sandbox] [--profile-dir <dir>]      启动中枢零依赖 stdio MCP 2025/2026 服务（默认 7 个 Nova 只读工具）',
    ].join('\n'));
    return;
  }

  if (group === 'eco') return handleEco(positional.slice(1), flags);
  if (group === 'shell') return handleShell(positional.slice(1), flags);
  if (group === 'brain') return handleBrain(positional.slice(1), flags);
  if (group === 'sandbox') return handleSandbox(positional.slice(1), flags);
  if (group === 'mcp') {
    const profileDir = flags['profile-dir'] ? path.resolve(String(flags['profile-dir'])) : resolveResearchProfileDir();
    await runStdioMcpServer({ enableSandbox: Boolean(flags['enable-sandbox']), profileDir });
    return;
  }
  throw new Error(`未知命令组: ${group}（使用 --help 查看用法）`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(err => {
    console.error(JSON.stringify({ ok: false, error: err?.message || String(err) }));
    process.exitCode = 1;
  });
}
