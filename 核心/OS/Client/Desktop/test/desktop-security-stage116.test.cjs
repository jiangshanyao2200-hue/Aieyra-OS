'use strict';
// Stage 116 regression tests: Desktop host, Theme pre-decode bomb guard,
// PageDialog surrogate safety, Resources publish validation, ChatBrowser SSRF,
// ThemePresetFiles UNC/junction guard, ShellWindow nav deny, MatrixWindow race,
// Sessions O_NOFOLLOW/fd TOCTOU, Servers base64 padding bypass, Preload subframe isolation.
const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');

const { askPageDialog } = require('../host/page-dialog.cjs');
const { imageDecoder, preDecodeImageDimensions } = require('../../../Theme/runtime/official-library.cjs');
const { createResources } = require('../host/resources.cjs');
const { startChatBrowser } = require('../host/chat-browser.cjs');
const { themePresetFile } = require('../host/theme-preset-files.cjs');
const { ShellWindow } = require('../host/shell-window.cjs');
const sessions = require('../src/sessions.cjs');
const { createServers } = require('../../../Program/os/servers/service.cjs');

const DESKTOP_ROOT = path.resolve(__dirname, '..');

function makeTemp(t, prefix) {
  const realTmp = fs.realpathSync(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(realTmp, prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function trySymlink(target, linkPath, type = 'file') {
  try {
    fs.symlinkSync(target, linkPath, type);
    return true;
  } catch (err) {
    if (err && (err.code === 'EPERM' || err.code === 'EACCES')) return false;
    throw err;
  }
}

function makePngHeader(width, height) {
  const buf = Buffer.alloc(24, 0);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function makeJpegSof0(width, height) {
  const buf = Buffer.alloc(32, 0);
  buf[0] = 0xff; buf[1] = 0xd8; // SOI
  buf[2] = 0xff; buf[3] = 0xc0; // SOF0
  buf.writeUInt16BE(11, 4);     // segment length
  buf[6] = 8;                   // precision
  buf.writeUInt16BE(height, 7);
  buf.writeUInt16BE(width, 9);
  return buf;
}

function makeWebpVp8x(width, height) {
  const buf = Buffer.alloc(30, 0);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(22, 4);
  buf.write('WEBP', 8, 'ascii');
  buf.write('VP8X', 12, 'ascii');
  buf.writeUInt32LE(10, 16);
  const wMinus1 = width - 1;
  const hMinus1 = height - 1;
  buf[24] = wMinus1 & 0xff; buf[25] = (wMinus1 >> 8) & 0xff; buf[26] = (wMinus1 >> 16) & 0xff;
  buf[27] = hMinus1 & 0xff; buf[28] = (hMinus1 >> 8) & 0xff; buf[29] = (hMinus1 >> 16) & 0xff;
  return buf;
}

test('askPageDialog & page-dialog.mjs handle lone UTF-16 surrogates without URIError or modal leak', async () => {
  let closed = false;
  let loadedHash = '';
  const fakeSession = {
    setPermissionRequestHandler() {},
    setPermissionCheckHandler() {},
    on() {},
  };
  const owner = new EventEmitter();
  owner.isDestroyed = () => false;

  class FakeBox extends EventEmitter {
    constructor() {
      super();
      this._destroyed = false;
      this.webContents = Object.assign(new EventEmitter(), {
        session: fakeSession,
        setWindowOpenHandler() {},
      });
    }
    isDestroyed() { return this._destroyed; }
    close() { this._destroyed = true; closed = true; }
    async loadFile(_file, opts) {
      loadedHash = opts?.hash || '';
      queueMicrotask(() => this.emit('page-title-updated', { preventDefault() {} }, 'aieyra:ok:' + encodeURIComponent('ok')));
    }
  }

  // Lone high + low surrogates must be sanitized before encodeURIComponent, never throw or leak modal
  const res = await askPageDialog(FakeBox, owner, {
    kind: 'prompt',
    message: 'bad \uD800 msg',
    value: 'val \uDC00 end',
    offscreen: true,
  });
  assert.equal(res, 'ok');
  assert.equal(closed, true);
  const decoded = JSON.parse(decodeURIComponent(loadedHash));
  assert.equal(decoded.message, 'bad \uFFFD msg');
  assert.equal(decoded.value, 'val \uFFFD end');

  // Synchronous throw during loadFile must still clean up modal window cleanly
  let failClosed = false;
  class FailingBox extends FakeBox {
    close() { this._destroyed = true; failClosed = true; }
    loadFile() { throw new Error('sync load failure'); }
  }
  const resFail = await askPageDialog(FailingBox, owner, { kind: 'alert', message: 'hi', value: '', offscreen: true });
  assert.equal(resFail, null);
  assert.equal(failClosed, true);

  // page-dialog.mjs submitting lone surrogate must sanitize instead of throwing URIError
  const src = fs.readFileSync(require.resolve('../ui/page-dialog.mjs'), 'utf8');
  const elements = {
    message: { textContent: '', hidden: false },
    value: { value: '', hidden: false, focus() {}, select() {} },
    cancel: { hidden: false, focus() {} },
    ok: { focus() {} },
    form: { setAttribute() {} },
  };
  const doc = { title: '', getElementById: id => elements[id] };
  vm.runInNewContext(src, {
    document: doc,
    location: { hash: '#' + encodeURIComponent(JSON.stringify({ kind: 'prompt', message: 'ask', value: '' })) },
    addEventListener() {},
    decodeURIComponent,
    encodeURIComponent,
    JSON,
    String,
    Error,
  });
  elements.value.value = 'reply-\uD800-tail';
  elements.form.onsubmit({ preventDefault() {} });
  assert.equal(doc.title, 'aieyra:ok:' + encodeURIComponent('reply-\uFFFD-tail'));
});

test('official-library preDecodeImageDimensions & imageDecoder block decompression bombs BEFORE nativeImage.createFromBuffer', () => {
  assert.deepEqual(preDecodeImageDimensions(makePngHeader(1920, 1080)), { width: 1920, height: 1080 });
  assert.deepEqual(preDecodeImageDimensions(makeJpegSof0(800, 600)), { width: 800, height: 600 });
  assert.deepEqual(preDecodeImageDimensions(makeWebpVp8x(2560, 1440)), { width: 2560, height: 1440 });
  assert.deepEqual(preDecodeImageDimensions(Buffer.from('not-an-image')), { width: 0, height: 0 });

  let nativeDecodeCalls = 0;
  const fakeNative = {
    createFromBuffer() {
      nativeDecodeCalls++;
      return {
        isEmpty: () => false,
        getSize: () => ({ width: 640, height: 480 }),
        crop() { return this; },
        resize() { return this; },
        toPNG: () => Buffer.from('ok'),
        toJPEG: () => Buffer.from('ok'),
      };
    },
  };
  const decode = imageDecoder(fakeNative);

  // 32768x32768 PNG decompression bomb MUST be rejected before touching nativeImage
  const pngBomb = makePngHeader(32768, 32768);
  assert.throws(() => decode(pngBomb, { category: 'background', variant: 'image' }), /尺寸过大/);
  assert.throws(() => decode(pngBomb, { category: 'background', variant: 'file', width: 1920, height: 1080 }), /尺寸过大/);
  assert.equal(nativeDecodeCalls, 0, 'nativeImage.createFromBuffer must NEVER be invoked on oversized image header');

  // 20000x4000 (> 32M pixels) WebP bomb MUST also be rejected pre-decode
  const webpBomb = makeWebpVp8x(20000, 4000);
  assert.throws(() => decode(webpBomb, { category: 'background', variant: 'image', preview: true }), /尺寸过大/);
  assert.equal(nativeDecodeCalls, 0);

  // variant='file' dimension mismatch rejected pre-decode
  const wrongSizePng = makePngHeader(640, 480);
  assert.throws(() => decode(wrongSizePng, { category: 'background', variant: 'file', width: 1920, height: 1080 }), /实际尺寸与目录不一致/);
  assert.equal(nativeDecodeCalls, 0);

  // Normal 640x480 PNG proceeds to nativeImage
  const out = decode(wrongSizePng, { category: 'background', variant: 'image' });
  assert.equal(nativeDecodeCalls, 1);
  assert.match(out, /^data:image\/jpeg;base64,/);
});

test('main.cjs enforces strict artifact allowlist + lstat, openPreview frame/redirect url handling, mainFrame page-dialog, and chooseImage pre-decode bounds', () => {
  const src = fs.readFileSync(require.resolve('../host/main.cjs'), 'utf8');
  assert.match(src, /const BLOCKED_ARTIFACT_OPEN_EXT=/);
  assert.match(src, /const ALLOWED_ARTIFACT_OPEN_EXT=/);
  assert.match(src, /!ALLOWED_ARTIFACT_OPEN_EXT\.test\(artifactPath\)/);
  // The shared checker now inspects each path component before returning
  // the final lstat. Opening still has to reject links and non-files.
  assert.match(src, /const assertSafeArtifactChain=target=>\{[\s\S]*?for\(const seg of resolved\.slice\(parsed\.root\.length\)[\s\S]*?const segSt=fs\.lstatSync\(cur,\{bigint:true\}\);[\s\S]*?if\(segSt\.isSymbolicLink\(\)\)throw [\s\S]*?return fs\.lstatSync\(resolved,\{bigint:true\}\);/);
  assert.match(src, /const st=assertSafeArtifactChain\(artifactPath\);\s*if\(st\.isSymbolicLink\(\)\|\|!st\.isFile\(\)\|\|st\.nlink>1n\)throw [^\n]+\s*const error=await shell\.openPath\(artifactPath\)/);
  assert.match(src, /const guardNavigation=\(event,url\)=>\{const target=typeof url==='string'\?url:event\?\.url;/);
  assert.match(src, /preview\.webContents\.on\('will-frame-navigate',guardNavigation\);/);
  assert.match(src, /preview\.webContents\.on\('will-redirect',\(event,url\)=>\{const target=typeof url==='string'\?url:event\?\.url;/);
  assert.match(src, /ipcMain\.on\('aieyra-page-dialog',\(event,kind,message,value\)=>\{[\s\S]{0,260}event\.senderFrame!==event\.sender\.mainFrame/);
  assert.match(src, /officialLib\.preDecodeImageDimensions\(bytes\)/);
  assert.match(src, /const MAX_IMG_BYTES = 8 \* 1024 \* 1024;/);
});

test('resources.cjs blocks expanded sensitive credential paths and enforces format validation on center_publish_file', async (t) => {
  const root = makeTemp(t, 'res-s116-');
  const resDir = path.join(root, 'resources');
  const pubDir = path.join(root, 'public');
  const kubeDir = path.join(pubDir, '.kube');
  fs.mkdirSync(kubeDir, { recursive: true });

  const sensitiveFiles = [
    path.join(pubDir, '.npmrc'),
    path.join(pubDir, '.netrc'),
    path.join(pubDir, '.git-credentials'),
    path.join(pubDir, 'kubeconfig'),
    path.join(pubDir, 'Login Data'),
    path.join(kubeDir, 'config'),
  ];
  for (const f of sensitiveFiles) fs.writeFileSync(f, 'secret-token');

  let inspectCalls = 0;
  let beginCalls = 0;
  const resources = createResources({
    client: {
      async call(p) {
        if (p.action === 'center_begin') { beginCalls++; return { uploadId: 'up-1' }; }
        if (p.action === 'center_upload_status') return { received: 0 };
        if (p.action === 'center_chunk') return { ok: true };
        if (p.action === 'center_commit') return { ok: true, committed: true };
        throw Error('unexpected ' + p.action);
      },
    },
    directory: resDir,
    modPackages: {
      async call(p) {
        if (p.action === 'mod_inspect') {
          inspectCalls++;
          return { ok: false, error: '不是有效的角色 ZIP 包' };
        }
        return { ok: true, items: [] };
      },
    },
  });
  t.after(() => resources.close());

  const makeManifest = (buf, kind, name) => ({
    schema: 'aieyra-resource/1',
    id: 'acme.pub',
    version: '1.0.0',
    kind,
    permissions: [],
    artifact: { name, size: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') },
  });

  // 1) Non-role, non-program kinds MUST use .aieyra bundle format
  const rawTxt = path.join(pubDir, 'notes.txt');
  const rawBuf = Buffer.from('arbitrary raw file');
  fs.writeFileSync(rawTxt, rawBuf);
  for (const kind of ['prompt', 'theme', 'tool', 'drawing']) {
    await assert.rejects(
      () => resources.call({
        action: 'center_publish_file',
        confirmed: true,
        request_id: 'req-fmt-0123456789',
        file: rawTxt,
        manifest: makeManifest(rawBuf, kind, 'notes.txt'),
      }),
      /\.aieyra/
    );
  }
  // Native program kind also rejects arbitrary raw .txt
  await assert.rejects(
    () => resources.call({
      action: 'center_publish_file',
      confirmed: true,
      request_id: 'req-prog-012345678',
      file: rawTxt,
      manifest: makeManifest(rawBuf, 'program', 'notes.txt'),
    }),
    /压缩包|\.aieyra/
  );

  // 2) Newly added sensitive filenames and segments rejected even with .aieyra/.zip manifest
  for (const f of sensitiveFiles) {
    const buf = fs.readFileSync(f);
    await assert.rejects(
      () => resources.call({
        action: 'center_publish_file',
        confirmed: true,
        request_id: 'req-sens-0123456789',
        file: f,
        manifest: makeManifest(buf, 'role', 'pkg.zip'),
      }),
      /敏感凭据/
    );
  }

  // 3) Role publish invokes modPackages inspectRole BEFORE center_begin
  const fakeZip = path.join(pubDir, 'fake.zip');
  const fakeBuf = Buffer.from('not-a-valid-role-zip');
  fs.writeFileSync(fakeZip, fakeBuf);
  await assert.rejects(
    () => resources.call({
      action: 'center_publish_file',
      confirmed: true,
      request_id: 'req-role-012345678',
      file: fakeZip,
      manifest: makeManifest(fakeBuf, 'role', 'fake.zip'),
    }),
    /不是有效的角色 ZIP 包/
  );
  assert.equal(inspectCalls, 1);
  assert.equal(beginCalls, 0);
});

test('chat-browser enforces async DNS validation in onBeforeRequest, will-frame-navigate, and reload', async (t) => {
  let beforeReqHandler = null;
  const wcHandlers = new Map();
  let currentUrl = 'https://public.example/page';
  let loadUrlCalls = 0;

  const sessionMock = {
    fromPartition() {
      return {
        setPermissionRequestHandler() {},
        setPermissionCheckHandler() {},
        on() {},
        webRequest: {
          onBeforeRequest(fn) { beforeReqHandler = fn; },
        },
        clearStorageData: () => Promise.resolve(),
        clearCache: () => Promise.resolve(),
      };
    },
  };
  class FakeBrowserWindow {
    constructor() {
      this._destroyed = false;
      this.webContents = {
        setFrameRate() {},
        setWindowOpenHandler() {},
        on(ev, fn) { wcHandlers.set(ev, fn); },
        loadURL: async (u) => { loadUrlCalls++; currentUrl = u; },
        getURL: () => currentUrl,
        getTitle: () => 'Example',
        capturePage: async () => ({ isEmpty: () => true }),
        executeJavaScriptInIsolatedWorld: async () => ({ url: currentUrl, title: 'Example', text: 'hi', elements: [] }),
      };
    }
    getTitle() { return 'Example'; }
    isDestroyed() { return this._destroyed; }
    destroy() { this._destroyed = true; }
  }

  let dnsMap = { 'public.example': [{ address: '93.184.216.34', family: 4 }], 'rebind.example': [{ address: '127.0.0.1', family: 4 }] };
  const browser = await startChatBrowser({
    BrowserWindow: FakeBrowserWindow,
    session: sessionMock,
    lookup: async (host) => dnsMap[host] || [{ address: '10.0.0.5', family: 4 }],
  });
  t.after(() => browser.close());

  const opened = await browser.execute('owner-a', { action: 'open', url: 'https://public.example/page' });
  assert.equal(opened.ok, true);
  assert.equal(loadUrlCalls, 1);
  assert.equal(typeof beforeReqHandler, 'function');

  // 1) Async onBeforeRequest blocks DNS resolving to loopback/private IP
  const rPrivate = await new Promise(resolve => beforeReqHandler({ url: 'https://rebind.example/secret' }, resolve));
  assert.deepEqual(rPrivate, { cancel: true });
  const rPublic = await new Promise(resolve => beforeReqHandler({ url: 'https://public.example/asset.js' }, resolve));
  assert.deepEqual(rPublic, { cancel: false });

  // 2) will-frame-navigate wired and blocks non-public iframe navigation (both signature forms)
  const frameNav = wcHandlers.get('will-frame-navigate');
  assert.equal(typeof frameNav, 'function');
  let prevented1 = false;
  frameNav({ preventDefault() { prevented1 = true; } }, 'http://127.0.0.1:8080/admin');
  assert.equal(prevented1, true);
  let prevented2 = false;
  frameNav({ url: 'file:///etc/passwd', preventDefault() { prevented2 = true; } });
  assert.equal(prevented2, true);

  // 3) Reload after DNS rebinding to private IP must reject BEFORE calling wc.loadURL()
  dnsMap['public.example'] = [{ address: '169.254.169.254', family: 4 }];
  await assert.rejects(
    () => browser.execute('owner-a', { action: 'reload', tab_id: opened.tab_id }),
    /仅支持公开 HTTP\(S\) 网页/
  );
  assert.equal(loadUrlCalls, 1);
});

test('theme-preset-files rejects UNC/device paths and symlinks on import and export', async (t) => {
  const dir = makeTemp(t, 'preset-s116-');
  const realFile = path.join(dir, 'preset.json');
  fs.writeFileSync(realFile, '{}');
  const symFile = path.join(dir, 'sym-preset.json');
  const hasSym = trySymlink(realFile, symFile);

  const core = async (op, p) => {
    if (op === 'settings' && p.action === 'os_appearance_read') {
      return { ok: true, version: 'v1', settings: { theme_presets: {} } };
    }
    return { ok: true };
  };

  // UNC path on import must be rejected before lstat
  await assert.rejects(
    () => themePresetFile({
      core,
      dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: ['\\\\evil.invalid\\share\\p.json'] }) },
      parent: null,
    }, { action: 'os_theme_preset_import', id: 'preset-1', expected_version: 'v1' }),
    /路径无效/
  );

  // Device path on import rejected
  await assert.rejects(
    () => themePresetFile({
      core,
      dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: ['//?/C:/secret.json'] }) },
      parent: null,
    }, { action: 'os_theme_preset_import', id: 'preset-1', expected_version: 'v1' }),
    /路径无效/
  );

  // Symlink on import rejected
  if (hasSym) {
    await assert.rejects(
      () => themePresetFile({
        core,
        dialog: { showOpenDialog: async () => ({ canceled: false, filePaths: [symFile] }) },
        parent: null,
      }, { action: 'os_theme_preset_import', id: 'preset-1', expected_version: 'v1' }),
      /不能经过链接/
    );
  }
});

test('ShellWindow wires deny-all window-open and navigation/webview guards on host.webContents', () => {
  let openHandler = null;
  const hostEvents = new Map();
  class FakeWC extends EventEmitter {
    constructor() { super(); this._destroyed = false; }
    isDestroyed() { return this._destroyed; }
    close() { this._destroyed = true; }
    getZoomFactor() { return 1; }
    send() {}
    loadURL() { return Promise.resolve(); }
    focus() {}
    setWindowOpenHandler(fn) { openHandler = fn; }
    on(ev, fn) { hostEvents.set(ev, fn); return super.on(ev, fn); }
  }
  class FakeBW extends EventEmitter {
    constructor() {
      super();
      this.id = 1;
      this._destroyed = false;
      this.webContents = new FakeWC();
      this.contentView = { addChildView() {} };
    }
    isDestroyed() { return this._destroyed; }
    getContentSize() { return [800, 600]; }
    loadFile() { return Promise.resolve(); }
    close() { this._destroyed = true; this.emit('closed'); }
  }
  class FakeView {
    constructor() { this.webContents = new FakeWC(); this._visible = true; }
    setBackgroundColor() {}
    setBounds() {}
    setVisible(v) { this._visible = v; }
    getVisible() { return this._visible; }
  }
  const win = new ShellWindow({
    electron: { ipcMain: { handle() {}, on() {} }, BrowserWindow: FakeBW, WebContentsView: FakeView },
    title: 'Guard Test',
  });
  try {
    assert.deepEqual(openHandler({ url: 'https://evil.invalid' }), { action: 'deny' });
    for (const ev of ['will-navigate', 'will-redirect', 'will-frame-navigate', 'will-attach-webview']) {
      let prevented = false;
      const fn = hostEvents.get(ev);
      assert.equal(typeof fn, 'function', `host.webContents must bind ${ev}`);
      fn({ preventDefault() { prevented = true; } });
      assert.equal(prevented, true, `host.webContents ${ev} must preventDefault`);
    }
  } finally {
    win.close();
  }
});

test('matrix-window.cjs tracks desiredVisible so pre-ready hide command prevents ready-to-show flash', () => {
  const src = fs.readFileSync(require.resolve('../src/matrix-window.cjs'), 'utf8');
  assert.match(src, /let initialized=false,windowReady=false,desiredVisible=true;/);
  assert.match(src, /desiredVisible=value\.action!=='hide';/);
  assert.match(src, /win\.once\('ready-to-show',\(\)=>\{if\(!win\|\|win\.isDestroyed\(\)\)return;if\(desiredVisible\)win\.showInactive\(\);sendSocket\(\{ready:true\}\);\}\);/);
});

test('sessions.cjs reads regular jsonl via O_NOFOLLOW fd and fails closed on symlinked jsonl or lock files', async (t) => {
  const dir = makeTemp(t, 'sess-s116-');
  const id = 'a'.repeat(32);
  const sessFile = path.join(dir, id + '.jsonl');
  fs.writeFileSync(sessFile, JSON.stringify({ kind: 'message', value: { role: 'user', content: 'Hello Session 116' } }) + '\n');

  const desc = await sessions.describe(sessFile);
  assert.equal(desc.id, id);
  assert.equal(desc.title, 'Hello Session 116');
  assert.equal(desc.messages, 1);
  assert.equal(desc.active, false);

  // Directory masquerading as .lock must fail closed (active === true)
  const lockPath = path.join(dir, id + '.lock');
  fs.mkdirSync(lockPath);
  const descDirLock = await sessions.describe(sessFile);
  assert.equal(descDirLock.active, true);
  fs.rmSync(lockPath, { recursive: true, force: true });

  // Symlinked .lock must fail closed (active === true), symlinked .jsonl must throw
  const target = path.join(dir, 'outside.txt');
  fs.writeFileSync(target, 'secret');
  if (trySymlink(target, lockPath)) {
    const descSymLock = await sessions.describe(sessFile);
    assert.equal(descSymLock.active, true);
    fs.unlinkSync(lockPath);
  }
  const symId = 'b'.repeat(32);
  const symJsonl = path.join(dir, symId + '.jsonl');
  if (trySymlink(sessFile, symJsonl)) {
    await assert.rejects(() => sessions.describe(symJsonl), /会话文件无效/);
  }
});

test('Program/os/servers service.cjs rejects base64 "=" padding bypass in setImageData', async (t) => {
  const dir = makeTemp(t, 'srv-s116-');
  const svc = createServers({ dataDir: dir });
  t.after(() => svc.close());

  const saved = await svc.call({
    action: 'save',
    name: 'Box',
    host: '198.51.100.10',
    user: 'ops',
    port: 22,
    auth: 'agent',
  });
  const id = saved.server.id;

  // Massive trailing '=' padding bypass (>5 MiB) must be rejected immediately
  const hugePad = 'data:image/png;base64,AAAA' + '='.repeat(6 * 1024 * 1024);
  await assert.rejects(() => svc.call({ action: 'image_data', id, data: hugePad }), /图片太大|只支持/);

  // Mid-string '=' or >2 trailing '=' must be rejected
  await assert.rejects(() => svc.call({ action: 'image_data', id, data: 'data:image/png;base64,AAAA=AAAA' }), /只支持/);
  await assert.rejects(() => svc.call({ action: 'image_data', id, data: 'data:image/png;base64,AA===' }), /只支持/);
  await assert.rejects(() => svc.call({ action: 'image_data', id, data: 'data:image/png;base64,AAA' }), /只支持/);

  // Valid base64 PNG data URL succeeds
  const validPng = 'data:image/png;base64,' + makePngHeader(16, 16).toString('base64');
  const ok = await svc.call({ action: 'image_data', id, data: validPng });
  assert.equal(ok.ok, true);
  assert.equal(ok.image, validPng);
});

test('extension-preload.cjs and preview-preload.cjs expose ZERO globals in subframes', () => {
  function runPreload(relPath, { isMainFrame = true, argv = [] } = {}) {
    const filePath = path.join(DESKTOP_ROOT, relPath);
    const code = fs.readFileSync(filePath, 'utf8');
    const exposed = {};
    let execMainCalls = 0;
    const ipcRenderer = {
      invoke: async () => ({ ok: true }),
      send() {},
      sendSync: () => null,
      on() { return ipcRenderer; },
      removeListener() { return ipcRenderer; },
    };
    const electron = {
      contextBridge: {
        exposeInMainWorld(name, val) { exposed[name] = val; },
        executeInMainWorld() { execMainCalls++; },
      },
      ipcRenderer,
      webFrame: { executeJavaScript: async () => { execMainCalls++; } },
      webUtils: { getPathForFile: () => '' },
    };
    vm.runInNewContext(code, {
      require: id => { if (id === 'electron') return electron; throw Error('unexpected ' + id); },
      process: { isMainFrame, argv: ['electron', ...argv] },
      window: { addEventListener() {}, removeEventListener() {} },
      document: { documentElement: null, addEventListener() {}, querySelector: () => null },
      Uint8Array, Array, Object, String, Error, Promise,
      setTimeout, clearTimeout,
      MutationObserver: class { observe() {} disconnect() {} },
    }, { filename: filePath });
    return { exposed, execMainCalls };
  }

  for (const kind of ['shell', 'settings', 'hub', 'contacts', 'code', 'workspace', 'conversation']) {
    const sub = runPreload('host/extension-preload.cjs', {
      isMainFrame: false,
      argv: [`--aieyra-extension-kind=${kind}`],
    });
    assert.deepEqual(Object.keys(sub.exposed), [], `extension-preload (${kind}) must expose nothing in subframe`);
    const main = runPreload('host/extension-preload.cjs', {
      isMainFrame: true,
      argv: [`--aieyra-extension-kind=${kind}`],
    });
    assert.ok(main.exposed.aieyraExtension, `extension-preload (${kind}) must expose aieyraExtension in main frame`);
  }

  const previewSub = runPreload('host/preview-preload.cjs', { isMainFrame: false });
  assert.deepEqual(Object.keys(previewSub.exposed), [], 'preview-preload must expose nothing in subframe');
  assert.equal(previewSub.execMainCalls, 0, 'preview-preload must not install page dialog overrides in subframe');

  const previewMain = runPreload('host/preview-preload.cjs', { isMainFrame: true });
  assert.equal(typeof previewMain.exposed.__aieyraPageDialog, 'function');
  assert.equal(previewMain.execMainCalls, 1);
});
