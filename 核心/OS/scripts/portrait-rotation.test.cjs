'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createOfficialLibrary}=require('../Theme/runtime/official-library.cjs');
const {selection}=require('../Theme/runtime/media-preferences.cjs');
const files=require('../Theme/official/default/library/media.json').items.filter(item=>item.category==='avatar');
const programs=['executor','workstation','workspace','browser','center','settings','link'];
function fixture(seed,failList=false){
 let time=1000,serial=0,manual='',updated=0,lists=0,external=0;
 let value={version:'missing',mediaRotation:Object.fromEntries(['avatar','eyraAvatar','cotaAvatar','vayaAvatar','background'].map(id=>[id,selection({mode:'random'})]))};
 const rows=programs.map((program,i)=>({id:'fixture-'+i,program,avatar_revision:1,avatar_rotation:selection({mode:'random',nextAt:time+9e5,id:files[i].id,digest:files[i].sha256})}));
 function update(p,v){
  assert.equal(v,value.version);
  return structuredClone(value={...value,...p,version:String(++serial)});
 }
 function picks(){
  return [value.mediaRotation.avatar.id,value.mediaRotation.eyraAvatar.id,...rows.map(row=>row.avatar_rotation.id)];
 }
 const library=createOfficialLibrary({
  client:{status:()=>({signedIn:false}),themeRequest:()=>{external++;throw Error('offline fixture');}},
  profile:{read:()=>structuredClone(value),update},now:()=>time,
  random:()=>((seed=seed*16807%2147483647)/2147483647),
  decode:async bytes=>'data:image/png;base64,'+bytes.subarray(0,32).toString('base64'),
  contactMedia:{
   list:async()=>{lists++;if(failList)throw Error('unavailable');return structuredClone(rows);},
   async update(id,p){
    const row=rows.find(r=>r.id===id);
    if(p.avatar&&manual===id){
     row.avatar='user-choice';row.avatar_revision++;row.avatar_rotation=selection({mode:'custom'});manual='';
    }
    if(row.avatar_revision!==p.avatar_expected_revision)return {ok:false};
    row.avatar_revision++;row.avatar_rotation=p.avatar_rotation;
    if(p.avatar){row.avatar=p.avatar;updated++;}
    return {ok:true,contact:structuredClone(row)};
   }
  }
 });
 return {library,rows,picks,choose(id){manual=id;},async next(){time+=900001;await library.tick();},
  read(){return {lists,external,updated};}};
}
test('seven pre-existing program contacts, two primary profile images and a shared rotation',async()=>{
 for(const seed of [7,32255,531921]){
  const f=fixture(seed);
  try{
   await f.library.initialize();
   assert.equal(new Set(f.picks()).size,9);
   const initial=f.picks();
   await f.library.initialize();
   assert.deepEqual(f.picks(),initial);
   for(let i=0;i<12;i++){
    const prior=f.picks();
    await f.next();
    assert.equal(new Set(f.picks()).size,9,'duplicate in turn '+i);
    assert(f.picks().every((id,k)=>id!==prior[k]),'automatic assignment stuck');
   }
   assert.deepEqual(f.read(),{lists:13,external:0,updated:84});
  }finally{f.library.close();}
 }
});
test('a handpicked image wins even after an automatic rotation was reserved',async()=>{
 const f=fixture(485);
 try{
  await f.library.initialize();
  f.choose(f.rows[1].id);
  await f.next();await f.next();
  assert.equal(f.rows[1].avatar,'user-choice');
  assert.equal(f.rows[1].avatar_rotation.mode,'custom');
  assert.equal(f.read().external,0);
 }finally{f.library.close();}
});
test('temporary loss of contact catalogue does not block first launch',async()=>{
 const f=fixture(4,true);
 try{
  await f.library.initialize();
  assert(f.picks()[0]&&f.picks()[1]&&f.picks()[0]!==f.picks()[1]);
  assert.equal(f.read().external,0);
 }finally{f.library.close();}
});
