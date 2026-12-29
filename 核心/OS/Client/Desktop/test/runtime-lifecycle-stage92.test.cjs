'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const EventEmitter = require('node:events');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'electron') {
    return {
      app: new EventEmitter(),
      BrowserWindow: class {},
      WebContentsView: class {},
      ipcMain: { handle() {}, on() {}, removeHandler() {}, removeListener() {} },
      safeStorage: { isEncryptionAvailable: () => false, encryptString: (s) => Buffer.from(s), decryptString: (b) => b.toString() },
      screen: { getDisplayMatching: () => ({ workArea: { width: 1920, height: 1080 } }) },
    };
  }
  return origLoad.call(this, request, parent, isMain);
};
let wrapBrowserElectron;
try {
  ({ wrapBrowserElectron } = require('../src/browser-runtime.cjs'));
} finally {
  Module._load = origLoad;
}
const { createShutdown } = require('../host/shutdown.cjs');
const { createOfficialAccount } = require('../host/official-account.cjs');
const human = require('../src/user-connections.cjs');
const { followViewAppearance } = require('../host/view-theme.cjs');
const { writePreference, readPreference } = require('../src/interface-zoom.cjs');

test('browser-runtime wrapBrowserElectron cleans will-download listener and rejects cleanly when destroyed wc.session throws', async () => {
  const ses = new EventEmitter();
  let destroyed = false;
  class FakeBaseView {
    constructor() {
      const wc = new EventEmitter();
      Object.defineProperty(wc, 'session', {
        get() {
          if (destroyed) throw Error('Object has been destroyed');
          return ses;
        },
      });
      wc.isDestroyed = () => destroyed;
      wc.stop = () => {};
      wc.loadURL = () => new Promise(() => {});
      this.webContents = wc;
    }
  }
  const wrapped = wrapBrowserElectron({ WebContentsView: FakeBaseView }, { timeoutMs: 5000 });
  const view = new wrapped.WebContentsView();
  const pending = view.webContents.loadURL('https://example.com');
  assert.equal(ses.listenerCount('will-download'), 1);

  // Destroy WebContents so accessing wc.session throws Object has been destroyed
  destroyed = true;
  view.webContents.emit('destroyed');

  await assert.rejects(() => pending, /ERR_ABORTED/);
  assert.equal(ses.listenerCount('will-download'), 0, 'captured session must have will-download listener removed');
});

test('shutdown.cjs bounds hung initializers and infinite stopping poll loop instead of deadlocking forever', async () => {
  let exitCode = null;
  let released = false;
  let reported = null;
  let polls = 0;

  const sd = createShutdown({
    request: async () => { polls++; return { phase: 'stopping' }; },
    release: async () => { released = true; return { failures: {} }; },
    exit: (c) => { exitCode = c; },
    report: (r) => { reported = r; },
    pause: async () => {},
    initializerTimeoutMs: 25,
    shutdownTimeoutMs: 500,
    maxPolls: 5,
  });

  // Start a hung view initializer
  void sd.initializeView(() => new Promise(() => {}));

  const receipt = await sd.start();
  assert.equal(sd.finished, true);
  assert.equal(released, true, 'release() must still run after shutdown timeout');
  assert.equal(exitCode, 1);
  assert.equal(receipt.phase, 'unconfirmed');
  assert.ok(polls <= 5, 'poll loop must terminate at maxPolls');
  assert.ok(reported && reported.failures.host === 'core_shutdown_unconfirmed');
});

test('official-account recovers from transient restoreLogin failure and completes logout storage clear before refresh', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage92-acct-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const configFile = path.join(tmp, 'config.json');
  fs.writeFileSync(configFile, JSON.stringify({ language: 'zh-CN', official_account: {} }));

  let getCalls = 0;
  let cleared = false;
  let clearRelease;
  const cookiesEmitter = new EventEmitter();
  const fakeSession = {
    fromPartition() {
      return {
        setPermissionRequestHandler() {},
        setPermissionCheckHandler() {},
        cookies: {
          on: cookiesEmitter.on.bind(cookiesEmitter),
          removeListener: cookiesEmitter.removeListener.bind(cookiesEmitter),
          async get() {
            getCalls++;
            if (getCalls === 1) throw Error('transient cookie db error');
            return cleared ? [] : [{ name: 'session', value: 'tok', domain: 'token.aieyra.cn' }];
          },
          async set() {},
        },
        async clearStorageData() {
          await new Promise((r) => { clearRelease = r; });
          cleared = true;
        },
        async fetch() {
          return { ok: false, status: 401 };
        },
      };
    },
  };

  let communityLogoutThrown = false;
  const account = createOfficialAccount({
    BrowserWindow: class {},
    session: fakeSession,
    config: configFile,
    community: {
      status: () => null,
      logout: async () => { communityLogoutThrown = true; throw Error('community down'); },
    },
  });
  t.after(() => account.close());

  // 1. First refresh fails transiently inside restoreLogin -> must NOT stay permanently rejected!
  const first = await account.refresh();
  assert.match(first.error || '', /transient cookie db error/);
  const second = await account.refresh();
  assert.equal(second.signedIn, false);
  assert.ok(getCalls >= 2, 'restoreLogin must retry after transient rejection');

  // 2. Logout blocks concurrent refresh until clearStorageData completes and swallows community.logout rejection
  const logoutPromise = account.logout();
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(communityLogoutThrown, true);
  assert.equal(cleared, false);
  const refreshDuringLogout = account.refresh();
  clearRelease();
  await logoutPromise;
  const afterRefresh = await refreshDuringLogout;
  assert.equal(cleared, true);
  assert.equal(afterRefresh.signedIn, false);
});

test('user-connections persist uses atomic cfg.update and skips write when change returns falsy', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage92-uc-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const configFile = path.join(tmp, 'config.json');
  fs.writeFileSync(configFile, JSON.stringify({ language: 'zh-CN' }));
  const mtimeBefore = fs.statSync(configFile).mtimeMs;

  human.persist(configFile, () => undefined);
  assert.equal(fs.statSync(configFile).mtimeMs, mtimeBefore, 'falsy change must not rewrite file');

  human.persist(configFile, (s) => ({ ...s, language: 'en-US' }));
  const saved = JSON.parse(fs.readFileSync(configFile, 'utf8'));
  assert.equal(saved.language, 'en-US');
});

test('view-theme followViewAppearance ignores already-destroyed webContents without leaking watchFile', () => {
  const dead = {
    isDestroyed: () => true,
    on() { throw Error('should not register on destroyed contents'); },
    once() { throw Error('should not register on destroyed contents'); },
  };
  const handle = followViewAppearance(dead, path.join(os.tmpdir(), 'nonexistent-config.json'));
  assert.equal(typeof handle.close, 'function');
  handle.close();
});

test('interface-zoom writePreference recovers cleanly from corrupt JSON instead of permanently failing', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-stage92-zoom-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const pref = path.join(tmp, 'interface-preferences.json');
  fs.writeFileSync(pref, '{corrupt json!!!');

  writePreference(pref, 1.25);
  assert.equal(readPreference(pref), 1.25);
});

test('matrix-window, styled-dialog, and renderer.js enforce startup queuing, crash cleanup, and bootstrap sequence guards', () => {
  const desktopRoot = path.resolve(__dirname, '..');
  const mwSrc = fs.readFileSync(path.join(desktopRoot, 'src/matrix-window.cjs'), 'utf8');
  assert.match(mwSrc, /queuedLines/);
  assert.match(mwSrc, /isOwnMainFrame\(event\)/);
  assert.match(mwSrc, /!socket\.destroyed&&socket\.writable/);

  const sdSrc = fs.readFileSync(path.join(desktopRoot, 'src/styled-dialog.cjs'), 'utf8');
  assert.match(sdSrc, /event\.senderFrame!==d\.win\.webContents\.mainFrame/);
  assert.match(sdSrc, /render-process-gone/);
  assert.match(sdSrc, /did-fail-load/);

  const sdJs = fs.readFileSync(path.join(desktopRoot, 'renderer/styled-dialog.js'), 'utf8');
  assert.match(sdJs, /data\.presentation!=='display'/);

  const rendererSrc = fs.readFileSync(path.join(desktopRoot, 'renderer/renderer.js'), 'utf8');
  assert.match(rendererSrc, /const seq=\+\+bootstrapSeq/);
  assert.match(rendererSrc, /if\(!S\.baseline\)return;/);
  assert.match(rendererSrc, /S\.closeQueued=true/);
});
