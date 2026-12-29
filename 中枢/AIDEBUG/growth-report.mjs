// AI-CHAIN: hub.growth -> hub.local | 汇聚供养计量、复核阻塞、潜意识模型、同版证据与程序联测为只读成长全景 | center | center.growth
import {spawnSync} from 'node:child_process';
import {project,root} from './project-sources.mjs';

export const growthStatusSchema='aieyra.os.growth-status/1';

export function readLocalGrowthPulse({cwd=root,spawn=spawnSync,timeoutMs=4000}={}){
 try{
  const res=spawn('python',['-B','-X','utf8',project('中枢/AIDEBUG/local/cli.py'),'growth-pulse'],{
   cwd,windowsHide:true,encoding:'utf8',timeout:timeoutMs,maxBuffer:2*1024*1024,
  });
  if(res?.status!==0||!res.stdout)return null;
  const parsed=JSON.parse(res.stdout);
  if(parsed?.schema!=='aieyra.central.growth-pulse/1')return null;
  return parsed;
 }catch{return null;}
}

function safeInt(v,fallback=null){
 return Number.isSafeInteger(v)&&v>=0?v:fallback;
}

function projectSourceBucket(bucket){
 if(!bucket||typeof bucket!=='object')return {receipts:0,input:null,output:null,cached:null,cacheKnown:0};
 const receipts=safeInt(bucket.receipts,0);
 const input=receipts>0?safeInt(bucket.input):null;
 const cached=safeInt(bucket.cached);
 return {
  receipts,
  input,
  output:receipts>0?safeInt(bucket.output):null,
  cached:input!==null&&cached<=input?cached:null,
  cacheKnown:safeInt(bucket.cacheKnown,0),
 };
}

export function buildGrowthStatus({
 buildId=null,
 growthFlow=null,
 reviewDigest=null,
 localPulse=null,
 evidencePlan=null,
 programs=null,
 now=Date.now(),
}={}){
 const resolvedBuild=buildId||evidencePlan?.buildId||reviewDigest?.build||null;
 const otherBuild=Boolean(evidencePlan?.buildId&&evidencePlan.buildId!==resolvedBuild);
 if(reviewDigest?.build&&reviewDigest.build!==resolvedBuild)reviewDigest=null;
 if(growthFlow?.schema!=='aieyra.growth.flow/1')growthFlow=null;
 const fleet=growthFlow?.fleet||{total:0,active:0,pending:0,paused:0,revoked:0};
 const rawSources=growthFlow?.sources||{};
 const sources={
  metered:projectSourceBucket(rawSources.metered),
  estimated:projectSourceBucket(rawSources.estimated),
  claimed:projectSourceBucket(rawSources.claimed),
  unknown:{receipts:safeInt(rawSources.unknown?.receipts,0),input:null,output:null,cached:null,cacheKnown:0},
 };
 const queue=growthFlow?.queue||{pending:0,awaitingActivation:0,unmappedPending:0,held:0,accepted:0,rejected:0,reverted:0};
 const tasks=Object.fromEntries(['total','completed','linked','blocked','interrupted','ready','doing','paused']
  .map(key=>[key,safeInt(growthFlow?.tasks?.[key])]));
 // Only public topology IDs and counters may cross the report boundary.
 const stalledNodes=(Array.isArray(growthFlow?.nodes)?growthFlow.nodes:[])
  .filter(n=>typeof n?.node==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,119}$/.test(n.node))
  .map(n=>({node:n.node,interrupted:safeInt(n.interrupted),blocked:safeInt(n.blocked)}))
  .filter(n=>n.interrupted>0||n.blocked>0);
 const next=growthFlow?.next;

 const cultivation={
  available:Boolean(growthFlow&&growthFlow.schema==='aieyra.growth.flow/1'),
  fleet:{
   total:safeInt(fleet.total,0),
   active:safeInt(fleet.active,0),
   pending:safeInt(fleet.pending,0),
   paused:safeInt(fleet.paused,0),
   revoked:safeInt(fleet.revoked,0),
  },
  sources,
  unassignedReceipts:safeInt(growthFlow?.unassigned,0),
  tasks,stalledNodes,
  queue:{
   pending:safeInt(queue.pending,0),
   awaitingActivation:safeInt(queue.awaitingActivation,0),
   unmappedPending:safeInt(queue.unmappedPending,null),
   held:safeInt(queue.held,0),
   accepted:safeInt(queue.accepted,0),
   rejected:safeInt(queue.rejected,0),
   reverted:safeInt(queue.reverted,0),
  },
  next:next?{kind:next.kind,node:next.node,reason:next.reason}:null,
  review:reviewDigest?{
   issue:reviewDigest.issue||null,
   revision:safeInt(reviewDigest.revision,0),
   itemsPending:safeInt(reviewDigest.summary?.itemsPending,0),
   itemsReady:reviewDigest.issue?0:safeInt(reviewDigest.summary?.itemsReady,0),
   itemsEligible:reviewDigest.issue?0:safeInt(reviewDigest.summary?.itemsEligible),
   itemsSharingEvidence:reviewDigest.issue?0:safeInt(reviewDigest.summary?.itemsSharingEvidence),
   singleRunCapacity:safeInt(reviewDigest.summary?.singleRunCapacity),
   minEvidenceRounds:safeInt(reviewDigest.reviewPressure?.minRounds),
   unboundItems:safeInt(reviewDigest.reviewPressure?.unbound),
   suppliersPending:safeInt(reviewDigest.summary?.suppliersPending,0),
   topBlockers:(reviewDigest.blockerCounts||[]).slice(0,5),
  }:null,
 };

 const rawSourceIndex=localPulse?.sourceIndex;
 const sourceIndex=rawSourceIndex&&typeof rawSourceIndex==='object'?{
  state:String(rawSourceIndex.state||'unknown'),
  files:safeInt(rawSourceIndex.files,0),
  edges:safeInt(rawSourceIndex.edges,0),
 }:null;
 const subconscious=localPulse&&localPulse.schema==='aieyra.central.growth-pulse/1'?{
  available:true,
  observations:safeInt(localPulse.observations,0),
  memories:safeInt(localPulse.memories,0),
  examples:safeInt(localPulse.examples,0),
  sourceIndex,
  situation:localPulse.situation||null,
  learning:localPulse.learning||null,
  activeModel:localPulse.activeModel||null,
  inferenceP95Ms:typeof localPulse.inferenceP95Ms==='number'&&Number.isFinite(localPulse.inferenceP95Ms)?localPulse.inferenceP95Ms:null,
  topRiskScenes:(localPulse.riskSummary?.topScenes||[]).slice(0,5),
 }:{available:false};

 const base=evidencePlan?.baseline;
 const eligible=safeInt(base?.nodesWithNonStaticChecks,0);
 const currentEv=safeInt(base?.nodesWithCurrentNonStaticEvidence,0);
 const coveragePct=eligible>0?Math.round(100*currentEv/eligible):0;
 const evidence=otherBuild?{available:false,state:'other-build'}:evidencePlan?{
  available:true,
  totalNodes:safeInt(base?.totalNodes,0),
  nodesWithNonStaticChecks:eligible,
  nodesWithCurrentNonStaticEvidence:currentEv,
  nodesFullyEvidenced:safeInt(base?.nodesFullyEvidenced),
  coveragePct,
  nonStaticBlocked:safeInt(base?.nonStaticBlocked),
  nonStaticExpired:safeInt(base?.nonStaticExpired),
  nonStaticUnknown:safeInt(base?.nonStaticUnknown),
  orphanFailedCount:safeInt(evidencePlan.orphanFailedCount),
  gradeableNodes:safeInt(base?.gradeableNodes,0),
  nonStaticFailed:safeInt(base?.nonStaticFailed,0),
  nonStaticPending:safeInt(base?.nonStaticPending,0),
  orphanCheckCount:safeInt(evidencePlan.orphanCheckCount,0),
  riskModelVersion:evidencePlan.riskModelVersion||null,
  topSteps:(evidencePlan.steps||[]).slice(0,5).map(s=>({
   rank:s.rank,
   scene:s.scene,
   command:s.command,
   failedChecks:s.failedChecks,
   expiredChecks:safeInt(s.expiredChecks),
   blockedChecks:safeInt(s.blockedChecks),
   unknownChecks:safeInt(s.unknownChecks),
   reviewNodesCovered:safeInt(s.reviewNodesCovered,0),
   reviewOnlyChecks:safeInt(s.reviewOnlyChecks,0),
   standbyNodesCovered:safeInt(s.standbyNodesCovered,0),
   checksUnlocked:s.checksUnlocked,
   newNodesCovered:s.newNodesCovered,
   cumulativeNodeCoveragePct:s.cumulativeNodeCoveragePct,
   ...(s.riskAdvisory?{riskAdvisory:{riskScore:s.riskAdvisory.riskScore,historicalFailRate:s.riskAdvisory.historicalFailRate,runs:s.riskAdvisory.runs,failures:s.riskAdvisory.failures}}:{}),
  })),
 }:{available:false};

 const programSummary=programs&&typeof programs==='object'?{
  state:String(programs.state||'missing'),
  completed:safeInt(programs.completed,null),
  total:safeInt(programs.total,null),
  stage:typeof programs.stage==='string'?programs.stage:null,
 }:{state:'unavailable',completed:null,total:null,stage:null};

 const nextActions=[];
 // A node with one passing check is covered even if another check has expired.
 const steps=(evidence.topSteps||[]).filter(s=>typeof s.command==='string'&&s.command.trim());
 const failed=steps.find(s=>s.failedChecks>0);
 const pending=steps.find(s=>!s.failedChecks&&(s.reviewNodesCovered>0||s.checksUnlocked>0||s.expiredChecks>0||s.blockedChecks>0||s.unknownChecks>0));
 if(failed)nextActions.push({priority:'P0',area:'evidence',command:failed.command,
  reason:`当前构建的 ${failed.scene} 有 ${failed.failedChecks} 项失败检查，优先复现并修复`});
 const unmappedFailure=evidence.orphanFailedCount>0||evidence.nonStaticFailed>0&&!failed;
 if(otherBuild||evidence.orphanCheckCount||unmappedFailure||evidence.nonStaticPending>0&&!steps.length){
  nextActions.push({priority:unmappedFailure?'P0':'P1',area:'evidence',
   reason:otherBuild?'证据计划属于其他构建，请先核对当前构建':unmappedFailure?'失败检查缺少可用的回放场景，请先核对检查归属':'有未决检查缺少可用的回放场景，请先核对检查归属',
   command:'node ./中枢/AIDEBUG/hub.mjs evidence-plan --json'});
 }
 if(pending){
  const gaps=[['过期',pending.expiredChecks],['受阻',pending.blockedChecks],['未验',pending.unknownChecks]]
   .filter(([,n])=>n>0).map(([label,n])=>label+' '+n+' 项').join('、');
  nextActions.push({priority:currentEv===0?'P1':'P2',area:'evidence',command:pending.command,
   reason:pending.reviewNodesCovered>0
    ?pending.scene+' 可为 '+pending.reviewNodesCovered+' 个待审节点复核补测，结果须独立核对'
    :`同版行为证据覆盖 ${currentEv}/${eligible} 个节点，${pending.scene} 仍有${gaps||pending.checksUnlocked+' 项待补检查'}`});
 }
 if(cultivation.queue.pending>0){
  nextActions.push({
   priority:cultivation.review?.itemsReady>0?'P1':'P2',
   area:'cultivation',
   reason:cultivation.review?.issue?'复核受阻，'+cultivation.review.issue+'。先核对当前构建与证据。':`栽培待复核 ${cultivation.queue.pending} 项（待启用供给者 ${cultivation.fleet.pending} 个，${cultivation.review?'可供人工复核 '+cultivation.review.itemsReady+' 项':'复核条件待核对'}）`,
   command:'node ./中枢/AIDEBUG/hub.mjs review digest',
  });
 }
 const stalled=stalledNodes.find(n=>n.interrupted>0)||stalledNodes[0];
 if(stalled)nextActions.push({priority:'P2',area:'cultivation',node:stalled.node,
  reason:`${stalled.node} 有${stalled.interrupted?'中断':'受阻'}任务，先核对该节点的原工位检查点与已交成果`,
  command:`node ./中枢/AIDEBUG/hub.mjs module ${stalled.node} --json`});
 if(programSummary.state!=='passed'&&programSummary.state!=='unavailable'){
  nextActions.push({
   priority:'P2',
   area:'programs',
   reason:`程序角色联测当前状态为 ${programSummary.state}，尚未封存同版通过证明`,
   command:'node ./中枢/AIDEBUG/hub.mjs agent-test --isolated',
  });
 }
 if(subconscious.available&&subconscious.situation?.freshness==='stale'){
  nextActions.push({
   priority:'P2',
   area:'subconscious',
   reason:'本地态势已过期，先只读核对主窗近期观测，离线时等待新样本',
   command:'node ./中枢/AIDEBUG/hub.mjs sense --json',
  });
 }

 return {
  schema:growthStatusSchema,
  observedAt:new Date(now).toISOString(),
  buildId:resolvedBuild,
  safetyBoundary:{
   readOnly:true,
   proposeOnly:true,
   autoApprove:false,
   autoMutate:false,
  },
  cultivation,
  subconscious,
  evidence,
  programs:programSummary,
  nextActions:nextActions.filter((a,i,all)=>all.findIndex(b=>b.command===a.command)===i),
 };
}

export function formatGrowthStatus(report){
 const fmtNum=v=>Number.isFinite(v)?v.toLocaleString('zh-CN'):'—';
 const tokenTotal=b=>b.input!==null&&b.output!==null?fmtNum(safeInt(b.input+b.output)):'—';
 const c=report.cultivation,s=c.sources;
 const lines=[
  `=== Aieyra OS 成长全景报告 (${report.buildId?report.buildId.slice(0,12):'未知构建'}) ===`,
 ];
 if(!c.available)lines.push('栽培账本暂不可用，供给者和计量待核对');
 else lines.push(
  `栽培供给：共 ${c.fleet.total} 席（已启用 ${c.fleet.active} · 待核 ${c.fleet.pending}）· 提案待核 ${c.queue.pending} · 已验收 ${c.queue.accepted} · 回退 ${c.queue.reverted}`,
  `Token 计量（按来源分桶，不混加）：系统实报 ${s.metered.receipts} 条 (${tokenTotal(s.metered)}) · 估算 ${s.estimated.receipts} 条 · 外部自报 ${s.claimed.receipts} 条 (${tokenTotal(s.claimed)}) · 未知 ${s.unknown.receipts} 条`,
 );
 if(c.review?.unboundItems)lines.push('缺少检查绑定 '+c.review.unboundItems+' 项，先核对归属。');
 if(c.review?.minEvidenceRounds>1)lines.push('按当前绑定，每项候选若各需独立证据，至少需 '+c.review.minEvidenceRounds+' 轮，先核对重复提名与检查覆盖范围。');
 if(c.review?.issue)lines.push('复核受阻，'+c.review.issue);
 if(c.available&&c.queue.pending>0&&c.review?.singleRunCapacity!=null)
  lines.push('按当前绑定，每项检查各通过一次最多支持 '+fmtNum(c.review.singleRunCapacity)+' 项候选，当前可独立复核 '+fmtNum(c.review.itemsReady)+' 项。');
 for(const n of c.stalledNodes||[])lines.push(`节点 ${n.node} · 中断 ${fmtNum(n.interrupted)} · 受阻 ${fmtNum(n.blocked)}`);
 if(report.subconscious?.available){
  const m=report.subconscious.activeModel;
  const lr=report.subconscious.learning;
  const fb=lr&&typeof lr.forecastBrier==='number'&&Number.isFinite(lr.forecastBrier)
   ?` · 前瞻 Brier ${lr.forecastBrier} (${lr.forecastScored||0} 条)`
   :'';
  const si=report.subconscious.sourceIndex;
  const idxTag=si&&si.state==='indexed'?` · 源码索引 ${fmtNum(si.files)} 文件 / ${fmtNum(si.edges)} 边`:'';
  const accText=typeof m?.validationAccuracy==='number'&&Number.isFinite(m.validationAccuracy)
   ?`${(m.validationAccuracy*100).toFixed(1)}%`
   :'—';
  lines.push(m
   ?`本地潜意识：样本 ${report.subconscious.examples} 条 · 现役模型 ${m.version}（acc ${accText} · F1 ${m.validationMacroF1??'—'} · Brier ${m.validationBrier??'—'} · P95 ${report.subconscious.inferenceP95Ms??'—'}ms${fb}）${idxTag}`
   :`本地潜意识：观测 ${report.subconscious.observations} 条 · 样本 ${report.subconscious.examples} 条 · 暂无现役模型${fb}${idxTag}`);
 }
 if(report.evidence?.state==='other-build')lines.push('证据计划属于其他构建，当前覆盖率待核对');
 if(report.evidence?.available){
  const e=report.evidence;
  const full=Number.isSafeInteger(e.nodesFullyEvidenced)?` · 完备覆盖 ${e.nodesFullyEvidenced}/${e.nodesWithNonStaticChecks}`:'';
  const details=[['过期',e.nonStaticExpired],['受阻',e.nonStaticBlocked],['未验',e.nonStaticUnknown],['未映射失败',e.orphanFailedCount]]
   .filter(([,count])=>count>0).map(([label,count])=>`${label} ${count}`);
  lines.push(`同版证据：${e.nodesWithCurrentNonStaticEvidence}/${e.nodesWithNonStaticChecks} 节点 (${e.coveragePct}%)${full} · 可评级 ${e.gradeableNodes} · 失败 ${e.nonStaticFailed} · 待补 ${e.nonStaticPending}`);
  if(details.length)lines.push(details.join(' · '));
 }
 lines.push(`程序联测：${report.programs?.state||'unknown'}`);
 if(report.nextActions?.length){
  lines.push('\n下一步高收益成长动作（只读建议，绝不代批或自动改码）：');
  for(const a of report.nextActions){
   lines.push(`  [${a.priority}/${a.area}] ${a.reason}`);
   lines.push(`     执行：${a.command}`);
  }
 }
 return lines.join('\n');
}
