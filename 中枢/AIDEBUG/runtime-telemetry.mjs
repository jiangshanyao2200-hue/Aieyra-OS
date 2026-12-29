// AI-NODE: hub.runtime-telemetry | 中枢模型请求与协议实时遥测聚合（真实 Core 账本 + 隔离网关） | 中枢/AIDEBUG/runtime-telemetry.mjs | center.map
// AI-CHAIN: hub.runtime-telemetry -> desktop.records | 只读聚合真实 Core usage.jsonl 账本，严格分离首字等待、断流取消、失败、重传与实报/估算/未知用量 | center | center.map
// The gateway and Core ledger publish only typed counters, booleans, fixed enums
// and scrubbed host/model tokens. Never forward payloads, URLs, header values,
// secrets, paths, prompts or tool args.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);

export const telemetrySchema = 'aieyra.hub.runtime-telemetry/1';
export const telemetryFile = 'hub-runtime-telemetry.json';
export const coreTelemetrySchema = 'aieyra.hub.core-request-telemetry/1';
export const hostTelemetrySchema = 'aieyra.hub.host-resource-telemetry/1';
export const hostTelemetryFile = 'center/telemetry.json';
export const centerTelemetrySchema = 'aieyra.hub.center-telemetry/1';

const protocols = new Map([
 ['responses', 'GPT Responses'],
 ['google_generate', 'Gemini'],
 ['chat_completions', 'Chat Completions'],
 ['anthropic_messages', 'Anthropic'],
]);
const flags = ['headersClean', 'schemaClean', 'toolPairingValid', 'toolsSortedDeterministically', 'systemPrefixStable', 'toolSchemaStable', 'historyPrefixStable'];
const fields = ['originator', 'user-agent', 'x-codex-*', 'client_metadata', 'additionalProperties', 'system', 'tools', 'history', 'tool_output', 'store'];
const OUTCOMES = new Set(['succeeded', 'retried', 'stream_error', 'cancelled', 'failed', 'unknown']);
const USAGE_STATUSES = new Set(['reported', 'estimated', 'unknown']);
const RETRY_HTTP_STATUSES = new Set([400, 408, 429, 500, 502, 503, 504]);
const SECRET_PATTERN = /(?:sk-[a-z0-9_-]{4,}|bearer\s+|\/\/[^\s@]+@|[a-z]:\\|\\\\)/i;
const MAX_FUTURE_SKEW_MS = 60_000;
const CORE_NODE_IDS = ['core.provider', 'core.usage', 'api.models', 'api.records', 'topbar.usage', 'desktop.records'];

const nonNegInt = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
const nullableInt = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
const nullableHttpStatus = n => Number.isSafeInteger(n) && n >= 100 && n <= 599 ? n : null;

function safeCategory(value) {
 if (typeof value !== 'string') return null;
 return /^[a-z0-9_.-]{1,64}$/.test(value) ? value : null;
}

function safeHost(value) {
 if (typeof value !== 'string') return 'unknown';
 const trimmed = value.trim();
 if (!trimmed || trimmed.length > 256) return 'unknown';
 let candidate = trimmed;
 if (candidate.includes('://')) {
  try {
   candidate = new URL(candidate).hostname;
  } catch {
   return 'unknown';
  }
 }
 if (!candidate || SECRET_PATTERN.test(candidate)) return 'unknown';
 const lower = candidate.toLowerCase();
 return /^[a-z0-9.-]{1,128}$/.test(lower) ? lower : 'unknown';
}

function safeModel(value) {
 if (typeof value !== 'string') return 'unknown';
 const trimmed = value.trim();
 if (!trimmed || trimmed.length > 96 || /\s/.test(trimmed) || SECRET_PATTERN.test(trimmed)) return 'unknown';
 return /^[a-z0-9._:/-]+$/i.test(trimmed) ? trimmed : 'unknown';
}

function percentile(sorted, p) {
 if (!sorted.length) return null;
 const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
 return sorted[idx];
}

function timingMetric(values, total) {
 const sorted = values.slice().sort((a, b) => a - b);
 return {
  samples: sorted.length,
  missing: Math.max(0, total - sorted.length),
  p50: percentile(sorted, 50),
  p95: percentile(sorted, 95),
  max: sorted.length ? sorted[sorted.length - 1] : null,
 };
}

function cleanTiming(timing) {
 if (!timing || typeof timing !== 'object') {
  return {firstByteMs: null, firstEventMs: null, textMs: null, reasoningMs: null, durationMs: null};
 }
 return {
  firstByteMs: nullableInt(timing.firstByteMs ?? timing.first_byte_ms),
  firstEventMs: nullableInt(timing.firstEventMs ?? timing.first_event_ms),
  textMs: nullableInt(timing.textMs ?? timing.text_ms),
  reasoningMs: nullableInt(timing.reasoningMs ?? timing.reasoning_ms),
  durationMs: nullableInt(timing.durationMs ?? timing.duration_ms),
 };
}

function classifyGatewayOutcome(row, status, failed, passed, streamError) {
 if (OUTCOMES.has(row?.outcome)) return row.outcome;
 if (row?.cancelled === true || row?.state === 'client_disconnected') return 'cancelled';
 if (streamError) return 'stream_error';
 if (failed) return 'failed';
 if (passed) return 'succeeded';
 if (row?.completed === true && (status === null || status < 400)) return 'succeeded';
 return 'unknown';
}

const cleanRow = row => {
 if (!protocols.has(row?.protocol) || !nonNegInt(row.seq) || !nonNegInt(row.at)) return null;
 const checks = Object.fromEntries(flags.map(key => [key, typeof row.checks?.[key] === 'boolean' ? row.checks[key] : null]));
 const violations = fields.filter(key => Array.isArray(row.fields) && row.fields.includes(key));
 const firstDivergenceIndex = nullableInt(row.firstDivergenceIndex);
 const rawStatus = nullableInt(row.status);
 const status = rawStatus ?? 0;
 const streamError = row.streamError === true;
 const completed = row.completed === true;
 const cancelled = row.cancelled === true || row.outcome === 'cancelled' || row.state === 'client_disconnected';
 const failed = row.failed === true || status >= 400 || violations.length > 0 || firstDivergenceIndex !== null || Object.values(checks).includes(false);
 const passed = !failed && !cancelled && completed && Object.values(checks).every(v => v === true);
 const outcome = classifyGatewayOutcome(row, rawStatus, failed, passed, streamError);

 // Failed, cancelled or incomplete transfers carry no billed usage receipt.
 // Missing usage on a completed turn stays explicitly unknown (null), never 0.
 const rawInput = nullableInt(row.input);
 const rawOutput = nullableInt(row.output);
 const rawCached = nullableInt(row.cached);
 let usageStatus = 'unknown';
 let input = null;
 let output = null;
 let cached = null;
 if (completed && !cancelled && status < 400 && rawInput !== null) {
  usageStatus = row.estimated === true ? 'estimated' : 'reported';
  input = rawInput;
  output = rawOutput;
  cached = rawCached !== null ? Math.min(rawInput, rawCached) : null;
 }
 const ttft = cleanTiming(row.ttft || row.timing);
 return {
  seq: row.seq,
  protocol: row.protocol,
  at: row.at,
  outcome,
  usageStatus,
  input,
  output,
  cached,
  status,
  streamError,
  cancelled,
  estimated: usageStatus === 'estimated',
  ttft,
  checks,
  fields: violations,
  failed,
  firstDivergenceIndex,
  passed,
  completed,
  compared: row.compared === true,
  estimatedCachedTokens: nullableInt(row.estimatedCachedTokens),
  tools: nonNegInt(row.tools),
 };
};

export function projectTurn(turn) {
 const {audit, parsed, reply} = turn, checks = audit.checks, cache = audit.cache;
 const bad = new Set();
 for (const item of audit.issues || []) {
  if (item.header) bad.add(item.header.startsWith('x-codex-') ? 'x-codex-*' : item.header);
  if (item.code === 'responses_store_enabled') bad.add('store');
  if (item.code === 'client_metadata_present') bad.add('client_metadata');
  if (item.code === 'google_additional_properties_leak') bad.add('additionalProperties');
 }
 if (checks.toolPairingValid === false) bad.add('tool_output');
 if (checks.systemPrefixStable === false) bad.add('system');
 if (checks.toolSchemaStable === false || checks.toolsSortedDeterministically === false) bad.add('tools');
 if (cache?.firstDivergenceIndex != null) bad.add('history');
 const status = Number(reply?.fault?.status ?? reply?.upstreamStatus ?? 0);
 const streamError = (parsed.protocol === 'google_generate' && parsed.stream === true && reply?.fault?.sse === true) ||
  reply?.fault?.stream === true;
 const cancelled = turn.state === 'client_disconnected';
 const completed = ['completed', 'proxied'].includes(turn.state);
 const failed = !audit.passed || ['failed', 'fault_injected', 'proxy_failed', 'proxied_error', 'client_disconnected'].includes(turn.state);
 const outcome = cancelled ? 'cancelled' : streamError ? 'stream_error' : failed ? 'failed' : completed ? 'succeeded' : 'unknown';
 return cleanRow({
  seq: turn.seq,
  protocol: parsed.protocol,
  at: Date.now(),
  outcome,
  cancelled,
  checks,
  fields: [...bad],
  streamError,
  estimated: reply?.usageEstimated === true,
  status,
  failed,
  completed,
  input: reply?.usage?.prompt_tokens,
  output: reply?.usage?.completion_tokens,
  cached: reply?.usage?.cached_tokens,
  ttft: reply?.timing,
  compared: !!cache?.comparedToTurnId,
  firstDivergenceIndex: cache?.firstDivergenceIndex,
  estimatedCachedTokens: cache?.estimatedCachedTokens,
  tools: reply?.tool_calls?.length,
 });
}

export function readTelemetry(value) {
 if (value?.schema !== telemetrySchema || !Array.isArray(value.turns)) return null;
 const turns = value.turns.slice(-64).map(cleanRow).filter(Boolean), latest = turns.at(-1);
 if (!latest) return null;
 const byProtocol = {};
 const outcomes = {succeeded: 0, retried: 0, stream_error: 0, cancelled: 0, failed: 0, unknown: 0};
 const usage = {reported: 0, estimated: 0, unknown: 0};
 const firstBytes = [];
 const firstEvents = [];
 const durations = [];
 for (const t of turns) {
  outcomes[t.outcome] = (outcomes[t.outcome] || 0) + 1;
  usage[t.usageStatus] = (usage[t.usageStatus] || 0) + 1;
  if (t.ttft.firstByteMs !== null) firstBytes.push(t.ttft.firstByteMs);
  if (t.ttft.firstEventMs !== null) firstEvents.push(t.ttft.firstEventMs);
  if (t.ttft.durationMs !== null) durations.push(t.ttft.durationMs);
  const group = byProtocol[t.protocol] ??= {turns: 0, passed: 0, failed: 0, cancelled: 0, streamErrors: 0, compared: 0, stable: 0};
  group.turns++;
  group.passed += Number(t.passed);
  group.failed += Number(t.failed);
  group.cancelled += Number(t.outcome === 'cancelled');
  group.streamErrors += Number(t.outcome === 'stream_error');
  if (t.compared) {
   group.compared++;
   if (['systemPrefixStable', 'toolSchemaStable', 'historyPrefixStable'].every(k => t.checks[k] === true)) group.stable++;
  }
 }
 const cachePercent = latest.input && latest.cached !== null ? Math.round(10000 * latest.cached / latest.input) / 100 : null;
 const retries = turns
  .filter(t => RETRY_HTTP_STATUSES.has(t.status) || t.streamError || t.outcome === 'retried')
  .map(({seq, status, protocol, outcome, streamError}) => ({seq, status, protocol, outcome, streamError}));
 const group = byProtocol[latest.protocol];
 const state = latest.failed || latest.outcome === 'cancelled' || latest.outcome === 'stream_error' ? 'fail' : latest.passed ? 'pass' : 'unknown';
 const summary = [
  protocols.get(latest.protocol),
  group.passed + '/' + group.turns + ' 通过',
  ...(group.compared ? ['前缀 ' + group.stable + '/' + group.compared + ' 稳定'] : []),
  ...(cachePercent !== null ? [(latest.estimated ? '估算缓存 ' : '缓存 ') + cachePercent + '%'] : []),
  ...(latest.outcome === 'cancelled' ? ['连接取消'] : []),
  ...(latest.status >= 400 ? [(latest.streamError ? '流内错误 ' : 'HTTP ') + latest.status] :
   retries.length ? ['近期 ' + [...new Set(retries.map(r => r.status || r.outcome))].join('/') + ' 共 ' + retries.length + ' 次'] : []),
  ...latest.fields,
  ...(latest.firstDivergenceIndex !== null ? ['分叉 #' + latest.firstDivergenceIndex] : []),
 ].join(' · ');
 return {
  schema: telemetrySchema,
  revision: latest.at + '-' + latest.seq,
  state,
  summary,
  latest,
  byProtocol,
  outcomes,
  usage,
  ttft: {
   firstByteMs: timingMetric(firstBytes, turns.length),
   firstEventMs: timingMetric(firstEvents, turns.length),
   durationMs: timingMetric(durations, turns.length),
  },
  cachePercent,
  retries,
  nodeIds: ['hub.agent-bridge', 'core.provider', 'core.codec', 'api.providers', 'api.records', 'topbar.usage',
   ...(latest.tools || latest.checks.toolPairingValid === false ? ['eyra.chat-column'] : [])],
 };
}

function emptyUsageBuckets() {
 return {
  reportedCount: 0,
  estimatedCount: 0,
  unknownCount: 0,
  reported: {input: null, output: null, cached: null, cacheInput: null, cacheRate: null, cacheReportedCount: 0},
  estimated: {input: null, output: null},
 };
}

function emptyTTFT() {
 const blank = () => ({samples: 0, missing: 0, p50: null, p95: null, max: null});
 return {firstByteMs: blank(), firstEventMs: blank(), textMs: blank(), reasoningMs: blank(), durationMs: blank()};
}

function emptyRecovery() {
 return {recovered: false, trailingSucceeded: 0, priorHardFaults: 0, recoveredRetries: 0};
}

function normalizeCoreRow({raw, atMs}) {
 const kind = typeof raw.kind === 'string' ? raw.kind : '';
 const retrySuffix = kind.includes(':retry:') ? kind.split(':retry:')[1] : '';
 const outcome = OUTCOMES.has(raw.outcome) ? raw.outcome : (kind.includes(':retry:') ? 'retried' : 'unknown');
 const errorCategory = safeCategory(raw.error_category ?? raw.errorCategory) || safeCategory(retrySuffix);
 const categoryStatusMatch = errorCategory ? /^http_(\d{3})$/.exec(errorCategory) : null;
 const httpStatus = nullableHttpStatus(raw.http_status ?? raw.httpStatus) ??
  (categoryStatusMatch ? nullableHttpStatus(Number(categoryStatusMatch[1])) : null);
 const attempt = Number.isSafeInteger(raw.attempt) && raw.attempt >= 1 ? raw.attempt : null;
 const partialOutput = raw.partial_output === true || raw.partialOutput === true;

 const rawInput = nullableInt(raw.input ?? raw.input_tokens);
 const rawOutput = nullableInt(raw.output ?? raw.output_tokens);
 const rawCached = nullableInt(raw.cached ?? raw.cached_tokens);
 const incompleteTokens = raw.incompleteUsage === true || rawInput === null || rawOutput === null;
 const explicitUsageStatus = USAGE_STATUSES.has(raw.usage_status ?? raw.usageStatus) ? (raw.usage_status ?? raw.usageStatus) : null;
 const usageStatus = incompleteTokens
  ? 'unknown'
  : (explicitUsageStatus || ((raw.reported === true || raw.usage_reported === true) && raw.estimated !== true && raw.usage_estimated !== true ? 'reported' : (raw.estimated === true || raw.usage_estimated === true ? 'estimated' : 'unknown')));

 const input = usageStatus === 'unknown' ? null : (rawInput ?? 0);
 const output = usageStatus === 'unknown' ? null : (rawOutput ?? 0);
 // The desktop ledger counts image usage, but only chat contributes to cache hit rates.
 const cached = kind !== 'image_gen' && usageStatus === 'reported' && rawCached !== null && input !== null && rawCached <= input ? rawCached : null;

 const durationMs = nullableInt(raw.duration_ms ?? raw.durationMs);
 const t = raw.timing && typeof raw.timing === 'object' ? raw.timing : null;
 const ttft = {
  firstByteMs: nullableInt(t?.first_byte_ms ?? t?.firstByteMs),
  firstEventMs: nullableInt(t?.first_event_ms ?? t?.firstEventMs),
  textMs: nullableInt(t?.text_ms ?? t?.textMs),
  reasoningMs: nullableInt(t?.reasoning_ms ?? t?.reasoningMs),
  durationMs,
 };

 return {
  at: new Date(atMs).toISOString(),
  atMs,
  host: safeHost(raw.host),
  model: safeModel(raw.model),
  kind: safeCategory(kind.replaceAll(':', '.')) || 'model',
  outcome,
  errorCategory,
  httpStatus,
  attempt,
  partialOutput,
  usageStatus,
  input,
  output,
  cached,
  ttft,
 };
}

function summarizeGroup(rows) {
 const outcomes = {succeeded: 0, retried: 0, stream_error: 0, cancelled: 0, failed: 0, unknown: 0};
 let reportedCount = 0, estimatedCount = 0, unknownCount = 0;
 let repIn = 0, repOut = 0, repCache = 0, repCacheIn = 0;
 let estIn = 0, estOut = 0;
 const fb = [], fe = [];
 for (const r of rows) {
  outcomes[r.outcome]++;
  if (r.usageStatus === 'reported') {
   reportedCount++;
   repIn += r.input ?? 0;
   repOut += r.output ?? 0;
   if (r.cached !== null) {
    repCache += r.cached;
    repCacheIn += r.input ?? 0;
   }
  } else if (r.usageStatus === 'estimated') {
   estimatedCount++;
   estIn += r.input ?? 0;
   estOut += r.output ?? 0;
  } else {
   unknownCount++;
  }
  if (r.ttft.firstByteMs !== null) fb.push(r.ttft.firstByteMs);
  if (r.ttft.firstEventMs !== null) fe.push(r.ttft.firstEventMs);
 }
 return {
  requests: rows.length,
  outcomes,
  usage: {
   reportedCount,
   estimatedCount,
   unknownCount,
   reportedInput: reportedCount ? repIn : null,
   reportedOutput: reportedCount ? repOut : null,
   estimatedInput: estimatedCount ? estIn : null,
   estimatedOutput: estimatedCount ? estOut : null,
   cacheRate: repCacheIn > 0 ? Math.min(100, Math.round(repCache / repCacheIn * 10000) / 100) : null,
  },
  firstByteP50Ms: percentile(fb.sort((a, b) => a - b), 50),
  firstEventP50Ms: percentile(fe.sort((a, b) => a - b), 50),
 };
}

export function summarizeCoreRequests(rows, {now = Date.now(), windowMs = 24 * 60 * 60 * 1000, staleAfterMs = windowMs, maxRows = 256, version = null} = {}) {
 const observedAt = new Date(now).toISOString();
 const safeWindow = Math.max(1000, Number(windowMs) || 24 * 60 * 60 * 1000);
 const safeStale = Math.max(1000, Number(staleAfterMs) || safeWindow);
 const safeLimit = Math.min(2000, Math.max(1, Math.floor(Number(maxRows) || 256)));

 if (!Array.isArray(rows)) {
  return {
   schema: coreTelemetrySchema,
   source: 'core-usage-ledger',
   revision: 'unavailable',
   state: 'unknown',
   freshness: 'unavailable',
   observedAt,
   latestAt: null,
   ageMs: null,
   version,
   sampleCount: 0,
   serviceRequests: 0,
   truncated: false,
   windowMs: safeWindow,
   outcomes: {succeeded: 0, retried: 0, stream_error: 0, cancelled: 0, failed: 0, unknown: 0},
   usage: emptyUsageBuckets(),
   ttft: emptyTTFT(),
   retries: {attempts: 0, recoveredCount: 0, byCategory: {}, httpStatuses: {}},
   errors: {byCategory: {}, httpStatuses: {}, partialOutputs: 0},
   recovery: emptyRecovery(),
   cachePercent: null,
   byHost: [],
   byModel: [],
   latest: null,
   summary: '真实请求账本暂不可读',
   nodeIds: CORE_NODE_IDS,
  };
 }

 let serviceRequests = 0;
 let futureDropped = 0;
 const cutoff = now - safeWindow;
 const inWindow = [];
 let latest = null, truncated = false;
 // The host may return 200k unsorted records. Retain only timestamps and
 // references until the final sample is known. Stable sort keeps later
 // rows last on ties, even when a tie crosses a batch boundary.
 function retainLatest() {
  inWindow.sort((a, b) => a.atMs - b.atMs);
  if (inWindow.length > safeLimit) {
   truncated = true;
   inWindow.splice(0, inWindow.length - safeLimit);
  }
 }
 for (const raw of rows) {
  if (!raw || typeof raw !== 'object') continue;
  const service = raw.serviceRequests === 1 || raw.service_requests === 1;
  const atMs = Date.parse(service ? String(raw.at || '') : typeof raw.at === 'string' ? raw.at : '');
  if (!Number.isFinite(atMs)) continue;
  if (atMs > now + MAX_FUTURE_SKEW_MS) {
   futureDropped++;
   continue;
  }
  if (service) {
   if (atMs >= cutoff) serviceRequests++;
   continue;
  }
  if (!latest || atMs >= latest.atMs) latest = {raw, atMs};
  if (atMs < cutoff) continue;
  inWindow.push({raw, atMs});
  if (inWindow.length >= safeLimit + 512) retainLatest();
 }

 if (!latest) {
  const isFutureOnly = futureDropped > 0;
  return {
   schema: coreTelemetrySchema,
   source: 'core-usage-ledger',
   revision: (isFutureOnly ? 'future:' : 'empty:') + (version || '0'),
   state: 'unknown',
   freshness: isFutureOnly ? 'unavailable' : 'empty',
   observedAt,
   latestAt: null,
   ageMs: null,
   version,
   sampleCount: 0,
   serviceRequests,
   truncated: false,
   windowMs: safeWindow,
   outcomes: {succeeded: 0, retried: 0, stream_error: 0, cancelled: 0, failed: 0, unknown: 0},
   usage: emptyUsageBuckets(),
   ttft: emptyTTFT(),
   retries: {attempts: 0, recoveredCount: 0, byCategory: {}, httpStatuses: {}},
   errors: {byCategory: {}, httpStatuses: {}, partialOutputs: 0},
   recovery: emptyRecovery(),
   cachePercent: null,
   byHost: [],
   byModel: [],
   latest: null,
   summary: isFutureOnly ? '请求时间戳晚于当前时间，不判新鲜' : '尚无本机模型请求记录',
   nodeIds: CORE_NODE_IDS,
  };
 }

 const ageMs = Math.max(0, now - latest.atMs);
 if (!inWindow.length || ageMs > safeStale) {
  const latestAll = normalizeCoreRow(latest);
  return {
   schema: coreTelemetrySchema,
   source: 'core-usage-ledger',
   revision: 'stale:' + latestAll.atMs + ':' + (version || '0'),
   state: 'unknown',
   freshness: 'stale',
   observedAt,
   latestAt: latestAll.at,
   ageMs,
   version,
   sampleCount: 0,
   serviceRequests,
   truncated: false,
   windowMs: safeWindow,
   outcomes: {succeeded: 0, retried: 0, stream_error: 0, cancelled: 0, failed: 0, unknown: 0},
   usage: emptyUsageBuckets(),
   ttft: emptyTTFT(),
   retries: {attempts: 0, recoveredCount: 0, byCategory: {}, httpStatuses: {}},
   errors: {byCategory: {}, httpStatuses: {}, partialOutputs: 0},
   recovery: emptyRecovery(),
   cachePercent: null,
   byHost: [],
   byModel: [],
   latest: {
    at: latestAll.at,
    atMs: latestAll.atMs,
    outcome: latestAll.outcome,
    errorCategory: latestAll.errorCategory,
    httpStatus: latestAll.httpStatus,
    attempt: latestAll.attempt,
    partialOutput: latestAll.partialOutput,
    usageStatus: latestAll.usageStatus,
    host: latestAll.host,
    model: latestAll.model,
    ttft: latestAll.ttft,
   },
   summary: '最近请求记录已过期，等待新样本',
   nodeIds: CORE_NODE_IDS,
  };
 }

 retainLatest();
 const bounded = inWindow.map(normalizeCoreRow);
 const outcomes = {succeeded: 0, retried: 0, stream_error: 0, cancelled: 0, failed: 0, unknown: 0};
 const retries = {attempts: 0, recoveredCount: 0, byCategory: {}, httpStatuses: {}};
 const errors = {byCategory: {}, httpStatuses: {}, partialOutputs: 0};
 const hostGroups = new Map();
 const modelGroups = new Map();
 const fb = [], fe = [], tx = [], rs = [], dur = [];

 let reportedCount = 0, estimatedCount = 0, unknownCount = 0;
 let repIn = 0, repOut = 0, repCache = 0, repCacheIn = 0, cacheReportedCount = 0;
 let estIn = 0, estOut = 0;

 for (const r of bounded) {
  outcomes[r.outcome]++;
  if (r.usageStatus === 'reported') {
   reportedCount++;
   repIn += r.input ?? 0;
   repOut += r.output ?? 0;
   if (r.cached !== null) {
    cacheReportedCount++;
    repCache += r.cached;
    repCacheIn += r.input ?? 0;
   }
  } else if (r.usageStatus === 'estimated') {
   estimatedCount++;
   estIn += r.input ?? 0;
   estOut += r.output ?? 0;
  } else {
   unknownCount++;
  }

  if (r.ttft.firstByteMs !== null) fb.push(r.ttft.firstByteMs);
  if (r.ttft.firstEventMs !== null) fe.push(r.ttft.firstEventMs);
  if (r.ttft.textMs !== null) tx.push(r.ttft.textMs);
  if (r.ttft.reasoningMs !== null) rs.push(r.ttft.reasoningMs);
  if (r.ttft.durationMs !== null) dur.push(r.ttft.durationMs);

  if (r.outcome === 'retried') {
   retries.attempts++;
   if (r.errorCategory) retries.byCategory[r.errorCategory] = (retries.byCategory[r.errorCategory] || 0) + 1;
   if (r.httpStatus !== null) retries.httpStatuses[String(r.httpStatus)] = (retries.httpStatuses[String(r.httpStatus)] || 0) + 1;
  } else if (r.outcome === 'succeeded' && r.attempt !== null && r.attempt > 1) {
   retries.recoveredCount++;
  }

  if (r.outcome === 'failed' || r.outcome === 'stream_error' || r.outcome === 'cancelled') {
   if (r.errorCategory) errors.byCategory[r.errorCategory] = (errors.byCategory[r.errorCategory] || 0) + 1;
   if (r.httpStatus !== null) errors.httpStatuses[String(r.httpStatus)] = (errors.httpStatuses[String(r.httpStatus)] || 0) + 1;
  }
  if (r.partialOutput) errors.partialOutputs++;

  if (!hostGroups.has(r.host)) hostGroups.set(r.host, []);
  hostGroups.get(r.host).push(r);
  if (!modelGroups.has(r.model)) modelGroups.set(r.model, []);
  modelGroups.get(r.model).push(r);
 }

 const cacheRate = repCacheIn > 0 ? Math.min(100, Math.round(repCache / repCacheIn * 10000) / 100) : null;
 const usage = {
  reportedCount,
  estimatedCount,
  unknownCount,
  reported: {
   input: reportedCount ? repIn : null,
   output: reportedCount ? repOut : null,
   cached: cacheReportedCount ? repCache : null,
   cacheInput: cacheReportedCount ? repCacheIn : null,
   cacheRate,
   cacheReportedCount,
  },
  estimated: {
   input: estimatedCount ? estIn : null,
   output: estimatedCount ? estOut : null,
  },
 };

 const ttft = {
  firstByteMs: timingMetric(fb, bounded.length),
  firstEventMs: timingMetric(fe, bounded.length),
  textMs: timingMetric(tx, bounded.length),
  reasoningMs: timingMetric(rs, bounded.length),
  durationMs: timingMetric(dur, bounded.length),
 };

 const latestRow = bounded[bounded.length - 1];
 let trailingSucceeded = 0;
 for (let i = bounded.length - 1; i >= 0; i--) {
  if (bounded[i].outcome === 'succeeded') trailingSucceeded++;
  else break;
 }
 const priorHardFaults = outcomes.failed + outcomes.stream_error;
 const hasHardFault = priorHardFaults > 0;
 const recovered = hasHardFault && trailingSucceeded >= 3;
 const recovery = {recovered, trailingSucceeded, priorHardFaults, recoveredRetries: retries.recoveredCount};
 const hasKnownOutcome = outcomes.succeeded + outcomes.retried + outcomes.stream_error + outcomes.cancelled + outcomes.failed > 0;
 const state = !hasKnownOutcome
  ? 'unknown'
  : hasHardFault
   ? (recovered ? 'watch' : 'fail')
   : (outcomes.retried > 0 || outcomes.cancelled > 0 ? 'watch' : 'pass');

 const byHost = [...hostGroups.entries()]
  .map(([host, list]) => ({host, ...summarizeGroup(list)}))
  .sort((a, b) => b.requests - a.requests)
  .slice(0, 8);
 const byModel = [...modelGroups.entries()]
  .map(([model, list]) => ({model, ...summarizeGroup(list)}))
  .sort((a, b) => b.requests - a.requests)
  .slice(0, 8);

 const outcomeParts = [
  outcomes.succeeded ? `成功 ${outcomes.succeeded}` : '',
  outcomes.retried ? `重传 ${outcomes.retried}` : '',
  outcomes.stream_error ? `断流 ${outcomes.stream_error}` : '',
  outcomes.cancelled ? `取消 ${outcomes.cancelled}` : '',
  outcomes.failed ? `失败 ${outcomes.failed}` : '',
  outcomes.unknown ? `未知 ${outcomes.unknown}` : '',
 ].filter(Boolean);
 const usageParts = [
  reportedCount ? `实报 ${reportedCount}` : '',
  estimatedCount ? `估算 ${estimatedCount}` : '',
  unknownCount ? `未知用量 ${unknownCount}` : '',
 ].filter(Boolean);
 const summaryParts = [
  `本机请求 ${bounded.length} 次`,
  outcomeParts.join(' / '),
  usageParts.join(' / '),
  errors.partialOutputs ? `部分输出 ${errors.partialOutputs}` : '',
  recovered ? '失败后已恢复' : '',
  ttft.firstByteMs.p50 !== null
   ? `首字节 P50 ${ttft.firstByteMs.p50}ms${ttft.firstByteMs.missing ? `(缺 ${ttft.firstByteMs.missing})` : ''}`
   : (ttft.firstEventMs.p50 !== null ? `首事件 P50 ${ttft.firstEventMs.p50}ms` : ''),
  cacheRate !== null ? `实报缓存 ${cacheRate}%` : '',
 ].filter(Boolean);

 return {
  schema: coreTelemetrySchema,
  source: 'core-usage-ledger',
  revision: `${latestRow.atMs}:${bounded.length}:${version || 'rows'}`,
  state,
  freshness: 'fresh',
  observedAt,
  latestAt: latestRow.at,
  ageMs: Math.max(0, now - latestRow.atMs),
  version,
  sampleCount: bounded.length,
  serviceRequests,
  truncated,
  windowMs: safeWindow,
  outcomes,
  usage,
  ttft,
  retries,
  errors,
  recovery,
  cachePercent: cacheRate,
  byHost,
  byModel,
  latest: {
   at: latestRow.at,
   atMs: latestRow.atMs,
   outcome: latestRow.outcome,
   errorCategory: latestRow.errorCategory,
   httpStatus: latestRow.httpStatus,
   attempt: latestRow.attempt,
   partialOutput: latestRow.partialOutput,
   usageStatus: latestRow.usageStatus,
   host: latestRow.host,
   model: latestRow.model,
   ttft: latestRow.ttft,
  },
  summary: summaryParts.join(' · '),
  nodeIds: CORE_NODE_IDS,
 };
}

const CORE_LEDGER_CACHE_LIMIT = 16;
const DEFAULT_STAT_INTERVAL_MS = 1000;
const coreLedgerCache = new Map();

function ensureProfileBound(profileDir) {
 try {
  const storageProfile = require('../../核心/OS/Contracts/storage/profile.cjs');
  if (!storageProfile.rootBound(profileDir)) {
   const marker = storageProfile.readMarker(profileDir);
   if (marker?.state === 'ready' && marker?.config) {
    storageProfile.bind(path.join(profileDir, marker.config));
   }
  }
 } catch {}
}

function rememberProfileRows(profileDir, version, rows, checkedAt) {
 coreLedgerCache.delete(profileDir);
 coreLedgerCache.set(profileDir, {version, rows, checkedAt});
 while (coreLedgerCache.size > CORE_LEDGER_CACHE_LIMIT) {
  coreLedgerCache.delete(coreLedgerCache.keys().next().value);
 }
}

export function readCoreRequestTelemetry(profileDir, options = {}) {
 if (typeof profileDir !== 'string' || !profileDir.trim()) {
  return summarizeCoreRequests(null, options);
 }
 try {
  const now = options.now ?? Date.now();
  const force = options.force === true;
  const minStatIntervalMs = options.minStatIntervalMs === undefined
   ? DEFAULT_STAT_INTERVAL_MS
   : Math.max(0, Number(options.minStatIntervalMs) || 0);
  const cached = coreLedgerCache.get(profileDir);
  if (!force && cached && minStatIntervalMs > 0 && now >= cached.checkedAt && now - cached.checkedAt < minStatIntervalMs) {
   rememberProfileRows(profileDir, cached.version, cached.rows, cached.checkedAt);
   return summarizeCoreRequests(cached.rows, {...options, now, version: cached.version});
  }
  const st = fs.statSync(profileDir);
  if (!st.isDirectory()) return summarizeCoreRequests(null, options);
  ensureProfileBound(profileDir);
  const records = require('../../核心/OS/Client/Desktop/host/request-records.cjs');
  const version = records.ledgerVersion(profileDir);
  let rows;
  if (cached && cached.version === version) {
   rememberProfileRows(profileDir, version, cached.rows, now);
   rows = cached.rows;
  } else {
   rows = records.allRows(profileDir, true);
   rememberProfileRows(profileDir, version, rows, now);
  }
  return summarizeCoreRequests(rows, {...options, now, version});
 } catch {
  return summarizeCoreRequests(null, options);
 }
}

const HOST_NODE_IDS = ['core.storage', 'core.provider', 'hub.runtime-telemetry', 'hub.desktop-host'];
const ANOMALY_CATEGORIES = new Set(['storage', 'network', 'resource']);
const ANOMALY_SEVERITIES = new Set(['critical', 'warning', 'advisory']);
const HOST_ANOMALY_LABELS = {
 disk_unavailable: '数据目录磁盘空间不可读',
 disk_critical: '磁盘可用空间严重不足',
 disk_low: '磁盘可用空间偏低',
 loopback_unavailable: '本机回环网络不可用',
 network_offline: '未检测到可用外部网络接口',
 memory_critical: '系统内存严重紧张',
 memory_high: '系统内存占用偏高',
 cpu_high: '主机 CPU 持续高负载',
 process_rss_high: '应用常驻内存偏高',
 process_count_high: '应用子进程数偏高',
};
const HOST_CATEGORY_LABELS = {
 storage: '存储资源异常',
 network: '网络资源异常',
 resource: '宿主资源异常',
};
const nullableFinite = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
const nullablePercent = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) / 100 : null;

// Never forward untrusted free-text detail strings from disk snapshots;
// map known codes to fixed Chinese labels and unknown codes to fixed category labels.
function fixedAnomalySummary(code, category) {
 if (Object.hasOwn(HOST_ANOMALY_LABELS, code)) return HOST_ANOMALY_LABELS[code];
 return HOST_CATEGORY_LABELS[category] || '宿主资源异常';
}

function emptyHostSummary(freshness, observedAt, revision = freshness) {
 return {
  schema: hostTelemetrySchema,
  source: 'desktop-center-telemetry',
  revision,
  state: 'unknown',
  freshness,
  observedAt,
  sampledAt: null,
  ageMs: null,
  storage: {state: 'unknown', diskTotalBytes: null, diskAvailableBytes: null, diskUsedPercent: null},
  network: {state: 'unknown', externalInterfaces: null, ipv4Up: null, ipv6Up: null, loopbackUp: null},
  resources: {
   state: 'unknown',
   cpuPercent: null,
   logicalCores: null,
   memoryTotalBytes: null,
   memoryFreeBytes: null,
   memoryUsedPercent: null,
   diskAvailableBytes: null,
   processCount: null,
   totalResidentBytes: null,
  },
  anomalies: [],
  summary: freshness === 'empty' ? '尚无宿主资源采样' : freshness === 'stale' ? '宿主资源采样已过期' : '宿主资源采样不可用',
  nodeIds: HOST_NODE_IDS,
 };
}

export function summarizeHostResources(payload, {now = Date.now(), staleAfterMs = 5 * 60 * 1000, revision = null} = {}) {
 const observedAt = new Date(now).toISOString();
 const safeStale = Math.max(1000, Number(staleAfterMs) || 5 * 60 * 1000);
 if (payload === undefined) return emptyHostSummary('empty', observedAt, revision || 'empty');
 if (!payload || typeof payload !== 'object') return emptyHostSummary('unavailable', observedAt, revision || 'unavailable');

 const host = payload.host && typeof payload.host === 'object' ? payload.host : payload;
 const sampledMs = Date.parse(String(host.observedAt || payload.observedAt || ''));
 if (!Number.isFinite(sampledMs)) return emptyHostSummary('unavailable', observedAt, revision || 'unavailable');
 if (sampledMs > now + MAX_FUTURE_SKEW_MS) {
  return {
   ...emptyHostSummary('unavailable', observedAt, revision || 'future'),
   summary: '宿主资源采样时间戳晚于当前时间，不判新鲜',
  };
 }

 const sampledAt = new Date(sampledMs).toISOString();
 const ageMs = Math.max(0, now - sampledMs);
 if (ageMs > safeStale) {
  return {
   ...emptyHostSummary('stale', observedAt, revision || `stale:${sampledMs}`),
   sampledAt,
   ageMs,
  };
 }

 const hw = host.hardware && typeof host.hardware === 'object' ? host.hardware : {};
 const cpuPercent = nullablePercent(hw.cpu?.utilizationPercent);
 const logicalCores = nullableInt(hw.cpu?.logicalCores);
 const memoryTotalBytes = nullableFinite(hw.memory?.totalBytes);
 const memoryFreeBytes = nullableFinite(hw.memory?.freeBytes);
 const memoryUsedPercent = nullablePercent(hw.memory?.usedPercent);
 const diskTotalBytes = nullableFinite(hw.disk?.totalBytes);
 const diskAvailableBytes = nullableFinite(hw.disk?.availableBytes);
 const diskUsedPercent = nullablePercent(
  hw.disk?.usedPercent ?? (diskTotalBytes && diskAvailableBytes !== null && diskAvailableBytes <= diskTotalBytes
   ? 100 * (1 - diskAvailableBytes / diskTotalBytes) : null),
 );
 const netRaw = host.network && typeof host.network === 'object' ? host.network : null;
 const externalInterfaces = nullableInt(netRaw?.externalInterfaces);
 const ipv4Up = typeof netRaw?.ipv4Up === 'boolean' ? netRaw.ipv4Up : null;
 const ipv6Up = typeof netRaw?.ipv6Up === 'boolean' ? netRaw.ipv6Up : null;
 const loopbackUp = typeof netRaw?.loopbackUp === 'boolean' ? netRaw.loopbackUp : null;
 const processCount = nullableInt(host.processCount);
 const totalResidentBytes = nullableFinite(host.totalResidentBytes);

 // Reconstruct privacy-safe anomalies from explicit host anomalies plus threshold fallbacks.
 const anomalies = [];
 const seenCodes = new Set();
 const pushAnomaly = (code, category, severity, nodeId) => {
  if (!code || seenCodes.has(code)) return;
  seenCodes.add(code);
  const cat = ANOMALY_CATEGORIES.has(category) ? category : 'resource';
  anomalies.push({
   code,
   category: cat,
   severity: ANOMALY_SEVERITIES.has(severity) ? severity : 'warning',
   nodeId: safeCategory(nodeId) || 'hub.desktop-host',
   detail: fixedAnomalySummary(code, cat),
  });
 };
 if (Array.isArray(host.anomalies)) {
  for (const item of host.anomalies.slice(0, 32)) {
   const code = safeCategory(item?.code);
   if (!code) continue;
   pushAnomaly(code, item.category, item.severity, item.nodeId);
  }
 }
 if ((diskAvailableBytes !== null && diskAvailableBytes < 1024 ** 3) || (diskUsedPercent !== null && diskUsedPercent >= 95)) {
  pushAnomaly('disk_critical', 'storage', 'critical', 'core.storage');
 } else if ((diskAvailableBytes !== null && diskAvailableBytes < 5 * 1024 ** 3) || (diskUsedPercent !== null && diskUsedPercent >= 90)) {
  pushAnomaly('disk_low', 'storage', 'warning', 'core.storage');
 }
 if (loopbackUp === false) pushAnomaly('loopback_unavailable', 'network', 'critical', 'core.provider');
 if (externalInterfaces === 0) pushAnomaly('network_offline', 'network', 'warning', 'core.provider');
 if (memoryUsedPercent !== null && memoryUsedPercent >= 95) pushAnomaly('memory_critical', 'resource', 'critical', 'hub.desktop-host');
 else if (memoryUsedPercent !== null && memoryUsedPercent >= 90) pushAnomaly('memory_high', 'resource', 'warning', 'hub.desktop-host');
 if (cpuPercent !== null && cpuPercent >= 92) pushAnomaly('cpu_high', 'resource', 'warning', 'hub.desktop-host');
 if (totalResidentBytes !== null && totalResidentBytes >= 4 * 1024 ** 3) pushAnomaly('process_rss_high', 'resource', 'warning', 'hub.desktop-host');

 const dimState = (category, hasMeasurement) => {
  const relevant = anomalies.filter(a => a.category === category);
  if (relevant.some(a => a.severity === 'critical')) return 'fail';
  if (relevant.some(a => a.severity === 'warning')) return 'watch';
  return hasMeasurement ? 'pass' : 'unknown';
 };
 const storageState = dimState('storage', diskTotalBytes !== null && diskAvailableBytes !== null);
 const networkState = dimState('network', externalInterfaces !== null);
 const resourceDimState = dimState('resource', memoryUsedPercent !== null || cpuPercent !== null || processCount !== null);

 const dims = [storageState, networkState, resourceDimState];
 const state = dims.includes('fail') ? 'fail' : dims.includes('watch') ? 'watch' : dims.includes('pass') ? 'pass' : 'unknown';

 const parts = [
  cpuPercent !== null ? `CPU ${cpuPercent}%` : '',
  memoryUsedPercent !== null ? `内存 ${memoryUsedPercent}%` : '',
  diskUsedPercent !== null ? `磁盘 ${diskUsedPercent}%` : '',
  externalInterfaces !== null ? (externalInterfaces > 0 ? `网络 ${externalInterfaces} 外部接口` : '网络离线') : '',
  anomalies.length ? `异常 ${anomalies.length} 项` : '',
 ].filter(Boolean);

 return {
  schema: hostTelemetrySchema,
  source: 'desktop-center-telemetry',
  revision: revision || `${sampledMs}:${anomalies.length}`,
  state,
  freshness: 'fresh',
  observedAt,
  sampledAt,
  ageMs,
  storage: {state: storageState, diskTotalBytes, diskAvailableBytes, diskUsedPercent},
  network: {state: networkState, externalInterfaces, ipv4Up, ipv6Up, loopbackUp},
  resources: {
   state: resourceDimState,
   cpuPercent,
   logicalCores,
   memoryTotalBytes,
   memoryFreeBytes,
   memoryUsedPercent,
   diskAvailableBytes,
   processCount,
   totalResidentBytes,
  },
  anomalies,
  summary: parts.length ? parts.join(' · ') : '宿主资源部分传感器未就绪',
  nodeIds: HOST_NODE_IDS,
 };
}

const HOST_CACHE_LIMIT = 16;
const hostTelemetryCache = new Map();

function rememberHostFile(file, stamp, parsed, checkedAt) {
 hostTelemetryCache.delete(file);
 hostTelemetryCache.set(file, {stamp, parsed, checkedAt});
 while (hostTelemetryCache.size > HOST_CACHE_LIMIT) {
  hostTelemetryCache.delete(hostTelemetryCache.keys().next().value);
 }
}

export function readHostResourceTelemetry(profileDir, options = {}) {
 if (typeof profileDir !== 'string' || !profileDir.trim()) {
  return summarizeHostResources(null, options);
 }
 const now = options.now ?? Date.now();
 const force = options.force === true;
 const minStatIntervalMs = options.minStatIntervalMs === undefined
  ? DEFAULT_STAT_INTERVAL_MS
  : Math.max(0, Number(options.minStatIntervalMs) || 0);
 const file = path.join(profileDir, hostTelemetryFile);
 const cached = hostTelemetryCache.get(file);
 if (!force && cached && minStatIntervalMs > 0 && now >= cached.checkedAt && now - cached.checkedAt < minStatIntervalMs) {
  rememberHostFile(file, cached.stamp, cached.parsed, cached.checkedAt);
  return summarizeHostResources(cached.parsed, {...options, now, revision: cached.stamp});
 }
 const MAX_HOST_TELEMETRY_BYTES = 2 * 1024 * 1024;
 try {
  const centerDir = path.dirname(file);
  const centerSt = fs.lstatSync(centerDir);
  if (centerSt.isSymbolicLink() || !centerSt.isDirectory()) {
   hostTelemetryCache.delete(file);
   return summarizeHostResources(null, options);
  }
  const realProfile = fs.realpathSync(profileDir);
  const realCenter = fs.realpathSync(centerDir);
  const centerRel = path.relative(realProfile, realCenter);
  if (!centerRel || centerRel === '..' || centerRel.startsWith('..' + path.sep) || path.isAbsolute(centerRel)) {
   hostTelemetryCache.delete(file);
   return summarizeHostResources(null, options);
  }
  const lst = fs.lstatSync(file, {bigint: true});
  if (!lst.isFile() || lst.isSymbolicLink() || lst.size > BigInt(MAX_HOST_TELEMETRY_BYTES)) {
   hostTelemetryCache.delete(file);
   return summarizeHostResources(null, options);
  }
  const stamp = `${lst.ino}:${lst.mtimeMs}:${lst.size}`;
  let parsed;
  if (cached && cached.stamp === stamp) {
   rememberHostFile(file, stamp, cached.parsed, now);
   parsed = cached.parsed;
  } else {
   const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
   try {
    const fst = fs.fstatSync(fd, {bigint: true});
    if (!fst.isFile() || fst.dev !== lst.dev || fst.ino !== lst.ino || fst.size > BigInt(MAX_HOST_TELEMETRY_BYTES)) {
     hostTelemetryCache.delete(file);
     return summarizeHostResources(null, options);
    }
    const chunks = [];
    let total = 0;
    const buf = Buffer.allocUnsafe(Math.min(65536, MAX_HOST_TELEMETRY_BYTES + 1));
    for (;;) {
     const n = fs.readSync(fd, buf, 0, Math.min(buf.length, MAX_HOST_TELEMETRY_BYTES + 1 - total), null);
     if (n <= 0) break;
     total += n;
     if (total > MAX_HOST_TELEMETRY_BYTES) {
      hostTelemetryCache.delete(file);
      return summarizeHostResources(null, options);
     }
     chunks.push(Buffer.from(buf.subarray(0, n)));
    }
    parsed = JSON.parse(Buffer.concat(chunks, total).toString('utf8'));
    const nextStamp = `${fst.ino}:${fst.mtimeMs}:${fst.size}`;
    rememberHostFile(file, nextStamp, parsed, now);
    return summarizeHostResources(parsed, {...options, now, revision: nextStamp});
   } finally {
    fs.closeSync(fd);
   }
  }
  return summarizeHostResources(parsed, {...options, now, revision: stamp});
 } catch (error) {
  hostTelemetryCache.delete(file);
  if (error?.code === 'ENOENT') return summarizeHostResources(undefined, options);
  return summarizeHostResources(null, options);
 }
}

const NETWORK_ERROR_CATEGORIES = new Set([
 'temporary_network',
 'connection_reset',
 'connection_goaway',
 'timeout',
 'first_response_timeout',
]);

// Combine measured Core request telemetry with measured host resource telemetry.
// Raw measured facts stay in `requests` and `host`; cross-signal inferences are
// isolated in `correlations` with `inferred: true` and are never emitted from stale data.
export function summarizeCenterTelemetry({requests, host}, {now = Date.now()} = {}) {
 const observedAt = new Date(now).toISOString();
 const req = requests || summarizeCoreRequests(null, {now});
 const res = host || summarizeHostResources(null, {now});
 const correlations = [];
 if (req.freshness === 'fresh' && res.freshness === 'fresh') {
  const hasNetRequestError = Object.keys(req.errors?.byCategory || {}).some(cat => NETWORK_ERROR_CATEGORIES.has(cat)) ||
   Object.keys(req.retries?.byCategory || {}).some(cat => NETWORK_ERROR_CATEGORIES.has(cat));
  if (hasNetRequestError && res.network?.externalInterfaces === 0) {
   correlations.push({
    code: 'request_failure_with_offline_network',
    inferred: true,
    basis: 'cross_signal',
    severity: 'warning',
    nodeIds: ['core.provider', 'api.models'],
    detail: '模型请求网络异常与本机外部网络离线同时出现（推断关联，非单源实测）',
   });
  }
  const highTtft = req.ttft?.firstByteMs?.p50 !== null && req.ttft.firstByteMs.p50 >= 5000;
  const hostPressured = (res.resources?.cpuPercent !== null && res.resources.cpuPercent >= 92) ||
   (res.resources?.memoryUsedPercent !== null && res.resources.memoryUsedPercent >= 90);
  if (highTtft && hostPressured) {
   correlations.push({
    code: 'high_ttft_under_host_pressure',
    inferred: true,
    basis: 'cross_signal',
    severity: 'advisory',
    nodeIds: ['core.provider', 'hub.desktop-host'],
    detail: '首字节延迟偏高与主机 CPU/内存高压同时出现（推断关联，非单源实测）',
   });
  }
  if ((req.outcomes?.failed || 0) > 0 && res.storage?.state === 'fail') {
   correlations.push({
    code: 'request_failure_with_disk_pressure',
    inferred: true,
    basis: 'cross_signal',
    severity: 'warning',
    nodeIds: ['core.storage', 'core.provider'],
    detail: '模型请求失败与数据盘严重不足同时出现（推断关联，非单源实测）',
   });
  }
 }
 const states = [req.state, res.state];
 const state = states.includes('fail') ? 'fail' : states.includes('watch') ? 'watch' : states.includes('pass') ? 'pass' : 'unknown';
 return {
  schema: centerTelemetrySchema,
  observedAt,
  revision: `${req.revision}|${res.revision}`,
  state,
  requests: req,
  host: res,
  correlations,
  nodeIds: [...new Set([...(req.nodeIds || []), ...(res.nodeIds || [])])],
 };
}

export function readCenterTelemetry(profileDir, options = {}) {
 const requests = readCoreRequestTelemetry(profileDir, options);
 const host = readHostResourceTelemetry(profileDir, options);
 return summarizeCenterTelemetry({requests, host}, options);
}
