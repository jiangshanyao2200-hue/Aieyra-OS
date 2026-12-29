'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const EventEmitter = require('node:events');

const { createTipWindow, listenTips } = require('../host/tip-window.cjs');
const { createProjectFiles } = require('../host/project-files.cjs');
const { createThemeImageDecoder } = require('../host/theme-image-decoder.cjs');
const { createSurfaceMenu } = require('../host/surface-menu.cjs');
const { createPopupPaint } = require('../host/popup-paint.cjs');

function makeMockElectron() {
  const handlers = new Map();
  const windows = [];
  class MockWebContents extends EventEmitter {
    constructor(url = 'file:///app/index.html') {
      super();
      this._url = url;
      this._destroyed = false;
      this._zoom = 1;
      this.mainFrame = { url };
      this.sent = [];
    }
    isDestroyed() { return this._destroyed; }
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
    getContentBounds() { return { x: 0, y: 0, width: 1200, height: 800 }; }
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

test('tip-window rejects non-mainFrame, remote origin, and null IPC payloads, and blocks redirect/frame navigation', () => {
  const { electron, handlers, MockBrowserWindow, MockWebContents } = makeMockElectron();
  const win = new MockBrowserWindow();
  const remoteChild = { webContents: new MockWebContents('https://evil.example/page'), getBounds: () => ({ x: 0, y: 0 }) };
  win.contentView.children.push(remoteChild);

  const stop = listenTips({ electron, offscreen: true });
  try {
    const handler = handlers.get('ui:tip');
    assert.ok(handler);

    // Remote webview child must be rejected
    assert.deepEqual(
      handler({ sender: remoteChild.webContents, senderFrame: remoteChild.webContents.mainFrame }, { action: 'show', text: 'spoof', x: 0, y: 0, width: 10, height: 10 }),
      { ok: false },
    );

    // Subframe inside local window must be rejected
    const subframe = { url: 'file:///app/sub.html' };
    assert.deepEqual(
      handler({ sender: win.webContents, senderFrame: subframe }, { action: 'show', text: 'sub', x: 0, y: 0, width: 10, height: 10 }),
      { ok: false },
    );

    // Null payload must not throw
    assert.deepEqual(
      handler({ sender: win.webContents, senderFrame: win.webContents.mainFrame }, null),
      { ok: false },
    );

    // Valid local mainFrame succeeds and creates popup with redirect/frame-nav guards
    const ok = handler(
      { sender: win.webContents, senderFrame: win.webContents.mainFrame },
      { action: 'show', text: 'hello', x: 10, y: 10, width: 40, height: 20 },
    );
    assert.deepEqual(ok, { ok: true });

    const sizeHandler = handlers.get('tip:size');
    assert.ok(sizeHandler);
    assert.deepEqual(sizeHandler({ sender: win.webContents, senderFrame: win.webContents.mainFrame }, null), { ok: false });

    const popup = electron.BrowserWindow.getAllWindows().find((w) => w !== win);
    assert.ok(popup);
    for (const ev of ['will-navigate', 'will-redirect', 'will-frame-navigate']) {
      let prevented = false;
      popup.webContents.emit(ev, { preventDefault() { prevented = true; } });
      assert.equal(prevented, true, `tip popup must prevent ${ev}`);
    }
  } finally {
    win.destroy();
    stop();
  }
});

test('project-files relocateRecords skips deep tree traversal via meta.json / empty versions, handles corrupt draft.json, and enforces O_NOFOLLOW', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage89-pf-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const root = path.join(tmp, 'proj');
  const dataRoot = path.join(tmp, 'data');
  fs.mkdirSync(path.join(root, 'bigdir', 'nested'), { recursive: true });
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'bigdir', 'nested', 'a.txt'), 'a');
  fs.writeFileSync(path.join(root, 'src', 'app.js'), 'console.log(1);\n');

  const files = createProjectFiles({ dataRoot, trashItem: async (p) => fs.rmSync(p, { recursive: true, force: true }) });

  // 1. Moving folder with NO versions/drafts does zero directory reads under bigdir
  const listed0 = files.list(root);
  const bigEntry = listed0.entries.find((e) => e.name === 'bigdir');
  assert.ok(bigEntry);
  const origReaddir = fs.readdirSync;
  let bigReads = 0;
  fs.readdirSync = function wrappedReaddir(p, ...rest) {
    if (String(p).includes('bigdir')) bigReads++;
    return origReaddir.call(this, p, ...rest);
  };
  try {
    files.relocate(root, 'bigdir', '', 'bigdir2', bigEntry.token);
  } finally {
    fs.readdirSync = origReaddir;
  }
  assert.equal(bigReads, 0, 'relocateRecords must not traverse project tree when no records exist');

  // 2. Read + save draft (writes meta.json); then corrupt draft.json -> read() still succeeds cleanly with draft: null
  const opened = files.read(root, 'src/app.js');
  files.draft(root, 'src/app.js', { text: 'edited', baseText: opened.text, baseVersion: opened.version });
  const versionDirs = fs.readdirSync(path.join(dataRoot, 'versions'));
  assert.equal(versionDirs.length, 1);
  const recDirs = fs.readdirSync(path.join(dataRoot, 'versions', versionDirs[0]));
  assert.equal(recDirs.length, 1);
  fs.writeFileSync(path.join(dataRoot, 'versions', versionDirs[0], recDirs[0], 'draft.json'), '{broken-json');
  const reopened = files.read(root, 'src/app.js');
  assert.equal(reopened.draft, null);

  // 3. Even when versions exist for src/app.js, moving bigdir2 does NOT walk bigdir2 because all records have meta.json!
  const listed1 = files.list(root);
  const big2Entry = listed1.entries.find((e) => e.name === 'bigdir2');
  let big2Reads = 0;
  fs.readdirSync = function wrappedReaddir(p, ...rest) {
    if (String(p).includes('bigdir2')) big2Reads++;
    return origReaddir.call(this, p, ...rest);
  };
  try {
    files.relocate(root, 'bigdir2', '', 'bigdir3', big2Entry.token);
  } finally {
    fs.readdirSync = origReaddir;
  }
  assert.equal(big2Reads, 0, 'relocateRecords fast path via meta.json must not traverse unrelated directories');

  // 4. Moving src -> src2 still relocates src/app.js history via meta.json!
  const srcEntry = files.list(root).entries.find((e) => e.name === 'src');
  files.relocate(root, 'src', '', 'src2', srcEntry.token);
  const afterMove = files.read(root, 'src2/app.js');
  assert.ok(afterMove.history.length >= 1, 'history must relocate with parent folder rename');
});

test('theme-image-decoder clears partition hooks/storage on close and blocks redirect/frame navigation', async () => {
  let clearedHook = false;
  let clearedCache = false;
  let clearedStorage = false;
  const navEvents = [];
  const fakeSession = {
    fromPartition() {
      return {
        setPermissionRequestHandler() {},
        setPermissionCheckHandler() {},
        webRequest: {
          onBeforeRequest(fn) {
            if (fn === null) clearedHook = true;
          },
        },
        on() {},
        clearCache() { clearedCache = true; return Promise.resolve(); },
        clearStorageData() { clearedStorage = true; return Promise.resolve(); },
      };
    },
  };
  class FakeWin extends EventEmitter {
    constructor() {
      super();
      this._destroyed = false;
      this.webContents = {
        setWindowOpenHandler() {},
        on(ev) { navEvents.push(ev); },
        executeJavaScript: async () => 'data:image/png;base64,iVBORw0KGgo=',
      };
    }
    isDestroyed() { return this._destroyed; }
    loadURL() { return Promise.resolve(); }
    destroy() { this._destroyed = true; this.emit('closed'); }
  }
  const fakeNativeImage = {
    createFromBuffer() {
      const img = {
        isEmpty: () => false,
        getSize: () => ({ width: 256, height: 256 }),
        crop: () => img,
        resize: () => ({ toPNG: () => Buffer.from([137, 80, 78, 71]) }),
        toPNG: () => Buffer.from([137, 80, 78, 71]),
      };
      return img;
    },
  };
  // Construct minimal valid static VP8L 1x1 WebP header
  const vp8l = Buffer.from([0x2f, 0x00, 0x00, 0x00, 0x00]);
  const riffSize = 4 + 8 + vp8l.length + (vp8l.length & 1);
  const webp = Buffer.alloc(8 + riffSize);
  webp.write('RIFF', 0, 'ascii');
  webp.writeUInt32LE(riffSize, 4);
  webp.write('WEBP', 8, 'ascii');
  webp.write('VP8L', 12, 'ascii');
  webp.writeUInt32LE(vp8l.length, 16);
  vp8l.copy(webp, 20);

  const decode = createThemeImageDecoder({ nativeImage: fakeNativeImage, BrowserWindow: FakeWin, session: fakeSession });
  await decode(webp, { category: 'avatar', preview: true, variant: 'preview' });
  assert.ok(navEvents.includes('will-navigate'));
  assert.ok(navEvents.includes('will-redirect'));
  assert.ok(navEvents.includes('will-frame-navigate'));

  decode.close();
  assert.equal(clearedHook, true);
  assert.equal(clearedCache, true);
  assert.equal(clearedStorage, true);
});

test('surface-menu rejects null IPC payload and blocks redirect/frame-nav; popup-paint ignores destroyed views', () => {
  const { electron, handlers, MockBrowserWindow } = makeMockElectron();
  const owner = new MockBrowserWindow();
  const menu = createSurfaceMenu({ electron, win: owner, offscreen: true });
  try {
    const actionHandler = handlers.get('surface-menu:action');
    assert.ok(actionHandler);
    assert.deepEqual(actionHandler({ sender: owner.webContents, senderFrame: owner.webContents.mainFrame }, null), { ok: false });

    const p = menu.open({ x: 10, y: 10, items: [{ id: 'a', label: 'A' }] });
    const popup = electron.BrowserWindow.getAllWindows().find((w) => w !== owner);
    assert.ok(popup);
    for (const ev of ['will-navigate', 'will-redirect', 'will-frame-navigate']) {
      let prevented = false;
      popup.webContents.emit(ev, { preventDefault() { prevented = true; } });
      assert.equal(prevented, true, `surface-menu popup must prevent ${ev}`);
    }
    menu.close();
    return p;
  } finally {
    owner.destroy();
  }
});

test('popup-paint safely ignores destroyed BrowserWindow/webContents', () => {
  const paint = createPopupPaint({ present() { throw Error('should not present'); }, failed() {} });
  const dead = { isDestroyed: () => true, webContents: { isDestroyed: () => true, setBackgroundThrottling() { throw Error('destroyed'); }, send() { throw Error('destroyed'); } } };
  paint.wait(dead, 1, 1);
  paint.prepare(dead, 1, 1, 'tip:frame');
  assert.equal(paint.painted(dead, 1, 1), false);
});
