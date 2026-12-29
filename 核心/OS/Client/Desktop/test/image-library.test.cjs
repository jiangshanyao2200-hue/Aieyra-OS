'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const fsp=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {createImageLibrary,bounded}=require('../host/image-library.cjs');

const PNG_1X1=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');

function setup(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-imglib-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const config=path.join(root,'config.json');
 fs.writeFileSync(config,'{}');
 const lib=createImageLibrary(config,{decode:data=>({width:1,height:1,data,mime:'image/png'})});
 return {root,config,lib};
}

test('image-library rejects malformed null/corrupt library.json with domain error instead of TypeError',async t=>{
 const {config,lib}=setup(t);
 const galleryRoot=path.resolve(require('../src/paths.cjs').privatePath(config,'gallery'));
 fs.mkdirSync(galleryRoot,{recursive:true});
 const stateFile=path.join(galleryRoot,'library.json');
 for(const raw of ['null','[]','{"version":1,"items":[],"hidden":[]}','{broken']){
  fs.writeFileSync(stateFile,raw);
  await assert.rejects(()=>lib.list(),err=>{
   assert(!(err instanceof TypeError),`expected domain error for ${raw}, got TypeError: ${err.message}`);
   assert.match(err.message,/相册索引格式异常/);
   return true;
  });
 }
});

test('image-library importFiles publishes assets atomically via temp+link, survives duplicate import, and saves with transient lock retry + CAS',async t=>{
 const {root,config,lib}=setup(t);
 const src=path.join(root,'pic.png');
 fs.writeFileSync(src,PNG_1X1);
 const digest=sha(PNG_1X1);
 const entry={kind:'image',asset:src,sha256:digest,mime:'image/png',name:'pic.png'};

 const added1=await lib.importFiles([entry]);
 assert.deepEqual(added1,[digest]);
 const galleryRoot=path.resolve(require('../src/paths.cjs').privatePath(config,'gallery'));
 const assetsDir=path.join(galleryRoot,'assets');
 assert.equal(fs.readdirSync(assetsDir).filter(n=>n.endsWith('.tmp')).length,0,'no .tmp residue after import');

 // Duplicate import succeeds cleanly when existing asset matches sha256.
 const added2=await lib.importFiles([entry]);
 assert.deepEqual(added2,[digest]);
 const prev=await lib.preview(digest);
 assert.equal(prev.ok,true);
 assert.match(prev.data,/^data:image\/png;base64,/);

 // Transient EBUSY on rename recovers cleanly during createFolder().
 const stateFile=path.join(galleryRoot,'library.json');
 const origRename=fsp.rename;
 let attempts=0;
 fsp.rename=async function(from,to){
  if(to===stateFile&&++attempts===1)throw Object.assign(Error('busy'),{code:'EBUSY'});
  return origRename.call(this,from,to);
 };
 t.after(()=>{fsp.rename=origRename;});
 const folder=await lib.createFolder('旅行');
 assert.equal(folder.ok,true);
 assert.equal(attempts,2);

 // Concurrent external edit during rename retry aborts with CAS conflict instead of overwriting.
 let casCalls=0;
 const external=JSON.stringify({version:1,items:[],hidden:{},folders:[{id:'ext',name:'外部'}],placed:{}});
 fsp.rename=async function(from,to){
  if(to===stateFile&&++casCalls===1){
   fs.writeFileSync(stateFile,external);
   throw Object.assign(Error('busy'),{code:'EBUSY'});
  }
  return origRename.call(this,from,to);
 };
 await assert.rejects(()=>lib.createFolder('覆盖'),/别处更新/);
 assert.equal(fs.readFileSync(stateFile,'utf8'),external);
});

test('bounded rejects directory and non-regular files cleanly',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-imglib-dir-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 await assert.rejects(()=>bounded(dir),/不可读/);
});
