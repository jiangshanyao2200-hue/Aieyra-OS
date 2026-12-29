'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { ShellWindow } = require('../host/shell-window.cjs');

function makeFakeElectron() {
  class FakeWebContents extends EventEmitter {
    constructor() { super(); this._destroyed = false; this.loaded = []; this.sent = []; }
    isDestroyed() { return this._destroyed; }
    close() { this._destroyed = true; }
    getZoomFactor() { return 1; }
    send(ch, payload) { this.sent.push([ch, payload]); }
    loadURL(url) { this.loaded.push(url); return Promise.resolve(); }
    focus() {}
  }
  class FakeBrowserWindow extends EventEmitter {
    constructor() {
      super();
      this.id = 1;
      this._destroyed = false;
      this.webContents = new FakeWebContents();
      this.contentView = { addChildView() {} };
    }
    isDestroyed() { return this._destroyed; }
    getContentSize() { return [1000, 700]; }
    loadFile() { return Promise.resolve(); }
    close() { this._destroyed = true; this.emit('closed'); }
  }
  class FakeWebContentsView {
    constructor() { this.webContents = new FakeWebContents(); this._visible = true; }
    setBackgroundColor() {}
    setBounds() {}
    setVisible(v) { this._visible = v; }
    getVisible() { return this._visible; }
  }
  return {
    ipcMain: { handle() {}, on() {} },
    BrowserWindow: FakeBrowserWindow,
    WebContentsView: FakeWebContentsView,
  };
}

test('ShellWindow ERR_ABORTED clears slowTimer & restores view visibility, and local loadURL clears stale failedLoad', () => {
  const electron = makeFakeElectron();
  const win = new ShellWindow({ electron, title: 'Test' });
  try {
    // 1. HTTPS load fails with ERR_ABORTED (-3) -> view must become visible and status ready (never stuck loading/slow).
    win.loadURL('https://example.invalid/download');
    assert.equal(win.loadState.status, 'loading');
    assert.equal(win.view.getVisible(), false);
    win.webContents.emit('did-fail-load', {}, -3, 'ERR_ABORTED', 'https://example.invalid/download', true);
    assert.equal(win.loadState.status, 'ready');
    assert.equal(win.view.getVisible(), true);

    // 2. Real HTTPS failure sets failedLoad & error curtain; subsequent local file:// loadURL must clear failedLoad and show view on did-finish-load.
    win.loadURL('https://example.invalid/fail');
    win.webContents.emit('did-fail-load', {}, -105, 'ERR_NAME_NOT_RESOLVED', 'https://example.invalid/fail', true);
    assert.equal(win.loadState.status, 'error');
    assert.equal(win.view.getVisible(), false);

    win.loadURL('file:///C:/app/local.html');
    win.webContents.emit('did-finish-load');
    assert.equal(win.loadState.status, 'ready');
    assert.equal(win.view.getVisible(), true);
  } finally {
    win.close();
  }
});

test('setupConversationSurface retries non-pendingBounds skipped extensionSurface instead of staying permanently blank', async () => {
  const url = pathToFileURL(path.resolve(__dirname, '../ui/conversation-surface.mjs')).href;
  const { setupConversationSurface } = await import(url);

  let navHandler = null;
  let calls = 0;
  let contextCalls = 0;
  const timers = [];
  const host = { ownerDocument: null, getBoundingClientRect: () => ({ x: 0, y: 40, width: 800, height: 600 }) };
  const doc = {
    hidden: false,
    body: { dataset: {} },
    getElementById(id) {
      if (id === 'conversation-surface') return host;
      if (id === 'status-anchor') return { getBoundingClientRect: () => ({ bottom: 40 }) };
      return null;
    },
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {},
    defaultView: {
      innerWidth: 1000,
      innerHeight: 700,
      ResizeObserver: class { observe() {} disconnect() {} },
      requestAnimationFrame(fn) { queueMicrotask(fn); return 1; },
      cancelAnimationFrame() {},
      setTimeout(fn) { timers.push(fn); return timers.length; },
      clearTimeout() {},
      addEventListener() {},
      removeEventListener() {},
    },
  };
  host.ownerDocument = doc;
  let activeView = 'home';
  const navigation = {
    open(view) { activeView = view; },
    is(view) { return activeView === view; },
    title() {},
    home() { activeView = 'home'; },
  };
  const api = {
    onNavigate(fn) { navHandler = fn; return () => {}; },
    onExtensionState() { return () => {}; },
    extensionContext() { contextCalls++; },
    async extensionSurface(payload) {
      calls++;
      if (calls === 1) return { ok: true, skipped: true }; // host contextPage race (no pendingBounds)
      return { ok: true, attached: payload.key };
    },
  };

  const surface = setupConversationSurface(api, navigation, { doc });
  navHandler({ page: 'conversation:agent-1' });
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(calls, 1);
  assert.equal(contextCalls, 1, 'should resync extensionContext on skipped race');
  assert.equal(timers.length, 1, 'should schedule bounded retry timer');
  // Fire scheduled retry -> second extensionSurface succeeds.
  timers[0]();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(calls, 2, 'retry should re-attach conversation surface');
  surface.close();
});

test('Wave 36 structural invariants in extensions.cjs, conversation.mjs, report-surface.mjs, reports.mjs, connection.mjs, companion.mjs, and app.mjs', async () => {
  const read = rel => fs.readFileSync(path.resolve(__dirname, rel), 'utf8');

  // extensions.cjs dock() resumes agent holds on non-ok or thrown finishDock.
  const ext = read('../host/extensions.cjs');
  assert.match(ext, /finishDock\(record,\{\.\.\.options,expectedHost:host\}\)\)[\s\S]{0,120}if\(!result\?\.ok\)resumeAgent\(record\)/);

  // conversation.mjs preserves pre-hold wasInert and prior unconfirmed outbox receipt.
  const conv = read('../ui/conversation.mjs');
  // A second prepare now leaves the original hold untouched. Check both
  // initial states and ensure only the matching resume can restore them.
  const start=conv.indexOf('let closingDraft=null;'),end=conv.indexOf('window.addEventListener(\'beforeunload\',stopDrafts',start);
  assert.ok(start>=0&&end>start);
  for(const original of [false,true]){
    const document={body:{inert:original}},receipts=[];
    let handler;
    require('node:vm').runInNewContext(conv.slice(start,end),{
      document,attachments:{pending:false},durableDraft:{drain:async()=>{}},
      api:{onDrafts(fn){handler=fn;},conversation:async p=>receipts.push(p)},
      check:v=>v,error:message=>assert.fail(message)
    });
    await handler({type:'prepare-drafts',id:'initial'});
    assert.equal(document.body.inert,true);
    await handler({type:'prepare-drafts',id:'later'});
    await handler({type:'resume-drafts',id:'later'});
    assert.equal(document.body.inert,true);
    assert.deepEqual(receipts.map(row=>[row.id,row.ok]),[['initial',true]]);
    await handler({type:'resume-drafts',id:'initial'});
    assert.equal(document.body.inert,original);
  }
  assert.match(conv, /const prior=submitted\.get\(own\.id\);/);
  assert.match(conv, /if\(\(!dispatched&&!prior\)\|\|e\.rejected\)submitted\.delete\(own\.id\)/);

  // report-surface.mjs tracks active state before calling restore() on body mutations.
  const rs = read('../ui/report-surface.mjs');
  assert.match(rs, /if\(viewer\.hidden\)\{if\(active\)\{active=false;restore\(\);\}return;\}/);

  // reports.mjs clears underlyingReport on scope switch and catches fire-and-forget open().
  const rep = read('../ui/reports.mjs');
  assert.match(rep, /scopeRevision\+\+;underlyingReport=null;leave\(false\);/);
  assert.match(rep, /void open\(prior\)\.catch\(/);

  // connection.mjs sets busy=true before awaiting contextSaving and clears template immediately on toggle-off.
  const conn = read('../ui/connection.mjs');
  const saveParamIdx = conn.indexOf('async function saveParam');
  assert.ok(saveParamIdx >= 0);
  const saveParamBody = conn.slice(saveParamIdx, saveParamIdx + 900);
  assert.ok(saveParamBody.indexOf('busy=true;') > 0 && saveParamBody.indexOf('busy=true;') < saveParamBody.indexOf('await contextSaving;'));
  assert.match(conn, /slot\.inert=true;[\s\S]{0,220}if\(current\)void saveTemplate\(''\);/);

  // companion.mjs closes wallpaperMotion and aborts uiListeners on close().
  const comp = read('../ui/companion.mjs');
  assert.match(comp, /close\(\)\{if\(closed\)return;closed=true;wallpaperMotion\.close\(\);uiListeners\.abort\(\);/);

  // Both reads and writes wait for Home's session. home-bootstrap.test.mjs exercises reconnect.
  const app = read('../../../Program/os/app.mjs');
  assert.match(app, /function persistComposer\(\)\{\s*if\(!primaryDraftSession\)return;/);
  assert.match(app, /function refreshSnapshot\(\)\s*\{\s*if\s*\(closed\|\|readsPaused\|\|!primaryDraftSession\)/);
});
