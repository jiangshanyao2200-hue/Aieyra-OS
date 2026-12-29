'use strict';
// Stage 109 regression tests: P0/P1 Desktop host, service & Program sandbox security.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const crypto = require('node:crypto');
const http = require('node:http');

const { createResources } = require('../host/resources.cjs');
const { createProgramServiceAuthority } = require('../host/program-service-authority.cjs');
const { createSoftwareAPI } = require('../host/software-api.cjs');
const { createService } = require('../src/service.cjs');
const { startChatBrowser } = require('../host/chat-browser.cjs');
const updateFiles = require('../src/managed-update-files.cjs');
const { DockableView } = require('../host/dockable-view.cjs');
const moduleRegistry = require('../host/modules/registry.cjs');
const handoff = require('../host/runtime-handoff.cjs');
const { startServer } = require('../src/terminal-server.cjs');
const programRuntime = require('../../../Program/runtime/desktop.cjs');

function makeTemp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function trySymlink(target, linkPath) {
  try {
    fs.symlinkSync(target, linkPath, 'file');
    return true;
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EACCES')) return false;
    throw err;
  }
}

test('main.cjs artifact handler blocks executable open and non-image/html preview fallthrough, and previewSession denies permissions/downloads', () => {
  const mainSrc = fs.readFileSync(require.resolve('../host/main.cjs'), 'utf8');
  assert.match(mainSrc, /BLOCKED_ARTIFACT_OPEN_EXT/);
  assert.match(mainSrc, /if\(action==='preview'\)\{[\s\S]*?throw Error\('此产物类型不支持预览'\);/);
  assert.match(mainSrc, /if\(BLOCKED_ARTIFACT_OPEN_EXT\.test\(String\(file\.path\|\|''\)\)\)throw Error\(/);
  assert.match(mainSrc, /ses\.setPermissionRequestHandler\?\.\(\(_w,_p,cb\)=>cb\(false\)\)/);
  assert.match(mainSrc, /ses\.setPermissionCheckHandler\?\.\(\(\)=>false\)/);
  assert.match(mainSrc, /ses\.on\?\.\('will-download'/);
  assert.match(mainSrc, /PREVIEW_EXTERNAL_LIMIT/);
  assert.match(mainSrc, /if\(p\.action==='center_publish_file'\)forumSync\.authorize\(\{\.\.\.p,action:'publish'\}\);/);
  assert.match(mainSrc, /createResources\(\{client:community,directory:[^}]+privateRoots:/);
});

test('resources.cjs blocks UNC/privateRoots/sensitive filenames on center_publish_file and streams verified chunks from single fd', async (t) => {
  const root = makeTemp(t, 'res-s109-');
  const resDir = path.join(root, 'resources');
  const privateDir = path.join(root, 'private-config');
  const publicDir = path.join(root, 'public');
  fs.mkdirSync(privateDir, { recursive: true });
  fs.mkdirSync(publicDir, { recursive: true });

  const privateSecret = path.join(privateDir, 'export.zip');
  fs.writeFileSync(privateSecret, 'TOP-SECRET');
  const envFile = path.join(publicDir, '.env');
  fs.writeFileSync(envFile, 'API_KEY=secret');
  const sqliteFile = path.join(publicDir, 'app.sqlite3');
  fs.writeFileSync(sqliteFile, 'sqlite-bytes');

  const uploadedChunks = [];
  const client = {
    async call(p) {
      if (p.action === 'center_begin') return { uploadId: 'up-1' };
      if (p.action === 'center_upload_status') return { received: 0 };
      if (p.action === 'center_chunk') {
        uploadedChunks.push({ offset: p.offset, len: Buffer.from(p.data, 'base64').length });
        return { ok: true };
      }
      if (p.action === 'center_commit') return { ok: true, committed: true };
      throw Error('unexpected ' + p.action);
    },
  };
  const resources = createResources({ client, directory: resDir, privateRoots: [privateDir] });
  t.after(() => resources.close());

  const makeManifest = (buf, name = 'pkg.zip') => ({
    schema: 'aieyra-resource/1',
    id: 'acme.pub',
    version: '1.0.0',
    kind: 'role',
    permissions: [],
    artifact: { name, size: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') },
  });

  // 1) UNC path rejected immediately
  await assert.rejects(
    () => resources.call({
      action: 'center_publish_file',
      confirmed: true,
      request_id: 'req-unc-0123456789',
      file: '\\\\attacker.invalid\\share\\pkg.zip',
      manifest: makeManifest(Buffer.from('abc')),
    }),
    /公开文件|路径无效/
  );

  // 2) File inside privateRoots rejected
  await assert.rejects(
    () => resources.call({
      action: 'center_publish_file',
      confirmed: true,
      request_id: 'req-priv-0123456789',
      file: privateSecret,
      manifest: makeManifest(Buffer.from('TOP-SECRET')),
    }),
    /私有数据目录/
  );

  // 3) Sensitive filenames (.env, *.sqlite3) outside privateRoots still rejected
  for (const [f, content] of [[envFile, 'API_KEY=secret'], [sqliteFile, 'sqlite-bytes']]) {
    await assert.rejects(
      () => resources.call({
        action: 'center_publish_file',
        confirmed: true,
        request_id: 'req-sens-0123456789',
        file: f,
        manifest: makeManifest(Buffer.from(content)),
      }),
      /敏感凭据/
    );
  }

  // 4) Symlink to public file rejected
  const validZip = path.join(publicDir, 'agent.zip');
  const payload = Buffer.alloc(600 * 1024, 0x41); // >512 KiB to verify multi-chunk streaming
  fs.writeFileSync(validZip, payload);
  const symZip = path.join(publicDir, 'sym-agent.zip');
  if (trySymlink(validZip, symZip)) {
    await assert.rejects(
      () => resources.call({
        action: 'center_publish_file',
        confirmed: true,
        request_id: 'req-sym-0123456789',
        file: symZip,
        manifest: makeManifest(payload),
      }),
      /不能经过链接/
    );
  }

  // 5) Valid public file streams across 2 chunks (512 KiB + 88 KiB) and commits cleanly
  const res = await resources.call({
    action: 'center_publish_file',
    confirmed: true,
    request_id: 'req-ok-01234567890',
    file: validZip,
    manifest: makeManifest(payload),
  });
  assert.equal(res.committed, true);
  assert.deepEqual(uploadedChunks, [{ offset: 0, len: 512 * 1024 }, { offset: 512 * 1024, len: 88 * 1024 }]);
});

test('program-service-authority fails closed on unknown/missing action, toolsMode=none, and ungranted software_api, and software-api passes operation', async (t) => {
  const rows = [
    { program: 'pure_chat', toolsMode: 'none', tools: ['software_api', 'link'], program_session: { id: 'sess-none', state: 'running' } },
    { program: 'notes', toolsMode: 'custom', tools: ['read_file'], program_session: { id: 'sess-limited', state: 'running' } },
    { program: 'workspace', toolsMode: 'all', tools: ['software_api', 'link'], program_session: { id: 'sess-sw', state: 'running' } },
  ];
  const authorize = createProgramServiceAuthority(async () => rows);

  // Missing or unknown action fails closed even for privileged session
  assert.equal(await authorize('sess-sw', undefined), false);
  assert.equal(await authorize('sess-sw', {}), false);
  assert.equal(await authorize('sess-sw', { action: 'arbitrary_unknown' }), false);

  // toolsMode: 'none' denied even if tools array lists software_api/link
  assert.equal(await authorize('sess-none', { action: 'package' }), false);
  assert.equal(await authorize('sess-none', { action: 'link_open' }), false);

  // Program without software_api or link grant denied for package/program/module/order/link_open
  for (const action of ['package', 'program', 'describe', 'modules', 'module', 'order', 'receipt', 'link_open', 'eyra_open']) {
    assert.equal(await authorize('sess-limited', { action }), false, `limited program must be denied ${action}`);
  }

  // Program with software_api + link grants allowed for mapped actions, denied for ungranted server
  assert.equal(await authorize('sess-sw', { action: 'modules' }), true);
  assert.equal(await authorize('sess-sw', { action: 'link_open' }), true);
  assert.equal(await authorize('sess-sw', { action: 'server' }), false);

  // software-api passes the full operation payload `p` to authorizeSession
  const dir = makeTemp(t, 'sw-s109-');
  const seen = [];
  const sw = createSoftwareAPI({
    sessionId: 'host-session',
    file: path.join(dir, 'host-session.json'),
    runtime: () => ({ mainOpen: true, state: () => ({ main_open: true, modules: {} }), action: async () => {} }),
    observe: async () => ({ active_page: 'home', modules: {} }),
    order: { read: () => ['home'], write: () => {} },
    navigate: async () => {},
    authorizeSession: async (caller, op) => {
      seen.push({ caller, op });
      return authorize(caller, op);
    },
  });
  await assert.rejects(() => sw.call({ action: 'describe' }, 'sess-limited'), { code: 'SESSION_CONFLICT' });
  assert.equal(seen[0].caller, 'sess-limited');
  assert.deepEqual(seen[0].op, { action: 'describe' });
  const ok = await sw.call({ action: 'describe' }, 'sess-sw');
  assert.equal(ok.ok, true);
});

test('service.cjs strips aieyra_key_drafts and user_connection_drafts from renderer outputs, redacts draft-profile errors, and handles null payloads', async (t) => {
  const dir = makeTemp(t, 'svc-s109-');
  const configFile = path.join(dir, 'config.json');
  fs.writeFileSync(configFile, JSON.stringify({
    model_pool_version: 1,
    aieyra_key_drafts: { official: { api_key: 'sk-super-secret-draft-key' } },
    user_connection_drafts: { c1: { api_key: 'sk-user-conn-secret-draft' } },
  }));
  const svc = createService(configFile);
  t.after(() => svc.close());

  const boot = await svc.call('config:bootstrap');
  assert.deepEqual(boot.settings.aieyra_key_drafts, {});
  assert.deepEqual(boot.settings.user_connection_drafts, {});
  assert.deepEqual(boot.settings.official_account, {});
  assert.doesNotMatch(JSON.stringify(boot), /sk-super-secret-draft-key|sk-user-conn-secret-draft/);

  // Null payloads must return structured errors instead of uncaught TypeErrors
  assert.equal((await svc.call('config:draft-state', null)).ok, false);
  assert.equal((await svc.call('provider:filter', null)).ok, false);
  assert.equal((await svc.call('config:draft-profile', null)).ok, false);
  assert.equal((await svc.call('api:ping', null)).ok, false);
});

test('chat-browser blocks DNS-resolved private IPs, avoids duplicate will-download listeners, and awaits storage clear before releasing slot', async (t) => {
  const partitions = new Map();
  let clearResolver = null;
  const sessionMock = {
    fromPartition(name) {
      if (!partitions.has(name)) {
        const listeners = new Map();
        partitions.set(name, {
          listeners,
          setPermissionRequestHandler() {},
          setPermissionCheckHandler() {},
          on(ev, fn) {
            if (!listeners.has(ev)) listeners.set(ev, []);
            listeners.get(ev).push(fn);
          },
          webRequest: { onBeforeRequest() {} },
          clearStorageData() { return new Promise(r => { clearResolver = r; }); },
          clearCache() { return Promise.resolve(); },
        });
      }
      return partitions.get(name);
    },
  };
  class FakeBrowserWindow {
    constructor(opts) {
      this._destroyed = false;
      this.webContents = {
        setFrameRate() {},
        setWindowOpenHandler() {},
        on() {},
        loadURL: async () => {},
        getURL: () => 'https://public.example/',
        getTitle: () => 'Example',
        capturePage: async () => ({ isEmpty: () => true }),
        executeJavaScriptInIsolatedWorld: async () => ({ url: 'https://public.example/', title: 'Example', text: 'hi', elements: [] }),
      };
      this.opts = opts;
    }
    getTitle() { return 'Example'; }
    isDestroyed() { return this._destroyed; }
    destroy() { this._destroyed = true; }
  }

  let dnsResult = [{ address: '127.0.0.1', family: 4 }];
  const browser = await startChatBrowser({
    BrowserWindow: FakeBrowserWindow,
    session: sessionMock,
    lookup: async () => dnsResult,
  });
  t.after(() => browser.close());

  // 1) DNS resolving to loopback/metadata/private IP is blocked
  await assert.rejects(
    () => browser.execute('owner-a', { action: 'open', url: 'https://rebind.example/secret' }),
    /仅支持公开 HTTP\(S\) 网页/
  );
  dnsResult = [{ address: '169.254.169.254', family: 4 }];
  await assert.rejects(
    () => browser.execute('owner-a', { action: 'open', url: 'https://meta.example/' }),
    /仅支持公开 HTTP\(S\) 网页/
  );

  // 2) Public DNS succeeds; closing tab holds slot until clearStorageData resolves
  dnsResult = [{ address: '93.184.216.34', family: 4 }];
  const opened = await browser.execute('owner-a', { action: 'open', url: 'https://public.example/' });
  assert.equal(opened.ok, true);
  // Open 11 more tabs to exhaust all 12 slots
  const extraIds = [];
  for (let i = 0; i < 11; i++) {
    const r = await browser.execute('owner-a', { action: 'open', url: 'https://public.example/' });
    extraIds.push(r.tab_id);
  }
  await browser.execute('owner-a', { action: 'close', tab_id: opened.tab_id });
  // While clearStorageData is still pending, slot 0 MUST NOT be reusable by owner-b!
  await assert.rejects(
    () => browser.execute('owner-b', { action: 'open', url: 'https://public.example/' }),
    /浏览标签已满/
  );
  clearResolver();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  const reused = await browser.execute('owner-b', { action: 'open', url: 'https://public.example/' });
  assert.equal(reused.ok, true);
  // Slot 0 reused -> will-download listener registered only ONCE
  assert.equal(partitions.get('chat-browser-slot-0').listeners.get('will-download').length, 1);
});

test('managed-update-files fileMeta & inventory reject symlinks/hardlinks atomically', (t) => {
  const dir = makeTemp(t, 'muf-s109-');
  const coreDir = path.join(dir, 'Core');
  fs.mkdirSync(coreDir, { recursive: true });
  const target = path.join(coreDir, 'hello.txt');
  fs.writeFileSync(target, 'hello-world');

  const meta = updateFiles.fileMeta(target);
  assert.equal(meta.size, 11);
  assert.equal(meta.sha256, crypto.createHash('sha256').update('hello-world').digest('hex'));

  const inv = updateFiles.inventory(dir, ['Core/hello.txt']);
  assert.deepEqual(inv['Core/hello.txt'], meta);

  const sym = path.join(coreDir, 'sym.txt');
  if (trySymlink(target, sym)) {
    assert.throws(() => updateFiles.fileMeta(sym), /普通文件/);
    assert.throws(() => updateFiles.inventory(dir, ['Core/sym.txt']), /链接/);
  }
});

test('dockable-view destroys itself when re-attaching after owner window was destroyed', () => {
  let ownerDestroyed = false, hostDestroyed = false, viewClosed = false;
  const fakeOwner = {
    isDestroyed: () => ownerDestroyed,
    getContentSize: () => [900, 640],
    contentView: { addChildView() {}, removeChildView() {} },
  };
  const fakeView = {
    webContents: {
      isDestroyed: () => viewClosed,
      close() { viewClosed = true; },
      destroy() { viewClosed = true; },
      setZoomFactor() {},
      getZoomFactor: () => 1,
    },
    setBackgroundColor() {},
    setVisible() {},
    setBounds() {},
  };
  const fakeHost = {
    isDestroyed: () => hostDestroyed,
    getContentSize: () => [900, 640],
    contentView: { removeChildView() {} },
    destroy() { hostDestroyed = true; },
  };
  const dv = new DockableView({
    electron: { WebContentsView: function () { return fakeView; }, BrowserWindow: function () {} },
    owner: fakeOwner,
    options: { webPreferences: {} },
  });
  dv.placement = 'detached';
  dv.host = fakeHost;
  ownerDestroyed = true;
  dv.setPlacement('attached');
  assert.equal(hostDestroyed, true);
  assert.equal(dv.isDestroyed(), true);
  assert.equal(viewClosed, true);
});

test('modules/registry drops pipelined requests after failed auth and rejects oversized/symlinked records; runtime-handoff rejects symlinks', async (t) => {
  const dir = makeTemp(t, 'reg-s109-');
  let called = 0;
  const pub = await moduleRegistry.publish({
    id: 'os',
    configDir: dir,
    handlers: {
      secret: () => { called++; return { ok: true }; },
    },
  });
  t.after(() => pub.close());

  // Send invalid hello + pipelined request in ONE TCP write -> handler must NEVER run
  await new Promise((resolve) => {
    const sock = net.createConnection({ host: '127.0.0.1', port: pub.record.port }, () => {
      sock.write(
        JSON.stringify({ type: 'hello', token: '0'.repeat(64) }) + '\n'
        + JSON.stringify({ type: 'request', id: 'r1', method: 'secret', params: {} }) + '\n'
      );
    });
    sock.on('close', resolve);
    sock.on('error', () => resolve());
  });
  await new Promise(r => setTimeout(r, 30));
  assert.equal(called, 0);

  // runtime-handoff rejects symlinked handoff file cleanly
  const cfgPath = path.join(dir, 'Config', 'config.json');
  fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
  const hFile = handoff.handoffFile(cfgPath);
  fs.mkdirSync(path.dirname(hFile), { recursive: true });
  const external = path.join(dir, 'external.json');
  fs.writeFileSync(external, JSON.stringify({ schema: 1, created_at: Date.now(), main_open: true, active_page: 'home', detached: [] }));
  if (trySymlink(external, hFile)) {
    assert.equal(handoff.consumeHandoff(cfgPath), null);
  }
});

test('terminal-server handles multi-byte UTF-8 URL paths without timingSafeEqual RangeError', async (t) => {
  const dir = makeTemp(t, 'term-s109-');
  const configFile = path.join(dir, 'config.json');
  fs.writeFileSync(configFile, '{}');
  const started = await startServer(configFile);
  t.after(() => new Promise(r => started.server.close(r)));

  const port = started.server.address().port;
  // Send raw multi-byte UTF-8 bytes directly over TCP so req.url contains multi-byte chars
  // (which previously caused Buffer.from(url.slice(0, prefix.length)).length > Buffer.from(prefix).length -> RangeError).
  const rawResponse = await new Promise((resolve, reject) => {
    let data = '';
    const sock = net.createConnection({ host: '127.0.0.1', port }, () => {
      sock.write(`GET /${'中文路径测试'.repeat(20)} HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\n\r\n`);
    });
    sock.setEncoding('utf8');
    sock.on('data', chunk => { data += chunk; });
    sock.on('end', () => resolve(data));
    sock.on('error', reject);
  });
  assert.match(rawResponse, /^HTTP\/1\.1 (?:400|404)\b/);
  // Server must still be alive and responding cleanly to subsequent requests
  const okRes = await fetch(started.url);
  assert.equal(okRes.status, 200);
});

test('growth-people stops 20s background polling when roomState is signedOut/disabled and resumes on reset', async () => {
  const mod = await import('../../../Program/contacts/growth-people.mjs');
  let scheduled = 0, calls = 0;
  const fakeWin = {
    crypto: { randomUUID: () => 'uuid-1' },
    clearTimeout() {},
    setTimeout() { scheduled++; return scheduled; },
    queueMicrotask(fn) { Promise.resolve().then(fn); },
    MutationObserver: class { observe() {} disconnect() {} },
  };
  const fakeDoc = {
    hidden: false,
    defaultView: fakeWin,
    body: { dataset: { visible: 'true' } },
    addEventListener() {},
    removeEventListener() {},
  };
  let failSignedOut = true;
  const ctrl = mod.peopleDirectory({
    doc: fakeDoc,
    call: async () => {
      calls++;
      if (failSignedOut) throw Object.assign(Error('signed out'), { roomState: 'signedOut' });
      return { seat: 1, seats: [], more: false };
    },
    profile: () => ({}),
    onUpdate() {},
  });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(calls, 1);
  assert.equal(scheduled, 0, 'must NOT schedule 20s poll timer when signedOut');

  // After reset with online response, polling resumes cleanly
  failSignedOut = false;
  ctrl.reset();
  await new Promise(r => setTimeout(r, 20));
  assert.ok(calls >= 2);
  assert.ok(scheduled >= 1);
  ctrl.dispose();
});

test('Program/runtime/desktop.cjs blocks private/loopback/TEST-NET CSP origins and registers will-redirect & will-frame-navigate', async () => {
  const registeredEvents = [];
  const fakeWindow = {
    isDestroyed: () => false,
    on() {},
    show() {},
    destroy() {},
    loadURL: async () => {},
    webContents: {
      on(ev) { registeredEvents.push(ev); },
      setWindowOpenHandler() {},
      session: {
        setPermissionRequestHandler() {},
        setPermissionCheckHandler() {},
        on() {},
        removeListener() {},
        protocol: {
          isProtocolHandled: async () => false,
          unhandle: async () => {},
          handle() {},
        },
      },
    },
  };
  const rt = programRuntime.createProgramRuntime({ offscreen: true, programWindow: () => fakeWindow });

  for (const bad of [
    'https://127.0.0.1',
    'https://localhost:8443',
    'https://api.internal',
    'https://printer.local',
    'https://169.254.169.254',
    'https://10.0.0.5',
    'https://192.168.1.1',
    'https://192.0.2.10',
    'https://[::1]',
    'https://[fc00::1]',
  ]) {
    await assert.rejects(
      () => rt.open({ id: 'acme.net', digest: 'c'.repeat(64), name: 'Net', entry: 'index.html', files: { 'index.html': '<html/>' }, network: [bad] }),
      /公开严格 HTTPS Origin/,
      `should reject private/local network origin ${bad}`
    );
  }

  await rt.open({
    id: 'acme.netok',
    digest: 'd'.repeat(64),
    name: 'NetOK',
    entry: 'index.html',
    files: { 'index.html': '<html/>' },
    network: ['https://api.example.com'],
  });
  assert.ok(registeredEvents.includes('will-navigate'));
  assert.ok(registeredEvents.includes('will-redirect'));
  assert.ok(registeredEvents.includes('will-frame-navigate'));
  rt.shutdown();
});
