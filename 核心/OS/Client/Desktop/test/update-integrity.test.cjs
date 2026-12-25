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
