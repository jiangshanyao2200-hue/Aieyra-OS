'use strict';
// Only user-saved declarations survive a task. No rows, results, permissions,
// pending previews or approval state are stored. The host already owns the
// exclusive browser storage lease, so synchronous atomic edits are serialized.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {compile}=require('./browser-plugins.cjs');
const fail=reason=>{throw Error('navi_library: '+reason);};
function createLibrary(storage,atomicWriteJson){
 function forSite(profile,origin){
  if(!/^navi-[0-9a-f]{24}$/.test(profile)||!/^https?:\/\//.test(origin)||new URL(origin).origin!==origin)fail('invalid_scope');
  const key=createHash('sha256').update(JSON.stringify([profile,origin])).digest('hex');
  const file=path.join(storage,'navi-plugins-'+key+'.json');
  function read(){
   let info;
   try{info=fs.lstatSync(file);}catch(e){if(e.code==='ENOENT')return [];fail('unreadable');}
   if(!info.isFile()||info.isSymbolicLink()||info.size>384*1024)fail('invalid_store');
   let data;
   try{data=JSON.parse(fs.readFileSync(file,'utf8'));}catch{fail('unreadable');}
   if(data?.version!==1||!Array.isArray(data.items)||data.items.length>12)fail('invalid_store');
   const keys=new Set();
   return data.items.map(item=>{
    const v=compile(item?.source,origin),key=v.code.id+'@'+v.code.version;
    if(v.digest!==item.digest||keys.has(key))fail('invalid_digest');
    keys.add(key);return v;
   });
  }
  const write=items=>atomicWriteJson(file,{version:1,items:items.map(({source,digest})=>({source,digest}))});
  const describe=({code,digest})=>({id:code.id,version:code.version,table:code.table,digest});
  function save(source,digest){
   const v=compile(source,origin),items=read();
   if(v.digest!==digest)fail('stale_digest');
   if(items.some(i=>i.digest===digest))return describe(v);
   if(items.some(i=>i.code.id===v.code.id&&i.code.version===v.code.version))fail('version_conflict');
   if(items.length>=12)fail('remove_a_version_first');
   write([v,...items]);return describe(v);
  }
  function load(digest){
   const v=read().find(i=>i.digest===digest);if(!v)fail('not_saved');
   return v.source;
  }
  function remove(digest){
   const items=read(),next=items.filter(i=>i.digest!==digest);
   if(items.length===next.length)fail('not_saved');
   write(next);
  }
  return {list:()=>read().map(describe),load,save,remove};
 }
 return {forSite};
}
module.exports={createLibrary};
