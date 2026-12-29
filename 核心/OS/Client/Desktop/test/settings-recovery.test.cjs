'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {createRecovery}=require('../src/settings-recovery.cjs');
function fixture(t,opts){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-versions-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return {dir,h:createRecovery(dir,opts)};
}
test('checkpoints retain the latest versions per scope, pin in-progress records, and verify the data',t=>{
 const {dir,h}=fixture(t,{limit:3,budget:4096});
 const pending=h.stage('appearance',{}, {settings:{n:0}},['n'],null,'Sera');
 for(let i=1;i<=15;i++){
  const r=h.stage('appearance',{}, {version:i-1,settings:{n:i,value:'x'.repeat(100000)}},['n'],null,'Sera');
  r.finish(String(i));
 }
 const stats=h.scan();
 assert.equal(stats.items.length,3);
 assert(stats.bytes<4096);
 assert.equal(h.read(pending.id).before.settings.n,0);
 const last=stats.items.find(r=>r.version==='15');
 assert.equal(h.read(last.id).before.settings.n,15);
 const file=path.join(dir,last.id+'.json'),row=JSON.parse(fs.readFileSync(file));row.data='bad';
 fs.writeFileSync(file,JSON.stringify(row));assert.throws(()=>h.read(last.id),/校验/);
 const checks=[];h.scan(checks);assert.equal(checks[0].ok,false);
 pending.abort();
});
test('archive byte limit and legacy files, exact retry and operation-id reuse',t=>{
 const {dir,h}=fixture(t,{budget:2900});
 const id=crypto.randomUUID();
 fs.writeFileSync(path.join(dir,id+'.json'),JSON.stringify({schema:1,id,fields:['x'],scope:'config',before:{settings:{x:0}}}));
 assert.equal(h.read(id).before.settings.x,0);
 for(let i=0;i<12;i++)h.stage('config',{}, {settings:{x:crypto.randomBytes(600).toString('hex')}},['x'],null,'settings').finish(String(i));
 assert(h.scan().bytes<2900);
 const p={resource:'self',operation_id:'test-a',patch:{text:'ok'},expected_version:'a'};
 const op=h.operation('apply','eyra_prompt',p);
 const r=h.stage('eyra_prompt',p,{settings:{text:''}},['text'],op,'settings');
 assert.throws(()=>h.operation('apply','eyra_prompt',p),/尚未/);
 r.finish('v');assert.equal(h.operation('apply','eyra_prompt',p).receipt.recovery_id,r.id);
 assert.throws(()=>h.operation('apply','eyra_prompt',{...p,expected_version:'b'}),/不同修改/);
 assert.throws(()=>h.read('../x'),/无效/);
});

test('settings-recovery abort is idempotent, null checkpoint fails cleanly, and symlinked dir is rejected',t=>{
 const {dir,h}=fixture(t);
 const staged=h.stage('config',{}, {settings:{x:1}},['x'],null,'settings');
 staged.abort();
 assert.doesNotThrow(()=>staged.abort(),'repeated abort() must be idempotent');

 const badId=crypto.randomUUID();
 fs.writeFileSync(path.join(dir,badId+'.json'),'null');
 assert.throws(()=>h.read(badId),/恢复记录格式错误/);
 const checks=[];h.scan(checks);
 assert.equal(checks.some(c=>c.id===badId&&c.ok===false),true);

 const outer=fs.mkdtempSync(path.join(os.tmpdir(),'snow-rec-outer-'));
 const target=fs.mkdtempSync(path.join(os.tmpdir(),'snow-rec-target-'));
 t.after(()=>{fs.rmSync(outer,{recursive:true,force:true});fs.rmSync(target,{recursive:true,force:true});});
 const linked=path.join(outer,'rec-link');
 fs.symlinkSync(target,linked,process.platform==='win32'?'junction':'dir');
 const linkedRec=createRecovery(path.join(linked,'nested'));
 assert.throws(()=>linkedRec.stage('config',{}, {settings:{x:1}},['x'],null,'settings'),/redirected/);
 assert.deepEqual(fs.readdirSync(target),[]);
});

test('settings-recovery prune skips an unreadable old revision without breaking finish or pruning valid old rows',t=>{
 const {dir,h}=fixture(t,{limit:2,budget:1024*1024});
 // Plant one oldest schema-2 revision whose checksum matches corrupted gzip bytes.
 const badId=crypto.randomUUID();
 const badData=Buffer.from('not-valid-gzip-bytes').toString('base64');
 const badChecksum=crypto.createHash('sha256').update(badData).digest('hex');
 fs.writeFileSync(path.join(dir,badId+'.json'),JSON.stringify({
  schema:2,id:badId,scope:'config',resource:'',at:'2020-01-01T00:00:00.000Z',
  fields:['x'],baseline:'b0',actor:'settings',operation_id:badId,phase:'saved',
  version:'v0',checksum:badChecksum,data:badData
 }));
 const ids=[];
 for(let i=1;i<=4;i++){
  const staged=h.stage('config',{}, {version:'v'+i,settings:{x:i}},['x'],null,'settings');
  assert.doesNotThrow(()=>staged.finish('v'+(i+1)));
  ids.push(staged.id);
 }
 // Corrupt historical file is preserved (not deleted blind), while valid excess old rows were pruned cleanly.
 assert.equal(fs.existsSync(path.join(dir,badId+'.json')),true);
 assert.equal(fs.existsSync(path.join(dir,ids[0]+'.json')),false);
 assert.equal(fs.existsSync(path.join(dir,ids[3]+'.json')),true);
});
