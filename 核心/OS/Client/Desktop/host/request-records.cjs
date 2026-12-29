// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; OFFICIAL_HOST; num; readLedger; sessionsRoot; allRows; summarize; group; local; session; scoped; forWorkspace
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/request-records.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// 设置 · 请求记录：本机账本是 Core 为每个请求追加的 usage.jsonl，只含 Aieyra OS 自己发出的请求。
// 账号站日志覆盖整个账号（其他 Key、其他设备），只作参考，不计入这里的任何统计。
const fs=require('node:fs'),path=require('node:path');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
const OFFICIAL_HOST=new URL(require('../../../Contracts/official-services.json').gateway).hostname,MAX_FILE=16<<20;
const MAX_SCAN_SESSIONS=512,MAX_SCAN_ROWS=200000;
const OPEN_NOFOLLOW_RDONLY=(fs.constants?.O_RDONLY??0)|(fs.constants?.O_NOFOLLOW||0)|(fs.constants?.O_NONBLOCK||0);
const num=v=>Number.isFinite(Number(v))?Number(v):0;
const compareAt=(a,b)=>{
 const ta=Date.parse(a?.at||''),tb=Date.parse(b?.at||'');
 const fa=Number.isFinite(ta),fb=Number.isFinite(tb);
 if(fa&&fb&&ta!==tb)return ta-tb;
 if(fa!==fb)return fa?1:-1;
 return String(a?.at||'').localeCompare(String(b?.at||''));
};
const timingFields=['queue_ms','prepare_ms','connection_ms','first_byte_ms','first_event_ms','reasoning_ms','text_ms'];
const OUTCOMES=new Set(['succeeded','retried','failed','cancelled','stream_error','unknown']);
const USAGE_STATUSES=new Set(['reported','estimated','unknown']);
const MAX_LEDGER_CACHE=256;
const ledgerCache=new Map();
function cacheLedger(file,entry){
 ledgerCache.delete(file);
 ledgerCache.set(file,entry);
 while(ledgerCache.size>MAX_LEDGER_CACHE)ledgerCache.delete(ledgerCache.keys().next().value);
}
function safeCategory(value){
 return typeof value==='string'&&/^[a-z0-9_.-]{1,64}$/.test(value)?value:null;
}
function readLedgerFileSync(file){
 const stat=fs.lstatSync(file,{bigint:true});
 if(stat.isSymbolicLink()||!stat.isFile()||stat.nlink>1n||stat.size>BigInt(MAX_FILE))return null;
 const stamp=`${stat.ino}:${stat.mtimeMs}:${stat.size}`;
 const cached=ledgerCache.get(file);
 if(cached&&cached.stamp===stamp){
  cacheLedger(file,cached);
  return {stamp,rows:cached.rows,cached:true};
 }
 const fd=fs.openSync(file,OPEN_NOFOLLOW_RDONLY);
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.dev!==stat.dev||fst.ino!==stat.ino||fst.size>BigInt(MAX_FILE))return null;
  const chunks=[];let total=0;const buf=Buffer.allocUnsafe(65536);
  for(;;){
   const n=fs.readSync(fd,buf,0,buf.length,null);
   if(n<=0)break;
   total+=n;
   if(total>MAX_FILE)return null;
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return {stamp,text:Buffer.concat(chunks,total).toString('utf8'),cached:false};
 }finally{fs.closeSync(fd);}
}
// Do not expose internal invocation IDs in the renderer payload. Cached
// records keep identity across both generations of the rotated ledger.
const imageSources=new WeakMap();
function readLedger(dir,session){
 try{checkPath(dir);}catch{return [];}
 const rows=[],images=new Map();
 for(const name of ['usage.old.jsonl','usage.jsonl']){
  const file=path.join(dir,name);let loaded;
  try{loaded=readLedgerFileSync(file);}catch{ledgerCache.delete(file);continue;}
  if(!loaded){ledgerCache.delete(file);continue;}
  // Cache parsed rows strictly by file mtime+size (never session alias) so alternating
  // local()/scoped() calls reuse the in-memory rows without re-reading disk.
  const stamp=loaded.stamp;
  let fileRows;
  if(loaded.cached){
   fileRows=loaded.rows;
  }else{
   const text=loaded.text;
   fileRows=[];
   for(const line of text.split('\n')){
    if(!line.trim())continue;let v;try{v=JSON.parse(line);}catch{continue;}const u=v?.usage;if(!u||!u.at)continue;
    const validInput=Number.isSafeInteger(u.input_tokens)&&u.input_tokens>=0;
    const validOutput=Number.isSafeInteger(u.output_tokens)&&u.output_tokens>=0;
    const incompleteUsage=!validInput||!validOutput;
    const rawReported=u.usage_reported===true&&!incompleteUsage;
    const rawEstimated=u.usage_estimated===true&&!incompleteUsage;
    const explicitStatus=USAGE_STATUSES.has(u.usage_status)?u.usage_status:null;
    // Never count half-missing or negative token rows as reported/estimated; align with cultivation ledger truth.
    const usageStatus=incompleteUsage?'unknown':explicitStatus||(rawReported?'reported':rawEstimated?'estimated':'unknown');
    const kind=String(u.kind||'');
    const retryMatch=kind.includes(':retry:')?kind.split(':retry:')[1]:'';
    const outcome=OUTCOMES.has(u.outcome)?u.outcome:(kind.includes(':retry:')?'retried':'unknown');
    const errorCategory=safeCategory(u.error_category)||safeCategory(retryMatch);
    const attempt=Number.isSafeInteger(u.attempt)&&u.attempt>=1?u.attempt:null;
    const httpStatus=Number.isSafeInteger(u.http_status)&&u.http_status>=100&&u.http_status<=599?u.http_status:null;
    const validReasoning=Number.isSafeInteger(u.reasoning_tokens)&&u.reasoning_tokens>=0;
    const row={session:String(v.session||''),task:String(v.task||''),role:String(v.role||''),at:String(u.at),host:String(u.host||''),model:String(u.model||''),kind,
     outcome,error_category:errorCategory,attempt,partial_output:u.partial_output===true,http_status:httpStatus,usage_status:usageStatus,
     input:validInput?u.input_tokens:0,output:validOutput?u.output_tokens:0,cached:u.cached_tokens==null?null:num(u.cached_tokens),reasoning:validReasoning?u.reasoning_tokens:null,
     reported:usageStatus==='reported',estimated:usageStatus==='estimated',duration_ms:Math.max(0,num(u.duration_ms))};
    // Preserve the difference between a real zero and a malformed or
    // incomplete count before the legacy numeric display fallback loses it.
    if(incompleteUsage)row.incompleteUsage=true;
    if(kind==='image_gen'&&typeof u.source_id==='string'&&u.source_id.length>0&&u.source_id.length<=1024)
     imageSources.set(row,u.source_id);
    if(kind==='iris_chat'){
     if(Number.isSafeInteger(u.context_window)&&u.context_window>0)row.contextWindow=u.context_window;
     if(Number.isSafeInteger(u.context_target)&&u.context_target>0)row.contextTarget=u.context_target;
    }
    if(row.cached!=null&&(!Number.isSafeInteger(u.cached_tokens)||row.cached<0||row.cached>row.input))row.cached=null;
    if(Number.isSafeInteger(u.safety_tokens)&&u.safety_tokens>=0)row.safety=u.safety_tokens;
    if(u.server_tool_use){
     const t=u.server_tool_use;
     row.serverTools={search:num(t.tool_search),fetch:num(t.tool_fetch),image:num(t.tool_image_search),webSearchRequests:num(t.web_search_requests),webFetchRequests:num(t.web_fetch_requests)};
    }
    if(u.service_requests===1&&['deepseek_search','deepseek_fetch'].includes(row.kind))row.serviceRequests=1;
    if(u.adapter){
     const stampObj={};
     for(const key of ['base','enhancement','package']){
      const id=u.adapter[key];
      if(typeof id==='string'&&/^[a-z0-9_.-]{1,128}@(\d+\.\d+\.\d+|[a-f0-9]{64})$/.test(id))stampObj[key]=id;
     }
     if(stampObj.base)row.adapter=stampObj;
    }
    if(u.timing){
     for(const field of timingFields){
      const ms=u.timing[field];
      if(!Number.isSafeInteger(ms)||ms<0)continue;
      row.timing??={};
      row.timing[field]=ms;
     }
    }
    fileRows.push(row);
   }
   cacheLedger(file,{stamp,rows:fileRows});
  }
  const fallback=String(session||'');
  for(const row of fileRows){
   const item=row.session||!fallback?row:{...row,session:fallback};
   const source=imageSources.get(row);
   if(source){
    const key=JSON.stringify([item.session,item.task,source]),index=images.get(key);
    if(index!==undefined){
     const prior=rows[index];
     if(!prior.reported||item.reported)rows[index]={...item,at:prior.at};
     continue;
    }
    images.set(key,rows.length);
   }
   rows.push(item);
  }
 }
 return rows;
}
function sessionsRoot(dataDir){return path.join(require('../../../Contracts/storage/paths.cjs').root(dataDir,'tasks'),'os-tasks');}
function safeSessionDirs(root,maxDirs=MAX_SCAN_SESSIONS){
 try{checkPath(root);}catch{return [];}
 let rootStat;
 try{rootStat=fs.lstatSync(root,{bigint:true});}catch{return [];}
 if(rootStat.isSymbolicLink()||!rootStat.isDirectory())return [];
 let entries=[];
 try{entries=fs.readdirSync(root,{withFileTypes:true});}catch{return [];}
 const dirs=[];
 for(const d of entries){
  if(d.isSymbolicLink()||!d.isDirectory())continue;
  const full=path.join(root,d.name);
  try{
   const st=fs.lstatSync(full,{bigint:true});
   if(st.isSymbolicLink()||!st.isDirectory())continue;
   dirs.push({name:d.name,full,mtimeMs:Number(st.mtimeMs)});
  }catch{}
 }
 if(dirs.length>maxDirs){
  dirs.sort((a,b)=>b.mtimeMs-a.mtimeMs||a.name.localeCompare(b.name));
  return dirs.slice(0,maxDirs);
 }
 return dirs;
}
function ledgerVersion(dataDir){
 const root=sessionsRoot(dataDir),stamp=require('node:crypto').createHash('sha256');
 const convDir=require('../../../Contracts/storage/paths.cjs').root(dataDir,'conversations');
 const folders=[];
 try{checkPath(convDir);folders.push(convDir);}catch{}
 folders.push(...safeSessionDirs(root).map(d=>d.full).sort());
 for(const dir of folders)for(const name of ['usage.old.jsonl','usage.jsonl']){
  try{
   const file=path.join(dir,name),stat=fs.lstatSync(file,{bigint:true});
   if(stat.isSymbolicLink()||!stat.isFile()||stat.nlink>1n)continue;
   stamp.update(JSON.stringify([file,Number(stat.mtimeMs),Number(stat.size)]));
  }catch{}
 }
 return stamp.digest('hex');
}
function allRows(dataDir,includeConversations=true){
 const root=sessionsRoot(dataDir);
 const out=[];
 for(const dir of safeSessionDirs(root)){
  const list=readLedger(dir.full,dir.name);
  for(const row of list){
   out.push(row);
   if(out.length>=MAX_SCAN_ROWS)return out;
  }
 }
 if(includeConversations){
  const list=readLedger(require('../../../Contracts/storage/paths.cjs').root(dataDir,'conversations'),'unattributed');
  for(const row of list){
   out.push(row);
   if(out.length>=MAX_SCAN_ROWS)break;
  }
 }
 return out;
}
function summarize(rows){
 const outcomes={succeeded:0,retried:0,failed:0,cancelled:0,stream_error:0,unknown:0};
 const s={requests:rows.length,samples:rows.length,input:0,output:0,reportedInput:0,reportedOutput:0,estimatedInput:0,estimatedOutput:0,cached:0,cacheReported:0,cacheInput:0,estimated:0,reported:0,unknown:0,partialOutputs:0,reasoning:null,reasoningComplete:false,outcomes,recovery:{recovered:false,trailingSucceeded:0,priorHardFaults:0,recoveredRetries:0},latestAt:null};
 const services=rows.filter(r=>r.serviceRequests);
 if(services.length){
  s.directSearch=services.filter(r=>r.kind==='deepseek_search').length;
  s.directFetch=services.length-s.directSearch;
  rows=rows.filter(r=>!r.serviceRequests);s.samples=rows.length;
 }
 const chat=rows.filter(r=>r.kind!=='image_gen');
 s.cacheSamples=chat.length;
 let latestMs=-1,recoveredRetries=0;
 const ordered=[];
 for(let i=0;i<rows.length;i++){
  const r=rows[i];
  const outcome=OUTCOMES.has(r.outcome)?r.outcome:'unknown';
  outcomes[outcome]++;
  if(r.partial_output===true)s.partialOutputs++;
  if(outcome==='succeeded'&&Number.isSafeInteger(r.attempt)&&r.attempt>1)recoveredRetries++;
  const atMs=typeof r.at==='string'?Date.parse(r.at):NaN;
  if(Number.isFinite(atMs)&&atMs>latestMs){latestMs=atMs;s.latestAt=new Date(atMs).toISOString();}
  ordered.push({outcome,atMs:Number.isFinite(atMs)?atMs:i,idx:i});
  const usageStatus=USAGE_STATUSES.has(r.usage_status)?r.usage_status:(r.reported?'reported':r.estimated?'estimated':'unknown');
  if(r.kind==='image_gen'){
   const image=s.image??={samples:0,reported:0,estimated:0,unknown:0,input:0,output:0};
   image.samples++;image[usageStatus]++;
   if(usageStatus!=='unknown'){image.input+=r.input;image.output+=r.output;}
  }
  if(usageStatus==='reported'){
   s.reported++;s.input+=r.input;s.output+=r.output;s.reportedInput+=r.input;s.reportedOutput+=r.output;
  }else if(usageStatus==='estimated'){
   s.estimated++;s.input+=r.input;s.output+=r.output;s.estimatedInput+=r.input;s.estimatedOutput+=r.output;
  }else{
   s.unknown++;
  }
  if(usageStatus==='reported'&&r.serverTools){
   s.serverTools??={search:0,fetch:0,image:0,webSearchRequests:0,webFetchRequests:0};
   for(const k of Object.keys(s.serverTools))s.serverTools[k]+=num(r.serverTools[k]);
  }
  if(usageStatus==='reported'&&r.safety!=null)s.safety=(s.safety||0)+r.safety;
  if(r.kind!=='image_gen'&&usageStatus==='reported'&&r.cached!=null){s.cached+=r.cached;s.cacheReported++;s.cacheInput+=r.input;}
  if(r.kind!=='image_gen'&&usageStatus==='reported'&&r.reasoning!=null)s.reasoning=(s.reasoning||0)+r.reasoning;
 }
 ordered.sort((a,b)=>a.atMs-b.atMs||a.idx-b.idx);
 let trailingSucceeded=0;
 for(let i=ordered.length-1;i>=0;i--){
  if(ordered[i].outcome==='succeeded')trailingSucceeded++;
  else break;
 }
 const priorHardFaults=outcomes.failed+outcomes.stream_error;
 s.recovery={
  recovered:priorHardFaults>0&&trailingSucceeded>=3,
  trailingSucceeded,
  priorHardFaults,
  recoveredRetries,
 };
 s.complete=!!rows.length&&s.reported===rows.length;s.cacheComplete=!!chat.length&&chat.every(r=>(r.usage_status==='reported'||(!r.usage_status&&r.reported))&&r.cached!=null);s.reasoningComplete=!!chat.length&&chat.every(r=>(r.usage_status==='reported'||(!r.usage_status&&r.reported))&&r.reasoning!=null);
 s.cacheRate=s.cacheInput>0?Math.min(100,Math.round(s.cached/s.cacheInput*10000)/100):null;return s;
}
function group(rows,key){
 const map=new Map();
 for(const r of rows){const k=r[key]||'';if(!map.has(k))map.set(k,[]);map.get(k).push(r);}
 return [...map].map(([name,list])=>({name,...summarize(list)})).sort((a,b)=>b.requests-a.requests);
}
// 分页前先按模型、角色筛选；总计与分组始终覆盖整个 OS，命中率只用报告了缓存的请求做分母。
function local(dataDir,{page=1,page_size=50,model='',role='',start=0,end=0}={}){
 const from=Number(start)*1000,to=Number(end)*1000;
 const all=allRows(dataDir).filter(r=>{const at=Date.parse(r.at);return (!from||at>=from)&&(!to||at<=to);}),rows=all.filter(r=>(!model||r.model===model)&&(!role||r.role===role)).sort((a,b)=>compareAt(b,a));
 const size=Math.min(200,Math.max(1,Math.floor(page_size)||50)),offset=(Math.max(1,Math.floor(page)||1)-1)*size;
 return {ok:true,total:rows.length,page:Math.floor(offset/size)+1,page_size:size,summary:summarize(all),filtered:summarize(rows),models:group(all,'model'),roles:group(all,'role'),rows:rows.slice(offset,offset+size)};
}
// 用量信息窗：只读当前会话一个目录，不扫全部历史。
function session(dataDir,{session:id=''}={}){
 const name=String(id);if(!name||name!==path.basename(name)||name==='.'||name==='..'||!/^[A-Za-z0-9._-]{1,128}$/.test(name))throw Error('会话编号无效');
 const rows=readLedger(path.join(sessionsRoot(dataDir),name),name).sort(compareAt);
 return {ok:true,summary:summarize(rows),models:group(rows,'model'),roles:group(rows,'role'),recent:rows.slice(-200)};
}
// AI-NODE: desktop.records | 本机账本 | local / readLedger | eyra.records, pages.requests, topbar.usage.source
// Host-side consumers only. Never expose raw rows through an Agent endpoint.
// A project is a background conversation. Reuse the ledger cache and the
// same run boundary as requests_sessions. No raw records leave this call.
function irisUsage(dataDir,session,since){
 if(!session||session==='*')throw Error('缺少 Iris 项目会话');
 const dir=require('../../../Contracts/storage/paths.cjs').root(dataDir,'conversations');
 const rows=readLedger(dir,'').filter(r=>r.session===session&&Date.parse(r.at)>=since);
 const chat=rows.filter(r=>r.kind==='iris_chat'&&(r.reported||r.estimated)).sort(compareAt).at(-1);
 const context=chat?{tokens:chat.input,model_window:chat.contextWindow,target:chat.contextTarget,estimated:chat.estimated,last_input:true}:null;
 return {summary:summarize(rows),context};
}
module.exports={irisUsage,OFFICIAL_HOST,readLedger,summarize,local,session,allRows,ledgerVersion};

// Detail-only scan. Legacy rows are attributed through Core's durable membership;
// unrecoverable old ownership is kept explicitly unknown, never guessed by role.
function rangeBounds(range,startedAt=0,now=Date.now()){
 const d=new Date(now);
 if(range==='run'){
  const start=Number(startedAt)>0?Number(startedAt):0;
  return {start,end:0};
 }
 if(range==='48h')return {start:now-48*60*60*1000,end:now};
 if(range==='today'){
  const start=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
  return {start,end:0};
 }
 if(range==='week'){
  const day=(d.getDay()+6)%7;
  const start=new Date(d.getFullYear(),d.getMonth(),d.getDate()-day).getTime();
  return {start,end:0};
 }
 if(range==='month'){
  const start=new Date(d.getFullYear(),d.getMonth(),1).getTime();
  return {start,end:0};
 }
 return {start:0,end:0};
}
function isCompletelyUncached(row){
 if(!row)return true;
 // Failed 0/0 receipts carry no billable usage and pollute cache charts.
 if(!row.reported&&!row.estimated&&row.input===0&&row.output===0)return true;
 if(row.kind==='image_gen')return false;
 // Retain the optional legacy filter for explicit callers only.
 if(row.reported&&row.cached===0)return true;
 return false;
}
// Build the two-day chart from all scoped requests before trimming the
// detail rows. Preserve unknown cache counts separately from real misses.
function hourlyUsage(rows){
 const groups=new Map();
 for(const r of rows){
  if(r.kind==='image_gen'||r.serviceRequests||!(r.reported||r.estimated))continue;
  const t=new Date(r.at);
  if(!Number.isFinite(t.getTime()))continue;
  const known=r.reported&&r.cached!=null;
  const key=[t.getFullYear(),t.getMonth(),t.getDate(),t.getHours(),t.getTimezoneOffset(),known].join('-');
  let b=groups.get(key);
  if(!b){
   b={at:r.at,input:0,output:0,cached:known?0:null,reported:known,estimated:false,duration_ms:0,requests:0};
   groups.set(key,b);
  }
  b.input+=r.input;b.output+=r.output;b.duration_ms+=r.duration_ms;b.requests++;
  b.reported ||= r.reported;b.estimated ||= r.estimated;
  if(known)b.cached+=r.cached;
 }
 return [...groups.values()].sort(compareAt);
}
function scoped(dataDir,{session:id='*',range='all',since=0,exclude_uncached=false}={},catalog=[]){
 const tasks=new Map(catalog.flatMap(s=>(s.roles||[]).map(r=>[r.id,{id:s.id,name:r.name}])));
 const conversations=readLedger(require('../../../Contracts/storage/paths.cjs').root(dataDir,'conversations'),'').map(r=>({...r,session:r.session||tasks.get(r.task)?.id||'unattributed',role:tasks.get(r.task)?.name||r.role}));
 const homeRows=allRows(dataDir,false),homeScopes=new Set(homeRows.map(r=>r.session));
 const allRaw=[...homeRows,...conversations].sort(compareAt);
 const {start,end}=rangeBounds(range,since);
 const ranged=allRaw.filter(r=>{
  const at=Date.parse(r.at);
  if(start&&(!Number.isFinite(at)||at<start))return false;
  if(end&&(!Number.isFinite(at)||at>end))return false;
  return true;
 });
 const labels=new Map(catalog.map(s=>[s.id,s.title]));
 const sessions=group(ranged,'session').map(s=>({...s,id:s.name,title:s.name==='unattributed'?'早期未归属记录':(labels.get(s.name)||(homeScopes.has(s.name)?'Eyra':'已删除会话'))+' · '+s.name.slice(0,8)}));
 for(const s of catalog)if(!sessions.some(row=>row.id===s.id))sessions.push({id:s.id,title:s.title+' · '+s.id.slice(0,8),...summarize([])});
 const sessionRows=id==='*'?ranged:ranged.filter(r=>r.session===id);
 const excludedUncached=exclude_uncached?sessionRows.filter(isCompletelyUncached).length:0;
 const rows=exclude_uncached?sessionRows.filter(r=>!isCompletelyUncached(r)):sessionRows;
 const recentLimit=range==='run'?200:range==='today'?400:1200;
 return {ok:true,session:id,range,since:start,excluded_uncached:excludedUncached,summary:summarize(rows),sessions,models:group(rows,'model'),roles:group(rows,'role'),recent:rows.slice(-recentLimit),...(range==='48h'?{hourly:hourlyUsage(rows)}:{})};
}
module.exports.scoped=scoped;

// Only the request may use the current runtime alias. Historical ledger rows
// keep their recorded owner, including old runtime scopes we cannot recover.
function forWorkspace(dataDir,params={},catalog=[],current={}){
 const range=['run','today','48h','week','month','all'].includes(params.range)?params.range:'all';
 const requested=String(params.session||'*'),scope=current.link?.scope;
 // Today/week/month/all aggregate across the whole OS unless an explicit non-default scope is requested.
 const id=range==='run'?(scope&&requested===current.session_id?scope:requested):(params.scope_only===true?(scope&&requested===current.session_id?scope:requested):'*');
 const positive=v=>Number.isFinite(Number(v))&&Number(v)>0?Number(v):0;
 const since=positive(params.since)||positive(current.started_at);
 const sessions=[...catalog];
 if(scope&&!sessions.some(s=>s.id===scope))sessions.push({id:scope,title:'Eyra',roles:[]});
 return {...scoped(dataDir,{session:id,range,since,exclude_uncached:params.exclude_uncached===true},sessions),session:requested,scope:id};
}
module.exports.forWorkspace=forWorkspace;
