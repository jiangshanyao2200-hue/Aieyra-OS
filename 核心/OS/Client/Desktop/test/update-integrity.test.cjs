'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');

test('local baseline readback distinguishes missing, signed and invalid records',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-check-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {inspect}=require('../src/update-integrity.cjs');
 const crypto=require('node:crypto');
 assert.equal(inspect(dir).phase,'unavailable');
 const config=path.join(dir,'Config');
 fs.mkdirSync(config);
 const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
 fs.writeFileSync(path.join(config,'release.pub.pem'),publicKey.export({type:'spki',format:'pem'}));
 const payload=Buffer.from(JSON.stringify({schema:'aieyra-os-baseline-v1',product:'aieyra-os',sequence:1,version:'0.3.4',files:{}}));
 const envelope={algorithm:'Ed25519',payload:payload.toString('base64'),signature:crypto.sign(null,payload,privateKey).toString('base64')};
 const write=()=>fs.writeFileSync(path.join(config,'official-baseline.json'),JSON.stringify(envelope));
 write();
 assert.equal(inspect(dir).phase,'checked');
 envelope.payload=Buffer.from('{}').toString('base64');
 write();
 assert.throws(()=>inspect(dir),/签名/);
});

test('inspect rejects symlinked/junctioned Config ancestor directory instead of trusting forged baseline',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-check-link-'));
 const forged=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-check-forged-'));
 t.after(()=>{fs.rmSync(dir,{recursive:true,force:true});fs.rmSync(forged,{recursive:true,force:true});});
 const {inspect}=require('../src/update-integrity.cjs');
 const crypto=require('node:crypto');
 const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
 fs.writeFileSync(path.join(forged,'release.pub.pem'),publicKey.export({type:'spki',format:'pem'}));
 const payload=Buffer.from(JSON.stringify({schema:'aieyra-os-baseline-v1',product:'aieyra-os',sequence:1,version:'9.9.9',files:{}}));
 const envelope={algorithm:'Ed25519',payload:payload.toString('base64'),signature:crypto.sign(null,payload,privateKey).toString('base64')};
 fs.writeFileSync(path.join(forged,'official-baseline.json'),JSON.stringify(envelope));
 fs.symlinkSync(forged,path.join(dir,'Config'),process.platform==='win32'?'junction':'dir');
 assert.throws(()=>inspect(dir),/链接/);
});

test('managed-update-files atomicJSON retries transient rename locks, verifySigned rejects null payload, and read enforces byte limit',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-muf-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const files=require('../src/managed-update-files.cjs');
 const crypto=require('node:crypto');

 // 1. atomicJSON retries transient EBUSY/EPERM on renameSync and leaves no .tmp files.
 const target=path.join(dir,'journal.json');
 const origRename=files.diskFS.renameSync;
 let fails=2;
 files.diskFS.renameSync=(src,dst)=>{
  if(fails-->0){const e=Error('busy');e.code=fails===1?'EBUSY':'EPERM';throw e;}
  return origRename.call(files.diskFS,src,dst);
 };
 t.after(()=>{files.diskFS.renameSync=origRename;});
 files.atomicJSON(target,{phase:'committed',seq:7});
 assert.deepEqual(JSON.parse(fs.readFileSync(target,'utf8')),{phase:'committed',seq:7});
 assert.deepEqual(fs.readdirSync(dir),['journal.json']);

 // 2. verifySigned rejects valid Ed25519 signature over JSON null cleanly (no TypeError).
 const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
 const nullPayload=Buffer.from('null');
 const env={algorithm:'Ed25519',payload:nullPayload.toString('base64'),signature:crypto.sign(null,nullPayload,privateKey).toString('base64')};
 assert.throws(()=>files.verifySigned(env,publicKey.export({type:'spki',format:'pem'}),'baseline'),/发布身份不正确/);

 // 3. read() rejects oversized files and reads valid files cleanly.
 const small=path.join(dir,'small.txt');
 fs.writeFileSync(small,'12345678');
 assert.throws(()=>files.read(small,4),/文件类型或大小不支持/);
 assert.equal(files.read(small,8).toString('utf8'),'12345678');
});
