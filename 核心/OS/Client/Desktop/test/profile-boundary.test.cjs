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

test('JS origins and migration reject empty config, POSIX backslash traversal, trailing-slash drift, and broken unified profiles',t=>{
 const origins=require('../../../Contracts/storage/origins.cjs');
 for(const bad of ['', '   ', null, undefined]){
  assert.throws(()=>storage.resolve(bad),/required/i);
 }
 const root=temporary(t),id='0123456789abcdef0123456789abcdef';
 const cfgDir=path.join(root,'Config'),cfg=path.join(cfgDir,'config.json');
 fs.mkdirSync(cfgDir,{recursive:true});
 fs.writeFileSync(cfg,'{}');
 fs.writeFileSync(path.join(root,'.aieyra-userdata.json'),JSON.stringify({schema:'aieyra.user-data/1',id,state:'ready',config:'Config/config.json'}));
 fs.writeFileSync(path.join(root,'.aieyra-origins.json'),JSON.stringify({
  schema:1,profile_id:id,identity_config:'',
  mappings:[
   {from:'/old/data',to:'Assets',directory:true,windows:false},
   {from:'C:\\old\\trail\\',to:'Legacy',directory:true,windows:true},
   {from:'\\\\server\\share\\old',to:'Net',directory:true,windows:true}
  ]
 }));
 assert.equal(storage.resolve(cfg),cfg);
 const attack='/old/data/..\\..\\..\\Windows\\win.ini';
 assert.equal(storage.relocate(cfg,attack),attack,'POSIX backslash traversal must not escape root');
 assert.equal(storage.relocate(cfg,'/old/data/sub/ok.png'),path.join(root,'Assets','sub','ok.png'));
 assert.equal(storage.relocate(cfg,'c:\\old\\trail\\sub\\a.png'),path.join(root,'Legacy','sub','a.png'));
 assert.equal(storage.relocate(cfg,'\\\\SERVER\\Share\\Old\\sub\\b.png'),path.join(root,'Net','sub','b.png'));

 // Corrupt origins or deleted Config/config.json must fail resolve() just like Go ResolveConfig.
 fs.writeFileSync(path.join(root,'.aieyra-origins.json'),'{corrupt');
 assert.throws(()=>storage.resolve(cfg));
 fs.writeFileSync(path.join(root,'.aieyra-origins.json'),JSON.stringify({schema:1,profile_id:id,mappings:[{from:'/a',to:'Assets/',directory:true,windows:false}]}));
 assert.throws(()=>origins.read(root,id),/Invalid migration path mapping/);
 fs.unlinkSync(path.join(root,'.aieyra-origins.json'));
 fs.unlinkSync(cfg);
 assert.throws(()=>storage.resolve(cfg));
});
