import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Readable, Writable } from 'node:stream';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { OSWindowShell } from '../UI/os-window-shell.mjs';
import { paintRoleRing } from '../UI/role-identity.mjs';
import { BrainGateway, BrainGatewayClient } from '../Agent/brain-gateway.mjs';
import { isReadOnlyRpc } from '../Agent/shell-client.mjs';
import { createCenterMcpServer, runStdioMcpServer } from '../Agent/mcp-server.mjs';
import { enqueue, tryEnter, enter, leave, recordReplay, queueStatus } from './link-queue.mjs';
import { inspectConfigHealth } from './runtime-health.mjs';
import { synthesizeHealPlan } from './self-heal.mjs';
import { reviewList } from './cultivation-review.mjs';
import { openCultivation } from './cultivation-store.mjs';
import { buildCoreStatusModel } from './insights.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('OSWindowShell stacked modals do not inert the newly mounted topmost modal when MutationObserver fires', async () => {
  const observers = [];
  class FakeMutationObserver {
    constructor(cb) { this.cb = cb; this.active = false; observers.push(this); }
    observe() { this.active = true; }
    disconnect() { this.active = false; }
    emit(records) { if (this.active) this.cb(records); }
  }
  const makeEl = (tag) => {
    const el = {
      tagName: tag.toUpperCase(),
      nodeType: 1,
      className: '',
      tabIndex: 0,
      inert: false,
      isConnected: true,
      dataset: {},
      attrs: new Map(),
      children: [],
      parentNode: null,
      style: {},
      setAttribute(k, v) {
        this.attrs.set(k, String(v));
        if (k === 'data-canvas-modal') this.dataset.canvasModal = String(v);
      },
      hasAttribute(k) { return this.attrs.has(k) || (k === 'data-canvas-modal' && Object.hasOwn(this.dataset, 'canvasModal')); },
      append(...nodes) {
        for (const n of nodes) {
          n.parentNode = this;
          this.children.push(n);
        }
        if (this === parent) {
          for (const obs of [...observers]) obs.emit([{ addedNodes: nodes }]);
        }
      },
      addEventListener() {},
      removeEventListener() {},
      contains() { return false; },
      focus() {},
      querySelectorAll() { return []; },
      remove() {
        const idx = this.parentNode?.children?.indexOf(this) ?? -1;
        if (idx >= 0) this.parentNode.children.splice(idx, 1);
      },
    };
    return el;
  };
  const doc = {
    defaultView: { MutationObserver: FakeMutationObserver },
    activeElement: null,
    createElement: makeEl,
  };
  const parent = makeEl('div');
  parent.ownerDocument = doc;
  const bg = makeEl('main');
  parent.append(bg);

  const w1 = OSWindowShell({ parent, label: 'first', modal: true });
  assert.equal(bg.inert, true);
  assert.equal(w1.layer.inert, false);
  assert.equal(w1.layer.dataset.canvasModal, '');

  const w2 = OSWindowShell({ parent, label: 'second', modal: true });
  assert.equal(w2.layer.dataset.canvasModal, '');
  assert.equal(w2.layer.inert, false, 'topmost stacked modal must NEVER be marked inert by lower modal MutationObserver');
  assert.equal(w1.layer.inert, true, 'lower modal should be inerted by topmost modal');

  w2.destroy();
  assert.equal(w1.layer.inert, false);
  w1.destroy();
  assert.equal(bg.inert, false);
});

test('role-identity safeAvatarSource rejects backslash UNC network-path references', () => {
  const makeNode = (tag = 'span') => {
    const n = {
      tagName: tag.toUpperCase(),
      className: '',
      dataset: {},
      attrs: new Map(),
      children: [],
      parentNode: null,
      style: {
        map: new Map(),
        getPropertyValue(k) { return this.map.get(k) || ''; },
        setProperty(k, v) { this.map.set(k, String(v)); },
        removeProperty(k) { this.map.delete(k); },
      },
      classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
      setAttribute(k, v) { this.attrs.set(k, String(v)); },
      getAttribute(k) { return this.attrs.get(k); },
      removeAttribute(k) { this.attrs.delete(k); },
      append(...items) { for (const x of items) { x.parentNode = this; this.children.push(x); } },
      replaceChildren(...items) { this.children = []; this.append(...items); },
      insertAdjacentHTML() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
    };
    return n;
  };
  const doc = {
    hidden: false,
    body: { dataset: {} },
    defaultView: {},
    createElement: makeNode,
  };

  for (const malicious of [
    '\\\\attacker.example\\share\\a.png',
    '/\\attacker.example/share/a.png',
    '\\/attacker.example/share/a.png',
    'file:///\\\\attacker.example\\share\\a.png',
    'file:////attacker.example/share/a.png',
  ]) {
    const ring = makeNode('span');
    paintRoleRing(ring, { name: 'Eyra', avatar: malicious }, 'idle', doc);
    const hasImg = JSON.stringify(ring, (k, v) => k === 'parentNode' ? undefined : v).includes('attacker.example');
    assert.equal(hasImg, false, `avatar source ${malicious} must be rejected`);
  }

  // Safe relative path and data:image/png still work
  const safeRing = makeNode('span');
  paintRoleRing(safeRing, { name: 'Eyra', avatar: 'assets/avatar.png' }, 'idle', doc);
  const serialized = JSON.stringify(safeRing, (k, v) => k === 'parentNode' ? undefined : v);
  assert.ok(serialized.includes('assets/avatar.png'));
});

test('BrainGatewayClient rejects non-loopback origins and redirects; BrainGateway blocks localhost/[::1] self-loop', async (t) => {
  for (const bad of ['https://attacker.example', 'http://attacker.example:8080', 'http://user:pass@127.0.0.1:9999', 'file:///etc/passwd', '']) {
    assert.throws(() => new BrainGatewayClient({ origin: bad, token: 't' }), /gateway_origin/);
  }

  // Redirect on loopback must be rejected (redirect: 'error')
  const redirSrv = http.createServer((_req, res) => {
    res.writeHead(307, { Location: 'https://attacker.example/steal' });
    res.end();
  });
  await new Promise(r => redirSrv.listen(0, '127.0.0.1', r));
  t.after(() => new Promise(r => redirSrv.close(r)));
  const redirClient = new BrainGatewayClient({ origin: `http://127.0.0.1:${redirSrv.address().port}`, token: 'secret' });
  await assert.rejects(() => redirClient.health());

  // BrainGateway POST /bridge/mode blocks localhost and [::1] self-loop aliases
  const gw = new BrainGateway({ mode: 'interactive' });
  const info = await gw.start();
  t.after(() => gw.stop());
  const client = new BrainGatewayClient(info);
  for (const selfUrl of [`http://localhost:${info.port}`, `http://[::1]:${info.port}`]) {
    await assert.rejects(() => client.setMode({ mode: 'proxy', upstream: selfUrl }), /upstream_self_loop_forbidden/);
  }
});

test('Agent/cli.mjs eco verify --run=false succeeds after boolean flag parsing', (t) => {
  const cliPath = path.join(repoRoot, '中枢', 'Agent', 'cli.mjs');
  const tmpProfile = makeTemp(t, 'cli-s110-');
  const res = spawnSync(process.execPath, [cliPath, 'eco', 'verify', '--run=false', '--profile-dir', tmpProfile, '中枢/Agent/cli.mjs'], {
    cwd: repoRoot,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 15000,
  });
  assert.equal(res.status, 0, res.stderr || res.stdout);
  const parsed = JSON.parse(res.stdout);
  assert.equal(typeof parsed, 'object');
  assert.notEqual(parsed.ok, false);
});

test('shell-client isReadOnlyRpc returns false on Object.prototype keys without throwing TypeError', () => {
  for (const protoKey of ['toString', 'constructor', 'valueOf', '__proto__', 'hasOwnProperty']) {
    assert.equal(isReadOnlyRpc(protoKey, { action: 'x' }), false);
  }
  assert.equal(isReadOnlyRpc('workspace.conversation', { action: 'list' }), true);
  assert.equal(isReadOnlyRpc('workspace.conversation', { action: 'delete' }), false);
});

test('mcp-server evidence-plan honors explicit profileDir and runStdioMcpServer closes on output error', async (t) => {
  const customProfile = makeTemp(t, 'mcp-s110-');
  const srv = createCenterMcpServer({ profileDir: customProfile });
  t.after(() => srv.close());
  const res = await srv.handleMessage({ jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri: 'aieyra://center/evidence-plan' } });
  assert.equal(res.error, undefined, JSON.stringify(res.error));
  const payload = JSON.parse(res.result.contents[0].text);
  assert.equal(payload.profileDir || customProfile, customProfile);

  // runStdioMcpServer must not swallow/leak when output.write throws
  const input = Readable.from(['{"jsonrpc":"2.0","id":2,"method":"ping"}\n']);
  const failingOutput = new Writable({
    write(_chunk, _enc, cb) { cb(new Error('broken pipe')); },
  });
  failingOutput.write = () => { throw new Error('broken pipe'); };
  await assert.rejects(() => runStdioMcpServer({ input, output: failingOutput, profileDir: customProfile }), /broken pipe/);
});

test('link-queue prevents dual concurrent publishers across lower-seq tryEnter and overlapping ready replays', async (t) => {
  const dir = makeTemp(t, 'lq-s110-');
  const file = path.join(dir, 'queue.sqlite3');
  const info = { build: 'rev-110', scenario: 'scene-110', checks: [], scope: [] };

  // Case 1: j1(seq=1, center) capturing, j2(seq=2, center) queued behind j1, j3(seq=3, home) enters and begins publishing.
  // After j1 leaves, j2 (seq=2 < seq=3) must STILL be blocked by j3's active publishing phase!
  const j1 = await enter('replay', 'center', { file });
  const j2 = enqueue(file, 'replay', 'center');
  const j3 = await enter('replay', 'home', { file });
  recordReplay(j1, { ...info, phase: 'capturing' });
  recordReplay(j3, { ...info, phase: 'capturing' });
  assert.equal(recordReplay(j1, { ...info, phase: 'ready' }), 'collected');
  leave(j1, 'passed');
  assert.equal(recordReplay(j3, { ...info, phase: 'ready' }), 'publishing');
  assert.equal(tryEnter(j2), false, 'queued lower-seq replay must NOT enter while higher-seq replay is publishing');
  recordReplay(j3, { ...info, phase: 'published', publishedAt: Date.now() });
  leave(j3, 'passed');
  assert.equal(tryEnter(j2), true, 'queued replay enters once publisher finishes');
  leave(j2, 'passed');
});

test('inspectConfigHealth rejects absolute and parent-traversal marker.config paths', (t) => {
  const dir = makeTemp(t, 'rh-s110-');
  const outside = makeTemp(t, 'rh-out-');
  const secretCfg = path.join(outside, 'secret.json');
  fs.writeFileSync(secretCfg, JSON.stringify({ provider_connections: [{ id: 'leaked-conn' }], api_profiles: [] }));

  // Absolute path rejected
  fs.writeFileSync(path.join(dir, '.aieyra-userdata.json'), JSON.stringify({ config: secretCfg }));
  assert.deepEqual(inspectConfigHealth(dir).reason, 'invalid_marker_config');

  // Relative traversal rejected
  fs.writeFileSync(path.join(dir, '.aieyra-userdata.json'), JSON.stringify({ config: '../' + path.basename(outside) + '/secret.json' }));
  assert.deepEqual(inspectConfigHealth(dir).reason, 'invalid_marker_config');

  // Canonical Config/config.json accepted
  fs.mkdirSync(path.join(dir, 'Config'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'Config', 'config.json'), JSON.stringify({ provider_connections: [], api_profiles: [] }));
  fs.writeFileSync(path.join(dir, '.aieyra-userdata.json'), JSON.stringify({ config: 'Config/config.json' }));
  assert.equal(inspectConfigHealth(dir).available, true);
});

test('self-heal surfaces sense.delivery.title and hint instead of generic fallback', () => {
  const plan = synthesizeHealPlan({
    graph: { nodes: { 'workspace.artist': { id: 'workspace.artist', label: '画布交付', source: { file: 'x.mjs' } } }, checks: {} },
    sense: {
      online: true,
      delivery: { tone: 'bad', title: '原图未通过核对', hint: '请重新生成或核对版本' },
    },
  });
  const deliveryItem = plan.items.find(i => i.category === 'runtime_delivery');
  assert.ok(deliveryItem);
  assert.match(deliveryItem.symptom, /原图未通过核对/);
  assert.match(deliveryItem.symptom, /请重新生成或核对版本/);
});

test('cultivation-review honors >200-proposal 90d rollback quarantine fallback matching cultivation-store', (t) => {
  const profile = makeTemp(t, 'cr-s110-');
  const now = Date.now();
  const network = { nodes: [{ id: 'core.rpc', checkIds: ['c1'] }], edges: [] };
  const build = '8'.repeat(32);
  const evidence = { build, rows: { c1: { id: 'c1', state: 'pass', finished: new Date(now + 300).toISOString() } } };
  const hexId = (i) => i.toString(16).padStart(64, '0');
  const store = openCultivation(profile, { now: () => now, network });
  try {
    const s = store.agent({
      project: 'os',
      op: 'register',
      provider: 'test',
      agent: 'supplier-quarantine',
      model: 'm1',
      version: '1',
      secret: 'a'.repeat(40),
    });
    const findDb = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { const f = findDb(full); if (f) return f; }
        else if (entry.name.endsWith('.sqlite3') || entry.name.endsWith('.db')) return full;
      }
      return null;
    };
    const dbFile = findDb(profile);
    assert.ok(dbFile, 'cultivation sqlite database must exist');
    const sqlite = process.getBuiltinModule('node:sqlite');
    const db = new sqlite.DatabaseSync(dbFile);
    try {
      db.prepare("UPDATE supply SET status='active' WHERE id=?").run(s.id);
      db.prepare("INSERT OR REPLACE INTO allowance VALUES(?,?,?)").run(s.id, 'engineering', 3);
      db.prepare("INSERT INTO proposal(id,sid,node,domain,kind,proof,state,at,verified,review) VALUES(?,?,?,?,?,?,?,?,?,?)")
        .run(hexId(9001), s.id, 'core.rpc', 'engineering', 'signal', hexId(9001), 'reverted', now - 30 * 86400000, now - 30 * 86400000, null);
      const ins = db.prepare("INSERT INTO proposal(id,sid,node,domain,kind,proof,state,at,verified,review) VALUES(?,?,?,?,?,?,?,?,?,?)");
      for (let i = 1; i <= 205; i++) {
        const ts = now - (210 - i) * 60000;
        ins.run(hexId(i), s.id, 'core.rpc', 'engineering', 'signal', hexId(i), 'accepted', ts, ts, null);
      }
      ins.run(hexId(9999), s.id, 'core.rpc', 'engineering', 'signal', hexId(9999), 'pending', now, null, null);
    } finally {
      db.close();
    }
  } finally {
    store.close();
  }
  const report = reviewList(profile, network, evidence, now + 500);
  const pending = report.items.find(i => i.id === hexId(9999));
  assert.ok(pending);
  assert.equal(pending.tier, 0, 'supplier with 30d-old reverted proposal behind 205 newer proposals must remain quarantined at tier 0');
});

test('insights buildCoreStatusModel surfaces active models/tasks alert above paused senseState', () => {
  const now = Date.now();
  const model = buildCoreStatusModel({
    now,
    senseState: { enabled: false },
    activity: {
      stale: false,
      service: { state: 'fail' },
      link: { office: 'offline', observedAt: now, seats: [], perception: { blocking: { expiredWithWork: 2 } } },
    },
  });
  const tasksLayer = model.layers.find(l => l.id === 'tasks');
  assert.equal(tasksLayer?.status, 'alert', 'exempt tasks layer must report alert while senseState is paused');
  assert.equal(model.state, 'alert', 'overallState must report alert instead of masking behind paused');
});
