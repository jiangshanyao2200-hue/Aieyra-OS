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
const OFFICIAL_HOST=new URL(require('../../../Contracts/official-services.json').gateway).hostname,MAX_FILE=16<<20;
const num=v=>Number.isFinite(Number(v))?Number(v):0;
const timingFields=['queue_ms','prepare_ms','connection_ms','first_byte_ms','first_event_ms','reasoning_ms','text_ms'];
const ledgerCache=new Map();
function readLedger(dir,session){
 const rows=[];
 for(const name of ['usage.old.jsonl','usage.jsonl']){
  const file=path.join(dir,name);let stat;
  try{stat=fs.statSync(file);if(stat.size>MAX_FILE)continue;}catch{continue;}
  const stamp=`${stat.mtimeMs}:${stat.size}:${session}`;
  const cached=ledgerCache.get(file);
  if(cached&&cached.stamp===stamp){rows.push(...cached.rows);continue;}
  let text='';try{text=fs.readFileSync(file,'utf8');}catch{continue;}
  const fileRows=[];
  for(const line of text.split('\n')){
   if(!line.trim())continue;let v;try{v=JSON.parse(line);}catch{continue;}const u=v?.usage;if(!u||!u.at)continue;
   const row={session:String(v.session||session),task:String(v.task||''),role:String(v.role||''),at:String(u.at),host:String(u.host||''),model:String(u.model||''),kind:String(u.kind||''),input:num(u.input_tokens),output:num(u.output_tokens),cached:u.cached_tokens==null?null:num(u.cached_tokens),reasoning:u.reasoning_tokens==null?null:num(u.reasoning_tokens),reported:u.usage_reported===true,estimated:u.usage_estimated===true,duration_ms:num(u.duration_ms)};
   // Preserve the difference between a real zero and a malformed or
   // incomplete count before the legacy numeric display fallback loses it.
   if(!Number.isSafeInteger(u.input_tokens)||!Number.isSafeInteger(u.output_tokens)||
      u.input_tokens<0||u.output_tokens<0)row.incompleteUsage=true;
   if(row.cached!=null&&(!Number.isSafeInteger(u.cached_tokens)||row.cached<0||row.cached>row.input))row.cached=null;
   if(Number.isSafeInteger(u.safety_tokens)&&u.safety_tokens>=0)row.safety=u.safety_tokens;
   if(u.server_tool_use){
    const t=u.server_tool_use;
    row.serverTools={search:num(t.tool_search),fetch:num(t.tool_fetch),image:num(t.tool_image_search),webSearchRequests:num(t.web_search_requests),webFetchRequests:num(t.web_fetch_requests)};
   }
   if(u.service_requests===1&&['deepseek_search','deepseek_fetch'].includes(row.kind))row.serviceRequests=1;
   if(u.adapter){
    const stamp={};
    for(const key of ['base','enhancement','package']){
     const id=u.adapter[key];
     if(typeof id==='string'&&/^[a-z0-9_.-]{1,128}@(\d+\.\d+\.\d+|[a-f0-9]{64})$/.test(id))stamp[key]=id;
    }
    if(stamp.base)row.adapter=stamp;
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
  ledgerCache.set(file,{stamp,rows:fileRows});
  rows.push(...fileRows);
 }
 return rows;
}
function sessionsRoot(dataDir){return path.join(require('../../../Contracts/storage/paths.cjs').root(dataDir,'tasks'),'os-tasks');}
function ledgerVersion(dataDir){
 const root=sessionsRoot(dataDir),stamp=require('node:crypto').createHash('sha256');
 const folders=[require('../../../Contracts/storage/paths.cjs').root(dataDir,'conversations')];
 try{folders.push(...fs.readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>path.join(root,d.name)).sort());}catch{}
 for(const dir of folders)for(const name of ['usage.old.jsonl','usage.jsonl']){
  try{
   const file=path.join(dir,name),stat=fs.statSync(file);
   stamp.update(JSON.stringify([file,stat.mtimeMs,stat.size]));
  }catch{}
 }
 return stamp.digest('hex');
}
function allRows(dataDir,includeConversations=true){
 const root=sessionsRoot(dataDir);let names=[];try{names=fs.readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name);}catch{}
 return [...names.flatMap(name=>readLedger(path.join(root,name),name)),...(includeConversations?readLedger(require('../../../Contracts/storage/paths.cjs').root(dataDir,'conversations'),'unattributed'):[])];
}
function summarize(rows){
 const s={requests:rows.length,samples:rows.length,input:0,output:0,cached:0,cacheReported:0,cacheInput:0,estimated:0,reported:0,unknown:0,reasoning:null,reasoningComplete:false};
 const services=rows.filter(r=>r.serviceRequests);
 if(services.length){
  s.directSearch=services.filter(r=>r.kind==='deepseek_search').length;
  s.directFetch=services.length-s.directSearch;
  rows=rows.filter(r=>!r.serviceRequests);s.samples=rows.length;
 }
 const chat=rows.filter(r=>r.kind!=='image_gen');
 s.cacheSamples=chat.length;
 for(const r of rows){if(r.reported||r.estimated){s.input+=r.input;s.output+=r.output;}if(r.estimated)s.estimated++;if(r.reported)s.reported++;if(!r.reported&&!r.estimated)s.unknown++;
  if(r.reported&&r.serverTools){
   s.serverTools??={search:0,fetch:0,image:0,webSearchRequests:0,webFetchRequests:0};
   for(const k of Object.keys(s.serverTools))s.serverTools[k]+=num(r.serverTools[k]);
  }
  if(r.reported&&r.safety!=null)s.safety=(s.safety||0)+r.safety;
  if(r.kind!=='image_gen'&&r.reported&&r.cached!=null){s.cached+=r.cached;s.cacheReported++;s.cacheInput+=r.input;}
  if(r.kind!=='image_gen'&&r.reported&&r.reasoning!=null)s.reasoning=(s.reasoning||0)+r.reasoning;
 }
 s.complete=!!rows.length&&s.reported===rows.length;s.cacheComplete=!!chat.length&&chat.every(r=>r.reported&&r.cached!=null);s.reasoningComplete=!!chat.length&&chat.every(r=>r.reported&&r.reasoning!=null);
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
 const all=allRows(dataDir).filter(r=>{const at=Date.parse(r.at);return (!from||at>=from)&&(!to||at<=to);}),rows=all.filter(r=>(!model||r.model===model)&&(!role||r.role===role)).sort((a,b)=>b.at.localeCompare(a.at));
 const size=Math.min(200,Math.max(1,Math.floor(page_size)||50)),offset=(Math.max(1,Math.floor(page)||1)-1)*size;
 return {ok:true,total:rows.length,page:Math.floor(offset/size)+1,page_size:size,summary:summarize(all),filtered:summarize(rows),models:group(all,'model'),roles:group(all,'role'),rows:rows.slice(offset,offset+size)};
}
// 用量信息窗：只读当前会话一个目录，不扫全部历史。
function session(dataDir,{session:id=''}={}){
 const name=String(id);if(!name||name!==path.basename(name)||name==='.'||name==='..')throw Error('会话编号无效');
 const rows=readLedger(path.join(sessionsRoot(dataDir),name),name).sort((a,b)=>a.at.localeCompare(b.at));
 return {ok:true,summary:summarize(rows),models:group(rows,'model'),roles:group(rows,'role'),recent:rows.slice(-200)};
}
// AI-NODE: desktop.records | 本机账本 | local / readLedger | eyra.records, pages.requests, topbar.usage.source
// Host-side consumers only. Never expose raw rows through an Agent endpoint.
module.exports={OFFICIAL_HOST,readLedger,summarize,local,session,allRows,ledgerVersion};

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
  if(r.kind==='image_gen'||r.serviceRequests||!(r.reported||r.estimated||r.input>0||r.output>0))continue;
  const t=new Date(r.at);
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
 return [...groups.values()].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
}
function scoped(dataDir,{session:id='*',range='all',since=0,exclude_uncached=false}={},catalog=[]){
 const tasks=new Map(catalog.flatMap(s=>(s.roles||[]).map(r=>[r.id,{id:s.id,name:r.name}])));
 const conversations=readLedger(require('../../../Contracts/storage/paths.cjs').root(dataDir,'conversations'),'').map(r=>({...r,session:r.session||tasks.get(r.task)?.id||'unattributed',role:tasks.get(r.task)?.name||r.role}));
 const homeRows=allRows(dataDir,false),homeScopes=new Set(homeRows.map(r=>r.session));
 const allRaw=[...homeRows,...conversations].sort((a,b)=>a.at.localeCompare(b.at));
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
 const since=Number(params.since)||Number(current.started_at)||0;
 const sessions=[...catalog];
 if(scope&&!sessions.some(s=>s.id===scope))sessions.push({id:scope,title:'Eyra',roles:[]});
 return {...scoped(dataDir,{session:id,range,since,exclude_uncached:params.exclude_uncached===true},sessions),session:requested,scope:id};
}
module.exports.forWorkspace=forWorkspace;
