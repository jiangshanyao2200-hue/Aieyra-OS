// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Theme/runtime/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; MEDIA_ROOT; BUILTIN_MEDIA; hash; MAX_IMAGE; CATALOGUE_TTL; clone; category; mediaDigest; describe; bytesOf; imageDecoder; publicCache; createOfficialLibrary
// Impact: python -B scripts/code-atlas.py show Theme/runtime/official-library.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Public catalogue, bounded image cache and profile-owned rotation. The desktop
// supplies transport and image decoding; this service cannot execute packages.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {TARGETS,mediaValue,mediaPatch,ID,DIGEST,interval,selection}=require('./media-preferences.cjs');
const {BUILTIN_THEMES}=require('./library-builtins.mjs');
// 内置背景与头像（随程序分发）：未登录时是主题页和随机轮换的唯一来源；登录后改用官方图库，
// 已选中的内置图仍按 ID 可读，个人自定义图片不受影响。
const MEDIA_ROOT=path.join(__dirname,'../official/default/library');
const BUILTIN_MEDIA=require('../official/default/library/media.json').items;
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const MAX_IMAGE=20*1024*1024,CACHE_BYTES=128*1024*1024,MINUTE=60000,MAX_CATALOGUE_PAGES=512;
const CATALOGUE_TTL=15*MINUTE,STALE_TTL=24*60*MINUTE,DISPLAY_TTL=30*24*60*MINUTE;
const clone=value=>structuredClone(value);
function category(target){if(!TARGETS.includes(target))throw Error('未知图像设置对象');return target==='background'?'background':'avatar';}
function mediaDigest(item,variant){
 const route=item[variant==='preview'?'preview':'image'];if(!route)return null;
 const prefix='/api/v1/themes/items/'+item.id+'/'+variant+'?v=';
 if(typeof route!=='string'||!route.startsWith(prefix)||!DIGEST.test(route.slice(prefix.length)))throw Error('主题图片引用无效');
 return route.slice(prefix.length);
}
function describe(row){
 if(!row||!ID.test(row.id||'')||!DIGEST.test(row.digest||'')||!['background','avatar'].includes(row.category)||!['approved','pending'].includes(row.status))throw Error('主题目录格式无效');
 if(row.category==='background'&&(row.orientation!=='landscape'||row.width!==1920||row.height!==1080)||row.category==='avatar'&&(row.width!==512||row.height!==512))throw Error('主题图片尺寸不兼容');
 if(typeof row.title!=='string'||row.title.length>120||typeof row.author?.name!=='string'||row.author.name.length>80||!DIGEST.test(row.artifact?.sha256||'')||!Number.isSafeInteger(row.artifact?.size)||row.artifact.size<1||row.artifact.size>MAX_IMAGE||!String(row.artifact.name).endsWith('.png'))throw Error('主题资源信息无效');
 const item={id:row.id,digest:row.digest,category:row.category,orientation:row.orientation,width:row.width,height:row.height,title:row.title,author:{name:row.author.name},official:row.official===true,status:row.status,likes:Number.isSafeInteger(row.likes)&&row.likes>=0?row.likes:0,liked:row.liked===true,preview:row.preview||null,image:row.image,artifact:{...row.artifact}};
 mediaDigest(item,'preview');mediaDigest(item,'image');return item;
}
async function bytesOf(response,max,assertCurrent=()=>{}){
 if(!response?.ok){await response?.body?.cancel?.().catch?.(()=>{});throw Error(response?.status===401?'请先登录 Aieyra 账号':'主题图片暂时不可用');}
 if(!response.body)throw Error('主题图片为空');
 const length=Number(response.headers?.get('content-length')||0);if(length>max){await response.body.cancel?.().catch?.(()=>{});throw Error('主题图片过大');}
 let size=0;const chunks=[];
 try{
  for await(const chunk of response.body){
   assertCurrent();
   const buf=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
   size+=buf.length;
   if(size>max)throw Error('主题图片过大');
   chunks.push(buf);
  }
  assertCurrent();
 }catch(error){
  await response.body.cancel?.().catch?.(()=>{});
  throw error;
 }
 if(!size)throw Error('主题图片为空');return Buffer.concat(chunks,size);
}
function readRegularBounded(file,maxBytes,requireSingleLink=true){
 const st=fs.lstatSync(file,{bigint:true});
 if(!st.isFile()||st.isSymbolicLink()||(requireSingleLink&&st.nlink!==1n)||st.size>BigInt(maxBytes))throw Error('invalid file');
 const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.dev!==st.dev||fst.ino!==st.ino||(requireSingleLink&&fst.nlink!==1n)||fst.size>BigInt(maxBytes))throw Error('invalid file');
  const chunks=[];let total=0;const buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,maxBytes+1-total),null);
   if(n<=0)break;
   total+=n;
   if(total>maxBytes)throw Error('invalid file');
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return Buffer.concat(chunks,total);
 }finally{fs.closeSync(fd);}
}
function assertSafeExistingDir(dir,message='主题缓存目录不能经过链接'){
 if(!dir)return;
 for(let part=path.resolve(dir);;part=path.dirname(part)){
  try{
   const s=fs.lstatSync(part,{bigint:true});
   if(s.isSymbolicLink()||!s.isDirectory())throw Error(message);
  }catch(error){if(error.code!=='ENOENT')throw error;}
  if(path.dirname(part)===part)break;
 }
}
function writeFileDurable(temp,data){
 const fd=fs.openSync(temp,'wx',0o600);
 try{fs.writeFileSync(fd,data);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
}
// Decode and re-encode every displayed image. No SVG, scripts or remote URLs
// reach profile fields; persisted source assets are verified original PNGs.
function backgroundJPEG(image,quality=89){
 // Only the private display copy is encoded. Preserve the existing profile cap
 // and never change the original PNG, its revision, or a thumbnail's budget.
 let data=image.toJPEG(quality);
 if(quality>82&&data.length>2000000)data=image.toJPEG(82);
 if(data.length>2000000)throw Error('背景图片过于复杂');
 return 'data:image/jpeg;base64,'+data.toString('base64');
}
const PNG_SIG=Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
function preDecodeImageDimensions(bytes){
 const data=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes||[]);
 if(data.length<10)return {width:0,height:0};
 if(data.length>=24&&data.subarray(0,8).equals(PNG_SIG)&&data.toString('ascii',12,16)==='IHDR'){
  return {width:data.readUInt32BE(16),height:data.readUInt32BE(20)};
 }
 if(data.length>=30&&data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP'){
  const chunk=data.toString('ascii',12,16);
  if(chunk==='VP8X'&&data.length>=30){
   return {width:1+(data[24]|(data[25]<<8)|(data[26]<<16)),height:1+(data[27]|(data[28]<<8)|(data[29]<<16))};
  }
  if(chunk==='VP8 '&&data.length>=30&&data[23]===0x9d&&data[24]===0x01&&data[25]===0x2a){
   return {width:data.readUInt16LE(26)&0x3fff,height:data.readUInt16LE(28)&0x3fff};
  }
  if(chunk==='VP8L'&&data.length>=25&&data[20]===0x2f){
   const bits=data.readUInt32LE(21);
   return {width:(bits&0x3fff)+1,height:((bits>>14)&0x3fff)+1};
  }
 }
 if(data[0]===0xff&&data[1]===0xd8){
  let off=2;
  while(off+4<=data.length){
   while(off<data.length&&data[off]!==0xff)off++;
   while(off<data.length&&data[off]===0xff)off++;
   if(off>=data.length)break;
   const marker=data[off++];
   if(marker===0xd9||marker===0xda)break;
   if((marker>=0xd0&&marker<=0xd7)||marker===0x01)continue;
   if(off+2>data.length)break;
   const segLen=data.readUInt16BE(off);
   if(segLen<2||off+segLen>data.length)break;
   const isSOF=marker>=0xc0&&marker<=0xcf&&marker!==0xc4&&marker!==0xc8&&marker!==0xcc;
   if(isSOF&&segLen>=7){
    return {height:data.readUInt16BE(off+3),width:data.readUInt16BE(off+5)};
   }
   off+=segLen;
  }
 }
 if(data.length>=26&&data[0]===0x42&&data[1]===0x4d){
  const dibSize=data.readUInt32LE(14);
  if(dibSize>=40){
   const w=data.readInt32LE(18),h=Math.abs(data.readInt32LE(22));
   if(w>0&&h>0)return {width:w,height:h};
  }
 }
 if((data.toString('ascii',0,6)==='GIF87a'||data.toString('ascii',0,6)==='GIF89a')&&data.length>=10){
  return {width:data.readUInt16LE(6),height:data.readUInt16LE(8)};
 }
 return {width:0,height:0};
}
function isSupportedNetworkRaster(bytes){
 const data=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes||[]);
 const isPng=data.length>=24&&data.subarray(0,8).equals(PNG_SIG);
 const isJpeg=data.length>=10&&data[0]===0xff&&data[1]===0xd8;
 const isWebp=data.length>=25&&data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP';
 if(!isPng&&!isJpeg&&!isWebp)return false;
 const pre=preDecodeImageDimensions(data);
 return pre.width>=1&&pre.height>=1&&pre.width<=16384&&pre.height<=16384&&pre.width*pre.height<=32000000;
}
function imageDecoder(nativeImage){return (bytes,{category:kind,preview=false,variant='file',width:expectedWidth,height:expectedHeight}={})=>{
 // Validate container header dimensions BEFORE Skia/libpng allocates pixel memory
 // to prevent multi-GB main-process OOM decompression bombs.
 const pre=preDecodeImageDimensions(bytes);
 if(pre.width>16384||pre.height>16384||pre.width*pre.height>32000000)throw Error('主题图片尺寸过大');
 if(variant==='file'&&pre.width>0&&pre.height>0&&(pre.width!==expectedWidth||pre.height!==expectedHeight))throw Error('主题图片实际尺寸与目录不一致');
 const source=nativeImage.createFromBuffer(bytes);if(source.isEmpty())throw Error('无法读取主题图片');
 const {width,height}=source.getSize();if(width<1||height<1||width>16384||height>16384||width*height>32000000)throw Error('主题图片尺寸过大');
 if(variant==='file'&&(width!==expectedWidth||height!==expectedHeight))throw Error('主题图片实际尺寸与目录不一致');
 if(kind==='avatar'){
  const size=Math.min(width,height),square=source.crop({x:Math.floor((width-size)/2),y:Math.floor((height-size)/2),width:size,height:size});
  const side=variant==='file'?160:preview?256:512,data=square.resize({width:side,height:side,quality:'best'}).toPNG();
  if(data.length>(variant==='file'?130000:1500000))throw Error('头像过于复杂');return 'data:image/png;base64,'+data.toString('base64');
 }
 const ratio=Math.min(1,(preview?480:1920)/Math.max(width,height));
 const image=ratio===1?source:source.resize({width:Math.max(1,Math.round(width*ratio)),height:Math.max(1,Math.round(height*ratio)),quality:'best'});
 return backgroundJPEG(image,preview?82:89);
};}

function ensureSafeDirSync(dir,message='主题缓存目录不能经过链接'){
 const resolved=path.resolve(dir);
 for(let part=resolved;;part=path.dirname(part)){
  try{
   const s=fs.lstatSync(part);
   if(s.isSymbolicLink()||!s.isDirectory())throw Error(message);
  }catch(error){if(error.code!=='ENOENT')throw error;}
  if(path.dirname(part)===part)break;
 }
 fs.mkdirSync(resolved,{recursive:true,mode:0o700});
 for(let part=resolved;;part=path.dirname(part)){
  const s=fs.lstatSync(part);
  if(s.isSymbolicLink()||!s.isDirectory())throw Error(message);
  if(path.dirname(part)===part)break;
 }
}
// Only public, already validated metadata and decoded display images enter this
// optional cache. The source comes from the native transport, never the renderer.
function publicCache(directory,source,now){
 let origin='';try{const url=new URL(source);if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password)origin=url.origin;}catch{}
 const root=directory&&origin?path.join(directory,'public-'+hash(origin).slice(0,24)):null;
 function safe(dir){for(let part=path.resolve(dir);;part=path.dirname(part)){const s=fs.lstatSync(part);if(!s.isDirectory()||s.isSymbolicLink())throw Error('主题缓存目录不能经过链接');if(path.dirname(part)===part)break;}}
 function read(name,max){
  if(!root)return null;
  try{safe(root);const file=path.join(root,name);const value=JSON.parse(readRegularBounded(file,max,true).toString('utf8'));if(!value||typeof value!=='object'||Array.isArray(value)||value.version!==1||value.source!==origin||!Number.isSafeInteger(value.savedAt)||value.savedAt>now()+MINUTE)return null;return value;}catch{return null;}
 }
 function trim(){
  if(!directory)return;
  try{
   safe(directory);const rows=[];
   const collect=(dir,name,kind)=>{try{const file=path.join(dir,name),s=fs.lstatSync(file);if(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1)rows.push({file,kind,size:s.size,time:s.mtimeMs});}catch{}};
   for(const name of fs.readdirSync(directory)){
    if(/^[a-f0-9]{64}\.png$/.test(name))collect(directory,name,'original');
    else if(/^public-[a-f0-9]{24}$/.test(name)){
     const dir=path.join(directory,name),s=fs.lstatSync(dir);if(!s.isDirectory()||s.isSymbolicLink())continue;
     for(const file of fs.readdirSync(dir))if(/^catalogue-[a-f0-9-]+\.json$/.test(file))collect(dir,file,'catalogue');else if(/^display-[a-f0-9]{64}-(avatar|background)-(image|preview)\.json$/.test(file))collect(dir,file,'display');
    }
   }
   const counts={original:0,display:0,catalogue:0},limits={original:64,display:96,catalogue:64};let total=0;
   for(const row of rows.sort((a,b)=>b.time-a.time))if(counts[row.kind]<limits[row.kind]&&total+row.size<=CACHE_BYTES){counts[row.kind]++;total+=row.size;}else try{fs.unlinkSync(row.file);}catch{}
  }catch{/* An optional cache cannot prevent public browsing. */}
 }
 function write(name,value){
  if(!root)return;let temp;
  try{ensureSafeDirSync(root);const file=path.join(root,name);temp=file+'.'+crypto.randomUUID()+'.tmp';writeFileDurable(temp,JSON.stringify({version:1,source:origin,savedAt:now(),...value}));fs.renameSync(temp,file);trim();}catch{}
  finally{if(temp)try{fs.unlinkSync(temp);}catch{}}
 }
 const catalogueName=(scope,group,cursor)=>'catalogue-'+scope.slice(0,16)+'-'+group.slice(0,16)+'-'+hash(cursor).slice(0,32)+'.json';
 return {
  trim,
  invalidate(scope,group){if(!root||!scope)return;try{safe(root);const prefix='catalogue-'+scope.slice(0,16)+'-'+(group?group.slice(0,16)+'-':'');for(const name of fs.readdirSync(root))if(name.startsWith(prefix)&&/^catalogue-[a-f0-9-]+\.json$/.test(name)){const file=path.join(root,name),s=fs.lstatSync(file);if(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1)fs.unlinkSync(file);}}catch{}},
  catalogue(scope,group,cursor){
   if(!scope)return null;
   const row=read(catalogueName(scope,group,cursor),128*1024);if(!row||row.scope!==scope||row.group!==group||row.cursor!==hash(cursor)||now()-row.savedAt>STALE_TTL)return null;
   try{if(!Array.isArray(row.items)||row.items.length>24||row.nextCursor!=null&&(typeof row.nextCursor!=='string'||row.nextCursor.length>512))return null;return {value:{ok:true,items:row.items.map(describe),nextCursor:row.nextCursor||null},expires:row.savedAt+CATALOGUE_TTL,savedAt:row.savedAt};}catch{return null;}
  },
  saveCatalogue(scope,group,cursor,value){if(scope)write(catalogueName(scope,group,cursor),{scope,group,cursor:hash(cursor),items:value.items.map(item=>({...item,artifact:{name:item.artifact.name,sha256:item.artifact.sha256,size:item.artifact.size}})),nextCursor:value.nextCursor});},
  display(digest,category,variant){const row=read('display-'+digest+'-'+category+'-'+variant+'.json',2800000+4096);if(!row||row.digest!==digest||row.category!==category||row.variant!==variant||now()-row.savedAt>DISPLAY_TTL||typeof row.src!=='string'||row.src.length>2800000||!/^data:image\/(png|jpeg);base64,/.test(row.src)||hash(row.src)!==row.checksum)return null;return row.src;},
  saveDisplay(digest,category,variant,src){write('display-'+digest+'-'+category+'-'+variant+'.json',{digest,category,variant,src,checksum:hash(src)});},
 };
}
function createOfficialLibrary({client,profile,contactMedia=null,directory,decode,now=Date.now,random=Math.random,setTimer=setTimeout,clearTimer=clearTimeout,active=()=>true,changed=()=>{}}){
 let closed=false,epoch=0,timer=null,ticking=false,clockStarted=false,contactDue=0,initializing=null;
 const lists=new Map(),records=new Map(),pictures=new Map(),pending=new Map(),pools=new Map(),rounds=new Map(),failures=new Map();
 const disk=publicCache(directory,client.themeOrigin,now),accountScope=()=>{const status=client.status();if(!status?.signedIn)return hash(JSON.stringify(['anonymous']));const id=status.user?.id;return typeof id==='string'&&id.trim()||Number.isSafeInteger(id)?hash(JSON.stringify(['account',String(id)])):null;};
 let catalogueRevision=0;
 let controller=new AbortController(),roundsLoaded=false,roundStorage=true;
 const alive=stamp=>{if(closed||stamp!==epoch)throw Error('主题请求已过期，请重新选择');};
 const once=(key,fn)=>{if(pending.has(key))return pending.get(key);const value=Promise.resolve().then(fn).finally(()=>{if(pending.get(key)===value)pending.delete(key);});pending.set(key,value);return value;};
 const trim=(map,max)=>{while(map.size>max)map.delete(map.keys().next().value);};
 const stopAccount=client.subscribe?.(()=>{epoch++;controller.abort();controller=new AbortController();lists.clear();records.clear();pools.clear();failures.clear();});
 const builtinRecords=new Map([
  ...BUILTIN_THEMES.map(item=>[item.id,{...item,digest:hash(JSON.stringify(item)),official:true,author:{name:'Aieyra OS'},status:'approved',local:true}]),
  ...BUILTIN_MEDIA.map(({file,sha256,size,...item})=>[item.id,{...item,digest:sha256,summary:'内置 · 未登录时可用',official:true,author:{name:'Aieyra OS'},status:'approved',bundled:true}]),
 ]);
 const bundledFiles=new Map(BUILTIN_MEDIA.map(item=>[item.id,item])),signedIn=()=>!!client.status()?.signedIn;
 const votesFile=directory&&path.join(directory,'builtin-likes.json');
 const roundsFile=directory&&path.join(directory,'random-rounds.json');
 function loadRounds(){
  if(roundsLoaded)return;roundsLoaded=true;if(!roundsFile)return;
  try{
   assertSafeExistingDir(directory,'invalid cache directory');
   const value=JSON.parse(readRegularBounded(roundsFile,4*1024*1024,true).toString('utf8'));if(!value||typeof value!=='object'||Array.isArray(value)||value.version!==1||!value.rounds||typeof value.rounds!=='object'||Array.isArray(value.rounds))throw Error('invalid rounds');
   const loaded=[];
   for(const kind of ['avatar','background'])if(value.rounds[kind]){
    const row=value.rounds[kind];if(!Array.isArray(row.remaining)||!Array.isArray(row.used)||row.remaining.length+row.used.length>MAX_CATALOGUE_PAGES*24||typeof row.last!=='string'||row.last&&!ID.test(row.last))throw Error('invalid rounds');
    const ids=[...row.remaining,...row.used];if(ids.some(id=>typeof id!=='string'||!ID.test(id))||new Set(ids).size!==ids.length)throw Error('invalid rounds');
    const recent=row.recent??(row.used.length?row.used.slice(-12):[row.last].filter(Boolean));
    if(!Array.isArray(recent)||recent.length>12||recent.some(id=>typeof id!=='string'||!ID.test(id)))throw Error('invalid history');
    loaded.push([kind,{remaining:row.remaining,used:new Set(row.used),last:row.last,recent}]);
   }
   for(const [kind,row]of loaded)rounds.set(kind,row);
  }catch(error){if(error.code!=='ENOENT')roundStorage=false;}
 }
 function saveRounds(){
  if(!roundsFile||!roundStorage)return;
  let temp;
  try{
   ensureSafeDirSync(directory,'invalid cache directory');
   temp=roundsFile+'.'+crypto.randomUUID()+'.tmp';
   const value={version:1,rounds:Object.fromEntries([...rounds].map(([kind,row])=>[kind,{remaining:row.remaining,used:[...row.used],last:row.last,recent:row.recent}]))};
   writeFileDurable(temp,JSON.stringify(value));fs.renameSync(temp,roundsFile);
  }catch{/* Randomness remains available if its optional cache cannot be written. */}
  finally{if(temp)try{fs.unlinkSync(temp);}catch{}}
 }
 function refreshRound(kind,items){
  loadRounds();
  // A second publication of the same PNG is one choice, including exclusions.
  const old=rounds.get(kind),aliases=new Map(),unique=new Map(),byId=new Map();
  for(const item of items){
   const key=item.artifact?.sha256||item.digest;
   if(!unique.has(key)){unique.set(key,item.id);byId.set(item.id,item);}
   aliases.set(item.id,unique.get(key));
  }
  const canonical=ids=>[...ids].map(id=>aliases.get(id)).filter(Boolean);
  const used=new Set(canonical(old?.used||[])),remaining=[...byId.keys()].filter(id=>!used.has(id));
  rounds.set(kind,{remaining,used,last:aliases.get(old?.last)||'',recent:canonical(old?.recent||[]),byId,aliases});
 }
 // Use catalogue IDs only. No borrowed image, private contact, or task data
 // lives in the shared reservation set. Explicit choices always bypass it.
 const programSelections=new Map();
 async function programRows(){
  if(!contactMedia?.list)return;
  const stamp=epoch;
  try{
   const result=await contactMedia.list();alive(stamp);
   const rows=Array.isArray(result)?result:result?.contacts;
   if(!Array.isArray(rows))return;
   programSelections.clear();
   for(const row of rows){
    const picked=row?.avatar_rotation?.id;
    if(row?.program&&typeof picked==='string'&&ID.test(picked))programSelections.set(row.program,picked);
   }
   return rows;
  }catch{/* Missing programme selections must never block the desktop. */}
 }
 function occupied(target,prefs){
  if(target==='background')return null;
  const used=new Set([prefs?.avatar?.id,prefs?.eyraAvatar?.id].filter(Boolean));
  if(target==='avatar'||target==='eyraAvatar')for(const id of programSelections.values())used.add(id);
  return used;
 }
 function draw(kind,prior,busy){
  const row=rounds.get(kind),all=[...row.byId.keys()],current=row.aliases.get(prior);
  if(!all.length)throw Error('暂时没有可用主题');
  const occupiedIds=new Set([...(busy||[])].map(id=>row.aliases.get(id)));
  // Exhaust unused, unoccupied pictures first. Only relax occupancy for a
  // catalogue too small to serve the visible roles. Never repeat by choice.
  let eligible=all.filter(id=>id!==current&&!occupiedIds.has(id));
  if(!eligible.length)eligible=all.filter(id=>id!==current);
  if(!eligible.length)eligible=all;
  let choices=eligible.filter(id=>!row.used.has(id));
  if(!choices.length){row.used.clear();row.remaining=all;choices=eligible;}
  // At a round boundary retain the last 12 across restarts. Small libraries
  // relax the oldest exclusion first, so even a two-image pool can progress.
  const cooldown=Math.min(12,all.length-1,Math.max(2,Math.floor(all.length/3)));
  const recent=cooldown?row.recent.slice(-cooldown):[];
  const fresh=choices.filter(id=>!recent.includes(id));
  if(fresh.length)choices=fresh;
  else choices=[recent.find(id=>choices.includes(id))];
  const votes=row.byId.get(choices[0]).bundled?new Set(builtinVotes()):null;
  let total=0;
  const stops=choices.map(id=>{
   const item=row.byId.get(id),liked=votes?votes.has(id):item.liked;
   total+=1+Math.min(4,Math.log2(1+(item.likes||0)))+(liked?1:0);
   return total;
  });
  const ticket=Math.max(0,Math.min(1-Number.EPSILON,Number(random())||0))*total;
  const id=choices[stops.findIndex(stop=>ticket<stop)]??choices.at(-1);
  row.used.add(id);row.remaining=row.remaining.filter(other=>other!==id);row.last=id;
  row.recent=[...row.recent.filter(other=>other!==id),id].slice(-12);
  return row.byId.get(id);
 }
 function builtinVotes(strict=false){
  if(!votesFile)return [];
  try{
   assertSafeExistingDir(directory,'invalid cache directory');
   const value=JSON.parse(readRegularBounded(votesFile,65536,true).toString('utf8'));
   if(!value||typeof value!=='object'||Array.isArray(value)||value.version!==1||!Array.isArray(value.liked)||value.liked.length>512||value.liked.some(id=>typeof id!=='string'||!ID.test(id)))throw Error('invalid votes');
   return value.liked;
  }catch(error){if(error.code==='ENOENT'||!strict)return [];throw Error('本机点赞记录暂不可用，原记录已保留');}
 }
 function builtinItem(id,expected,strictVotes=false){
  const item=builtinRecords.get(id);if(!item)return null;
  if(expected&&expected!==item.digest)throw Error('预览已更新，请重新载入');
  const liked=builtinVotes(strictVotes).includes(id);return {...item,liked,likes:liked?1:0};
 }
 function builtinList(p){
  if(!['recommended','hot','latest','pending'].includes(p.sort||'recommended')||typeof (p.q||'')!=='string'||(p.q||'').length>120||p.cursor)throw Error('主题筛选无效');
  const query=(p.q||'').trim().toLowerCase(),votes=new Set(builtinVotes(false));
  let items=[...builtinRecords.values()].filter(item=>item.category===p.category&&(item.title+' '+item.author.name).toLowerCase().includes(query)).map(item=>({...item,liked:votes.has(item.id),likes:votes.has(item.id)?1:0}));
  if(p.sort==='pending')items=[];
  else if(p.sort==='hot'||p.sort==='recommended')items.sort((a,b)=>b.likes-a.likes);
  else if(p.sort==='latest')items.reverse();
  return {ok:true,items,nextCursor:null};
 }
 function likeBuiltin(p){
  const item=builtinItem(p.id,p.digest,true);if(!item)return null;
  if(!DIGEST.test(p.digest||'')||typeof p.liked!=='boolean')throw Error('点赞参数无效');
  if(!votesFile)throw Error('本机点赞暂不可保存');
  const votes=new Set(builtinVotes(true));if(p.liked)votes.add(p.id);else votes.delete(p.id);
  ensureSafeDirSync(directory);
  const temp=votesFile+'.'+crypto.randomUUID()+'.tmp';
  try{writeFileDurable(temp,JSON.stringify({version:1,liked:[...votes]}));fs.renameSync(temp,votesFile);}finally{try{fs.unlinkSync(temp);}catch{}}
  return {ok:true,item:{...item,liked:p.liked,likes:p.liked?1:0}};
 }
 function fileFor(digest){if(!DIGEST.test(digest))throw Error('图片摘要无效');return path.join(directory,digest+'.png');}
 function cached(digest){
  if(!directory)return null;const file=fileFor(digest);
  try{assertSafeExistingDir(directory,'invalid cache directory');const bytes=readRegularBounded(file,MAX_IMAGE,true);if(hash(bytes)!==digest)return null;return bytes;}catch{return null;}
 }
 function persist(digest,bytes){
  if(!directory)return;ensureSafeDirSync(directory);
  const file=fileFor(digest),temp=file+'.'+crypto.randomUUID()+'.tmp';
  try{writeFileDurable(temp,bytes);fs.renameSync(temp,file);}finally{try{fs.unlinkSync(temp);}catch{}}
  disk.trim();
 }
 async function list(p){
  if(!['background','avatar','ui','halo'].includes(p.category)||p.sort!=null&&typeof p.sort!=='string'||!['recommended','hot','latest','pending'].includes(p.sort||'recommended')||p.q!=null&&(typeof p.q!=='string'||p.q.length>120)||p.cursor!=null&&(typeof p.cursor!=='string'||p.cursor.length>512)||p.refresh!=null&&typeof p.refresh!=='boolean')throw Error('主题筛选无效');
  if(['ui','halo'].includes(p.category)||!signedIn())return builtinList(p);
  const request={action:'list',category:p.category,sort:p.sort||'recommended',q:p.q||'',cursor:p.cursor||''},key=JSON.stringify(request),stamp=epoch,scope=accountScope(),group=hash(JSON.stringify([request.category,request.sort,request.q]));
  const old=lists.get(key)||disk.catalogue(scope,group,request.cursor);
  if(p.refresh===true&&!request.cursor&&!pending.has('list:'+stamp+':'+key)){catalogueRevision++;lists.clear();pools.clear();}
  const revision=catalogueRevision;
  const remember=(row,stale=false)=>{for(const item of row.value.items)records.set(item.id,{item,expires:now()+MINUTE});trim(records,400);lists.set(key,row);trim(lists,64);return {...clone(row.value),...(stale?{stale:true}:{})};};
  if(p.refresh!==true&&old&&old.expires>now())return remember(old);
  const failure=failures.get(key);if(failure&&failure.until>now()){if(p.refresh!==true&&old&&now()-(old.savedAt??old.expires-CATALOGUE_TTL)<=STALE_TTL)return remember(old,true);throw failure.error;}
  return clone(await once('list:'+stamp+':'+key,async()=>{
   alive(stamp);
   try{
    const raw=await client.themeRequest({...request,signal:controller.signal});alive(stamp);if(revision!==catalogueRevision)throw Error('主题目录已刷新，请重新载入');
    if(!Array.isArray(raw.items)||raw.items.length>24||raw.nextCursor!=null&&(typeof raw.nextCursor!=='string'||raw.nextCursor.length>512))throw Error('主题分页无效');
    const value={ok:true,items:raw.items.map(describe),nextCursor:raw.nextCursor||null};failures.delete(key);
    if(p.refresh===true&&!request.cursor)disk.invalidate(scope,group);
    disk.saveCatalogue(scope,group,request.cursor,value);
    return remember({value,expires:now()+CATALOGUE_TTL,savedAt:now()});
   }catch(error){
    alive(stamp);if(revision!==catalogueRevision)throw error;
    failures.set(key,{error,until:now()+Math.max(5000,Math.min(86400000,Number(error.retryAfterMs)||0))});trim(failures,64);
    if(p.refresh!==true&&old&&now()-(old.savedAt??old.expires-CATALOGUE_TTL)<=STALE_TTL)return remember(old,true);throw error;
   }
  }));
 }
 async function read(id,expected,{fresh=false}={}){
  const builtin=builtinItem(id,expected);if(builtin)return builtin;
  if(!ID.test(id||''))throw Error('主题 ID 无效');const old=records.get(id),stamp=epoch;
  const item=!fresh&&old&&old.expires>now()?old.item:await once('read:'+stamp+':'+id,async()=>{alive(stamp);const result=describe((await client.themeRequest({action:'read',id,signal:controller.signal})).item);alive(stamp);records.set(id,{item:result,expires:now()+MINUTE});trim(records,400);return result;});
  if(expected&&item.digest!==expected)throw Error('图片已更新，请重新选择');return clone(item);
 }
 async function image(item,variant){
  if(item.local)throw Error('内置预览不提供图片下载');
  if(item.bundled)return bundledImage(item,variant);
  const original=variant==='file',digest=original?item.artifact.sha256:mediaDigest(item,variant);if(!digest)throw Error('暂无预览');
  const key=[digest,item.category,variant].join(':'),stamp=epoch;
  if(pictures.has(key)){const value=pictures.get(key);pictures.delete(key);pictures.set(key,value);return value;}
  if(!original){const value=disk.display(digest,item.category,variant);if(value)return value;}
  return once('image:'+stamp+':'+key,async()=>{
   alive(stamp);
   let bytes=original?cached(digest):null;
   if(!bytes){
    const {response,assertCurrent}=await client.themeMedia({id:item.id,variant,digest,signal:controller.signal});
    bytes=await bytesOf(response,MAX_IMAGE,()=>{alive(stamp);assertCurrent();});alive(stamp);
    if(hash(bytes)!==digest||original&&(bytes.length!==item.artifact.size||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')||!original&&!isSupportedNetworkRaster(bytes))throw Error('主题图片校验失败');
   }
   const value=await decode(bytes,{category:item.category,preview:variant==='preview',variant,width:item.width,height:item.height});alive(stamp);
   if(typeof value!=='string'||!/^data:image\/(png|jpeg);base64,/.test(value)||value.length>2800000)throw Error('主题图片转换无效');
   if(original)persist(digest,bytes);else disk.saveDisplay(digest,item.category,variant,value);pictures.set(key,value);
   let total=0;for(const [k,v]of [...pictures].reverse()){total+=v.length;if(total>32*1024*1024)pictures.delete(k);}trim(pictures,96);return value;
  });
 }
 async function bundledImage(item,variant){
  const entry=bundledFiles.get(item.id),key=['bundled',item.id,variant].join(':'),stamp=epoch;if(!entry)throw Error('内置图片不存在');
  alive(stamp);
  if(pictures.has(key))return pictures.get(key);
  const bytes=readRegularBounded(path.join(MEDIA_ROOT,...entry.file.split('/')),MAX_IMAGE,false);
  if(bytes.length!==entry.size||hash(bytes)!==entry.sha256)throw Error('内置图片校验失败');
  const value=await decode(bytes,{category:item.category,preview:variant==='preview',variant,width:item.width,height:item.height});alive(stamp);
  if(typeof value!=='string'||!/^data:image\/(png|jpeg);base64,/.test(value)||value.length>2800000)throw Error('主题图片转换无效');
  pictures.set(key,value);trim(pictures,96);return value;
 }
 async function pool(kind){
  if(!signedIn()){const items=[...builtinRecords.values()].filter(item=>item.bundled&&item.category===kind);refreshRound(kind,items);return items;}
  const old=pools.get(kind),stamp=epoch;if(old&&old.expires>now())return old.items;
  return once('pool:'+stamp+':'+kind,async()=>{
   const rows=new Map(),seen=new Set();let cursor='';
   for(let n=0;n<MAX_CATALOGUE_PAGES;n++){
    alive(stamp);
    // Latest is independent of changing like counts. Read metadata once for
    // the entire round; images remain lazy and the catalogue is shared.
    const page=await list({category:kind,sort:'latest',cursor});alive(stamp);
    for(const item of page.items){if(item.category!==kind)throw Error('主题目录分类无效');if(item.status==='approved')rows.set(item.id,item);}
    cursor=page.nextCursor;
    if(!cursor){
     const items=[...rows.values()];if(!items.length)throw Error('暂时没有可用主题');
     refreshRound(kind,items);pools.set(kind,{items,expires:now()+15*MINUTE});return items;
    }
    if(seen.has(cursor))throw Error('主题分页重复');seen.add(cursor);
   }
   throw Error('主题目录分页过多，请稍后重试');
  });
 }
 async function prepare(p){
  const stamp=epoch;
  // Concurrent random clicks reserve distinct IDs. Transport still shares
  // catalogue reads and image downloads, and profile writes retain their CAS.
  if(p.mode==='random'){alive(stamp);return clone(await prepareImage(p));}
  return clone(await once('prepare:'+stamp+':'+JSON.stringify([p.target,p.mode,p.id,p.digest,p.exclude_id,p.intervalSeconds]),()=>{alive(stamp);return prepareImage(p);}));
 }
 async function prepareImage(p){
  const kind=category(p.target),seconds=interval(p.intervalSeconds),stamp=epoch;
  let item;
  if(p.mode==='random'){
   for(let retry=0;retry<=1;retry++){
    await pool(kind);alive(stamp);
    const prefs=profile.read().mediaRotation,prior=p.exclude_id||prefs?.[p.target]?.id,picked=draw(kind,prior,occupied(p.target,prefs));
    try{item=await read(picked.id,picked.digest,{fresh:true});break;}
    catch(error){
     alive(stamp);
     if(retry||picked.bundled||error.status!==404)throw error;
     // A withdrawn image in an older 15-minute page invalidates its cursors.
     pools.delete(kind);lists.clear();disk.invalidate(accountScope(),hash(JSON.stringify([kind,'latest',''])));
    }
   }
  }else item=await read(p.id,p.digest,{fresh:true});
  if(item.category!==kind||item.status!=='approved')throw Error('请选择已采纳的对应主题');
  const value=await image(item,'file');alive(stamp);
  if(p.mode==='random')saveRounds();
  return {ok:true,item,value,rotation:selection({mode:p.mode==='random'?'random':'theme',intervalSeconds:seconds,nextAt:now()+seconds*1000,id:item.id,digest:item.digest})};
 }
 function commit(target,value,rotation,current){
  const mediaRotation={...current.mediaRotation,[target]:rotation};
  const saved=profile.update({...mediaPatch(target,value),mediaRotation},current.version);changed(saved);return saved;
 }
 async function initialize(){
  if(initializing)return initializing;
  initializing=(async()=>{
   const current=profile.read();if(current.warning||current.version!=='missing')return current;
   const patch={},mediaRotation={...current.mediaRotation};
   // Brand-new profiles may be created after the Go program contacts.
   if([mediaRotation.avatar,mediaRotation.eyraAvatar].some(p=>p?.mode==='random'))await programRows();
   for(const target of TARGETS){
    if(closed)return profile.read();
    const pref=current.mediaRotation?.[target];
    if(mediaValue(current,target)||pref?.mode!=='random')continue;
    const kind=category(target),all=[...builtinRecords.values()].filter(item=>item.bundled&&item.category===kind);
    refreshRound(kind,all);const item=draw(kind,pref.id,occupied(target,mediaRotation)),value=await image(item,'file');
    if(closed)return profile.read();
    const imagePatch=mediaPatch(target,value);
    if(imagePatch.roles)patch.roles={...patch.roles,...imagePatch.roles};else Object.assign(patch,imagePatch);
    mediaRotation[target]=selection({...pref,id:item.id,digest:item.digest,nextAt:now()+pref.intervalSeconds*1000});
   }
   if(!Object.keys(patch).length)return current;
   if(profile.read().version!==current.version)return profile.read();
   const saved=(profile.initializeMedia||profile.update).call(profile,{...patch,mediaRotation},current.version);
   saveRounds();changed(saved);return saved;
  })();
  try{return await initializing;}finally{initializing=null;}
 }
 const signature=(current,target)=>JSON.stringify([mediaValue(current,target),current.mediaRotation?.[target]||null]);
 async function rotateContacts(rows){
  if(!rows||!contactMedia?.update)return;
  const stamp=epoch;
  let attempts=0;
  for(const row of rows){
   if(closed||!active()||stamp!==epoch)break;
   if(row?.builtin||typeof row?.id!=='string'||!row.id||!Number.isSafeInteger(row.avatar_revision)||row.avatar_revision<0)continue;
   let pref;try{pref=selection(row.avatar_rotation);}catch{continue;}
   if(pref.mode!=='random')continue;
   if(pref.nextAt>now()){contactDue=Math.min(contactDue,pref.nextAt);continue;}
   // At most eight serial rotations per tick. Reserve through Core's avatar
   // CAS before any network work; only that reservation may receive the result.
   if(attempts++>=8){contactDue=now();break;}
   try{
    const deadline={...pref,nextAt:now()+Math.max(pref.intervalSeconds,300)*1000};
    const response=await contactMedia.update(row.id,{avatar_rotation:deadline,avatar_expected_revision:row.avatar_revision});alive(stamp);
    const reserved=response?.contact||response;
    if(response?.ok===false||!Number.isSafeInteger(reserved?.avatar_revision)||reserved.avatar_revision<=row.avatar_revision||!active())continue;
    contactDue=Math.min(contactDue,deadline.nextAt);
    const result=await prepare({target:'avatar',mode:'random',exclude_id:pref.id,intervalSeconds:pref.intervalSeconds});alive(stamp);if(!active())continue;
    const saved=await contactMedia.update(row.id,{avatar:result.value,avatar_rotation:result.rotation,avatar_expected_revision:reserved.avatar_revision});alive(stamp);
    if(saved?.ok!==false&&row.program)programSelections.set(row.program,result.rotation.id);
   }catch{/* A new edit, removal or failed request keeps the old image. */}
  }
 }
 async function apply(p){
  const current=profile.read(),stamp=epoch;if(current.warning)throw Error(current.warning);
  if(typeof p.expected_version!=='string'||p.expected_version!==current.version)throw Error('设置已变化，请重新选择');
  const result=await prepare(p);alive(stamp);
  const saved=commit(p.target,result.value,result.rotation,current);schedule();return {...result,profile:saved};
 }
 async function tick(){
  if(closed||ticking||!active())return;ticking=true;
  try{
   let due;
   if(contactMedia&&now()>=contactDue){
    contactDue=now()+MINUTE;
    due=await programRows();
   }
   for(const target of TARGETS){
   if(closed||!active())break;const current=profile.read(),pref=current.mediaRotation?.[target];
   if(current.warning||pref?.mode!=='random'||pref.nextAt>now())continue;
   // Persist an attempt reservation before networking. Multiple hosts/restarts
   // share the profile CAS; a failed attempt keeps the image and backs off.
   let reserved;try{reserved=commit(target,mediaValue(current,target),{...pref,nextAt:now()+Math.max(pref.intervalSeconds,300)*1000},current);}catch{continue;}
   const expected=signature(reserved,target),stamp=epoch;
   try{
    const result=await prepare({target,mode:'random',intervalSeconds:pref.intervalSeconds});alive(stamp);
    const latest=profile.read();if(!active()||signature(latest,target)!==expected)continue;
    commit(target,result.value,result.rotation,latest);
   }catch{/* Keep the existing image and the persisted retry deadline. */}
  }await rotateContacts(due);}finally{ticking=false;schedule();}
 }
 function schedule(){
  if(timer!==null)clearTimer(timer);timer=null;if(closed||!clockStarted)return;
  const current=profile.read(),due=TARGETS.map(k=>current.mediaRotation?.[k]).filter(v=>v?.mode==='random').map(v=>v.nextAt-now());
  if(contactMedia)due.push(contactDue-now());
  const delay=active()&&due.length?Math.max(1000,Math.min(MINUTE,...due)):MINUTE;
  timer=setTimer(()=>{timer=null;void tick().finally(()=>{if(!ticking)schedule();});},delay);timer?.unref?.();
 }
 async function call(p={}){
  if(closed)throw Error('主题服务已关闭');
  if(p.action==='status')return {ok:true,account:client.status(),profile:profile.read()};
  if(p.action==='list')return list(p);
  if(p.action==='read')return {ok:true,item:await read(p.id,p.digest)};
  if(p.action==='image'){if(!['preview','image'].includes(p.variant))throw Error('预览类型无效');return {ok:true,src:await image(await read(p.id,p.digest),p.variant)};}
  if(p.action==='prepare')return prepare(p);
  if(p.action==='apply')return apply(p);
  if(p.action==='like'){
   const builtin=likeBuiltin(p);if(builtin)return builtin;
   const stamp=epoch;const item=describe((await client.themeRequest({action:'like',id:p.id,digest:p.digest,liked:p.liked,signal:controller.signal})).item);alive(stamp);
   catalogueRevision++;lists.clear();pools.clear();disk.invalidate(accountScope());records.set(item.id,{item,expires:now()+MINUTE});return {ok:true,item};
  }
  throw Error('未知主题操作');
 }
 return {call,tick,initialize,start(){if(!clockStarted){clockStarted=true;schedule();}},close(){if(closed)return;closed=true;epoch++;controller.abort();decode.close?.();if(timer!==null)clearTimer(timer);timer=null;stopAccount?.();lists.clear();records.clear();pictures.clear();pools.clear();rounds.clear();programSelections.clear();failures.clear();}};
}
module.exports={createOfficialLibrary,imageDecoder,backgroundJPEG,describe,bytesOf,preDecodeImageDimensions};
