// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; MAX_BYTES; digest; clean; bounded; createImageCodec; createImageLibrary
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/image-library.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs/promises'),fsSync=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
const MAX_BYTES=32*1024*1024,MAX_PIXELS=32000000,MAX_ITEMS=4000;
const TRANSIENT=new Set(['EPERM','EACCES','EBUSY','ETXTBSY']);
const isTransient=error=>TRANSIENT.has(String(error?.code||'').toUpperCase());
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const digest=data=>crypto.createHash('sha256').update(data).digest('hex');
const clean=(v,n=200)=>String(v||'').replace(/[\x00-\x1f\x7f]/gu,' ').slice(0,n);
const isUncOrDevicePath=raw=>typeof raw!=='string'||!raw.trim()||/[\x00-\x1f\x7f]/.test(raw)||/^(?:\\\\|\/\/|\/\\|\\\/)/.test(raw.trim());
async function boundedOnceWithStat(file,limit=MAX_BYTES,{singleLink=false}={}){
 if(isUncOrDevicePath(file))throw Error('图片文件路径无效');
 const pre=await fs.lstat(file,{bigint:true});
 if(!pre.isFile()||pre.isSymbolicLink()||(singleLink&&pre.nlink>1n)||pre.size>BigInt(limit))throw Error('图片文件过大或不可读');
 const flags=fsSync.constants.O_RDONLY|(fsSync.constants.O_NOFOLLOW||0)|(fsSync.constants.O_NONBLOCK||0);
 const f=await fs.open(file,flags);
 try{
  const s=await f.stat({bigint:true});
  if(!s.isFile()||(singleLink&&s.nlink>1n)||s.size>BigInt(limit)||(pre.ino&&s.ino&&(s.dev!==pre.dev||s.ino!==pre.ino)))throw Error('图片文件过大或不可读');
  const expected=Number(s.size);
  const data=Buffer.alloc(expected+1);let at=0;
  while(at<data.length){const r=await f.read(data,at,data.length-at,null);if(!r.bytesRead)break;at+=r.bytesRead;}
  if(at!==expected)throw Error('图片读取期间发生变化');
  return {data:data.subarray(0,at),stat:s};
 }finally{await f.close();}
}
async function boundedWithStat(file,limit=MAX_BYTES,opts){
 for(let attempt=0;;attempt++){
  try{return await boundedOnceWithStat(file,limit,opts);}
  catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));}
 }
}
async function boundedOnce(file,limit=MAX_BYTES,opts){return (await boundedOnceWithStat(file,limit,opts)).data;}
async function bounded(file,limit=MAX_BYTES,opts){return (await boundedWithStat(file,limit,opts)).data;}
function preDecodeImageDimensions(data){
 if(!Buffer.isBuffer(data)||data.length<10)return {width:0,height:0};
 // PNG
 if(data.length>=24&&data[0]===0x89&&data.subarray(1,4).toString('ascii')==='PNG'){
  return {width:data.readUInt32BE(16),height:data.readUInt32BE(20)};
 }
 // GIF
 if(/^GIF8[79]a$/.test(data.toString('ascii',0,6))){
  return {width:data.readUInt16LE(6),height:data.readUInt16LE(8)};
 }
 // BMP
 if(data.length>=26&&data[0]===0x42&&data[1]===0x4d){
  return {width:Math.abs(data.readInt32LE(18)),height:Math.abs(data.readInt32LE(22))};
 }
 // WebP (RIFF....WEBP)
 if(data.length>=30&&data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP'){
  const chunk=data.toString('ascii',12,16);
  if(chunk==='VP8X'&&data.length>=30){
   const w=1+(data[24]|(data[25]<<8)|(data[26]<<16));
   const h=1+(data[27]|(data[28]<<8)|(data[29]<<16));
   return {width:w,height:h};
  }
  if(chunk==='VP8 '&&data.length>=30&&data[23]===0x9d&&data[24]===0x01&&data[25]===0x2a){
   return {width:data.readUInt16LE(26)&0x3fff,height:data.readUInt16LE(28)&0x3fff};
  }
  if(chunk==='VP8L'&&data.length>=25&&data[20]===0x2f){
   const bits=data.readUInt32LE(21);
   return {width:(bits&0x3fff)+1,height:((bits>>14)&0x3fff)+1};
  }
 }
 // JPEG (scan SOF0..SOF15 excluding DHT/DAC/JPG markers)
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
 return {width:0,height:0};
}
function createImageCodec(nativeImage){
 return (data,{size=0,thumbnail=false}={})=>{
  // Inspect container dimensions before decoding potentially huge inputs to prevent OOM decompression bombs.
  let {width,height}=preDecodeImageDimensions(data);
  if(width*height>MAX_PIXELS||width>16384||height>16384)throw Error('图片超过 3200 万像素，请先缩小');
  let image=nativeImage.createFromBuffer(data);if(image.isEmpty())throw Error('无法预览这种图片格式，可作为文件发送');
  ({width,height}=image.getSize());if(width<1||height<1||width*height>MAX_PIXELS||width>16384||height>16384)throw Error('图片尺寸超过限制');
  if(size&&Math.max(width,height)>size){const ratio=size/Math.max(width,height);image=image.resize({width:Math.max(1,Math.round(width*ratio)),height:Math.max(1,Math.round(height*ratio)),quality:'best'});}
  const encoded=thumbnail?image.toJPEG(82):image.toPNG();
  return {width,height,data:encoded,mime:thumbnail?'image/jpeg':'image/png'};
 };
}
function createImageLibrary(config,{decode}={}){
 const profile=require('../../../Contracts/storage/profile.cjs'),relocate=value=>profile.relocate(config,value);
 const privatePath=require('../src/paths.cjs').privatePath,root=path.resolve(privatePath(config,'gallery')),assets=path.join(root,'assets'),stateFile=path.join(root,'library.json'),generated=path.resolve(privatePath(config,'generated_images'));
 let chain=Promise.resolve(),cache=new Map(),cacheBytes=0,generatedCache={stamp:null,items:[]};
 const serialize=fn=>{const p=chain.then(fn,fn);chain=p.catch(()=>{});return p;};
 async function state(){
  checkPath(root);
  let raw;
  try{raw=await bounded(stateFile,8*1024*1024,{singleLink:true});}
  catch(e){if(e.code==='ENOENT')return {version:1,items:[],hidden:{},folders:[],placed:{}};throw e;}
  let s;try{s=JSON.parse(raw.toString('utf8'));}catch{throw Error('相册索引格式异常');}
  if(!s||typeof s!=='object'||Array.isArray(s)||s.version!==1||!Array.isArray(s.items)||!s.hidden||typeof s.hidden!=='object'||Array.isArray(s.hidden))throw Error('相册索引格式异常');
  if(!Array.isArray(s.folders))s.folders=[];
  if(!s.placed||typeof s.placed!=='object'||Array.isArray(s.placed))s.placed={};
  return s;
 }
 async function save(s){
  checkPath(root);
  await fs.mkdir(root,{recursive:true});
  checkPath(root);
  let beforeSha='missing';
  try{beforeSha=digest(await bounded(stateFile,8*1024*1024,{singleLink:true}));}catch(e){if(e.code!=='ENOENT')throw e;}
  const temp=stateFile+'.'+crypto.randomUUID()+'.tmp';let handle;
  try{
   handle=await fs.open(temp,'wx',0o600);await handle.writeFile(JSON.stringify(s));await handle.sync();await handle.close();handle=null;
   for(let attempt=0;;attempt++){
    if(attempt>0){
     let currentSha='missing';
     try{currentSha=digest(await boundedOnce(stateFile,8*1024*1024,{singleLink:true}));}
     catch(e){if(e.code!=='ENOENT'){if(!isTransient(e)||attempt>=4)throw e;await pause(Math.min(160,20*2**attempt));continue;}}
     if(currentSha!==beforeSha)throw Error('相册索引已在别处更新，原记录已保留');
    }
    try{
     const curSt=await fs.lstat(stateFile,{bigint:true});
     if(curSt.isSymbolicLink()||!curSt.isFile()||curSt.nlink>1n)throw Error('相册索引路径异常');
    }catch(e){if(e.code!=='ENOENT')throw e;}
    try{await fs.rename(temp,stateFile);break;}
    catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));}
   }
  }finally{await handle?.close();await fs.unlink(temp).catch(()=>{});}
 }
 async function within(file,base){
  if(isUncOrDevicePath(file))throw Error('图片不属于相册');
  checkPath(base);
  const relocated=relocate(file);
  if(isUncOrDevicePath(relocated))throw Error('图片不属于相册');
  const resolved=path.resolve(relocated),rel=path.relative(base,resolved);if(!rel||rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel))throw Error('图片不属于相册');
  const st=await fs.lstat(resolved,{bigint:true});if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n)throw Error('图片文件已失效');
  const real=await fs.realpath(resolved),realBase=await fs.realpath(base),r=path.relative(realBase,real);if(!r||r==='..'||r.startsWith('..'+path.sep)||path.isAbsolute(r))throw Error('图片位置已变化');return resolved;
 }
 async function generatedItems(){
  checkPath(generated);
  const legacy=path.join(generated,'index.json'),entries=path.join(generated,'entries');
  const stat=async p=>{try{const s=await fs.lstat(p,{bigint:true});if(s.isSymbolicLink())throw Error('生成图片目录异常');return [String(s.mtimeNs),String(s.size)];}catch(e){if(e.code==='ENOENT')return null;throw e;}};
  const stamp=JSON.stringify(await Promise.all([stat(legacy),stat(entries)]));
  if(stamp===generatedCache.stamp)return generatedCache.items;
  const items=[];
  try{const j=JSON.parse((await bounded(legacy,8*1024*1024,{singleLink:true})).toString('utf8'));if(j.version!==1||!Array.isArray(j.images))throw Error('生成图片索引格式异常');items.push(...j.images);}catch(e){if(e.code!=='ENOENT')throw e;}
  let files=[];try{files=await fs.readdir(entries,{withFileTypes:true});}catch(e){if(e.code!=='ENOENT')throw e;}
  // Bounded IO concurrency; metadata is immutable and cached until the directory changes.
  const pending=files.filter(f=>f.isFile()&&/^[a-f0-9]{64}\.json$/u.test(f.name));let cursor=0;
  await Promise.all(Array.from({length:Math.min(8,pending.length)},async()=>{while(cursor<pending.length){const f=pending[cursor++],x=JSON.parse((await bounded(path.join(entries,f.name),256*1024,{singleLink:true})).toString('utf8'));if(x.id+'.json'!==f.name)throw Error('生成图片元数据身份异常');items.push(x);}}));
  const mapped=items.filter(x=>x&&typeof x.path==='string'&&/^[a-f0-9]{64}$/u.test(x.id||x.sha256||path.basename(x.path).split('.')[0])).map(x=>({id:x.id||x.sha256||path.basename(x.path).split('.')[0],path:path.isAbsolute(x.path)?x.path:path.join(generated,x.path),name:clean(x.name||x.title||((x.operation==='edit'?'编辑图片':'生成图片')+(x.model?' · '+x.model:'')+(x.created_at?' · '+String(x.created_at).slice(0,19).replaceAll(':','-').replace('T',' '):''))),mime:x.mime||'image/png',width:x.width,height:x.height,created_at:x.created_at,model:clean(x.model),prompt:clean(x.prompt,24000),operation:x.operation==='edit'?'edit':'generate',source:'generated',source_paths:Array.isArray(x.source_paths)?x.source_paths:[],sha256:x.sha256||path.basename(x.path).split('.')[0]}));
  generatedCache={stamp,items:mapped};return mapped;
 }
 async function items(s){s=s||await state();const all=new Map(),folders=new Set(s.folders.map(f=>f.id));for(const x of [...s.items,...await generatedItems()])if(x&&/^[a-f0-9]{64}$/u.test(x.id))all.set(x.id,{...x,hidden:!!s.hidden[x.id],folder:folders.has(s.placed[x.id])?s.placed[x.id]:''});return [...all.values()].sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')));}
 // folder: undefined lists everything, '' the loose images, an id one folder.
 async function list({query='',source='',removed=false,offset=0,limit=60,folder}={}){
  const s=await state(),all=await items(s),q=clean(query).toLocaleLowerCase(),filtered=all.filter(x=>x.hidden===!!removed&&(!source||x.source===source)&&(folder===undefined||folder===null||x.folder===folder)&&(!q||[x.name,x.model,x.prompt].join(' ').toLocaleLowerCase().includes(q)));
  offset=Math.max(0,Math.trunc(Number(offset)||0));limit=Math.min(100,Math.max(1,Math.trunc(Number(limit)||60)));
  const shown=all.filter(x=>!x.hidden),made=shown.filter(x=>x.source==='generated');
  const folders=s.folders.map(f=>({id:f.id,name:f.name,created_at:f.created_at,count:shown.filter(x=>x.folder===f.id).length,cover:shown.find(x=>x.folder===f.id)?.id||''}));
  return {ok:true,items:filtered.slice(offset,offset+limit).map(({path:_,source_paths:__,...x})=>x),total:filtered.length,count:shown.length,generated:made.length,generated_latest:made[0]?.created_at||'',folders,next_offset:offset+limit<filtered.length?offset+limit:null};
 }
 const folderName=name=>{const n=clean(name,60).trim();if(!n)throw Error('请填写文件夹名字');return n;};
 const known=(s,id)=>{const f=s.folders.find(f=>f.id===id);if(!f)throw Error('文件夹已不存在');return f;};
 async function createFolder(name){return serialize(async()=>{const s=await state();if(s.folders.length>=200)throw Error('最多 200 个文件夹');const f={id:crypto.randomUUID(),name:folderName(name),created_at:new Date().toISOString()};s.folders.push(f);await save(s);return {ok:true,folder:f};});}
 async function renameFolder(id,name){return serialize(async()=>{const s=await state();known(s,id).name=folderName(name);await save(s);return {ok:true};});}
 // Deleting a folder never deletes images: they go back to the loose list.
 async function deleteFolder(id){return serialize(async()=>{const s=await state();known(s,id);s.folders=s.folders.filter(f=>f.id!==id);for(const [k,v] of Object.entries(s.placed))if(v===id)delete s.placed[k];await save(s);return {ok:true};});}
 async function move(ids,folder){if(!Array.isArray(ids)||!ids.length||ids.length>100||ids.some(id=>!/^[a-f0-9]{64}$/u.test(id)))throw Error('每次请选择 1–100 张图片');return serialize(async()=>{const s=await state();if(folder)known(s,folder);const have=new Set((await items(s)).map(x=>x.id));for(const id of ids){if(!have.has(id))throw Error('图片已不在相册');if(folder)s.placed[id]=folder;else delete s.placed[id];}await save(s);return {ok:true};});}
 async function folderItems(id){const s=await state();known(s,id);return (await items(s)).filter(x=>!x.hidden&&x.folder===id).map(x=>x.id);}
 async function resolve(id){if(!/^[a-f0-9]{64}$/u.test(id||''))throw Error('图片标识无效');const item=(await items()).find(x=>x.id===id);if(!item)throw Error('图片不在相册中');const file=await within(item.path,item.source==='generated'?generated:assets);return {...item,path:file};}
 async function previewFile(file,{size=1600,thumbnail=false,sha256}={}){
  size=thumbnail?Math.min(512,Math.max(80,Number(size)||256)):Math.min(8192,Math.max(320,Number(size)||1600));
  if(isUncOrDevicePath(file))throw Error('图片文件路径无效');
  file=relocate(file);
  if(isUncOrDevicePath(file))throw Error('图片文件路径无效');
  const st=await fs.lstat(file,{bigint:true});
  if(!st.isFile()||st.isSymbolicLink())throw Error('图片文件过大或不可读');
  const cacheKeyFor=s=>[file,String(s.dev),String(s.ino),String(s.size),String(s.mtimeNs),size,thumbnail,sha256].join('|');
  const preKey=cacheKeyFor(st);
  if(cache.has(preKey)){const value=cache.get(preKey);cache.delete(preKey);cache.set(preKey,value);return value;}
  const {data:bytes,stat:fst}=await boundedWithStat(file);if(sha256&&digest(bytes)!==sha256)throw Error('图片内容已变化，请保留原始文件');
  const key=cacheKeyFor(fst);
  const image=decode(bytes,{size,thumbnail}),out={ok:true,width:image.width,height:image.height,mime:image.mime,data:'data:'+image.mime+';base64,'+image.data.toString('base64')};
  if(out.data.length<2*1024*1024){while(cache.size&&cacheBytes+out.data.length>12*1024*1024){const k=cache.keys().next().value;cacheBytes-=cache.get(k).data.length;cache.delete(k);}cache.set(key,out);cacheBytes+=out.data.length;}
  return out;
 }
 async function preview(id,options){const x=await resolve(id);return previewFile(x.path,{...options,sha256:x.sha256});}
 async function importFiles(entries){return serialize(async()=>{
  checkPath(root);checkPath(assets);
  const s=await state(),added=[];await fs.mkdir(assets,{recursive:true});checkPath(assets);
  for(const a of entries){if(a.kind!=='image')continue;const data=await bounded(relocate(a.asset));if(digest(data)!==a.sha256)throw Error('附件图片已变化');const image=decode(data,{size:64,thumbnail:true});
   const extension=({'image/png':'png','image/jpeg':'jpg','image/gif':'gif'})[a.mime];if(!extension)continue;
   const file=path.join(assets,a.sha256+'.'+extension);
   const temp=path.join(assets,'.import-'+crypto.randomUUID()+'.tmp');let handle;
   try{
    handle=await fs.open(temp,'wx',0o600);await handle.writeFile(data);await handle.sync();await handle.close();handle=null;
    try{await fs.link(temp,file);}
    catch(linkErr){
     if(linkErr?.code==='EPERM'||linkErr?.code==='ENOTSUP'||linkErr?.code==='EOPNOTSUPP'){
      await fs.copyFile(temp,file,fsSync.constants.COPYFILE_EXCL);
     }else throw linkErr;
    }
   }catch(e){
    if(e.code!=='EEXIST')throw e;
    if(digest(await bounded(file))!==a.sha256)throw Error('相册原图损坏');
   }finally{await handle?.close();await fs.unlink(temp).catch(()=>{});}
   let x=s.items.find(x=>x.id===a.sha256);if(!x){if(s.items.length>=MAX_ITEMS)throw Error('相册已达 4000 张，请先导出整理');x={id:a.sha256,sha256:a.sha256,path:file,name:clean(a.name),mime:a.mime,width:image.width,height:image.height,created_at:new Date().toISOString(),source:'imported',operation:'import'};s.items.push(x);}delete s.hidden[x.id];added.push(x.id);
  }await save(s);return added;
 });}
 async function setHidden(ids,hidden){if(!Array.isArray(ids)||!ids.length||ids.length>100||ids.some(id=>!/^[a-f0-9]{64}$/u.test(id)))throw Error('每次请选择 1–100 张图片');return serialize(async()=>{const s=await state(),known=new Set((await items()).map(x=>x.id));for(const id of ids){if(!known.has(id))throw Error('图片已不在相册');if(hidden)s.hidden[id]=true;else delete s.hidden[id];}await save(s);return {ok:true};});}
 const owned=fn=>async(...args)=>{const release=profile.enter(config);try{return await fn(...args);}finally{release();}};
 return Object.fromEntries(Object.entries({list,resolve,preview,previewFile,importFiles,setHidden,createFolder,renameFolder,deleteFolder,move,folderItems}).map(([key,fn])=>[key,owned(fn)]));
}
module.exports={createImageLibrary,createImageCodec,bounded};
