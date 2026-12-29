'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const {EventEmitter} = require('node:events');

const {promoteBootstrap} = require('../src/managed-update-bootstrap.cjs');
const updateFiles = require('../src/managed-update-files.cjs');
const {createExtensions} = require('../host/extensions.cjs');

function writeCommittedRelease(root, privateKey, publicKey, {release, version, sequence, contents}) {
 const configDir = path.join(root, 'Config');
 fs.mkdirSync(configDir, {recursive: true});
 fs.writeFileSync(path.join(configDir, 'release.pub.pem'), publicKey.export({type: 'spki', format: 'pem'}));

 const files = {};
 const bootstrap = [];
 for (const [source, destination] of Object.entries(updateFiles.BOOTSTRAP)) {
  const srcPath = path.join(root, ...source.split('/'));
  fs.mkdirSync(path.dirname(srcPath), {recursive: true});
  const body = Buffer.from(contents[destination] || `${version}:${destination}`);
  fs.writeFileSync(srcPath, body);
  const meta = {sha256: updateFiles.hash(body), size: body.length};
  files[source] = meta;
  bootstrap.push({source, destination, ...meta});
 }

 const payload = Buffer.from(JSON.stringify({
  schema: 'aieyra-os-baseline-v1',
  product: 'aieyra-os',
  sequence,
  version,
  files,
  bootstrap
 }));
 const envelope = {
  algorithm: 'Ed25519',
  payload: payload.toString('base64'),
  signature: crypto.sign(null, payload, privateKey).toString('base64')
 };
 fs.writeFileSync(path.join(configDir, 'official-baseline.json'), JSON.stringify(envelope));

 const updDir = path.join(root, '.aieyra-updates');
 const relDir = path.join(updDir, release);
 fs.mkdirSync(relDir, {recursive: true});
 fs.rmSync(path.join(updDir, 'pending.json'), {force: true});
 fs.writeFileSync(path.join(updDir, 'transaction.json'), JSON.stringify({phase: 'committed', release}));
 fs.writeFileSync(path.join(relDir, 'apply.json'), JSON.stringify({
  phase: 'committed',
  release,
  version,
  sequence,
  root: path.resolve(root)
 }));
 return {identity: updateFiles.hash(envelope.payload), bootstrap};
}

test('P1 promoteBootstrap recovers interrupted hard-linked temp from prior release instead of permanently bricking updates', async t => {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-boot-w12-'));
 t.after(() => fs.rmSync(root, {recursive: true, force: true}));
 const {privateKey, publicKey} = crypto.generateKeyPairSync('ed25519');
 const pubPem = publicKey.export({type: 'spki', format: 'pem'});

 // 1. Commit Release 1 and simulate crash/interruption right after fs.linkSync(temporary, destination)
 // leaving destination hard-linked (nlink === 2) and bootstrap.json pointing at Release 1's temporary file.
 const rel1 = writeCommittedRelease(root, privateKey, publicKey, {
  release: 'rel-1', version: '0.4.0', sequence: 1,
  contents: {'Aieyra CLI.exe': 'cli-v1', 'LICENSE': 'lic-v1'}
 });
 const cliSrc = path.join(root, 'Client', 'Desktop', 'update-bootstrap', 'cli.exe');
 const cliDest = path.join(root, 'Aieyra CLI.exe');
 const tempRel = 'Aieyra CLI.exe.bootstrap-' + 'a'.repeat(32) + '.tmp';
 const tempAbs = path.join(root, tempRel);
 fs.copyFileSync(cliSrc, tempAbs);
 fs.linkSync(tempAbs, cliDest);
 assert.equal(fs.lstatSync(cliDest).nlink, 2, 'precondition: interrupted hard link leaves nlink === 2');

 const journalFile = path.join(root, '.aieyra-updates', 'bootstrap.json');
 fs.writeFileSync(journalFile, JSON.stringify({
  schema: 1,
  identity: rel1.identity,
  version: '0.4.0',
  sequence: 1,
  phase: 'installing',
  installed: [],
  conflicts: [],
  temporary: {destination: 'Aieyra CLI.exe', temp: tempRel}
 }));

 // 2. Release 2 commits before Release 1 recovery ever ran.
 const rel2 = writeCommittedRelease(root, privateKey, publicKey, {
  release: 'rel-2', version: '0.4.1', sequence: 2,
  contents: {'Aieyra CLI.exe': 'cli-v1', 'LICENSE': 'lic-v2'}
 });
 assert.notEqual(rel2.identity, rel1.identity);

 // 3. promoteBootstrap MUST unlink the stale Release 1 temp file, restore nlink === 1, install missing files, and settle journal.
 const result = await promoteBootstrap({root, publicKey: pubPem});
 assert.equal(result.phase, 'complete', `expected complete after cross-release recovery, got ${JSON.stringify(result)}`);
 assert.equal(fs.existsSync(tempAbs), false, 'stale bootstrap temp file must be unlinked');
 assert.equal(fs.lstatSync(cliDest).nlink, 1, 'destination must drop back to nlink === 1 so future updates are not locked out');

 // 4. inventoryAsync MUST now accept all bootstrap destinations without throwing nlink > 1 error.
 const inv = await updateFiles.inventoryAsync(root, Object.values(updateFiles.BOOTSTRAP));
 assert.equal(Object.keys(inv).length, Object.values(updateFiles.BOOTSTRAP).length);

 // 5. Journal must be settled to Release 2 with no dangling temporary pointer.
 const settled = JSON.parse(fs.readFileSync(journalFile, 'utf8'));
 assert.equal(settled.identity, rel2.identity);
 assert.equal(settled.phase, 'complete');
 assert.equal(settled.temporary, undefined);
});

test('counterexample: promoteBootstrap still rejects tampered journal destination, invalid temp pattern, or symlinked temp without unlinking', async t => {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-boot-tamper-'));
 t.after(() => fs.rmSync(root, {recursive: true, force: true}));
 const {privateKey, publicKey} = crypto.generateKeyPairSync('ed25519');
 const pubPem = publicKey.export({type: 'spki', format: 'pem'});
 const rel1 = writeCommittedRelease(root, privateKey, publicKey, {
  release: 'rel-1', version: '0.4.0', sequence: 1, contents: {}
 });

 const innocentFile = path.join(root, 'Config', 'keep.txt');
 fs.writeFileSync(innocentFile, 'precious');
 const journalFile = path.join(root, '.aieyra-updates', 'bootstrap.json');

 // Case A: destination outside BOOTSTRAP allowlist
 fs.writeFileSync(journalFile, JSON.stringify({
  schema: 1, identity: rel1.identity, phase: 'installing',
  temporary: {destination: 'Config/keep.txt', temp: 'Config/keep.txt'}
 }));
 await assert.rejects(() => promoteBootstrap({root, publicKey: pubPem}), /补全恢复记录与签名不一致/);
 assert.equal(fs.existsSync(innocentFile), true, 'tampered destination must never be unlinked');

 // Case B: invalid non-hex identity
 fs.writeFileSync(journalFile, JSON.stringify({
  schema: 1, identity: 'not-a-sha256', phase: 'installing',
  temporary: {destination: 'LICENSE', temp: 'LICENSE.bootstrap-' + 'b'.repeat(32) + '.tmp'}
 }));
 await assert.rejects(() => promoteBootstrap({root, publicKey: pubPem}), /补全恢复记录与签名不一致/);

 // Case C: temp filename does not match strict destination.bootstrap-<32hex>.tmp pattern
 const realDest = path.join(root, 'LICENSE');
 fs.writeFileSync(realDest, 'keep-license');
 fs.writeFileSync(journalFile, JSON.stringify({
  schema: 1, identity: rel1.identity, phase: 'installing',
  temporary: {destination: 'LICENSE', temp: 'LICENSE'}
 }));
 await assert.rejects(() => promoteBootstrap({root, publicKey: pubPem}), /补全恢复记录与签名不一致/);
 assert.equal(fs.existsSync(realDest), true, 'non-temp filename must never be unlinked');
});

test('P1 extensions.prepareAgent flushes BOTH canvasDrafts and programOverlay/shellDrafts on detached Workspace dock and prepareAgentDrafts', async t => {
 const owner = Object.assign(new EventEmitter(), {
  id: 1, isDestroyed: () => false, isMinimized: () => false, isVisible: () => true,
  getContentSize: () => [1200, 800],
  getBounds: () => ({x: 0, y: 0, width: 1200, height: 800}),
  contentView: {addChildView() {}, removeChildView() {}},
  webContents: {id: 10, isDestroyed: () => false, send() {}, getZoomFactor: () => 1}
 });
 const screen = Object.assign(new EventEmitter(), {getDisplayMatching: () => ({workArea: {x: 0, y: 0, width: 1200, height: 800}})});

 const calls = [];
 const canvasAck = new EventEmitter();
 const shellAck = new EventEmitter();

 let createdHost = null;
 const createdViews = [];
 class MockBrowserWindow extends EventEmitter {
  constructor() {
   super();
   this.id = 200;
   this._destroyed = false;
   this.contentView = {addChildView() {}, removeChildView() {}};
   this.webContents = Object.assign(new EventEmitter(), {
    id: 201,
    isDestroyed: () => this._destroyed,
    isCrashed: () => false,
    getZoomFactor: () => 1,
    mainFrame: {url: ''},
    setWindowOpenHandler() {},
    loadFile: file => { this.webContents.mainFrame.url = require('node:url').pathToFileURL(file).href; return Promise.resolve(); },
    loadURL: url => { this.webContents.mainFrame.url = url; return Promise.resolve(); },
    send(channel, payload) {
     calls.push(`host:${channel}:${payload?.type || ''}`);
     if (channel === 'extension:agentDrafts' && payload?.type === 'prepare-drafts') {
      shellAck.emit('prepare', payload);
     }
    }
   });
   createdHost = this;
  }
  loadFile(file) { return this.webContents.loadFile(file); }
  loadURL(url) { return this.webContents.loadURL(url); }
  isDestroyed() { return this._destroyed; }
  isMinimized() { return false; }
  isMaximized() { return false; }
  isVisible() { return true; }
  setMenu() {}
  setIcon() {}
  setTitle() {}
  setAppDetails() {}
  setBounds() {}
  setMinimumSize() {}
  getContentSize() { return [1000, 700]; }
  getBounds() { return {x: 0, y: 0, width: 1000, height: 700}; }
  getNormalBounds() { return this.getBounds(); }
  show() {}
  showInactive() {}
  focus() {}
  hide() {}
  destroy() { this._destroyed = true; this.emit('closed'); }
 }
 class TrackedView {
  constructor() {
   this.webContents = Object.assign(new EventEmitter(), {
    id: 301,
    isDestroyed: () => false,
    isCrashed: () => false,
    getZoomFactor: () => 1,
    mainFrame: {url: ''},
    setWindowOpenHandler() {},
    loadFile: () => Promise.resolve(),
    loadURL: url => { this.webContents.mainFrame.url = url; return Promise.resolve(); },
    close() {},
    send(channel, payload) {
     calls.push(`canvas:${channel}:${payload?.type || ''}`);
     if (channel === 'extension:canvasDrafts' && payload?.type === 'prepare-drafts') {
      canvasAck.emit('prepare', payload);
     }
    }
   });
   createdViews.push(this);
  }
  setBackgroundColor() {}
  setVisible() {}
  setBounds(b) { this._b = b; }
  getBounds() { return this._b || {x: 0, y: 0, width: 1000, height: 700}; }
 }

 let overlayResumes = 0, overlayPrepares = 0;
 const mockOverlay = {
  draftInput: {
   prepare() { overlayPrepares++; calls.push('overlay:prepare'); return Promise.resolve(); },
   resume() { overlayResumes++; calls.push('overlay:resume'); }
  },
  close() { calls.push('overlay:close'); }
 };

 const extPath = require.resolve('../host/extensions.cjs');
 const extSrc = fs.readFileSync(extPath, 'utf8');
 const box = {exports: {}};
 const realReq = require('node:module').createRequire(extPath);
 vm.runInNewContext(extSrc, {
  module: box,
  exports: box.exports,
  require: name => name === './program-agent-overlay.cjs'
   ? {programShellCall: async ({record}) => { record.programOverlay = mockOverlay; return {ok: true}; }}
   : realReq(name),
  __dirname: path.dirname(extPath),
  __filename: extPath,
  setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, console, process, Buffer, URL
 });

 const handlers = new Map();
 const ipcMain = Object.assign(new EventEmitter(), {
  handle(ch, fn) { handlers.set(ch, fn); },
  removeHandler(ch) { handlers.delete(ch); }
 });
 const ext = box.exports.createExtensions({
  electron: {
   BrowserWindow: MockBrowserWindow,
   WebContentsView: TrackedView,
   screen,
   ipcMain,
   nativeImage: {createFromBuffer: () => ({isEmpty: () => true}), createFromPath: () => ({isEmpty: () => true})}
  },
  owner: () => owner,
  hub: {visible() {}, close() {}},
  invoke: async (method, args) => {
   if (method === 'workspaceCanvas' && args.action === 'open') return {ok: true, value: {current: 'proj-1'}};
   return {ok: true};
  },
  offscreen: true
 });
 t.after(() => ext.close());

 await ext.open({key: 'workspace', detached: true});
 assert.ok(createdHost, 'detached workspace host window must be created');
 const canvasWc = createdViews.at(-1).webContents;
 const invokeHandler = handlers.get('extension:invoke');

 // 1. Mount Iris overlay via real chrome 'program' IPC call -> sets record.programOverlay
 const progRes = await invokeHandler(
  {sender: createdHost.webContents, senderFrame: createdHost.webContents.mainFrame},
  {method: 'program', args: {method: 'foldedSurface'}}
 );
 assert.equal(progRes.ok, true);

 // 2. Open a canvas project -> creates record.canvasDrafts while record.programOverlay is ALSO active
 const openRes = await invokeHandler(
  {sender: canvasWc, senderFrame: canvasWc.mainFrame},
  {method: 'workspaceCanvas', args: {action: 'open', projectId: 'proj-1'}}
 );
 assert.equal(openRes.ok, true);

 canvasAck.on('prepare', payload => {
  setImmediate(() => void invokeHandler({sender: canvasWc, senderFrame: canvasWc.mainFrame}, {method: 'canvasPrepared', args: {id: payload.id, ok: true}}));
 });
 shellAck.on('prepare', payload => {
  setImmediate(() => void invokeHandler({sender: createdHost.webContents, senderFrame: createdHost.webContents.mainFrame}, {method: 'agentDraftPrepared', args: {id: payload.id, ok: true}}));
 });

 // Run prepareAgentDrafts() -> MUST prepare canvasDrafts AND overlay.draftInput AND shellDrafts!
 calls.length = 0;
 await ext.prepareAgentDrafts();
 assert.ok(calls.includes('canvas:extension:canvasDrafts:prepare-drafts'), 'canvasDrafts.prepare() must run');
 assert.equal(overlayPrepares, 1, 'programOverlay.draftInput.prepare() must NOT be skipped when canvasDrafts exists');
 assert.ok(calls.includes('host:extension:agentDrafts:prepare-drafts'), 'shellDrafts.prepare() must NOT be skipped when canvasDrafts exists');

 // Failure counterexample: if overlay.draftInput.prepare() rejects, resumeAgent MUST resume canvasDrafts too!
 ext.resumeAgentDrafts();
 calls.length = 0;
 mockOverlay.draftInput.prepare = () => { calls.push('overlay:prepare-fail'); return Promise.reject(Error('draft busy')); };
 await assert.rejects(() => ext.prepareAgentDrafts(), /draft busy/);
 assert.ok(calls.includes('canvas:extension:canvasDrafts:resume-drafts'), 'canvasDrafts must be resumed when overlay prepare fails');
 assert.ok(overlayResumes >= 1, 'overlay must be resumed on prepare failure');
});

test('P2 browser.cjs docking a detached conversation with active browser workSurface reparents before host.destroy() so layout() never crashes', async t => {
 const privateRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'browser-dock-w12-'));
 t.after(() => fs.rmSync(privateRoot, {recursive: true, force: true}));

 const groups = [];
 class Contents extends EventEmitter {
  loadFile() { return Promise.resolve(); }
  isDestroyed() { return false; }
  close() {}
  send() {}
  getZoomFactor() { return 1; }
 }
 class StrictView {
  constructor(ownerWin = null) {
   this.ownerWin = ownerWin;
   this.children = new Set();
   this.webContents = new Contents();
   this.bounds = {x: 0, y: 0, width: 800, height: 600};
   this.visible = false;
  }
  setBounds(r) { this.bounds = r; }
  getBounds() { return this.bounds; }
  setVisible(v) { this.visible = v; }
  getVisible() { return this.visible; }
  setBackgroundColor() {}
  addChildView(child) {
   if (this.ownerWin?.isDestroyed()) throw new TypeError('Object has been destroyed');
   this.children.add(child);
  }
  removeChildView(child) {
   if (this.ownerWin?.isDestroyed()) throw new TypeError('Object has been destroyed');
   this.children.delete(child);
  }
 }
 class StrictWindow extends EventEmitter {
  constructor() {
   super();
   this._destroyed = false;
   this.webContents = new Contents();
   this.contentView = new StrictView(this);
  }
  getContentSize() { return [800, 600]; }
  isVisible() { return true; }
  isDestroyed() { return this._destroyed; }
  setMenu() {}
  loadFile() { return Promise.resolve(); }
  showInactive() {}
  destroy() {
   this._destroyed = true;
   this.emit('closed');
  }
 }

 const runtime = {
  previewTarget: () => null,
  status: () => ({
   groups: groups.map(g => ({id: g.id, owner: g.owner, profile: g.profile, count: 1, active_tab_id: g.id + '-tab', detached: g.detached, visible: g.visible()})),
   count: groups.length
  }),
  closeGroup(id) {
   const i = groups.findIndex(g => g.id === id);
   if (i >= 0) { groups[i].dispose(); groups.splice(i, 1); }
  },
  close() { for (const g of [...groups]) this.closeGroup(g.id); },
  async user() { return {}; }
 };

 const win = new StrictWindow();
 const mod = {exports: {}};
 const hostDir = path.dirname(require.resolve('../host/browser.cjs'));
 const realReq = require('node:module').createRequire(require.resolve('../host/browser.cjs'));
 const mocks = {
  electron: {View: StrictView, WebContentsView: StrictView, BrowserWindow: StrictWindow},
  './profile.cjs': {createProfileStore: () => ({read: () => ({eyraName: 'Eyra'})})},
  './window-theme.cjs': {createWindowTheme: () => ({read: () => ({}), watch: () => () => {}})},
  '../src/window-presentation.cjs': {apply() {}},
  '../src/interface-zoom.cjs': {forConfig: () => ({attach() {}})},
  '../src/browser-runtime.cjs': {
   createBrowserRuntime(options) {
    const g = options.mount({owner: 'conv-1', profile: 'default', fp: {width: 800, height: 600}});
    g.id = 'default';
    g.bindWindow = w => { g.win = w; };
    groups.push(g);
    return runtime;
   }
  }
 };
 vm.runInNewContext(fs.readFileSync(require.resolve('../host/browser.cjs'), 'utf8'), {
  module: mod, exports: mod.exports, __dirname: hostDir, queueMicrotask,
  require: name => mocks[name] || realReq(name)
 });

 const browser = mod.exports.createEmbeddedBrowser({
  win, config: path.join(privateRoot, 'config.json'), offscreen: true
 });
 t.after(() => browser.close());
 await browser.user('conv-1', {action: 'open'});

 // Simulate a detached DockableView conversation hosting the browser workSurface
 const portal = new StrictWindow();
 const view = new StrictView(portal);
 view.setBounds({x: 0, y: 48, width: 800, height: 552});
 const source = Object.assign(new EventEmitter(), {
  view, owner: win, host: portal,
  webContents: {getZoomFactor: () => 1},
  isVisible: () => true, isDestroyed: () => false
 });

 browser.workSurface({visible: true, bounds: {x: 20, y: 10, width: 400, height: 300}, tab_id: 'default-tab'}, source, false, 'conv-1');
 const group = groups[0];
 assert.equal(group.inWork, true);
 assert.equal(group.parentView, portal.contentView, 'detached workSurface must parent browser into portal.contentView');

 // Dock sequence matching dockable-view.cjs:66-70:
 // 1) emit host-changing -> 2) clear source.host & portal.destroy() -> 3) emit resize
 source.emit('host-changing');
 source.host = null;
 portal.destroy();
 assert.doesNotThrow(() => source.emit('resize'), 'docking must reparent before host.destroy() so post-dock resize/layout never throws');
 assert.equal(group.parentView, win.contentView, 'group.parentView must be restored to main win.contentView');
 assert.equal(group.win, win);

 // Counterexample: re-detaching onto a fresh portal moves group cleanly onto new portal.contentView
 const portal2 = new StrictWindow();
 source.emit('host-changing');
 source.host = portal2;
 assert.doesNotThrow(() => source.emit('resize'));
 assert.equal(group.parentView, portal2.contentView);
 assert.equal(group.win, portal2);

 // Cleanly dock again and verify clearWork & dispose succeed with zero destroyed-object errors
 source.emit('host-changing');
 source.host = null;
 portal2.destroy();
 assert.doesNotThrow(() => source.emit('resize'));
 assert.doesNotThrow(() => browser.workSurface({visible: false}, source, false, 'conv-1'));
 assert.doesNotThrow(() => browser.close());
});
