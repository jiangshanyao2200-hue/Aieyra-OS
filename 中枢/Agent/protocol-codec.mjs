// 中枢 Agent / 外部接入者四协议编解码与协议/缓存审计器
// 支持 chat_completions、responses、google_generate、anthropic_messages 的真实线级解析、
// 跨轮 Prompt Cache 前缀稳定性核验、请求头清洁度审计与双向代演响应编码（含 SSE 流式与故障注入）。

import { createHash, randomUUID } from 'node:crypto';

export const PROTOCOLS = Object.freeze([
  'chat_completions',
  'responses',
  'google_generate',
  'anthropic_messages',
]);

const SENSITIVE_HEADERS = new Set([
  'authorization',
  'x-api-key',
  'x-goog-api-key',
  'x-auth-token',
  'x-access-token',
  'x-session-token',
  'api-key',
  'openai-api-key',
  'anthropic-api-key',
  'proxy-authorization',
  'cookie',
  'set-cookie',
]);

// 检测过时的伪造/指纹头（对齐“不再伪造请求”红线）
const SPOOFED_HEADER_RULES = [
  {
    header: 'originator',
    check: value => /codex|claude|cursor/i.test(String(value || '')),
    issue: 'spoofed_originator_header',
    detail: '检测到疑似伪装其他客户端的 originator 请求头',
  },
  {
    header: 'user-agent',
    check: value => /codex_cli_rs|codex-tui|opencode|claude-cli/i.test(String(value || '')),
    issue: 'spoofed_user_agent_header',
    detail: '检测到疑似伪装第三方 CLI 指纹的 User-Agent 请求头',
  },
];

export function sha256(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? null);
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

const SENSITIVE_QUERY_PARAM = /^(?:key|api[_-]?key|x-(?:goog-)?api-key|token|access[_-]?token|refresh[_-]?token|id[_-]?token|secret|client[_-]?secret|password|auth)$/i;

const SENSITIVE_HEADER_PATTERN = /(?:^|[-_])(?:auth|authorization|api[-_]?key|key|secret|token|cookie|password|passwd|credential)(?:$|[-_])/i;

export function sanitizeUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl, 'http://127.0.0.1');
    for (const key of new Set(parsed.searchParams.keys())) {
      if (SENSITIVE_QUERY_PARAM.test(key)) {
        parsed.searchParams.set(key, '[REDACTED]');
      }
    }
    return parsed.pathname + (parsed.search ? parsed.search : '');
  } catch {
    return String(rawUrl || '')
      .replace(/([a-z][a-z0-9+.-]*:\/\/)([^/@\s]+)@/gi, '$1[REDACTED]@')
      .replace(
        /([?&](?:key|api[_-]?key|x-(?:goog-)?api-key|token|access[_-]?token|refresh[_-]?token|id[_-]?token|secret|client[_-]?secret|password|auth)=)[^&#]*/gi,
        '$1[REDACTED]'
      );
  }
}

export function sanitizeHeaders(headers = {}) {
  const out = {};
  for (const [rawKey, rawVal] of Object.entries(headers || {})) {
    const key = rawKey.toLowerCase();
    const val = Array.isArray(rawVal) ? rawVal.join(', ') : String(rawVal ?? '');
    if (SENSITIVE_HEADERS.has(key) || SENSITIVE_HEADER_PATTERN.test(key)) {
      out[key] = val ? `[REDACTED:${val.length}]` : '';
    } else {
      out[key] = val;
    }
  }
  return out;
}

export function detectRoute(method, rawUrl) {
  const clean = sanitizeUrl(rawUrl);
  const [pathname, queryStr = ''] = clean.split('?');
  const params = new URLSearchParams(queryStr);

  if (method === 'GET' && /^\/(?:v1\/)?models\/?$/i.test(pathname)) {
    return { kind: 'models_list', protocol: null, model: null, stream: false };
  }
  if (method === 'POST' && /^\/(?:v1\/)?chat\/completions\/?$/i.test(pathname)) {
    return { kind: 'model_turn', protocol: 'chat_completions', model: null, stream: null };
  }
  if (method === 'POST' && /^\/(?:v1\/)?responses\/?$/i.test(pathname)) {
    return { kind: 'model_turn', protocol: 'responses', model: null, stream: null };
  }
  if (method === 'POST' && /^\/(?:v1\/|anthropic\/v1\/)?messages\/?$/i.test(pathname)) {
    return { kind: 'model_turn', protocol: 'anthropic_messages', model: null, stream: null };
  }
  const googleMatch = /^\/(?:v1beta|v1)\/models\/([^/:]+):(generateContent|streamGenerateContent)\/?$/i.exec(pathname);
  if (method === 'POST' && googleMatch) {
    const action = googleMatch[2];
    let decodedModel = googleMatch[1];
    try {
      decodedModel = decodeURIComponent(googleMatch[1]);
    } catch {
      decodedModel = googleMatch[1];
    }
    return {
      kind: 'model_turn',
      protocol: 'google_generate',
      model: decodedModel,
      stream: action.toLowerCase() === 'streamgeneratecontent' || params.get('alt') === 'sse',
    };
  }
  return { kind: 'unknown', protocol: null, model: null, stream: false };
}

function textFromParts(parts) {
  if (typeof parts === 'string') return parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map(p => {
      if (typeof p === 'string') return p;
      if (!p || typeof p !== 'object') return '';
      if (typeof p.text === 'string') return p.text;
      if (typeof p.thinking === 'string') return p.thinking;
      if (typeof p.input_text === 'string') return p.input_text;
      return '';
    })
    .filter(Boolean)
    .join('\n');
}

// Google and Anthropic coalesce adjacent user turns into separate text parts.
// Keep those boundaries private. Searching the joined text for a delimiter
// would also excise a runtime example quoted inside the user's own message.
const nativeTextParts = new WeakMap();
function nativeMessage(message, parts) {
  if (message.role === 'user' && parts.length > 1) nativeTextParts.set(message, parts);
  return message;
}

function extractAieyraSections(messages) {
  const sections = [];
  for (let index = 0; index < messages.length; index++) {
    const text = messages[index]?.text || '';
    const match = /^\[Aieyra runtime context\]\nsection:\s*([\w.-]+)\n([\s\S]*)$/.exec(text);
    if (match) {
      let parsed = null;
      try {
        parsed = JSON.parse(match[2]);
      } catch {
        parsed = null;
      }
      sections.push({
        index,
        role: messages[index].role,
        name: match[1],
        version: parsed?.version ?? null,
        summary: parsed ? Object.keys(parsed).slice(0, 12) : null,
      });
    }
  }
  return sections;
}

function findSchemaKey(obj, targetKey, trail = '$', hits = [], depth = 0, seen = new WeakSet()) {
  if (!obj || typeof obj !== 'object' || depth > 32 || seen.has(obj)) return hits;
  seen.add(obj);
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => findSchemaKey(item, targetKey, `${trail}[${idx}]`, hits, depth + 1, seen));
    return hits;
  }
  for (const [k, v] of Object.entries(obj)) {
    const next = `${trail}.${k}`;
    if (k === targetKey) hits.push(next);
    if (v && typeof v === 'object') findSchemaKey(v, targetKey, next, hits, depth + 1, seen);
  }
  return hits;
}

export function parseWireRequest({ method, url, headers = {}, body: rawBody = {} } = {}) {
  const body = rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody) ? rawBody : {};
  const route = detectRoute(method, url);
  const protocol = route.protocol || 'unknown';
  const sanitizedHeaders = sanitizeHeaders(headers);
  const model = body?.model || route.model || 'unknown';
  const stream = route.stream !== null ? route.stream : Boolean(body?.stream);

  const systemParts = [];
  const messages = [];
  const tools = [];
  const cacheHints = {};
  const reasoningConfig = {};
  let toolChoice = body?.tool_choice ?? null;

  if (protocol === 'chat_completions') {
    for (const msg of Array.isArray(body.messages) ? body.messages : []) {
      const text = textFromParts(msg?.content);
      if (msg?.role === 'system' || msg?.role === 'developer') {
        systemParts.push(text);
      }
      messages.push({
        role: msg?.role || 'unknown',
        text,
        reasoning: msg?.reasoning_content || '',
        tool_call_id: msg?.tool_call_id || null,
        name: msg?.name || null,
        tool_calls: Array.isArray(msg?.tool_calls)
          ? msg.tool_calls.map(tc => ({
              id: tc?.id || '',
              name: tc?.function?.name || '',
              arguments: tc?.function?.arguments || '',
            }))
          : [],
      });
    }
    for (const t of Array.isArray(body.tools) ? body.tools : []) {
      tools.push({
        type: t?.type || 'function',
        name: t?.function?.name || t?.name || '',
        description: t?.function?.description || '',
        parameters: t?.function?.parameters || null,
      });
    }
    cacheHints.prompt_cache_key = body?.prompt_cache_key ?? null;
    cacheHints.stream_include_usage = Boolean(body?.stream_options?.include_usage);
    if (body?.reasoning_effort) reasoningConfig.effort = body.reasoning_effort;
    if (body?.thinking) reasoningConfig.thinking = body.thinking;
  } else if (protocol === 'responses') {
    if (typeof body.instructions === 'string' && body.instructions.trim()) {
      systemParts.push(body.instructions);
    }
    const inputList = Array.isArray(body.input)
      ? body.input
      : typeof body.input === 'string'
        ? [{ role: 'user', content: body.input }]
        : [];
    for (const item of inputList) {
      if (!item || typeof item !== 'object') continue;
      if (item.type === 'function_call') {
        messages.push({
          role: 'assistant',
          text: '',
          tool_calls: [{ id: item.call_id || item.id || '', name: item.name || '', arguments: item.arguments || '' }],
        });
      } else if (item.type === 'custom_tool_call') {
        messages.push({
          role: 'assistant',
          text: '',
          tool_calls: [{ id: item.call_id || item.id || '', name: item.name || '', arguments: item.input || '' }],
        });
      } else if (item.type === 'function_call_output' || item.type === 'custom_tool_call_output') {
        messages.push({
          role: 'tool',
          text: typeof item.output === 'string' ? item.output : JSON.stringify(item.output ?? ''),
          tool_call_id: item.call_id || null,
          tool_calls: [],
        });
      } else if (item.type === 'reasoning') {
        messages.push({
          role: 'assistant',
          text: '',
          reasoning: textFromParts(item.summary || item.content),
          encrypted_content: Boolean(item.encrypted_content),
          tool_calls: [],
        });
      } else {
        const text = textFromParts(item.content);
        if (item.role === 'system' || item.role === 'developer') {
          systemParts.push(text);
        }
        messages.push({
          role: item.role || item.type || 'unknown',
          text,
          tool_calls: [],
        });
      }
    }
    for (const t of Array.isArray(body.tools) ? body.tools : []) {
      tools.push({
        type: t?.type || 'function',
        name: t?.name || t?.function?.name || '',
        description: t?.description || t?.function?.description || '',
        parameters: t?.parameters || t?.function?.parameters || null,
      });
    }
    cacheHints.prompt_cache_key = body?.prompt_cache_key ?? null;
    cacheHints.prompt_cache_retention = body?.prompt_cache_retention ?? null;
    cacheHints.previous_response_id = body?.previous_response_id ?? null;
    cacheHints.store = body?.store ?? null;
    cacheHints.include = body?.include ?? null;
    if (body?.reasoning) Object.assign(reasoningConfig, body.reasoning);
  } else if (protocol === 'google_generate') {
    const sysParts = body?.systemInstruction?.parts || body?.system_instruction?.parts || [];
    const sysText = textFromParts(sysParts);
    if (sysText) systemParts.push(sysText);
    for (const turn of Array.isArray(body.contents) ? body.contents : []) {
      const role = turn?.role === 'model' ? 'assistant' : turn?.role || 'user';
      const parts = Array.isArray(turn?.parts) ? turn.parts : [];
      const textChunks = [];
      const reasoningChunks = [];
      const toolCalls = [];
      const toolResponses = [];
      let thoughtSignatureCount = 0;
      for (const p of parts) {
        if (!p || typeof p !== 'object') continue;
        if (p.thoughtSignature) thoughtSignatureCount++;
        if (typeof p.text === 'string') {
          if (p.thought === true) reasoningChunks.push(p.text);
          else textChunks.push(p.text);
        } else if (p.functionCall) {
          toolCalls.push({
            id: p.functionCall.id || '',
            name: p.functionCall.name || '',
            arguments: JSON.stringify(p.functionCall.args ?? {}),
            hasThoughtSignature: Boolean(p.thoughtSignature),
          });
        } else if (p.functionResponse) {
          toolResponses.push({
            id: p.functionResponse.id || null,
            name: p.functionResponse.name || null,
            output: p.functionResponse.response?.output ?? JSON.stringify(p.functionResponse.response ?? {}),
          });
        }
      }
      for (const tr of toolResponses) {
        messages.push({
          role: 'tool',
          name: tr.name,
          tool_call_id: tr.id,
          text: typeof tr.output === 'string' ? tr.output : JSON.stringify(tr.output),
          tool_calls: [],
        });
      }
      if (toolResponses.length === 0 || textChunks.length > 0 || toolCalls.length > 0 || reasoningChunks.length > 0) {
        messages.push(nativeMessage({
          role,
          text: textChunks.join('\n'),
          reasoning: reasoningChunks.join('\n'),
          tool_calls: toolCalls,
          thoughtSignatureCount,
        }, textChunks));
      }
    }
    for (const tGroup of Array.isArray(body.tools) ? body.tools : []) {
      const rawDecls = tGroup?.functionDeclarations || tGroup?.function_declarations;
      const decls = Array.isArray(rawDecls) ? rawDecls : [];
      for (const fn of decls) {
        tools.push({
          type: 'function',
          name: fn?.name || '',
          description: fn?.description || '',
          parameters: fn?.parameters || fn?.parametersJsonSchema || null,
        });
      }
    }
    toolChoice = body?.toolConfig?.functionCallingConfig ?? null;
    cacheHints.cachedContent = body?.cachedContent ?? null;
    if (body?.generationConfig?.thinkingConfig) {
      Object.assign(reasoningConfig, body.generationConfig.thinkingConfig);
    }
  } else if (protocol === 'anthropic_messages') {
    if (typeof body.system === 'string') {
      systemParts.push(body.system);
    } else if (Array.isArray(body.system)) {
      systemParts.push(textFromParts(body.system));
      cacheHints.system_cache_control = body.system.filter(b => b?.cache_control).length;
    }
    for (const msg of Array.isArray(body.messages) ? body.messages : []) {
      const blocks = Array.isArray(msg?.content) ? msg.content : [{ type: 'text', text: String(msg?.content ?? '') }];
      const textChunks = [];
      const reasoningChunks = [];
      const toolCalls = [];
      const toolResults = [];
      for (const b of blocks) {
        if (b?.type === 'text') textChunks.push(b.text || '');
        else if (b?.type === 'thinking') reasoningChunks.push(b.thinking || '');
        else if (b?.type === 'tool_use') {
          toolCalls.push({
            id: b.id || '',
            name: b.name || '',
            arguments: JSON.stringify(b.input ?? {}),
          });
        } else if (b?.type === 'tool_result') {
          toolResults.push({
            id: b.tool_use_id || null,
            text: textFromParts(b.content),
          });
        }
      }
      for (const tr of toolResults) {
        messages.push({ role: 'tool', tool_call_id: tr.id, text: tr.text, tool_calls: [] });
      }
      if (toolResults.length === 0 || textChunks.length > 0 || toolCalls.length > 0 || reasoningChunks.length > 0) {
        messages.push(nativeMessage({
          role: msg?.role || 'user',
          text: textChunks.join('\n'),
          reasoning: reasoningChunks.join('\n'),
          tool_calls: toolCalls,
        }, textChunks));
      }
    }
    const anthTools = Array.isArray(body.tools) ? body.tools : [];
    for (const t of anthTools) {
      tools.push({
        type: t?.type || 'function',
        name: t?.name || '',
        description: t?.description || '',
        parameters: t?.input_schema || null,
      });
    }
    cacheHints.tool_cache_control = anthTools.filter(t => t?.cache_control).length;
    if (body?.thinking) Object.assign(reasoningConfig, body.thinking);
  }

  // 构建用于缓存前缀稳定性比对的规范化文本片段
  const systemText = systemParts.join('\n\n');
  const toolNames = tools.map(t => t.name);
  const stableToolSchemaDigest = sha256(tools);
  const stableSystemDigest = sha256(systemText);
  const canonicalPrefixString = JSON.stringify({
    protocol,
    model,
    system: systemText,
    tools,
    messages: messages.map(m => ({ role: m.role, text: m.text, tool_calls: m.tool_calls, tool_call_id: m.tool_call_id })),
  });
  const estimatedPromptTokens = Math.max(16, Math.ceil(canonicalPrefixString.length / 3.6));

  return {
    protocol,
    model,
    stream,
    url: sanitizeUrl(url),
    method,
    headers: sanitizedHeaders,
    systemLength: systemText.length,
    systemDigest: stableSystemDigest,
    systemPreview: systemText.slice(0, 400),
    messageCount: messages.length,
    messages,
    lastUserMessage: [...messages].reverse().find(m => m.role === 'user')?.text ?? null,
    lastToolResult: [...messages].reverse().find(m => m.role === 'tool') ?? null,
    toolCount: tools.length,
    toolNames,
    toolSchemaDigest: stableToolSchemaDigest,
    toolChoice,
    cacheHints,
    reasoningConfig,
    aieyraSections: extractAieyraSections(messages),
    estimatedPromptTokens,
    _prefixBlob: canonicalPrefixString,
    _rawTools: tools,
  };
}

function commonPrefixLength(a, b) {
  const max = Math.min(a.length, b.length);
  let i = 0;
  while (i < max && a.charCodeAt(i) === b.charCodeAt(i)) i++;
  return i;
}

// Only these two request-time observations may move past a tool exchange.
// Core emits each one as a complete labelled JSON object, never a substring
// of a public text part. Undefined means no exception, null a pure observation.
function stableRuntimePrefix(message) {
  if (message?.role !== 'user' || message.tool_calls?.length || message.tool_call_id ||
      message.reasoning || message.thoughtSignatureCount) return undefined;
  const parts = nativeTextParts.get(message) || [message.text];
  let end = parts.length;
  // The request builder emits at most one observation per name, in this
  // order. An earlier copy remains immutable even if it looks identical.
  let seen = '';
  while (end) {
    const match = /^\[Aieyra runtime context\]\nsection: (aieyra_situation|aieyra_dynamic_prompt)\n(\{[^\r\n]*\})$/.exec(parts[end - 1]);
    if (!match || (message.name && message.name !== match[1])) break;
    if (seen && (seen === match[1] || seen === 'aieyra_dynamic_prompt')) break;
    try { JSON.parse(match[2]); } catch { break; }
    seen = match[1];
    end--;
  }
  if (end === parts.length) return undefined;
  return end ? parts.slice(0, end).join('\n') : null;
}

function sameEnvelope(a, b) {
  return b && a.role === b.role && a.name === b.name && a.tool_call_id === b.tool_call_id &&
    a.reasoning === b.reasoning && a.encrypted_content === b.encrypted_content &&
    a.thoughtSignatureCount === b.thoughtSignatureCount &&
    JSON.stringify(a.tool_calls) === JSON.stringify(b.tool_calls);
}

// At a new user turn, Core replaces the last request's transient situation
// with the completed answer. The local gateway must have sent that exact
// response. A role pair alone, a pasted observation or an extra call is not proof.
function startsNextTask(previous, current, index) {
  if (!previous.finalDigest || previous.protocol !== 'responses' || current.protocol !== previous.protocol ||
      previous.model !== current.model || !index) return false;
  const answer = current.messages[index], input = current.messages[index + 1];
  const plain = message => message?.text?.trim() && !message.name && !message.tool_calls?.length &&
    !message.tool_call_id && !message.reasoning && !message.thoughtSignatureCount &&
    !/^\[(?:Aieyra runtime context|Progress observation)\]/.test(message.text);
  return answer?.role === 'assistant' && plain(answer) && sha256(answer.text) === previous.finalDigest &&
    input?.role === 'user' && plain(input);
}

// A Responses reply can contain a progress sentence, then a tool call.
// Correlate the exact emitted triplet before permitting a dynamic tail to
// move. The usual raw shared prefix calculation remains independent.
export function announcedCallDigest(text,call){
  if(!text?.trim()||!call?.id||!call.name||typeof call.arguments!=='string')return null;
  return sha256([text,call.id,call.name,call.arguments]);
}

function startsAnnouncedCall(previous,current,i){
  if(!previous.announcedCall||previous.protocol!=='responses'||current.protocol!=='responses'||!i)return false;
  const [line,action,receipt]=current.messages.slice(i,i+3);
  if(line?.role!=='assistant'||line.tool_calls?.length||line.reasoning||line.name||line.tool_call_id||
     action?.role!=='assistant'||action.text||action.tool_calls?.length!==1||receipt?.role!=='tool')return false;
  const call=action.tool_calls[0];
  return receipt.tool_call_id===call.id&&announcedCallDigest(line.text,call)===previous.announcedCall;
}

function startsToolExchange(messages, index) {
  const call = messages[index], result = messages[index + 1];
  return call?.role === 'assistant' && !call.text && result?.role === 'tool' &&
    call.tool_calls?.some(tool => (tool.id || null) === (result.tool_call_id || null) &&
      (!result.name || tool.name === result.name));
}

export function auditWireRequest(parsed, rawBody, previousTurn = null) {
  const issues = [];
  const checks = {
    headersClean: true,
    toolsSortedDeterministically: true,
    schemaClean: true,
    toolPairingValid: true,
    systemPrefixStable: previousTurn ? null : true,
    toolSchemaStable: previousTurn ? null : true,
    historyPrefixStable: previousTurn ? null : true,
  };

  // 1. 请求头清洁度核查（无指纹伪造）
  for (const rule of SPOOFED_HEADER_RULES) {
    const val = parsed.headers[rule.header];
    if (val && rule.check(val)) {
      checks.headersClean = false;
      issues.push({ severity: 'high', code: rule.issue, header: rule.header, detail: rule.detail });
    }
  }

  if (Object.keys(parsed.headers).some(key => /^x-codex-/i.test(key))) {
    checks.headersClean = false;
    issues.push({ severity: 'high', code: 'spoofed_codex_header', header: 'x-codex-*', detail: '检测到第三方客户端专属请求头' });
  }
  if (Object.hasOwn(rawBody || {}, 'client_metadata')) {
    checks.schemaClean = false;
    issues.push({ severity: 'high', code: 'client_metadata_present', detail: '请求出现客户端私有元数据' });
  }

  // 2. 工具声明确定性排序（防止工具顺序抖动破坏 Prompt Cache）
  if (parsed.toolNames.length > 1) {
    const sorted = [...parsed.toolNames].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const sameOrder = parsed.toolNames.every((name, idx) => name === sorted[idx]);
    if (!sameOrder) {
      checks.toolsSortedDeterministically = false;
      issues.push({
        severity: 'medium',
        code: 'tools_not_deterministically_sorted',
        detail: '工具声明未按名称确定性排序，可能导致多轮 Prompt Cache 失效',
      });
    }
  }

  // 3. 协议特定合规核查
  if (parsed.protocol === 'google_generate') {
    const badAdditional = findSchemaKey(rawBody?.tools || [], 'additionalProperties');
    if (badAdditional.length > 0) {
      checks.schemaClean = false;
      issues.push({
        severity: 'high',
        code: 'google_additional_properties_leak',
        paths: badAdditional.slice(0, 10),
        detail: `Gemini functionDeclarations 含 additionalProperties（共 ${badAdditional.length} 处），官方/中转 Gemini 接口可能拒收`,
      });
    }
    const missingFnName = (rawBody?.contents || []).some(turn =>
      (turn?.parts || []).some(p => p?.functionResponse && !p.functionResponse.name)
    );
    if (missingFnName) {
      checks.toolPairingValid = false;
      issues.push({
        severity: 'high',
        code: 'google_function_response_missing_name',
        detail: 'Gemini functionResponse 缺少 name 字段',
      });
    }
  }

  if (parsed.protocol === 'responses') {
    if (rawBody?.store === true) {
      issues.push({
        severity: 'low',
        code: 'responses_store_enabled',
        detail: 'Responses 请求设置了 store=true（请确认是否符合无状态/中转站约定）',
      });
    }
    const declaredIds = new Set();
    for (const m of parsed.messages) {
      for (const tc of m.tool_calls || []) {
        if (tc.id) declaredIds.add(tc.id);
      }
      if (m.role === 'tool' && (!m.tool_call_id || !declaredIds.has(m.tool_call_id))) {
        checks.toolPairingValid = false;
        issues.push({
          severity: 'high',
          code: 'responses_orphan_tool_output',
          call_id: m.tool_call_id || null,
          detail: m.tool_call_id
            ? `function_call_output 的 call_id (${m.tool_call_id}) 未匹配到前文 function_call`
            : 'function_call_output 缺少 call_id',
        });
      }
    }
  }

  if (parsed.protocol === 'chat_completions' || parsed.protocol === 'anthropic_messages') {
    const declaredIds = new Set();
    for (const m of parsed.messages) {
      for (const tc of m.tool_calls || []) {
        if (tc.id) declaredIds.add(tc.id);
      }
      if (m.role === 'tool' && (!m.tool_call_id || !declaredIds.has(m.tool_call_id))) {
        checks.toolPairingValid = false;
        issues.push({
          severity: 'high',
          code: 'orphan_tool_result_id',
          tool_call_id: m.tool_call_id || null,
          detail: m.tool_call_id
            ? `工具回执 ID (${m.tool_call_id}) 未匹配到前文工具调用`
            : '工具回执缺少 tool_call_id / tool_use_id',
        });
      }
    }
  }

  // 4. 跨轮 Prompt Cache 前缀稳定性核验
  let cacheAnalysis = {
    comparedToTurnId: previousTurn?.id ?? null,
    sharedPrefixChars: 0,
    previousBlobChars: previousTurn?._prefixBlob?.length ?? 0,
    currentBlobChars: parsed._prefixBlob.length,
    estimatedCachedTokens: 0,
    firstDivergenceIndex: null,
  };

  if (previousTurn && previousTurn.protocol === parsed.protocol && previousTurn.model === parsed.model) {
    checks.systemPrefixStable = previousTurn.systemDigest === parsed.systemDigest;
    checks.toolSchemaStable = previousTurn.toolSchemaDigest === parsed.toolSchemaDigest;
    if (!checks.systemPrefixStable) {
      issues.push({
        severity: 'high',
        code: 'system_prefix_mutated',
        detail: '跨轮 System/Instructions 前缀发生变化，将导致 Prompt Cache 整段失效',
      });
    }
    if (!checks.toolSchemaStable) {
      issues.push({
        severity: 'high',
        code: 'tool_schema_mutated',
        detail: '跨轮 Tools Schema 摘要发生变化，将导致 Prompt Cache 失效',
      });
    }
    const prevMsgs = previousTurn.messages || [];
    // Earlier observations are already committed history. Only the previous
    // request's contiguous dynamic tail is eligible for a refresh or removal.
    let tail = prevMsgs.length;
    while (tail && stableRuntimePrefix(prevMsgs[tail - 1]) === null) tail--;
    let matchedMessages = 0;
    let firstDiff = null;
    for (let i = 0; i < prevMsgs.length; i++) {
      const a = prevMsgs[i];
      const b = parsed.messages[i];
      const same = sameEnvelope(a, b);
      if (same && a.text === b.text) {
        if (matchedMessages === i) matchedMessages++;
        continue;
      }
      if (same && i === tail - 1) {
        const before = stableRuntimePrefix(a), after = stableRuntimePrefix(b);
        if ((before ?? a.text) === (after ?? b.text)) continue;
      }
      if (i >= tail) {
        if (!b || (same && stableRuntimePrefix(b) === null)) continue;
        // The remainder of the previous request was entirely dynamic.
        if (startsToolExchange(parsed.messages, i)) break;
        if (i === tail && (startsNextTask(previousTurn, parsed, i) ||
            startsAnnouncedCall(previousTurn, parsed, i))) break;
      }
      firstDiff = { index: i, previousRole: a.role, currentRole: b?.role ?? null };
      break;
    }
    checks.historyPrefixStable = checks.systemPrefixStable && checks.toolSchemaStable && firstDiff === null;
    if (firstDiff !== null) {
      issues.push({
        severity: 'medium',
        code: 'history_prefix_diverged',
        at: firstDiff,
        detail: `历史消息前缀在第 ${firstDiff.index} 条出现分叉，可能影响多轮缓存命中`,
      });
    }
    const shared = commonPrefixLength(previousTurn._prefixBlob || '', parsed._prefixBlob || '');
    const estimatedCached = checks.systemPrefixStable && checks.toolSchemaStable
      ? Math.min(parsed.estimatedPromptTokens - 8, Math.max(0, Math.floor(shared / 3.6)))
      : 0;
    cacheAnalysis = {
      comparedToTurnId: previousTurn.id,
      sharedPrefixChars: shared,
      matchedMessages,
      previousMessageCount: prevMsgs.length,
      previousBlobChars: (previousTurn._prefixBlob || '').length,
      currentBlobChars: parsed._prefixBlob.length,
      estimatedCachedTokens: Math.max(0, estimatedCached),
      firstDivergenceIndex: firstDiff?.index ?? null,
    };
  }

  return {
    passed: issues.every(i => i.severity !== 'high'),
    checks,
    issues,
    cache: cacheAnalysis,
  };
}

function splitTextChunks(text, parts = 3) {
  if (!text) return [];
  const count = Math.max(1, Math.min(parts, text.length));
  const step = Math.ceil(text.length / count);
  const out = [];
  for (let i = 0; i < text.length; i += step) {
    out.push(text.slice(i, i + step));
  }
  return out;
}

function normalizeReplySpec(parsed, audit, reply = {}) {
  const id = reply.response_id || `ext_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const text = typeof reply.text === 'string' ? reply.text : '';
  const reasoning = typeof reply.reasoning === 'string' ? reply.reasoning : '';
  const toolCalls = Array.isArray(reply.tool_calls)
    ? reply.tool_calls.map((tc, idx) => {
        const rawArgs = tc.arguments ?? tc.args ?? tc.input ?? {};
        const parsedArgs = typeof rawArgs === 'string' ? (() => { try { return JSON.parse(rawArgs); } catch { return {}; } })() : rawArgs;
        const argsObj = parsedArgs && typeof parsedArgs === 'object' && !Array.isArray(parsedArgs) ? parsedArgs : {};
        const argsStr = typeof rawArgs === 'string' ? rawArgs : JSON.stringify(argsObj);
        return {
          id: tc.id || `call_${id.slice(-8)}_${idx}`,
          name: tc.name || '',
          argsObj,
          argsStr,
          thoughtSignature: tc.thought_signature || reply.thought_signature || null,
          extraContent: tc.extra_content ?? ((tc.thought_signature || reply.thought_signature)
            ? { google: { thought_signature: tc.thought_signature || reply.thought_signature } } : null),
        };
      })
    : [];
  const hasTools = toolCalls.length > 0;
  const finiteNonNegInt = (v, fallback) => {
    if (v === undefined || v === null || v === '') return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
  };
  const promptTokens = finiteNonNegInt(reply.usage?.prompt_tokens, parsed.estimatedPromptTokens);
  const cachedTokens = finiteNonNegInt(reply.usage?.cached_tokens, audit?.cache?.estimatedCachedTokens ?? 0);
  const clampedCached = Math.max(0, Math.min(promptTokens, cachedTokens));
  const fallbackCompletion = Math.max(4, Math.ceil((text.length + reasoning.length + JSON.stringify(toolCalls).length) / 3.5));
  const completionTokens = finiteNonNegInt(reply.usage?.completion_tokens, fallbackCompletion);
  const fallbackReasoning = reasoning ? Math.max(4, Math.ceil(reasoning.length / 3.5)) : 0;
  const reasoningTokens = finiteNonNegInt(reply.usage?.reasoning_tokens, fallbackReasoning);
  const rawChunks = Number(reply.stream_chunks ?? 3);
  const streamChunks = Number.isFinite(rawChunks) ? Math.max(1, Math.min(100, Math.floor(rawChunks))) : 3;
  const rawDelay = Number(reply.delay_ms ?? 0);
  const delayMs = Number.isFinite(rawDelay) ? Math.max(0, Math.min(30_000, rawDelay)) : 0;

  return {
    id,
    model: reply.model || parsed.model,
    text,
    reasoning,
    toolCalls,
    hasTools,
    finishReason: reply.finish_reason || (hasTools ? 'tool_calls' : 'stop'),
    thoughtSignature: reply.thought_signature || null,
    reasoningDetails: Array.isArray(reply.reasoning_details) ? reply.reasoning_details : null,
    encryptedContent: typeof reply.encrypted_content === 'string' ? reply.encrypted_content : '',
    streamChunks,
    delayMs,
    fault: reply.fault || null,
    usage: {
      prompt_tokens: promptTokens,
      cached_tokens: clampedCached,
      miss_tokens: Math.max(0, promptTokens - clampedCached),
      completion_tokens: completionTokens,
      reasoning_tokens: reasoningTokens,
      total_tokens: promptTokens + completionTokens,
    },
  };
}

export async function writeWireResponse(res, parsed, audit, replySpec = {}) {
  const spec = normalizeReplySpec(parsed, audit, replySpec);
  const sleep = ms => (ms > 0 ? new Promise(r => setTimeout(r, ms)) : Promise.resolve());

  // 故障注入模式（用于混沌测试：HTTP 429/500/HTML 网关页/无效 JSON/截断流）
  if (spec.fault) {
    const rawStatus = Number(spec.fault.status ?? 500);
    const status = Number.isFinite(rawStatus) && rawStatus >= 100 && rawStatus <= 599 ? Math.floor(rawStatus) : 500;
    if (parsed.protocol === 'google_generate' && parsed.stream && spec.fault.sse) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end('data: ' + JSON.stringify({ error: { code: status, status: status === 503 ? 'UNAVAILABLE' : 'INTERNAL', message: 'local test fixture' } }) + '\n\n');
      return spec;
    }
    if (spec.fault.html) {
      res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(String(spec.fault.html));
      return spec;
    }
    if (spec.fault.invalid_json) {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end('{invalid-json-from-external-agent-fault');
      return spec;
    }
    if (!spec.fault.truncate_sse) {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(spec.fault.body || { error: { message: spec.fault.message || 'injected_fault', type: 'injected_fault', code: String(status) } }));
      return spec;
    }
  }

  const writeSSE = async (eventName, payload) => {
    if (res.destroyed) return;
    if (eventName) res.write(`event: ${eventName}\n`);
    res.write(`data: ${typeof payload === 'string' ? payload : JSON.stringify(payload)}\n\n`);
    await sleep(spec.delayMs);
  };

  if (parsed.protocol === 'chat_completions') {
    const usage = {
      prompt_tokens: spec.usage.prompt_tokens,
      completion_tokens: spec.usage.completion_tokens,
      total_tokens: spec.usage.total_tokens,
      prompt_cache_hit_tokens: spec.usage.cached_tokens,
      prompt_cache_miss_tokens: spec.usage.miss_tokens,
      prompt_tokens_details: { cached_tokens: spec.usage.cached_tokens },
      ...(spec.usage.reasoning_tokens > 0
        ? { completion_tokens_details: { reasoning_tokens: spec.usage.reasoning_tokens } }
        : {}),
    };
    if (!parsed.stream) {
      const message = {
        role: 'assistant',
        content: spec.text || (spec.hasTools ? null : ''),
        ...(spec.reasoning ? { reasoning_content: spec.reasoning } : {}),
        ...(spec.reasoningDetails ? { reasoning_details: spec.reasoningDetails } : {}),
        ...(spec.hasTools
          ? {
              tool_calls: spec.toolCalls.map(tc => ({
                id: tc.id,
                type: 'function',
                function: { name: tc.name, arguments: tc.argsStr },
                ...(tc.extraContent ? { extra_content: tc.extraContent } : {}),
              })),
            }
          : {}),
      };
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          id: `chatcmpl-${spec.id}`,
          object: 'chat.completion',
          created: Math.floor(Date.now() / 1000),
          model: spec.model,
          choices: [{ index: 0, message, finish_reason: spec.finishReason }],
          usage,
        })
      );
      return spec;
    }

    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
    const base = { id: `chatcmpl-${spec.id}`, object: 'chat.completion.chunk', created: Math.floor(Date.now() / 1000), model: spec.model };
    await writeSSE(null, { ...base, choices: [{ index: 0, delta: { role: 'assistant', ...(spec.reasoningDetails ? { reasoning_details: spec.reasoningDetails } : {}) }, finish_reason: null }] });
    for (const piece of splitTextChunks(spec.reasoning, spec.streamChunks)) {
      await writeSSE(null, { ...base, choices: [{ index: 0, delta: { reasoning_content: piece }, finish_reason: null }] });
      if (spec.fault?.truncate_sse) {
        res.destroy();
        return spec;
      }
    }
    for (const piece of splitTextChunks(spec.text, spec.streamChunks)) {
      await writeSSE(null, { ...base, choices: [{ index: 0, delta: { content: piece }, finish_reason: null }] });
      if (spec.fault?.truncate_sse) {
        res.destroy();
        return spec;
      }
    }
    for (let idx = 0; idx < spec.toolCalls.length; idx++) {
      const tc = spec.toolCalls[idx];
      await writeSSE(null, {
        ...base,
        choices: [{ index: 0, delta: { tool_calls: [{ index: idx, id: tc.id, type: 'function', ...(tc.extraContent ? { extra_content: tc.extraContent } : {}), function: { name: tc.name, arguments: '' } }] }, finish_reason: null }],
      });
      if (spec.fault?.truncate_sse) {
        res.destroy();
        return spec;
      }
      for (const piece of splitTextChunks(tc.argsStr, 2)) {
        await writeSSE(null, {
          ...base,
          choices: [{ index: 0, delta: { tool_calls: [{ index: idx, function: { arguments: piece } }] }, finish_reason: null }],
        });
      }
    }
    if (spec.fault?.truncate_sse) {
      res.destroy();
      return spec;
    }
    await writeSSE(null, { ...base, choices: [{ index: 0, delta: {}, finish_reason: spec.finishReason }] });
    await writeSSE(null, { ...base, choices: [], usage });
    await writeSSE(null, '[DONE]');
    res.end();
    return spec;
  }

  if (parsed.protocol === 'responses') {
    const output = [];
    if (spec.reasoning || spec.encryptedContent) {
      output.push({
        type: 'reasoning',
        id: `rs_${spec.id}`,
        status: 'completed',
        summary: spec.reasoning ? [{ type: 'summary_text', text: spec.reasoning }] : [],
        ...(spec.encryptedContent ? { encrypted_content: spec.encryptedContent } : {}),
      });
    }
    if (spec.text || !spec.hasTools) {
      output.push({
        type: 'message',
        id: `msg_${spec.id}`,
        status: 'completed',
        role: 'assistant',
        content: [{ type: 'output_text', text: spec.text }],
      });
    }
    for (let idx = 0; idx < spec.toolCalls.length; idx++) {
      const tc = spec.toolCalls[idx];
      output.push({
        type: 'function_call',
        id: `fc_${spec.id}_${idx}`,
        status: 'completed',
        call_id: tc.id,
        name: tc.name,
        arguments: tc.argsStr,
      });
    }
    const usage = {
      input_tokens: spec.usage.prompt_tokens,
      output_tokens: spec.usage.completion_tokens,
      total_tokens: spec.usage.total_tokens,
      input_tokens_details: { cached_tokens: spec.usage.cached_tokens },
      ...(spec.usage.reasoning_tokens > 0 ? { output_tokens_details: { reasoning_tokens: spec.usage.reasoning_tokens } } : {}),
    };
    const envelope = {
      id: `resp_${spec.id}`,
      object: 'response',
      status: 'completed',
      model: spec.model,
      output,
      usage,
    };
    if (!parsed.stream) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(envelope));
      return spec;
    }

    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
    let seq = 0;
    const emit = (type, payload) => writeSSE(type, { type, sequence_number: ++seq, ...payload });
    await emit('response.created', { response: { id: envelope.id, object: 'response', status: 'in_progress', model: spec.model, output: [] } });
    for (let outputIndex = 0; outputIndex < output.length; outputIndex++) {
      const item = output[outputIndex];
      if (item.type === 'reasoning') {
        await emit('response.output_item.added', { output_index: outputIndex, item: { type: 'reasoning', id: item.id, status: 'in_progress', summary: [] } });
        for (const piece of splitTextChunks(spec.reasoning, spec.streamChunks)) {
          await emit('response.reasoning_summary_text.delta', { item_id: item.id, output_index: outputIndex, summary_index: 0, delta: piece });
          if (spec.fault?.truncate_sse) {
            res.destroy();
            return spec;
          }
        }
        await emit('response.reasoning_summary_text.done', { item_id: item.id, output_index: outputIndex, summary_index: 0, text: spec.reasoning });
        await emit('response.output_item.done', { output_index: outputIndex, item });
      } else if (item.type === 'message') {
        await emit('response.output_item.added', { output_index: outputIndex, item: { type: 'message', id: item.id, status: 'in_progress', role: 'assistant', content: [] } });
        await emit('response.content_part.added', { item_id: item.id, output_index: outputIndex, content_index: 0, part: { type: 'output_text', text: '' } });
        for (const piece of splitTextChunks(spec.text, spec.streamChunks)) {
          await emit('response.output_text.delta', { item_id: item.id, output_index: outputIndex, content_index: 0, delta: piece });
          if (spec.fault?.truncate_sse) {
            res.destroy();
            return spec;
          }
        }
        await emit('response.output_text.done', { item_id: item.id, output_index: outputIndex, content_index: 0, text: spec.text });
        await emit('response.content_part.done', { item_id: item.id, output_index: outputIndex, content_index: 0, part: { type: 'output_text', text: spec.text } });
        await emit('response.output_item.done', { output_index: outputIndex, item });
      } else if (item.type === 'function_call') {
        await emit('response.output_item.added', {
          output_index: outputIndex,
          item: { type: 'function_call', id: item.id, status: 'in_progress', call_id: item.call_id, name: item.name, arguments: '' },
        });
        if (spec.fault?.truncate_sse) {
          res.destroy();
          return spec;
        }
        for (const piece of splitTextChunks(item.arguments, 2)) {
          await emit('response.function_call_arguments.delta', { item_id: item.id, output_index: outputIndex, call_id: item.call_id, delta: piece });
        }
        await emit('response.function_call_arguments.done', { item_id: item.id, output_index: outputIndex, call_id: item.call_id, arguments: item.arguments });
        await emit('response.output_item.done', { output_index: outputIndex, item });
      }
    }
    if (spec.fault?.truncate_sse) {
      res.destroy();
      return spec;
    }
    await emit('response.completed', { response: envelope });
    res.end();
    return spec;
  }

  if (parsed.protocol === 'google_generate') {
    const parts = [];
    if (spec.reasoning) {
      parts.push({
        thought: true,
        text: spec.reasoning,
        ...(spec.thoughtSignature ? { thoughtSignature: spec.thoughtSignature } : {}),
      });
    }
    if (spec.text) {
      parts.push({ text: spec.text });
    }
    for (const tc of spec.toolCalls) {
      parts.push({
        functionCall: { id: tc.id, name: tc.name, args: tc.argsObj },
        ...(tc.thoughtSignature ? { thoughtSignature: tc.thoughtSignature } : {}),
      });
    }
    if (parts.length === 0) parts.push({ text: '' });

    const usageMetadata = {
      promptTokenCount: spec.usage.prompt_tokens,
      cachedContentTokenCount: spec.usage.cached_tokens,
      candidatesTokenCount: spec.usage.completion_tokens,
      ...(spec.usage.reasoning_tokens > 0 ? { thoughtsTokenCount: spec.usage.reasoning_tokens } : {}),
      totalTokenCount: spec.usage.total_tokens,
    };
    const finishReason = spec.finishReason === 'length' ? 'MAX_TOKENS' : 'STOP';

    if (!parsed.stream) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          responseId: `gem_${spec.id}`,
          modelVersion: spec.model,
          candidates: [{ index: 0, content: { role: 'model', parts }, finishReason }],
          usageMetadata,
        })
      );
      return spec;
    }

    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
    const streamParts = [];
    if (spec.reasoning) {
      const thoughtChunks = splitTextChunks(spec.reasoning, spec.streamChunks);
      thoughtChunks.forEach((piece, idx) => {
        streamParts.push({
          thought: true,
          text: piece,
          ...(idx === thoughtChunks.length - 1 && spec.thoughtSignature ? { thoughtSignature: spec.thoughtSignature } : {}),
        });
      });
    }
    if (spec.text) {
      for (const piece of splitTextChunks(spec.text, spec.streamChunks)) {
        streamParts.push({ text: piece });
      }
    }
    for (const tc of spec.toolCalls) {
      streamParts.push({
        functionCall: { id: tc.id, name: tc.name, args: tc.argsObj },
        ...(tc.thoughtSignature ? { thoughtSignature: tc.thoughtSignature } : {}),
      });
    }
    if (streamParts.length === 0) streamParts.push({ text: '' });

    for (let i = 0; i < streamParts.length; i++) {
      const isLast = i === streamParts.length - 1;
      const emitTerminal = isLast && !spec.fault?.truncate_sse;
      await writeSSE(null, {
        responseId: `gem_${spec.id}`,
        modelVersion: spec.model,
        candidates: [
          {
            index: 0,
            content: { role: 'model', parts: [streamParts[i]] },
            ...(emitTerminal ? { finishReason } : {}),
          },
        ],
        ...(emitTerminal ? { usageMetadata } : {}),
      });
      if (spec.fault?.truncate_sse) {
        res.destroy();
        return spec;
      }
    }
    res.end();
    return spec;
  }

  if (parsed.protocol === 'anthropic_messages') {
    const content = [];
    if (spec.reasoning) {
      content.push({ type: 'thinking', thinking: spec.reasoning, signature: spec.thoughtSignature || `sig_${spec.id}` });
    }
    if (spec.text) {
      content.push({ type: 'text', text: spec.text });
    }
    for (const tc of spec.toolCalls) {
      content.push({ type: 'tool_use', id: tc.id, name: tc.name, input: tc.argsObj });
    }
    const stopReason = spec.hasTools ? 'tool_use' : spec.finishReason === 'length' ? 'max_tokens' : 'end_turn';
    const usage = {
      input_tokens: spec.usage.miss_tokens,
      cache_read_input_tokens: spec.usage.cached_tokens,
      cache_creation_input_tokens: 0,
      output_tokens: spec.usage.completion_tokens,
    };

    if (!parsed.stream) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          id: `msg_${spec.id}`,
          type: 'message',
          role: 'assistant',
          model: spec.model,
          content,
          stop_reason: stopReason,
          usage,
        })
      );
      return spec;
    }

    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
    await writeSSE('message_start', {
      type: 'message_start',
      message: { id: `msg_${spec.id}`, type: 'message', role: 'assistant', model: spec.model, content: [], stop_reason: null, usage: { input_tokens: usage.input_tokens, cache_read_input_tokens: usage.cache_read_input_tokens, output_tokens: 0 } },
    });
    for (let idx = 0; idx < content.length; idx++) {
      const block = content[idx];
      if (block.type === 'thinking') {
        await writeSSE('content_block_start', { type: 'content_block_start', index: idx, content_block: { type: 'thinking', thinking: '' } });
        for (const piece of splitTextChunks(block.thinking, spec.streamChunks)) {
          await writeSSE('content_block_delta', { type: 'content_block_delta', index: idx, delta: { type: 'thinking_delta', thinking: piece } });
          if (spec.fault?.truncate_sse) {
            res.destroy();
            return spec;
          }
        }
        await writeSSE('content_block_delta', { type: 'content_block_delta', index: idx, delta: { type: 'signature_delta', signature: block.signature } });
        await writeSSE('content_block_stop', { type: 'content_block_stop', index: idx });
      } else if (block.type === 'text') {
        await writeSSE('content_block_start', { type: 'content_block_start', index: idx, content_block: { type: 'text', text: '' } });
        for (const piece of splitTextChunks(block.text, spec.streamChunks)) {
          await writeSSE('content_block_delta', { type: 'content_block_delta', index: idx, delta: { type: 'text_delta', text: piece } });
          if (spec.fault?.truncate_sse) {
            res.destroy();
            return spec;
          }
        }
        await writeSSE('content_block_stop', { type: 'content_block_stop', index: idx });
      } else if (block.type === 'tool_use') {
        await writeSSE('content_block_start', { type: 'content_block_start', index: idx, content_block: { type: 'tool_use', id: block.id, name: block.name, input: {} } });
        if (spec.fault?.truncate_sse) {
          res.destroy();
          return spec;
        }
        const inputJson = JSON.stringify(block.input);
        for (const piece of splitTextChunks(inputJson, 2)) {
          await writeSSE('content_block_delta', { type: 'content_block_delta', index: idx, delta: { type: 'input_json_delta', partial_json: piece } });
        }
        await writeSSE('content_block_stop', { type: 'content_block_stop', index: idx });
      }
    }
    if (spec.fault?.truncate_sse) {
      res.destroy();
      return spec;
    }
    await writeSSE('message_delta', { type: 'message_delta', delta: { stop_reason: stopReason }, usage: { output_tokens: usage.output_tokens } });
    await writeSSE('message_stop', { type: 'message_stop' });
    res.end();
    return spec;
  }

  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: { message: `Unsupported protocol: ${parsed.protocol}` } }));
  return spec;
}
