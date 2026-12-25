'use strict';

// Real 3-model live coding & UI verification harness for AIDEBUG.
// Runs GPT (gpt-6.2-sol), Gemini (gemini-4-hydrogen via non-admin XinAI Gemini channel),
// and Claude (claude-haiku-5-5) sequentially inside the real packaged isolated desktop UI,
// sends real multi-step coding tasks + mid-work continuous steering messages,
// captures UI screenshots, and logs full usage / cache / tool telemetry.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const wire = require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
const cfg = require('../../核心/OS/Client/Desktop/src/config.cjs');
const pool = require('../../核心/OS/Client/Desktop/src/model-pool.cjs');
const { draftProfile } = require('../../核心/OS/Client/Desktop/host/connection.cjs');

const GATEWAY_BASE = 'https://fast.aieyra.cn/v1';

const MODEL_SPECS = [
  {
    id: 'gpt',
    tokenKey: 'AIDEBUG-Test-GPT',
    label: 'GPT 6.2 Sol',
    model: 'gpt-6.2-sol',
    protocol: 'responses',
    provider: 'custom',
    contextWindow: 128000,
    outputLimit: 8192,
  },
  {
    id: 'gemini',
    tokenKey: 'AIDEBUG-Test-Gemini-XinAI',
    label: 'Gemini 4 Hydrogen (XinAI)',
    model: 'gemini-4-hydrogen',
    protocol: 'google_generate',
    provider: 'custom',
    contextWindow: 128000,
    outputLimit: 8192,
  },
  {
    id: 'claude',
    tokenKey: 'AIDEBUG-Test-Claude-Haiku',
    label: 'Claude Haiku 5.5',
    model: 'claude-haiku-5-5',
    protocol: 'anthropic_messages',
    provider: 'custom',
    contextWindow: 128000,
    outputLimit: 8192,
  },
];

function loadTokens(tokensFile) {
  if (!tokensFile || !fs.existsSync(tokensFile)) {
    throw Error('Missing live coding tokens file (set AIEYRA_LIVE_TOKENS_FILE)');
  }
  const raw = JSON.parse(fs.readFileSync(tokensFile, 'utf8'));
  return raw;
}

function createSandboxProject(modelId) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `aieyra-live-coding-${modelId}-`));
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'src', 'discount.js'),
    [
      '// Tiered discount helper',
      'function applyDiscount(subtotal, percent) {',
      '  if (!percent || percent <= 0) return subtotal;',
      '  // BUG: divides by 10 instead of 100',
      '  return Number((subtotal * (1 - percent / 10)).toFixed(2));',
      '}',
      'module.exports = { applyDiscount };',
      '',
    ].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dir, 'calc.js'),
    [
      '// Simple cart subtotal calculator',
      "const { applyDiscount } = require('./src/discount.js');",
      'function calcSubtotal(items) {',
      '  // BUG: subtracts item price instead of adding it',
      '  return items.reduce((sum, item) => sum - item.price * item.qty, 0);',
      '}',
      '',
      'function calcFinal(items, discountPct = 0) {',
      '  return applyDiscount(calcSubtotal(items), discountPct);',
      '}',
      '',
      'function formatTotal(amount) {',
      '  return `TOTAL:${amount.toFixed(2)}`;',
      '}',
      '',
      'module.exports = { calcSubtotal, calcFinal, formatTotal };',
      '',
    ].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dir, 'calc.test.js'),
    [
      "const assert = require('node:assert/strict');",
      "const { calcSubtotal, calcFinal, formatTotal } = require('./calc.js');",
      '',
      'const items = [',
      '  { name: "book", price: 12.5, qty: 2 },',
      '  { name: "pen", price: 3.0, qty: 3 },',
      '];',
      'const total = calcSubtotal(items);',
      'assert.equal(total, 34, `expected 34, got ${total}`);',
      'const discounted = calcFinal(items, 10);',
      'assert.equal(discounted, 30.6, `expected 30.6, got ${discounted}`);',
      'assert.equal(formatTotal(discounted), "TOTAL:30.60");',
      'console.log("CALC_TEST_PASS:" + formatTotal(discounted));',
      '',
    ].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dir, 'README.md'),
    '# Live Coding Sandbox\n\nCart subtotal + discount helper for Aieyra Coding Agent live test.\n',
    'utf8'
  );
  return dir;
}

function bindLiveProfile(configPath, spec, apiKey) {
  const loaded = cfg.load(configPath);
  const settings = pool.migrate(loaded.settings);
  const connId = 'live-' + spec.id;
  const connection = {
    id: connId,
    name: 'AIDEBUG Live ' + spec.label,
    provider: spec.provider,
    base_url: GATEWAY_BASE,
    api_key: apiKey,
    request_timeout_seconds: 120,
  };
  const profile = draftProfile(
    {
      ...connection,
      connection_id: connId,
      model: spec.model,
      api_protocol: spec.protocol,
    },
    {
      name: spec.label,
      context_window: spec.contextWindow,
      output_limit: spec.outputLimit,
      tool_calls: true,
    }
  );
  profile.api_protocol = spec.protocol;
  profile.tool_calls = true;
  profile.tool_validation = 'verified';
  profile.response_verified = true;
  profile.parameters = { ...(profile.parameters || {}), stream: true };

  settings.provider_connections = [
    ...(settings.provider_connections || []).filter(c => c.id !== connId),
    connection,
  ];
  settings.api_profiles = [
    ...(settings.api_profiles || []).filter(p => p.id !== profile.id),
    profile,
  ];
  settings.active_profile = profile.id;
  settings.matrix_profile = profile.id;
  cfg.save(configPath, pool.synchronize(settings), loaded.version);
  return profile;
}

function readUsageRows(configPath) {
  const privateDir = path.dirname(configPath);
  const rows = [];
  const walk = dir => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name === 'usage.jsonl') {
        const lines = fs.readFileSync(full, 'utf8').trim().split(/\r?\n/).filter(Boolean);
        for (const line of lines) {
          try {
            rows.push(JSON.parse(line));
          } catch {}
        }
      }
    }
  };
  walk(privateDir);
  return rows;
}

async function ensureHomeChatOpen(home, probe) {
  await wire.waitFor('首页对话就绪', async () => {
    const state = await wire.evaluate(home, () => {
      if (document.body.dataset.view && document.body.dataset.view !== 'home') {
        document.getElementById('dock-home')?.click();
        return null;
      }
      if (document.body.dataset.chatExpanded !== 'true') {
        const row = document.querySelector('#home-inbox [data-key="eyra"]');
        if (row?.checkVisibility()) {
          row.click();
          return null;
        }
        const avatar = document.querySelector('.chat-layer-avatar');
        if (avatar?.checkVisibility()) {
          avatar.click();
          return null;
        }
      }
      const msg = document.getElementById('message');
      if (msg?.checkVisibility() && !msg.disabled) return true;
      return null;
    });
    return state;
  }, 15000);
}

async function sendTextViaUI(home, text) {
  await wire.waitFor('输入框可用', () => wire.evaluate(home, () => {
    const el = document.getElementById('message');
    return el && el.checkVisibility() && !el.disabled;
  }), 15000);
  await wire.evaluate(home, value => {
    const el = document.getElementById('message');
    el.focus();
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);
  await wire.waitFor('发送按钮可用', () => wire.evaluate(home, () => {
    const btn = document.getElementById('send');
    return btn && !btn.disabled;
  }), 10000);
  await wire.evaluate(home, () => document.getElementById('send').click());
}

async function liveCoding({ home, config, core, probe, check, picture }) {
  const tokensFile = process.env.AIEYRA_LIVE_TOKENS_FILE;
  const tokens = loadTokens(tokensFile);
  const onlyFilter = (process.env.AIEYRA_LIVE_MODELS || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  const selectedSpecs = onlyFilter.length
    ? MODEL_SPECS.filter(s => onlyFilter.includes(s.id))
    : MODEL_SPECS;

  assert(selectedSpecs.length > 0, 'No matching models in AIEYRA_LIVE_MODELS');

  // Ensure home chat is visible
  await ensureHomeChatOpen(home, probe);

  for (const spec of selectedSpecs) {
    const tok = tokens[spec.tokenKey];
    assert(tok && tok.key, `Missing token entry ${spec.tokenKey}`);
    const checkId = `live.${spec.id}`;
    try {
    await check(checkId, async setPhase => {
      setPhase('setup');
      const sandboxDir = createSandboxProject(spec.id);
      const profile = bindLiveProfile(config, spec, tok.key);

      // Start a fresh Eyra session so each model starts clean with its own prompt cache & history
      await core('workspace.conversation', { action: 'new', request_id: randomUUID() }).catch(() => {});
      await delay(500);
      await ensureHomeChatOpen(home, probe);

      // Wait until Core reports the newly bound model as active
      await wire.waitFor(`${spec.id} 模型配置生效`, async () => {
        const snap = await core('workspace.snapshot', {});
        return snap?.model_name === spec.model || snap?.active_profile === profile.id;
      }, 15000).catch(() => {});

      const usageBeforeCount = readUsageRows(config).length;
      const startedAt = Date.now();
      const shots = {};
      const uiTimeline = [];

      const taskPrompt = [
        `请直接处理目录 \`${sandboxDir}\` 下的多文件代码问题：`,
        `1. 先用文件工具检索并读 calc.js、src/discount.js 和 calc.test.js，找出全部 bug；`,
        `2. 用编辑工具修复所有 bug；`,
        `3. 用终端运行 \`node calc.test.js\` 验证通过（能看到 CALC_TEST_PASS:TOTAL:30.60）；`,
        `4. 完成后用一句话告诉我结果。`,
      ].join('\n');

      const steeringText = '顺便在 README.md 末尾加一行：`FIXED_BY_STEERING: OK`';

      setPhase('send-task');
      await sendTextViaUI(home, taskPrompt);

      // Track live working UI, inject mid-work continuous steering message while active
      let steeringSent = false;
      let steeringQueuedObserved = false;
      let workingShotTaken = false;
      let steeringShotTaken = false;
      let maxVoiceChildren = 0;
      let lastState = '';
      let completedMsg = null;

      const deadline = Date.now() + 180000; // 3 minutes per model max
      while (Date.now() < deadline) {
        await delay(900);
        const snap = await core('workspace.snapshot', {});
        const matrixRole = (snap.roles || []).find(r => r.role === 'matrix');
        const state = matrixRole?.state || 'unknown';
        const userMsg = (snap.messages || []).find(m => m.from === 'user' && String(m.text || '').includes(sandboxDir));

        const uiState = await wire.evaluate(home, () => {
          const voice = document.getElementById('voice');
          const stage = document.getElementById('answer-stage');
          const sup = document.getElementById('pending-supplements');
          const supRows = sup ? [...sup.querySelectorAll('.pending-supplement')].map(n => n.textContent.trim()) : [];
          const toolCards = [...document.querySelectorAll('.aieyra-tool-row,.chat-tool-row,.chat-tool-card,.tool-stream-item,.ct-row')].length;
          const composerDisabled = !!document.getElementById('message')?.disabled;
          const sendDisabled = !!document.getElementById('send')?.disabled;
          const planPinned = !!document.querySelector('#current-work .cw-plan:not([hidden])');
          return {
            stageKind: stage?.dataset?.kind || '',
            voiceTextLen: (voice?.textContent || '').trim().length,
            voiceTextPreview: (voice?.textContent || '').trim().slice(0, 100),
            voiceChildren: voice ? voice.children.length : 0,
            supHidden: sup ? sup.hidden : true,
            supCount: supRows.length,
            supRows,
            toolCards,
            composerDisabled,
            sendDisabled,
            planPinned,
          };
        });

        if (uiState.voiceChildren > maxVoiceChildren) maxVoiceChildren = uiState.voiceChildren;
        if (state !== lastState || uiState.supCount > 0) {
          uiTimeline.push({
            ms: Date.now() - startedAt,
            state,
            stageKind: uiState.stageKind,
            voiceChildren: uiState.voiceChildren,
            supCount: uiState.supCount,
            toolCards: uiState.toolCards,
            composerDisabled: uiState.composerDisabled,
            planPinned: uiState.planPinned,
          });
          lastState = state;
        }

        const isWorking = ['running', 'working', 'thinking', 'streaming', 'tool_running', 'queued'].includes(state);

        // Capture mid-work screenshot once activity starts
        if (isWorking && !workingShotTaken && Date.now() - startedAt > 2500) {
          shots.working = await picture();
          workingShotTaken = true;
        }

        // Send mid-work continuous steering message while the agent is actively working!
        if (isWorking && !steeringSent && Date.now() - startedAt > 3000 && !uiState.composerDisabled) {
          setPhase('mid-work-steering');
          steeringSent = true;
          await sendTextViaUI(home, steeringText);
          await delay(700);
          const afterSteer = await wire.evaluate(home, () => {
            const sup = document.getElementById('pending-supplements');
            return {
              supHidden: sup ? sup.hidden : true,
              supText: sup ? sup.textContent.trim() : '',
            };
          });
          if (!afterSteer.supHidden) steeringQueuedObserved = true;
          shots.steering = await picture();
          steeringShotTaken = true;
        }

        if (['failed', 'interrupted', 'timed_out', 'cancelled'].includes(state)) {
          shots.failed = await picture();
          throw Error(`${spec.id} task ${state}: ${matrixRole?.error || matrixRole?.last_error || JSON.stringify(matrixRole?.failure || {})}`);
        }

        const finalMatrix = userMsg
          ? (snap.messages || []).findLast(m => m.from === 'matrix' && m.state === 'completed' && !['running', 'working', 'thinking', 'streaming', 'tool_running'].includes(state))
          : null;

        // Also check if a steering turn finished (state is idle/completed and all user messages have completed responses)
        if (!isWorking && userMsg && finalMatrix && (snap.messages || []).some(m => m.from === 'matrix' && m.state === 'completed')) {
          // If steering hasn't been sent yet (task finished super fast), send it as a follow-up turn so we test multi-turn cache too!
          if (!steeringSent) {
            setPhase('followup-turn');
            steeringSent = true;
            await sendTextViaUI(home, steeringText);
            await delay(1200);
            continue;
          }
          // Check if steering message has been processed (either absorbed into same turn or answered)
          const readmeNow = fs.readFileSync(path.join(sandboxDir, 'README.md'), 'utf8');
          const pendingStill = (snap.messages || []).some(m => m.from === 'user' && ['queued', 'context'].includes(m.state));
          if (!pendingStill && (readmeNow.includes('FIXED_BY_STEERING') || Date.now() - startedAt > 45000)) {
            completedMsg = finalMatrix;
            break;
          }
          // Wait a tiny bit if steering was just delivered
          if (!pendingStill && (snap.messages || []).filter(m => m.from === 'matrix' && m.state === 'completed').length >= 1) {
            // Give 2 more seconds to see if another turn starts, otherwise accept done
            await delay(2000);
            const snap2 = await core('workspace.snapshot', {});
            const role2 = (snap2.roles || []).find(r => r.role === 'matrix');
            if (!['running', 'working', 'thinking', 'streaming', 'tool_running', 'queued'].includes(role2?.state || '')) {
              completedMsg = (snap2.messages || []).findLast(m => m.from === 'matrix' && m.state === 'completed');
              break;
            }
          }
        }
      }

      setPhase('verify');
      shots.final = await picture();

      const calcJs = fs.readFileSync(path.join(sandboxDir, 'calc.js'), 'utf8');
      const readmeMd = fs.readFileSync(path.join(sandboxDir, 'README.md'), 'utf8');
      const { execFileSync } = require('node:child_process');
      let testPassed = false;
      let testStdout = '';
      try {
        testStdout = execFileSync('node', [path.join(sandboxDir, 'calc.test.js')], { encoding: 'utf8', timeout: 5000, windowsHide: true }).trim();
        testPassed = testStdout.includes('CALC_TEST_PASS:TOTAL:30.60');
      } catch (e) {
        testStdout = String(e.stderr || e.stdout || e.message).slice(0, 300);
      }

      const finalSnap = await core('workspace.snapshot', {});
      const usageRows = readUsageRows(config).slice(usageBeforeCount);
      const modelUsage = usageRows
        .map(r => (r && typeof r.usage === 'object' ? r.usage : r))
        .filter(u => u && (!u.model || u.model === spec.model));

      let totalInput = 0;
      let totalCached = 0;
      let totalOutput = 0;
      const usageSummary = modelUsage.map((u, idx) => {
        const inp = Number(u.input_tokens ?? u.prompt_tokens ?? 0);
        const cached = Number(u.cached_tokens ?? u.cache_read_tokens ?? u.cache_read_input_tokens ?? 0);
        const out = Number(u.output_tokens ?? u.completion_tokens ?? 0);
        totalInput += inp;
        totalCached += cached;
        totalOutput += out;
        return {
          req: idx + 1,
          input: inp,
          cached,
          cacheHitPct: inp > 0 ? Math.round((cached / inp) * 1000) / 10 : 0,
          output: out,
          durationMs: u.duration_ms ?? u.elapsed_ms ?? null,
          firstEventMs: u.first_event_ms ?? null,
          protocol: u.protocol || spec.protocol,
          model: u.model || spec.model,
        };
      });

      const opsRes = await wire.evaluate(home, () => window.aieyra?.terminal?.({ action: 'list' }) ?? null).catch(() => null);
      const toolHistory = (finalSnap.messages || [])
        .filter(m => m.tool_calls?.length || m.tool_name || m.kind === 'tool' || m.from === 'tool')
        .map(m => ({ from: m.from, tool: m.tool_name, state: m.state, calls: m.tool_calls?.map(c => c.name || c.function?.name) }));

      const result = {
        model: spec.model,
        protocol: spec.protocol,
        elapsedMs: Date.now() - startedAt,
        completed: !!completedMsg,
        finalAnswerPreview: String(completedMsg?.text || '').slice(0, 260),
        calcFixed: testPassed,
        testStdout,
        steeringSent,
        steeringQueuedObserved,
        steeringApplied: readmeMd.includes('FIXED_BY_STEERING'),
        maxVoiceChildren,
        planPinnedEver: uiTimeline.some(t => t.planPinned),
        requestCount: usageSummary.length,
        totalInput,
        totalCached,
        overallCacheHitPct: totalInput > 0 ? Math.round((totalCached / totalInput) * 1000) / 10 : 0,
        totalOutput,
        usageSummary,
        toolHistoryCount: toolHistory.length,
        opsCount: opsRes?.items?.length ?? null,
        shots,
        uiTimeline: uiTimeline.slice(0, 30),
        sandboxDir,
        calcJsSnippet: calcJs.slice(0, 300),
      };

      assert(result.completed, `${spec.id} did not complete within timeout: ${JSON.stringify(result)}`);
      return result;
    });
    } catch (err) {
      if (selectedSpecs.length === 1) throw err;
    }
  }
}

module.exports = { liveCoding };
