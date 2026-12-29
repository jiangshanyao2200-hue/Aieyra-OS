'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const ownership=require('../../../Contracts/storage/ownership.cjs');
const profile=require('../../../Contracts/storage/profile.cjs');
const migration=require('../../../Contracts/storage/migration.cjs');
const origins=require('../../../Contracts/storage/origins.cjs');

test('Stage 107: ownership.checkPath rejects UNC, device, NUL and raw dot-dot segments',()=>{
 for(const bad of [
  '\\\\evil.host\\share\\cfg',
  '//evil.host/share/cfg',
  '\\\\.\\PhysicalDrive0',
  '\\\\?\\C:\\Windows',
  '/\\evil\\share',
  '\\/evil/share',
  path.join(os.tmpdir(),'sub')+'/../real',
  path.join(os.tmpdir(),'bad\0file'),
  '',
 ]){
  assert.throws(()=>ownership.checkPath(bad),/not allowed|Invalid/);
 }
 const clean=path.join(os.tmpdir(),'aieyra-stage107-nonexistent-check');
 assert.doesNotThrow(()=>ownership.checkPath(clean));
});

test('Stage 107: profile/migration/origins read valid metadata via O_NOFOLLOW + bigint + chunked read',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'storage-stage107-'));
 try{
  const id='0123456789abcdef0123456789abcdef';
  fs.writeFileSync(path.join(dir,'.aieyra-userdata.json'),JSON.stringify({
   schema:'aieyra.user-data/1',id,state:'ready',config:'Config/config.json'
  }));
  const m=profile.readMarker(dir);
  assert.equal(m.id,id);

  fs.writeFileSync(path.join(dir,'.aieyra-origins.json'),JSON.stringify({
   schema:1,profile_id:id,mappings:[]
  }));
  const o=origins.read(dir,id);
  assert.deepEqual(o.mappings,[]);
  assert.equal(migration.receivedProfile(dir,id),false);
 }finally{
  fs.rmSync(dir,{recursive:true,force:true});
 }
});
