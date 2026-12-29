// Compile only direct node bindings and explicitly named registered checks. Never execute a command
// supplied by a diagnostic, a profile, a trace, or an agent message.
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {sameSources} from './project-sources.mjs';
import {staticOnly} from './node-quality.mjs';

const required=['map.disk-build','map.core-build','map.runtime-build','map.bindings','edition.integrity'];
const ready=d=>d.disk?.state==='pass'&&/^[a-f0-9]{32}$/i.test(d.build?.build_id||'')&&
 d.resources?.state==='match'&&required.every(id=>d.rows.some(r=>r.id===id&&r.basis==='static'&&r.status==='pass'));
// Keep printed commands and actual selection under the same registry rules.
export function replayScene(def,id){
 if(typeof id!=='string'||!/^[a-z][a-z0-9-]{0,48}\.[a-z0-9-]+(?:\.[a-z0-9-]+)*$/.test(id)||
    !def||def.id!==id||staticOnly(def)||def.scene!==id.split('.')[0]||def.scene==='live-coding')return null;
 return def.scene;
}
const registered=(graph,id)=>Object.hasOwn(graph.checks,id)&&!!replayScene(graph.checks[id],id);

export function planRepair(graph,targets,data){
 if(!targets.length||targets.includes('all')&&targets.length!==1)throw Error('请指定节点 ID、check:检查编号或单独指定 all');
 const all=targets[0]==='all',unique=[...new Set(targets)];
 const nodes=all?Object.keys(graph.nodes):unique.filter(v=>!v.startsWith('check:'));
 const wanted=new Set(),unmapped=[];
 for(const target of unique){
  if(!target.startsWith('check:'))continue;
  const id=target.slice(6);
  if(!registered(graph,id))throw Error('请用 verification-coverage 核对可隔离复验的检查编号');
  wanted.add(id);
 }
 for(const id of nodes){
  if(!Object.hasOwn(graph.nodes,id))throw Error('目标不在工程图中，请先用 find 核对节点');
  const direct=(graph.nodes[id].checks||[]).filter(c=>!required.includes(c));
  if(!direct.length||direct.some(c=>!registered(graph,c)))unmapped.push(id);
  for(const c of direct)if(registered(graph,c))wanted.add(c);
 }
 if(all)for(const id of Object.keys(graph.checks)){
  if(!registered(graph,id))throw Error('存在不能安全隔离执行的检查');
  wanted.add(id);
 }
 const checks=[...wanted],scenes=[...new Set(checks.map(id=>graph.checks[id].scene))];
 const blockers=required.filter(id=>!data.rows.some(r=>r.id===id&&r.basis==='static'&&r.status==='pass'));
 if(!ready(data)&&!blockers.length)blockers.push('identity');
 if(!scenes.length)blockers.push('no-scenes');
 return {schema:'aieyra.hub.repair-check/1',state:blockers.length?'blocked':'planned',buildId:data.build?.build_id||null,
  nodes,checks,scenes,unmapped,blockers,scope:'按场景回放，只对选定的登记断言出具复验结果。业务恢复及提报关闭仍需接入的 Agent 或负责人核实。'};
}

// 'after' contains ONLY receipts from the fresh suite's random output paths.
// Re-read the sealed captures and re-evaluate the engine, bindings and recipe.
export function assessRepair({plan,before,after,report,now=Date.now()}){
 const blocked=reason=>({...plan,state:'blocked',blockers:[...plan.blockers,reason],verified:[],failed:[],pending:plan.checks});
 if(plan.state!=='planned'||!ready(before)||!ready(after)||!report?.stable||
    after.build.build_id!==plan.buildId||before.build.build_id!==plan.buildId||
    !sameSources(before.current,after.current)||!sameSources(before.current,report.sources)||
    [after.disk,report.disk].some(d=>!d||d.binarySHA!==before.disk.binarySHA||d.receiptSHA!==before.disk.receiptSHA))
  return blocked('identity');
 if(after.evidenceErrors.length||report.steps.length!==plan.scenes.length)return blocked('receipts');
 const verified=[],failed=[],pending=[];
 const byScene=new Map();
 for(const scene of plan.scenes){
  const step=report.steps.find(s=>s.id==='replay-'+scene);
  const runs=after.runs.filter(r=>r.scene===scene);
  const r=runs[0],at=Date.parse(r?.finished);
  if(!step?.evidence||runs.length!==1||!r.id||r.fault!=null||r.reasons.length||r.build?.build_id!==plan.buildId||
     r.observation!==pathToFileURL(path.join(step.evidence,'observation.json')).href||
     !(at>=Date.parse(step.startedAt)&&at<=Date.parse(step.finishedAt)&&at<=now))return blocked('receipt-'+scene);
  byScene.set(scene,{r,step});
 }
 const lookup=new Map(after.rows.map(row=>[row.id,row]));
 for(const id of plan.checks){
  const row=lookup.get(id),pair=byScene.get(id.split('.')[0]);
  const {r,step}=pair;
  if(row?.basis!=='isolated-window'||row.run!==r.id||row.scene!==r.scene||row.observation!==r.observation||
     row.finished!==r.finished||row.status!==row.observedState)pending.push(id);
  else if(row.status==='fail')failed.push(id);
  else if(row.status==='pass'&&step.state==='pass'&&step.exit===0&&!r.firstBreak)verified.push(id);
  else pending.push(id);
 }
 const state=failed.length||report.state==='fail'?'failed':report.state!=='pass'||pending.length||plan.unmapped.length?'incomplete':'verified';
 return {...plan,state,verified,failed,pending};
}
