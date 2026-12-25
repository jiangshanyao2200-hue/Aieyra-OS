'use strict';
// Motion is optional. Only the host chooses assets, using the committed wallpaper.
// The renderer receives a verified byte buffer, never a remote URL or a local path.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {DIGEST}=require('./media-preferences.cjs');
const MiB=1024*1024,MIN=60000,HOUR=60*MIN,clipName=/^[a-f0-9]{64}\.mp4$/;
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const defer=retry=>({ok:true,retry:Math.max(10000,retry)});
function selection(profile){
 const s=profile?.mediaRotation?.background;
 if(!profile?.background||!['theme','random'].includes(s?.mode)||!/^official\.bg-[\da-z-]{1,60}$/.test(s.id)||!DIGEST.test(s.digest))return '';
 return s.id+'/'+s.digest;
}
const validFile=c=>typeof c?.sha==='string'&&DIGEST.test(c.sha)&&
 Number.isSafeInteger(c.size)&&c.size>=1024&&c.size<=8*MiB&&
 Number.isInteger(c.crop)&&c.crop>=0&&c.crop<=90;
const film=(c,fps)=>validFile(c)&&c.width===1280&&c.height===720&&c.fps===fps&&c.frames===fps*10;
const slot=c=>c.slot||c.sha;
function validateSet(raw,key){
 if(raw?.id+'/'+raw?.digest!==key||!DIGEST.test(raw.source)||!Array.isArray(raw.clips)||raw.clips.length>16)throw Error('壁纸版本已更改');
 const seen=new Set();
 const clips=raw.clips.map(c=>{
  if(!film(c,24)||seen.has(c.sha))throw Error('动态壁纸格式不受支持');
  seen.add(c.sha);
  return {sha:c.sha,size:c.size,crop:c.crop,fps:24,preferred:c.preferred===true};
 });
 // Alternate encodings never add a rotation slot or invalidate a good native cut.
 for(const c of clips){
  const alt=raw.smooth?.[c.sha];
  if(!film(alt,48)||seen.has(alt.sha)||alt.size*10>c.size*11)continue;
  seen.add(alt.sha);
  c.smooth={sha:alt.sha,size:alt.size,crop:alt.crop,fps:48,preferred:c.preferred,slot:c.sha};
 }
 return clips;
}
function verify(bytes,clip){
 return Buffer.isBuffer(bytes)&&bytes.length===clip.size&&bytes.toString('ascii',4,8)==='ftyp'&&sha(bytes)===clip.sha;
}
function cache(root){
 const dir=path.join(root,'motion-v1');
 async function ensure(){
  await fs.mkdir(dir,{recursive:true,mode:0o700});
  const stat=await fs.lstat(dir);
  if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('缓存目录不可用');
 }
 async function atomic(name,bytes){
  await ensure();
  const file=path.join(dir,name),temp=file+'.'+crypto.randomUUID()+'.tmp';
  try{await fs.writeFile(temp,bytes,{mode:0o600,flag:'wx'});await fs.rename(temp,file);}
  finally{await fs.unlink(temp).catch(()=>{});}
 }
 async function trim(){
  const items=[];
  for(const name of await fs.readdir(dir)){
   if(!clipName.test(name))continue;
   const file=path.join(dir,name),stat=await fs.lstat(file);
   if(stat.isFile()&&!stat.isSymbolicLink())items.push({file,size:stat.size,time:stat.mtimeMs});
  }
  let size=0;
  for(const [i,row] of items.sort((a,b)=>b.time-a.time).entries()){
   size+=row.size;
   if(i>=24||size>64*MiB)await fs.unlink(row.file).catch(()=>{});
  }
 }
 return {
  async read(clip){
   try{
    await ensure();
    const file=path.join(dir,clip.sha+'.mp4'),stat=await fs.lstat(file);
    if(!stat.isFile()||stat.isSymbolicLink()||stat.size!==clip.size)return null;
    const data=await fs.readFile(file);if(!verify(data,clip))return null;
    const stamp=new Date();await fs.utimes(file,stamp,stamp).catch(()=>{});return data;
   }catch{return null;}
  },
  async save(clip,data){await atomic(clip.sha+'.mp4',data);await trim();},
  // A small bounded index binds a verified, cached MP4 to an exact official revision.
  // It never stores account details, tokens, URLs or a renderer-supplied path.
  async recent(){
   try{
    await ensure();
    const file=path.join(dir,'recent.json'),stat=await fs.lstat(file);
    if(!stat.isFile()||stat.isSymbolicLink()||stat.size>16384)return [];
    const raw=JSON.parse(await fs.readFile(file,'utf8'));
    return Array.isArray(raw)?raw.slice(0,24):[];
   }catch{return [];}
  },
  async remember(key,{smooth,...clip},at,single){
   const previous=await this.recent();
   await atomic('recent.json',JSON.stringify([{key,clip,at,single},...previous.filter(e=>e?.clip?.sha!==clip.sha)].slice(0,24)));
  },
  async history(){
   try{
    await ensure();
    const file=path.join(dir,'transfers.json'),s=await fs.lstat(file);
    if(!s.isFile()||s.isSymbolicLink()||s.size>512)return [];
    const rows=JSON.parse(await fs.readFile(file,'utf8'));
    // Old ledgers kept timestamps only. Charge the maximum for their remaining hour.
    return rows.map(r=>Number.isSafeInteger(r)?{at:r,size:8*MiB}:r)
     .filter(r=>Number.isSafeInteger(r?.at)&&Number.isSafeInteger(r.size)&&r.size>=1024&&r.size<=8*MiB)
     .sort((a,b)=>a.at-b.at).slice(-6);
   }catch{return [];}
  },
  record:times=>atomic('transfers.json',JSON.stringify(times))
 };
}
function createWallpaperMotion({client,profile,directory,active=()=>true,now=Date.now,random=Math.random}){
 const disk=cache(directory),sets=new Map(),rounds=new Map();
 let current=null,closed=false,receipt=null,failures=0,nextNetwork=0,probes=0,attempts;
 const remember=(map,key,value)=>{map.delete(key);map.set(key,value);while(map.size>192)map.delete(map.keys().next().value);};
 function chosen(key,clips){
  const round=rounds.get(key)||{last:'',played:[]};
  const preferred=clips.filter(c=>c.preferred);
  if(preferred.length&&preferred.length<clips.length){
   const repeat=preferred.some(c=>slot(c)===round.last);
   const pool=repeat&&random()<.25?clips.filter(c=>!c.preferred):preferred;
   const fresh=pool.filter(c=>slot(c)!==round.last);
   const candidates=fresh.length?fresh:pool;
   return candidates[Math.floor(random()*candidates.length)];
  }
  let choices=clips.filter(c=>!round.played.includes(slot(c)));
  if(!choices.length){round.played=[];choices=clips;}
  if(choices.length>1)choices=choices.filter(c=>slot(c)!==round.last);
  return choices[Math.floor(random()*choices.length)];
 }
 function cancel(){current?.abort();receipt=null;}
 async function call(p){
  if(p.action==='motion_cancel'){cancel();return {ok:true};}
  if(p.action==='motion_started'){
   if(receipt&&receipt.token===p.token&&receipt.key===selection(profile.read())){
    const {key,clip}=receipt,prior=rounds.get(key)?.played||[];
    remember(rounds,key,{last:slot(clip),played:[...prior,slot(clip)].slice(-16)});receipt=null;
   }
   return {ok:true};
  }
  if(closed||current||!active()||!client.status()?.signedIn)return defer(MIN);
  const key=selection(profile.read());
  if(!key||key!==p.key)return defer(MIN);
  const id=key.split('/')[0],controller=new AbortController(),signal=controller.signal;
  current=controller;receipt=null;
  const valid=()=>!closed&&!signal.aborted&&active()&&selection(profile.read())===key&&client.status()?.signedIn;
  let set=sets.get(key),downloading;
  const candidates=c=>p.smooth===true&&c.smooth?[c.smooth,c]:[c];
  function deliver(clip,bytes){
   if(!valid())return defer(MIN);
   receipt={key,clip,token:crypto.randomUUID()};
   return {ok:true,key,token:receipt.token,crop:clip.crop,fps:clip.fps??24,bytes:new Uint8Array(bytes)};
  }
  async function saved(maxAge){
   const at=now();
   return (await disk.recent()).filter(x=>x?.key===key&&Number.isSafeInteger(x.at)&&x.at<=at&&x.at>at-maxAge&&
    validFile(x.clip)&&(x.clip.fps===undefined||x.clip.fps===24||
     (p.smooth===true&&x.clip.fps===48&&typeof x.clip.slot==='string'&&DIGEST.test(x.clip.slot))))
    .map(({clip:{smooth,...clip},single})=>({clip,single}));
  }
  async function local(c){
   for(const file of candidates(c)){
    if(!valid())break;
    const bytes=await disk.read(file);
    if(bytes)return deliver(file,bytes);
   }
  }
  async function fallback(retry){
   if(!valid())return defer(retry);
   const clips=set&&set.until>now()?set.clips:(await saved(7*24*HOUR)).map(x=>x.clip);
   if(!clips.length)return defer(retry);
   const first=chosen(key,clips);
   for(const candidate of [first,...clips.filter(c=>c!==first)]){
    if(!valid())break;
    const payload=await local(candidate);
    if(payload)return payload;
   }
   return defer(retry);
  }
  try{
   if(p.cacheOnly===true)return await fallback(30000);
   if(!set||set.until<=now()){
    // A recently validated single-slot wallpaper has no other cuts to discover.
    // Never extend its expiry just because it was replayed.
    if(!set){
     const entry=(await saved(6*HOUR)).find(x=>x.single===true);
     if(entry){
      const hit=await local(entry.clip);
      if(hit)return hit;
     }
    }
    if(!valid())return defer(MIN);
    const delay=Math.max(nextNetwork,probes)-now();if(delay>0)return await fallback(delay);
    probes=now()+15000;
    const clips=validateSet(await client.themeRequest({action:'motion',id,signal}),key);
    if(!valid())return defer(MIN);
    set={clips,until:now()+(clips.length?6:2)*HOUR};remember(sets,key,set);
   }
   if(!set.clips.length)return defer(set.until-now());
   const cut=chosen(key,set.clips);
   // Reuse either suitable encoding. Never fetch an upgrade for a cache hit.
   const hit=await local(cut);
   if(hit)return hit;
   attempts??=await disk.history();
   const at=now();
   attempts=attempts.filter(r=>r.at>at-HOUR&&r.at<=at);
   const remaining=24*MiB-attempts.reduce((sum,r)=>sum+r.size,0);
   const clip=candidates(cut).find(c=>c.size<=remaining);
   const wait=Math.max(nextNetwork,(attempts.at(-1)?.at??-Infinity)+90000,
    attempts.length>=6||!clip?attempts[0].at+HOUR:0)-at;
   if(wait>0)return await fallback(wait+Math.floor(random()*12000));
   if(!valid())return defer(MIN);
   // Reserve before issuing the request, including aborted or failed transfers.
   attempts.push({at,size:clip.size});
   await disk.record(attempts).catch(()=>{});
   if(!valid())return defer(MIN);
   if(clip.fps===48)downloading=cut;
   const bytes=await client.themeRequest({action:'motion',id,clip,signal});
   if(!valid())return defer(MIN);
   if(!verify(bytes,clip))throw Error('动态壁纸校验失败');
   await disk.save(clip,bytes).then(()=>disk.remember(key,clip,at,set.clips.length===1)).catch(()=>{});
   failures=0;
   return deliver(clip,bytes);
  }catch(e){
   if(signal.aborted||closed)return defer(MIN);
   if(downloading&&e.status!==429&&e.status!==503&&e.status!==409){
    delete downloading.smooth;
    if(e.status===404)return await fallback(90000);
   }
   if(e.status===404||e.status===409){sets.delete(key);return defer(MIN);}
   const wait=Math.max(Math.min(HOUR,e.retryAfterMs||0),Math.min(30*MIN,MIN*2**Math.min(5,failures++)))+Math.floor(random()*30000);
   nextNetwork=now()+wait;return await fallback(wait);
  }finally{if(current===controller)current=null;}
 }
 const off=client.subscribe?.(()=>{cancel();sets.clear();rounds.clear();});
 return {call,close(){closed=true;cancel();off?.();sets.clear();rounds.clear();}};
}
module.exports={createWallpaperMotion,selection,validateSet};
