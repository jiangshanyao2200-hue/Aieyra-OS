// 中枢 Agent 隔离壳子沙箱编排器
// 在 Windows 私密桌面中静默拉起真实打包的 Aieyra OS.exe --aidebug，自动接入其 Core /v1/rpc 与
// Electron 桌面模块注册表，并自动将外部大脑网关（BrainGateway）的四协议模型注入沙箱模型池。

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { randomUUID } from 'node:crypto';
import {telemetrySchema,telemetryFile} from '../AIDEBUG/runtime-telemetry.mjs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BrainGateway } from './brain-gateway.mjs';
import { cloneSanitizedConfig } from './config-sanitizer.mjs';
import {
  REPO_ROOT,
  bindExternalBrain,
  connectDesktop,
  discoverCore,
  isLiveResearchProfile,
} from './shell-client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LAUNCHER = path.join(__dirname, 'private-desktop.py');
const DEFAULT_EXE = path.join(REPO_ROOT, 'Aieyra OS.exe');

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function waitFor(label, fn, timeoutMs = 45_000, intervalMs = 200) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const val = await fn();
    if (val) return val;
    await sleep(intervalMs);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

export async function launchIsolatedShell({
  exe = DEFAULT_EXE,
  gateway = null,
  gatewayOptions = {},
  protocols = ['responses', 'google_generate', 'chat_completions', 'anthropic_messages'],
  activateProtocol = 'responses',
  stream = true,
  realisticModels = false,
  modelIds = {},
  visible = false,
  timeoutSeconds = 600,
  keepScratch = false,
  bindOnBoot = false,
  cloneSanitizedFrom = null,
} = {}) {
  if (bindOnBoot && cloneSanitizedFrom) throw Error('启动联测仅使用新建隔离资料');
  const ownsGateway = !gateway;
  const activeGateway = gateway || new BrainGateway(gatewayOptions);
  const gatewayState = activeGateway.port ? activeGateway.stateSnapshot : await activeGateway.start();

  let scratch = null;
  let child = null;
  let rl = null;
  try {
    scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-agent-sandbox-'));
    child = spawn(
      'python',
      ['-B', '-X', 'utf8', LAUNCHER, '--exe', exe, '--scratch', scratch, '--timeout', String(timeoutSeconds),
        ...(visible ? ['--visible'] : []), ...(bindOnBoot ? ['--bind-on-boot'] : [])],
      { cwd: REPO_ROOT, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
    );
  } catch (err) {
    if (ownsGateway) {
      await activeGateway.stop().catch(() => {});
    }
    if (scratch && !keepScratch) {
      try { fs.rmSync(scratch, { recursive: true, force: true }); } catch {}
    }
    throw err;
  }

  const stderrLines = [];
  let profileDir = null;
  let stopAudit;
  let configPath = null;
  let startedPid = null, privateDesktop = null;
  let exited = false;
  let spawnError = null;

  child.once('error', err => {
    spawnError = err;
    exited = true;
  });
  child.stdin?.on?.('error', () => {});

  rl = readline.createInterface({ input: child.stdout });
  rl.on('line', line => {
    try {
      const msg = JSON.parse(line);
      if (msg.event === 'started') {
        startedPid = msg.pid;
        if (!visible && /^AieyraAgentSandbox[a-f0-9]{12}$/.test(msg.desktop)) privateDesktop = msg.desktop;
      }
      if (msg.event === 'profile_ready') {
        profileDir = msg.profileDir;
        configPath = msg.configPath;
      }
      if (msg.event === 'exited') exited = true;
    } catch {}
  });
  let stderrBytes = 0;
  const MAX_STDERR_BYTES = 64 * 1024;
  child.stderr.on('data', chunk => {
    const s = String(chunk);
    stderrLines.push(s);
    stderrBytes += Buffer.byteLength(s, 'utf8');
    while (stderrBytes > MAX_STDERR_BYTES && stderrLines.length > 1) {
      const dropped = stderrLines.shift();
      stderrBytes -= Buffer.byteLength(dropped, 'utf8');
    }
  });
  child.once('exit', () => { exited = true; });

  let desktopConn = null;
  const cleanup = async () => {
    try { desktopConn?.close?.(); } catch {}
    desktopConn = null;
    try { rl?.close(); } catch {}
    try {
      if (!exited && !spawnError && child.stdin?.writable) {
        child.stdin.write('stop\n');
        child.stdin.end();
      }
    } catch {}
    await new Promise(resolve => {
      if (exited || spawnError) return resolve();
      let hardTimer = null;
      const done = () => { clearTimeout(timer); if (hardTimer) clearTimeout(hardTimer); resolve(); };
      const timer = setTimeout(() => {
        try { child.kill(); } catch {}
        hardTimer = setTimeout(done, 1500);
      }, 6000);
      child.once('exit', done);
    });
    stopAudit?.();
    if (ownsGateway) {
      await activeGateway.stop();
    }
    if (!keepScratch) {
      try { fs.rmSync(scratch, { recursive: true, force: true }); } catch {}
    }
  };

  try {
    await waitFor('isolated sandbox profile', () => {
      if (spawnError) throw new Error(`Sandbox process failed to spawn: ${spawnError.message || spawnError}`);
      if (exited) throw new Error(`Sandbox process exited early: ${stderrLines.join('')}`);
      return profileDir && configPath ? true : null;
    }, 30_000);

    // Always validate scratch containment and non-live/non-symlink profile paths
    // before enabling allowLiveWrite or writing config/telemetry in any boot mode.
    const scratchReal = fs.realpathSync.native(scratch);
    const parentReal = fs.realpathSync.native(path.dirname(profileDir));
    if (
      typeof profileDir !== 'string' || typeof configPath !== 'string' ||
      isLiveResearchProfile(profileDir) || isLiveResearchProfile(configPath) ||
      parentReal !== scratchReal ||
      path.dirname(profileDir) !== scratch ||
      !/^aieyra-foreground-\d+$/.test(path.basename(profileDir)) ||
      path.relative(profileDir, configPath).startsWith('..') ||
      path.isAbsolute(path.relative(profileDir, configPath)) ||
      fs.lstatSync(profileDir).isSymbolicLink() ||
      !fs.lstatSync(profileDir).isDirectory()
    ) {
      throw Error('隔离资料路径越界或包含重定向链接');
    }
    try {
      const cst = fs.lstatSync(configPath);
      if (cst.isSymbolicLink() || !cst.isFile()) throw Error('隔离配置文件无效');
    } catch (err) {
      if (bindOnBoot || err?.code !== 'ENOENT') throw err;
    }

    const bind = () => bindExternalBrain({configPath, gatewayOrigin:gatewayState.origin,
      protocols, activateProtocol, realisticModels, modelIds, stream});
    let binding = null;
    if (bindOnBoot) {
      if (path.join(profileDir,'settings.json') !== configPath ||
          !fs.lstatSync(path.join(profileDir,'.agent-ready')).isFile()) throw Error('隔离资料启动握手失败');
      binding = bind();
      fs.writeFileSync(path.join(profileDir,'.agent-bound'), '', {flag:'wx'});
    }

    const coreConn = await waitFor('isolated Core /v1/rpc', async () => {
      if (spawnError) throw new Error(`Sandbox process failed to spawn: ${spawnError.message || spawnError}`);
      if (exited) throw new Error(`Sandbox exited before Core RPC came up: ${stderrLines.join('')}`);
      const res = await discoverCore(profileDir, { allowLiveWrite: true });
      return res.online ? res : null;
    }, 35_000);

    // 等待桌面模块注册表就绪（不强制阻断，但通常几秒内就绪）
    try {
      desktopConn = await waitFor('isolated Desktop module socket', async () => {
        const res = await connectDesktop(profileDir, { allowCapture: true });
        return res.online ? res : null;
      }, 20_000);
    } catch {
      desktopConn = { online: false, reason: 'desktop_socket_not_ready', close: () => {} };
    }

    const turns = [];
    const target = path.join(profileDir, telemetryFile);
    stopAudit = activeGateway.onAudit?.(row => {
      if (!row) return;
      turns.push(row);
      if (turns.length > 64) turns.shift();
      const tmp = `${target}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
      try {
        fs.writeFileSync(tmp, JSON.stringify({ schema: telemetrySchema, turns }), { encoding: 'utf8', flag: 'wx' });
        fs.renameSync(tmp, target);
      } finally {
        try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
      }
    });
    let sanitizerStats = null;
    if (cloneSanitizedFrom) {
      const cloned = cloneSanitizedConfig(cloneSanitizedFrom, {
        gatewayOrigin: gatewayState.origin,
        outPath: configPath,
      });
      sanitizerStats = cloned.stats;
      binding = { cloned: true, configPath, gatewayOrigin: gatewayState.origin, stats: sanitizerStats, profiles: [] };
    } else if (!binding) binding = bind();

    // 让 Core 刷新设置并核对模型池
    let poolView = null;
    try {
      poolView = await coreConn.client.settings('pool', { op: 'view' });
    } catch {}

    return {
      pid: startedPid,
      privateDesktop,
      bindOnBoot,
      scratch,
      profileDir,
      configPath,
      gateway: activeGateway,
      gatewayState,
      core: coreConn.client,
      coreInfo: coreConn.info,
      desktop: desktopConn,
      binding,
      sanitizerStats,
      poolView,
      async switchProtocol(protocol, model) {
        const match = binding.profiles.find(p => p.protocol === protocol && (!model || p.model === model));
        if (!match) throw new Error(`Protocol not bound in sandbox: ${protocol}`);
        const before = await coreConn.client.settings('read', {});
        const mainRes = await coreConn.client.settings(
          'pool_action',
          { operation: 'main', id: match.id, expected_version: before?.version },
          { allowWrite: true }
        );
        if (mainRes?.ok === false) throw new Error(`switch_main_failed: ${JSON.stringify(mainRes)}`);
        const afterMain = await coreConn.client.settings('read', {});
        const res = await coreConn.client.settings(
          'switch',
          {
            id: match.id,
            expected_version: afterMain?.version,
            expected_session_version: afterMain?.session_version,
          },
          { allowWrite: true }
        );
        if (res?.ok === false) throw new Error(`switch_protocol_failed: ${JSON.stringify(res)}`);
        return { profile: match, result: res };
      },
      async close() {
        try { desktopConn?.close?.(); } catch {}
        await cleanup();
      },
    };
  } catch (err) {
    await cleanup();
    throw err;
  }
}
