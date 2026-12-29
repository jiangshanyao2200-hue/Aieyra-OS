'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {createOfficialLibrary}=require('../../../Theme/runtime/official-library.cjs');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const bytes=n=>Buffer.from('89504e470d0a1a0a'+n.toString(16).padStart(4,'0'),'hex');
const catalog=n=>Array.from({length:n},(_,i)=>{
 const id='official.wall-'+i;
 return {id,title:id,digest:digest(id),category:'background',orientation:'landscape',width:1920,height:1080,
  official:true,author:{name:'Test'},status:'approved',likes:0,artifact:{sha256:digest(bytes(i)),size:bytes(i).length,name:id+'.png'}};
});
function fixture(t,rows,{directory,random=()=>0,removed}={}){
 let pages=0;
 const client={themeOrigin:'https://catalog.invalid',status:()=>({signedIn:true,user:{id:'test'}}),
  async themeRequest(p){
   if(p.action==='list'){pages++;const start=Number(p.cursor||0);return {items:rows.slice(start,start+24),nextCursor:rows.length>start+24?String(start+24):null};}
   const item=rows.find(r=>r.id===p.id);
   if(removed?.(p.id)||!item)throw Object.assign(Error('withdrawn'),{status:404});
   return {item};
  },
  async themeMedia({digest:sha}){
   const data=Array.from({length:64},(_,i)=>bytes(i)).find(b=>digest(b)===sha);
   return {response:new Response(data),assertCurrent(){}};
  }};
 const library=createOfficialLibrary({directory,client,profile:{read:()=>({})},decode:()=> 'data:image/png;base64,QQ==',random});
 t.after(()=>library.close());
 return {library,pages:()=>pages,pick:async(exclude_id)=>(await library.call({action:'prepare',target:'background',mode:'random',exclude_id})).item.id};
}
test('rapid clicks reserve separate pictures, skip duplicate files and share pagination',async t=>{
 const rows=catalog(40);rows.push({...rows[0],id:'another.same'});
 const f=fixture(t,rows),picks=await Promise.all(Array.from({length:40},()=>f.pick()));
 assert.equal(new Set(picks).size,40);assert.equal(f.pages(),2);
 assert.notEqual(await f.pick('another.same'),rows[0].id);
});
test('round and 12-picture cooldown survive restart, even with a repeated RNG value',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'os-random-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const rows=catalog(40),picks=[];
 let f=fixture(t,rows,{directory:dir,random:()=>0.99999});
 for(let i=0;i<80;i++){
  if(i===17||i===40){f.library.close();f=fixture(t,rows,{directory:dir});}
  const id=await f.pick(picks.at(-1));assert.ok(!picks.slice(-12).includes(id));picks.push(id);
 }
 assert.equal(new Set(picks.slice(0,40)).size,40);assert.equal(new Set(picks.slice(40)).size,40);
});
test('bounded like weights give popular pictures earlier slots and all entries a full round',async t=>{
 const rows=catalog(10);rows[0].likes=1e6;
 let hot=0;
 for(let trial=0;trial<100;trial++){
  const f=fixture(t,rows,{random:()=>(trial+.5)/100});
  const first=await f.pick();if(first===rows[0].id)hot++;
  if(!trial){const all=new Set([first]);for(let i=0;i<9;i++)all.add(await f.pick());assert.equal(all.size,10);}
 }
 assert.equal(hot,36);
 rows[0].likes=0;rows[0].liked=true;
 assert.equal(await fixture(t,rows,{random:()=>.15}).pick(),rows[0].id);
});
test('tiny pools keep moving and a stale selection refreshes at most once',async t=>{
 const small=fixture(t,catalog(2));const a=await small.pick(),b=await small.pick(a);
 assert.notEqual(a,b);assert.equal(await small.pick(b),a);
 assert.equal(await fixture(t,catalog(1)).pick(a),a);
 const rows=catalog(3),f=fixture(t,rows,{removed:id=>{if(id!==a)return false;rows.shift();return true;}});
 assert.notEqual(await f.pick(),a);assert.equal(f.pages(),2);
 const empty=fixture(t,catalog(2),{removed:()=>true});
 await assert.rejects(empty.pick(),/withdrawn/);assert.equal(empty.pages(),2);
});

test('official-library rejects symlinked/junctioned cache directory before mkdir creates subdirectories',async t=>{
 const outer=fs.mkdtempSync(path.join(os.tmpdir(),'os-lib-outer-'));
 const target=fs.mkdtempSync(path.join(os.tmpdir(),'os-lib-target-'));
 t.after(()=>{fs.rmSync(outer,{recursive:true,force:true});fs.rmSync(target,{recursive:true,force:true});});
 const linked=path.join(outer,'cache-link');
 fs.symlinkSync(target,linked,process.platform==='win32'?'junction':'dir');
 const rows=catalog(2);
 const f=fixture(t,rows,{directory:path.join(linked,'nested')});
 await assert.rejects(f.pick(),/不能经过链接/);
 assert.deepEqual(fs.readdirSync(target),[],'must not mkdir public-* or nested directories inside symlink/junction target');
});

