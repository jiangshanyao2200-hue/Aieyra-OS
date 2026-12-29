// AI-CHAIN: hub.self-heal -> hub.sensing | 同一操作内定位首个断点，实窗和隔离证据分别核对 | center | center.sensing
import {monitoredNode} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {outcomeAge,outcomeFailure,safeOutcomes} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import {operationFlow,safeOperations} from '../../核心/OS/Client/Desktop/ui/operation-evidence.mjs';
import {chipNames,outcomeGuide,outcomeText,outcomeTitles} from './situation.mjs';

const bounded=(items,n)=>Array.isArray(items)?items.slice(0,n):[];
const validId=id=>typeof id==='string'&&id.length<=96&&/^[a-z][a-z0-9-]*(?:\.[a-z0-9-]+)+$/.test(id);
const known=(graph,id)=>validId(id)&&Object.hasOwn(graph?.nodes||{},id);
const fresh=(at,now,ttl)=>Number.isSafeInteger(at)&&at>0&&at<=now&&now-at<ttl;
const step=(nodeId,label,state)=>({nodeId,label,state});
const broken=s=>s==='failed'||s==='blocked';
const rank={failed:0,blocked:1,recovered:2,unknown:3,observed:4};

// routeResult in ui-outcomes checks these conditions in order. The original
// click supplied both endpoints. Never chain two separate navigation rows.
function navigation(row){
 const {node,from,result}=row;
 const steps=[];
 if(from)steps.push(step(from,'点击程序入口','observed'));
 steps.push(step(node,'切换到目标程序',result==='wrong'?'failed':'observed'));
 const panel=result==='hidden'?'failed':['wrong','unknown'].includes(result)?'unknown':'observed';
 steps.push(step(node,'目标页面可见',panel));
 // A native surface or a browser placeholder proves only the shell.
 const shellOnly=node==='link.canvas'||node==='browser.surface';
 if(!shellOnly||result==='empty')steps.push(step(node,'主区域可见',result==='empty'?'failed':result==='ok'?'observed':'unknown'));
 if(shellOnly)steps.push(step(node,'程序内部内容','unknown'));
 return steps;
}

function liveFlows({graph,sense,buildId,now},gaps){
 if(sense?.schema!=='aieyra.hub.sense/1'||sense.online!==true||!fresh(sense.at,now,outcomeAge)||
    sense.build!==buildId||sense.identityMatch===false||
    !['alert','watch','rising','steady','learning','waiting'].includes(sense.state)){
  gaps.add('缺少当前构建的有效现场快照');return [];
 }
 const rows=bounded(sense.outcomes,96).filter(r=>r&&r.status!=='stale'&&r.stale!==true&&fresh(r.at,now,outcomeAge));
 const outcomes=safeOutcomes(rows,id=>monitoredNode(id)&&known(graph,id),sense.at);
 const operations=safeOperations(sense.operations,sense.at,sense.hostStartedAt||0)
  .map(row=>operationFlow(row,now)).filter(flow=>flow&&known(graph,flow.nodeId));
 if(!outcomes.length&&!operations.length)gaps.add('没有近期操作回执');
 // The legacy conversation signal only records success. Keep it for old
 // builds but never let it mask an interrupted turn or duplicate a new one.
 const turns=operations.some(flow=>flow.scenario==='eyra.turn');
 const legacy=outcomes.filter(row=>!turns||row.kind!=='conversation').map(row=>{
  const {node,kind,from,result,at}=row;
  const pending=result==='unknown'||result==='unconfirmed';
  // Failure history belongs to a control, not to a route, a call or a task.
  const retry=result==='ok'&&fresh(row.failedAt,now,outcomeAge)&&row.failedAt<at&&outcomeFailure(kind,row.failed);
  const state=pending?'unknown':outcomeFailure(kind,result)?'failed':retry?'recovered':'observed';
  const path=(from?chipNames[from]+' → ':'')+chipNames[node];
  const title=outcomeTitles[kind],detail=outcomeText(row);
  const summary=path+' · '+title+' · '+detail+(retry?'，同类操作曾失败，原操作仍待复验':'');
  const steps=kind==='navigation'?navigation(row):[step(node,title,state==='observed'||retry?'observed':state)];
  return {source:'live',nodeId:node,state,at,kind,result,...(from?{from}:{}),steps,summary,
   ...(retry?{previous:{at:row.failedAt,result:row.failed}}:{}),verify:from?
   '从'+chipNames[from]+'重新进入'+chipNames[node]+'，核对目标页面、主区域和实际内容':outcomeGuide[kind]};
 });
 return [...operations,...legacy];
}

// agentGrowth projects only the first missing step of each role. It cannot
// attest that every earlier step passed when proof review rejected a receipt.
const roles={Nova:['中枢','hub.map'],Vex:['中枢','hub.map'],Lino:['Link','link.canvas'],
 Eyra:['首页','os.home'],Vera:['首页','os.home'],Aria:['Code','code.canvas'],Mira:['Code','code.canvas'],
 Iris:['Workspace','workspace.canvas'],Sera:['设置','settings.main'],Navi:['浏览器','browser.surface'],
 Orin:['运营','operations.canvas']};
const stages=['打开程序','定位程序界面','读取操作前画面','读取程序状态','核对工作状态','等待协作回信','核对工具回执','回到原会话','核对操作结果'];
function programFlows({programs,buildId,graph,now},gaps){
 if(!['passed','review'].includes(programs?.state)||!fresh(programs.at,now,86400000)||
    programs.build!==buildId||!Array.isArray(programs.items)||programs.items.length>32){
  gaps.add('未取得同版程序联测明细');return [];
 }
 const flows=[];
 for(const item of programs.items){
  if(typeof item?.name!=='string'||!Object.hasOwn(roles,item.name))continue;
  const {name,stage,passed}=item,[app,nodeId]=roles[name];
  if(app!==item.app||!known(graph,nodeId)||programs.items.filter(r=>r?.name===name).length!==1)continue;
  const done=passed===true&&stage==='已完成';
  if(!done&&(passed!==false||!stages.includes(stage)||programs.state==='passed'))continue;
  const state=done?'observed':'blocked';
  const steps=done?['打开程序','读取程序状态','核对工具回执','回到原会话'].map(label=>step(nodeId,label,state)):
   [step(nodeId,stage,state)];
  flows.push({source:'program',nodeId,state,at:programs.at,steps,
   summary:'隔离联测 · '+app+' '+name+' · '+(done?'程序往返已核对':stage+'待复核'),
   verify:'在同版隔离联测中核对 '+name+' 的收件、工具回执、原会话确认与界面结果'});
 }
 if(!flows.length)gaps.add('联测没有可独立确认的角色步骤');
 return flows;
}

// Only a sealed ordinary run can establish execution order. Graph membership
// locates a check, never the cause. Do not pick one owner of a shared check.
function replayFlows({runs,rows,graph,buildId,now},gaps){
 if(!Array.isArray(runs)||!Array.isArray(rows)){
  gaps.add('未扫描隔离回放');return [];
 }
 const owners=new Map(),receipts=new Map(),flows=[];
 for(const [id,node] of Object.entries(graph?.nodes||{})){
  if(!validId(id))continue;
  for(const check of bounded(node?.checks,512))owners.set(check,owners.has(check)?null:id);
 }
 for(const row of bounded(rows,4096)){
  if(row?.basis==='isolated-window')receipts.set(row.id,receipts.has(row.id)?null:row);
 }
 for(const run of bounded(runs,128)){
  if(!run||run.fault!=null||!Array.isArray(run.reasons)||run.reasons.length||run.build?.build_id!==buildId||
     typeof run.id!=='string'||!run.id||typeof run.scene!=='string'||typeof run.finished!=='string'||
     !Array.isArray(run.checks)||!run.checks.length||run.checks.length>512)continue;
  const at=Date.parse(run.finished);
  if(!Number.isFinite(at)||at<=0||at>now)continue;
  const seen=new Set(),steps=[];
  let stop=null;
  for(const check of run.checks){
   const id=check?.id,row=receipts.get(id);
   if(!validId(id)||id.split('.')[0]!==run.scene||seen.has(id)||graph?.checks?.[id]?.scene!==run.scene||!row||
      row.scene!==run.scene||row.run!==run.id||row.finished!==run.finished||
      (row.firstBreak??null)!==(run.firstBreak??null)||row.observedState!==check.status||
      row.status!==check.status||!['pass','fail','blocked'].includes(check.status))break;
   seen.add(id);
   const state=check.status==='fail'?'failed':check.status==='blocked'?'blocked':'observed';
   const nodeId=owners.get(id)||'hub.replays';
   if(!known(graph,nodeId))break;
   steps.push(step(nodeId,id,state));
   if(broken(state)){stop=id;break;}
  }
  if(!steps.length||!stop&&steps.length!==run.checks.length||(run.firstBreak??null)!==stop)continue;
  const {nodeId,label,state}=steps.at(-1);
  const message=state==='failed'?'首个断言失败':state==='blocked'?'执行受阻，结果待核对':'已记录的检查通过';
  flows.push({source:'replay',nodeId,state,at,steps:steps.slice(-5),omitted:Math.max(0,steps.length-5),
   summary:'隔离回放 · '+label+' · '+message,verify:'在当前构建隔离重放 '+run.scene+'，复核 '+label+' 与后续结果'});
 }
 if(!flows.length)gaps.add('没有可核对的同版回放链');
 return flows;
}

// No profile, events, prompts or user text are read. Neighbours are static
// leads only. Timestamps order independent records and never join them.
export function traceTasks({graph,sense,programs,buildId,now=Date.now(),rows,runs}={}){
 const gaps=new Set(),input={graph,sense,programs,buildId,now,rows,runs};
 const all=[];
 if(typeof buildId!=='string'||!buildId||!Number.isSafeInteger(now))gaps.add('构建或时间未确认');
 else all.push(...liveFlows(input,gaps),...programFlows(input,gaps),...replayFlows(input,gaps));
 // Frequent automatic geometry samples must not displace a user action.
 const order=f=>f.kind==='operation'?-1:f.source==='replay'?3:f.source==='program'?4:f.kind==='navigation'?0:f.kind==='tool'?1:
  ['controls','dock','layout'].includes(f.kind)?5:2;
 all.sort((a,b)=>rank[a.state]-rank[b.state]||order(a)-order(b)||b.at-a.at);
 const edges=bounded(graph?.edges,8192);
 const flows=all.slice(0,6).map(flow=>{
  const upstream=new Set(),downstream=new Set();
  for(const edge of edges){
   if(!edge||edge.status==='broken'||edge.from===edge.to)continue;
   if(edge.to===flow.nodeId&&known(graph,edge.from)&&upstream.size<3)upstream.add(edge.from);
   if(edge.from===flow.nodeId&&known(graph,edge.to)&&downstream.size<3)downstream.add(edge.to);
  }
  return {...flow,firstBreak:flow.steps.find(s=>broken(s.state))||null,upstream:[...upstream],downstream:[...downstream]};
 });
 const findings=flows.filter(f=>broken(f.state)).slice(0,5).map(({source,state,nodeId,summary,verify})=>({source,state,nodeId,summary,verify}));
 return {schema:'aieyra.hub.task-trace/1',state:flows[0]?.state||'unknown',flows,findings,
  omitted:all.length-flows.length,gaps:[...gaps],scope:'只定位同一回执内的断点，上下游仅供排查，时间接近不能证明因果'};
}
