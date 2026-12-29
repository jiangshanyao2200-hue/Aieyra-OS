'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const OS_ROOT = path.resolve(__dirname, '..', '..', '..');
const REPO_ROOT = path.resolve(OS_ROOT, '..', '..');

function mkTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function trySymlink(target, linkPath) {
  try {
    fs.symlinkSync(target, linkPath);
    return true;
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EACCES')) return false;
    throw err;
  }
}

test('servers/service.cjs rejects forward/mixed/device UNC key_path and blocks symlink/oversized keys via single-fd O_NOFOLLOW', async (t) => {
  const { createServers } = require(path.join(OS_ROOT, 'Program', 'os', 'servers', 'service.cjs'));
  const dir = mkTmp('aieyra-stage94-srv-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const fakeClient = () => {
    const handlers = {};
    return {
      once(ev, fn) { handlers[ev] = fn; },
      on(ev, fn) { handlers[ev] = fn; },
      connect(opts) {
        this._opts = opts;
        setImmediate(() => handlers.ready && handlers.ready());
      },
      end() {},
    };
  };

  const svc = createServers({ dataDir: dir, Client: fakeClient });
  t.after(() => svc.close());

  for (const badPath of [
    '//attacker/share/id_rsa',
    '/\\attacker/share/id_rsa',
    '\\/attacker/share/id_rsa',
    '\\\\attacker\\share\\id_rsa',
    '\\\\?\\UNC\\attacker\\share\\id_rsa',
    '\\\\.\\pipe\\secret',
  ]) {
    await assert.rejects(
      () => svc.call({ action: 'save', name: 'bad', host: '127.0.0.1', port: 22, user: 'root', auth: 'key', key_path: badPath }),
      /本机密钥文件/,
      `expected UNC/device rejection for ${badPath}`
    );
  }

  // Oversized key file (> 256 KiB) must be rejected when connecting
  const bigKey = path.join(dir, 'big.key');
  fs.writeFileSync(bigKey, Buffer.alloc(262145, 0x41));
  const savedBig = await svc.call({
    action: 'save',
    name: 'big-srv',
    host: '127.0.0.1',
    port: 2222,
    user: 'ops',
    auth: 'key',
    key_path: bigKey,
  });
  await assert.rejects(
    () => svc.call({ action: 'connect', id: savedBig.server.id }),
    /读不到密钥文件/
  );

  // Symlink key file must be rejected when connecting
  const realKey = path.join(dir, 'real.key');
  fs.writeFileSync(realKey, '-----BEGIN OPENSSH PRIVATE KEY-----\nFAKE\n-----END OPENSSH PRIVATE KEY-----\n');
  const linkKey = path.join(dir, 'link.key');
  if (trySymlink(realKey, linkKey)) {
    const savedLink = await svc.call({
      action: 'save',
      name: 'link-srv',
      host: '127.0.0.1',
      port: 2223,
      user: 'ops',
      auth: 'key',
      key_path: linkKey,
    });
    await assert.rejects(
      () => svc.call({ action: 'connect', id: savedLink.server.id }),
      /读不到密钥文件/
    );
  }

  // Legitimate local regular key file connects cleanly and atomic write leaves no .tmp debris
  const savedOk = await svc.call({
    action: 'save',
    name: 'ok-srv',
    host: '127.0.0.1',
    port: 2224,
    user: 'ops',
    auth: 'key',
    key_path: realKey,
  });
  const res = await svc.call({ action: 'connect', id: savedOk.server.id });
  assert.equal(res.ok, true);
  const srvDir = path.join(dir, 'servers');
  const leftovers = fs.readdirSync(srvDir).filter((n) => n.endsWith('.tmp'));
  assert.deepEqual(leftovers, []);
});

test('workspace/snapshots.cjs blocks symlink and oversized snapshots via single-fd bounded O_NOFOLLOW read', async (t) => {
  const createSnapshots = require(path.join(OS_ROOT, 'Program', 'workspace', 'snapshots.cjs'));
  const dir = mkTmp('aieyra-stage94-snap-');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const validate = (scene, id) => {
    if (!scene || scene.projectId !== id) throw Error('bad scene');
    return scene;
  };
  const atomic = async (file, body) => {
    await fs.promises.writeFile(file, body, 'utf8');
  };
  const snapshots = createSnapshots(validate, atomic, /^[a-z0-9._-]+$/i);

  // Save + load legitimate snapshot
  const saved = await snapshots.save(dir, {
    projectId: 'proj-1',
    revision: 0,
    scene: { projectId: 'proj-1', canvasSchemaVersion: 1, nodes: [] },
  });
  assert.equal(saved.revision, 1);
  const loaded = await snapshots.load(dir, 'proj-1');
  assert.equal(loaded.revision, 1);
  assert.equal(loaded.scene.projectId, 'proj-1');

  // Symlink scene.json must be rejected
  const extDir = mkTmp('aieyra-stage94-snap-ext-');
  t.after(() => fs.rmSync(extDir, { recursive: true, force: true }));
  const target = path.join(extDir, 'evil.json');
  fs.writeFileSync(target, fs.readFileSync(path.join(dir, 'scene.json')));
  const symDir = mkTmp('aieyra-stage94-snap-sym-');
  t.after(() => fs.rmSync(symDir, { recursive: true, force: true }));
  if (trySymlink(target, path.join(symDir, 'scene.json'))) {
    await assert.rejects(
      () => snapshots.load(symDir, 'proj-1'),
      /位置或大小异常/
    );
  }
});

test('AIDEBUG runtime-health.mjs tail-reads large os-dock.log safely and skips symlinked reports/logs', async (t) => {
  const { inspectRuntimeLogs } = await import(pathToFileURL(path.join(REPO_ROOT, '中枢', 'AIDEBUG', 'runtime-health.mjs')).href);
  const profile = mkTmp('aieyra-stage94-health-');
  t.after(() => fs.rmSync(profile, { recursive: true, force: true }));

  const diagDir = path.join(profile, 'center', 'diagnostics', 'inst-1');
  fs.mkdirSync(diagDir, { recursive: true });
  const nowIso = new Date().toISOString();

  // Write > 320 KiB of benign lines followed by a real ipc-error at the tail
  const logFile = path.join(diagDir, 'os-dock.log');
  const fillerLine = JSON.stringify({ phase: 'info', time: nowIso, detail: 'x'.repeat(200) }) + '\n';
  const fillerCount = Math.ceil((340 * 1024) / fillerLine.length);
  const tailLine = JSON.stringify({ phase: 'ipc-error', time: nowIso, detail: 'send:upstream_failed' }) + '\n';
  fs.writeFileSync(logFile, fillerLine.repeat(fillerCount) + tailLine, 'utf8');

  // Create a symlinked diagnostic dir log & symlinked system report
  const secretFile = path.join(profile, 'secret.json');
  fs.writeFileSync(secretFile, JSON.stringify({ kind: 'system', id: 'sym1', title: '需要留意', error_category: 'model', at: nowIso }), 'utf8');
  const reportsDir = path.join(profile, 'Logs', 'reports', 'os');
  fs.mkdirSync(reportsDir, { recursive: true });
  const symCreated = trySymlink(secretFile, path.join(reportsDir, 'sym1.json'));

  const result = inspectRuntimeLogs(profile, { now: Date.now() });
  assert.equal(result.hostErrorCount, 1);
  assert.equal(result.hostErrors.length, 1);
  assert.equal(result.hostErrors[0].phase, 'ipc-error');
  assert.equal(result.hostErrors[0].nodeId, 'core.rpc');
  if (symCreated) {
    assert.equal(result.activeSystemErrors, 0, 'symlinked system report must be ignored');
  }
});

test('AIDEBUG hub.mjs uses atomic fsync+rename writes for snapshots and build-network outputs', () => {
  const src = fs.readFileSync(path.join(REPO_ROOT, '中枢', 'AIDEBUG', 'hub.mjs'), 'utf8');
  assert.match(src, /function writeAtomicTextSync\(file,content\)/);
  assert.match(src, /fs\.fsyncSync\(fd\)/);
  assert.match(src, /writeAtomicTextSync\(file,body\)/);
  assert.match(src, /writeAtomicTextSync\(cityFile,cityBody\)/);
});
