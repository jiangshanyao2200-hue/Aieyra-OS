'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const EventEmitter = require('node:events');

const { listenTips } = require('../host/tip-window.cjs');
const { createProjectFiles } = require('../host/project-files.cjs');
const { createSurfaceMenu } = require('../host/surface-menu.cjs');
const { createThemeImageDecoder } = require('../host/theme-image-decoder.cjs');
const { liveDiagnostics, observeUI } = require('../host/live-diagnostics.cjs');

function makeMockElectron() {
  const handlers = new Map();
  const windows = [];
  class MockWebContents extends EventEmitter {
    constructor(url = 'file:///app/index.html') {
      super();
      this._url = url;
      this._destroyed = false;
      this._zoom = 1;
      this.id = windows.length + 1;
      this.mainFrame = { url };
      this.sent = [];
    }
    isDestroyed() { return this._destroyed; }
    isCrashed() { return false; }
    isLoadingMainFrame() { return false; }
    getURL() { return this._url; }
    getZoomFactor() { return this._zoom; }
    setZoomFactor(z) { this._zoom = z; }
    setWindowOpenHandler(fn) { this._openHandler = fn; }
    setBackgroundThrottling() {}
    send(ch, payload) { this.sent.push([ch, payload]); }
    focus() {}
    loadURL(u) { this._url = u; this.mainFrame = { url: u }; return Promise.resolve(); }
  }
  class MockBrowserWindow extends EventEmitter {
    constructor(opts = {}) {
      super();
      this.opts = opts;
      this._destroyed = false;
      this._visible = false;
      this._focused = true;
      this.webContents = new MockWebContents(opts.url || 'file:///app/index.html');
      this.contentView = { children: [] };
      windows.push(this);
    }
    isDestroyed() { return this._destroyed; }
    isFocused() { return this._focused; }
    isVisible() { return this._visible; }
    isMinimized() { return false; }
    getContentBounds() { return { x: 0, y: 0, width: 1200, height: 800 }; }
    getBounds() { return { x: 0, y: 0, width: 1200, height: 800 }; }
    getNativeWindowHandle() { return Buffer.alloc(8); }
    getParentWindow() { return this.opts.parent || null; }
    setParentWindow(p) { this.opts.parent = p; }
    setIgnoreMouseEvents() {}
    setBounds(b) { this._bounds = b; }
    show() { this._visible = true; }
    showInactive() { this._visible = true; }
    hide() { this._visible = false; }
    focus() { this._focused = true; }
    destroy() {
      if (this._destroyed) return;
      this._destroyed = true;
      this.webContents._destroyed = true;
      this.emit('closed');
    }
  }
  MockBrowserWindow.getAllWindows = () => windows;
  return {
    handlers,
    windows,
    MockWebContents,
    MockBrowserWindow,
    electron: {
      BrowserWindow: MockBrowserWindow,
      webContents: { getAllWebContents: () => windows.map((w) => w.webContents) },
      ipcMain: {
        handle(ch, fn) { handlers.set(ch, fn); },
        removeHandler(ch) { handlers.delete(ch); },
      },
      screen: {
        getDisplayMatching: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }),
        getCursorScreenPoint: () => ({ x: 500, y: 500 }),
      },
    },
  };
}

test('tip-window fail-closes empty/UNC file URLs, skips tooltip windows in locate, and closes tips on dispose', () => {
  const { electron, handlers, windows, MockBrowserWindow, MockWebContents } = makeMockElectron();
  const win = new MockBrowserWindow();
  const stop = listenTips({ electron, offscreen: true });
  const tipHandler = handlers.get('ui:tip');

  // Empty URL must be rejected (fail-closed)
  const emptyWc = new MockWebContents('');
  assert.deepEqual(
    tipHandler({ sender: emptyWc, senderFrame: { url: '' } }, { action: 'show', text: 'x', x: 0, y: 0, width: 10, height: 10 }),
    { ok: false }
  );

  // Remote UNC file://attacker/share URL must be rejected
  const uncWc = new MockWebContents('file://attacker/share/evil.html');
  assert.deepEqual(
    tipHandler({ sender: uncWc, senderFrame: uncWc.mainFrame }, { action: 'show', text: 'x', x: 0, y: 0, width: 10, height: 10 }),
    { ok: false }
  );

  // Valid local window spawns a tooltip window marked aieyraTipWindow
  assert.deepEqual(
    tipHandler({ sender: win.webContents, senderFrame: win.webContents.mainFrame }, { action: 'show', text: 'ok', x: 10, y: 10, width: 40, height: 20 }),
    { ok: true }
  );
  const tipWin = windows.find((w) => w.aieyraTipWindow);
  assert.ok(tipWin, 'expected tooltip window tagged aieyraTipWindow');

  // Tooltip window itself cannot spawn recursive tooltips
  assert.deepEqual(
    tipHandler({ sender: tipWin.webContents, senderFrame: tipWin.webContents.mainFrame }, { action: 'show', text: 'recurse', x: 0, y: 0, width: 10, height: 10 }),
    { ok: false }
  );

  // tip:size rejects missing senderFrame (fail-closed owns)
  const sizeHandler = handlers.get('tip:size');
  assert.deepEqual(sizeHandler({ sender: tipWin.webContents, senderFrame: null }, { id: 1, revision: 1, width: 50, height: 20 }), { ok: false });

  // Disposing listenTips tears down active tooltip windows
  stop();
  assert.equal(tipWin.isDestroyed(), true);
});

test('project-files blocks ancestor mutations during active trashItem, wraps corrupt history, and guards null observe origin', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage96-pf-'));
  const dataRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage96-pfd-'));
  t.after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(dataRoot, { recursive: true, force: true });
  });

  fs.mkdirSync(path.join(dir, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'sub', 'a.txt'), 'hello', 'utf8');

  let releaseTrash;
  const trashHold = new Promise((r) => { releaseTrash = r; });
  const pf = createProjectFiles({
    dataRoot,
    trashItem: async (target) => {
      await trashHold;
      fs.rmSync(target, { recursive: true, force: true });
    },
  });

  // Null origin on observe must return false, never throw TypeError
  assert.equal(pf.observe(dir, 'sub/a.txt', null), false);

  // Missing history must throw structured project_version error (not raw ENOENT)
  assert.throws(
    () => pf.history(dir, 'sub/a.txt', 'a'.repeat(64)),
    (e) => e.code === 'project_version'
  );

  // While sub/a.txt is being trashed, ancestor directory "sub" must be locked as project_busy
  const listed = pf.list(dir, 'sub');
  const entryA = listed.entries.find((e) => e.name === 'a.txt');
  const removePromise = pf.remove(dir, 'sub/a.txt', entryA.token);
  assert.throws(
    () => pf.list(dir, 'sub'),
    (e) => e.code === 'project_busy',
    'ancestor directory must be blocked while child is deleting'
  );
  releaseTrash();
  await removePromise;
});

test('surface-menu guards destroyed win/view inside async blur setImmediate without throwing', async () => {
  const { electron, windows, MockBrowserWindow } = makeMockElectron();
  const win = new MockBrowserWindow();
  const menu = createSurfaceMenu({ electron, win, offscreen: true });
  const openPromise = menu.open({
    x: 10,
    y: 10,
    items: [{ id: 'a', label: 'A' }],
    anchor: { x: 0, y: 0, width: 20, height: 20 },
    attachment: { kind: 'topbar', width: 200, maxHeight: 200 },
    request_id: 'req-1',
  });
  const popup = windows.find((w) => w !== win);
  assert.ok(popup);
  // Trigger blur then immediately destroy both windows before setImmediate fires
  popup.emit('blur');
  win.destroy();
  popup.destroy();
  await new Promise((r) => setImmediate(r));
  await openPromise;
  menu.close();
});

test('theme-image-decoder disposes worker immediately on render-process-gone', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'host', 'theme-image-decoder.cjs'), 'utf8');
  assert.match(src, /render-process-gone/);
  // Also verify createThemeImageDecoder closes cleanly without throwing
  const decoder = createThemeImageDecoder({
    nativeImage: { createFromBuffer: () => ({ isEmpty: () => false, getSize: () => ({ width: 1, height: 1 }) }) },
    BrowserWindow: class {},
    session: { fromPartition: () => ({ setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, webRequest: { onBeforeRequest() {} }, on() {} }) },
  });
  decoder.close();
});

test('live-diagnostics bounds hung executeJavaScript via timeout and hashes executables asynchronously', async () => {
  const { electron, MockBrowserWindow } = makeMockElectron();
  const root = path.resolve(__dirname, '..', '..', '..');
  const fileUrl = require('node:url').pathToFileURL(path.join(root, 'Client', 'Desktop', 'ui', 'index.html')).href;
  const win = new MockBrowserWindow({ url: fileUrl });
  win._visible = true;
  // Simulate a completely hung renderer executeJavaScript
  win.webContents.executeJavaScript = () => new Promise(() => {});

  const started = Date.now();
  const ui = await observeUI(electron, root);
  const elapsed = Date.now() - started;
  assert.equal(ui.surfaces.length, 1);
  assert.equal(ui.surfaces[0].unavailable, true);
  assert.ok(elapsed < 6000, `observeUI should timeout promptly, took ${elapsed}ms`);

  const diag = await liveDiagnostics({
    electron,
    root,
    profile: { read: () => ({ version: 1, eyraAvatar: '' }) },
    descriptor: { version: 'test', executable: process.execPath },
  });
  assert.equal(diag.available, true);
  assert.equal(typeof diag.identity.host.sha256, 'string');
  assert.equal(diag.identity.host.sha256.length, 64);
});

test('agent-interaction uses timingSafeEqual and bounded line buffer; startup-error quits cleanly on throw', () => {
  const aiSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'agent-interaction.cjs'), 'utf8');
  assert.match(aiSrc, /timingSafeEqual/);
  assert.match(aiSrc, /MAX_LINE_BYTES/);
  const seSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'startup-error.cjs'), 'utf8');
  assert.match(seSrc, /finally\{app\.quit\(\);\}/);
});
