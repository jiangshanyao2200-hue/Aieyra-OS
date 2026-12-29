import test from 'node:test';
import assert from 'node:assert/strict';
import {createDailyProjection} from './desktop-status.mjs';
import {monitorLabel,withDailyReadout} from './map.mjs';
import {checkSources,verificationDisplay} from './board-observer.mjs';
import {buildNodeDirectReadout,buildCenterDirectReadout} from './insights.mjs';
import {linkFacts} from './link-status.mjs';

const now=Date.UTC(2026,11,28,10);
const buildId='b'.repeat(32),runtime='a'.repeat(64);
const build={build_id:buildId,runtime_digest:runtime};
const operation={node:'os.home',kind:'usage',result:'ok',origin:'foreground-input',at:now-15};
const daily={schema:'aieyra.hub.daily/1',state:'matched',at:now,buildId,runtime,operations:[operation]};
const snapshot={buildId,build,snapshot:{state:'pass'},resources:{state:'match'},workspace:{revision:7},daily};
const node={id:'os.home',total:2,passed:2,state:'pass',evidence:{windows:1,static:1}};

test('status 与 revision 只返回同一快照的脱敏日用操作，并在轮询时过期',()=>{
 const cache=createDailyProjection(build,false);
 assert.equal(cache.revision(7,now),null);
 const input={...daily,extra:'private',operations:[{...operation,text:'private'},
  {...operation,node:'settings.main',origin:'replay'}]};
 const result=cache.status({...snapshot,daily:input},now);
 assert.deepEqual(result.operations,[operation]);
 assert.doesNotMatch(JSON.stringify(result),/private/);
 assert.deepEqual(cache.revision(7,now+1),result);
 assert.equal(cache.revision(7,now+900000).state,'expired');
 assert.deepEqual(cache.revision(7,now+900000).operations,[]);
 assert.equal(cache.revision(8,now+1),null);
});

test('隔离窗口、快照失效、错版、无证据均清除前一份日用操作',()=>{
 const isolated=createDailyProjection(build,true);
 assert.equal(isolated.status(snapshot,now),null);
 assert.equal(isolated.revision(7,now),null);
 const cache=createDailyProjection(build,false);
 for(const change of [{daily:null},{snapshot:{state:'expired'}},{resources:{state:'mismatch'}},
  {workspace:{revision:7,isolated:true}},{buildId:'c'.repeat(32)},{build:{...build,runtime_digest:'f'.repeat(64)}},
  {daily:{...daily,buildId:'d'.repeat(32)}},{daily:{...daily,runtime:'e'.repeat(64)}}]){
  assert.equal(cache.status(snapshot,now).operations.length,1);
  assert.ok(!cache.status({...snapshot,...change},now)?.operations.length);
  assert.ok(!cache.revision(7,now)?.operations.length);
 }
});

test('日用前台证据只描述对应节点，不把别名、静态检查或回放算成日用',()=>{
 const info={scope:'node',targetId:'os.home',status:'alert',basis:'check'};
 const show=(n,d)=>withDailyReadout(n,info,d,now);
 assert.match(show(node,daily).dailyLabel,/上次核对.*日用记录.*用量/);
 assert.equal(show(node,daily).status,'alert');
 assert.equal(show(node,null).dailyLabel,'日用未核对');
 assert.match(show({id:'workspace.entry'},daily).dailyLabel,/日用未见操作/);
 assert.match(show(node,{...daily,operations:[{...operation,origin:'script'}]}).dailyLabel,/日用未见操作/);
 assert.equal(withDailyReadout(node,{scope:'center'},daily,now).dailyLabel,undefined);
 assert.equal(show({kind:'kb-doc',id:'os.home'},daily).dailyLabel,undefined);
 assert.deepEqual(checkSources(node),[['隔离回放通过',1],['静态检查通过',1]]);
 assert.equal(verificationDisplay(node).label,'检查通过');
 assert.deepEqual(checkSources({...node,evidence:{static:1}}),[['静态检查通过',1],['来源待核',1]]);
});

test('即时监测与上次日用核对分开，脚本、无来源和关联页面不能冒充当前节点的前台输入',()=>{
 const row={...operation,status:'ok'};
 const text=(change={},sample=daily)=>monitorLabel(node.id,{...row,...change},sample,now);
 assert.match(text(),/^前台监测 · 统计/);
 assert.match(text({result:'unchanged',status:'alert'}),/^前台监测 .*没有按预期开合/);
 for(const change of [{origin:'script'},{origin:undefined}])assert.match(text(change),/^运行监测/);
 for(const sample of [null,{...daily,state:'mismatch'},{...daily,at:now-900001}])assert.match(text({},sample),/^运行监测/);
 assert.match(text({node:'settings.main'}),/^关联页面监测/);
 assert.equal(text({status:'stale'}),'');
 assert.equal(text({at:now-900000}),'');
 assert.equal(text({at:now+1}),'');
});

test('隔离回放完整时节点与中心保留检查语义，Link 汇总覆盖全部登记检查',()=>{
 const quality={nodes:{[node.id]:{credibility:'verified',evidence:{
  'home.open':{state:'pass',source:'isolated-window'},'home.return':{state:'pass',source:'isolated-window'}
 }}}};
 const view=buildNodeDirectReadout({node,quality,now});
 assert.equal(view.statusLabel,'检查通过');
 assert.equal(view.source,'本版隔离回放');
 assert.match(view.summary,/隔离回放 2/);
 const center=buildCenterDirectReadout({center:'test',members:[node],quality,now});
 assert.equal(center.statusLabel,'检查通过');
 assert.match(center.summary,/1 检查通过/);
 assert.doesNotMatch(center.summary,/1 正常/);
 const facts=linkFacts({queue:{jobs:[]},office:'offline',versions:{snapshot:buildId,passed:2}});
 assert.match(facts.find(([label])=>label==='登记检查快照')[1],/2 通过/);
});
