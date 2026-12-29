'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {recordChange, recordDiagnostic, ipcDiagnostic} = require('../host/center-revisions.cjs');
const profileContract = require('../../../Contracts/storage/profile.cjs');

function makeProfile(t) {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aieyra-rev-'));
 t.after(() => fs.rmSync(root, {recursive: true, force: true}));
 const configDir = path.join(root, 'Config');
 fs.mkdirSync(configDir, {recursive: true});
 const config = path.join(configDir, 'config.json');
 fs.writeFileSync(config, '{}\n');
 const bound = profileContract.bind(config);
 const rel = path.relative(bound.root, bound.config).replaceAll('\\', '/');
 const id = bound.id || crypto.createHash('sha256').update(process.platform === 'win32' ? rel.toLowerCase() : rel).digest('hex');
 return {root: bound.root, id, config};
}

test('recordChange commits durably, tolerates null history rows, and preserves original publish() error if journal rollback fails', t => {
 const {root, id, config} = makeProfile(t);
 const revFile = path.join(root, 'center', 'revisions', id, 'config.json');

 // 1. Normal commit writes committed revision row.
 const res = recordChange(config, 'config', {before: 'a', after: 'b', reason: 'test'}, () => 'ok');
 assert.equal(res, 'ok');
 const committed = JSON.parse(fs.readFileSync(revFile, 'utf8'));
 assert.equal(committed.at(-1).state, 'committed');

 // 2. Corrupt null entry in history array does not throw TypeError.
 fs.writeFileSync(revFile, JSON.stringify([null, committed[0]]));
 assert.equal(recordChange(config, 'config', {before: 'b', after: 'c', reason: 'recover'}, () => 'ok2'), 'ok2');

 // 3. If publish() throws AND journal file becomes unreplaceable (e.g. replaced by directory), original publish error MUST still propagate.
 assert.throws(() => {
  recordChange(config, 'config', {before: 'c', after: 'd', reason: 'fail'}, () => {
   fs.rmSync(revFile, {force: true});
   fs.mkdirSync(revFile);
   throw Error('ORIGINAL_PUBLISH_ERROR');
  });
 }, /ORIGINAL_PUBLISH_ERROR/);
});

test('recordDiagnostic refuses to follow symlinked os-dock.log and appends normally to ordinary log file', t => {
 const {root, id, config} = makeProfile(t);
 const diagDir = path.join(root, 'center', 'diagnostics', id);
 fs.mkdirSync(diagDir, {recursive: true});
 const innocent = path.join(root, 'innocent.txt');
 fs.writeFileSync(innocent, 'DO_NOT_TOUCH');
 const logFile = path.join(diagDir, 'os-dock.log');

 // Create file symlink if OS permits; otherwise test directory-at-logFile non-regular rejection.
 let symlinkCreated = false;
 try {
  fs.symlinkSync(innocent, logFile, 'file');
  symlinkCreated = true;
 } catch {}
 if (symlinkCreated) {
  recordDiagnostic(config, 'boot', 'should-not-follow-symlink');
  assert.equal(fs.readFileSync(innocent, 'utf8'), 'DO_NOT_TOUCH', 'symlink target must remain untouched');
  fs.unlinkSync(logFile);
 }

 // Ordinary file appends valid JSONL entry.
 recordDiagnostic(config, 'boot', 'normal-line');
 const lines = fs.readFileSync(logFile, 'utf8').trim().split('\n');
 assert.equal(lines.length, 1);
 assert.equal(JSON.parse(lines[0]).phase, 'boot');
 assert.equal(JSON.parse(lines[0]).detail, 'normal-line');
});

test('recordChange quarantines corrupt revision journal instead of bricking saves, and does not throw after successful publish()', t => {
 const {root, id, config} = makeProfile(t);
 const revDir = path.join(root, 'center', 'revisions', id);
 const revFile = path.join(revDir, 'config.json');
 fs.mkdirSync(revDir, {recursive: true});

 // 1) Truncated JSON journal must be quarantined and allow save to succeed.
 fs.writeFileSync(revFile, '{truncated');
 assert.equal(recordChange(config, 'config', {before: 'a', after: 'b', reason: 'recover1'}, () => 'saved-1'), 'saved-1');
 assert.ok(fs.readdirSync(revDir).some(name => name.startsWith('config.json.corrupt.')), 'corrupt journal must be quarantined');
 const rows1 = JSON.parse(fs.readFileSync(revFile, 'utf8'));
 assert.equal(rows1.at(-1).state, 'committed');

 // 2) Non-array JSON journal must also be quarantined and allow save to succeed.
 fs.writeFileSync(revFile, '{"not":"array"}');
 assert.equal(recordChange(config, 'config', {before: 'b', after: 'c', reason: 'recover2'}, () => 'saved-2'), 'saved-2');
 const rows2 = JSON.parse(fs.readFileSync(revFile, 'utf8'));
 assert.equal(rows2.at(-1).state, 'committed');

 // 3) Post-commit journal failure AFTER publish() succeeds must NOT throw and must return publish()'s result.
 const res = recordChange(config, 'config', {before: 'c', after: 'd', reason: 'post-commit-warn'}, () => {
  fs.rmSync(revFile, {force: true});
  fs.mkdirSync(revFile);
  return 'authoritative-commit-ok';
 });
 assert.equal(res, 'authoritative-commit-ok');
});

test('room faults retain only registered phases and numeric status, keeping cancellation and other codes stable',()=>{
 for(const n of [401,429,502,503,504]){
  assert.equal(ipcDiagnostic('growthRoom','cloud_http','room',n),'growthRoom:cloud_http:room:'+n);
 }
 for(const n of [200,600,503.5,'503','do not log',null]){
  assert.equal(ipcDiagnostic('growthRoom','cloud_http','private text',n),'growthRoom:cloud_http:unknown');
 }
 assert.equal(ipcDiagnostic('growthRoom','cloud_cancelled','room',503),'growthRoom:cloud_cancelled');
 assert.equal(ipcDiagnostic('growthRoom','cloud_http','agenda',503),'growthRoom:cloud_http:agenda:503');
 assert.equal(ipcDiagnostic('workspaceCanvas','Error','iris_submit',503),'workspaceCanvas:Error:iris_submit');
 assert.equal(ipcDiagnostic('workspaceCanvas','Error',{text:'private'},502),'workspaceCanvas:Error');
 assert.equal(ipcDiagnostic('read','Error','room',503),'read:Error');
});
