import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyFromSense,dailyNodeLabel,noDaily,safeDaily,dailySummary} from './daily-evidence.mjs';
import {collectDaily,dailyReference} from './daily-probe.mjs';
const now=Date.now(),started=now-60000,runtime='3'.repeat(64),buildId='a'.repeat(32);
const build={build_id:buildId,runtime_digest:runtime,source_digest:'b'.repeat(64),built_at:new Date(started-1000).toISOString()};
const op={kind:'usage',node:'os.home',at:now-1000,result:'ok',origin:'foreground-input',status:'ok',id:'PRIVATE'};
const report={schema:'aieyra.hub.sense/1',state:'waiting',at:now-300,outcomes:[op]};
const sample={online:true,build,report,hostStartedAt:started,observedAt:new Date(now-100).toISOString()};
const daily=dailyFromSense(sample,now);
const args=()=>({disk:{state:'pass',build:{...build,runtime}},runtime,sense:async()=>sample,
 live:{online:true,pid:1337,build,state:'unknown',identity:{hostPid:1337,startedAt:new Date(started).toISOString(),build,
  handoff:'complete',reload:{pending:0}}}});
test('同版等待基线也能核对操作，脱敏且不扩大到其他页面',async()=>{
 const result=await collectDaily(args());
 assert.deepEqual(result,daily);
 assert.equal(result.operations.length,1);
 assert.match(dailyNodeLabel(result,'os.home',now),/用量面板正常/);
 assert.match(dailyNodeLabel(result,'workspace.canvas',now),/未见操作/);
 assert.doesNotMatch(JSON.stringify(result),/PRIVATE|1337/);
 assert.equal(result.at,report.at);
 assert.equal(safeDaily(daily,{now:report.at+900000}).state,'expired');
 assert.equal(safeDaily(daily,{now:op.at+900000}).operations.length,0);
 assert.equal(safeDaily(daily,{now:report.at-1}).state,'expired');
 assert.equal(dailyNodeLabel(null,'os.home'),'日用未核对');
});
test('构建相同也要核对登记身份、待重载、磁盘资源和采样中的切换',async()=>{
 for(const mutate of [
  o=>o.live.code='live-executable-mismatch',o=>o.live.state='blocked',o=>o.live.identity.hostPid++,
  o=>o.live.identity.handoff='running',o=>o.live.identity.reload.pending++,o=>o.live.identity.reload.latest={state:'reopen'},
  o=>o.live.identity.reload.latest={state:'applied',failed:1},o=>o.live.online=false,o=>o.disk.state='fail',
  o=>o.runtime='8'.repeat(64),o=>o.disk.build.source_digest='4'.repeat(64),
  o=>o.disk.build.runtime_digest='7'.repeat(64),o=>o.live.identity.reload=null]){
  const opt=args();mutate(opt);
  let calls=0;opt.sense=async()=>{calls++;return sample;};
  const d=await collectDaily(opt);
  assert.equal(calls,0,String(mutate));assert.notEqual(d.state,'matched');assert.deepEqual(d.operations,[]);
 }
 for(const sense of [async()=>({...sample,hostStartedAt:started+1}),async()=>({...sample,online:false}),
  async()=>({...sample,build:{...build,built_at:new Date(now).toISOString()}}),async()=>{throw Error('PRIVATE');}]){
  assert.deepEqual(await collectDaily({...args(),sense}),noDaily('unavailable'));
 }
});
test('拒绝暂停、未来、前一宿主、后台布局、未知节点及脚本操作',()=>{
 const get=changes=>dailyFromSense({...sample,report:{...report,...changes}},now);
 for(const state of ['paused','stale','unknown','unavailable','invalid'])assert.notEqual(get({state}).state,'matched');
 for(const at of [started-1,now-50,now+1,NaN])assert.notEqual(get({at}).state,'matched');
 for(const row of [{at:started-1},{at:now},{origin:null},{node:'PRIVATE'},{result:'unknown',status:'unknown'},
  {status:'alert'},{kind:'layout'},{kind:'tool'},{kind:'drag'},{status:'stale'},{stale:true}]){
  assert.deepEqual(get({outcomes:[{...op,...row}]}).operations,[],JSON.stringify(row));
 }
 const script={...op,at:op.at+10,origin:null};
 for(const outcomes of [[op,script],[script,op]])assert.deepEqual(get({outcomes}).operations,[]);
});
test('失败单列，恢复独立，历史失败不继承前台来源',()=>{
 const bad={...op,kind:'bell',result:'unchanged',status:'alert'};
 const get=outcomes=>dailyFromSense({...sample,report:{...report,outcomes}},now);
 const d=get([op,bad]);
 assert.equal(d.alerts,1);assert.match(dailySummary(d),/异常 1/);
 assert.match(dailyNodeLabel(d,'os.home',now),/异常/);
 const fixed=get([bad,{...op,kind:'bell',at:bad.at+1}]);
 assert.equal(fixed.alerts,0);
 assert.doesNotMatch(JSON.stringify(fixed),/failed|unchanged/);
});
test('快照缺失、过期、损坏、换版及未指定页面均不得把回放计成日用',()=>{
 const query={buildId,runtime,nodes:['os.home'],scene:'center'};
 const snap={schema:'aieyra.hub.desktop/2',collection:{state:'pass'},buildId,sources:{runtime},build,daily};
 const read=(changes={},at=now)=>dailyReference({...query,...changes},()=>snap,at);
 assert.equal(read().basis,'last-check');assert.equal(read().operations.length,1);
 assert.equal(read({nodes:[]}).state,'unscoped');
 assert.equal(read({nodes:['settings.main']}).operations.length,0);
 assert.equal(read({nodes:['topbar.usage']}).operations.length,1);
 assert.equal(read({nodes:['topbar.notices','eyra.send','core.usage']}).operations.length,0);
 assert.match(dailyNodeLabel(daily,'topbar.usage',now),/用量面板/);
 assert.equal(read({buildId:'0'.repeat(32)}).state,'mismatch');
 assert.equal(read({runtime:'4'.repeat(64)}).state,'mismatch');
 assert.equal(read({},now+900000).state,'expired');
 assert.equal(read({stable:false}).state,'unstable');
 for(const load of [()=>null,()=>{throw Error('PRIVATE');},()=>({...snap,collection:null}),()=>({...snap,daily:{}})])
  assert.equal(dailyReference(query,load,now).state,'unavailable');
});

test('同版隔离场景提示未使用的样式，日用观察仍有效',async()=>{
 const opt=args();
 opt.live.identity.reload.latest={kind:'styles',state:'reopen',files:['simulator/eyra-tool-stream.css'],fileCount:1,applied:0,failed:0};
 assert.equal((await collectDaily(opt)).state,'matched');
 opt.runtime='5'.repeat(64);
 assert.equal((await collectDaily(opt)).state,'mismatch');
});

test('编译型 Core 的文件通知不会推翻相同运行指纹，重新发布、失败或在途仍阻断',async()=>{
 const opt=args(),reload=opt.live.identity.reload;
 reload.latest={kind:'core',state:'restart',applied:0,failed:0,files:['中枢/Core/desktop/workspace.go'],fileCount:1};
 assert.equal((await collectDaily(opt)).state,'matched');
 reload.pending=1;assert.equal((await collectDaily(opt)).state,'pending');reload.pending=0;
 reload.latest.failed=1;assert.equal((await collectDaily(opt)).state,'pending');reload.latest.failed=0;
 opt.disk.build.source_digest='7'.repeat(64);assert.equal((await collectDaily(opt)).state,'mismatch');
});

test('普通启动与完成交接均允许只读核对，未就绪的交接仍拦截',async()=>{
 for(const handoff of ['idle','complete',undefined,'restoring','preparing','blocked','committed','partial']){
  const opt=args();opt.live.identity.handoff=handoff;
  const ready=['idle','complete'].includes(handoff);
  assert.equal((await collectDaily(opt)).state,ready?'matched':'pending',String(handoff));
  opt.live.identity.reload.pending=1;
  assert.equal((await collectDaily(opt)).state,'pending');
 }
});
