import test from 'node:test';
import assert from 'node:assert/strict';
import {agentDailyNodes} from './agent-test.mjs';
import {dailyReference} from './daily-probe.mjs';
import {viewNode} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';

test('联测按实际打开的页面去重，跳过未打开的入口和未知扩展',()=>{
 const rows=[
  {id:'executor',module:'code',open:true,scope:'PRIVATE'},
  {id:'workspace',module:'code',open:true},
  {id:'iris',module:'workspace',open:true},
  {id:'core',module:'home',open:false},
  {id:'settings',module:null,open:true},
  {module:'PRIVATE',open:true},
  {module:'constructor',open:true},
 ];
 assert.deepEqual(agentDailyNodes(rows),['code.canvas','workspace.canvas']);
 assert.deepEqual(agentDailyNodes([]),[]);
});

test('程序联测的节点与桌面同一页面的日常观测归属一致',()=>{
 const views={home:'home',hub:'hub-view',code:'code-module-view',workspace:'workspace-module-view',
  link:'link-module-view',settings:'settings-view',browser:'browser-view',operations:'operations-module-view'};
 for(const [module,view] of Object.entries(views)){
  assert.deepEqual(agentDailyNodes([{module,open:true}]),[viewNode({dataset:{view}})],module);
 }
});

test('同版快照只关联本次打开的程序，未核对的构建不取用快照',()=>{
 const buildId='b'.repeat(32),runtime='e'.repeat(64),at=10000;
 const nodes=agentDailyNodes([{module:'code',open:true},{module:'home',open:false}]);
 const args={buildId,runtime,nodes,scene:'agent-test'};
 const operations=['os.home','code.canvas'].map(node=>({node,at,origin:'foreground-input',
  kind:'navigation',result:'ok',text:'PRIVATE'}));
 const read=()=>({schema:'aieyra.hub.desktop/2',collection:{state:'pass'},buildId,
  sources:{runtime},build:{runtime_digest:runtime},
  daily:{schema:'aieyra.hub.daily/1',state:'matched',buildId,runtime,at,operations}});
 const daily=dailyReference(args,read,at);
 assert.equal(daily.state,'matched');
 assert.deepEqual(daily.operations.map(r=>r.node),['code.canvas']);
 assert.doesNotMatch(JSON.stringify(daily),/PRIVATE|os\.home/);
 let reads=0;
 const countRead=()=>{reads++;return read();};
 assert.equal(dailyReference({...args,stable:false},countRead,at).state,'unstable');
 assert.equal(dailyReference({...args,runtime:undefined},countRead,at).state,'unavailable');
 assert.equal(reads,0);
});
