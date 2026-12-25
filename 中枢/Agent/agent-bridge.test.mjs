// 中枢 Agent 外部 API 接入引擎综合测试（四协议编解码、审计器、双向控制面、在线壳子护栏 + 真实隔离 Aieyra OS.exe 实测）

import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import { BrainGateway, BrainGatewayClient } from './brain-gateway.mjs';
import { inspectShell, isReadOnlyRpc } from './shell-client.mjs';
import { launchIsolatedShell } from './sandbox-runner.mjs';

test('1. 四协议解析、双向 interactive 接管、缓存前缀审计、伪造头与 Gemini schema 检出', async () => {
  const gw = new BrainGateway({ port: 0, mode: 'interactive' });
  const state = await gw.start();
  const client = new BrainGatewayClient(state);

  try {
    // 1a. /v1/models 发现
    const modelsRes = await fetch(`${state.origin}/v1/models`);
    const modelsJson = await modelsRes.json();
    assert.equal(modelsRes.status, 200);
    assert.equal(modelsJson.data.length, 4);

    // 1b. GPT Responses 流式交互接管（Turn 1: tool call -> Turn 2: 缓存前缀一致 + 最终回答）
    const respPromise1 = fetch(`${state.origin}/v1/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer sk-secret-should-redact' },
      body: JSON.stringify({
        model: 'external-eyra-gpt',
        instructions: '你是 Eyra。',
        stream: true,
        store: false,
        prompt_cache_key: 'eyra-session-1',
        tools: [
          { type: 'function', name: 'alpha_tool', parameters: { type: 'object', properties: {} } },
          { type: 'function', name: 'beta_tool', parameters: { type: 'object', properties: {} } },
        ],
        input: [{ role: 'user', content: '查一下当前状态' }],
      }),
    });
    const waited1 = await client.waitTurn({ timeoutMs: 5000, protocol: 'responses' });
    assert.equal(waited1.timeout, false);
    assert.equal(waited1.turn.parsed.headers.authorization.startsWith('[REDACTED:'), true);
    assert.equal(waited1.turn.audit.passed, true);
    assert.equal(waited1.turn.audit.checks.headersClean, true);
    assert.equal(waited1.turn.audit.checks.toolsSortedDeterministically, true);

    await client.replyTurn(waited1.turn.id, {
      reasoning: '先调用 alpha_tool',
      tool_calls: [{ id: 'call_alpha_1', name: 'alpha_tool', arguments: { scope: 'os' } }],
    });
    const sse1 = await (await respPromise1).text();
    assert.match(sse1, /event: response\.reasoning_summary_text\.delta/);
    assert.match(sse1, /event: response\.function_call_arguments\.delta/);
    assert.match(sse1, /event: response\.completed/);
    assert.match(sse1, /call_alpha_1/);

    // Turn 2: 同前缀追加工具结果，应判定跨轮缓存前缀 100% 稳定
    const respPromise2 = fetch(`${state.origin}/v1/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'external-eyra-gpt',
        instructions: '你是 Eyra。',
        stream: false,
        store: false,
        prompt_cache_key: 'eyra-session-1',
        tools: [
          { type: 'function', name: 'alpha_tool', parameters: { type: 'object', properties: {} } },
          { type: 'function', name: 'beta_tool', parameters: { type: 'object', properties: {} } },
        ],
        input: [
          { role: 'user', content: '查一下当前状态' },
          { type: 'function_call', call_id: 'call_alpha_1', name: 'alpha_tool', arguments: '{"scope":"os"}' },
          { type: 'function_call_output', call_id: 'call_alpha_1', output: '{"status":"healthy"}' },
        ],
      }),
    });
    const waited2 = await client.waitTurn({ timeoutMs: 5000, protocol: 'responses' });
    assert.equal(waited2.turn.audit.checks.systemPrefixStable, true);
    assert.equal(waited2.turn.audit.checks.toolSchemaStable, true);
    assert.equal(waited2.turn.audit.checks.historyPrefixStable, true);
    assert.ok(waited2.turn.audit.cache.estimatedCachedTokens > 0);
    await client.replyTurn(waited2.turn.id, { text: '状态正常！' });
    const json2 = await (await respPromise2).json();
    assert.equal(json2.status, 'completed');
    assert.equal(json2.output[0].content[0].text, '状态正常！');
    assert.ok(json2.usage.input_tokens_details.cached_tokens > 0);

    // 1c. Gemini 协议：检出伪造头 + additionalProperties 泄漏 + SSE 流式 thought/functionCall 编码
    const gemPromise = fetch(`${state.origin}/v1beta/models/external-eyra-gemini:streamGenerateContent?alt=sse&key=AIzaFakeSecret`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        originator: 'codex_cli_rs',
        'user-agent': 'codex_cli_rs/0.9',
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: '你是 Gemini Eyra。' }] },
        contents: [{ role: 'user', parts: [{ text: '测试 Gemini' }] }],
        tools: [
          {
            functionDeclarations: [
              {
                name: 'bad_schema_tool',
                parameters: { type: 'object', properties: {}, additionalProperties: false },
              },
            ],
          },
        ],
      }),
    });
    const waitedGem = await client.waitTurn({ timeoutMs: 5000, protocol: 'google_generate' });
    assert.equal(waitedGem.turn.parsed.url.includes('AIzaFakeSecret'), false);
    assert.equal(waitedGem.turn.audit.checks.headersClean, false);
    assert.equal(waitedGem.turn.audit.checks.schemaClean, false);
    assert.ok(waitedGem.turn.audit.issues.some(i => i.code === 'google_additional_properties_leak'));
    assert.ok(waitedGem.turn.audit.issues.some(i => i.code === 'spoofed_originator_header'));
    await client.replyTurn(waitedGem.turn.id, {
      reasoning: '思考中',
      text: 'Gemini 流式回复完成',
      thought_signature: 'sig_gem_01',
    });
    const gemSse = await (await gemPromise).text();
    assert.match(gemSse, /"thought":true/);
    assert.match(gemSse, /"finishReason":"STOP"/);
    const gemText = gemSse
      .split(/\r?\n/)
      .filter(l => l.startsWith('data: '))
      .flatMap(l => JSON.parse(l.slice(6)).candidates?.[0]?.content?.parts || [])
      .filter(p => !p.thought && typeof p.text === 'string')
      .map(p => p.text)
      .join('');
    assert.equal(gemText, 'Gemini 流式回复完成');

    // 1d. Chat Completions + Anthropic Messages + 故障注入（HTML 502 网关页）
    await client.setMode({
      mode: 'script',
      replace_script: true,
      script: [
        { text: 'Chat 回复成功', reasoning: '先想一下' },
        { text: 'Anthropic 回复成功' },
        { fault: { status: 502, html: '<html><body>502 Bad Gateway</body></html>' } },
      ],
    });
    const chatRes = await (await fetch(`${state.origin}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'external-eyra-chat', stream: false, messages: [{ role: 'user', content: 'hi' }] }),
    })).json();
    assert.equal(chatRes.choices[0].message.content, 'Chat 回复成功');
    assert.equal(chatRes.choices[0].message.reasoning_content, '先想一下');

    const claudeSse = await (await fetch(`${state.origin}/v1/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'external-eyra-claude', stream: true, messages: [{ role: 'user', content: 'hi' }] }),
    })).text();
    assert.match(claudeSse, /event: message_start/);
    assert.match(claudeSse, /event: message_stop/);
    const claudeText = claudeSse
      .split(/\r?\n/)
      .filter(l => l.startsWith('data: '))
      .map(l => JSON.parse(l.slice(6)))
      .filter(e => e.type === 'content_block_delta' && e.delta?.type === 'text_delta')
      .map(e => e.delta.text)
      .join('');
    assert.equal(claudeText, 'Anthropic 回复成功');

    const faultRes = await fetch(`${state.origin}/v1/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'external-eyra-gpt', stream: true, input: [{ role: 'user', content: 'chaos' }] }),
    });
    assert.equal(faultRes.status, 502);
    assert.match(await faultRes.text(), /502 Bad Gateway/);

    // 1e. 透明代理模式（Proxy Wire-Tap）
    const mockUpstream = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: 'up-1', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: '来自上游' }, finish_reason: 'stop' }] }));
    });
    await new Promise(r => mockUpstream.listen(0, '127.0.0.1', r));
    try {
      await client.setMode({ mode: 'proxy', upstream: `http://127.0.0.1:${mockUpstream.address().port}/v1` });
      const proxied = await (await fetch(`${state.origin}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'upstream-test', messages: [{ role: 'user', content: 'ping' }] }),
      })).json();
      assert.equal(proxied.choices[0].message.content, '来自上游');
    } finally {
      mockUpstream.close();
    }

    const auditRes = await client.audit();
    assert.equal(auditRes.ok, true);
    assert.equal(auditRes.audit.totalTurns, 7);
    assert.equal(auditRes.audit.crossTurnCacheChecks, 2);
    assert.equal(auditRes.audit.crossTurnCacheStable, 1);
  } finally {
    await gw.stop();
  }
});

test('2. 在线壳子只读探测与日常资料写入安全护栏', async () => {
  assert.equal(isReadOnlyRpc('workspace.snapshot', {}), true);
  assert.equal(isReadOnlyRpc('settings', { action: 'pool', op: 'view' }), true);
  assert.equal(isReadOnlyRpc('workspace.send', { message: 'x' }), false);

  const report = await inspectShell();
  assert.equal(report.schema, 'aieyra.shell-inspection/1');
  assert.equal(report.isLiveResearchProfile, true);
  // 只要本机运行着 Aieyra OS，就能直接读到 Core 与桌面信息
  if (report.core.online) {
    assert.ok(report.core.actions.includes('matrix.send'));
    assert.ok(report.snapshot && !report.snapshot.error);
  }
});

test('3. 真实隔离 Aieyra OS.exe 沙箱：外部 Agent 通过 API 直接扮演 Eyra（四协议全覆盖 + GPT/Gemini 真实工具循环 + 缓存前缀实测）', { timeout: 120_000 }, async () => {
  const sandbox = await launchIsolatedShell({
    gatewayOptions: { mode: 'interactive' },
    protocols: ['responses', 'google_generate', 'chat_completions', 'anthropic_messages'],
    activateProtocol: 'responses',
    stream: true,
    timeoutSeconds: 180,
  });

  try {
    const client = new BrainGatewayClient(sandbox.gatewayState);
    assert.ok(sandbox.coreInfo.sessionId);

    const waitCompletedReply = async needle => {
      for (let i = 0; i < 60; i++) {
        const snap = await sandbox.core.snapshot({});
        if ((snap?.messages || []).some(m => m.from === 'matrix' && m.state === 'completed' && String(m.text || '').includes(needle))) {
          return snap;
        }
        await new Promise(r => setTimeout(r, 200));
      }
      throw new Error(`Core snapshot 未落盘预期回复: ${needle}`);
    };

    // 阶段 A：GPT Responses 流式协议 + 真实工具调用闭环 + 跨轮缓存前缀稳定性实测
    await sandbox.core.send('请帮我确认当前工作区目录里有什么，简短回答即可。', {
      requestId: 'ext-e2e-responses-1',
    });

    const turn1 = await client.waitTurn({ timeoutMs: 25_000, protocol: 'responses' });
    assert.equal(turn1.timeout, false, '应收到来自真实 Aieyra OS Core 的 Responses 请求');
    assert.equal(turn1.turn.parsed.protocol, 'responses');
    assert.equal(turn1.turn.parsed.stream, true);
    assert.ok(turn1.turn.parsed.toolCount > 0, '真实 Eyra 请求应携带工具声明');
    assert.equal(turn1.turn.audit.checks.headersClean, true, 'Responses 请求头不应包含伪造指纹');
    assert.equal(turn1.turn.audit.checks.toolsSortedDeterministically, true, '工具列表应保持确定性排序');

    const pickTool = names =>
      names.includes('glob_files')
        ? { name: 'glob_files', arguments: { pattern: '*' } }
        : names.includes('dynamic_prompt')
          ? { name: 'dynamic_prompt', arguments: { action: 'list' } }
          : null;

    const respTool = pickTool(turn1.turn.parsed.toolNames);
    assert.ok(respTool, 'Eyra 应具备可供闭环验证的只读工具');
    await client.replyTurn(turn1.turn.id, {
      reasoning: '先通过真实工具核对一下工作区状态。',
      tool_calls: [{ id: 'call_e2e_resp_1', ...respTool }],
    });

    const turn2 = await client.waitTurn({ timeoutMs: 25_000, protocol: 'responses' });
    assert.equal(turn2.timeout, false, 'Core 执行工具后应自动进入第二轮 Responses 请求');
    assert.ok(turn2.turn.parsed.lastToolResult, '第二轮请求应包含第一轮工具回执');
    assert.equal(turn2.turn.audit.checks.toolSchemaStable, true, '跨轮工具 Schema 必须稳定');
    assert.equal(turn2.turn.audit.checks.systemPrefixStable, true, '跨轮 Instructions 前缀必须稳定');

    await client.replyTurn(turn2.turn.id, {
      text: '【外部接入者代演 Eyra · Responses】已完成真实工具调用闭环与缓存前缀核验。',
    });
    await waitCompletedReply('外部接入者代演 Eyra · Responses');

    // 阶段 B：热切至 Gemini google_generate 流式协议 + 真实工具调用闭环 + thoughtSignature 回传检查
    await sandbox.switchProtocol('google_generate');
    await sandbox.core.send('现在请用 Gemini 通道再执行一次只读检查并确认。', {
      requestId: 'ext-e2e-gemini-1',
    });

    const gemTurn1 = await client.waitTurn({ timeoutMs: 20_000, protocol: 'google_generate' });
    assert.equal(gemTurn1.timeout, false, '应收到来自真实 Aieyra OS Core 的 Gemini streamGenerateContent 请求');
    assert.equal(gemTurn1.turn.parsed.stream, true);
    assert.equal(gemTurn1.turn.audit.checks.headersClean, true, 'Gemini 请求头应清洁');
    assert.equal(gemTurn1.turn.audit.checks.schemaClean, true, 'Gemini functionDeclarations 不应泄漏 additionalProperties');

    const gemTool = pickTool(gemTurn1.turn.parsed.toolNames);
    assert.ok(gemTool, 'Gemini 通道应携带只读工具声明');
    await client.replyTurn(gemTurn1.turn.id, {
      reasoning: '在 Gemini 原生协议下触发一次真实工具调用。',
      thought_signature: 'sig_e2e_gemini_tool_01',
      tool_calls: [{ id: 'call_e2e_gem_1', ...gemTool, thought_signature: 'sig_e2e_gemini_tool_01' }],
    });

    const gemTurn2 = await client.waitTurn({ timeoutMs: 20_000, protocol: 'google_generate' });
    assert.equal(gemTurn2.timeout, false, 'Gemini 工具执行完成后应回传第二轮 streamGenerateContent');
    assert.ok(gemTurn2.turn.parsed.lastToolResult, 'Gemini 第二轮应包含 functionResponse 回执');
    assert.equal(gemTurn2.turn.audit.checks.toolSchemaStable, true, 'Gemini 跨轮工具 Schema 必须稳定');
    assert.equal(gemTurn2.turn.audit.checks.systemPrefixStable, true, 'Gemini 跨轮 systemInstruction 前缀必须稳定');
    // 记录 Gemini thoughtSignature 是否在第二轮历史中被 Core 保留回传（供与 Eyra 首页开发对齐）
    const thoughtSigPreserved = (gemTurn2.turn.parsed.messages || []).some(m => (m.thoughtSignatureCount || 0) > 0);

    await client.replyTurn(gemTurn2.turn.id, {
      reasoning: '确认 Gemini 通道工具闭环正常。',
      text: '【外部接入者代演 Eyra · Gemini】原生流式协议与工具调用双向对接成功。',
      usage: { prompt_tokens: 1800, cached_tokens: 1200, completion_tokens: 42 },
    });
    await waitCompletedReply('外部接入者代演 Eyra · Gemini');

    // 阶段 C：热切至 Chat Completions 流式协议
    await sandbox.switchProtocol('chat_completions');
    await sandbox.core.send('请用 Chat Completions 通道回复一句确认。', {
      requestId: 'ext-e2e-chat-1',
    });
    const chatTurn = await client.waitTurn({ timeoutMs: 20_000, protocol: 'chat_completions' });
    assert.equal(chatTurn.timeout, false, '应收到 Chat Completions 流式请求');
    await client.replyTurn(chatTurn.turn.id, {
      reasoning: '确认 Chat Completions 协议。',
      text: '【外部接入者代演 Eyra · Chat】流式协议双向对接成功。',
    });
    await waitCompletedReply('外部接入者代演 Eyra · Chat');

    // 阶段 D：热切至 Anthropic Messages 流式协议
    await sandbox.switchProtocol('anthropic_messages');
    await sandbox.core.send('请用 Anthropic Messages 通道回复一句确认。', {
      requestId: 'ext-e2e-claude-1',
    });
    const claudeTurn = await client.waitTurn({ timeoutMs: 20_000, protocol: 'anthropic_messages' });
    assert.equal(claudeTurn.timeout, false, '应收到 Anthropic Messages 流式请求');
    await client.replyTurn(claudeTurn.turn.id, {
      reasoning: '确认 Anthropic Messages 协议。',
      text: '【外部接入者代演 Eyra · Anthropic】流式协议双向对接成功。',
    });
    await waitCompletedReply('外部接入者代演 Eyra · Anthropic');

    const finalAudit = await client.audit();
    console.log('E2E 4-PROTOCOL REAL SANDBOX AUDIT:', JSON.stringify({
      ...finalAudit.audit,
      geminiThoughtSignaturePreserved: thoughtSigPreserved,
    }, null, 2));
    assert.equal(finalAudit.audit.allPassed, true);
    assert.equal(finalAudit.audit.totalTurns, 6);
  } finally {
    await sandbox.close();
  }
});
