'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');

test('a module export preserves manifest bytes and refuses stale payloads',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-check-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {exportPackage}=require('../../../SDK/tools/package.cjs');
 const source=path.join(dir,'source'),dest=path.join(dir,'copy');
 const data='test';
 const file='sample.txt';
 const sha256=require('node:crypto').createHash('sha256').update(data).digest('hex');
 const bytes=JSON.stringify({schema:'aieyra.mod/1',id:'example.demo',version:'1.0.0',files:{[file]:{size:4,sha256}}});
 fs.mkdirSync(source);
 fs.writeFileSync(path.join(source,'manifest.json'),bytes);
 fs.writeFileSync(path.join(source,file),data);
 assert.equal(exportPackage(source,dest).files,1);
 assert.equal(fs.readFileSync(path.join(dest,'manifest.json'),'utf8'),bytes);
 assert.equal(fs.readFileSync(path.join(dest,file),'utf8'),data);
 fs.writeFileSync(path.join(source,file),'diff');
 assert.throws(()=>exportPackage(source,path.join(dir,'next')),/changed/);
 assert.equal(fs.existsSync(path.join(dir,'next')),false);
});
