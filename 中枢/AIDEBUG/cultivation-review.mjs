// AI-CHAIN: hub.cultivation -> hub.replays | 人工逐条核对当前构建、供给者与候选，观察窗口保持只读
import fs from 'node:fs';
import {createHash,randomBytes} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {openCultivation,cultivationFile} from './cultivation-store.mjs';
import {assignDistinct,domains,rank,route} from './cultivation-policy.mjs';
import {snapshotValidity} from './snapshot.mjs';
import {diskBuild,resourceStatus} from './launch-status.mjs';
import {project,sourceIdentity} from './project-sources.mjs';

const need=(ok,message)=>{if(!ok)throw Error(message);};
const safe=value=>typeof value==='string'&&/^[\p{L}\p{N}_@./+:-]{1,100}$/u.test(value)&&!/(?:\/\/|sk-|bearer)/i.test(value)?value:'未标识';
const validId=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id);
const reviewKey=(...args)=>createHash('sha256').update(JSON.stringify(args)).digest('hex');
const format=ms=>Number.isSafeInteger(ms)&&ms>=0&&ms<8640000000000000?new Date(ms).toISOString():'待核';
const names={pending:'待核',active:'已启用',paused:'已暂停',revoked:'已撤销',held:'已隔离',accepted:'已验收',rejected:'已拒绝',reverted:'已回退'};

export function reviewEvidence(snapshot,disk,sources,now=Date.now()){
 const build=disk?.build;
 if(!build?.build_id||disk.state!=='pass')return {issue:'无法确认磁盘构建'};
 const valid=snapshotValidity(snapshot,build,{disk,sources});
 if(valid.state!=='pass'||snapshot.buildId!==build.build_id)return {issue:'缺少当前构建的有效快照'};
 if(resourceStatus(build,sources.runtime).state!=='match'||snapshot.resources?.state!=='match'||
    snapshot.resources.current!==sources.runtime)return {issue:'工作区与构建不一致'};
 if(Date.parse(snapshot.checkedAt)>now+1000)return {issue:'快照时间异常'};
 return {build:build.build_id,rows:snapshot.checkRows};
}
// Use the same merged workspace as the desktop, including receipts which arrived
// after publication. Never fall back to an older green check during a refresh.
export function mergedEvidence(verified,status){
 if(verified.issue)return verified;
 if(status?.snapshot?.state!=='pass'||status.buildId!==verified.build||
  status.resources?.state!=='match'||!status.checkRows||typeof status.checkRows!=='object')
  return {issue:'工作区复核进行中'};
 if(status.incoming?.errors>0||status.workspace?.incoming?.errors>0)
  return {issue:'有新回执无法核实，请检查回放证据'};
 return {build:verified.build,rows:status.checkRows};
}
function readBoundedUtf8NoFollow(file,maxBytes){
 const pre=fs.lstatSync(file,{bigint:true});
 if(!pre.isFile()||pre.isSymbolicLink()||pre.size>BigInt(maxBytes))throw Error('invalid snapshot file');
 const flags=fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0);
 const fd=fs.openSync(file,flags);
 try{
  const st=fs.fstatSync(fd,{bigint:true});
  if(!st.isFile()||st.size>BigInt(maxBytes)||st.dev!==pre.dev||st.ino!==pre.ino)throw Error('snapshot file changed');
  const len=Number(st.size);
  const buf=Buffer.allocUnsafe(len);
  let off=0;
  while(off<len){
   const n=fs.readSync(fd,buf,off,len-off,null);
   if(n<=0)break;
   off+=n;
  }
  if(off!==len)throw Error('short read');
  const probe=Buffer.allocUnsafe(1);
  if(fs.readSync(fd,probe,0,1,null)>0)throw Error('snapshot file grew');
  return buf.toString('utf8');
 }finally{fs.closeSync(fd);}
}
export function currentSnapshot(file,readWorkspace,exe=project('Aieyra OS.exe')){
 try{
  const snapshot=JSON.parse(readBoundedUtf8NoFollow(file,64*1024*1024));
  const disk=diskBuild(exe);
  const verified=reviewEvidence(snapshot,disk,sourceIdentity());
  if(verified.issue)return verified;
  return mergedEvidence(verified,readWorkspace({exe,snapshotPath:file}).status);
 }catch{return {issue:'快照缺失或不可读'};}
}

// Only IDs declared on this node are eligible. Review history also includes
// reverted decisions, since the same execution may never be credited twice.
function eligibility(row,supplier,node,tier,evidence,used,now){
 const reasons=[],available=[];
 if(supplier.status!=='active')reasons.push('供给者未启用');
 if(!route(tier,row.kind))reasons.push('领域等级不足');
 if(!node)reasons.push('节点待核对');
 if(evidence.issue)reasons.push(evidence.issue);
 const checks=[];
 if(!evidence.issue&&node){
  for(const id of new Set(node.checkIds||[])){
   const item=Object.hasOwn(evidence.rows,id)&&evidence.rows[id];
   if(!item||item.id!==id||id!==safe(id))continue;
   const {state,finished}=item;
   if(state==='fail'||state==='blocked')reasons.push('节点存在失败或阻塞');
   if(state!=='pass'||typeof finished!=='string')continue;
   const time=Date.parse(finished);
   if(!Number.isSafeInteger(row.at)||!Number.isFinite(time)||time<=row.at||time>now+1000)continue;
   checks.push({id,state,finished});
   const canonical=new Date(time).toISOString();
   if(!used.has(reviewKey(evidence.build,id,finished))&&!used.has(reviewKey(evidence.build,id,canonical)))available.push({id,finished});
  }
  if(!checks.length)reasons.push('缺提交后的同版通过记录');
  else if(!available.length)reasons.push('通过记录已计分');
 }
 return {reasons:[...new Set(reasons)],available};
}

// The snapshot contains at most one current result per check ID. Find a
// maximum set of distinct results without reserving or consuming any of them.
// Reassign a flexible candidate when its first choice is the only option for
// a later one. Each search follows at most the graph's distinct check IDs.
export function allocateChecks(items,choices){
 return assignDistinct(items,item=>choices(item).filter(id=>id&&safe(id)===id));
}

// Give earlier submissions the first opportunity to use a scarce receipt.
// This is a read-only suggestion. The reviewer may choose a different valid match.
function reviewAllocation(report){
 const pendingItems=(report?.items||[]).filter(p=>p.state==='pending');
 const eligible=report?.build&&!report.issue?pendingItems.filter(p=>!p.reasons?.length&&p.available?.length>0):[];
 eligible.sort((a,b)=>(a.at??Infinity)-(b.at??Infinity));
 const assigned=allocateChecks(eligible,p=>p.available.map(c=>c.id));
 return {pendingItems,eligible,assigned};
}
const sharedReason='通过记录与其他候选重合';
function blockers(report,p,assigned){
 if(p.reasons?.length)return p.reasons;
 if(assigned.has(p))return [];
 return [report.issue||(!report.build||!p.available?.length?'缺少当前通过记录':sharedReason)];
}
// The planner receives only node IDs. It never publishes suppliers, private
// receipt data or hypothetical acceptances, and cannot activate an identity.
export function reviewDemand(report,buildId){
 const active=new Set(),reserve=new Set(),allocated=new Set();
 if(!report||!buildId||report.build&&report.build!==buildId)return {active,reserve,allocated};
 const owners=new Map((report.suppliers||[]).map(s=>[s.id,s.status]));
 for(const p of report.items||[]){
  if(p.state!=='pending'||!p.node)continue;
  if(p.ready){if(p.selectedCheck)allocated.add(p.selectedCheck);continue;}
  const status=owners.get(p.sid);
  if(status==='pending'){
   reserve.add(p.node);
  }else if(status==='active'&&report.build===buildId&&!report.issue&&(
    (p.eligible&&!p.reasons?.length)||
    (p.reasons?.length&&p.reasons.every(r=>r==='缺提交后的同版通过记录'||r==='通过记录已计分'))
  )){
   active.add(p.node);
  }
 }
 for(const node of active)reserve.delete(node);
 return {active,reserve,allocated};
}
export function reviewList(profile,network,evidence,now=Date.now()){
 const file=cultivationFile(profile);
 const report={build:evidence.build||null,issue:evidence.issue||null,revision:0,suppliers:[],items:[]};
 if(!fs.lstatSync(file,{throwIfNoEntry:false}))return report;
 const nodes=new Map(network.nodes.map(n=>[n.id,n]));
 const db=new (process.getBuiltinModule('node:sqlite').DatabaseSync)(file,{readOnly:true,enableDoubleQuotedStringLiterals:false});
 try{
  db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=1800; BEGIN');
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  need(all('PRAGMA user_version')[0].user_version===1,'账本版本无法复核');
  report.revision=all('SELECT COALESCE(MAX(seq),0) AS n FROM trail')[0].n;
  // Do not load credentials, tool inputs, conversation text or checkpoint notes.
  const suppliers=new Map(),tiers=new Map();
  for(const s of all('SELECT id,agent,provider,model,version,status FROM supply ORDER BY created DESC,id')){
   need(validId(s.id)&&Object.hasOwn(names,s.status),'供给者数据异常');
   const item={id:s.id,agent:safe(s.agent),provider:safe(s.provider),model:safe(s.model),
    version:safe(s.version),status:s.status,pending:0,held:0,eligible:0,ready:0};
   suppliers.set(s.id,item);report.suppliers.push(item);
  }
  const used=new Set(all('SELECT review FROM proposal WHERE review IS NOT NULL').map(r=>r.review));
  const allowance=db.prepare('SELECT cap FROM allowance WHERE sid=? AND domain=?');
  const samples=db.prepare("SELECT state,kind,verified AS at FROM proposal WHERE sid=? AND domain=? AND verified>=? AND state IN ('accepted','rejected','reverted') ORDER BY verified DESC LIMIT 200");
  const reverted=db.prepare("SELECT state,kind,verified AS at FROM proposal WHERE sid=? AND domain=? AND verified>=? AND state='reverted' ORDER BY verified DESC LIMIT 1");
  for(const p of all('SELECT id,sid,node,domain,kind,proof,state,at FROM proposal ORDER BY at DESC,id')){
   const s=suppliers.get(p.sid);
   need(s&&validId(p.id)&&validId(p.proof)&&p.node===safe(p.node)&&Object.hasOwn(domains,p.domain)&&
    Object.hasOwn(names,p.state)&&route(4,p.kind),'候选数据异常');
   const key=s.id+'/'+p.domain;
   if(!tiers.has(key)){
    const cap=allowance.get(s.id,p.domain)?.cap??0;
    const cutoff=now-90*86400000;
    const cases=samples.all(s.id,p.domain,cutoff);
    if(!cases.some(c=>c.state==='reverted')){
     const rev=reverted.get(s.id,p.domain,cutoff);
     if(rev)cases.push(rev);
    }
    tiers.set(key,rank(cases,cap,s.status==='active',now).tier);
   }
   const tier=tiers.get(key);
   const info=p.state==='pending'?eligibility(p,s,nodes.get(p.node),tier,evidence,used,now):{reasons:[],available:[]};
   if(p.state==='pending'){
    s.pending++;
   }else if(p.state==='held')s.held++;
   report.items.push({...p,tier,...info});
  }
  const {pendingItems,eligible,assigned}=reviewAllocation(report);
  const eligibleItems=new Set(eligible);
  for(const p of pendingItems){
   const supplier=suppliers.get(p.sid);
   p.eligible=eligibleItems.has(p);
   p.ready=assigned.has(p);
   p.selectedCheck=assigned.get(p)??null;
   if(p.eligible)supplier.eligible++;
   if(p.ready)supplier.ready++;
  }
 }finally{db.close();}
 // Optimistic bound only. Does not assume that an actual replay passed,
 // that a supplier is active, or that independent review will succeed.
 if(nodes.size){
  const pending=report.items.filter(p=>p.state==='pending');
  const choices=new Map([...nodes].map(([key,node])=>[key,[...new Set(node.checkIds||[])].filter(id=>id&&id===safe(id))]));
  report.singleRunCapacity=allocateChecks(pending,p=>choices.get(p.node)||[]).size;
  // When several nodes have only the same check, a larger global capacity
  // cannot resolve this local bottleneck. Report a lower bound, not an ETA.
  const exclusive=new Map();
  let unbound=0;
  for(const p of pending){
   const ids=choices.get(p.node);
   if(!ids?.length){unbound++;continue;}
   if(ids.length!==1)continue;
   const check=ids[0],group=exclusive.get(check)||{check,pending:0,nodes:new Set()};
   group.pending++;group.nodes.add(p.node);exclusive.set(check,group);
  }
  const pressure=[...exclusive.values()].filter(g=>g.pending>1)
   .sort((a,b)=>b.pending-a.pending||a.check.localeCompare(b.check,'en'));
  report.reviewPressure={
   unbound,
   minRounds:unbound?null:Math.max(pressure[0]?.pending||0,report.singleRunCapacity?Math.ceil(pending.length/report.singleRunCapacity):0),
   exclusive:pressure.slice(0,12).map(g=>({check:g.check,pending:g.pending,nodeCount:g.nodes.size,nodes:[...g.nodes].sort().slice(0,6)})),
  };
 }
 return report;
}

const changes={activate:'active',pause:'paused',revoke:'revoked'};
const verdicts={accept:'accepted',reject:'rejected',revert:'reverted'};
const usage='用法  AIDEBUG.cmd review list [--json] | digest [--json] | show 编号 [--json] | activate/pause/revoke 供给者 | limit 供给者 领域 0-4 | accept 候选 检查项 | reject/revert/recheck 候选';
function locate(report,prefix){
 need(typeof prefix==='string'&&/^[0-9a-f]{12,64}$/.test(prefix),'请提供至少 12 位的本机编号');
 const matches=[...report.suppliers,...report.items].filter(r=>r.id.startsWith(prefix));
 need(matches.length===1,'编号重复或不存在，请核对完整编号');
 const row=matches[0];
 return row.sid?{supplier:report.suppliers.find(s=>s.id===row.sid),item:row}:{supplier:row};
}
export function reviewDecision(report,args){
 const [op,prefix,a,b]=args;
 const {supplier:s,item:p}=locate(report,prefix);
 const request={project:'os',sid:s.id,reviewRevision:report.revision};
 const result={supplier:s,item:p,request};
 if(Object.hasOwn(changes,op)){
  need(!p&&args.length===2&&s.status!=='revoked'&&s.status!==changes[op],'状态不适用或供给者已撤销');
  Object.assign(request,{op:'status',state:changes[op]});
 }else if(op==='limit'){
  need(!p&&args.length===4&&s.status==='active'&&Object.hasOwn(domains,a)&&/^[0-4]$/.test(b),usage);
  Object.assign(request,{op,domain:a,cap:Number(b)});
 }else if(op==='recheck'){
  need(args.length===2&&p?.state==='held'&&s.status==='active'&&route(p.tier,p.kind),'须先核对隔离记录和供给者资格');
  Object.assign(request,{op,id:p.id});
 }else{
  need(Object.hasOwn(verdicts,op)&&args.length===(op==='accept'?3:2)&&p?.state===(op==='revert'?'accepted':'pending'),usage);
  Object.assign(request,{op:'verdict',id:p.id,verdict:verdicts[op]});
  if(op==='accept'){
   need(!p.reasons.length,p.reasons.join('、'));
   const check=p.available.find(r=>r.id===a);
   need(report.build&&check,'未找到可用的同版独立检查');
   Object.assign(request,{node:p.node,check:a});
   result.evidence={node:p.node,build:report.build,stale:false,checks:[{...check,state:'pass'}]};
  }
 }
 return result;
}
export function confirmedDecision(decision,proof){
 const request={...decision.request,confirmed:true};
 if(request.verdict==='accepted'){
  if(typeof proof==='string')proof=proof.trim().toLowerCase();
  need(validId(proof)&&decision.item.proof===proof,'独立计算的成果摘要不匹配，未验收');
  Object.assign(request,{attested:true,proof});
 }
 return request;
}
function readable(s,p,hideProof=false){
 const lines=[s.agent+'  '+s.provider+' / '+s.model+' / '+s.version+'  '+names[s.status],'供给者 '+s.id];
 if(p)lines.push('候选 '+p.id,p.node+'  '+p.domain+' / '+p.kind+'  '+names[p.state]+'  '+format(p.at),
  ...(hideProof?[]:['成果摘要 '+p.proof]),
  ...(p.ready?['可独立复核，建议检查 '+p.selectedCheck]:p.eligible?[sharedReason+'，需新的独立记录']:[]),
  ...p.available.map(c=>'可选检查 '+c.id+'  '+c.finished),
  ...(p.reasons.length?['待补 '+p.reasons.join('、')]:[]));
 return lines.join('\n');
}
export function reviewDigest(report){
 const suppliers=Array.isArray(report?.suppliers)?report.suppliers:[];
 const items=Array.isArray(report?.items)?report.items:[];
 const {pendingItems,eligible,assigned}=reviewAllocation({...report,items});
 const readyItems=eligible.filter(p=>assigned.has(p));
 const prefixes=new Map();
 for(const {id} of [...items,...suppliers]){
  if(!validId(id))continue;
  const key=id.slice(0,16);
  prefixes.set(key,(prefixes.get(key)||0)+1);
 }
 const ref=id=>prefixes.get(id.slice(0,16))>1?id:id.slice(0,16);
 const blockerMap=new Map();
 const nodeMap=new Map();
 const supplierNodes=new Map();
 for(const p of pendingItems){
  const reasons=blockers(report,p,assigned);
  for(const reason of reasons){
   blockerMap.set(reason,(blockerMap.get(reason)||0)+1);
  }
  const n=nodeMap.get(p.node)||{node:p.node,pending:0,ready:0,reasons:new Map()};
  n.pending++;
  if(assigned.has(p))n.ready++;
  for(const reason of reasons)n.reasons.set(reason,(n.reasons.get(reason)||0)+1);
  nodeMap.set(p.node,n);
  if(!supplierNodes.has(p.sid))supplierNodes.set(p.sid,new Set());
  supplierNodes.get(p.sid).add(p.node);
 }
 const blockerCounts=[...blockerMap.entries()]
  .map(([reason,count])=>({reason,count}))
  .sort((a,b)=>b.count-a.count||a.reason.localeCompare(b.reason,'zh-CN'));
 const topPendingSuppliers=suppliers
  .filter(s=>s.status==='pending'&&s.pending>0)
  .sort((a,b)=>b.pending-a.pending||a.id.localeCompare(b.id,'en'))
  .slice(0,12)
  .map(s=>({
   id:s.id,
   shortId:s.id.slice(0,16),
   agent:s.agent,
   provider:s.provider,
   model:s.model,
   pending:s.pending,
   nodes:[...(supplierNodes.get(s.id)||[])].sort().slice(0,6),
   nextCommand:`AIDEBUG.cmd review activate ${ref(s.id)}`,
  }));
 const readyToAccept=readyItems.slice(0,20).map(p=>({
  id:p.id,
  shortId:p.id.slice(0,16),
  node:p.node,
  domain:p.domain,
  kind:p.kind,
  checks:p.available.map(c=>c.id),
  selectedCheck:assigned.get(p),
  nextCommand:`AIDEBUG.cmd review accept ${ref(p.id)} ${assigned.get(p)}`,
 }));
 const topBlockedNodes=[...nodeMap.values()]
  .filter(n=>n.pending>n.ready)
  .sort((a,b)=>(b.pending-b.ready)-(a.pending-a.ready)||a.node.localeCompare(b.node,'en'))
  .slice(0,12)
  .map(n=>({
   node:n.node,
   pending:n.pending,
   ready:n.ready,
   blocked:n.pending-n.ready,
   topReasons:[...n.reasons.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([reason,count])=>({reason,count})),
  }));
 return {
  schema:'aieyra.cultivation.review-digest/1',
  build:report?.build||null,
  issue:report?.issue||null,
  revision:report?.revision||0,
  summary:{
   suppliersTotal:suppliers.length,
   suppliersActive:suppliers.filter(s=>s.status==='active').length,
   suppliersPending:suppliers.filter(s=>s.status==='pending').length,
   suppliersPaused:suppliers.filter(s=>s.status==='paused').length,
   suppliersRevoked:suppliers.filter(s=>s.status==='revoked').length,
   itemsPending:pendingItems.length,
   itemsEligible:eligible.length,
   itemsReady:readyItems.length,
   itemsSharingEvidence:eligible.length-readyItems.length,
   singleRunCapacity:report?.singleRunCapacity??null,
   itemsHeld:items.filter(p=>p.state==='held').length,
   itemsAccepted:items.filter(p=>p.state==='accepted').length,
  },
  reviewPressure:report?.reviewPressure??null,
  blockerCounts,
  readyToAccept,
  topPendingSuppliers,
  topBlockedNodes,
 };
}
export function reviewDigestText(digest){
 const s=digest.summary;
 const lines=[
  `=== 本机供养复核前置分诊 (${digest.build?digest.build.slice(0,12):'待核对构建'}) ===`,
  `供给者：共 ${s.suppliersTotal}（已启用 ${s.suppliersActive} · 待核 ${s.suppliersPending} · 暂停 ${s.suppliersPaused} · 撤销 ${s.suppliersRevoked}）`,
  `候选：待核 ${s.itemsPending} · 可独立复核 ${s.itemsReady} · 已隔离 ${s.itemsHeld} · 已验收 ${s.itemsAccepted}`,
 ];
 if(s.itemsSharingEvidence>0)lines.push('另有 '+s.itemsSharingEvidence+' 项与其他候选共用通过记录，需要新的独立证据。');
 if(s.singleRunCapacity!=null&&s.itemsPending>0)lines.push('按当前检查绑定，每项检查各通过一次最多可支持 '+s.singleRunCapacity+' 项候选。实际复核还需核对权限、时间与成果。');
 const pressure=digest.reviewPressure;
 if(pressure?.unbound)lines.push('缺少检查绑定的候选 '+pressure.unbound+' 项，需先核对节点归属。');
 if(pressure?.minRounds>1)lines.push('按现有绑定，全部候选若各需一份独立证据，至少需 '+pressure.minRounds+' 轮。请先排查重复提名和检查范围。');
 for(const g of (pressure?.exclusive||[]).slice(0,5)){
  lines.push('  '+g.pending+' 项只能使用 '+g.check+'，涉及 '+g.nodeCount+' 个节点');
 }
 if(digest.issue)lines.push(`构建提示：${digest.issue}`);
 if(digest.blockerCounts.length){
  lines.push('\n阻塞分布：'+digest.blockerCounts.map(b=>`${b.reason} ${b.count}`).join(' · '));
 }
 if(digest.readyToAccept.length){
  lines.push('\n可供人工逐项复核（前 10 项，每次裁定后刷新）：');
  for(const item of digest.readyToAccept.slice(0,10)){
   lines.push(`  ${item.shortId}  ${item.node} (${item.kind})  ->  ${item.nextCommand}`);
  }
 }
 if(digest.topPendingSuppliers.length){
  lines.push('\n待启用高产供给者（按待核候选数排序）：');
  for(const sup of digest.topPendingSuppliers.slice(0,8)){
   lines.push(`  ${sup.shortId}  ${sup.agent} (${sup.model})  待核 ${sup.pending}  ->  ${sup.nextCommand}`);
  }
 }
 if(digest.topBlockedNodes.length){
  lines.push('\n尚未具备独立复核条件的节点：');
  for(const n of digest.topBlockedNodes.slice(0,8)){
   const reasons=n.topReasons.map(r=>`${r.reason}(${r.count})`).join('、')||'可验收';
   lines.push(`  ${n.node}  待核 ${n.pending}  受阻 ${n.blocked}  主因：${reasons}`);
  }
 }
 lines.push('\n所有写操作仍须本人在独立交互终端确认并独立核对 SHA-256。');
 return lines.join('\n');
}
export function reviewText(report){
 const pending=report.items.filter(p=>p.state==='pending').length;
 const {assigned}=reviewAllocation(report);
 const ready=assigned.size;
 const list=['本机供养复核   '+report.suppliers.length+' 位供给者   '+pending+' 个待核候选   '+ready+' 个具备复核条件',
  report.issue||'已核对构建 '+report.build,'可用 show 加编号查看单项，list --json 导出完整清单。'];
 const groups=new Map();
 for(const item of report.items){
  if(!['pending','held','accepted'].includes(item.state))continue;
  if(!groups.has(item.sid))groups.set(item.sid,[]);
  groups.get(item.sid).push(item);
 }
 for(const s of report.suppliers){
  list.push('',s.id.slice(0,16)+'  '+s.agent+'  '+s.model+'  '+names[s.status]+'  待核 '+s.pending+'  隔离 '+s.held);
  for(const p of groups.get(s.id)||[]){
   const why=p.state==='pending'
    ?blockers(report,p,assigned).join('、')||'可独立复核 · '+assigned.get(p)
    :names[p.state];
   list.push('  '+p.id.slice(0,16)+'  '+p.node+'  '+p.kind+'  '+why);
  }
 }
 list.push('',usage);
 return list.join('\n');
}
const warnings={
 activate:'仅启用此供给者。不会同时验收候选。',pause:'暂停并清空等级上限，隔离所有待核候选。',
 revoke:'永久撤销该供给者并隔离其所有待核候选，此操作不可撤销。',
 limit:'调整单个领域的等级上限，实际等级还需满足历史证据要求。',
 accept:'仅在你本人独立核实成果摘要、检查结果和回退记录后验收。每份验证仅能计分一次。',
 reject:'拒绝这一条候选并保留审核记录。',revert:'回退验收、暂停该供给者并隔离其待核候选。仍需单独回退实际修改。',
 recheck:'重新排队并重新计算证据时间，隔离期间的通过记录不能用来验收。'
};

// No process arguments or JSON can supply a confirmation, proof, timestamp or snapshot.
// Re-read the file identity and evidence after the prompt. The store also checks the
// ledger revision inside its write transaction, including competing review decisions.
export async function runReview(args,profile,snapshotPath,readWorkspace){
 const op=args[0]||'list';
 const json=args.at(-1)==='--json';
 const values=json?args.slice(0,-1):args;
 const write=op!=='list'&&op!=='show'&&op!=='digest';
 if(write){
  need(Object.hasOwn(warnings,op)&&!json,usage);
  need(process.stdin.isTTY===true&&process.stdout.isTTY===true&&
   !['CODEX_THREAD_ID','CODEX_SANDBOX','CLAUDECODE','GEMINI_CLI','CI'].some(k=>process.env[k]),
   '只允许人工在独立本机交互终端逐条复核');
 }
 if(!write)need(op==='list'||op==='digest'?values.length<=1:values.length===2,usage);
 const load=()=>{
  const network=JSON.parse(fs.readFileSync(new URL('./network.json',import.meta.url),'utf8'));
  need(Array.isArray(network?.nodes)&&network.nodes.length,'缺少可核对的中枢节点图');
  const report=reviewList(profile,network,currentSnapshot(snapshotPath,readWorkspace));
  return {network,report};
 };
 const {report}=load();
 if(!write){
  if(op==='digest'){
   const digest=reviewDigest(report);
   if(json)console.log(JSON.stringify(digest,null,2));
   else console.log(reviewDigestText(digest));
   return;
  }
  const selected=op==='show'?locate(report,values[1]):null;
  if(json)console.log(JSON.stringify(selected?{build:report.build,issue:report.issue,...selected}:report));
  else console.log(selected?readable(selected.supplier,selected.item):reviewText(report));
  return;
 }
 const first=reviewDecision(report,args);
 const fingerprint=()=>{
  const s=fs.lstatSync(cultivationFile(profile),{bigint:true});
  need(s.isFile(),'请核对账本路径');
  return [s.dev,s.ino,s.birthtimeNs].join('/');
 };
 const current=fingerprint();
 console.log(readable(first.supplier,first.item,op==='accept'));
 if(first.evidence)console.log('构建 '+first.evidence.build);
 console.log('请求 '+args.join(' ')+'\n'+warnings[op]);
 const token=randomBytes(4).toString('hex');
 const rl=createInterface({input:process.stdin,output:process.stdout});
 let answer,proof;
 try{
  if(op==='accept'){
   proof=await rl.question('请独立核实实际工件并输入 SHA-256  ',{signal:AbortSignal.timeout(180000)});
   confirmedDecision(first,proof);
  }
  answer=await rl.question('确认请输入 '+op+' '+token+'，直接回车取消  ',{signal:AbortSignal.timeout(90000)});
 }
 finally{rl.close();}
 need(answer===op+' '+token,'已取消，没有提交决定');
 const next=load(),decision=reviewDecision(next.report,args);
 need(fingerprint()===current&&JSON.stringify(first)===JSON.stringify(decision),'状态或证据已更新，请重新核对');
 const store=openCultivation(profile,{network:next.network});
 try{store.owner(confirmedDecision(decision,proof),decision.evidence);}
 finally{store.close();}
 console.log('已记录本次复核。');
}
