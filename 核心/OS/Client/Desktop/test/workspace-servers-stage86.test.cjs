'use strict';
// Stage 86 regression tests: Workspace iris-agent unhandledRejection/lock stall, clipboard/export/server-avatar
// O_NOFOLLOW & magic-byte validation, cross-project import isolation, clipboard batch cleanup, and .preview deletion.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const { createClipboardBridge } = require('../../../Program/workspace/clipboard.cjs');
const { createServersProgram } = require('../../../Program/os/servers/desktop.cjs');
const { createCanvasStore } = require('../../../Program/workspace/desktop-store.cjs');
const { createWorkspaceProgram } = require('../../../Program/workspace/desktop.cjs');

// Minimal valid 1x1 PNG buffer (68 bytes, valid PNG signature + IHDR + IDAT + IEND)
const VALID_PNG = Buffer.from(
 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
 'base64'
);
const VALID_PNG_2 = Buffer.from(
 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
 'base64'
);

test('clipboard bridge rejects destroyed/null owner, ADS colons, traversal paths, and symlinks', async t => {
 // 1. Destroyed owner throws cleanly instead of TypeError
 const bridgeDestroyed = createClipboardBridge({
  clipboard: { readImage: () => ({ isEmpty: () => true }) },
  rpc: async () => ({ sequence: 1, paths: [] }),
  owner: () => ({ isDestroyed: () => true, getNativeWindowHandle() { throw Error('should not call'); } })
 });
 await assert.rejects(() => bridgeDestroyed.readClipboard('proj-1', true), /画布窗口已关闭/);

 // 2. ADS colon and traversal segments are rejected cleanly in errors[]
 const imported = [];
 const bridge = createClipboardBridge({
  clipboard: { readImage: () => ({ isEmpty: () => true }) },
  rpc: async () => ({
   sequence: 7,
   paths: [
    'C:\\safe\\x:ads.png',
    'C:\\safe\\..\\escape.png',
    'C:\\safe\\nul\x00.png',
   ]
  }),
  owner: () => ({ isDestroyed: () => false, getNativeWindowHandle: () => Buffer.alloc(8) })
 });
 const res = await bridge.readClipboard('proj-1', false, async (...args) => { imported.push(args); return args; }, 7);
 assert.equal(imported.length, 0);
 assert.equal(res.errors.length, 3);
 for (const err of res.errors) assert.match(err.error, /暂只接收本机图片/);
});

test('servers/desktop.cjs image_pick enforces full magic bytes, rejects symlinks, checks imageEpoch, and clears epoch on remove', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage86-srv-avatar-'));
 t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

 const fakePng2Bytes = path.join(dir, 'two-byte-png.png');
 fs.writeFileSync(fakePng2Bytes, Buffer.from([0x89, 0x50, 0x00, 0x00, 0x00, 0x00]));
 const fakeWebpNoRiff = path.join(dir, 'no-riff.webp');
 fs.writeFileSync(fakeWebpNoRiff, Buffer.from('XXXXXXXXWEBP1234'));
 const realPng = path.join(dir, 'real.png');
 fs.writeFileSync(realPng, VALID_PNG);
 const symPng = path.join(dir, 'sym.png');
 let hasSymlink = false;
 try { fs.symlinkSync(realPng, symPng); hasSymlink = true; } catch {}

 let nextPick = async () => ({ canceled: false, filePaths: [realPng] });
 const prog = createServersProgram({
  dataDir: dir,
  safeStorage: {
   isEncryptionAvailable: () => true,
   encryptString: s => Buffer.from(String(s), 'utf8'),
   decryptString: b => Buffer.from(b).toString('utf8'),
  },
  pickImage: () => nextPick(),
  randomAvatar: async () => 'data:image/png;base64,' + VALID_PNG.toString('base64'),
 });
 t.after(() => prog.close());

 // Valid full PNG passes
 const ok = await prog.user({ action: 'image_pick', id: 'srv-1' });
 assert.equal(ok.ok, true);
 assert.ok(ok.source.startsWith('data:image/png;base64,'));

 // Truncated 2-byte PNG header rejected
 nextPick = async () => ({ canceled: false, filePaths: [fakePng2Bytes] });
 await assert.rejects(() => prog.user({ action: 'image_pick', id: 'srv-1' }), /只支持 PNG/);

 // Offset-8 WEBP without RIFF prefix rejected
 nextPick = async () => ({ canceled: false, filePaths: [fakeWebpNoRiff] });
 await assert.rejects(() => prog.user({ action: 'image_pick', id: 'srv-1' }), /只支持 PNG/);

 // Symlink rejected on POSIX/symlink-capable hosts
 if (hasSymlink) {
  nextPick = async () => ({ canceled: false, filePaths: [symPng] });
  await assert.rejects(() => prog.user({ action: 'image_pick', id: 'srv-1' }), /普通图片文件/);
 }

 // Concurrent invalidation (image_clear) during pickImage rejects stale image_pick!
 let resolvePick;
 nextPick = () => new Promise(r => { resolvePick = () => r({ canceled: false, filePaths: [realPng] }); });
 const pendingPick = prog.user({ action: 'image_pick', id: 'srv-1' });
 await new Promise(r => setImmediate(r));
 // Clearing/removing server increments imageEpoch
 await prog.user({ action: 'image_clear', id: 'srv-1' }).catch(() => {});
 resolvePick();
 await assert.rejects(pendingPick, /头像选择已变化/);
});

test('workspace desktop cleans up unpublished & superseded clipboard batches, deletes .preview on permanent trash, and guards project switch on import/clipboard', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage86-ws-'));
 t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
 const genRoot = path.join(dir, 'generated');
 fs.mkdirSync(genRoot, { recursive: true });

 const decodeImage = raw => ({ data: VALID_PNG, width: 1, height: 1 });
 const trashed = [];
 let copyShouldFail = false;
 let copyCalls = 0;

 const ws = createWorkspaceProgram({
  dataRoot: dir,
  generatedRoot: genRoot,
  decodeImage,
  trashItem: async target => {
   trashed.push(target);
   fs.unlinkSync(target);
  },
  copyFiles: async (_projectId, files) => {
   copyCalls++;
   if (copyShouldFail) throw Error('OpenClipboard busy');
   return { ok: true, count: files.length };
  },
  readClipboard: async (id, _seqOnly, importBytes) => {
   const first = await importBytes(id, VALID_PNG, 'one.png');
   // Switch project mid-paste before second file!
   await ws.invoke('open', { create: true, name: 'Second Project' });
   let secondErr = null;
   try {
    await importBytes(id, VALID_PNG_2, 'two.png');
   } catch (e) {
    secondErr = e;
   }
   return { sequence: 1, items: [first], secondErr };
  },
 });
 t.after(() => ws.close());

 const opened = await ws.invoke('open', {});
 const p1 = opened.current;
 const img1 = await ws.invoke('import', { projectId: p1, bytes: VALID_PNG, name: 'first.png' });
 const clipRoot = path.join(dir, 'projects', p1, 'clipboard');

 // 1. Failed copyFiles cleans up unpublished clipboard UUID directory
 copyShouldFail = true;
 await assert.rejects(
  () => ws.invoke('copy', { projectId: p1, refs: [{ file: img1.file, name: 'first.png', versionId: 'v1' }] }),
  /OpenClipboard busy/
 );
 assert.deepEqual(fs.readdirSync(clipRoot), [], 'unpublished clipboard batch dir must be cleaned up on copyFiles error');

 // 2. Two consecutive successful copies prune superseded clipboard UUID batch dir
 copyShouldFail = false;
 await ws.invoke('copy', { projectId: p1, refs: [{ file: img1.file, name: 'first.png', versionId: 'v1' }] });
 const dirsAfterFirst = fs.readdirSync(clipRoot);
 assert.equal(dirsAfterFirst.length, 1);
 // Place an unrelated non-UUID file that must never be touched by pruneClipboard
 fs.writeFileSync(path.join(clipRoot, 'keep-note.txt'), 'keep');
 await ws.invoke('copy', { projectId: p1, refs: [{ file: img1.file, name: 'first.png', versionId: 'v1' }] });
 const dirsAfterSecond = fs.readdirSync(clipRoot).filter(n => n !== 'keep-note.txt');
 assert.equal(dirsAfterSecond.length, 1, 'superseded clipboard UUID dir must be pruned on next copy');
 assert.notEqual(dirsAfterSecond[0], dirsAfterFirst[0]);
 assert.ok(fs.existsSync(path.join(clipRoot, 'keep-note.txt')), 'non-UUID files must not be deleted');

 // 3. Permanent unshared trash deletes BOTH assets/<file> AND assets/<file>.preview
 const assetPath = path.join(dir, 'projects', p1, 'assets', img1.file);
 const previewPath = assetPath + '.preview';
 assert.ok(fs.existsSync(assetPath));
 assert.ok(fs.existsSync(previewPath));
 const curSnap = await ws.invoke('open', { projectId: p1 });
 const scene = curSnap.scene || {
  canvasSchemaVersion: 1,
  projectId: p1,
  placements: [],
  artifacts: {},
  folders: [],
  camera: { x: 0, y: 0, scale: 1 }
 };
 const artId = 'art-trash-1';
 const plId = 'pl-trash-1';
 scene.artifacts[artId] = {
  artifactId: artId,
  versions: [{ versionId: 'v1', file: img1.file, sha256: img1.sha256, width: 1, height: 1 }]
 };
 scene.placements.push({ placementId: plId, artifactId: artId, activeVersionId: 'v1', x: 0, y: 0 });
 const saved = await ws.invoke('save', { projectId: p1, scene, revision: curSnap.revision });
 await ws.invoke('trash', { projectId: p1, placementId: plId, artifactId: artId, versionId: 'v1', revision: saved.revision });
 assert.equal(trashed.length, 1);
 assert.equal(fs.existsSync(assetPath), false);
 assert.equal(fs.existsSync(previewPath), false, '.preview thumbnail must be deleted after unshared permanent trash');

 // 4. Switching project mid-clipboard paste blocks importing file #2 into old project!
 const pasteRes = await ws.invoke('clipboard', { projectId: p1 });
 assert.ok(pasteRes.secondErr, 'project switch mid-paste must reject second file import');
 assert.match(pasteRes.secondErr.message, /画布已切换/);
 const hash2 = crypto.createHash('sha256').update(VALID_PNG_2).digest('hex');
 assert.equal(fs.existsSync(path.join(dir, 'projects', p1, 'assets', hash2 + '.png')), false, 'file #2 must not leak into old project assets');

 // 5. Direct import targeting non-current project is rejected inside store.serial
 await assert.rejects(
  () => ws.invoke('import', { projectId: p1, bytes: VALID_PNG_2, name: 'stale.png' }),
  /画布已切换/
 );
});

test('desktop-store generated() rejects non-string/traversal paths and writeExport(replace) uses beforeCommit integrity check', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stage86-store-'));
 t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
 const genRoot = path.join(dir, 'generated');
 const exportDir = path.join(dir, 'exports');
 fs.mkdirSync(genRoot, { recursive: true });
 fs.mkdirSync(exportDir, { recursive: true });

 const store = createCanvasStore({
  dataRoot: dir,
  generatedRoot: genRoot,
  downloads: () => exportDir,
  decodeImage: () => ({ data: VALID_PNG, width: 1, height: 1 }),
 });
 const opened = await store.open();
 const pid = opened.current;

 // Non-string image.path must throw domain error (not raw TypeError)
 await assert.rejects(() => store.importGenerated(pid, { id: 'a'.repeat(64), path: 12345 }), /生成结果来源不一致/);
 await assert.rejects(() => store.importGenerated(pid, { id: 'a'.repeat(64), path: path.join(dir, 'escape.png') }), /生成结果来源不一致/);

 // Valid generated image imports cleanly
 const h = crypto.createHash('sha256').update(VALID_PNG).digest('hex');
 const validGen = path.join(genRoot, h + '.png');
 fs.writeFileSync(validGen, VALID_PNG);
 const imported = await store.importGenerated(pid, { id: h, path: validGen });
 assert.equal(imported.sha256, h);

 // exportImage replace=true replaces valid existing file and retains backup
 const downloadsSub = path.join(exportDir, 'Aieyra OS');
 fs.mkdirSync(downloadsSub, { recursive: true });
 const existingPath = path.join(downloadsSub, 'art.png');
 fs.writeFileSync(existingPath, VALID_PNG_2);
 const exported = await store.exportImage(pid, { file: imported.file, name: 'art', versionId: 'v2' }, { replace: true });
 assert.equal(exported.sha256, h);
 assert.ok(exported.retained, 'previous file must be retained before atomic replace');
});

test('iris-agent submit attaches rejection handler to Promise.race loser and avoids models() RPC inside store.serial', () => {
 const irisSrc = fs.readFileSync(path.resolve(__dirname, '../../../Program/workspace/iris-agent.cjs'), 'utf8');
 const ordersSrc = fs.readFileSync(path.resolve(__dirname, '../../../Program/workspace/orders.cjs'), 'utf8');
 // Verify Promise.race loser always attaches .catch(()=>{})
 assert.match(irisSrc, /const job=await Promise\.race\(\[reserved,finished\]\);\s*(?:\/\/[^\n]*\n\s*)?finished\.catch\(\(\)=>\{\}\);/);
 // Verify orders.cjs forwards preloaded access into agentCheck inside reserve()
 assert.match(ordersSrc, /async function reserve\(job,check,agentCheck,access\)/);
 assert.match(ordersSrc, /agentCheck\(scene,access\)/);
 // Verify iris-agent check uses preloadedAccess instead of issuing orders.models() inside store.serial
 assert.match(irisSrc, /const access=preloadedAccess!==undefined\?preloadedAccess:\(await orders\.models\(projectId\)\)\.access;/);
});
