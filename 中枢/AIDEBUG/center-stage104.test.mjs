import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

import { parseFlags } from '../Agent/cli.mjs';
import { CoreClient } from '../Agent/shell-client.mjs';
import { synthesizeHealPlan } from './self-heal.mjs';
import { defaultDocForNode, moduleDocument } from './module-ledger.mjs';
import { readings } from './situation.mjs';
import { enqueue, tryEnter, recordReplay, claimOrphanedCollected, leave } from './link-queue.mjs';
import { approvePlan } from '../Core/tools/growth-center.mjs';
import { exportSanitizedBaseline } from '../Core/tools/os-growth-sync.mjs';

test('CLI parseFlags parses --flag=false strictly without inverting security booleans', () => {
  const { flags } = parseFlags(['--allow-live-write=false', '--enable-sandbox=false', '--no-local=true']);
  assert.equal(flags['allow-live-write'], false);
  assert.equal(flags['enable-sandbox'], false);
  assert.equal(flags['no-local'], true);

  assert.throws(() => parseFlags(['--allow-live-write=maybe']), /布尔参数/);
});

test('CoreClient rejects non-loopback or credentialed RPC URLs to prevent SSRF/token exfiltration', () => {
  assert.throws(() => new CoreClient({ url: 'https://evil.example/rpc', token: 't' }), /回环|http/);
  assert.throws(() => new CoreClient({ url: 'http://10.0.0.5:8080/rpc', token: 't' }), /回环/);
  assert.throws(() => new CoreClient({ url: 'http://user:pass@127.0.0.1:8080/rpc', token: 't' }), /无凭据/);

  const ok = new CoreClient({ url: 'http://127.0.0.1:19999/rpc', token: 'tok' });
  assert.equal(ok.url, 'http://127.0.0.1:19999/rpc');
});

test('module-ledger blocks kb: path traversal outside knowledgeDir', () => {
  assert.throws(() => defaultDocForNode('kb:../../../AGENTS.md'), /越界|非法/);
  assert.throws(() => moduleDocument('kb:../../../package.json', 0), /越界|非法/);
});

test('self-heal surfaces live sense.outcomes alerts, delivery alerts, and steady rising trends', () => {
  const graph = { nodes: { 'desktop.ipc': { id: 'desktop.ipc', label: '桌面 IPC', source: { file: '核心/OS/Client/Desktop/host/bridge.cjs' } } } };
  const plan = synthesizeHealPlan({
    graph,
    sense: {
      online: true,
      signals: [
        { node: 'desktop.ipc', kind: 'input', status: 'steady', rising: true, value: 45, threshold: 60, unit: 'ms' },
      ],
      outcomes: [
        { node: 'desktop.ipc', kind: 'controls', result: 'overlap', status: 'alert' },
      ],
      delivery: { tone: 'bad', summary: '作品交付超时' },
    },
  });
  assert.ok(plan.items.some(i => i.category === 'perf_anomaly' && i.origin === 'sense'), 'must capture rising steady trend');
  assert.ok(plan.items.some(i => i.category === 'runtime_outcome' && i.priority === 'P0'), 'must capture outcome alert');
  assert.ok(plan.items.some(i => i.category === 'runtime_delivery' && i.priority === 'P0'), 'must capture delivery alert');
});

test('situation readings() does not coerce anomalies <= null to true', () => {
  const now = Date.now();
  const rows = readings({
    enabled: true,
    rows: [{ node: 'hub.map', kind: 'frame', last: 12, at: now, status: 'steady', n: null, anomalies: 0 }],
  }, now);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].n, null);
  assert.equal(rows[0].anomalies, null);
});

test('link-queue releases bound collected rows when publisher leaves or crashes', (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage104-lq-'));
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
  const dbFile = path.join(tmpDir, 'queue.sqlite3');

  const t1 = enqueue(dbFile, 'replay', 'center');
  const t2 = enqueue(dbFile, 'replay', 'home');
  assert.equal(tryEnter(t1), true);
  assert.equal(tryEnter(t2), true);
  recordReplay(t1, { phase: 'capturing', build: 'b1', scenario: 's1' });
  recordReplay(t2, { phase: 'capturing', build: 'b1', scenario: 's1' });

  // t1 finishes while t2 is still capturing -> collected
  assert.equal(recordReplay(t1, { phase: 'ready', build: 'b1', scenario: 's1' }), 'collected');
  // t2 becomes publisher and binds t1's collected row
  assert.equal(recordReplay(t2, { phase: 'ready', build: 'b1', scenario: 's1' }), 'publishing');
  // t2 leaves without marking published (simulating abrupt exit/leave)
  leave(t2, 'failed');

  // A new peer t3 can now claim the orphaned collected row
  const t3 = enqueue(dbFile, 'replay', 'settings');
  assert.equal(tryEnter(t3), true);
  assert.equal(claimOrphanedCollected(t3, { build: 'b1', scenario: 's1' }), true);
  leave(t3, 'passed');
  leave(t1, 'passed');
});

test('growth-center approvePlan requires non-empty account and os-growth-sync treeSha256 is unambiguously framed', (t) => {
  const { privateKey } = crypto.generateKeyPairSync('ed25519');
  const draft = { title: 't', summary: 's', acceptance: 'a', tasks: [{ title: 'x', paths: ['a.js'] }] };
  const review = { approve: true, assessment: 'ok', impact: [{ path: 'a.js' }] };
  assert.throws(() => approvePlan({ device: 'd', seat: 1 }, draft, review, privateKey), /中枢核验/);

  // Two distinct file sets whose path+content concatenations match without trailing '\0'
  const d1 = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-sync-a-'));
  const d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-sync-b-'));
  t.after(() => {
    fs.rmSync(d1, { recursive: true, force: true });
    fs.rmSync(d2, { recursive: true, force: true });
  });
  fs.mkdirSync(path.join(d1, '中枢', 'UI'), { recursive: true });
  fs.mkdirSync(path.join(d2, '中枢', 'UI'), { recursive: true });
  fs.writeFileSync(path.join(d1, '中枢', 'UI', 'a.mjs'), 'foo中枢/UI/');
  fs.writeFileSync(path.join(d1, '中枢', 'UI', 'b.mjs'), 'bar');
  fs.writeFileSync(path.join(d2, '中枢', 'UI', 'a.mjs'), 'foo');
  fs.writeFileSync(path.join(d2, '中枢', 'UI', 'b.mjs'), '中枢/UI/bar');
  const r1 = exportSanitizedBaseline({ root: d1, dryRun: true });
  const r2 = exportSanitizedBaseline({ root: d2, dryRun: true });
  assert.notEqual(r1.treeSha256, r2.treeSha256);
});
