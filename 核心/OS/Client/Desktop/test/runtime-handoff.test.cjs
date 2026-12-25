'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {computeHandoffPlan, writeHandoff, consumeHandoff} = require('../host/runtime-handoff.cjs');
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
