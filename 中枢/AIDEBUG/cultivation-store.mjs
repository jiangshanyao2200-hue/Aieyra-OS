// AI-NODE: hub.cultivation | 栽培体系 · 供给者、计量、复核与撤销 | 中枢/AIDEBUG/cultivation-store.mjs | center.cultivation
// AI-CHAIN: hub.cultivation -> desktop.records | 按需对齐本地请求计量，只保留汇总与不可逆标识 | center | center.module-evidence
// AI-CHAIN: hub.map -> hub.cultivation | 在节点内复核供给及贡献 | center | center.module-evidence
import {createHash,timingSafeEqual} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {catalog,rank,route,domains,kinds,roleHints,reference,planNextWork,planParallelWork,workPaths} from './cultivation-policy.mjs';
const require=createRequire(import.meta.url);
const hash=(...args)=>createHash('sha256').update(JSON.stringify(args)).digest('hex');
const need=(ok,message)=>{if(!ok)throw Error(message);};
const key=(v,max=100)=>{
 need(typeof v==='string'&&v.length>0&&v.length<=max&&/^[\p{L}\p{N}_@./+:-]+$/u.test(v)&&!/(?:\/\/|sk-|bearer|[?&=])/i.test(v),'请使用无凭据、无地址的短标识');
 return v;
};
const id=v=>{need(typeof v==='string'&&/^[\da-f]{64}$/.test(v),'摘要需为 64 位小写 SHA-256');return v;};
const units=x=>Number.isSafeInteger(x)&&x>=0&&x<=1e10;
const knownDomain=v=>{need(Object.hasOwn(domains,v),'领域未登记');return v;};
const displayModel=v=>{try{return key(v);}catch{return '未标识模型';}};
function usage(record){
 const certain=record.reported===true&&record.estimated!==true,estimate=record.estimated===true;
 const valid=!record.incompleteUsage&&units(record.input)&&units(record.output)&&(certain||estimate);
 const cache=valid&&units(record.cached)&&record.cached<=record.input?record.cached:null;
 return [valid?certain?'metered':'estimated':'unknown',valid?record.input:0,valid?record.output:0,cache];
}
const schema='PRAGMA user_version=1;'+
 'CREATE TABLE IF NOT EXISTS cursor(name TEXT PRIMARY KEY,stamp TEXT);'+
 'CREATE TABLE IF NOT EXISTS supply(id TEXT PRIMARY KEY,mode TEXT,provider TEXT,agent TEXT,model TEXT,version TEXT,auth TEXT,status TEXT,created INTEGER);'+
 'CREATE TABLE IF NOT EXISTS allowance(sid TEXT,domain TEXT,cap INTEGER,PRIMARY KEY(sid,domain));'+
 'CREATE TABLE IF NOT EXISTS checkpoint(sid TEXT,task TEXT,node TEXT,paths TEXT,phase TEXT,version INTEGER,next TEXT,proof TEXT,updated INTEGER,PRIMARY KEY(sid,task));'+
 'CREATE TABLE IF NOT EXISTS receipt(id TEXT PRIMARY KEY,sid TEXT,node TEXT,kind TEXT,source TEXT,inp INTEGER,outp INTEGER,cached INTEGER,at INTEGER,revision INTEGER);'+
 'CREATE INDEX IF NOT EXISTS receipt_s ON receipt(sid,at);'+
 'CREATE TABLE IF NOT EXISTS proposal(id TEXT PRIMARY KEY,sid TEXT,receipt TEXT UNIQUE,domain TEXT,node TEXT,kind TEXT,proof TEXT,state TEXT,at INTEGER,verified INTEGER,review TEXT,UNIQUE(sid,proof));'+
 'CREATE INDEX IF NOT EXISTS proposal_s ON proposal(sid,state);'+
 'CREATE UNIQUE INDEX IF NOT EXISTS unique_verification ON proposal(sid,domain,review) WHERE review IS NOT NULL;'+
 'CREATE UNIQUE INDEX IF NOT EXISTS unique_global_review ON proposal(review) WHERE review IS NOT NULL;'+
 'CREATE INDEX IF NOT EXISTS proof_lookup ON proposal(proof);'+
 'CREATE INDEX IF NOT EXISTS review_lookup ON proposal(review) WHERE review IS NOT NULL;'+
 'CREATE TABLE IF NOT EXISTS benchmark(sid TEXT,source TEXT,suite TEXT,place INTEGER,at INTEGER,PRIMARY KEY(sid,source));'+
 'CREATE TABLE IF NOT EXISTS trail(seq INTEGER PRIMARY KEY,stamp INTEGER,sid TEXT,subject TEXT,op TEXT,detail TEXT);';
// An absent ledger is a first visit. An inaccessible or redirected ledger
// must never be mistaken for one, including by read-only desktop windows.
export function cultivationFile(profile){
 const error='账本目录需要人工核查';
 need(typeof profile==='string'&&path.isAbsolute(profile)&&!/[\x00-\x1f\x7f]/.test(profile)&&!/^[\\/]{2}/.test(profile)&&!/^[\\/]\?\?[\\/]/.test(profile),error);
 const resolved=path.resolve(profile);
 const {root}=path.parse(resolved);
 let cur=root;
 for(const seg of resolved.slice(root.length).split(/[\\/]+/).filter(Boolean)){
  cur=path.join(cur,seg);
  let st;
  try{st=fs.lstatSync(cur,{bigint:true,throwIfNoEntry:false});}catch{throw Error(error);}
  if(!st)break;
  need(!st.isSymbolicLink()&&st.isDirectory(),error);
 }
 const storage=path.join(resolved,'Cultivation'),file=path.join(storage,'os.sqlite3');
 for(const entry of [resolved,storage,file]){
  let stat;
  try{stat=fs.lstatSync(entry,{bigint:true,throwIfNoEntry:false});}catch{throw Error(error);}
  if(!stat)break;
  need(!stat.isSymbolicLink()&&(entry===file?(stat.isFile()&&stat.nlink<=1n):stat.isDirectory()),error);
 }
 for(const suffix of ['-wal','-shm','-journal']){
  let stat;
  try{stat=fs.lstatSync(file+suffix,{bigint:true,throwIfNoEntry:false});}catch{throw Error(error);}
  if(!stat)continue;
  need(!stat.isSymbolicLink()&&stat.isFile()&&stat.nlink<=1n,error);
 }
 if(fs.lstatSync(file,{bigint:true,throwIfNoEntry:false})){
  let realFile;
  try{realFile=fs.realpathSync.native(file);}catch{throw Error(error);}
  const norm=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
  need(norm(realFile)===norm(file),error);
 }
 return file;
}
function bindStorageProfile(profile){
 try{
  const sp=require('../../核心/OS/Contracts/storage/profile.cjs');
  if(!sp.rootBound(profile)){
   const marker=sp.readMarker(profile);
   if(marker?.state==='ready'&&marker?.config)sp.bind(path.join(profile,marker.config));
  }
 }catch{}
}
export function openCultivation(profile,{now=Date.now,network,readOnly=false,ledger=()=>{bindStorageProfile(profile);return require('../../核心/OS/Client/Desktop/host/request-records.cjs').allRows(profile);}}={}){
 const sqlite=process.getBuiltinModule('node:sqlite');
 need(sqlite,'当前运行时缺少本地账本组件');
 const mapped=Array.isArray(network?.nodes)&&network.nodes.length>0&&network.nodes.every(n=>typeof n?.id==='string'&&n.id.trim());
 need(readOnly||mapped,'节点图暂不可用，账本未写入');
 const entries=mapped?network.nodes:[];
 const file=cultivationFile(profile);
 if(!readOnly)fs.mkdirSync(path.dirname(file),{recursive:true});
 // A first visit with no suppliers must not create a database in the user's profile.
 const ephemeral=readOnly&&!fs.lstatSync(file,{throwIfNoEntry:false});
 const db=new sqlite.DatabaseSync(ephemeral?':memory:':file,{readOnly:readOnly&&!ephemeral,enableDoubleQuotedStringLiterals:false});
 const sql=new Map(),stmt=s=>{if(!sql.has(s))sql.set(s,db.prepare(s));return sql.get(s);};
 const run=(s,...v)=>stmt(s).run(...v),get=(s,...v)=>stmt(s).get(...v),all=(s,...v)=>stmt(s).all(...v);
 try{
  db.exec('PRAGMA busy_timeout=1800;');
  // Changing journal mode writes the file header, even without a transaction.
  need(get('PRAGMA user_version').user_version<=1,'账本版本过新，请先更新客户端');
  if(!readOnly)db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;');
  if(!readOnly||ephemeral)db.exec(schema);
  if(readOnly)db.exec('PRAGMA query_only=ON;');
 }catch(error){db.close();throw error;}
 const nodes=new Set(entries.map(v=>v.id));
 const nodeChecks=new Map();
 for(const entry of entries){
  if(Array.isArray(entry.checkIds))nodeChecks.set(entry.id,new Set(entry.checkIds.filter(c=>typeof c==='string'&&c)));
  else if(Array.isArray(entry.checks))nodeChecks.set(entry.id,new Set(entry.checks.map(c=>typeof c==='string'?c:c?.id).filter(c=>typeof c==='string'&&c)));
 }
 const nodeId=v=>{need(nodes.has(v),'目标节点不存在');return v;};
 const note=(sid,subject,op,detail='')=>run('INSERT INTO trail(stamp,sid,subject,op,detail) VALUES(?,?,?,?,?)',now(),sid,subject,op,detail);
 function supplier(sid){
  const item=get('SELECT id,mode,provider,agent,model,version,status,created FROM supply WHERE id=?',id(sid));
  need(item,'未找到供给者');return item;
 }
 function access(sid,secret){
  const auth=get("SELECT auth FROM supply WHERE id=? AND mode='external'",id(sid))?.auth;
  need(typeof secret==='string'&&secret.length>=32&&secret.length<=128&&auth&&timingSafeEqual(Buffer.from(auth),Buffer.from(hash(sid,secret))),'供给者身份不匹配');
 }
 function ability(s,domain){
  const cap=get('SELECT cap FROM allowance WHERE sid=? AND domain=?',s.id,domain)?.cap||0;
  const since=now()-90*86400000;
  const cases=all("SELECT state,kind,verified AS at FROM proposal WHERE sid=? AND domain=? AND verified>=? AND state IN ('accepted','rejected','reverted') ORDER BY verified DESC LIMIT 200",s.id,domain,since);
  if(!cases.some(c=>c.state==='reverted')){
   const reverted=get("SELECT state,kind,verified AS at FROM proposal WHERE sid=? AND domain=? AND verified>=? AND state='reverted' ORDER BY verified DESC LIMIT 1",s.id,domain,since);
   if(reverted)cases.push(reverted);
  }
  return rank(cases,cap,s.status==='active',now());
 }
 function register(r){
  need(typeof r.secret==='string'&&/^[A-Za-z0-9_-]{32,128}$/.test(r.secret),'请通过本地标准输入提供独立的随机注册凭证');
  const [provider,agent,model,version]=[r.provider,r.agent,r.model,r.version].map(v=>key(v));
  const sid=hash('os','external',provider,agent,model,version);
  if(get('SELECT id FROM supply WHERE id=?',sid))access(sid,r.secret);
  else{
   need(get("SELECT COUNT(*) AS n FROM supply WHERE mode='external'").n<1024,'待核对供给者过多');
   run("INSERT INTO supply VALUES(?,'external',?,?,?,?,?,'pending',?)",sid,provider,agent,model,version,hash(sid,r.secret),now());
   note(sid,sid,'registered');
  }
  return supplier(sid);
 }
 // A repeated line at a different occurrence is billable. A file rotation,
 // rescanning a retained generation or re-opening the map is not.
 function refresh(){
  bindStorageProfile(profile);
  const stamp=require('../../核心/OS/Client/Desktop/host/request-records.cjs').ledgerVersion(profile);
  if(get("SELECT stamp FROM cursor WHERE name='meter'")?.stamp===stamp)return null;
  const result=sync();
  run("INSERT OR REPLACE INTO cursor VALUES('meter',?)",stamp);
  return result;
 }
 function sync(){
  const occurrences=new Map(),seen=new Set();
  let added=0,services=0;
  const rows=ledger();
  for(const r of rows){
   if(r.serviceRequests){services++;continue;}
   const model=displayModel(r.model),agent=Object.hasOwn(roleHints,r.role)?r.role:'角色-'+hash(r.role||r.task).slice(0,10);
   const sid=hash('os','local',r.host,r.model,agent,r.adapter?.base||'');
   if(!seen.has(sid)){
    seen.add(sid);
    run("INSERT OR IGNORE INTO supply VALUES(?,'local',?,?,?,?,NULL,'pending',?)",sid,'线路-'+hash(r.host).slice(0,10),agent,model,r.adapter?.base||'本地记录',now());
   }
   const stamp=Date.parse(r.at),finger=hash('meter',sid,r.session,r.task,r.at,r.kind,r.duration_ms);
   const pos=occurrences.get(finger)||0;occurrences.set(finger,pos+1);
   const rid=hash(finger,pos),node=Object.hasOwn(roleHints,r.role)&&nodes.has(roleHints[r.role])?roleHints[r.role]:'unassigned';
   const [source,input,output,cached]=usage(r);
   const result=run("INSERT OR IGNORE INTO receipt VALUES(?,?,?,?,?,?,?,?,?,0)",rid,sid,node,r.kind==='image_gen'?'image':'model',source,input,output,cached,Number.isFinite(stamp)?stamp:0);
   added+=result.changes;
   if(!result.changes&&source==='metered'){
    const fix=run("UPDATE receipt SET source=?,inp=?,outp=?,cached=?,revision=revision+1 WHERE id=? AND source!='metered'",source,input,output,cached,rid);
    if(fix.changes)note(sid,rid,'meter-corrected');
   }
  }
  return {read:rows.length,added,services};
 }
 const totals="COUNT(*) AS requests,SUM(inp) AS input,SUM(outp) AS output,COALESCE(SUM(cached),0) AS cached,COUNT(cached) AS cacheKnown";
 // Keep cost in its original source bucket, even on rollback. Never add
 // self-reported tokens to metered tokens. An unknown cost stays unknown.
 function efficiency(sid){
  const clause=sid?'WHERE r.sid=?':'';
  const groups=sid?'p.domain, r.source':'r.source';
  const args=sid?[sid]:[];
  return all('SELECT '+groups+',COUNT(*) AS receipts,COUNT(p.id) AS attributed,'+
   "SUM(p.state='accepted') AS accepted,SUM(p.state='rejected') AS rejected,SUM(p.state='reverted') AS reverted,"+
   "SUM(CASE WHEN p.state='accepted' THEN r.inp+r.outp ELSE 0 END) AS verified,"+
   "SUM(CASE WHEN r.cached IS NOT NULL THEN r.inp ELSE 0 END) AS cacheInput,"+
   "COALESCE(SUM(r.cached),0) AS cachedTokens,"+
   "SUM(r.inp+r.outp) AS total FROM receipt r LEFT JOIN proposal p ON p.receipt=r.id "+clause+' GROUP BY '+groups+' ORDER BY '+groups,...args).map(v=>{
    const accepted=v.accepted||0,rejected=v.rejected||0,reverted=v.reverted||0;
    const rate=(a,b)=>b?Math.round(1000*a/b)/10:null;
    return {...v,accepted,rejected,reverted,attribution:rate(v.attributed,v.receipts),acceptance:rate(accepted,accepted+rejected+reverted),
     regression:rate(reverted,accepted+reverted),cost:accepted&&v.source!=='unknown'?Math.round(v.total/accepted):null,
     cacheRate:v.source!=='unknown'&&v.cacheInput>0?rate(v.cachedTokens,v.cacheInput):null,
     verifiedShare:v.source!=='unknown'&&v.total>0?rate(v.verified||0,v.total):null};
   });
 }
 // An authenticated supplier can rediscover a lost work-order ID. The list
 // is not a handoff: it carries no permission, path, proof or next-step text.
 function openWork(s,context){
  if(!['active','pending'].includes(s.status)||(context?.project??'os')!=='os')return {};
  const offset=Number.isSafeInteger(context?.openOffset)&&context.openOffset>=0?context.openOffset:0;
  const where=" FROM checkpoint WHERE sid=? AND phase IN ('interrupted','blocked','doing','paused','ready')";
  const items=all('SELECT task,node,phase,version,updated'+where+
   " ORDER BY CASE phase WHEN 'interrupted' THEN 0 WHEN 'blocked' THEN 1 ELSE 2 END,updated DESC,task LIMIT 13 OFFSET ?",s.id,offset);
  // Reservation must include records outside the visible batch.
  const openNodes=all('SELECT DISTINCT node'+where,s.id).map(r=>r.node);
  return {openNodes,openCheckpoints:{items:items.slice(0,12).map(r=>({...r})),more:items.length>12}};
 }
 function details(sid,context,privateList=false){
  const s=supplier(sid);
  const ranks=Object.fromEntries(Object.keys(domains).map(domain=>[domain,ability(s,domain)]));
  if(['paused','revoked'].includes(s.status))for(const rank of Object.values(ranks))rank.allowed=[];
  const reports=all('SELECT * FROM benchmark WHERE sid=?',sid).map(v=>reference({...v,model:s.model,version:s.version},s,now())).filter(Boolean);
  const records=all('SELECT source,'+totals+' FROM receipt WHERE sid=? GROUP BY source',sid);
  const yields=all('SELECT p.state,COUNT(*) AS count,SUM(r.inp+r.outp) AS tokens FROM proposal p JOIN receipt r ON r.id=p.receipt WHERE p.sid=? GROUP BY p.state',sid);
  // A pending proposal can be outside the current page or the last 20 events.
  // Expose only this supplier's outstanding node IDs to the planner.
  const underReview=all("SELECT DISTINCT node FROM proposal WHERE sid=? AND state IN ('pending','held')",sid).map(r=>r.node);
  const checkpoints=(context?.project??'os')==='os'&&Array.isArray(context?.tasks)&&['active','pending'].includes(s.status)
   ?context.tasks.filter(t=>String(t?.owner||'').trim()===sid&&String(t.project||'os')==='os')
    .map(t=>readCheckpoint(sid,String(t.task||t.id||''))).filter(Boolean):[];
  return {...s,ranks,reports,records,yields,underReview,efficiency:efficiency(sid),benchmarks:catalog,checkpoints,...(privateList?openWork(s,context):{})};
 }
 // Project only. No supplier identity, task text, path, proof or request is
 // needed to find a stalled review. Count each ledger independently: a task
 // may have no receipt, and several tasks may share a delivery.
 function growthFlow(){
  const labels=new Map(entries.map(n=>[n.id,n.label||n.id]));
  const fleet={total:0,active:0,pending:0,paused:0,revoked:0};
  for(const {status,n} of all('SELECT status,COUNT(*) AS n FROM supply GROUP BY status')){
   fleet.total+=n;
   if(status!=='total'&&Object.hasOwn(fleet,status))fleet[status]=n;
  }
  // Some older ledgers predate checkpoints. Never migrate a read-only profile.
  const hasTasks=!!get("SELECT 1 AS present FROM sqlite_master WHERE type='table' AND name='checkpoint'");
  const tasks={total:0,completed:0,linked:0,blocked:0,interrupted:0,ready:0,doing:0,paused:0};
  if(!hasTasks)for(const key of Object.keys(tasks))tasks[key]=null;
  const queue={pending:0,awaitingActivation:0,unmappedPending:0,held:0,accepted:0,rejected:0,reverted:0};
  const empty=()=>({receipts:0,input:null,output:null,cached:null,cacheKnown:0});
  const sources={metered:empty(),estimated:empty(),claimed:empty(),unknown:empty()};
  const touched=new Map();
  let unassigned=0;
  function row(node){
   if(!labels.has(node))return null;
   if(!touched.has(node))touched.set(node,{node,label:labels.get(node),receipts:0,metered:null,estimated:null,claimed:null,unknown:0,completed:hasTasks?0:null,linked:hasTasks?0:null,interrupted:hasTasks?0:null,blocked:hasTasks?0:null,pending:0,awaitingActivation:0,held:0,accepted:0,rejected:0,reverted:0});
   return touched.get(node);
  }
  for(const r of all('SELECT node,source,'+totals+' FROM receipt GROUP BY node,source')){
   const target=row(r.node);
   if(target)target.receipts+=r.requests;
   else if(mapped||r.node==='unassigned')unassigned+=r.requests;
   const m=Object.hasOwn(sources,r.source)?sources[r.source]:sources.unknown;
   m.receipts+=r.requests;
   if(m===sources.unknown){
    if(target)target.unknown+=r.requests;
    continue;
   }
   if(target)target[r.source]=r.input+r.output;
   m.input=(m.input??0)+r.input;m.output=(m.output??0)+r.output;
   if(r.cacheKnown){m.cacheKnown+=r.cacheKnown;m.cached=(m.cached??0)+r.cached;}
  }
  if(hasTasks)for(const r of all("SELECT c.node,c.phase,COUNT(*) AS n,COUNT(p.id) AS linked FROM checkpoint c "+
    "LEFT JOIN proposal p ON p.sid=c.sid AND p.node=c.node AND p.proof=c.proof GROUP BY c.node,c.phase")){
   tasks.total+=r.n;
   if(!['ready','doing','paused','interrupted','blocked','completed'].includes(r.phase))continue;
   tasks[r.phase]+=r.n;
   const target=row(r.node);
   if(target&&(r.phase==='interrupted'||r.phase==='blocked'))target[r.phase]+=r.n;
   if(r.phase==='completed'){
    tasks.linked+=r.linked;
    if(target){target.completed+=r.n;target.linked+=r.linked;}
   }
  }
  for(const r of all("SELECT p.node,p.state,COUNT(*) AS n,SUM(CASE WHEN s.status='active' THEN 0 ELSE 1 END) AS inactive "+
    "FROM proposal p LEFT JOIN supply s ON p.sid=s.id GROUP BY p.node,p.state")){
   if(!['pending','held','accepted','rejected','reverted'].includes(r.state))continue;
   queue[r.state]+=r.n;
   if(r.state==='pending')queue.awaitingActivation+=r.inactive;
   const target=row(r.node);
   if(!target&&r.state==='pending')queue.unmappedPending+=r.n;
   if(target){
    target[r.state]+=r.n;
    if(r.state==='pending')target.awaitingActivation+=r.inactive;
   }
  }
  const list=[...touched.values()].sort((a,b)=>b.pending-a.pending||b.held-a.held||b.completed-a.completed||b.receipts-a.receipts||a.node.localeCompare(b.node));
  // Next is an evidence request. It neither grants a capability nor claims a task.
  const stalled=list.find(r=>r.interrupted)||list.find(r=>r.blocked);
  const review=list.find(r=>r.pending>r.awaitingActivation);
  const blocked=list.find(r=>r.awaitingActivation);
  const unmatched=list.find(r=>r.completed>r.linked);
  if(!mapped)queue.unmappedPending=null;
  const next=!mapped?{kind:'mapping',reason:'节点图暂不可用，请恢复后核对归属'}:
   review?{kind:'review',node:review.node,reason:'核对提交后的同版复验记录'}:
   queue.unmappedPending?{kind:'mapping',reason:'先核对旧节点与当前入口的对应关系，保留原候选归属'}:
   blocked?{kind:'supplier',node:blocked.node,reason:'供给者资格尚未确认，先核对身份和授权范围'}:
   queue.held?{kind:'held',reason:'检查隔离原因与回退记录'}:
   unassigned?{kind:'attribution',reason:'核对未归属记录的实际来源'}:
   stalled?{kind:'resume',node:stalled.node,reason:'核对原工位的检查点和已交成果，确认能否续接'}:
   unmatched?{kind:'proof',node:unmatched.node,reason:'按供给者、节点与成果摘要对照候选记录'}:
   !hasTasks?{kind:'history',reason:'旧版账本没有任务明细'}:
   {kind:'observe',reason:'等待新的交付证据'};
  return {schema:'aieyra.growth.flow/1',fleet,sources,unassigned,tasks,queue,nodes:list,next};
 }

 function dashboard(sid,node,cursor={}){
  const pageSize=20;
  const page=value=>Number.isSafeInteger(value)&&value>=0&&value<1e7?value:0;
  const workPage=page(cursor?.work),receiptPage=page(cursor?.receipts);
  if(node)nodeId(node);
  const sources=all('SELECT s.id,s.mode,s.agent,s.provider,s.model,s.version,s.status,COUNT(r.id) AS requests,SUM(CASE WHEN r.id IS NULL THEN 0 ELSE r.inp+r.outp END) AS tokens FROM supply s LEFT JOIN receipt r ON s.id=r.sid GROUP BY s.id ORDER BY s.created DESC,s.id');
  const which=sid||sources[0]?.id;
  const summary=all('SELECT source,'+totals+' FROM receipt GROUP BY source');
  const missing=get("SELECT COUNT(*) AS n FROM receipt WHERE node='unassigned'").n;
  const selected=which?details(which):null;
  const work=which?all('SELECT * FROM proposal WHERE sid=? ORDER BY at DESC,rowid DESC LIMIT ? OFFSET ?',which,pageSize+1,pageSize*workPage):[];
  const available=which?all("SELECT id,node,at,inp,outp,source FROM receipt r WHERE sid=? AND (? IS NULL OR node=? OR node='unassigned') AND NOT EXISTS (SELECT 1 FROM proposal WHERE receipt=r.id) ORDER BY at DESC,rowid DESC LIMIT ? OFFSET ?",which,node||null,node||null,pageSize+1,pageSize*receiptPage):[];
  const more={work:work.length>pageSize,receipts:available.length>pageSize};
  if(more.work)work.pop();
  if(more.receipts)available.pop();
  const history=which?all('SELECT seq,stamp,subject,op,detail FROM trail WHERE sid=? ORDER BY seq DESC LIMIT 35',which):[];
  const attribution=all('SELECT r.node,r.source,'+totals+',COUNT(p.id) AS submitted,SUM(CASE WHEN p.state=\'accepted\' THEN 1 ELSE 0 END) AS accepted FROM receipt r LEFT JOIN proposal p ON p.receipt=r.id GROUP BY r.node,r.source');
  const propCounts=get("SELECT COALESCE(SUM(state='pending'),0) AS pending, COALESCE(SUM(state='accepted'),0) AS accepted FROM proposal");
  const fleet={
   totalSuppliers:sources.length,
   activeSuppliers:sources.filter(x=>x.status==='active').length,
   pendingSuppliers:sources.filter(x=>x.status==='pending').length,
   externalSuppliers:sources.filter(x=>x.mode==='external').length,
   pendingProposals:propCounts?.pending||0,
   acceptedProposals:propCounts?.accepted||0
  };
  return {project:'os',pages:{work:workPage,receipts:receiptPage},more,fleet,efficiency:efficiency(),sources,summary,missing,selected,work,available,history,attribution};
 }
 function claim(s,r){
  need(!['paused','revoked'].includes(s.status),'已停止接收');
  // Common work/request prefixes end in the letters "sk-" (ask-, task-, risk-,
  // desk-, disk-, mask-, flask-). Allow only these explicit whole-word prefixes
  // while still rejecting arbitrary *sk- tokens (such as xsk- or ask-sk-).
  // Always hash the original, unmodified request ID.
  const request=r.request;
  key(typeof request==='string'?request.replace(/(^|[.:_/@+-])(ask|task|risk|desk|disk|mask|flask)-(?=[\p{L}\p{N}])/giu,'$1$2_'):request,150);
  const rid=hash(s.id,'claimed',request);
  const unknown=r.usage==='unknown',source=unknown?'unknown':'claimed';
  need(unknown?r.input==null&&r.output==null&&r.cached==null:
   r.usage==null&&units(r.input)&&units(r.output)&&(r.cached==null||units(r.cached)&&r.cached<=r.input),'用量格式无效');
  const input=r.input??null,output=r.output??null,cached=r.cached??null;
  const node=nodeId(r.node),rev=r.revision??0;
  need(Number.isSafeInteger(rev)&&rev>=0&&rev<10000,'无效的计量版本');
  const prior=get('SELECT * FROM receipt WHERE id=?',rid);
  if(prior){
   need(prior.node===node,'计量归属不允许跨节点改写');
   if(prior.revision===rev){
    need(prior.source===source&&prior.inp===input&&prior.outp===output&&prior.cached===cached,'重复回执内容冲突');
    return {id:rid,source,duplicate:true};
   }
   need(rev===prior.revision+1&&!get('SELECT id FROM proposal WHERE receipt=?',rid),'已结算或版本不连续');
   need(!unknown,'更正计量需要有效用量');
   run('UPDATE receipt SET source=?,inp=?,outp=?,cached=?,revision=? WHERE id=?',source,input,output,cached,rev,rid);
   note(s.id,rid,'claim-corrected',String(rev));
  }else{
   need(rev===0,'首个回执必须从零版开始');
   need(get("SELECT COUNT(*) AS n FROM receipt WHERE sid=? AND at>?",s.id,now()-86400000).n<(s.status==='active'?10000:200),'今日未核计量已达上限');
   run("INSERT INTO receipt VALUES(?,?,?,'model',?,?,?,?,?,?)",rid,s.id,node,source,input,output,cached,now(),rev);
  }
  return {id:rid,source,revision:rev};
 }

 function readCheckpoint(sid,task){
  const row=get('SELECT task,node,paths,phase,version,next,proof,updated FROM checkpoint WHERE sid=? AND task=?',sid,task);
  return row?{...row,paths:JSON.parse(row.paths)}:null;
 }
 // Per-supplier notes are separate from grants, proposals and verdicts.
 // BEGIN IMMEDIATE covers the version comparison and write together.
 function checkpoint(s,r){
  need(['pending','active'].includes(s.status),'供给者已停用');
  const task=r.task;
  need(typeof task==='string'&&/^[\p{L}\p{N}_.@-]{1,100}$/u.test(task)&&!/^(?:sk-|bearer)/i.test(task),'仅接受工单编号');
  const prior=readCheckpoint(s.id,task);
  if(r.expectedVersion===undefined){
   need(!['node','paths','phase','next','proof'].some(k=>k in r),'写入检查点需要预期版本');
   return prior;
  }
  const paths=workPaths(r.paths),node=nodeId(r.node),phase=r.phase,next=r.next??'',proof=r.proof==null?null:id(r.proof);
  need(paths,'检查点需要 1 至 24 条有效工程相对路径');
  need(['ready','doing','paused','interrupted','blocked','completed'].includes(phase),'无效的检查点状态');
  need(typeof next==='string'&&next.length<=180&&(next.trim()||phase==='completed')&&
   !/[\x00-\x1f]|[a-z]:[\\/]|\\\\|:\/\/|\bsk-|bearer/i.test(next)&&
   ![task,next,proof||'',...paths].some(v=>v.includes(r.secret)),'请只填写不含凭据、私有路径的下一步短句');
  const version=r.expectedVersion+1;
  need(Number.isSafeInteger(r.expectedVersion)&&r.expectedVersion>=0&&Number.isSafeInteger(version),'无效的检查点版本');
  if(prior?.version===version&&prior.node===node&&prior.phase===phase&&prior.proof===proof&&prior.next===next&&
    JSON.stringify(prior.paths)===JSON.stringify(paths))return {...prior,duplicate:true};
  need((prior?.version??0)===r.expectedVersion,'检查点版本已变化，请先读回');
  need(!prior||prior.node===node&&prior.phase!=='completed','检查点已完成或节点变化');
  need(prior||get('SELECT COUNT(*) AS n FROM checkpoint WHERE sid=? AND updated>?',s.id,now()-86400000).n<(s.status==='active'?10000:200),'今日检查点已达上限');
  run('INSERT OR REPLACE INTO checkpoint VALUES(?,?,?,?,?,?,?,?,?)',s.id,task,node,JSON.stringify(paths),phase,version,next,proof,now());
  return readCheckpoint(s.id,task);
 }
 function parallel(r,quality){
  need(Array.isArray(r.seats)&&r.seats.length>0&&r.seats.length<=16,'请提供 1 至 16 个独立席位');
  const ids=new Set();
  for(const seat of r.seats){
   need(seat&&Object.keys(seat).every(k=>k==='sid'||k==='secret'),'席位只接受登记身份与凭证');
   const s=supplier(seat.sid);
   access(s.id,seat.secret);
   need(!ids.has(s.id)&&['pending','active'].includes(s.status),'席位重复或已停用');
   ids.add(s.id);
  }
  // Authenticate the entire batch before loading evidence, then again in the
  // transaction that reads current capabilities and handoff versions.
  if(!quality)return null;
  const context=r.context??{};
  need((context.project??'os')==='os'&&(!context.tasks||Array.isArray(context.tasks))&&
   (!context.occupiedScopes||Array.isArray(context.occupiedScopes)),'请核对项目、工单与占用范围');
  const nodePaths={...context.nodePaths};
  for(const {id,entry} of entries){
   if(entry?.file)nodePaths[id]=[entry.file,...(Array.isArray(nodePaths[id])?nodePaths[id]:[])];
  }
  const result=planParallelWork([...ids].map(sid=>details(sid,context,true)),quality,{...context,nodePaths});
  const serialized=JSON.stringify(result);
  need(!r.seats.some(s=>serialized.includes(s.secret)),'公开工单内容包含注册凭据');
  return result;
 }

 function nominate(s,r,owner){
  need(s.status==='active'||s.status==='pending','供给者已停用');
  const rec=get('SELECT * FROM receipt WHERE id=? AND sid=?',id(r.receipt),s.id);
  need(rec,'找不到该供给者的计量');
  const domain=knownDomain(r.domain),node=nodeId(r.node),proof=id(r.proof);
  const {tier}=ability(s,domain);
  need(route(tier,r.kind),'候选超出本领域等级');
  need(rec.node===node||owner&&rec.node==='unassigned','节点与计量归属不符');
  const pid=hash(s.id,r.receipt,domain,node,r.kind,proof);
  if(get('SELECT id FROM proposal WHERE id=?',pid))return {id:pid,duplicate:true};
  need(!get('SELECT id FROM proposal WHERE receipt=? OR proof=?',r.receipt,proof),'回执或成果已提交过');
  need(get("SELECT COUNT(*) AS n FROM proposal WHERE sid=? AND state='pending'",s.id).n<100,'待复核候选已达上限');
  if(rec.node==='unassigned')run('UPDATE receipt SET node=? WHERE id=?',node,rec.id);
  run("INSERT INTO proposal VALUES(?,?,?,?,?,?,?,'pending',?,NULL,NULL)",pid,s.id,rec.id,domain,node,r.kind,proof,now());
  note(s.id,pid,'proposed',domain+'/'+r.kind);
  return {id:pid,state:'pending'};
 }
 function manage(s,r,evidence){
  const {op}=r;
  if(op==='status'){
   need(['active','paused','revoked'].includes(r.state)&&s.status!=='revoked','无效状态或已永久撤销');
   need(s.status!==r.state,'状态已变化');
   run('UPDATE supply SET status=? WHERE id=?',r.state,s.id);
   if(r.state!=='active'){
    run('DELETE FROM allowance WHERE sid=?',s.id);
    run("UPDATE proposal SET state='held' WHERE sid=? AND state='pending'",s.id);
   }
   note(s.id,s.id,r.state);
  }else if(op==='limit'){
   const domain=knownDomain(r.domain);
   need(s.status==='active'&&Number.isInteger(r.cap)&&r.cap>=0&&r.cap<kinds.length,'请先确认供给者与等级上限');
   run('INSERT OR REPLACE INTO allowance VALUES(?,?,?)',s.id,domain,r.cap);
   note(s.id,s.id,'limit',domain+'/'+r.cap);
  }else if(op==='benchmark'){
   const item=reference({...r,suite:key(r.suite)},s,now());
   need(item,'榜单来源、模型、版本、日期或名次无效');
   run('INSERT OR REPLACE INTO benchmark VALUES(?,?,?,?,?)',s.id,item.source,item.suite,item.place,item.at);
   note(s.id,s.id,'reference',item.source+'/'+item.place);
  }else if(op==='recheck'){
   const item=get("SELECT * FROM proposal WHERE sid=? AND id=? AND state='held'",s.id,id(r.id));
   need(item&&s.status==='active'&&route(ability(s,item.domain).tier,item.kind),'请先复核供给者及领域等级');
   need(get("SELECT COUNT(*) AS n FROM proposal WHERE sid=? AND state='pending'",s.id).n<100,'待复核候选已达上限');
   // Restart the evidence window. A pass collected while held is ineligible.
   run("UPDATE proposal SET state='pending',at=? WHERE id=?",now(),item.id);
   note(s.id,item.id,'recheck',item.domain);
  }else if(op==='verdict'){
   const item=get('SELECT * FROM proposal WHERE sid=? AND id=?',s.id,id(r.id));
   need(item&&['accepted','rejected','reverted'].includes(r.verdict),'缺少待复核记录');
   need(r.verdict==='reverted'?item.state==='accepted':item.state==='pending','候选状态已变化');
   let review=null,description='';
   if(r.verdict==='accepted'){
    need(s.status==='active'&&route(ability(s,item.domain).tier,item.kind),'授权或等级已变化');
    need(r.attested===true&&r.proof===item.proof,'须人工独立核实同一摘要');
    const matched=evidence?.checks?.find(o=>o.id===r.check&&o.state==='pass');
    need(evidence?.node===item.node&&evidence.build&&matched&&!evidence.stale&&
     !evidence.checks.some(o=>o.state==='fail'||o.state==='blocked'),'当前构建没有该节点的通过证据');
    if(nodeChecks.has(item.node)){
     need(nodeChecks.get(item.node).has(matched.id),'该检查项未绑定到目标节点');
    }
    const finishedMs=typeof matched.finished==='string'?Date.parse(matched.finished):NaN;
    need(Number.isFinite(finishedMs)&&finishedMs>item.at&&finishedMs<=now()+1000,'需要在提交之后重新验证目标节点');
    const finishedIso=new Date(finishedMs).toISOString();
    review=hash(evidence.build,matched.id,finishedIso);
    need(!get('SELECT id FROM proposal WHERE review=?',review),'同一份验证不能重复计分');
    description=key(matched.id)+'/'+key(evidence.build);
   }
   if(r.verdict==='reverted'){
    run("UPDATE supply SET status='paused' WHERE id=? AND status='active'",s.id);
    run('DELETE FROM allowance WHERE sid=?',s.id);
    run("UPDATE proposal SET state='held' WHERE sid=? AND state='pending'",s.id);
    note(s.id,s.id,'quarantine',item.domain);
   }
   run('UPDATE proposal SET state=?,verified=?,review=COALESCE(?,review) WHERE id=?',r.verdict,now(),review,item.id);
   note(s.id,item.id,r.verdict,description);
  }else throw Error('无法执行该复核操作');
 }
 function dispatch(params,owner,evidence){
  const r=params||{},op=r.op||'snapshot';
  need(r.project==='os','仅接受当前 OS 项目');
  if(owner&&op==='snapshot')need(r.view===undefined||r.view==='growth','未知的供养快照');
  if(owner&&op==='snapshot'&&r.view==='growth'){
   need(!r.refresh,'生长总览只读取本地账本');
   return growthFlow();
  }
  if(owner&&op==='snapshot')return {sync:r.refresh===true?refresh():null,...dashboard(r.sid,r.focus,r.pages)};
  if(owner&&op==='sync')return {sync:sync(),...dashboard(r.sid,r.focus,r.pages)};
  if(owner&&op==='meter_changed')return refresh();
  if(!owner&&op==='register')return register(r);
  if(!owner&&op==='parallel')return parallel(r,evidence);
  const s=supplier(r.sid);
  if(!owner)access(s.id,r.secret);
  if(op==='self'){
   const recent=all('SELECT id,state,kind,node,domain,at FROM proposal WHERE sid=? ORDER BY at DESC LIMIT 20',s.id);
   return {...details(s.id,r.context,!owner),recent};
  }
  if(op==='next'){
   const identity=details(s.id,r.context,!owner);
   const quality=r.quality&&typeof r.quality==='object'?r.quality:{buildId:'',queue:[],nodes:{}};
   const context=r.context&&typeof r.context==='object'?r.context:{};
   const selfActor=typeof context.self?.actor_id==='string'?context.self.actor_id.trim():'';
   return planNextWork(identity,quality,{...context,actor:context.actor||selfActor||s.id});
  }
  if(!owner&&op==='claim')return claim(s,r);
  if(!owner&&op==='checkpoint')return checkpoint(s,r);
  if(op==='nominate'){
   const proposal=nominate(s,r,owner);
   return owner?{...dashboard(s.id,r.focus,r.pages),proposal}:proposal;
  }
  need(owner&&r.confirmed===true,'仅允许经授权的本机服务确认');
  // Check inside BEGIN IMMEDIATE, after authorization and before any change.
  if(Object.hasOwn(r,'reviewRevision')){
   need(Number.isSafeInteger(r.reviewRevision)&&r.reviewRevision>=0&&
    r.reviewRevision===get('SELECT COALESCE(MAX(seq),0) AS n FROM trail').n,'复核记录已变化，请刷新后重新确认');
  }
  manage(s,r,evidence);return dashboard(s.id,r.focus,r.pages);
 }
 function transact(params,owner,evidence){
  if(readOnly)need(owner&&params?.op==='snapshot'&&!params.refresh,'观察窗口只可读取协作快照');
  db.exec(readOnly?'BEGIN':'BEGIN IMMEDIATE');
  try{
   const value=dispatch(params,owner,evidence);
   if(!mapped)value.networkAvailable=false;
   db.exec('COMMIT');return value;
  }
  catch(err){try{db.exec('ROLLBACK');}catch{}throw err;}
 }
 return {agent:(r,quality)=>transact(r,false,quality),owner:(r,evidence)=>transact(r,true,evidence),close:()=>db.close()};
}
