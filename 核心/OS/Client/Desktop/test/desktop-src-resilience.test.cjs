'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const {startServer} = require('../src/terminal-server.cjs');
const {createStore} = require('../src/catalog-store.cjs');
const sessions = require('../src/sessions.cjs');
const {createRecovery: createConnRecovery} = require('../src/connection-recovery.cjs');

test('terminal-server preserves multibyte UTF-8 split across TCP chunks and rejects invalid prefix/null body', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-term-srv-'));
 t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
 const configDir = path.join(dir, 'Config');
 fs.mkdirSync(configDir, {recursive: true});
 const configFile = path.join(configDir, 'config.json');
 fs.writeFileSync(configFile, JSON.stringify({language: 'zh-CN'}));

 const srv = await startServer(configFile);
 t.after(() => new Promise(resolve => srv.server.close(resolve)));
 const rpcUrl = new URL(srv.rpc);

 // 1. Split a 3-byte Chinese UTF-8 character across two TCP chunks in POST body.
 const payloadBuf = Buffer.from(JSON.stringify({method: 'config:stamp', payload: {note: '中文分片测试边界'}}), 'utf8');
 const zhPos = payloadBuf.indexOf(Buffer.from('中', 'utf8'));
 assert.ok(zhPos > 0);
 const res1 = await new Promise((resolve, reject) => {
  const req = http.request({
   hostname: rpcUrl.hostname,
   port: rpcUrl.port,
   path: rpcUrl.pathname,
   method: 'POST',
   headers: {'content-type': 'application/json', 'content-length': payloadBuf.length},
  }, res => {
   const chunks = [];
   res.on('data', c => chunks.push(c));
   res.on('end', () => resolve({status: res.statusCode, body: Buffer.concat(chunks).toString('utf8')}));
  });
  req.on('error', reject);
  req.write(payloadBuf.subarray(0, zhPos + 1)); // splits inside 3-byte UTF-8 sequence
  setImmediate(() => req.end(payloadBuf.subarray(zhPos + 1)));
 });
 assert.equal(res1.status, 200);
 assert.equal(JSON.parse(res1.body).language, 'zh-CN');

 // 2. Wrong secret prefix returns 404.
 const badPrefix = await fetch(new URL('/' + '0'.repeat(64) + '/rpc', rpcUrl.origin), {method: 'POST'});
 assert.equal(badPrefix.status, 404);

 // 3. JSON null body returns 400 with structured error instead of crashing.
 const nullBody = await fetch(srv.rpc, {method: 'POST', headers: {'content-type': 'application/json'}, body: 'null'});
 assert.equal(nullBody.status, 400);
 assert.equal((await nullBody.json()).ok, false);
});

test('catalog-store writes durably, handles null JSON, and refuses symlinked cache directory', t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-cat-store-'));
 t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
 const configDir = path.join(dir, 'Config');
 fs.mkdirSync(configDir, {recursive: true});
 const configFile = path.join(configDir, 'config.json');
 fs.writeFileSync(configFile, '{}\n');

 const store = createStore(configFile);
 store.put('provider-1', {models: ['m1', 'm2']});
 assert.deepEqual(store.get('provider-1'), {models: ['m1', 'm2']});

 // Corrupt JSON null returns null cleanly without TypeError.
 const cacheDir = path.join(require('../src/paths.cjs').dataDir(configFile), 'config.json.catalog-cache');
 const entries = fs.readdirSync(cacheDir).filter(n => n.endsWith('.json'));
 assert.equal(entries.length, 1);
 fs.writeFileSync(path.join(cacheDir, entries[0]), 'null');
 assert.equal(store.get('provider-1'), null);

 // Counterexample: symlinked/junctioned cache directory is rejected.
 fs.rmSync(cacheDir, {recursive: true, force: true});
 const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-cat-out-'));
 t.after(() => fs.rmSync(outside, {recursive: true, force: true}));
 fs.symlinkSync(outside, cacheDir, process.platform === 'win32' ? 'junction' : 'dir');
 assert.throws(() => store.put('provider-1', {models: ['x']}), /redirected/);
 assert.deepEqual(fs.readdirSync(outside), []);
});

test('sessions.describe handles null lines/missing content without TypeError and rejects non-file targets', async t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-sess-desc-'));
 t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
 const file = path.join(dir, 'a'.repeat(32) + '.jsonl');
 fs.writeFileSync(file, [
  JSON.stringify({kind: 'message', value: null}),
  JSON.stringify({kind: 'message', value: {role: 'user'}}),
  JSON.stringify({kind: 'message', value: {role: 'user', content: '有效标题消息'}}),
 ].join('\n') + '\n');
 const entry = await sessions.describe(file, true);
 assert.equal(entry.messages, 3);
 assert.equal(entry.title, '有效标题消息');
 assert.equal(entry.error, '');

 // Directory at session path must be rejected instead of crashing createReadStream.
 const badDir = path.join(dir, 'b'.repeat(32) + '.jsonl');
 fs.mkdirSync(badDir);
 await assert.rejects(() => sessions.describe(badDir), /会话文件无效/);
});

test('connection-recovery writes durably and rejects null JSON or non-file recovery target', t => {
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-conn-rec-'));
 t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
 const file = path.join(dir, 'config.json');
 fs.writeFileSync(file, '{}\n');
 const rec = createConnRecovery(file, () => ({ok: true}));
 rec.checkpoint({}, {id: 'p1', connection_id: 'c1', base_url: 'https://api.example.com/v1', model: 'm1', api_protocol: 'responses'}, 'sk-secret');
 assert.equal(rec.status().available, true);
 assert.equal(rec.status().model, 'm1');

 // Corrupt JSON null throws domain error instead of TypeError.
 const target = file + '.connection-recovery.json';
 fs.writeFileSync(target, 'null');
 assert.throws(() => rec.status(), /连接恢复记录无效/);

 // Non-regular target (directory) is rejected cleanly.
 fs.rmSync(target, {force: true});
 fs.mkdirSync(target);
 assert.throws(() => rec.status(), /连接恢复记录无效/);
});

test('config.cjs fails closed on non-object JSON (null/array/string) instead of resetting or TypeError', t => {
 const cfg = require('../src/config.cjs');
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-cfg-shape-'));
 t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
 const file = path.join(dir, 'config.json');
 for (const bad of ['null', '[]', '"corrupt"', '123']) {
  fs.writeFileSync(file, bad);
  assert.throws(() => cfg.load(file), /配置文件解析失败.*JSON 对象/);
  assert.throws(() => cfg.save(file, {show_reasoning: true}), /配置文件解析失败.*JSON 对象/);
 }
 // Counterexample: valid object loads and saves durably.
 fs.writeFileSync(file, JSON.stringify({show_reasoning: false}) + '\n');
 const loaded = cfg.load(file);
 assert.equal(loaded.settings.show_reasoning, false);
 const saved = cfg.save(file, {...loaded.settings, show_reasoning: true}, loaded.version);
 assert.equal(saved.settings.show_reasoning, true);
});

test('system-settings choiceStore recovers cleanly from corrupt or non-array choices.json', async t => {
 const {createSystemSettings} = require('../src/system-settings.cjs');
 const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-choice-'));
 t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
 const file = path.join(dir, 'config.json');
 fs.writeFileSync(file, '{}\n');
 const svc = createSystemSettings(file);
 const choiceFile = file + '.choices.json';
 for (const bad of ['{broken', 'null', '{}']) {
  fs.writeFileSync(choiceFile, bad);
  const res = await svc.choice('pending');
  assert.equal(res.ok, true);
  assert.deepEqual(JSON.parse(fs.readFileSync(choiceFile, 'utf8')), []);
 }
});
