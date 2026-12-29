import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { verifyOfficialPayloads, computeDigest } from '../Core/tools/stage-edition.mjs';
import { createQuery } from './cockpit-query.mjs';
import { createDesktopHub } from './desktop-status.mjs';
import { safeAvatarSource } from '../UI/role-identity.mjs';

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

test('Stage 139: stage-edition catches _-prefixed agent smuggling, undeclared program/tool scripts, and unsafe computeDigest paths', async (t) => {
  const root = makeTemp(t, 'stage139-stage-');
  const osRoot = path.join(root, '核心', 'OS');

  // Minimal valid Program, Tool, and Agent packages
  const progDir = path.join(osRoot, 'Program', 'official', 'demo');
  fs.mkdirSync(progDir, { recursive: true });
  fs.writeFileSync(path.join(osRoot, 'Program', 'official', 'catalog.json'), JSON.stringify(['demo']));
  const progEntry = Buffer.from('export const ok = 1;\n');
  fs.writeFileSync(path.join(progDir, 'app.mjs'), progEntry);
  fs.writeFileSync(
    path.join(progDir, 'manifest.json'),
    JSON.stringify({ id: 'aieyra.demo', files: { 'app.mjs': { size: progEntry.length, sha256: sha256(progEntry) } } })
  );

  const toolDir = path.join(osRoot, 'Tool', 'base', 'official', 'sample');
  fs.mkdirSync(toolDir, { recursive: true });
  fs.writeFileSync(
    path.join(osRoot, 'Tool', 'catalog.json'),
    JSON.stringify([{ id: 'aieyra.tool.sample', folder: 'base/official/sample' }])
  );
  const toolEntry = Buffer.from('export const t = 1;\n');
  fs.writeFileSync(path.join(toolDir, 'view.mjs'), toolEntry);
  fs.writeFileSync(
    path.join(toolDir, 'manifest.json'),
    JSON.stringify({ id: 'aieyra.tool.sample', files: { 'view.mjs': { size: toolEntry.length, sha256: sha256(toolEntry) } } })
  );

  const agentDir = path.join(osRoot, 'Agent', 'official', 'Eyra');
  fs.mkdirSync(agentDir, { recursive: true });
  const defBuf = Buffer.from(JSON.stringify({ id: 'aieyra.agent.eyra', version: '1.0.0' }));
  fs.writeFileSync(path.join(agentDir, 'definition.json'), defBuf);
  fs.writeFileSync(
    path.join(agentDir, 'manifest.json'),
    JSON.stringify({
      kind: 'agent',
      id: 'aieyra.agent.eyra',
      version: '1.0.0',
      files: { 'definition.json': { size: defBuf.length, sha256: sha256(defBuf) } },
    })
  );

  assert.deepEqual(verifyOfficialPayloads(root), []);

  // 1. _-prefixed agent file smuggling must be detected!
  fs.writeFileSync(path.join(agentDir, '_smuggled.mjs'), 'evil();');
  // 2. Undeclared .mjs script in official program & tool must be detected!
  fs.writeFileSync(path.join(progDir, 'extra.mjs'), 'evil();');
  fs.writeFileSync(path.join(toolDir, 'extra.cjs'), 'evil();');

  const issues = verifyOfficialPayloads(root);
  assert.ok(issues.some((m) => m.includes('_smuggled.mjs')), `expected _smuggled.mjs issue: ${issues}`);
  assert.ok(issues.some((m) => m.includes('extra.mjs')), `expected program extra.mjs issue: ${issues}`);
  assert.ok(issues.some((m) => m.includes('extra.cjs')), `expected tool extra.cjs issue: ${issues}`);

  // 3. computeDigest rejects UNC, NT device, and symlinked publication root.
  await assert.rejects(() => computeDigest('\\\\server\\share\\out'), /无效或不安全/);
  await assert.rejects(() => computeDigest('\\??\\C:\\out'), /无效或不安全/);
  if (process.platform !== 'win32') {
    const stageOut = path.join(root, 'staged');
    const outside = path.join(root, 'outside');
    fs.mkdirSync(stageOut, { recursive: true });
    fs.mkdirSync(outside, { recursive: true });
    fs.symlinkSync(outside, path.join(stageOut, '核心'));
    await assert.rejects(() => computeDigest(stageOut), /符号链接/);
  }
});

test('Stage 139: cockpit-query close() cancels active worker and queued callers cleanly', async () => {
  const q = createQuery({ build: { build_id: 'a'.repeat(32) }, isolated: true });
  // Launch one active worker query + two queued queries, then close() immediately!
  const p1 = q({ action: 'find', query: 'hub.map' });
  const p2 = q({ action: 'find', query: 'core.rpc' });
  const p3 = q({ action: 'find', query: 'desktop.shell' });
  q.close();
  await assert.rejects(() => p1, /已关闭/);
  await assert.rejects(() => p2, /已关闭/);
  await assert.rejects(() => p3, /已关闭/);
  // Subsequent query after close also fails immediately.
  await assert.rejects(() => q({ action: 'find', query: 'hub.map' }), /已关闭/);
});

test('Stage 139: desktop-status immune_ledger/immune_dismiss block intermediate symlink ancestors and bound scan size', async (t) => {
  const dir = makeTemp(t, 'stage139-immune-');
  const osDir = path.join(dir, 'Logs', 'reports', 'os');
  fs.mkdirSync(osDir, { recursive: true });

  // 1. Scan bound (<= 512)
  for (let i = 0; i < 550; i++) {
    fs.writeFileSync(
      path.join(osDir, `r-${i}.json`),
      JSON.stringify({ id: `r-${i}`, kind: 'system', title: '需要留意', error_category: 'connection', at: new Date().toISOString() })
    );
  }
  const hub = createDesktopHub({ build_id: 'a'.repeat(32) }, { profile: dir, observer: true });
  t.after(() => hub.close?.());
  const ledgerRes = await hub({ action: 'immune_ledger' });
  assert.equal(ledgerRes.ok, true);
  assert.equal(ledgerRes.data.total, 512, 'immune ledger scan must cap at 512 files');

  // 2. Intermediate symlinked Logs directory must be blocked on both read and dismiss!
  if (process.platform !== 'win32') {
    const profile2 = makeTemp(t, 'stage139-immune-sym-');
    const outside = makeTemp(t, 'stage139-outside-');
    const outsideOs = path.join(outside, 'reports', 'os');
    fs.mkdirSync(outsideOs, { recursive: true });
    const outsideFile = path.join(outsideOs, 'victim.json');
    fs.writeFileSync(
      outsideFile,
      JSON.stringify({ id: 'victim', kind: 'system', title: '需要留意', error_category: 'connection', dismissed: false })
    );
    fs.symlinkSync(outside, path.join(profile2, 'Logs'));
    const hub2 = createDesktopHub({ build_id: 'a'.repeat(32) }, { profile: profile2, observer: false });
    t.after(() => hub2.close?.());

    const rRead = await hub2({ action: 'immune_ledger' });
    assert.equal(rRead.ok, true);
    assert.equal(rRead.data.total, 0);
    const rDismiss = await hub2({ action: 'immune_dismiss', all: true });
    assert.equal(rDismiss.ok, true);
    assert.equal(rDismiss.data.dismissed, 0);
    // Victim file outside profile2 must be completely untouched!
    assert.equal(JSON.parse(fs.readFileSync(outsideFile, 'utf8')).dismissed, false);
  }
});

test('Stage 139: role-identity safeAvatarSource blocks file:///, blob:, traversal, and oversized data URIs', () => {
  for (const bad of [
    'file:///etc/passwd',
    'file:///C:/Users/demo/avatar.png',
    'blob:null/1234',
    'blob:file:///abc',
    'https://evil.example/a.png',
    '../../secret.png',
    '/etc/passwd',
    'assets/avatar.png?token=1',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/png;base64,AAAA!invalid',
    'data:image/png;base64,' + 'A'.repeat(4 * 1024 * 1024 + 10),
  ]) {
    assert.equal(safeAvatarSource(bad), '', `expected ${bad.slice(0, 60)} to be rejected`);
  }
  assert.equal(safeAvatarSource('assets/avatar.png'), 'assets/avatar.png');
  assert.equal(safeAvatarSource('./icons/eyra.webp'), './icons/eyra.webp');
  assert.equal(safeAvatarSource('data:image/png;base64,iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=');
});
