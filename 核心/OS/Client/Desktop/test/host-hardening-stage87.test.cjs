'use strict';
// Stage 87 regression tests: Desktop host P0/P1/P2 security & reliability hardening.
const test = require('node:test');
const assert = require('node:assert/strict');
const EventEmitter = require('node:events');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const { startChatBrowser } = require('../host/chat-browser.cjs');
const { createCenterBridge } = require('../host/center-bridge.cjs');
const { createCenterWorker } = require('../host/center-worker.cjs');
const { askPageDialog } = require('../host/page-dialog.cjs');
const { openLease } = require('../host/modules/lease.cjs');
const { installationKeys } = require('../host/growth-device.cjs');

test('chat-browser blocks loopback/LAN/metadata SSRF across open/redirect/webRequest and reuses bounded partition slots', async t => {
 const partitions = new Map();
 const createdWindows = [];
 const fakeSession = {
  fromPartition(name) {
   if (!partitions.has(name)) {
    partitions.set(name, {
     name,
     beforeReq: null,
     cleared: 0,
     setPermissionRequestHandler() {},
     setPermissionCheckHandler() {},
     on() {},
     webRequest: { onBeforeRequest(fn) { this._parent.beforeReq = fn; } },
     clearStorageData() { this.cleared++; return Promise.resolve(); },
     clearCache() { return Promise.resolve(); },
    });
    partitions.get(name).webRequest._parent = partitions.get(name);
   }
   return partitions.get(name);
  }
 };

 class FakeBrowserWindow {
  constructor(opts) {
   this.opts = opts;
   this.destroyed = false;
   this.webContents = Object.assign(new EventEmitter(), {
    setFrameRate() {},
    setWindowOpenHandler() {},
    loadURL: async () => {},
    getURL: () => 'https://example.com/',
    getTitle: () => 'Example',
    capturePage: async () => ({ isEmpty: () => true }),
    executeJavaScriptInIsolatedWorld: async () => ({ url: 'https://example.com/', title: 'Example', text: 'ok', elements: [] }),
   });
   createdWindows.push(this);
  }
  getTitle() { return 'Example'; }
  isDestroyed() { return this.destroyed; }
  destroy() { this.destroyed = true; }
 }

 // The real browser now resolves names before dispatch. Keep the test offline
 // and exercise the asynchronous resolver rather than using machine DNS.
 const lookup=async host=>host==='example.com'?[{address:'93.184.216.34',family:4}]:[];
 const browser = await startChatBrowser({ BrowserWindow: FakeBrowserWindow, session: fakeSession, lookup });
 t.after(() => browser.close());

 // Blocked SSRF destinations on open()
 for (const badUrl of [
  'http://127.0.0.1:17936/',
  'http://localhost:8080/',
  'http://[::1]/',
  'http://169.254.169.254/latest/meta-data/',
  'http://10.0.0.1/',
  'http://192.168.1.1/',
  'http://100.64.0.1/',
  'https://service.internal/',
  'https://[64:ff9b::127.0.0.1]/',
 ]) {
  await assert.rejects(() => browser.execute('owner-1', { action: 'open', url: badUrl }), /公开 HTTP/);
 }

 // Open public URL -> verify will-redirect and onBeforeRequest block SSRF subrequests
 const opened = await browser.execute('owner-1', { action: 'open', url: 'https://example.com/' });
 assert.equal(opened.ok, true);
 const win = createdWindows[createdWindows.length - 1];
 const ses = win.opts.webPreferences.session;

 // will-redirect to loopback must call preventDefault()
 let prevented = false;
 win.webContents.emit('will-redirect', { preventDefault() { prevented = true; } }, 'http://127.0.0.1:17936/secret');
 assert.equal(prevented, true, 'will-redirect to loopback must be blocked');

 // webRequest.onBeforeRequest must cancel private/loopback subresource and allow public HTTPS
 const cancelled=url=>new Promise(resolve=>ses.beforeReq({url},r=>resolve(r.cancel)));
 const cancelLoopback = await cancelled('http://169.254.169.254/meta');
 const cancelPublic = await cancelled('https://example.com/logo.png');
 assert.equal(cancelLoopback, true);
 assert.equal(cancelPublic, false);

 // Close & reopen 20 times -> partition count stays bounded <= 12 (never leaks UUID partitions!)
 await browser.execute('owner-1', { action: 'close', tab_id: opened.tab_id });
 assert.equal(ses.beforeReq, null, 'dispose must detach webRequest.onBeforeRequest');
 assert.ok(ses.cleared >= 1, 'dispose must clear storage data on partition');
 for (let i = 0; i < 20; i++) {
  const tab = await browser.execute('owner-1', { action: 'open', url: 'https://example.com/' });
  await browser.execute('owner-1', { action: 'close', tab_id: tab.tab_id });
 }
 assert.ok(partitions.size <= 12, `partition pool leaked: ${partitions.size}`);
});

test('center-bridge requires base_revision on confirmed overwrite of existing doc, handles symlinked repoRoot, and uses inline = relay flags', async t => {
 const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stage87-cb-'));
 t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
 const realRepo = path.join(tmp, 'real-repo');
 const kbDir = path.join(realRepo, '中枢', 'AIDEBUG', '知识库');
 fs.mkdirSync(kbDir, { recursive: true });
 fs.writeFileSync(path.join(realRepo, '中枢', 'AIDEBUG', 'link-status.mjs'), 'export async function readLinkSummary(){ return {}; }\n', 'utf8');
 fs.writeFileSync(path.join(kbDir, 'existing.md'), '# old\n', 'utf8');

 let repoForBridge = realRepo;
 const linkRepo = path.join(tmp, 'link-repo');
 try { fs.symlinkSync(realRepo, linkRepo, 'junction'); repoForBridge = linkRepo; } catch {}

 const bridge = createCenterBridge({
  root: path.join(repoForBridge, '核心', 'OS'),
  config: path.join(tmp, 'config.json'),
  edition: { can: () => true },
  authorizeSession: async () => true,
 });
 t.after(() => bridge.close());

 // Symlinked repoRoot draft works without spurious path mismatch
 const draft = await bridge.call('_center_lab', {
  tool: 'knowledge_propose',
  args: { doc_path: '中枢/AIDEBUG/知识库/existing.md', content: '# new\n', confirmed: false },
 }, 's1');
 assert.equal(draft.ok, true);
 assert.ok(draft.data.base_revision);

 // Confirmed overwrite of existing doc without base_revision is rejected
 const noRev = await bridge.call('_center_lab', {
  tool: 'knowledge_propose',
  args: { doc_path: '中枢/AIDEBUG/知识库/existing.md', content: '# overwrite\n', confirmed: true },
 }, 's1');
 assert.equal(noRev.ok, false);
 assert.equal(noRev.code, 'BASE_REVISION_REQUIRED');

 // Confirmed overwrite WITH matching base_revision succeeds
 const committed = await bridge.call('_center_lab', {
  tool: 'knowledge_propose',
  args: { doc_path: '中枢/AIDEBUG/知识库/existing.md', base_revision: draft.data.base_revision, content: '# updated\n', confirmed: true },
 }, 's1');
 assert.equal(committed.ok, true);
 assert.equal(committed.data.status, 'committed');

 // Relay rejects NUL bytes in detail
 const nulRelay = await bridge.call('_center', {
  tool: 'center_link_report',
  args: { action: 'relay', to_seat: 'dev', brief: 'hi', detail: 'bad\0text', confirmed: true },
 }, 's1');
 assert.equal(nulRelay.ok, false);
 assert.equal(nulRelay.code, 'INVALID_RELAY_PARAMS');

 // Source contract verifies inline --text= flag syntax
 const src = fs.readFileSync(path.resolve(__dirname, '../host/center-bridge.cjs'), 'utf8');
 assert.match(src, /`--text=\$\{textVal\}`/);
});

test('center-worker resolves close() promptly on ENOENT spawn error without hanging shutdown', async t => {
 const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stage87-cw-'));
 t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
 const reports = [];
 const worker = createCenterWorker({ root: tmp, profile: tmp, report: (k, v) => reports.push([k, v]), graceMs: 100, killMs: 100 });
 worker.sample();
 const start = Date.now();
 await worker.close();
 assert.ok(Date.now() - start < 2000, 'close() must not deadlock when center-worker spawn emits ENOENT error');
 assert.ok(reports.some(([k]) => k === 'center-worker'), 'spawn error should be reported');
});

test('askPageDialog catches malformed percent-encoding URIError and resolves cleanly to null', async () => {
 const owner = Object.assign(new EventEmitter(), { isDestroyed: () => false });
 let dialogBox = null;
 class FakeDialogWindow extends EventEmitter {
  constructor() {
   super();
   this.destroyed = false;
   this.webContents = Object.assign(new EventEmitter(), { setWindowOpenHandler() {} });
   dialogBox = this;
  }
  isDestroyed() { return this.destroyed; }
  close() { this.destroyed = true; this.emit('closed'); }
  loadFile() {
   setImmediate(() => {
    this.emit('page-title-updated', { preventDefault() {} }, 'aieyra:ok:%E0%A4%A');
   });
   return Promise.resolve();
  }
 }
 const result = await askPageDialog(FakeDialogWindow, owner, { kind: 'prompt', message: 'hi', value: '', offscreen: true });
 assert.equal(result, null);
 assert.equal(dialogBox.destroyed, true);
});

test('openLease clears handshake timers on abrupt disconnect and rejects oversized chunks pre-concat', async t => {
 const lease = await openLease({ handshakeMs: 60000 });
 t.after(() => lease.close());

 // 1. Connect and send >128 byte chunk without newline -> immediately destroyed
 const c1 = net.connect(lease.port, '127.0.0.1');
 await new Promise(r => c1.once('connect', r));
 c1.write(Buffer.alloc(4096, 0x41));
 await new Promise(r => c1.once('close', r));

 // 2. Valid handshake succeeds and returns ACK
 const c2 = net.connect(lease.port, '127.0.0.1');
 await new Promise(r => c2.once('connect', r));
 const ack = await new Promise((resolve, reject) => {
  c2.once('data', d => resolve(d.toString('utf8')));
  c2.once('error', reject);
  c2.write(lease.token + '\n');
 });
 assert.equal(ack, 'aieyra-os-owner/1\n');
 c2.destroy();
 await lease.close();
});

test('growth-device writes key atomically and rejects symlinked or oversized key files', t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage87-gd-'));
 t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
 const safeStorage = {
  isEncryptionAvailable: () => true,
  encryptString: s => Buffer.from(String(s), 'utf8'),
  decryptString: b => b.toString('utf8'),
 };
 const getKey = installationKeys(dir, safeStorage);
 const k1 = getKey('acct-1');
 const k2 = getKey('acct-1');
 assert.equal(k1.publicKey.export({ type: 'spki', format: 'pem' }), k2.publicKey.export({ type: 'spki', format: 'pem' }));

 // Oversized key file rejected
 const keyDir = path.join(dir, 'growth-identity');
 const acct2File = path.join(keyDir, require('node:crypto').createHash('sha256').update('acct-2').digest('hex') + '.key');
 fs.writeFileSync(acct2File, Buffer.alloc(20000, 0x42));
 assert.throws(() => getKey('acct-2'), /安装凭据文件无效/);

 // Symlinked key file rejected on symlink-capable platforms
 const target = path.join(dir, 'elsewhere.key');
 fs.writeFileSync(target, 'dummy');
 const acct3File = path.join(keyDir, require('node:crypto').createHash('sha256').update('acct-3').digest('hex') + '.key');
 let symOk = false;
 try { fs.symlinkSync(target, acct3File); symOk = true; } catch {}
 if (symOk) {
  assert.throws(() => getKey('acct-3'), /安装凭据文件无效/);
 }
});

test('main.cjs guards officeSession onBeforeRequest URL parse and openPreview will-frame-navigate/will-redirect', () => {
 const mainSrc = fs.readFileSync(path.resolve(__dirname, '../host/main.cjs'), 'utf8');
 assert.match(mainSrc, /officeSession\.webRequest\.onBeforeRequest\(\(details,done\)=>\{let cancel=true;try\{cancel=new URL\(details\.url\)\.origin!==office\.origin;\}catch\{\}done\(\{cancel\}\);\}\);/);
 assert.match(mainSrc, /if\(event\.isMainFrame===false\)return;/);
 // Exercise the registered callback for both Electron event signatures.
 const redirect=mainSrc.match(/preview\.webContents\.on\('will-redirect',(\(event,url\)=>\{[^\n]+\})\);/);
 assert.ok(redirect,'preview must install its redirect guard');
 const guard=require('node:vm').runInNewContext(redirect[1],{outside:url=>url!=='inside'});
 for(const useArg of [true,false]){
  for(const target of ['inside','outside']){
   let prevented=false;
   const event={url:useArg?'other':target,preventDefault(){prevented=true;}};
   guard(event,useArg?target:undefined);
   assert.equal(prevented,target==='outside');
  }
 }

 const resSrc = fs.readFileSync(path.resolve(__dirname, '../host/resources.cjs'), 'utf8');
 assert.match(resSrc, /hash\(read\(path\.join\(dir,'bundle\.json'\),BUNDLE_MAX\)\)/);
 assert.match(resSrc, /画作数据编码无效/);
});
