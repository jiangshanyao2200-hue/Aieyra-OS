'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const storage=require('../../../Contracts/storage/profile.cjs');
const {directory}=require('../../../Contracts/storage/ownership.cjs');

function temporary(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'profile-owner-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 return root;
}

test('Cold profile resolution and owner creation refuse redirected ancestors without writing through them',t=>{
 for(const branch of ['Config','Data',directory]){
  const root=temporary(t),outside=temporary(t),config=path.join(root,'Config','config.json');
  const link=branch===directory?path.join(root,'Data',directory):path.join(root,branch);
  fs.mkdirSync(path.dirname(link),{recursive:true});
  fs.symlinkSync(outside,link,process.platform==='win32'?'junction':'dir');
  if(branch!==directory){
   assert.throws(()=>storage.resolve(config),/redirected/);
   assert.throws(()=>storage.bind(config),/redirected/);
  }else assert.equal(storage.bind(config).root,path.join(root,'Data'));
  assert.throws(()=>storage.enter(config),/redirected/);
  assert.deepEqual(fs.readdirSync(outside),[]);
 }
});
test('A clean legacy path still claims a single owner and releases it on last close',t=>{
 const root=temporary(t),config=path.join(root,'中文 资料','Config','config.json');
 const owners=path.join(root,'中文 资料','Data',directory);
 assert.equal(storage.resolve(config),config);
 const a=storage.enter(config),b=storage.enter(config);
 assert.equal(fs.readdirSync(owners).length,1);
 a();a();assert.equal(fs.readdirSync(owners).length,1);
 b();assert.deepEqual(fs.readdirSync(owners),[]);
});
