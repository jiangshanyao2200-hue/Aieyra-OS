'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {computeHandoffPlan, writeHandoff, consumeHandoff, mainWindowPlacement, mainPresenter} = require('../host/runtime-handoff.cjs');
const registry = require('../host/modules/registry.cjs');
const {DockableView} = require('../host/dockable-view.cjs');

test('computeHandoffPlan preserves detached windows and main visibility across hot restart and upgrades', () => {
  // Hidden OS + detached Link, user launches Aieyra OS.exe (upgrade) -> open OS and keep Link detached.
  assert.deepEqual(
    computeHandoffPlan({wasMainOpen: false, activePage: 'home', detached: ['link'], requestedModule: '', force: false, now: 1000}),
    {schema: 1, created_at: 1000, main_open: true, active_page: 'home', detached: ['link']},
  );
  // Hidden OS + detached Link, explicit -restart -> keep OS hidden and Link detached.
  assert.deepEqual(
    computeHandoffPlan({wasMainOpen: false, activePage: 'home', detached: ['link'], requestedModule: '', force: true, now: 1000}),
    {schema: 1, created_at: 1000, main_open: false, active_page: 'home', detached: ['link']},
  );
  // Open OS on hub + detached Link, explicit -restart -> keep OS open on hub and Link detached.
  assert.deepEqual(
    computeHandoffPlan({wasMainOpen: true, activePage: 'hub', detached: ['link', 'browser'], requestedModule: '', force: true, now: 1000}),
    {schema: 1, created_at: 1000, main_open: true, active_page: 'hub', detached: ['link', 'browser']},
  );
  // Open OS viewing Link, user launches Aieyra Link.exe upgrade -> detach Link and fall back active_page to home.
  assert.deepEqual(
    computeHandoffPlan({wasMainOpen: true, activePage: 'link', detached: [], requestedModule: 'link', force: false, now: 1000}),
    {schema: 1, created_at: 1000, main_open: true, active_page: 'home', detached: ['link']},
  );
  // Deduplicates and rejects non-detachable or invalid ids.
  assert.deepEqual(
    computeHandoffPlan({wasMainOpen: true, activePage: '../bad', detached: ['link', 'home', 'contacts', 'link', '../x'], requestedModule: 'hub', force: true, now: 1000}),
    {schema: 1, created_at: 1000, main_open: true, active_page: 'home', detached: ['link', 'contacts', 'hub']},
  );
});

test('writeHandoff and consumeHandoff consume once and reject expired files', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-handoff-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const config = path.join(dir, 'config.json');
  const plan = computeHandoffPlan({wasMainOpen: false, detached: ['link', 'hub'], force: true, now: 5000});
  writeHandoff(config, plan);
  assert.deepEqual(consumeHandoff(config, {now: 10000}), plan);
  // Single-use consumption prevents crash loops from replaying old layouts.
  assert.equal(consumeHandoff(config, {now: 10000}), null);
  writeHandoff(config, plan);
  assert.equal(consumeHandoff(config, {now: 5000 + 120000}), null);
});

test('module registry publishes buildId in ping and serves runtime_handoff handler', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-reg-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  let received;
  const published = await registry.publish({
    id: 'os',
    configDir: dir,
    version: '0.3.4',
    buildId: 'abcdef0123456789abcdef0123456789',
    handlers: {
      runtime_handoff: params => {
        received = params;
        return {ok: true, handed_off: true};
      },
    },
  });
  t.after(() => published.close());
  const client = await registry.connect(dir, 'os');
  assert.ok(client);
  t.after(() => client.close());
  const pong = await client.request('ping');
  assert.equal(pong.build_id, 'abcdef0123456789abcdef0123456789');
  const handoff = await client.request('runtime_handoff', {module: 'link', force: true});
  assert.deepEqual(received, {module: 'link', force: true});
  assert.equal(handoff.handed_off, true);
});

test('DockableView.show restores a minimized detached host window', () => {
  let restored = 0, shown = 0;
  const view = {
    webContents: {isDestroyed: () => false, getZoomFactor: () => 1},
    setBackgroundColor() {},
    setVisible() {},
    setBounds() {},
  };
  const owner = {
    getContentSize: () => [1200, 800],
    contentView: {addChildView() {}, removeChildView() {}},
  };
  const dockable = new DockableView({
    electron: {WebContentsView: function () { return view; }},
    owner,
    options: {webPreferences: {}},
  });
  dockable.host = {
    getContentSize: () => [1000, 700],
    webContents: {getZoomFactor: () => 1},
    isMinimized: () => true,
    restore() { restored++; },
    show() { shown++; },
  };
  dockable.placement = 'detached';
  dockable.show();
  assert.equal(restored, 1);
  assert.equal(shown, 1);
});

test('private chat handoff validates only existing key formats and never replays an opaque binding', t => {
  const {windowOwners, chatRequest} = require('../host/runtime-handoff.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-restart-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const config = path.join(dir, 'config.json');
  const id = 'a'.repeat(32);
  const keys = ['conversation:' + id, 'group:' + id, 'public:eyra-growth'];
  const unrelated = ['link', 'home', 'group:../other', 'group:' + id + 'b', 'private', {key: keys[0]}, null];
  const modules = {code: {web_contents_id: 1, detached: true}, link: {web_contents_id: 2, detached: false}};
  const runtime = {state: () => ({main_open: true, modules}), independent: () => [...keys, ...unrelated, ...keys]};
  const before = windowOwners(runtime);
  assert.deepEqual(before.chats, keys.slice().sort());
  assert.deepEqual(before.detached, ['code']);
  const plan = computeHandoffPlan({...before, force: true});
  assert.ok(!JSON.stringify(plan).includes(id));
  writeHandoff(config, {...plan, chat_windows: runtime.independent()});
  assert.deepEqual(consumeHandoff(config).chat_windows, keys);
  assert.equal(consumeHandoff(config), null);
  assert.deepEqual(keys.map(chatRequest), [
    {id, detached: true}, {kind: 'group', id, detached: true}, {kind: 'growth', detached: true},
  ]);
  for (const value of unrelated) assert.equal(chatRequest(value), null);
  assert.notEqual(windowOwners(runtime, () => ({id: 20})).signature, windowOwners(runtime, () => ({id: 21})).signature);
  modules.code.web_contents_id++;
  assert.notEqual(windowOwners(runtime).signature, before.signature);
  modules.code.starting = true;
  assert.throws(() => windowOwners(runtime), /切换/);
});

test('Link can stay running without serializing an unsent message or losing it to a desktop restart', async () => {
  const {checkOfficeDraft} = require('../host/runtime-handoff.cjs');
  const vm = require('node:vm');
  const secret = 'synthetic-form-value';
  let busy = false, page, input = '';
  const original = {
    isDestroyed: () => false, getURL: () => 'http://127.0.0.1:17936/#work',
    executeJavaScript: script => {
      const value = vm.runInNewContext(script, {document: {
        hidden: true, documentElement: {dataset: {linkReady: 'true'}},
        querySelector: s => s === '#canvas' || (busy && s.includes('.gl-peer-form')),
        querySelectorAll: s => s.includes('.gl-peer-form') ? [{type: 'text', value: input, defaultValue: ''}] : [],
      }});
      assert.equal(typeof value, 'boolean');
      return value;
    },
  };
  const read = () => page;
  await checkOfficeDraft(read);
  page = original;
  await checkOfficeDraft(read);
  input = secret;
  await assert.rejects(checkOfficeDraft(read), e => /Link/.test(e.message) && !e.message.includes(secret));
  input = ''; busy = true;
  await assert.rejects(checkOfficeDraft(read), /保留/);
  busy = false;
  await checkOfficeDraft(read);
  page = {...original, executeJavaScript: () => {page = original; return true;}};
  await assert.rejects(checkOfficeDraft(read), /无法确认/);
  page = {...original, executeJavaScript: () => {throw Error(secret);}};
  await assert.rejects(checkOfficeDraft(read), e => !e.message.includes(secret));
  let release;
  page = {...original, executeJavaScript: () => new Promise(resolve => {release = resolve;})};
  await assert.rejects(checkOfficeDraft(read, 10), /无法确认/);
  release(true);
  page = {...original, isLoadingMainFrame: () => true};
  await assert.rejects(checkOfficeDraft(read), /无法确认/);
  page = original;
  await checkOfficeDraft(read);
});

const primary = {x: 0, y: 30, width: 1600, height: 870};
const left = {x: -1920, y: -150, width: 1920, height: 1040};
const normal = {x: -1660, y: -60, width: 1200, height: 760};
const displays = (...areas) => ({
  getPrimaryDisplay: () => ({workArea: areas[0]}),
  getAllDisplays: () => areas.map(workArea => ({workArea})),
});
const windowPlan = (bounds = normal, minimized = false, maximized = false) => ({
  ...computeHandoffPlan({activePage: 'hub', detached: ['link'], force: true}),
  main_window: {bounds, minimized, maximized},
});

test('主窗口布局与聊天标识只进一次性交接文件，最小化时使用正常矩形', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-window-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const config = path.join(dir, 'config.json');
  const plan = computeHandoffPlan({activePage: 'hub', detached: ['link'], force: true});
  const mainWindow = {
    isDestroyed: () => false, isMinimized: () => true, isMaximized: () => false,
    getNormalBounds: () => ({...normal, display: 'PRIVATE'}), getBounds: () => { throw Error('minimized'); },
  };
  const snapshot = JSON.stringify(plan);
  const chats = ['public:eyra-growth'];
  const file = writeHandoff(config, plan, {mainWindow, chats});
  assert.equal(JSON.stringify(plan), snapshot);
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /PRIVATE/);
  assert.deepEqual(consumeHandoff(config), {...plan, main_window: {bounds: normal, minimized: true, maximized: false}, chat_windows: chats});
  assert.equal(consumeHandoff(config), null);
  for (const win of [null, {...mainWindow, isDestroyed: () => true}, {...mainWindow, getNormalBounds: () => {throw Error('gone');}}]) {
    writeHandoff(config, plan, {mainWindow: win});
    assert.deepEqual(consumeHandoff(config), plan);
  }
  const hidden = computeHandoffPlan({wasMainOpen: false, detached: ['link'], force: true});
  writeHandoff(config, hidden, {mainWindow});
  assert.deepEqual(consumeHandoff(config), hidden);
  assert.equal(mainWindowPlacement(hidden, displays(primary)), null);
});

test('旧版交接兼容，异常几何、伪造标志或隐藏主窗不影响原有页面及独立窗口', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-window-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const config = path.join(dir, 'config.json');
  const {main_window: saved, ...base} = windowPlan();
  for (const bad of [undefined, null, {}, {...saved, maximized: 1}, {...saved, minimized: 'false'},
    ...[{x: -32000, y: -32000}, {width: 0}, {height: -1}, {x: 0.125}, {y: 2 ** 32}, {width: '800'}]
      .map(patch => ({...saved, bounds: {...normal, ...patch}}))]) {
    writeHandoff(config, {...base, main_window: bad});
    assert.deepEqual(consumeHandoff(config), base);
  }
  writeHandoff(config, {...base, main_open: false, main_window: saved});
  assert.deepEqual(consumeHandoff(config), {...base, main_open: false, active_page: 'home'});
  writeHandoff(config, {...base, main_window: {...saved, private: 'PRIVATE', bounds: {...normal, extra: true}}});
  assert.deepEqual(consumeHandoff(config), {...base, main_window: saved});
  writeHandoff(config, {...base, main_window: saved});
  assert.equal(consumeHandoff(config, {now: base.created_at + 90001}), null);
});

test('多屏交接保留负坐标，按最大交叠工作区修正越界，拔屏后回到主屏', () => {
  const both = displays(primary, left);
  assert.deepEqual(mainWindowPlacement(windowPlan(normal, true), both),
    {bounds: normal, minWidth: 960, minHeight: 600, minimized: true, maximized: false});
  const crossing = {x: -1000, y: -200, width: 1250, height: 800};
  assert.deepEqual(mainWindowPlacement(windowPlan(crossing), both).bounds, {...crossing, x: -1250, y: -150});
  assert.deepEqual(mainWindowPlacement(windowPlan(), displays(primary)).bounds,
    {x: 200, y: 85, width: 1200, height: 760});
  const small = {x: 1600, y: 60, width: 800, height: 500};
  const shrunk = mainWindowPlacement(windowPlan({...normal, x: 1700}, false, true), displays(primary, small));
  assert.deepEqual(shrunk, {bounds: small, minWidth: 800, minHeight: 500, minimized: false, maximized: true});
  const tiny = {x: 1599, y: 899, width: 100, height: 100};
  assert.deepEqual(mainWindowPlacement(windowPlan(tiny), both).bounds, {x: 640, y: 300, width: 960, height: 600});
  assert.equal(mainWindowPlacement(windowPlan(), displays()), null);
  assert.equal(mainWindowPlacement(windowPlan(), {getPrimaryDisplay() {throw Error('display changed');}}), null);
  assert.equal(mainWindowPlacement(null, both), null);
});

test('最小化交接不被三处被动显示回调抢焦，用户主动唤起仍可恢复', () => {
  const events = [];
  let minimized = false, restored;
  const win = {
    isDestroyed: () => false, isMinimized: () => minimized,
    once: (name, fn) => { assert.equal(name, 'restore'); restored = fn; },
    minimize: () => {minimized = true; events.push('minimize');},
    restore: () => {minimized = false; events.push('restore'); const fn = restored; restored = null; fn?.();},
    maximize: () => events.push('maximize'), show: () => events.push('show'), focus: () => events.push('focus'),
  };
  for (const maximized of [false, true]) {
    events.length = 0;
    const present = mainPresenter({minimized: true, maximized});
    present(win); present(win); present(win);
    assert.deepEqual(events, ['minimize']);
    present(win, true);
    assert.deepEqual(events, ['minimize', 'restore', ...(maximized ? ['maximize'] : []), 'show', 'focus']);
  }
  events.length = 0;
  mainPresenter({minimized: true})(win, true);
  assert.deepEqual(events, ['show', 'focus']);
  events.length = 0;
  const normalShow = mainPresenter({maximized: true});
  normalShow(win); win.minimize(); normalShow(win);
  assert.deepEqual(events, ['maximize', 'show', 'focus', 'minimize']);
  events.length = 0;
  mainPresenter(null)(win);
  assert.deepEqual(events, ['restore', 'show', 'focus']);
});
