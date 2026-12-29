import fs from 'node:fs/promises';
import {Worker} from 'node:worker_threads';
import {constants as fsConstants,openSync,readSync,fstatSync,closeSync,readFileSync,existsSync,readdirSync,statSync,lstatSync,realpathSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {defaultDocForNode,moduleDocument,moduleRecord} from './module-ledger.mjs';
import {functionCards} from './function-cards.mjs';
import {project} from './project-sources.mjs';
import {createWorkspaceMonitor} from './workspace-monitor.mjs';
import {readLinkSummary,linkFacts} from './link-status.mjs';
import {desktopFallback} from './snapshot.mjs';
import {samePath,chainAssets,chainFiles,hash} from './launch-status.mjs';
import {readTelemetry,telemetryFile,readCoreRequestTelemetry,readHostResourceTelemetry} from './runtime-telemetry.mjs';
import storageProfile from '../../核心/OS/Contracts/storage/profile.cjs';
import {readAgentFacts,readAgentGrowth} from './agent-evidence.mjs';
import {safeDaily} from './daily-evidence.mjs';
import {attributeSystemNotice,scrubText} from './runtime-health.mjs';

const layout=JSON.parse(readFileSync(new URL('../Core/profile.json',import.meta.url),'utf8'));
if(layout.schema!==1||layout.installation!=='AieyraOS-PublicSource'||layout.profile!=='CoreData'||layout.diagnostics!=='AIDEBUG')throw Error('不支持的研发资料布局。');
const base=()=>{
 const local=process.env.LOCALAPPDATA;
 if(typeof local!=='string'||!local.trim()||/[\x00-\x1f\x7f]/.test(local)||/^(?:[\\/]{2}|[\\/]\?\?(?:[\\/]|$))/.test(local)||local.replaceAll('\\','/').split('/').includes('..')||!path.isAbsolute(local)){
  throw Error('未找到研发本机资料目录。');
 }
 return path.join(local,layout.installation);
};
export const profileDir=()=>path.join(base(),layout.profile);
export const dataDir=()=>path.join(base(),layout.diagnostics);
export const snapshotFile=()=>path.join(dataDir(),'desktop-network.json');

const repoRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const kbRoot=path.resolve(repoRoot,'中枢','AIDEBUG','知识库');
const uiRegistryPath=path.resolve(kbRoot,'素材库','registry.json');
const MAX_PREVIEW_BYTES=2*1024*1024;
const MAX_IMMUNE_FILE_BYTES=256*1024;
const MAX_DOC_BYTES=512*1024;

function readRegularBoundedSync(file,maxBytes){
 const lst=lstatSync(file,{bigint:true});
 if(lst.isSymbolicLink()||!lst.isFile()||lst.nlink>1n||lst.size>BigInt(maxBytes))throw Object.assign(Error('非法或超限文件'),{code:'INVALID_REGULAR_FILE'});
 const fd=openSync(file,fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW||0)|(fsConstants.O_NONBLOCK||0));
 try{
  const fst=fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.dev!==lst.dev||fst.ino!==lst.ino||fst.size>BigInt(maxBytes))throw Object.assign(Error('非法或超限文件'),{code:'INVALID_REGULAR_FILE'});
  const chunks=[];let total=0;const buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));
  for(;;){
   const n=readSync(fd,buf,0,Math.min(buf.length,maxBytes+1-total),null);
   if(n<=0)break;
   total+=n;
   if(total>maxBytes)throw Object.assign(Error('文件超过上限'),{code:'INVALID_REGULAR_FILE'});
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return Buffer.concat(chunks,total);
 }finally{closeSync(fd);}
}

async function readRegularBoundedAsync(file,maxBytes){
 const lst=await fs.lstat(file,{bigint:true});
 if(lst.isSymbolicLink()||!lst.isFile()||lst.nlink>1n||lst.size>BigInt(maxBytes))throw Object.assign(Error('禁止读写符号链接或超限文件，已拦截。'),{code:'INVALID_REGULAR_FILE'});
 const fh=await fs.open(file,fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW||0)|(fsConstants.O_NONBLOCK||0));
 try{
  const fst=await fh.stat({bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.dev!==lst.dev||fst.ino!==lst.ino||fst.size>BigInt(maxBytes))throw Object.assign(Error('禁止读写符号链接或超限文件，已拦截。'),{code:'INVALID_REGULAR_FILE'});
  const chunks=[];let total=0;const buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));
  for(;;){
   const {bytesRead}=await fh.read(buf,0,Math.min(buf.length,maxBytes+1-total),null);
   if(!bytesRead)break;
   total+=bytesRead;
   if(total>maxBytes)throw Object.assign(Error('文件超过体积上限，已拦截。'),{code:'INVALID_REGULAR_FILE'});
   chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
  }
  return Buffer.concat(chunks,total);
 }finally{await fh.close().catch(()=>{});}
}

function stripHtmlSummary(raw){
 const text=String(raw||'').trim();
 if(!/<!DOCTYPE\s+html|<html[\s>]/i.test(text))return text;
 const title=text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g,' ').trim()||'';
 const m=text.match(/HTTP\s*(\d{3})|状态码[:：]?\s*(\d{3})/i);
 const code=m?.[1]||m?.[2]||'';
 return (code?`HTTP ${code}`:'上游网页响应')+(title?`（${title.slice(0,36)}）`:'');
}
const MAX_IMMUNE_SCAN_FILES=512;
const immuneCacheMap=new Map();
function isSafeContainedDir(baseRoot,targetDir){
 try{
  const rootAbs=path.resolve(baseRoot);
  const targetAbs=path.resolve(targetDir);
  const rel=path.relative(rootAbs,targetAbs);
  if(rel.startsWith('..')||path.isAbsolute(rel))return false;
  let cur=rootAbs;
  const rSt=lstatSync(cur,{bigint:true});
  if(rSt.isSymbolicLink()||!rSt.isDirectory())return false;
  for(const seg of rel.split(/[\\/]+/).filter(Boolean)){
   cur=path.join(cur,seg);
   const st=lstatSync(cur,{bigint:true});
   if(st.isSymbolicLink()||!st.isDirectory())return false;
  }
  const realRoot=realpathSync.native(rootAbs);
  const realTarget=realpathSync.native(targetAbs);
  const norm=p=>process.platform==='win32'?p.toLowerCase():p;
  const rRel=path.relative(norm(realRoot),norm(realTarget));
  return !rRel.startsWith('..')&&!path.isAbsolute(rRel);
 }catch{return false;}
}
function statDirFingerprint(dir,ext,baseRoot=null){
 if(baseRoot&&!isSafeContainedDir(baseRoot,dir))return '';
 if(!existsSync(dir))return '';
 const parts=[];
 let scanned=0;
 for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  if(entry.isSymbolicLink()||!entry.isFile()||!entry.name.toLowerCase().endsWith(ext))continue;
  if(++scanned>MAX_IMMUNE_SCAN_FILES)break;
  try{
   const st=lstatSync(path.join(dir,entry.name),{bigint:true});
   if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n)continue;
   parts.push(`${entry.name}:${st.mtimeMs}:${st.size}`);
  }catch{}
 }
 return parts.join('|');
}
function readImmuneLedger(dir,baseRoot=null){
 const docsDir=path.join(dir,'documents');
 if(baseRoot&&!isSafeContainedDir(baseRoot,dir))return {total:0,unread:0,clusters:[],byNode:{}};
 if(!existsSync(dir))return {total:0,unread:0,clusters:[],byNode:{}};
 const docsSafe=!baseRoot||isSafeContainedDir(baseRoot,docsDir);
 const fp=statDirFingerprint(dir,'.json',baseRoot)+'||'+(docsSafe?statDirFingerprint(docsDir,'.md',baseRoot):'');
 const cached=immuneCacheMap.get(dir);
 if(cached&&cached.fp===fp)return structuredClone(cached.value);
 const groups=new Map(),byNode={};
 let total=0,unread=0,scanned=0;
 for(const name of readdirSync(dir)){
  if(!name.endsWith('.json'))continue;
  if(++scanned>MAX_IMMUNE_SCAN_FILES)break;
  let meta;
  try{meta=JSON.parse(readRegularBoundedSync(path.join(dir,name),MAX_IMMUNE_FILE_BYTES).toString('utf8'));}catch{continue;}
  if(meta?.kind!=='system'||meta.dismissed||(!meta.error_category&&meta.title!=='需要留意'))continue;
  total++;if(!meta.read)unread++;
  let body='';
  const safeDocId=typeof meta.id==='string'&&/^[A-Za-z0-9._-]{1,128}$/.test(meta.id)&&meta.id!=='.'&&meta.id!=='..';
  if(safeDocId&&docsSafe){
   const docFile=path.join(docsDir,meta.id+'.md');
   if(path.dirname(docFile)===docsDir){
    try{body=readRegularBoundedSync(docFile,MAX_IMMUNE_FILE_BYTES).toString('utf8');}catch{}
   }
  }
  const clean=stripHtmlSummary(body||meta.title||'系统异常');
  const rawLine=clean.split(/\r?\n/).find(l=>l.trim()&&!/^#+$/.test(l.trim()))||meta.title||'需要留意';
  const firstLine=scrubText(rawLine,110)||'需要留意';
  const target=attributeSystemNotice(body||meta.title,meta.error_category);
  const category=target.category;
  const clusterFp=target.nodeId+'|'+firstLine.replace(/\d+/g,'#').toLowerCase();
  byNode[target.nodeId]=(byNode[target.nodeId]||0)+1;
  let g=groups.get(clusterFp);
  if(!g){
   g={fingerprint:clusterFp,headline:firstLine,category,nodeId:target.nodeId,nodeLabel:target.label,count:0,unread:0,lastAt:meta.at||'',ids:[]};
   groups.set(clusterFp,g);
  }
  g.count++;if(!meta.read)g.unread++;
  g.ids.push(meta.id);
  if(String(meta.at||'')>String(g.lastAt||''))g.lastAt=meta.at||'';
 }
 const clusters=[...groups.values()].sort((a,b)=>String(b.lastAt).localeCompare(String(a.lastAt)));
 const value={total,unread,clusters,byNode};
 if(immuneCacheMap.size>16)immuneCacheMap.delete(immuneCacheMap.keys().next().value);
 immuneCacheMap.set(dir,{fp,value});
 return structuredClone(value);
}
const immuneDismissQueues=new Map();
const docWriteQueues=new Map();
function runSerialized(map,key,fn){
 const prev=map.get(key)||Promise.resolve();
 const next=prev.catch(()=>{}).then(fn);
 map.set(key,next);
 const cleanup=()=>{if(map.get(key)===next)map.delete(key);};
 next.then(cleanup,cleanup);
 return next;
}
async function writeFileDurable(tmp,data){
 const fh=await fs.open(tmp,'wx',0o600);
 try{
  await fh.writeFile(data);
  await fh.sync();
 }finally{
  await fh.close();
 }
}
async function dismissImmuneIds(dir,ids=[],baseRoot=null){
 return runSerialized(immuneDismissQueues,path.resolve(dir).toLowerCase(),async()=>{
  if(baseRoot&&!isSafeContainedDir(baseRoot,dir))return {ok:true,dismissed:0};
  if(!existsSync(dir))return {ok:true,dismissed:0};
  let dirSt;
  try{dirSt=lstatSync(dir,{bigint:true});}catch{return {ok:true,dismissed:0};}
  if(dirSt.isSymbolicLink()||!dirSt.isDirectory())return {ok:true,dismissed:0};
  const allow=ids==='all'?null:new Set((Array.isArray(ids)?ids:[ids]).map(String));
  let count=0,scanned=0;
  for(const name of readdirSync(dir)){
   if(!name.endsWith('.json'))continue;
   if(++scanned>MAX_IMMUNE_SCAN_FILES)break;
   const full=path.join(dir,name);
   let meta;
   try{meta=JSON.parse(readRegularBoundedSync(full,1024*1024).toString('utf8'));}catch{continue;}
   if(meta?.kind!=='system'||meta.dismissed||(!meta.error_category&&meta.title!=='需要留意'))continue;
   if(allow&&!allow.has(String(meta.id)))continue;
   meta.dismissed=true;meta.read=true;meta.revision=(Number(meta.revision)||0)+1;
   const tmp=`${full}.tmp.${process.pid}.${randomUUID().slice(0,8)}`;
   try{
    await writeFileDurable(tmp,Buffer.from(JSON.stringify(meta),'utf8'));
    const cur=lstatSync(full,{bigint:true});
    if(cur.isSymbolicLink()||!cur.isFile()||cur.nlink>1n)continue;
    await fs.rename(tmp,full);
   }finally{
    await fs.unlink(tmp).catch(()=>{});
   }
   count++;
  }
  immuneCacheMap.delete(dir);
  return {ok:true,dismissed:count};
 });
}

// AI-SPEC: hub.doc-whitelist | 中枢仅允许读写 中枢/AIDEBUG/知识库 下的 .md 文档，严禁路径穿越或改写任何源码文件 | 知识库/02-中枢下钻知识路标与缺陷治本执行计划.md
function resolveKbDoc(relPath){
 if(typeof relPath!=='string'||!relPath.trim())throw Error('文档路径不能为空。');
 if(/[\x00-\x1f\x7f:]/.test(relPath))throw Error('非法文档路径。');
 const normalized=relPath.replaceAll('\\','/').replace(/^\/+/,'');
 if(!normalized.toLowerCase().endsWith('.md'))throw Error('仅支持读写知识库 Markdown (.md) 文档。');
 const segments=normalized.split('/');
 if(segments.some(seg=>!seg||seg==='.'||seg==='..'||/[. ]$/.test(seg)||/^(con|conin\$|conout\$|prn|aux|nul|com[0-9]|lpt[0-9])(?:\s*\.|\s*$)/i.test(seg))||path.isAbsolute(normalized))throw Error('非法文档路径。');
 const full=path.resolve(kbRoot,normalized);
 const rel=path.relative(kbRoot,full);
 if(!rel||rel.startsWith('..')||path.isAbsolute(rel))throw Error('文档路径越界，已拦截。');
 if(existsSync(kbRoot)){
  const kbReal=realpathSync(kbRoot);
  let cursor=path.dirname(full);
  while(!existsSync(cursor)){
   const parent=path.dirname(cursor);
   if(parent===cursor)break;
   cursor=parent;
  }
  const ancestorRel=path.relative(kbReal,realpathSync(cursor));
  if(ancestorRel.startsWith('..')||path.isAbsolute(ancestorRel))throw Error('文档路径存在符号链接越界，已拦截。');
  try{
   if(lstatSync(full).isSymbolicLink())throw Error('禁止读写符号链接文档，已拦截。');
  }catch(e){
   if(e?.code!=='ENOENT')throw e;
  }
 }
 return {full,rel:rel.replaceAll('\\','/')};
}

let kbDocsCache=null;
const shelfFiles=new Map();
function kbTreeSignature(dir=kbRoot,parts=[]){
 if(!existsSync(dir))return '';
 for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  if(entry.isSymbolicLink())continue;
  const full=path.join(dir,entry.name);
  if(entry.isDirectory()){
   if(full!==path.join(kbRoot,'素材库','元件'))kbTreeSignature(full,parts);
  }else if(entry.isFile()&&entry.name.toLowerCase().endsWith('.md')){
   try{
    const st=lstatSync(full,{bigint:true});
    if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n)continue;
    parts.push(`${path.relative(kbRoot,full)}:${st.mtimeMs}:${st.size}`);
   }catch{}
  }
 }
 return parts.join('|');
}
function scanKbDocs(dir=kbRoot,out=[]){
 if(!existsSync(dir))return out;
 for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  if(entry.isSymbolicLink())continue;
  const full=path.join(dir,entry.name);
  if(entry.isDirectory()){
   // Each component guide already has a terminal on the same plane.
   if(full!==path.join(kbRoot,'素材库','元件'))scanKbDocs(full,out);
  }
  else if(entry.isFile()&&entry.name.toLowerCase().endsWith('.md')){
   let st,raw;
   try{
    st=lstatSync(full,{bigint:true});
    if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n||st.size>BigInt(MAX_DOC_BYTES))continue;
    raw=readRegularBoundedSync(full,MAX_DOC_BYTES).toString('utf8');
   }catch{continue;}
   const rel=path.relative(kbRoot,full).replaceAll('\\','/');
   const firstHeading=(raw.match(/^#\s+(.+)$/m)?.[1]||path.basename(entry.name,'.md')).trim();
   const group=rel.includes('/')?rel.split('/')[0]:'顶层';
   out.push({
    id:'kb:'+rel,
    rel,
    title:firstHeading,
    group,
    bytes:Number(st.size),
    updatedAt:new Date(Number(st.mtimeMs)).toISOString(),
    links:[...raw.matchAll(/\[[^\]]+\]\(([^)#]+\.md)(?:#[^)]+)?\)/g)].map(m=>{
     const target=path.posix.normalize(path.posix.join(path.posix.dirname(rel),m[1].replaceAll('\\','/')));
     return target.startsWith('..')?null:target;
    }).filter(Boolean),
   });
  }
 }
 return out;
}
function listKbDocs(){
 const sig=kbTreeSignature(kbRoot);
 if(kbDocsCache&&kbDocsCache.sig===sig)return structuredClone(kbDocsCache.docs);
 const docs=scanKbDocs(kbRoot);
 kbDocsCache={sig,docs};
 return structuredClone(docs);
}

// Independent read-only catalogs. An unavailable registry cannot hide the other shelf.
function shelfFile(file,project){
 const cap=4*1024*1024;
 try{
  const st=lstatSync(file,{bigint:true});
  if(!st.isFile()||st.nlink!==1n||st.size>BigInt(cap))return {};
  const revision=String(st.mtimeNs)+'/'+st.size;
  const hit=shelfFiles.get(file);
  if(hit?.revision===revision)return structuredClone(hit);
  const value={...project(JSON.parse(readRegularBoundedSync(file,cap).toString('utf8'))),revision};
  shelfFiles.set(file,value);
  return structuredClone(value);
 }catch{return {}}
}
function materialDomain(functional){
 const archive=shelfFile(path.resolve(kbRoot,'素材库','全量索引.json'),idx=>{
  if(idx.schema!=='aieyra.materials/1'||!Array.isArray(idx.chapters)||!idx.stats?.totals)return {};
  return {chapters:idx.chapters,stats:idx.stats};
 });
 const s=archive.stats,chapters=(archive.chapters||[]).filter(d=>functional?d.kind==='logic':['ui','motion','review','overview'].includes(d.kind));
 if(functional){
  const f=shelfFile(path.resolve(kbRoot,'功能素材库','catalog.json'),catalog=>{
   const ref=c=>({id:c.id,name:c.name,category:c.category,guide:c.guide.replace(/^中枢\/AIDEBUG\/知识库\//,''),
    exports:[c.source,...(c.exports||c.tools||[]),...(c.aliases||[])]});
   return {categories:catalog.categories,templates:catalog.components.map(ref),roles:catalog.roles.map(ref),tools:catalog.tools.map(ref),cards:functionCards(catalog)};
  });
  const {categories=[],templates=[],roles=[],tools=[],cards=[]}=f;
  return {domain:'dev.functions',title:'功能基建素材库',categories,templates,roles,tools,cards,chapters,
   stats:{functions:templates.length,roles:roles.length,tools:tools.length,totals:{logic:s?.totals.logic}},
   revision:[f.revision,archive.revision].join('|')};
 }
 const lib=shelfFile(uiRegistryPath,({categories,components})=>({categories,components}));
 const stats=s&&{uiComponents:lib.components?.length||0,visual:s.visual,unlisted:s.unlisted,implemented:s.implemented,
  consumerOnly:s.consumerOnly,totals:{ui:s.totals.ui,motion:s.totals.motion,review:s.totals.review}};
 return {domain:'dev.library',title:'UI 基建素材库',categories:lib.categories||[],components:lib.components||[],
  chapters,stats,revision:[lib.revision,archive.revision].join('|')};
}

// The desktop observes static sources in a worker. Only explicit CLI runs may publish proof.
// The renderer can inspect both the embedded map and the floating map. Never
// infer an operator role from a renderer parameter or a confirmation flag.
const viewActions=new Set(['revision','status','module','module_document','domain','doc_read','code_city','source_preview','immune_ledger','request_telemetry']);
function runCultivation(profile,request,evidence,timeoutMs=30000){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./cultivation-worker.mjs',import.meta.url),{
   workerData:{kind:'hub-cultivation',request,profile,evidence},execArgv:[]});
  let settled=false;
  const done=(fn,val)=>{
   if(settled)return;
   settled=true;
   clearTimeout(timer);
   fn(val);
  };
  const timer=setTimeout(()=>{
   void worker.terminate();
   done(resolve,{ok:false,error:'本地协作记录读取超时，请稍后重试'});
  },timeoutMs);
  timer.unref?.();
  worker.once('message',msg=>done(resolve,msg));
  worker.once('error',err=>done(reject,err));
  worker.once('exit',()=>done(resolve,{ok:false,error:'本地协作记录暂不可用'}));
 });
}
// This path belongs to the host. It never takes actions or identities from IPC.
export function refreshLocalMeter(profile){
 if(!samePath(profile,profileDir()))return {ok:true,skipped:true};
 return runCultivation(profile,{op:'meter_changed',project:'os'});
}
// Allowlist-only public projection of readLinkSummary() for renderer visualizers.
// Keeps sampling freshness and aggregate blocking counts while dropping actors,
// titles, paths or arbitrary nested objects.
export function projectLinkView(summary){
 if(!summary||typeof summary!=='object')return null;
 const {office,tasks,reservations,issues,channels,members,observedAt,perception}=summary;
 const safeChannels=channels&&typeof channels==='object'
  ?Object.fromEntries(Object.entries(channels).filter(([k,v])=>typeof k==='string'&&k.length<=32&&Number.isSafeInteger(v)&&v>=0))
  :undefined;
 const rawBlocking=perception?.blocking;
 const hasBlocking=rawBlocking&&typeof rawBlocking==='object'&&
  ['tasks','expiredWithWork','staleAck'].some(k=>Number.isSafeInteger(rawBlocking[k])&&rawBlocking[k]>=0);
 const blocking=hasBlocking?{
  tasks:Number.isSafeInteger(rawBlocking.tasks)&&rawBlocking.tasks>=0?rawBlocking.tasks:0,
  expiredWithWork:Number.isSafeInteger(rawBlocking.expiredWithWork)&&rawBlocking.expiredWithWork>=0?rawBlocking.expiredWithWork:0,
  staleAck:Number.isSafeInteger(rawBlocking.staleAck)&&rawBlocking.staleAck>=0?rawBlocking.staleAck:0,
 }:null;
 const rawOver600=perception?.awaitingAck?.over600Seats;
 const awaitingAck=Number.isSafeInteger(rawOver600)&&rawOver600>=0?{over600Seats:rawOver600}:null;
 const safePerception=blocking||awaitingAck?{...(blocking?{blocking}:{}),...(awaitingAck?{awaitingAck}:{})}:null;
 return {
  office:typeof office==='string'?office:'unconfirmed',
  tasks:Number.isSafeInteger(tasks)&&tasks>=0?tasks:null,
  reservations:Number.isSafeInteger(reservations)&&reservations>=0?reservations:null,
  issues:Number.isSafeInteger(issues)&&issues>=0?issues:null,
  ...(safeChannels?{channels:safeChannels}:{}),
  members:Number.isSafeInteger(members)&&members>=0?members:null,
  ...(typeof observedAt==='string'&&Number.isFinite(Date.parse(observedAt))?{observedAt}:{}),
  ...(safePerception?{perception:safePerception}:{}),
 };
}

// Revision polling must not open the profile again or carry a previous
// snapshot's operations into a new build, isolated window or fallback.
export function createDailyProjection(build,isolated){
 const buildId=build?.build_id,runtime=build?.runtime_digest;
 let cached=null;
 return {
  status(data,now=Date.now()){
   cached=null;
   const revision=data?.workspace?.revision;
   if(isolated||!runtime||!buildId||data?.workspace?.isolated||!Number.isSafeInteger(revision)||revision<=0||
      data?.snapshot?.state!=='pass'||data.resources?.state!=='match'||data.buildId!==buildId||
      data.build?.runtime_digest!==runtime||!data.daily)return null;
   const daily=safeDaily(data.daily,{now,buildId,runtime});
   cached={revision,daily};
   return daily;
  },
  revision(revision,now=Date.now()){
   if(!cached||cached.revision!==revision)return null;
   return safeDaily(cached.daily,{now,buildId,runtime});
  }
 };
}

// The host supplies the real dispatch table. Keep function references local
// so an in-place mock with identical source is still detected on the next read.
export function captureDispatch(handlers,ipcMain,initial=handlers){
 const required=['snapshot','codeProject','codeMap','hub','growthRoom','settingsUpdates'];
 const registered=()=>ipcMain?._invokeHandlers;
 const table=(source=handlers)=>{
  const entries=[...source].map(([id,fn])=>['handler:'+id,fn]);
  const ipc=registered();
  if(ipc instanceof Map)for(const [channel,fn] of ipc)
   if(/^(workspace|extension|link):/.test(channel))entries.push([channel,fn]);
  return entries.sort(([a],[b])=>a<b?-1:a>b?1:0);
 };
 const original=table(initial);
 return ()=>{
  const rows=table(),ipc=registered();
  const complete=required.every(id=>typeof handlers.get(id)==='function'&&
    typeof ipc?.get('workspace:'+id)==='function')&&
    ['link:os-seats','link:growth','extension:invoke'].every(id=>typeof ipc?.get(id)==='function');
  const unchanged=rows.length===original.length&&rows.every(([id,fn],i)=>id===original[i][0]&&fn===original[i][1]);
  const digest=createHash('sha256').update(JSON.stringify(rows.map(([id,fn])=>
   [id,Function.prototype.toString.call(fn)]))).digest('hex');
  return {complete,unchanged,digest,count:rows.length};
 };
}

const launchWitnesses=new WeakMap();
// Electron keeps the frame preload separately from the serialised preferences.
// A missing runtime record must not fall back to the configured file name.
export function mountedPreload(wc){
 const frame=wc._getPreloadScript?.();
 if(frame)return frame.type==='frame'?frame.filePath:null;
 return wc.getLastWebPreferences?.()?.preload??null;
}

export function registerDesktopChain({home,handlers,originals,ipcMain,cache,build,isolated,programView,active}){
 const dispatch=captureDispatch(handlers,ipcMain,originals);
 const actual=mountedPreload(home);
 const main=project(chainFiles.entry);
 const stamp={schema:1,build,isolated,assets:chainAssets(project('.')),
  entryLoaded:!!cache[main]&&samePath(cache[main].filename,main),
  preload:samePath(actual,project(chainFiles.preload))?hash(actual):null};
 const observed={};
 const read=()=>({...stamp,ipc:dispatch(),observed:{...observed}});
 launchWitnesses.set(home,read);
 // Only an already focused, trusted surface can contribute daily evidence.
 // Never open a page, read conversations or take a screenshot here.
 return async()=>{
  let foreground=false,code;
  if(isolated&&!home.isDestroyed()&&stamp.preload){
   // The isolated Code driver owns its scratch project. Only count visible
   // markers, never relay file names, session text or DOM contents.
   try{
    code=await Promise.race([home.executeJavaScript(`(()=>{
     const view=document.querySelector('#code-module-view .code-viewport');
     if(!view?.checkVisibility())return;
     const has=s=>!!view.querySelector(s);
     const feed=document.querySelector('#code-module-view .flow-feed');
     const records=[...feed?.querySelectorAll('.flow-entry[data-role][data-state]')||[]];
     return {mapped:has('.map-network')&&has('.map-file'),readOnly:!has('.code-world [role=button],.code-world button'),
      actors:['executor','workspace'].every(id=>has('.map-step[data-author="'+id+'"]')),
      feed:!!feed?.checkVisibility(),entries:records.length,
      edits:records.filter(el=>el.dataset.role==='executor'&&el.dataset.kind==='file'&&el.querySelector('.flow-file')?.textContent==='aidebug-flow.mjs').length,
      checks:records.filter(el=>el.dataset.role==='workspace'&&el.dataset.kind==='file'&&el.querySelector('.flow-file')?.textContent==='aidebug-flow.mjs').length};
    })()`),new Promise(resolve=>setTimeout(resolve,350))]);
   }catch{}
  }
  if(!isolated&&!home.isDestroyed()){
   try{
    const key=active(),wc=key==='link'||key==='settings'?programView(key).contents:home;
    const page=key==='link'?'link':key==='settings'?'settings':'home';
    const preload={link:'linkPreload',settings:'extension',home:'preload'}[page];
    if(wc.isFocused()&&samePath(mountedPreload(wc),project(chainFiles[preload]))){
     const flags=await Promise.race([wc.executeJavaScript(`(()=>{
      if(document.hidden||!document.hasFocus())return {};
      const visible=s=>!!document.querySelector(s)?.checkVisibility();
      return {foreground:true,eyra:visible('#dock-home[aria-current=page]')&&!!window.aieyra?.snapshot,
       code:visible('#code-module-view .code-viewport')&&!!window.aieyra?.codeMap,
       contacts:visible('#home-inbox')&&visible('#sd-tab-people')&&!!window.aieyra?.growthRoom,
       hub:visible('#hub-view [data-node="hub.growth"] .hg-caption')&&!!window.aieyra?.hub,
       link:visible('.seat[data-program]')&&!!document.querySelector('#activity')&&!!window.linkDesktop?.osSeats,
       settings:visible('#release-version')&&!!window.aieyra?.settingsUpdates};
     })()`),new Promise(resolve=>setTimeout(()=>resolve({}),250))]);
     foreground=!!(flags?.foreground&&wc.isFocused()&&active()===key);
     if(foreground)for(const [id,seen] of Object.entries(flags))if(id!=='foreground'&&seen)observed[id]=true;
    }
   }catch{} // A disappearing surface contributes no evidence.
  }
  return {...read(),foreground,code};
 };
}

export function isolatedChain(home){
 const proof=launchWitnesses.get(home)?.();
 if(!proof?.isolated)throw Error('isolated launch witness unavailable');
 return proof;
}

export function createDesktopHub(build,{exe=project('Aieyra OS.exe'),profile=profileDir(),observer=false}={}){
 const bundled=fileURLToPath(new URL('./network.json',import.meta.url));
 const bundledCity=fileURLToPath(new URL('./code-city.json',import.meta.url));
 let defaultProfile=null;
 try{defaultProfile=profileDir();}catch{}
 const isolated=!defaultProfile||!samePath(profile,defaultProfile);
 const daily=createDailyProjection(build,isolated);
 const immuneDirectory=path.join(profile,'Logs','reports','os');
 let cityCache,bundledCache,signalStamp='',signalCache=null,cultivationBusy=false;
 async function cultivation(request){
  if(cultivationBusy)return {ok:false,error:'正在核对供给记录，请稍后重试'};
  cultivationBusy=true;
  try{
   let evidence=null;
   if(request.op==='verdict'&&request.verdict==='accepted'){
    const status=await readStatus(),record=moduleRecord(status,request.node);
    if(record)evidence={node:record.node.id,build:status.buildId,
     stale:isolated||record.snapshot.state!=='pass'||status.resources?.state!=='match'||status.buildId!==build?.build_id,
     checks:record.checks.map(({id,state,finished})=>({id,state,finished}))};
   }
   const result=await runCultivation(profile,request,evidence);
   if(!isolated&&result?.ok&&request.op==='snapshot'&&request.view==='growth'&&build?.build_id){
    result.data.programs=await readAgentGrowth(path.join(dataDir(),'agent-tests'),build.build_id);
   }
   return result;
  }finally{cultivationBusy=false;}
 }
 async function audit(){
  if(!isolated)return null;
  const file=path.join(profile,telemetryFile);
  try{
   const s=await fs.lstat(file,{bigint:true});
   if(s.isSymbolicLink()||!s.isFile()||s.nlink>1n||s.size>65536n)return null;
   const stamp=s.ino+':'+s.mtimeMs+':'+s.size;
   if(signalStamp===stamp)return signalCache;
   const rawTelemetry=(await readRegularBoundedAsync(file,65536)).toString('utf8');
   const summary=readTelemetry(JSON.parse(rawTelemetry));
   if(summary?.state==='fail'){
    const source='中枢/Agent/protocol-codec.mjs';
    const lines=(await fs.readFile(project(source),'utf8')).split(/\r?\n/);
    const anchors={originator:'spoofed_originator_header','user-agent':'spoofed_user_agent_header','x-codex-*':'spoofed_codex_header',
     additionalProperties:'google_additional_properties_leak',client_metadata:'client_metadata_present',tools:'tool_schema_mutated',
     system:'system_prefix_mutated',history:'history_prefix_diverged',tool_output:'orphan_tool_result_id',store:'responses_store_enabled'};
    summary.sources=summary.latest.fields.map(field=>({field,file:source,line:lines.findIndex(line=>line.includes(anchors[field]))+1})).filter(r=>r.line);
   }
   signalStamp=stamp;signalCache=summary;
   return summary;
  }catch{return null;}
 }
 const monitor=isolated?null:createWorkspaceMonitor({exe,build,snapshotPath:snapshotFile()});
 async function readCity(opening=false){
  if(monitor&&(!opening||monitor.current()))return (await monitor.read()).city;
  const data=await fs.stat(bundledCity);
  if(cityCache?.mtime===data.mtimeMs&&cityCache.size===data.size)return cityCache.city;
  const city=JSON.parse(await fs.readFile(bundledCity,'utf8'));
  cityCache={city,mtime:data.mtimeMs,size:data.size};
  return city;
 }
 const readBundledNetwork=async()=>{
  const st=await fs.stat(bundled);
  if(bundledCache?.mtime===st.mtimeMs&&bundledCache.size===st.size)return bundledCache.network;
  const network=JSON.parse(await fs.readFile(bundled,'utf8'),(_key,ref)=>{
   if(typeof ref?.file==='string'&&Number.isInteger(ref.line))ref.url=pathToFileURL(project(ref.file)).href;
   return ref;
  });
  bundledCache={network,mtime:st.mtimeMs,size:st.size};
  return network;
 };
 const bundledStatus=async(state,published)=>desktopFallback(await readBundledNetwork(),build,state,published);
 function readRuntimeSensing(){
  try{
   if(!storageProfile.rootBound(profile)){
    const marker=storageProfile.readMarker(profile);
    if(marker?.state==='ready'&&marker?.config)storageProfile.bind(path.join(profile,marker.config));
   }
  }catch{}
  return {
   requests:readCoreRequestTelemetry(profile),
   host:readHostResourceTelemetry(profile),
  };
 }
 async function readStatus(opening=false){
  const sensing=readRuntimeSensing();
  const extra={requestTelemetry:sensing.requests,hostTelemetry:sensing.host};
  if(isolated){
   const data=await bundledStatus({state:'unknown',detail:'隔离环境使用随包拓扑'});
   const telemetry=await audit();
   return {...data,telemetry,...extra,workspace:{revision:0,isolated:true}};
  }
  if(opening&&!monitor.current()){
   void monitor.read().catch(()=>{});
   return {...await bundledStatus({state:'unknown',detail:'正在核对工作区'}),...extra,workspace:{revision:0}};
  }
  try{return {...structuredClone((await monitor.read()).status),...extra};}
  catch{return {...await bundledStatus({state:'blocked',detail:'工程正在变更，暂时无法核对，稍后重试'}),...extra,workspace:{revision:0}};}
 }
 const handler=async p=>{
  const action=p?.action||'status';
  if(observer&&!viewActions.has(action)){
   if(action==='cultivation'&&p.request?.op==='snapshot'&&!p.request.refresh){
    const {sid,focus,pages,project='os',view}=p.request;
    if(project!=='os'||view!==undefined&&view!=='growth')return {ok:false,code:'HUB_READ_ONLY',error:'未知的供养快照'};
    return cultivation({op:'snapshot',project,sid,focus,pages,view});
   }
   return {ok:false,code:'HUB_READ_ONLY',error:'中枢只展示运行状态与记录'};
  }
  if(action==='revision'){
   const revision=monitor?.revision()??0;
   if(isolated&&p?.launchWitness===true&&process.env.AIEYRA_UI_COMMANDS)
    return {ok:true,data:{revision,build,isolated,binary:hash(exe)}};
   return {ok:true,data:{revision,daily:daily.revision(revision),...(!monitor?{telemetry:await audit()}:{})}};
  }
  if(action==='status'){
   const data=await readStatus(p?.opening===true);
   data.daily=daily.status(data);
   return {ok:true,data};
  }
  if(action==='request_telemetry')return {ok:true,data:readRuntimeSensing()};
  if(action==='cultivation')return cultivation(p.request||{});
  if(action==='module'){
   const status=await readStatus();
   const data=moduleRecord(status,String(p?.nodeId||''));
   if(data&&status.telemetry?.nodeIds.includes(data.node.id))data.telemetry=status.telemetry;
   if(data&&status.requestTelemetry?.nodeIds?.includes(data.node.id))data.requestTelemetry=status.requestTelemetry;
   if(data&&status.hostTelemetry?.nodeIds?.includes(data.node.id))data.hostTelemetry=status.hostTelemetry;
   if(!data)throw Error('未登记该模块');
   if(data.node.id==='hub.agent-bridge'&&!isolated&&build?.build_id===status.buildId&&status.resources?.state==='match'){
    data.agentFacts=await readAgentFacts(path.join(dataDir(),'agent-tests'),status.buildId);
   }
   if(data.node.id.startsWith('link.')){
    if(isolated){
     data.linkFacts=[['观察范围','隔离窗口，不读取日常办公室']];
     data.linkView={isolated:true};
    }
    else{
     const summary=await readLinkSummary(profile,{liveBuild:build?.build_id||null});
     data.linkView=projectLinkView(summary);
     data.linkFacts=[...linkFacts(summary),['采集时间',new Date(summary.observedAt).toLocaleTimeString('zh-CN',{hour12:false})]];
    }
   }
   return {ok:true,data};
  }
  if(action==='module_document'){
   const {network}=await readStatus(),id=String(p?.nodeId||'');
   if(!network.nodes.some(node=>node.id===id)||!Number.isSafeInteger(p.index)||p.index<0)throw Error('未登记该模块文档');
   return {ok:true,data:moduleDocument(id,p.index)};
  }
  if(action==='domain'){
   const domain=String(p?.domain||'');
   if(domain==='dev.knowledge'||domain==='hub.knowledge'){
    const docs=listKbDocs().filter(d=>!d.rel.startsWith('素材库/')&&!d.rel.startsWith('功能素材库/'));
    return {ok:true,data:{domain:'dev.knowledge',title:'开发知识库',docs}};
   }
   if(['dev.library','hub.library','dev.functions','hub.functions'].includes(domain)){
    const functional=domain.endsWith('.functions');
    const prefix=functional?'功能素材库/':'素材库/';
    const docs=listKbDocs().filter(d=>d.rel.startsWith(prefix));
    return {ok:true,data:{...materialDomain(functional),docs}};
   }
   throw Error('未知的下钻领域：'+domain);
  }
  if(action==='doc_read'){
   const relPath=p?.path||defaultDocForNode(p?.nodeId||'');
   const {full,rel}=resolveKbDoc(relPath);
   let content='';
   let exists=true;
   let revision='missing';
   try{
    const buf=await readRegularBoundedAsync(full,MAX_DOC_BYTES);
    content=buf.toString('utf8');
    revision=createHash('sha256').update(buf).digest('hex');
   }
   catch(e){
    if(e.code==='ENOENT'){exists=false;content=`# ${p?.title||path.basename(rel,'.md')}\n\n> 路标节点：\`${p?.nodeId||rel}\`\n\n- **核心预期**：待补充\n- **承重边界**：待补充\n`;}
    else throw e;
   }
   return {ok:true,data:{path:rel,exists,content,revision}};
  }
  if(action==='doc_write'){
   if(isolated)throw Error('隔离环境的工程文档为只读');
   const relPath=p?.path||defaultDocForNode(p?.nodeId||'');
   const content=typeof p?.content==='string'?p.content:null;
   if(content===null)throw Error('文档内容必须为字符串。');
   if(Buffer.byteLength(content,'utf8')>512*1024)throw Error('文档体积超过 512 KB 上限。');
   const {full,rel}=resolveKbDoc(relPath);
   if(rel.toLowerCase()==='共识/07-协同记录与执行依据.md')throw Error('协同记录由项目维护，桌面只读');
   return runSerialized(docWriteQueues,full.toLowerCase(),async()=>{
    resolveKbDoc(relPath);
    let currentRevision='missing';
    try{
     const curBuf=await readRegularBoundedAsync(full,MAX_DOC_BYTES);
     currentRevision=createHash('sha256').update(curBuf).digest('hex');
    }catch(e){if(e.code!=='ENOENT')throw e;}
    const expected=typeof p?.expected_revision==='string'?p.expected_revision.trim():'';
    if((expected&&currentRevision!==expected)||(!expected&&currentRevision!=='missing')){
     return {ok:false,code:'DOC_CONFLICT',error:'文档已被外部修改，请先刷新或核对后再保存。',data:{path:rel,revision:currentRevision}};
    }
    await fs.mkdir(path.dirname(full),{recursive:true});
    const buf=Buffer.from(content,'utf8');
    const tmp=`${full}.tmp.${process.pid}.${randomUUID().slice(0,8)}`;
    try{
     await writeFileDurable(tmp,buf);
     await fs.rename(tmp,full);
    }finally{
     await fs.unlink(tmp).catch(()=>{});
    }
    kbDocsCache=null;
    const revision=createHash('sha256').update(buf).digest('hex');
    return {ok:true,data:{path:rel,savedAt:new Date().toISOString(),bytes:buf.length,revision}};
   });
  }
  if(action==='code_city'){
   if(!existsSync(bundledCity))return {ok:true,data:null};
   return {ok:true,data:await readCity(p?.opening===true)};
  }
  if(action==='source_preview'){
   const target=String(p?.path||'').replaceAll('\\','/').replace(/^\/+/,'');
   if(!target||target.includes('..')||path.isAbsolute(target)||!existsSync(bundledCity))throw Error('工程索引中没有这份源码。');
   const city=await readCity();
   const item=(city.buildings||[]).find(b=>b.path===target);
   if(!item)throw Error('仅支持只读预览工程索引中登记的源码。');
   const full=path.resolve(repoRoot,target);
   const relPath=path.relative(repoRoot,full).replaceAll('\\','/');
   if(relPath!==target)throw Error('源码路径越界，已拦截。');
   const st=lstatSync(full);
   if(st.isSymbolicLink()||!st.isFile())throw Error('源码路径不可为符号链接或非常规文件。');
   const realRel=path.relative(realpathSync(repoRoot),realpathSync(full));
   if(!realRel||realRel.startsWith('..')||path.isAbsolute(realRel))throw Error('源码真实路径越界，已拦截。');
   const raw=(await readRegularBoundedAsync(full,MAX_PREVIEW_BYTES)).toString('utf8');
   const allLines=raw.split(/\r?\n/);
   const changed=!!item.digest&&createHash('sha256').update(raw).digest('hex')!==item.digest;
   const line=Number.isSafeInteger(p.line)&&!changed?Math.max(1,Math.min(allLines.length,p.line)):1;
   const start=Math.max(0,line-7);
   const preview=allLines.slice(start,start+120).join('\n').slice(0,16384);
   return {ok:true,data:{...item,preview,changed,start:start+1,truncated:start>0||allLines.length>120||preview.length>=16384}};
  }
  if(action==='immune_ledger'){
   return {ok:true,data:readImmuneLedger(immuneDirectory,profile)};
  }
  if(action==='immune_dismiss'){
   const res=await dismissImmuneIds(immuneDirectory,p?.all?'all':(p?.ids||[]),profile);
   return {ok:true,data:{...res,ledger:readImmuneLedger(immuneDirectory,profile)}};
  }
  throw Error('桌面中枢不支持该操作：'+action);
 };
 handler.close=()=>{monitor?.close?.();};
 return handler;
}
