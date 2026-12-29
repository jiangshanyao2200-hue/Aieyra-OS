import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import * as telemetry from './runtime-telemetry.mjs';
import {auditWireRequest, parseWireRequest} from '../Agent/protocol-codec.mjs';
import storagePaths from '../../核心/OS/Contracts/storage/paths.cjs';
import records from '../../核心/OS/Client/Desktop/host/request-records.cjs';

const {readTelemetry, telemetrySchema, projectTurn} = telemetry;

test('Hub and desktop keep image usage but exclude it from chat cache rates',()=>{
 const now=1800000000000;
 const model={at:new Date(now).toISOString(),kind:'model',outcome:'succeeded',input:100,output:20,
  cached:80,usage_status:'reported',reported:true,model:'test',host:'api.example.test'};
 const image={...model,kind:'image_gen',input:900,output:54,cached:0};
 const rows=[model,image],desktop=records.summarize(rows);
 const hub=telemetry.summarizeCoreRequests(rows,{now});
 assert.equal(hub.sampleCount,2);
 assert.equal(hub.usage.reported.input,1000);
 assert.equal(hub.usage.reported.output,74);
 assert.equal(hub.usage.reported.cacheReportedCount,desktop.cacheReported);
 assert.equal(hub.usage.reported.cacheInput,desktop.cacheInput);
 assert.equal(hub.cachePercent,80);
 assert.equal(hub.byHost[0].usage.cacheRate,80);
 assert.equal(hub.byModel[0].usage.cacheRate,80);
 assert.equal(telemetry.summarizeCoreRequests([image],{now}).cachePercent,null);
});

test('only project retained model rows after time filtering, with stable ties across batches',()=>{
 const now=1800000000000,iso=age=>new Date(now-age).toISOString();
 let projected=0;
 const entry=(age,input)=>({at:iso(age),outcome:'succeeded',input,output:0,reported:true,
  get timing(){projected++;return null;}});
 const rows=[entry(0,1),...Array.from({length:900},(_,i)=>entry(800-i%600,9)),
  entry(0,2),entry(0,3),entry(0,4),entry(86400001,9),entry(-60001,9),
  {at:'invalid'},null,{at:iso(500),service_requests:1}];
 const result=telemetry.summarizeCoreRequests(rows,{now,maxRows:2});
 assert.equal(result.truncated,true);
 assert.equal(result.serviceRequests,1);
 assert.equal(result.sampleCount,2);
 assert.equal(result.usage.reported.input,7);
 assert.equal(projected,2);
});

test('gateway telemetry separates cancel, stream_error, failure, unknown usage and TTFT without turning missing fields into zero', () => {
 const body = {model: 'local', input: 'private-prompt-text'};
 const parsed = parseWireRequest({method: 'POST', url: '/v1/responses', body, headers: {}});
 const audit = auditWireRequest(parsed, body);

 // 1) Completed turn WITHOUT upstream usage -> usageStatus='unknown', input/cached/output=null (never 0!).
 const missingUsage = projectTurn({
  seq: 1, state: 'completed', parsed, audit,
  reply: {upstreamStatus: 200, timing: {firstByteMs: 140, firstEventMs: 185, durationMs: 620}},
 });
 assert.equal(missingUsage.outcome, 'succeeded');
 assert.equal(missingUsage.usageStatus, 'unknown');
 assert.equal(missingUsage.input, null, 'missing usage must stay null, never coerced to 0');
 assert.equal(missingUsage.cached, null);
 assert.equal(missingUsage.ttft?.firstByteMs, 140);
 assert.equal(missingUsage.ttft?.firstEventMs, 185);
 assert.equal(missingUsage.ttft?.textMs, null, 'missing textMs must stay null, never 0');

 // 2) Client disconnect -> outcome='cancelled' (distinct from upstream HTTP failure & stream drop).
 const cancelled = projectTurn({
  seq: 2, state: 'client_disconnected', parsed, audit,
  reply: {timing: {durationMs: 95}},
 });
 assert.equal(cancelled.outcome, 'cancelled');
 assert.equal(cancelled.usageStatus, 'unknown');
 assert.equal(cancelled.input, null);
 assert.equal(cancelled.ttft?.firstByteMs, null);

 // 3) Mid-stream SSE error -> outcome='stream_error' and tracked in retries.
 const googleParsed = parseWireRequest({method: 'POST', url: '/v1beta/models/gemini:streamGenerateContent?alt=sse', body: {contents: []}, headers: {}});
 const googleAudit = auditWireRequest(googleParsed, {contents: []});
 const streamDrop = projectTurn({
  seq: 3, state: 'fault_injected', parsed: googleParsed, audit: googleAudit,
  reply: {fault: {status: 503, sse: true}, timing: {firstByteMs: 80, durationMs: 410}},
 });
 assert.equal(streamDrop.outcome, 'stream_error');

 // 4) HTTP 429 retryable failure tracked alongside 503.
 const rateLimited = projectTurn({
  seq: 4, state: 'fault_injected', parsed, audit,
  reply: {fault: {status: 429}},
 });
 assert.equal(rateLimited.outcome, 'failed');

 const signal = readTelemetry({schema: telemetrySchema, turns: [missingUsage, cancelled, streamDrop, rateLimited]});
 assert.equal(signal.state, 'fail');
 assert.equal(signal.outcomes.succeeded, 1);
 assert.equal(signal.outcomes.cancelled, 1);
 assert.equal(signal.outcomes.stream_error, 1);
 assert.equal(signal.outcomes.failed, 1);
 assert.equal(signal.retries.length, 2, 'both 503 stream error and 429 rate limit must appear in retries');
 assert.deepEqual(signal.retries.map(r => r.status), [503, 429]);
 assert.ok(!JSON.stringify(signal).includes('private-prompt-text'));
});

test('summarizeCoreRequests accurately separates TTFT, stream_error/cancel, failure, reported/estimated/unknown usage and retries', () => {
 assert.equal(typeof telemetry.summarizeCoreRequests, 'function', 'summarizeCoreRequests must be exported');
 const now = Date.parse('2026-12-26T10:00:00Z');
 const iso = offsetMs => new Date(now - offsetMs).toISOString();
 const rows = [
  // 1) Attempt 1: zero-output 503 retry, unknown usage, missing first_event_ms
  {
   at: iso(5000), host: 'api.example.test', model: 'gpt-5', kind: 'model:retry:http_503',
   outcome: 'retried', error_category: 'http_503', http_status: 503, attempt: 1, partial_output: false,
   usage_status: 'unknown', reported: false, estimated: false, input: 0, output: 0, cached: null,
   duration_ms: 210, timing: {queue_ms: 5, prepare_ms: 4, connection_ms: 30, first_byte_ms: 205},
  },
  // 2) Attempt 2: recovered reported success with full TTFT
  {
   at: iso(4000), host: 'api.example.test', model: 'gpt-5', kind: 'model',
   outcome: 'succeeded', error_category: null, http_status: null, attempt: 2, partial_output: false,
   usage_status: 'reported', reported: true, estimated: false, input: 1000, output: 120, cached: 600,
   duration_ms: 1400, timing: {queue_ms: 0, prepare_ms: 0, connection_ms: 20, first_byte_ms: 150, first_event_ms: 190, text_ms: 240},
  },
  // 3) Mid-stream EOF drop with partial output & estimated usage (no first_byte_ms like worker mode)
  {
   at: iso(3000), host: 'api.example.test', model: 'gpt-5', kind: 'model',
   outcome: 'stream_error', error_category: 'unexpected_eof', http_status: null, attempt: 1, partial_output: true,
   usage_status: 'estimated', reported: false, estimated: true, input: 800, output: 45, cached: null,
   duration_ms: 950, timing: {first_event_ms: 310, text_ms: 350},
  },
  // 4) Pre-output user cancel with unknown usage and no TTFT milestones
  {
   at: iso(2000), host: 'api.example.test', model: 'gpt-5', kind: 'model',
   outcome: 'cancelled', error_category: 'canceled', http_status: null, attempt: 1, partial_output: false,
   usage_status: 'unknown', reported: false, estimated: false, input: 0, output: 0, cached: null,
   duration_ms: 85,
  },
  // 5) Hard 401 auth failure with unknown usage
  {
   at: iso(1000), host: 'backup.example.test', model: 'gemini-2.5', kind: 'model',
   outcome: 'failed', error_category: 'auth_error', http_status: 401, attempt: 1, partial_output: false,
   usage_status: 'unknown', reported: false, estimated: false, input: 0, output: 0, cached: null,
   duration_ms: 120, timing: {first_byte_ms: 115},
  },
  // 6) Legacy row without outcome field -> must stay unknown (never fabricated as succeeded)
  {
   at: iso(500), host: 'api.example.test', model: 'gpt-5', kind: 'model',
   reported: true, estimated: false, input: 500, output: 50, cached: 100, duration_ms: 600,
  },
 ];

 const report = telemetry.summarizeCoreRequests(rows, {now, windowMs: 60_000});
 assert.equal(report.schema, telemetry.coreTelemetrySchema);
 assert.equal(report.source, 'core-usage-ledger');
 assert.equal(report.freshness, 'fresh');
 assert.equal(report.state, 'fail', 'active hard failures / stream errors must not report pass');
 assert.equal(report.sampleCount, 6);

 assert.deepEqual(report.outcomes, {
  succeeded: 1, retried: 1, stream_error: 1, cancelled: 1, failed: 1, unknown: 1,
 });

 // Reported vs estimated vs unknown strictly separated!
 assert.equal(report.usage.reportedCount, 2);
 assert.equal(report.usage.estimatedCount, 1);
 assert.equal(report.usage.unknownCount, 3);
 assert.equal(report.usage.reported.input, 1500);
 assert.equal(report.usage.reported.output, 170);
 assert.equal(report.usage.reported.cached, 700);
 assert.equal(report.usage.reported.cacheInput, 1500);
 assert.equal(report.usage.reported.cacheRate, 46.67);
 assert.equal(report.usage.estimated.input, 800);
 assert.equal(report.usage.estimated.output, 45);

 // TTFT stats keep missing count separate from observed samples (never coerce missing to 0).
 assert.equal(report.ttft.firstByteMs.samples, 3);
 assert.equal(report.ttft.firstByteMs.missing, 3);
 assert.equal(report.ttft.firstByteMs.p50, 150);
 assert.equal(report.ttft.firstByteMs.max, 205);
 assert.equal(report.ttft.firstEventMs.samples, 2);
 assert.equal(report.ttft.firstEventMs.missing, 4);
 assert.equal(report.ttft.textMs.samples, 2);
 assert.equal(report.ttft.textMs.missing, 4);

 // Retries & errors separated.
 assert.equal(report.retries.attempts, 1);
 assert.equal(report.retries.recoveredCount, 1);
 assert.equal(report.retries.byCategory.http_503, 1);
 assert.equal(report.retries.httpStatuses['503'], 1);
 assert.equal(report.errors.byCategory.unexpected_eof, 1);
 assert.equal(report.errors.byCategory.canceled, 1);
 assert.equal(report.errors.byCategory.auth_error, 1);
 assert.equal(report.errors.httpStatuses['401'], 1);
 assert.equal(report.errors.partialOutputs, 1);
});

test('missing, empty, stale, unknown-only and hostile-secret Core ledgers never fabricate zero consumption, success or leak privacy', t => {
 assert.equal(typeof telemetry.readCoreRequestTelemetry, 'function', 'readCoreRequestTelemetry must be exported');
 const now = Date.parse('2026-12-26T10:00:00Z');

 // 1) Empty profile -> freshness='empty', state='unknown', reported/estimated totals are null (never 0).
 const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-req-empty-'));
 t.after(() => fs.rmSync(emptyDir, {recursive: true, force: true}));
 const empty = telemetry.readCoreRequestTelemetry(emptyDir, {now});
 assert.equal(empty.freshness, 'empty');
 assert.equal(empty.state, 'unknown');
 assert.equal(empty.sampleCount, 0);
 assert.equal(empty.usage.reported.input, null);
 assert.equal(empty.usage.reported.output, null);
 assert.equal(empty.usage.estimated.input, null);
 assert.equal(empty.ttft.firstByteMs.p50, null);

 // 2) All-unknown failed/cancelled rows -> reported/estimated totals stay null (never 0!), state='fail'.
 const unknownOnly = telemetry.summarizeCoreRequests([
  {at: new Date(now - 1000).toISOString(), outcome: 'failed', error_category: 'http_503', http_status: 503, usage_status: 'unknown', input: 0, output: 0, duration_ms: 100},
  {at: new Date(now - 500).toISOString(), outcome: 'cancelled', error_category: 'canceled', usage_status: 'unknown', input: 0, output: 0, duration_ms: 50},
 ], {now});
 assert.equal(unknownOnly.state, 'fail');
 assert.equal(unknownOnly.usage.reportedCount, 0);
 assert.equal(unknownOnly.usage.reported.input, null, 'zero reported samples must keep reported.input=null, never 0');
 assert.equal(unknownOnly.usage.estimated.input, null);
 assert.equal(unknownOnly.usage.unknownCount, 2);

 // 3) Stale ledger (rows older than staleAfterMs) -> freshness='stale', state='unknown' (never 'pass').
 const stale = telemetry.summarizeCoreRequests([
  {at: new Date(now - 72 * 3600 * 1000).toISOString(), outcome: 'succeeded', usage_status: 'reported', reported: true, input: 100, output: 10, duration_ms: 200},
 ], {now, windowMs: 24 * 3600 * 1000});
 assert.equal(stale.freshness, 'stale');
 assert.equal(stale.state, 'unknown');
 assert.equal(stale.sampleCount, 0);
 assert.ok(stale.latestAt);

 // 4) Real Core disk ledger with corrupt lines, hostile secrets, >maxRows truncation & stat-cache reuse.
 const profDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-req-real-'));
 t.after(() => fs.rmSync(profDir, {recursive: true, force: true}));
 const taskDir = path.join(storagePaths.root(profDir, 'tasks'), 'os-tasks', 'sess-alpha');
 fs.mkdirSync(taskDir, {recursive: true});
 const file = path.join(taskDir, 'usage.jsonl');
 const lines = ['{corrupt json line'];
 for (let i = 0; i < 300; i++) {
  lines.push(JSON.stringify({
   session: 'private-session-secret',
   task: 'private-task-id',
   prompt: 'TOP_SECRET_USER_PROMPT',
   usage: {
    at: new Date(now - (300 - i) * 1000).toISOString(),
    kind: 'model',
    outcome: 'succeeded',
    attempt: 1,
    usage_reported: true,
    usage_status: 'reported',
    model: i === 299 ? 'gpt-5 sk-live-secret999999' : 'gpt-5',
    host: i === 299 ? 'https://alice:pw@api.example.test/v1/chat?token=Bearer+abc' : 'api.example.test',
    error_category: 'Bearer sk-should-drop',
    input_tokens: 100,
    output_tokens: 20,
    cached_tokens: 50,
    duration_ms: 400,
    timing: {first_byte_ms: 90, first_event_ms: 110, text_ms: 130},
   },
  }));
 }
 fs.writeFileSync(file, lines.join('\n') + '\n');

 const first = telemetry.readCoreRequestTelemetry(profDir, {now, maxRows: 128});
 assert.equal(first.freshness, 'fresh');
 assert.equal(first.state, 'pass');
 assert.equal(first.sampleCount, 128);
 assert.equal(first.truncated, true);
 assert.equal(first.usage.reportedCount, 128);
 assert.equal(first.usage.reported.input, 12800);
 assert.equal(first.ttft.firstByteMs.p50, 90);
 const serialized = JSON.stringify(first);
 for (const leak of ['TOP_SECRET_USER_PROMPT', 'sk-live-secret', 'alice:pw', 'Bearer', 'private-session-secret', 'private-task-id']) {
  assert.ok(!serialized.includes(leak), 'telemetry output leaked private string: ' + leak);
 }

 // Caching check: repeated read on unchanged ledger must hit cache (0 extra disk reads).
 let reads = 0;
 const origRead = fs.readFileSync;
 t.mock.method(fs, 'readFileSync', (target, ...rest) => {
  if (target === file) reads++;
  return origRead.call(fs, target, ...rest);
 });
 const second = telemetry.readCoreRequestTelemetry(profDir, {now, maxRows: 128});
 assert.equal(second.revision, first.revision);
 assert.equal(reads, 0, 'repeated readCoreRequestTelemetry on unchanged ledger must reuse cache');

 // 5) Invalid / unavailable profile throws nothing -> freshness='unavailable', state='unknown'.
 const bad = telemetry.readCoreRequestTelemetry('', {now});
 assert.equal(bad.freshness, 'unavailable');
 assert.equal(bad.state, 'unknown');

 // 6) Advancing wall-clock time past staleAfterMs on unchanged ledger transitions to stale/unknown with 0 disk reads.
 const aged = telemetry.readCoreRequestTelemetry(profDir, {now: now + 25 * 3600 * 1000, maxRows: 128});
 assert.equal(aged.freshness, 'stale');
 assert.equal(aged.state, 'unknown');
 assert.equal(reads, 0, 'stale re-evaluation must not re-read unchanged ledger from disk');
});

test('summarizeCoreRequests tracks recovery, legacy unknown-only state and multi-file rotation accurately', t => {
 const now = Date.parse('2026-12-26T10:00:00Z');
 const iso = ms => new Date(now - ms).toISOString();

 // Legacy rows with no outcome -> state must stay 'unknown', never 'pass'.
 const legacyOnly = telemetry.summarizeCoreRequests([
  {at: iso(3000), kind: 'model:retry:http_502', estimated: true, input: 0, output: 0, duration_ms: 90},
  {at: iso(2000), reported: true, input: 300, output: 30, duration_ms: 400},
  {at: iso(1000), reported: true, input: 400, output: 40, duration_ms: 420},
 ], {now});
 assert.equal(legacyOnly.state, 'watch');
 assert.equal(legacyOnly.outcomes.retried, 1);
 assert.equal(legacyOnly.outcomes.unknown, 2);
 assert.equal(legacyOnly.outcomes.succeeded, 0);
 assert.equal(legacyOnly.retries.httpStatuses['502'], 1, 'legacy kind=model:retry:http_502 must populate retries.httpStatuses');
 assert.equal(legacyOnly.usage.reported.input, 700);
 // Pure legacy unknown rows with zero retries stay state='unknown'.
 assert.equal(telemetry.summarizeCoreRequests([
  {at: iso(2000), reported: true, input: 300, output: 30, duration_ms: 400},
 ], {now}).state, 'unknown');

 // 1 failure followed by 2 successes -> still 'fail'; 3 consecutive trailing successes -> 'watch' (recovered, prior error kept).
 const base = [
  {at: iso(5000), outcome: 'failed', error_category: 'http_503', http_status: 503, usage_status: 'unknown', duration_ms: 120},
  {at: iso(4000), outcome: 'succeeded', usage_status: 'reported', reported: true, input: 100, output: 10, duration_ms: 200},
  {at: iso(3000), outcome: 'succeeded', usage_status: 'reported', reported: true, input: 100, output: 10, duration_ms: 200},
 ];
 assert.equal(telemetry.summarizeCoreRequests(base, {now}).state, 'fail');
 const recovered = telemetry.summarizeCoreRequests([
  ...base,
  {at: iso(2000), outcome: 'succeeded', usage_status: 'reported', reported: true, input: 100, output: 10, duration_ms: 200},
 ], {now});
 assert.equal(recovered.state, 'watch', '3 consecutive successes after failure transitions to watch without erasing prior failure');
 assert.equal(recovered.outcomes.failed, 1);
 assert.equal(recovered.outcomes.succeeded, 3);

 // Reads across both usage.old.jsonl and usage.jsonl in a real profile directory.
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-req-rot-'));
 t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
 const convDir = storagePaths.root(dir, 'conversations');
 fs.mkdirSync(convDir, {recursive: true});
 fs.writeFileSync(path.join(convDir, 'usage.old.jsonl'), JSON.stringify({
  usage: {at: iso(6000), kind: 'model:retry:http_429', outcome: 'retried', error_category: 'http_429', http_status: 429, attempt: 1, usage_status: 'unknown', usage_reported: false, input_tokens: 0, output_tokens: 0, duration_ms: 90},
 }) + '\n');
 fs.writeFileSync(path.join(convDir, 'usage.jsonl'), JSON.stringify({
  usage: {at: iso(1000), kind: 'model', outcome: 'succeeded', attempt: 2, usage_status: 'reported', usage_reported: true, input_tokens: 250, output_tokens: 40, cached_tokens: 100, duration_ms: 350, timing: {first_byte_ms: 70, first_event_ms: 95, text_ms: 110}},
 }) + '\n');
 const both = telemetry.readCoreRequestTelemetry(dir, {now});
 assert.equal(both.freshness, 'fresh');
 assert.equal(both.state, 'watch');
 assert.equal(both.sampleCount, 2);
 assert.equal(both.retries.attempts, 1);
 assert.equal(both.retries.recoveredCount, 1);
 assert.equal(both.retries.httpStatuses['429'], 1);
 assert.equal(both.usage.reportedCount, 1);
 assert.equal(both.usage.unknownCount, 1);
 assert.equal(both.usage.reported.input, 250);
 assert.equal(both.usage.reported.cacheRate, 40);
 assert.equal(both.ttft.firstByteMs.samples, 1);
 assert.equal(both.ttft.firstByteMs.missing, 1);
});

test('summarizeHostResources and readHostResourceTelemetry fuse center/telemetry.json storage, network and resource anomalies without leaking privacy', t => {
 assert.equal(typeof telemetry.summarizeHostResources, 'function', 'summarizeHostResources must be exported');
 assert.equal(typeof telemetry.readHostResourceTelemetry, 'function', 'readHostResourceTelemetry must be exported');
 const now = Date.parse('2026-12-26T10:00:00Z');

 // 1) Empty / missing telemetry.json -> empty/unknown (never pass or 0).
 const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-host-empty-'));
 t.after(() => fs.rmSync(emptyDir, {recursive: true, force: true}));
 const empty = telemetry.readHostResourceTelemetry(emptyDir, {now});
 assert.equal(empty.schema, telemetry.hostTelemetrySchema);
 assert.equal(empty.freshness, 'empty');
 assert.equal(empty.state, 'unknown');
 assert.equal(empty.resources.memoryUsedPercent, null);
 assert.equal(empty.resources.diskAvailableBytes, null);

 // 2) Real center/telemetry.json with storage/network/resource anomalies + hostile privacy strings.
 const profDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-host-real-'));
 t.after(() => fs.rmSync(profDir, {recursive: true, force: true}));
 const centerDir = path.join(profDir, 'center');
 fs.mkdirSync(centerDir, {recursive: true});
 const file = path.join(centerDir, 'telemetry.json');
 fs.writeFileSync(file, JSON.stringify({
  host: {
   observedAt: new Date(now - 3000).toISOString(),
   resourceState: 'fail',
   hardware: {
    cpu: {utilizationPercent: 95.4, logicalCores: 8},
    memory: {totalBytes: 16 * 1024 ** 3, freeBytes: 256 * 1024 ** 2, usedPercent: 98.44},
    disk: {totalBytes: 100 * 1024 ** 3, availableBytes: 512 * 1024 ** 2, usedPercent: 99.5},
   },
   network: {externalInterfaces: 0, ipv4Up: false, ipv6Up: false, loopbackUp: true, secretIp: '192.168.1.99'},
   processCount: 12,
   totalResidentBytes: 4.5 * 1024 ** 3,
   sources: {
    cpu: {state: 'measured'},
    memory: {state: 'measured'},
    disk: {state: 'measured'},
    network: {state: 'measured'},
    processes: {state: 'measured'},
   },
   anomalies: [
    {code: 'disk_critical', category: 'storage', severity: 'critical', nodeId: 'core.storage', detail: 'C:\\Users\\alice\\secret disk low'},
    {code: 'network_offline', category: 'network', severity: 'warning', nodeId: 'core.provider', detail: '192.168.1.99 offline sk-secret123456'},
   ],
  },
 }));

 const report = telemetry.readHostResourceTelemetry(profDir, {now, staleAfterMs: 60_000});
 assert.equal(report.freshness, 'fresh');
 assert.equal(report.state, 'fail');
 assert.equal(report.storage.state, 'fail');
 assert.equal(report.network.state, 'watch');
 assert.equal(report.resources.state, 'fail');
 assert.equal(report.resources.cpuPercent, 95.4);
 assert.equal(report.resources.memoryUsedPercent, 98.44);
 assert.equal(report.storage.diskUsedPercent, 99.5);
 assert.equal(report.network.externalInterfaces, 0);
 assert.ok(report.anomalies.some(a => a.code === 'disk_critical'));
 assert.ok(report.anomalies.some(a => a.code === 'network_offline'));

 const serialized = JSON.stringify(report);
 for (const secret of ['192.168.1.99', 'C:\\Users\\alice', 'sk-secret123456']) {
  assert.ok(!serialized.includes(secret), 'host telemetry leaked private detail: ' + secret);
 }

 // 3) Cache reuse on unchanged file + stale transition when clock advances (0 disk reads).
 let reads = 0;
 const origRead = fs.readFileSync;
 t.mock.method(fs, 'readFileSync', (target, ...rest) => {
  if (target === file) reads++;
  return origRead.call(fs, target, ...rest);
 });
 const again = telemetry.readHostResourceTelemetry(profDir, {now, staleAfterMs: 60_000});
 assert.equal(again.revision, report.revision);
 const aged = telemetry.readHostResourceTelemetry(profDir, {now: now + 120_000, staleAfterMs: 60_000});
 assert.equal(aged.freshness, 'stale');
 assert.equal(aged.state, 'unknown');
 assert.equal(reads, 0, 'unchanged center/telemetry.json must hit stat cache');
});

test('readCoreRequestTelemetry binds unified profiles directly, throttles NTFS dir scans, and readCenterTelemetry separates measured facts from inferred correlations', t => {
 assert.equal(typeof telemetry.readCenterTelemetry, 'function', 'readCenterTelemetry must be exported');
 const now = Date.parse('2026-12-26T10:00:00Z');
 const unified = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-unified-direct-'));
 t.after(() => fs.rmSync(unified, {recursive: true, force: true}));
 fs.mkdirSync(path.join(unified, 'Config'), {recursive: true});
 fs.mkdirSync(path.join(unified, 'Sessions', 'conversations'), {recursive: true});
 fs.mkdirSync(path.join(unified, 'center'), {recursive: true});
 fs.writeFileSync(path.join(unified, 'Config', 'config.json'), '{}');
 fs.writeFileSync(path.join(unified, '.aieyra-userdata.json'), JSON.stringify({
  schema: 'aieyra.user-data/1', id: 'b'.repeat(32), state: 'ready', config: 'Config/config.json',
 }));
 fs.writeFileSync(path.join(unified, 'Sessions', 'conversations', 'usage.jsonl'), [
  JSON.stringify({usage: {at: new Date(now - 3000).toISOString(), kind: 'model', outcome: 'failed', error_category: 'temporary_network', attempt: 1, usage_status: 'unknown', usage_reported: false, input_tokens: 0, output_tokens: 0, duration_ms: 400, host: 'api.example.test', model: 'gpt-5'}}),
  JSON.stringify({usage: {at: new Date(now - 1000).toISOString(), kind: 'model', outcome: 'succeeded', attempt: 1, usage_status: 'reported', usage_reported: true, input_tokens: 200, output_tokens: 30, duration_ms: 6200, host: 'api.example.test', model: 'gpt-5', timing: {first_byte_ms: 5600, first_event_ms: 5800}}}),
 ].join('\n') + '\n');
 fs.writeFileSync(path.join(unified, 'center', 'telemetry.json'), JSON.stringify({
  host: {
   observedAt: new Date(now - 500).toISOString(),
   hardware: {
    cpu: {utilizationPercent: 95, logicalCores: 8},
    memory: {totalBytes: 16 * 1024 ** 3, freeBytes: 1 * 1024 ** 3, usedPercent: 93.75},
    disk: {totalBytes: 100 * 1024 ** 3, availableBytes: 40 * 1024 ** 3, usedPercent: 60},
   },
   network: {externalInterfaces: 0, ipv4Up: false, ipv6Up: false, loopbackUp: true},
   processCount: 8,
   totalResidentBytes: 512 * 1024 ** 2,
  },
 }));

 // Direct call without going through desktop-status must still discover Sessions/conversations/usage.jsonl.
 const first = telemetry.readCoreRequestTelemetry(unified, {now, minStatIntervalMs: 1000});
 assert.equal(first.freshness, 'fresh', 'direct readCoreRequestTelemetry must auto-bind ready unified profile');
 assert.equal(first.sampleCount, 2);

 // The host only enumerates existing task directories. Measure this profile
 // specifically so probing another profile cannot satisfy the force check.
 const taskRoot = path.join(storagePaths.root(unified, 'tasks'), 'os-tasks');
 fs.mkdirSync(taskRoot, {recursive: true});
 let readdirs = 0;
 const origReaddir = fs.readdirSync;
 t.mock.method(fs, 'readdirSync', (...args) => {
  if (args[0] === taskRoot) readdirs++;
  return origReaddir.apply(fs, args);
 });
 const burst = telemetry.readCoreRequestTelemetry(unified, {now: now + 200, minStatIntervalMs: 1000});
 assert.equal(burst.sampleCount, 2);
 assert.equal(readdirs, 0, 'burst calls within minStatIntervalMs must skip NTFS directory scans');

 // A tampered absolute marker.config path in .aieyra-userdata.json must fail closed safely without crashing or trusting redirected config.
 const absProf = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-unified-abs-'));
 t.after(() => fs.rmSync(absProf, {recursive: true, force: true}));
 const absCfg = path.join(absProf, 'Config', 'config.json');
 fs.mkdirSync(path.dirname(absCfg), {recursive: true});
 fs.mkdirSync(path.join(absProf, 'Sessions', 'conversations'), {recursive: true});
 fs.writeFileSync(absCfg, '{}');
 fs.writeFileSync(path.join(absProf, '.aieyra-userdata.json'), JSON.stringify({
  schema: 'aieyra.user-data/1', id: 'c'.repeat(32), state: 'ready', config: absCfg,
 }));
 fs.writeFileSync(path.join(absProf, 'Sessions', 'conversations', 'usage.jsonl'), JSON.stringify({
  usage: {at: new Date(now - 500).toISOString(), kind: 'model', outcome: 'succeeded', attempt: 1, usage_status: 'reported', usage_reported: true, input_tokens: 120, output_tokens: 20, duration_ms: 300, host: 'api.example.test', model: 'gpt-5'},
 }) + '\n');
 const absRead = telemetry.readCoreRequestTelemetry(absProf, {now, force: true});
 assert.equal(absRead.freshness, 'empty');
 assert.equal(absRead.sampleCount, 0);

 // Explicit force:true re-checks immediately.
 telemetry.readCoreRequestTelemetry(unified, {now: now + 200, minStatIntervalMs: 1000, force: true});
 assert.ok(readdirs >= 1, 'force:true must re-scan ledger directory');

 // Composite telemetry separates measured sources from inferred cross-signal correlations.
 const composite = telemetry.readCenterTelemetry(unified, {now});
 assert.equal(composite.schema, telemetry.centerTelemetrySchema);
 assert.equal(composite.requests.freshness, 'fresh');
 assert.equal(composite.host.freshness, 'fresh');
 assert.equal(composite.state, 'fail');
 const corrCodes = new Set(composite.correlations.map(c => c.code));
 assert.ok(corrCodes.has('request_failure_with_offline_network'));
 assert.ok(corrCodes.has('high_ttft_under_host_pressure'));
 assert.ok(composite.correlations.every(c => c.inferred === true && c.basis === 'cross_signal'));

 // Stale counterexample: stale data must NEVER emit cross-signal inferences.
 const staleComposite = telemetry.readCenterTelemetry(unified, {now: now + 48 * 3600 * 1000});
 assert.equal(staleComposite.state, 'unknown');
 assert.deepEqual(staleComposite.correlations, [], 'stale signals must not fabricate inferred correlations');
});

test('future-dated host/Core samples are never marked fresh or pass, and unknown anomaly codes use fixed summaries without untrusted detail text', () => {
 const now = Date.parse('2026-12-26T10:00:00Z');
 const futureIso = new Date(now + 24 * 3600 * 1000).toISOString();

 // 1) Future +24h host sample must NOT report fresh/pass/ageMs=0.
 const futureHost = telemetry.summarizeHostResources({
  host: {
   observedAt: futureIso,
   hardware: {
    cpu: {utilizationPercent: 12, logicalCores: 8},
    memory: {totalBytes: 16 * 1024 ** 3, freeBytes: 8 * 1024 ** 3, usedPercent: 50},
    disk: {totalBytes: 100 * 1024 ** 3, availableBytes: 50 * 1024 ** 3, usedPercent: 50},
   },
   network: {externalInterfaces: 1, ipv4Up: true, ipv6Up: false, loopbackUp: true},
   processCount: 4,
   totalResidentBytes: 256 * 1024 ** 2,
  },
 }, {now});
 assert.notEqual(futureHost.freshness, 'fresh', 'future +24h host sample must never be marked fresh');
 assert.equal(futureHost.freshness, 'unavailable');
 assert.equal(futureHost.state, 'unknown', 'future +24h host sample must never report pass');
 assert.equal(futureHost.ageMs, null, 'future +24h host sample must not report ageMs=0');
 assert.equal(futureHost.sampledAt, null);

 // 2) Future +24h Core ledger rows must NOT report fresh/pass or leak future timestamp.
 const futureCore = telemetry.summarizeCoreRequests([
  {at: futureIso, outcome: 'succeeded', usage_status: 'reported', reported: true, input: 100, output: 10, duration_ms: 120},
 ], {now});
 assert.equal(futureCore.freshness, 'unavailable');
 assert.equal(futureCore.state, 'unknown');
 assert.equal(futureCore.sampleCount, 0);
 assert.equal(futureCore.ageMs, null);
 assert.equal(futureCore.latestAt, null);

 // 3) Unknown anomaly code='new_sensor' must use fixed category summary, never untrusted detail text (passwords/Unix paths/Windows paths).
 const withUnknownCode = telemetry.summarizeHostResources({
  host: {
   observedAt: new Date(now - 1000).toISOString(),
   hardware: {
    cpu: {utilizationPercent: 10, logicalCores: 8},
    memory: {totalBytes: 16 * 1024 ** 3, freeBytes: 8 * 1024 ** 3, usedPercent: 50},
    disk: {totalBytes: 100 * 1024 ** 3, availableBytes: 50 * 1024 ** 3, usedPercent: 50},
   },
   network: {externalInterfaces: 1, ipv4Up: true, ipv6Up: false, loopbackUp: true},
   anomalies: [
    {code: 'new_sensor', category: 'resource', severity: 'warning', nodeId: 'hub.desktop-host', detail: 'password=hunter2-secret /home/alice/.ssh/id_rsa C:\\Users\\bob\\vault.key'},
    {code: 'new_disk_probe', category: 'storage', severity: 'warning', nodeId: 'core.storage', detail: 'token=raw-secret-val /var/private/db'},
    {code: 'new_net_probe', category: 'network', severity: 'warning', nodeId: 'core.provider', detail: 'proxy_pass=xyz /etc/hosts'},
   ],
  },
 }, {now});
 assert.equal(withUnknownCode.freshness, 'fresh');
 assert.equal(withUnknownCode.state, 'watch');
 assert.equal(withUnknownCode.anomalies.length, 3);
 assert.equal(withUnknownCode.anomalies[0].detail, '宿主资源异常');
 assert.equal(withUnknownCode.anomalies[1].detail, '存储资源异常');
 assert.equal(withUnknownCode.anomalies[2].detail, '网络资源异常');
 const serialized = JSON.stringify(withUnknownCode);
 for (const secret of ['hunter2-secret', 'password=', '/home/alice', 'id_rsa', 'vault.key', 'raw-secret-val', '/var/private', 'proxy_pass', '/etc/hosts']) {
  assert.ok(!serialized.includes(secret), 'unknown anomaly detail leaked untrusted string: ' + secret);
 }

 // 4) Counterexample: minor clock skew within +60s tolerance stays fresh and valid.
 const minorSkew = telemetry.summarizeHostResources({
  host: {
   observedAt: new Date(now + 15_000).toISOString(),
   hardware: {
    cpu: {utilizationPercent: 20, logicalCores: 8},
    memory: {totalBytes: 16 * 1024 ** 3, freeBytes: 8 * 1024 ** 3, usedPercent: 50},
    disk: {totalBytes: 100 * 1024 ** 3, availableBytes: 50 * 1024 ** 3, usedPercent: 50},
   },
   network: {externalInterfaces: 1, ipv4Up: true, ipv6Up: false, loopbackUp: true},
  },
 }, {now});
 assert.equal(minorSkew.freshness, 'fresh');
 assert.equal(minorSkew.state, 'pass');
});

test('summarizeCoreRequests exposes explicit recovery state, partialOutputs and retry counts for Center-to-Frontend pipeline', () => {
 const now = Date.parse('2026-12-26T12:00:00Z');
 const iso = ms => new Date(now - ms).toISOString();
 const rows = [
  {at: iso(7000), host: 'api.example.test', model: 'gpt-5', kind: 'model:retry:http_503', outcome: 'retried', error_category: 'http_503', http_status: 503, attempt: 1, usage_status: 'unknown', input: 0, output: 0, duration_ms: 190},
  {at: iso(6000), host: 'api.example.test', model: 'gpt-5', kind: 'model', outcome: 'failed', error_category: 'http_502', http_status: 502, attempt: 1, usage_status: 'unknown', input: 0, output: 0, duration_ms: 220},
  {at: iso(5000), host: 'api.example.test', model: 'gpt-5', kind: 'model', outcome: 'stream_error', error_category: 'unexpected_eof', attempt: 1, partial_output: true, usage_status: 'estimated', estimated: true, input: 600, output: 45, duration_ms: 820, timing: {first_byte_ms: 160}},
  {at: iso(4000), host: 'api.example.test', model: 'gpt-5', kind: 'model', outcome: 'succeeded', attempt: 2, usage_status: 'reported', reported: true, input: 1000, output: 120, cached: 500, duration_ms: 910, timing: {first_byte_ms: 140, first_event_ms: 180}},
  {at: iso(3000), host: 'api.example.test', model: 'gpt-5', kind: 'model', outcome: 'succeeded', attempt: 1, usage_status: 'reported', reported: true, input: 900, output: 110, cached: 450, duration_ms: 860, timing: {first_byte_ms: 130, first_event_ms: 170}},
  {at: iso(2000), host: 'api.example.test', model: 'gpt-5', kind: 'model', outcome: 'succeeded', attempt: 1, usage_status: 'reported', reported: true, input: 950, output: 115, cached: 475, duration_ms: 880, timing: {first_byte_ms: 135, first_event_ms: 175}},
 ];
 const res = telemetry.summarizeCoreRequests(rows, {now});
 assert.equal(res.freshness, 'fresh');
 assert.equal(res.state, 'watch');
 assert.equal(res.recovery?.recovered, true, '3 trailing successes after hard faults must report recovery.recovered=true');
 assert.equal(res.recovery?.trailingSucceeded, 3);
 assert.equal(res.recovery?.priorHardFaults, 2);
 assert.equal(res.recovery?.recoveredRetries, 1);
 assert.equal(res.errors.partialOutputs, 1);
 assert.match(res.summary, /部分输出 1/);
 assert.match(res.summary, /失败后已恢复/);

 // Counterexample: stale ledger must NOT report recovered=true
 const stale = telemetry.summarizeCoreRequests(rows, {now: now + 48 * 3600 * 1000});
 assert.equal(stale.freshness, 'stale');
 assert.equal(stale.recovery?.recovered, false);
});

test('summarizeCoreRequests keeps half-missing, negative, and incompleteUsage rows strictly unknown without fabricating zero tokens', () => {
 const now = Date.parse('2026-12-26T12:30:00Z');
 const iso = ms => new Date(now - ms).toISOString();
 const rows = [
  {at: iso(3000), host: 'api.example.test', model: 'gpt-5', kind: 'model', outcome: 'succeeded', usage_reported: true, input_tokens: 1200, output_tokens: null},
  {at: iso(2000), host: 'api.example.test', model: 'gpt-5', kind: 'model', outcome: 'succeeded', usage_status: 'reported', input: 1200, output: -5},
  {at: iso(1000), host: 'api.example.test', model: 'gpt-5', kind: 'model', outcome: 'succeeded', reported: true, input: 1200, output: 0, incompleteUsage: true},
 ];
 const res = telemetry.summarizeCoreRequests(rows, {now});
 assert.equal(res.sampleCount, 3);
 assert.equal(res.usage.unknownCount, 3);
 assert.equal(res.usage.reportedCount, 0);
 assert.equal(res.usage.estimatedCount, 0);
 assert.equal(res.usage.reported.input, null);
 assert.equal(res.usage.reported.output, null);
 assert.equal(res.latest.usageStatus, 'unknown');
 assert.equal(res.usage.estimated.input, null);
 assert.equal(res.usage.estimated.output, null);
});
