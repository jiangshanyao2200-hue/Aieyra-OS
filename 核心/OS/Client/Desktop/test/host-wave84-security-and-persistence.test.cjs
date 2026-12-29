'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {EventEmitter} = require('node:events');
const {pathToFileURL} = require('node:url');

const {projectIndex, plainDirectory, readJSON, atomic} = require('../host/project-index.cjs');
const {createProjectFiles} = require('../host/project-files.cjs');
const {createOfficialAccount, ACCOUNT} = require('../host/official-account.cjs');
const {executableIdentity, runtimeIdentity, surfaceOwner, liveDiagnostics} = require('../host/live-diagnostics.cjs');
const {createEyraPresence, publicFrame, presenceGeometry} = require('../host/eyra-presence.cjs');

function makeTmp(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return dir;
}

function trySymlink(target, linkPath, type) {
  try {
    fs.symlinkSync(target, linkPath, type);
    return true;
  } catch (err) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(err?.code)) return false;
    throw err;
  }
}

test('Wave 84 project-index: rejects UNC/control-char roots and symlinked ancestors before mkdir', async t => {
  assert.throws(() => projectIndex('\\\\evil.invalid\\share\\ws'), /项目目录已更改/);
  assert.throws(() => projectIndex('//evil.invalid/share/ws'), /项目目录已更改/);
  assert.throws(() => projectIndex('C:\\tmp\\bad\x00root'), /项目目录已更改/);
  await assert.rejects(() => plainDirectory('\\\\evil.invalid\\share\\dir', false), /项目目录已更改/);
  await assert.rejects(() => atomic('\\\\evil.invalid\\share\\a.json', '{}'), /工作区记录暂时不可读/);

  const tmp = makeTmp(t, 'w84-projidx-');
  const outside = path.join(tmp, 'outside');
  fs.mkdirSync(outside);
  const linkDir = path.join(tmp, 'link-dir');
  if (trySymlink(outside, linkDir, process.platform === 'win32' ? 'junction' : 'dir')) {
    const escapedChild = path.join(linkDir, 'nested', 'should-not-create');
    await assert.rejects(() => plainDirectory(escapedChild, false), /项目目录已更改/);
    assert.equal(fs.existsSync(path.join(outside, 'nested')), false, 'must NOT create directory through symlinked ancestor');
  }

  // Positive round-trip: regular directory + atomic write + readJSON
  const dataRoot = path.join(tmp, 'ws');
  const idx = projectIndex(dataRoot);
  const created = await idx.open({create: true, name: 'Clean Project'});
  assert.match(created.id, /^proj-/);
  const cat = await idx.catalog();
  assert.equal(cat.current, created.id);
  const jsonPath = path.join(dataRoot, 'projects.json');
  const loaded = await readJSON(jsonPath, null);
  assert.equal(loaded.current, created.id);
});

test('Wave 84 project-files: blocks UNC/reserved names, protects history on rename collision, and blocks symlinked private records', t => {
  const tmp = makeTmp(t, 'w84-projfiles-');
  const dataRoot = path.join(tmp, 'data');
  const projRoot = path.join(tmp, 'repo');
  fs.mkdirSync(dataRoot);
  fs.mkdirSync(projRoot);
  const pf = createProjectFiles({dataRoot});

  assert.throws(() => pf.list('\\\\evil.invalid\\share\\repo'), err => err.code === 'project_missing');
  assert.throws(() => pf.create('\\\\evil.invalid\\share\\newproj'), err => err.code === 'project_path');
  assert.throws(() => pf.create(path.join(tmp, 'CON')), err => err.code === 'project_name');
  assert.throws(() => pf.create(path.join(tmp, 'nul.txt')), err => err.code === 'project_name');
  assert.throws(() => pf.selection(projRoot, '\\\\evil.invalid\\share\\a.txt', 'file'), err => err.code === 'project_path');
  assert.throws(() => pf.selection(projRoot, path.join(projRoot, 'a\x00.txt'), 'file'), err => err.code === 'project_path');

  // Rename collision must fail BEFORE moving history folder
  fs.writeFileSync(path.join(projRoot, 'a.txt'), 'alpha');
  fs.writeFileSync(path.join(projRoot, 'b.txt'), 'beta');
  const readA = pf.read(projRoot, 'a.txt');
  assert.equal(readA.history.length, 1);
  assert.throws(() => pf.rename(projRoot, 'a.txt', 'b.txt', readA.version), err => err.code === 'EEXIST');
  // Source file & its history must remain intact!
  const afterA = pf.read(projRoot, 'a.txt');
  assert.equal(afterA.text, 'alpha');
  assert.equal(afterA.history.length, 1);
  assert.equal(fs.readFileSync(path.join(projRoot, 'b.txt'), 'utf8'), 'beta');

  // Symlinked private history content must be rejected cleanly
  const baseReal = fs.realpathSync(projRoot);
  const hash = s => crypto.createHash('sha256').update(s).digest('hex');
  const histDir = path.join(dataRoot, 'versions', hash(baseReal), hash('a.txt'));
  const entryId = afterA.history[0].id;
  const entryFile = path.join(histDir, entryId + '.txt');
  const secretFile = path.join(tmp, 'outside-secret.txt');
  fs.writeFileSync(secretFile, 'TOP_SECRET');
  fs.unlinkSync(entryFile);
  if (trySymlink(secretFile, entryFile, 'file')) {
    assert.throws(() => pf.history(projRoot, 'a.txt', entryId), err => err.code === 'project_version');
  }

  // Positive round-trip: draft + save + history read
  fs.writeFileSync(path.join(projRoot, 'ok.txt'), 'v1');
  const ok1 = pf.read(projRoot, 'ok.txt');
  pf.draft(projRoot, 'ok.txt', {text: 'v2-draft', baseText: 'v1', baseVersion: ok1.version});
  const ok2 = pf.save(projRoot, 'ok.txt', 'v2', ok1.version);
  assert.equal(ok2.text, 'v2');
  assert.equal(ok2.history.length, 2);
  const hist0 = pf.history(projRoot, 'ok.txt', ok2.history[0].id);
  assert.equal(hist0.text, 'v1');
});

test('Wave 84 official-account: blocks whitespace/control keys in select(), ignores Infinity in logs(), and guards will-frame-navigate', async t => {
  const queries = [];
  let keyReturn = 'sk-1234567890123456\tinjected';
  const cookies = new EventEmitter();
  cookies.get = async () => [{name: 'session'}];
  const api = {
    cookies,
    setPermissionRequestHandler() {},
    setPermissionCheckHandler() {},
    fetch: async (url, options) => {
      const u = new URL(url);
      queries.push(u.pathname + u.search);
      if (u.pathname === '/api/aieyra/session') return Response.json({success: true, data: {id: 11, status: 1, display_name: 'Tester'}});
      if (u.pathname === '/api/user/self') return Response.json({success: true, data: {id: 11, status: 1, display_name: 'Tester'}});
      if (u.pathname === '/api/token/') return Response.json({success: true, data: {items: [{id: 42, status: 1, name: 'K42', unlimited_quota: true}]}});
      if (u.pathname === '/api/token/42/key' && options.method === 'POST') return Response.json({success: true, data: {key: keyReturn}});
      if (u.pathname === '/api/log/self') return Response.json({success: true, data: {total: 0, items: []}});
      return new Response(null, {status: 404});
    },
  };
  const account = createOfficialAccount({session: {fromPartition: () => api}});
  t.after(() => account.close());
  await account.refresh();

  // select() rejects tab/space/control chars in API key
  await assert.rejects(() => account.select('42'), /Key 不可用/);
  keyReturn = 'sk-validkey0123456789';
  const selected = await account.select('42');
  assert.equal(selected.selectedTokenId, '42');

  // logs() ignores Infinity/NaN timestamps instead of sending start_timestamp=Infinity
  queries.length = 0;
  await account.logs({page: 1, page_size: 10, start: Infinity, end: Number.NaN});
  assert.equal(queries.length, 1);
  assert.doesNotMatch(queries[0], /start_timestamp|end_timestamp|Infinity|NaN/);

  await account.logs({page: 1, page_size: 10, start: 1700000000, end: 1700003600});
  assert.match(queries[1], /start_timestamp=1700000000/);
  assert.match(queries[1], /end_timestamp=1700003600/);

  // Static check: login() registers will-frame-navigate guard for both Electron signatures
  const src = fs.readFileSync(path.resolve(__dirname, '../host/official-account.cjs'), 'utf8');
  assert.match(src, /will-frame-navigate.*const target=typeof url==='string'\?url:details\?\.url;if\(!allowed\(target\)\)details\.preventDefault\(\)/);
});

test('Wave 84 live-diagnostics: rejects UNC/symlink executables, streams regular files safely, and guards malformed window handles', async t => {
  const tmp = makeTmp(t, 'w84-diag-');
  assert.equal(executableIdentity('\\\\evil.invalid\\share\\a.exe').available, false);
  assert.equal(executableIdentity('C:\\bad\x00.exe').available, false);

  const realExe = path.join(tmp, 'sample.bin');
  const payload = Buffer.from('Aieyra-OS-Wave84-Binary-Sample');
  fs.writeFileSync(realExe, payload);
  const expectedHash = crypto.createHash('sha256').update(payload).digest('hex');

  const id = executableIdentity(realExe);
  assert.equal(id.sha256, expectedHash);
  assert.equal(id.size, payload.length);

  const linkExe = path.join(tmp, 'link.bin');
  if (trySymlink(realExe, linkExe, 'file')) {
    assert.equal(executableIdentity(linkExe).available, false, 'symlink executable must be rejected');
  }

  // surfaceOwner must return null instead of throwing RangeError on empty/short native handles
  const badElectron = {
    BrowserWindow: {
      getAllWindows: () => [{
        isDestroyed: () => false,
        isVisible: () => true,
        isMinimized: () => false,
        webContents: {id: 7},
        contentView: {children: []},
        getNativeWindowHandle: () => Buffer.alloc(0),
      }],
    },
  };
  assert.equal(surfaceOwner(badElectron, 7), null);

  // Valid 8-byte native handle still decodes cleanly
  const goodBuf = Buffer.alloc(8);
  goodBuf.writeBigUInt64LE(123456n);
  const goodElectron = {
    BrowserWindow: {
      getAllWindows: () => [{
        isDestroyed: () => false,
        isVisible: () => true,
        isMinimized: () => false,
        webContents: {id: 9},
        contentView: {children: []},
        getNativeWindowHandle: () => goodBuf,
      }],
    },
  };
  assert.deepEqual(surfaceOwner(goodElectron, 9), {handle: '123456', visible: true});

  // runtimeIdentity handles UNC descriptor executable cleanly
  const rt = runtimeIdentity(tmp, {executable: '\\\\evil.invalid\\share\\core.exe'});
  assert.equal(rt.core.available, false);

  // liveDiagnostics works with async hashing + case-insensitive URL match
  const pageUrl = pathToFileURL(path.join(tmp, 'index.html')).href;
  const altCaseUrl = process.platform === 'win32' ? pageUrl.replace(/^file:\/\/\/([A-Z]):/, (_, d) => `file:///${d.toLowerCase()}:`) : pageUrl;
  const diag = await liveDiagnostics({
    electron: {
      BrowserWindow: {getAllWindows: () => []},
      webContents: {
        getAllWebContents: () => [{
          id: 1,
          isDestroyed: () => false,
          isCrashed: () => false,
          isLoadingMainFrame: () => false,
          getURL: () => altCaseUrl,
          getZoomFactor: () => 1,
          executeJavaScript: async () => ({view: 'home', viewport: {width: 800, height: 600}, toolReceipts: [], errors: [], avatars: []}),
        }],
      },
    },
    root: tmp,
    profile: {read: () => ({version: 1, eyraAvatar: ''})},
    descriptor: {executable: realExe},
  });
  assert.equal(diag.identity.core.sha256, expectedHash);
  assert.equal(diag.surfaces.length, 1);
});

test('Wave 84 eyra-presence: guards NaN geometry/null frame and blocks will-redirect + will-frame-navigate', t => {
  const f = publicFrame(null);
  assert.equal(f.instrument.data.state, 'idle');
  assert.ok(Number.isFinite(f.ringSize) && f.ringSize > 0);

  const g = presenceGeometry(Number.NaN, Number.NaN, Number.NaN, Number.NaN, Infinity, true);
  for (const k of ['x', 'y', 'width', 'height']) {
    assert.ok(Number.isFinite(g.bounds[k]), `bounds.${k} must be finite, got ${g.bounds[k]}`);
  }
  assert.ok(g.bounds.width >= 1 && g.bounds.height >= 1);

  let createdWc = null;
  class FakeWin extends EventEmitter {
    constructor() {
      super();
      this.contentView = {addChildView() {}, removeChildView() {}};
      this.webContents = {getZoomFactor: () => 1};
    }
    isDestroyed() { return false; }
    isVisible() { return true; }
    isMinimized() { return false; }
    getContentSize() { return [1280, 800]; }
  }
  class FakeWebContentsView {
    constructor() {
      this.webContents = Object.assign(new EventEmitter(), {
        id: 11,
        isDestroyed: () => false,
        setWindowOpenHandler() {},
        loadURL: async () => {},
        setZoomFactor() {},
        send() {},
        close() {},
      });
      createdWc = this.webContents;
    }
    setBackgroundColor() {}
    setVisible() {}
    setBounds() {}
  }
  const electron = {
    ipcMain: {handle() {}, removeHandler() {}},
    WebContentsView: FakeWebContentsView,
  };
  const presence = createEyraPresence({electron});
  t.after(() => presence.close());
  const win = new FakeWin();
  const s = presence.mount({window: () => win});
  s.refresh();
  assert.ok(createdWc);

  let navBlocked = false, redirBlocked = false, frameBlocked = false;
  createdWc.emit('will-navigate', {preventDefault() { navBlocked = true; }});
  createdWc.emit('will-redirect', {preventDefault() { redirBlocked = true; }});
  createdWc.emit('will-frame-navigate', {url: 'https://evil.invalid/', preventDefault() { frameBlocked = true; }});
  assert.equal(navBlocked, true);
  assert.equal(redirBlocked, true);
  assert.equal(frameBlocked, true);
});
