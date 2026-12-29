// AI-NODE: hub.evidence-plan | 中枢同版证据缺口贪心覆盖规划与 Go 本地工具链容错 | 中枢/AIDEBUG/evidence-plan.mjs | center.map
// AI-CHAIN: hub.evidence-plan -> hub.engine | 按当前构建未决检查、节点覆盖与跨构建贝叶斯风险排序最小回放序列，不伪造任何通过证据 | center | center.map
import path from 'node:path';
import {ratingRequirements,staticOnly} from './node-quality.mjs';
import {allocateChecks,reviewDemand} from './cultivation-review.mjs';
import {spawnSync} from 'node:child_process';
import {project,root} from './project-sources.mjs';
import {replayScene} from './repair-check.mjs';

const STATIC_CHECK_RE=/^(?:map\.|edition\.)/;
const PENDING_STATES=new Set(['fail','blocked','expired','unknown']);
const SCENE_ID_RE=/^[a-z][a-z0-9-]{1,40}$/;

function isStaticRow(row){
 return staticOnly(row);
}

// The replay entry point rejects a missing or mismatched runtime before it
// launches a window. Keep the ranking, but offer only a read-only check.
export function replayPreflight(scene,checks,state){
 if(!['mismatch','unknown'].includes(state)||['agent-test','windows','startup'].includes(scene))return null;
 const check=Array.isArray(checks)&&checks.find(id=>replayScene({id,scene},id));
 return {
  blocker:'map.runtime-build',state,
  guidance:state==='mismatch'?'运行资源与磁盘版本不一致，先在隔离副本构建匹配的候选版':'运行资源指纹待核对，先确认候选程序和构建回执齐全',
  command:check?'node ./中枢/AIDEBUG/hub.mjs repair-check check:'+check+' --json':'node ./中枢/AIDEBUG/hub.mjs resource-digest',
 };
}

function commandForScene(scene){
 if(scene==='agent-test')return 'node ./中枢/AIDEBUG/hub.mjs agent-test --isolated';
 if(scene==='startup')return 'node ./中枢/AIDEBUG/hub.mjs startup --isolated';
 if(scene==='windows')return 'node ./中枢/AIDEBUG/hub.mjs windows --isolated';
 return `node ./中枢/AIDEBUG/hub.mjs replay ${scene} --isolated`;
}

// Read local empirical-Bayes risk ranking (M08: advisory ordering only, never replaces replay verdicts).
export function readLocalRiskRanking({cwd=root,spawn=spawnSync,timeoutMs=4000}={}){
 try{
  const res=spawn('python',['-B','-X','utf8',project('中枢/AIDEBUG/local/cli.py'),'risk-ranking'],{
   cwd,windowsHide:true,encoding:'utf8',timeout:timeoutMs,maxBuffer:2*1024*1024,
  });
  if(res?.status!==0||!res.stdout)return null;
  const parsed=JSON.parse(res.stdout);
  if(parsed?.schema!=='aieyra.central.risk-ranking/1'||!Array.isArray(parsed.scenes))return null;
  return parsed;
 }catch{return null;}
}

function indexRiskRanking(riskRanking){
 const map=new Map();
 if(!riskRanking||!Array.isArray(riskRanking.scenes))return map;
 for(const row of riskRanking.scenes){
  if(typeof row?.scene!=='string'||!row.scene)continue;
  map.set(row.scene,{
   riskScore:typeof row.riskScore==='number'&&Number.isFinite(row.riskScore)?Math.round(row.riskScore*10000)/10000:null,
   historicalFailRate:typeof row.historicalFailRate==='number'&&Number.isFinite(row.historicalFailRate)?Math.round(row.historicalFailRate*10000)/10000:null,
   modelDegradedProb:typeof row.modelDegradedProb==='number'&&Number.isFinite(row.modelDegradedProb)?Math.round(row.modelDegradedProb*10000)/10000:null,
   runs:Number.isSafeInteger(row.runs)&&row.runs>=0?row.runs:0,
   failures:Number.isSafeInteger(row.failures)&&row.failures>=0?row.failures:0,
   buildState:typeof row.buildState==='string'?row.buildState:'unknown',
   topDrivers:Array.isArray(row.topDrivers)?row.topDrivers.slice(0,3).map(d=>({
    feature:String(d?.feature||''),
    bucket:String(d?.bucket||''),
    logOdds:typeof d?.logOdds==='number'&&Number.isFinite(d.logOdds)?Math.round(d.logOdds*10000)/10000:null,
   })):[],
  });
 }
 return map;
}

export function planEvidenceRefresh(network,rows=[],quality=null,{buildId=null,limit=12,now=Date.now(),riskRanking=null,reviewReport=null}={}){
 const riskByScene=indexRiskRanking(riskRanking);
 const nodes=Array.isArray(network?.nodes)?network.nodes:[];
 const maxSteps=Number.isSafeInteger(limit)&&limit>0?Math.min(limit,50):12;
 const rowById=new Map();
 for(const row of Array.isArray(rows)?rows:[]){
  if(row?.id)rowById.set(row.id,row);
 }

 const runtime=rowById.get('map.runtime-build');
 const runtimeState=runtime?.basis==='static'&&runtime.status!=='pass'
  ?runtime.status==='fail'?'mismatch':'unknown':null;
 const checkOwners=new Map();
 const nodeNonStaticChecks=new Map();
 const nodeHasCurrentNonStatic=new Set();
 const nodeFullyEvidenced=new Set();
 for(const node of nodes){
  if(!node?.id)continue;
  const ids=Array.isArray(node.checkIds)?node.checkIds:[];
  const nonStatic=[];
  let allPass=true;
  for(const cid of new Set(ids)){
   const r=rowById.get(cid);
   if(typeof cid!=='string'||!cid||r?.status==='na'||(r?isStaticRow(r):STATIC_CHECK_RE.test(cid)))continue;
   // Missing rows have no trustworthy scene. Keep them visible without manufacturing a replay.
   if(!r)rowById.set(cid,{id:cid,status:'unknown'});
   nonStatic.push(cid);
   if(!checkOwners.has(cid))checkOwners.set(cid,new Set());
   checkOwners.get(cid).add(node.id);
   if(r?.status==='pass')nodeHasCurrentNonStatic.add(node.id);
   else allPass=false;
  }
  if(nonStatic.length){
   nodeNonStaticChecks.set(node.id,nonStatic);
   if(allPass)nodeFullyEvidenced.add(node.id);
  }
 }

 let staticPassed=0,nonStaticPassed=0,nonStaticFailed=0,nonStaticBlocked=0,nonStaticExpired=0,nonStaticUnknown=0,nonStaticPending=0;
 const sceneBuckets=new Map();
 const {active,reserve,allocated}=reviewDemand(reviewReport,buildId||quality?.buildId);
 function sceneBucket(scene){
  if(!sceneBuckets.has(scene))sceneBuckets.set(scene,{
   scene,checks:[],rechecks:[],failed:0,blocked:0,expired:0,unknown:0,nodes:new Set(),failedNodes:new Set(),
  });
  return sceneBuckets.get(scene);
 }
 const orphanChecks=[];
 for(const row of rowById.values()){
  if(row.status==='na')continue;
  if(isStaticRow(row)){
   if(row.status==='pass')staticPassed++;
   continue;
  }
  if(row.status==='pass'){
   nonStaticPassed++;
   // A valid pass can predate the submission. Request a fresh receipt
   // without changing the baseline, and never displace an allocated proof.
   if(active.size&&!allocated.has(row.id)&&typeof row.scene==='string'&&SCENE_ID_RE.test(row.scene)&&
     [...(checkOwners.get(row.id)||[])].some(node=>active.has(node))){
    sceneBucket(row.scene).rechecks.push(row.id);
   }
   continue;
  }
  if(!PENDING_STATES.has(row.status))continue;
  if(row.status==='fail')nonStaticFailed++;
  else if(row.status==='blocked')nonStaticBlocked++;
  else if(row.status==='expired')nonStaticExpired++;
  else nonStaticUnknown++;
  nonStaticPending++;
  const scene=typeof row.scene==='string'&&SCENE_ID_RE.test(row.scene)?row.scene:null;
  if(!scene){
   orphanChecks.push({id:row.id,status:row.status,nodes:[...(checkOwners.get(row.id)||[])]});
   continue;
  }
  const bucket=sceneBucket(scene);
  bucket.checks.push(row.id);
  if(row.status==='fail')bucket.failed++;
  else if(row.status==='blocked')bucket.blocked++;
  else if(row.status==='expired')bucket.expired++;
  else bucket.unknown++;
  for(const nid of checkOwners.get(row.id)||[]){
   bucket.nodes.add(nid);
   if(row.status==='fail')bucket.failedNodes.add(nid);
  }
 }

 // New receipts must be distinct. Count each review node once and keep
 // unactivated suppliers only as a tie-breaker for existing coverage gaps.
 function opportunity(bucket){
  const mandatory=new Set(bucket.checks);
  const ids=bucket.checks.concat(bucket.rechecks);
  const match=(checks,nodes)=>nodes.size?allocateChecks(checks,id=>
   [...(checkOwners.get(id)||[])].filter(node=>nodes.has(node))):new Map();
  const review=match(ids,active);
  const standby=match(bucket.checks.filter(id=>!review.has(id)),reserve);
  return {review,standby,extra:[...review.keys()].filter(id=>!mandatory.has(id))};
 }
 // A projection over declared scenarios only. It never fills in a receipt or
 // promotes a node, even when all of its outstanding scenarios are scheduled.
 const design={nodes:Object.create(null),assessed:0,potential:0,needsScenes:0,needsAxes:0,both:0,unmapped:0};
 const candidates=new Map();
 if(!buildId||!quality?.buildId||quality.buildId===buildId){
  for(const node of nodes){
   const q=quality?.nodes?.[node.id],info=q?.design;
   if(!info||q.state==='na')continue;
   design.nodes[node.id]=info;
   design.assessed++;
   if(info.needsScenes)design.needsScenes++;
   if(info.needsAxes)design.needsAxes++;
   if(info.needsScenes&&info.needsAxes)design.both++;
   if(info.unmapped)design.unmapped++;
   if(info.needsScenes||info.needsAxes||info.unmapped)continue;
   design.potential++;
   const pending=new Set();
   for(const id of nodeNonStaticChecks.get(node.id)||[]){
    const row=rowById.get(id);
    if(row.status!=='pass')pending.add(row.scene);
   }
   if(pending.size)candidates.set(node.id,pending);
  }
 }
 const remaining=new Map(sceneBuckets);
 const coveredNodes=new Set(nodeHasCurrentNonStatic);
 const eligibleNodesTotal=nodeNonStaticChecks.size;
 const steps=[];
 const compareScore=(a,b)=>{
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];
  return 0;
 };
 while(remaining.size>0&&steps.length<maxSteps){
  let best=null,bestScore=null,selected=null;
  for(const bucket of remaining.values()){
   const gain=opportunity(bucket);
   if(!bucket.checks.length&&!gain.review.size){remaining.delete(bucket.scene);continue;}
   let newNodes=0;
   for(const nid of bucket.nodes)if(!coveredNodes.has(nid))newNodes++;
   const risk=riskByScene.get(bucket.scene);
   const riskWeight=risk?.riskScore!=null?Math.round(risk.riskScore*10000):0;
   const score=[bucket.failed>0?1:0,bucket.failed,bucket.failed?0:gain.review.size,newNodes,riskWeight,
    bucket.blocked,bucket.failed?0:gain.standby.size,bucket.checks.length];
   const cmp=bestScore?compareScore(score,bestScore):1;
   if(!best||cmp>0||(cmp===0&&bucket.scene.localeCompare(best.scene,'en')<0)){
    best=bucket;selected=gain;
    bestScore=score;
   }
  }
  if(!best)break;
  remaining.delete(best.scene);
  for(const node of selected.review.values())active.delete(node);
  for(const node of selected.standby.values())reserve.delete(node);
  const newlyCovered=[];
  for(const nid of best.nodes){
   if(!coveredNodes.has(nid)){
    coveredNodes.add(nid);
    newlyCovered.push(nid);
   }
  }
  const failedNodesList=[...best.failedNodes].sort().slice(0,6);
  const sampleNodes=newlyCovered.length?newlyCovered.sort().slice(0,6):failedNodesList;
  let newlyEligible=0;
  for(const [id,pending] of candidates){
   if(pending.delete(best.scene)&&pending.size===0){
    newlyEligible++;
    candidates.delete(id);
   }
  }
  const riskAdvisory=riskByScene.get(best.scene)||null;
  const sampleChecks=best.checks.concat(selected.extra).sort().slice(0,6);
  const preflight=replayPreflight(best.scene,sampleChecks,runtimeState);
  steps.push({
   rank:steps.length+1,
   scene:best.scene,
   command:preflight?.command??commandForScene(best.scene),
   ...(preflight?{preflight}:{}),
   failedChecks:best.failed,
   blockedChecks:best.blocked,
   expiredChecks:best.expired,
   unknownChecks:best.unknown,
   checksUnlocked:best.checks.length,
   reviewNodesCovered:selected.review.size,
   reviewOnlyChecks:selected.extra.length,
   standbyNodesCovered:selected.standby.size,
   sampleChecks,
   newNodesCovered:newlyCovered.length,newlyEligible,
   totalSceneNodes:best.nodes.size,
   failedNodes:failedNodesList,
   sampleNodes,
   cumulativeNodesCovered:coveredNodes.size,
   cumulativeNodeCoveragePct:eligibleNodesTotal?Math.round(100*coveredNodes.size/eligibleNodesTotal):0,
   ...(riskAdvisory?{riskAdvisory}:{}),
  });
 }

 const qNodes=quality?.nodes?Object.values(quality.nodes):[];
 const evidencedNodes=qNodes.filter(n=>n?.measured>0||n?.score!=null).length;
 const gradeableNodes=qNodes.filter(n=>n?.grade&&n.grade!=='—').length;
 // Bound only the preview, never the failure count. Keep input order within each group.
 const failures=orphanChecks.filter(c=>c.status==='fail');
 const orphanFailedCount=failures.length;
 const preview=failures.slice(0,20);
 if(preview.length<20)preview.push(...orphanChecks.filter(c=>c.status!=='fail').slice(0,20-preview.length));

 return {
  schema:'aieyra.hub.evidence-plan/1',
  observedAt:new Date(now).toISOString(),
  buildId:buildId||quality?.buildId||null,
  provenanceBoundary:'planner_only_no_forged_evidence',
  riskModelVersion:riskRanking?.modelVersion||null,
  baseline:{
   totalNodes:nodes.length,
   nodesWithNonStaticChecks:eligibleNodesTotal,
   nodesWithCurrentNonStaticEvidence:nodeHasCurrentNonStatic.size,
   nodesFullyEvidenced:nodeFullyEvidenced.size,
   evidencedNodes,
   gradeableNodes,
   staticPassed,
   nonStaticPassed,
   nonStaticFailed,
   nonStaticBlocked,
   nonStaticExpired,
   nonStaticUnknown,
   nonStaticPending,
  },
  design,steps,
  remainingScenes:[...remaining.values()].filter(bucket=>bucket.checks.length||opportunity(bucket).review.size).length,
  orphanChecks:preview,
  orphanCheckCount:orphanChecks.length,
  orphanFailedCount,
 };
}

export function formatEvidencePlan(plan){
 const b=plan.baseline;
 const fullTag=Number.isSafeInteger(b.nodesFullyEvidenced)?` · 完备覆盖 ${b.nodesFullyEvidenced}/${b.nodesWithNonStaticChecks}`:'';
 const detailParts=[];
 if(b.nonStaticBlocked)detailParts.push(`阻塞 ${b.nonStaticBlocked}`);
 if(b.nonStaticExpired)detailParts.push(`过期 ${b.nonStaticExpired}`);
 const pendingDetail=detailParts.length?`（含 ${detailParts.join(' / ')}）`:'';
 const lines=[
  `=== 中枢同版证据增量覆盖规划 (${plan.buildId?plan.buildId.slice(0,12):'未知构建'}) ===`,
  `基线：总节点 ${b.totalNodes} · 含行为检查节点 ${b.nodesWithNonStaticChecks} · 已有同版行为证据 ${b.nodesWithCurrentNonStaticEvidence}${fullTag} · 可评级 ${b.gradeableNodes}`,
  `检查：静态通过 ${b.staticPassed} · 行为通过 ${b.nonStaticPassed} · 失败 ${b.nonStaticFailed} · 待补/过期 ${b.nonStaticPending}${pendingDetail}`,
 ];
 if(plan.design?.assessed){
  const d=plan.design;
  lines.push('已登记检查可覆盖评级要求的上限 '+d.potential+'/'+d.assessed+' 个节点，仅表示设计覆盖，不代表已通过。',
   '独立场景不足 '+d.needsScenes+' 个，维度覆盖不足 '+d.needsAxes+' 个，两项都缺 '+d.both+' 个。');
  const next=Object.entries(d.nodes).filter(([,n])=>n.needsScenes&&!n.needsAxes&&!n.unmapped);
  if(next.length){
   const [id,n]=next[0];
   lines.push('可优先补充独立场景  '+id+'  已登记 '+n.scenes+'/'+ratingRequirements.scenes+' 个场景，覆盖 '+n.coveredAxes+'/'+n.applicableAxes+' 个维度。');
  }
 }
 if(!plan.steps.length){
  lines.push(plan.orphanCheckCount?'请先补齐场景映射，再安排隔离回放。':'当前没有待补齐的隔离回放场景。');
 }else{
  lines.push('\n按收益排序的最小隔离回放序列（贪心集合覆盖，不伪造证据）：');
  for(const s of plan.steps){
   const failTag=s.failedChecks?` · 失败 ${s.failedChecks}`:'';
   const reviewTag=s.reviewNodesCovered?' · 复核补测 '+s.reviewNodesCovered+' 个节点':'';
   const reserveTag=s.standbyNodesCovered?' · 涉及待启用供给者的节点 '+s.standbyNodesCovered+' 个':'';
   const risk=s.riskAdvisory;
   const riskTag=risk&&risk.runs>0&&risk.failures>0
    ?` · 历史失效率 ${Math.round((risk.historicalFailRate||0)*100)}% (${risk.failures}/${risk.runs})`
    :(risk?.riskScore!=null?` · 风险分 ${risk.riskScore}`:'');
   lines.push(`  #${s.rank} [${s.scene}] 解锁检查 ${s.checksUnlocked}${failTag}${reviewTag}${reserveTag} · 新增节点 ${s.newNodesCovered}（累计 ${s.cumulativeNodesCovered}/${b.nodesWithNonStaticChecks}, ${s.cumulativeNodeCoveragePct}%）${riskTag}`);
   if(plan.design?.assessed)lines.push('     预估本步补齐全部行为场景且满足设计门槛的节点 '+s.newlyEligible+' 个');
   if(s.preflight)lines.push('     '+s.preflight.guidance+'。只读核对 '+s.command);
   else lines.push(`     执行：${s.command}`);
  }
  if(plan.remainingScenes)lines.push(`  … 另有 ${plan.remainingScenes} 个场景未展开（可用 --limit 调大）`);
 }
 if(plan.orphanCheckCount){
  lines.push(`\n无场景映射的未决检查：${plan.orphanCheckCount} 项（失败 ${plan.orphanFailedCount??0} 项，首项：${plan.orphanChecks[0]?.id||'—'}）`);
 }
 return lines.join('\n');
}

export function runGoWithToolchainFallback(goArgs,{cwd,env=process.env,spawn,platform=process.platform,arch=process.arch,findHealthy,readMinVersion,stdio='inherit'}={}){
 const baseEnv={...env,GOMAXPROCS:'1',GOFLAGS:'-p=1'};
 const first=spawn('go',goArgs,{cwd,env:baseEnv,encoding:'utf8',windowsHide:true});
 const stderr=typeof first.stderr==='string'?first.stderr:'';
 const broken=first.status!==0&&/(?:is not in std|no such tool|cannot find GOROOT|toolchain)/i.test(stderr);
 const pinned=!!(env.GOTOOLCHAIN&&env.GOTOOLCHAIN!=='auto');
 if(broken&&!pinned&&typeof findHealthy==='function'){
  let cache=env.GOMODCACHE||'';
  if(!cache){
   const envRes=spawn('go',['env','GOMODCACHE'],{cwd,windowsHide:true,encoding:'utf8',timeout:5000,env:{...baseEnv,GOTOOLCHAIN:'local'}});
   if(envRes.status===0)cache=(envRes.stdout||'').trim();
  }
  const minVersion=typeof readMinVersion==='function'?readMinVersion(path.join(cwd,'go.mod')):null;
  const fallback=findHealthy({modCache:cache,platform,arch,minVersion});
  if(fallback){
   return spawn(fallback.bin,goArgs,{cwd,env:{...baseEnv,GOROOT:fallback.dir,GOTOOLCHAIN:'local'},stdio,windowsHide:true});
  }
 }
 if(stdio==='inherit'){
  if(first.stdout)process.stdout.write(first.stdout);
  if(first.stderr)process.stderr.write(first.stderr);
 }
 return first;
}
