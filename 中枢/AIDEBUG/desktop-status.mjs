import fs from 'node:fs/promises';
import {Worker} from 'node:worker_threads';
import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {defaultDocForNode,moduleDocument,moduleRecord} from './module-ledger.mjs';
import {project} from './project-sources.mjs';
import {createWorkspaceMonitor} from './workspace-monitor.mjs';
import {readLinkSummary,linkFacts} from './link-status.mjs';
import {desktopFallback} from './snapshot.mjs';
import {samePath} from './launch-status.mjs';
import {readTelemetry,telemetryFile} from './runtime-telemetry.mjs';
import {readAgentFacts} from './agent-evidence.mjs';
import {attributeSystemNotice} from './runtime-health.mjs';

const layout=JSON.parse(readFileSync(new URL('../Core/profile.json',import.meta.url),'utf8'));
if(layout.schema!==1||layout.installation!=='AieyraOS-PublicSource'||layout.profile!=='CoreData'||layout.diagnostics!=='AIDEBUG')throw Error('不支持的研发资料布局。');
const base=()=>{const local=process.env.LOCALAPPDATA;if(!local||!path.isAbsolute(local))throw Error('未找到研发本机资料目录。');return path.join(local,layout.installation);};
export const profileDir=()=>path.join(base(),layout.profile);
export const dataDir=()=>path.join(base(),layout.diagnostics);
export const snapshotFile=()=>path.join(dataDir(),'desktop-network.json');

const repoRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const kbRoot=path.resolve(repoRoot,'中枢','AIDEBUG','知识库');
const uiRegistryPath=path.resolve(kbRoot,'素材库','registry.json');

function stripHtmlSummary(raw){
 const text=String(raw||'').trim();
 if(!/<!DOCTYPE\s+html|<html[\s>]/i.test(text))return text;
 const title=text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g,' ').trim()||'';
 const code=text.match(/HTTP\s*(\d{3})|状态码[:：]?\s*(\d{3})/i)?.[1]||'';
 return (code?`HTTP ${code}`:'上游网页响应')+(title?`（${title.slice(0,36)}）`:'');
}
function readImmuneLedger(dir){
 const docsDir=path.join(dir,'documents');
 if(!existsSync(dir))return {total:0,unread:0,clusters:[],byNode:{}};
 const groups=new Map(),byNode={};
 let total=0,unread=0;
 for(const name of readdirSync(dir)){
  if(!name.endsWith('.json'))continue;
  let meta;
  try{meta=JSON.parse(readFileSync(path.join(dir,name),'utf8'));}catch{continue;}
  if(meta?.kind!=='system'||meta.dismissed||(!meta.error_category&&meta.title!=='需要留意'))continue;
  total++;if(!meta.read)unread++;
  let body='';
  try{body=readFileSync(path.join(docsDir,meta.id+'.md'),'utf8');}catch{}
  const clean=stripHtmlSummary(body||meta.title||'系统异常');
  const firstLine=clean.split(/\r?\n/)[0].trim().slice(0,110)||'需要留意';
  const target=attributeSystemNotice(body||meta.title,meta.error_category);
  const category=target.category;
  const fp=target.nodeId+'|'+firstLine.replace(/\d+/g,'#').toLowerCase();
  byNode[target.nodeId]=(byNode[target.nodeId]||0)+1;
  let g=groups.get(fp);
  if(!g){
   g={fingerprint:fp,headline:firstLine,category,nodeId:target.nodeId,nodeLabel:target.label,count:0,unread:0,lastAt:meta.at||'',ids:[]};
   groups.set(fp,g);
  }
  g.count++;if(!meta.read)g.unread++;
  g.ids.push(meta.id);
  if(String(meta.at||'')>String(g.lastAt||''))g.lastAt=meta.at||'';
 }
 const clusters=[...groups.values()].sort((a,b)=>String(b.lastAt).localeCompare(String(a.lastAt)));
 return {total,unread,clusters,byNode};
}
async function dismissImmuneIds(dir,ids=[]){
 if(!existsSync(dir))return {ok:true,dismissed:0};
 const allow=ids==='all'?null:new Set((Array.isArray(ids)?ids:[ids]).map(String));
 let count=0;
 for(const name of readdirSync(dir)){
  if(!name.endsWith('.json'))continue;
  const full=path.join(dir,name);
  let meta;
  try{meta=JSON.parse(readFileSync(full,'utf8'));}catch{continue;}
  if(meta?.kind!=='system'||meta.dismissed||(!meta.error_category&&meta.title!=='需要留意'))continue;
  if(allow&&!allow.has(String(meta.id)))continue;
  meta.dismissed=true;meta.read=true;meta.revision=(Number(meta.revision)||0)+1;
  const tmp=full+'.tmp.'+process.pid+'.'+Date.now();
  await fs.writeFile(tmp,JSON.stringify(meta),'utf8');
  await fs.rename(tmp,full);
  count++;
 }
 return {ok:true,dismissed:count};
}

// AI-SPEC: hub.doc-whitelist | 中枢仅允许读写 中枢/AIDEBUG/知识库 下的 .md 文档，严禁路径穿越或改写任何源码文件 | 知识库/02-中枢下钻知识路标与缺陷治本执行计划.md
function resolveKbDoc(relPath){
 if(typeof relPath!=='string'||!relPath.trim())throw Error('文档路径不能为空。');
 const normalized=relPath.replaceAll('\\','/').replace(/^\/+/,'');
 if(!normalized.toLowerCase().endsWith('.md'))throw Error('仅支持读写知识库 Markdown (.md) 文档。');
 if(normalized.includes('..')||path.isAbsolute(normalized))throw Error('非法文档路径。');
 const full=path.resolve(kbRoot,normalized);
 const rel=path.relative(kbRoot,full);
 if(!rel||rel.startsWith('..')||path.isAbsolute(rel))throw Error('文档路径越界，已拦截。');
 return {full,rel:rel.replaceAll('\\','/')};
}

function listKbDocs(dir=kbRoot,out=[]){
 if(!existsSync(dir))return out;
 for(const entry of readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  const full=path.join(dir,entry.name);
  if(entry.isDirectory()){
   // Each component guide already has a terminal on the same plane.
   if(full!==path.join(kbRoot,'素材库','元件'))listKbDocs(full,out);
  }
  else if(entry.isFile()&&entry.name.toLowerCase().endsWith('.md')){
   const rel=path.relative(kbRoot,full).replaceAll('\\','/');
   const st=statSync(full);
   const raw=readFileSync(full,'utf8');
   const firstHeading=(raw.match(/^#\s+(.+)$/m)?.[1]||path.basename(entry.name,'.md')).trim();
   const group=rel.includes('/')?rel.split('/')[0]:'顶层';
   out.push({
    id:'kb:'+rel,
    rel,
    title:firstHeading,
    group,
    bytes:st.size,
    updatedAt:st.mtime.toISOString(),
    links:[...raw.matchAll(/\[[^\]]+\]\(([^)#]+\.md)(?:#[^)]+)?\)/g)].map(m=>{
     const target=path.posix.normalize(path.posix.join(path.posix.dirname(rel),m[1].replaceAll('\\','/')));
     return target.startsWith('..')?null:target;
    }).filter(Boolean),
   });
  }
 }
 return out;
}

function loadUiLibrary(){
 if(!existsSync(uiRegistryPath))return {categories:[],components:[]};
 return JSON.parse(readFileSync(uiRegistryPath,'utf8'));
}

// The desktop observes static sources in a worker. Only explicit CLI runs may publish proof.
// The renderer can inspect both the embedded map and the floating map. Never
// infer an operator role from a renderer parameter or a confirmation flag.
const viewActions=new Set(['revision','status','module','module_document','domain','doc_read','code_city','source_preview','immune_ledger']);
function runCultivation(profile,request,evidence){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./cultivation-worker.mjs',import.meta.url),{
   workerData:{kind:'hub-cultivation',request,profile,evidence},execArgv:[]});
  worker.once('message',resolve);worker.once('error',reject);
  worker.once('exit',()=>resolve({ok:false,error:'本地协作记录暂不可用'}));
 });
}
// This path belongs to the host. It never takes actions or identities from IPC.
export function refreshLocalMeter(profile){
 if(!samePath(profile,profileDir()))return {ok:true,skipped:true};
 return runCultivation(profile,{op:'meter_changed',project:'os'});
}
export function createDesktopHub(build,{exe=project('Aieyra OS.exe'),profile=profileDir(),observer=false}={}){
 const bundled=fileURLToPath(new URL('./network.json',import.meta.url));
 const bundledCity=fileURLToPath(new URL('./code-city.json',import.meta.url));
 const isolated=!samePath(profile,profileDir());
 const immuneDirectory=path.join(profile,'Logs','reports','os');
 let cityCache,signalStamp='',signalCache=null,cultivationBusy=false;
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
   return await runCultivation(profile,request,evidence);
  }finally{cultivationBusy=false;}
 }
 async function audit(){
  if(!isolated)return null;
  const file=path.join(profile,telemetryFile);
  try{
   const s=await fs.lstat(file);
   if(!s.isFile()||s.size>65536)return null;
   const stamp=s.ino+':'+s.mtimeMs+':'+s.size;
   if(signalStamp===stamp)return signalCache;
   const summary=readTelemetry(JSON.parse(await fs.readFile(file,'utf8')));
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
 const bundledStatus=async(state,published)=>desktopFallback(JSON.parse(await fs.readFile(bundled,'utf8'),(_key,ref)=>{
  if(typeof ref?.file==='string'&&Number.isInteger(ref.line))ref.url=pathToFileURL(project(ref.file)).href;
  return ref;
 }),build,state,published);
 async function readStatus(opening=false){
  if(isolated){
   const data=await bundledStatus({state:'unknown',detail:'隔离环境使用随包拓扑'});
   const telemetry=await audit();
   return {...data,telemetry,workspace:{revision:0,isolated:true}};
  }
  if(opening&&!monitor.current()){
   void monitor.read().catch(()=>{});
   return {...await bundledStatus({state:'unknown',detail:'正在核对工作区'}),workspace:{revision:0}};
  }
  try{return structuredClone((await monitor.read()).status);}
  catch{return {...await bundledStatus({state:'blocked',detail:'工程正在变更，暂时无法核对，稍后重试'}),workspace:{revision:0}};}
 }
 return async p=>{
  const action=p?.action||'status';
  if(observer&&!viewActions.has(action)){
   if(action==='cultivation'&&p.request?.op==='snapshot'&&!p.request.refresh){
    const {sid,focus,pages}=p.request;
    return cultivation({op:'snapshot',project:'os',sid,focus,pages});
   }
   return {ok:false,code:'HUB_READ_ONLY',error:'中枢只展示运行状态与记录'};
  }
  if(action==='revision')return {ok:true,data:monitor?{revision:monitor.revision()}:{revision:0,telemetry:await audit()}};
  if(action==='status')return {ok:true,data:await readStatus(p?.opening===true)};
  if(action==='cultivation')return cultivation(p.request||{});
  if(action==='module'){
   const status=await readStatus();
   const data=moduleRecord(status,String(p?.nodeId||''));
   if(data&&status.telemetry?.nodeIds.includes(data.node.id))data.telemetry=status.telemetry;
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
     const summary=await readLinkSummary(profile);
     const {office,tasks,reservations,issues,channels,members}=summary;
     data.linkView={office,tasks,reservations,issues,channels,members};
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
    const docs=listKbDocs();
    return {ok:true,data:{domain:'dev.knowledge',title:'开发知识库',docs}};
   }
   if(domain==='dev.library'||domain==='hub.library'){
    const lib=loadUiLibrary();
    return {ok:true,data:{domain:'dev.library',title:'UI 基建素材库',categories:lib.categories||[],components:lib.components||[]}};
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
    const buf=await fs.readFile(full);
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
   if(rel==='共识/07-协同记录与执行依据.md')throw Error('协同记录由项目维护，桌面只读');
   if(typeof p?.expected_revision==='string'&&p.expected_revision){
    let currentRevision='missing';
    try{
     const curBuf=await fs.readFile(full);
     currentRevision=createHash('sha256').update(curBuf).digest('hex');
    }catch(e){if(e.code!=='ENOENT')throw e;}
    if(currentRevision!==p.expected_revision){
     return {ok:false,code:'DOC_CONFLICT',error:'文档已被外部修改，请先刷新或核对后再保存。',data:{path:rel,revision:currentRevision}};
    }
   }
   await fs.mkdir(path.dirname(full),{recursive:true});
   const buf=Buffer.from(content,'utf8');
   const tmp=full+'.tmp.'+process.pid+'.'+Date.now();
   await fs.writeFile(tmp,buf);
   await fs.rename(tmp,full);
   const revision=createHash('sha256').update(buf).digest('hex');
   return {ok:true,data:{path:rel,savedAt:new Date().toISOString(),bytes:buf.length,revision}};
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
   const raw=await fs.readFile(full,'utf8');
   const allLines=raw.split(/\r?\n/);
   const changed=!!item.digest&&createHash('sha256').update(raw).digest('hex')!==item.digest;
   const line=Number.isSafeInteger(p.line)&&!changed?Math.max(1,Math.min(allLines.length,p.line)):1;
   const start=Math.max(0,line-7);
   const preview=allLines.slice(start,start+120).join('\n').slice(0,16384);
   return {ok:true,data:{...item,preview,changed,start:start+1,truncated:start>0||allLines.length>120||preview.length>=16384}};
  }
  if(action==='immune_ledger'){
   return {ok:true,data:readImmuneLedger(immuneDirectory)};
  }
  if(action==='immune_dismiss'){
   const res=await dismissImmuneIds(immuneDirectory,p?.all?'all':(p?.ids||[]));
   return {ok:true,data:{...res,ledger:readImmuneLedger(immuneDirectory)}};
  }
  throw Error('桌面中枢不支持该操作：'+action);
 };
}
