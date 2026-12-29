import test from 'node:test';
import assert from 'node:assert/strict';
import {routeResult,outcomeAge} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';
import {forAgent} from './situation.mjs';
import {agentGrowth,agentSummary} from './agent-evidence.mjs';
import {traceTasks} from './task-trace.mjs';

const now=Date.UTC(2026,11,28,2),buildId='a'.repeat(32);
const ids=['workspace.entry','workspace.canvas','workspace.guard'];
const graph={
 nodes:{'os.home':{},'ui.entry':{},'link.canvas':{},'hub.map':{},'hub.replays':{},
  'workspace.entry':{checks:[ids[0]]},'workspace.canvas':{checks:[ids[1]]},'code.canvas':{checks:[ids[2]]}},
 edges:[{from:'ui.entry',to:'workspace.canvas'},{from:'workspace.canvas',to:'hub.map'}],
 checks:Object.fromEntries(ids.map(id=>[id,{id,scene:'workspace'}])),
};
const trace=input=>traceTasks({graph,buildId,now,...input});
const sense=(...outcomes)=>({...forAgent({enabled:true,rows:[],outcomes},now),online:true,identityMatch:true,build:buildId});
const route={node:'workspace.canvas',from:'os.home',at:now-100,kind:'navigation',result:'empty'};
const box={isConnected:true,getBoundingClientRect:()=>({width:100,height:80})};

test('同一次点击及稳定画面给出第一个断点，拓扑邻居只是待查线索',()=>{
 const target='workspace.canvas';
 for(const [expected,breakAt] of [['wrong',1],['hidden',2],['empty',3],['ok',-1],['unknown',-1]]){
  const panel={...box,hidden:expected==='hidden',querySelector:()=>expected==='empty'?null:box};
  const doc={body:{dataset:{view:'workspace-module-view'}},getElementById:()=>expected==='unknown'?null:panel};
  const result=routeResult(expected==='wrong'?'os.home':target,target,doc);
  assert.equal(result,expected);
  const t=trace({sense:sense({...route,result})}),flow=t.flows[0];
  assert.equal(flow.source,'live');
  assert.deepEqual(flow.steps.map(s=>s.nodeId),['os.home',target,target,target]);
  assert.equal(flow.firstBreak,breakAt<0?null:flow.steps[breakAt]);
  if(breakAt>=0)assert.ok(flow.steps.slice(breakAt+1).every(s=>s.state==='unknown'));
  assert.equal(t.findings.length,Number(breakAt>=0));
  assert.equal(t.state,breakAt>=0?'failed':expected==='unknown'?'unknown':'observed');
  assert.deepEqual(flow.upstream,['ui.entry']);
  assert.deepEqual(flow.downstream,['hub.map']);
  assert.match(t.scope,/仅供排查/);
 }
});

test('同一时刻、同一节点的工具调用不接到切换链，原生窗口外壳不证明内容',()=>{
 const tool={...route,kind:'tool',result:'unconfirmed'};
 const t=trace({sense:sense({...route,node:'link.canvas',result:'ok'},tool,route)});
 assert.equal(t.flows.length,3);
 assert.equal(t.findings.length,1);
 const pending=t.flows.find(f=>f.kind==='tool');
 assert.equal(pending.state,'unknown');
 assert.equal(pending.steps.length,1);
 assert.equal(pending.firstBreak,null);
 assert.doesNotMatch(pending.summary,/首页/);
 assert.equal(t.flows.find(f=>f.nodeId==='link.canvas').steps.at(-1).state,'unknown');
});

test('同一控件后来成功只算局部恢复，不给上一条失败补造来源，也不把未知算成功',()=>{
 const ok={...route,from:'code.canvas',result:'ok',at:now-10};
 for(const list of [[route,ok],[ok,route]]){
  const t=trace({sense:sense(...list)});
  assert.equal(t.state,'recovered');
  assert.equal(t.findings.length,0);
  assert.equal(t.flows[0].firstBreak,null);
  assert.deepEqual(t.flows[0].previous,{at:route.at,result:'empty'});
  assert.equal(t.flows[0].from,'code.canvas');
  assert.match(t.flows[0].summary,/原操作仍待复验/);
  assert.doesNotMatch(t.flows[0].summary,/首页/);
 }
 assert.equal(trace({sense:sense(route,{...ok,result:'unknown'})}).state,'unknown');
 assert.equal(trace({sense:sense({...ok,failedAt:now-outcomeAge,failed:'wrong'})}).state,'observed');
});

test('多条自动布局采样不挤掉用户切换路径，跨来源记录保持独立',()=>{
 const geometry=['os.home','hub.map','link.canvas','code.canvas'].flatMap(node=>[
  {node,at:now-5,kind:'controls',result:'ok'},{node,at:now-6,kind:'layout',result:'ok'}]);
 const t=trace({sense:sense(...geometry,{...route,result:'ok'}),...replay('pass')});
 assert.equal(t.flows[0].kind,'navigation');
 assert.equal(t.flows[1].source,'replay');
 assert.equal(t.omitted,4);
});

test('过期、暂停、错版、无回执和无来源时保留未知，拒绝用时间、拓扑或文本推断任务',()=>{
 for(const change of [{at:now+1},{at:now-outcomeAge},{state:'paused'},{identityMatch:false},
  {build:'other'},{online:false},{outcomes:[]},{outcomes:[{...route,status:'stale'}]},{outcomes:[{...route,at:now+1}]}]){
  const t=trace({sense:{...sense(route),...change},doctor:{topAlerts:[{nodeId:route.node,at:route.at}]},link:{office:'online'}});
  assert.equal(t.state,'unknown');assert.equal(t.flows.length,0);assert.ok(t.gaps.length);
 }
 const t=trace({sense:sense({...route,from:'private-home'})});
 assert.equal(t.flows[0].steps[0].nodeId,route.node);
 assert.doesNotMatch(JSON.stringify(t),/private-home/);
});

function replay(status='fail'){
 const finished=new Date(now-2500).toISOString(),firstBreak=status==='pass'?null:ids[1];
 const checks=ids.slice(0,firstBreak?2:3).map((id,i)=>({id,status:i===1?status:'pass',detail:'private-detail'}));
 const run={id:'private-run',scene:'workspace',build:{build_id:buildId},finished,reasons:[],firstBreak,checks,trace:'private-path'};
 const rows=checks.map(c=>({...c,run:run.id,scene:run.scene,finished,firstBreak,basis:'isolated-window',observedState:c.status}));
 return {runs:[run],rows};
}
test('隔离回放按同一 run 的执行顺序取断点，拒绝借用相邻运行、旧版、注入故障或未执行行',()=>{
 for(const [status,state] of [['fail','failed'],['blocked','blocked'],['pass','observed']]){
  const input=replay(status);
  input.rows.reverse();
  const t=trace(input);
  assert.equal(t.state,state);
  assert.equal(t.flows[0].source,'replay');
  assert.equal(t.flows[0].steps[0].nodeId,'workspace.entry');
  if(status==='pass')assert.equal(t.flows[0].firstBreak,null);
  else assert.deepEqual(t.flows[0].firstBreak,{nodeId:'workspace.canvas',label:ids[1],state});
  assert.doesNotMatch(JSON.stringify(t),/private-/);
 }
 for(const edit of [
  (r)=>r.fault='hidden-workspace',r=>r.reasons=['过期'],r=>r.build.build_id='other',r=>r.firstBreak=ids[0],
  (_,rows)=>rows[1].run='other',(_,rows)=>rows[1].status='expired',(_,rows)=>rows.push(rows[0]),
  (_,rows)=>rows[1].basis='registered',(_,rows)=>rows[1].observedState='pass',
 ]){
  const input=replay();edit(input.runs[0],input.rows);
  assert.equal(trace(input).flows.length,0);
 }
});

test('程序联测只接受同版的公开角色和首个待复核步骤，绝不复制任意文本',()=>{
 const ok={id:'link',open:true,read:true,toolOK:true,confirmed:true,response:true,ok:true};
 const report={schema:'aieyra.agent-test/1',build:buildId,stable:true,started:new Date(now-4500).toISOString(),
  passed:false,coverage:{total:1},companions:[{id:'core'}],results:[ok,{...ok,id:'core',failed:'tool',toolOK:false}]};
 const programs={...agentGrowth(agentSummary(report),buildId,now),build:buildId};
 const t=trace({programs});
 assert.equal(t.state,'blocked');
 assert.equal(t.flows[0].firstBreak.label,'核对工具回执');
 assert.equal(t.flows[0].steps.length,1);
 assert.equal(t.flows[1].steps.length,4);
 assert.equal(t.findings.length,1);
 for(const change of [{build:'wrong'},{at:now-86400000},{at:now+1}]){
  assert.equal(trace({programs:{...programs,...change}}).flows.length,0);
 }
 programs.items[1].stage='private-error';programs.items[0].name='private-name';
 const invalid=trace({programs});
 assert.equal(invalid.flows.length,0);
 assert.doesNotMatch(JSON.stringify(invalid),/private-/);
});

test('只返回有界结论，未扫描的范围单独列出，不访问会话、详情或资料路径',()=>{
 const outcomes=['os.home','hub.map','link.canvas','code.canvas'].flatMap(node=>[
  {...route,node,kind:'tool',result:'failed'},{...route,node,kind:'bell',result:'flicker'}]);
 const input={graph,buildId,now,sense:sense(...outcomes),get profileDir(){throw Error('不应读路径');}};
 const t=traceTasks(input);
 assert.equal(t.flows.length,6);assert.equal(t.findings.length,5);assert.equal(t.omitted,2);
 assert.ok(t.gaps.includes('未扫描隔离回放'));
 assert.ok(t.findings.every(x=>x.nodeId&&x.summary&&x.verify));
 assert.equal(traceTasks().state,'unknown');
});
