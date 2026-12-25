/** 在同一工作区核对 CLI、Agent 和驾驶舱的规划结果。全程只读，不执行计划命令。 */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {ecosystemVerify} from '../../../中枢/Agent/ecosystem.mjs';
import {queryGraph} from '../../../中枢/AIDEBUG/cockpit-worker.mjs';
import {workingView} from '../../../中枢/AIDEBUG/hub.mjs';
import {snapshotFile} from '../../../中枢/AIDEBUG/desktop-status.mjs';
import {project,sourceIdentity} from '../../../中枢/AIDEBUG/project-sources.mjs';
const options={exe:project('Aieyra OS.exe'),snapshotPath:snapshotFile()};
const cwd=fileURLToPath(new URL('../../../',import.meta.url));
const source=sourceIdentity(),time=new Date().toISOString();
const timing={};
function measure(label,fn){
 const at=performance.now(),data=fn();
 timing[label]=Math.round(performance.now()-at);
 return data;
}
const context=targets=>workingView({...options,requested:targets});
const current=measure('context',()=>context([]));
const paths=current.changes.map(item=>item.file).sort();
const cli=measure('cli',()=>{
 const result=spawnSync(process.execPath,['中枢/AIDEBUG/hub.mjs','smart-verify','--json'],{cwd,windowsHide:true,encoding:'utf8',maxBuffer:8*1024*1024,timeout:45000});
 assert.equal(result.status,0,result.stderr);
 return JSON.parse(result.stdout);
});
const agent=measure('agent',()=>ecosystemVerify([]).plan);
const cockpit=measure('cockpit',()=>queryGraph({action:'plan_verify',targets:[]},options));
const compare={};
for(const [name,plan] of Object.entries({cli,agent,cockpit})){
 const actual=[...plan.inputs].sort();
 assert.deepEqual(actual,paths,name+' 与工作区清单不同，请检查采样期间是否有并行改动');
 assert(!actual.includes('[object Object]'));
 assert.deepEqual(plan.commands,cli.commands);
 assert.deepEqual(plan.review,cli.review);
 assert.deepEqual(plan.candidate,cli.candidate);
 assert(!plan.commands.some(c=>c.stage==='build'));
 compare[name]={inputs:actual.length,invalid:0,nodeTests:plan.nodeTests.length,unmapped:plan.unmapped.length,
   immediate:[...new Set(plan.commands.map(c=>c.stage))],deferred:[...new Set(plan.deferredStages.map(c=>c.stage))]};
}
const room='核心/OS/Client/Desktop/host/contacts-room.cjs';
const one=measure('one',()=>context([room]));
const row=one.scope.files[0];
assert(row.replay.scenes.includes('contacts')&&row.replay.basis==='source');
assert(!one.review.first.includes('center'));
assert(one.queue.every(r=>one.review.first.includes(r.scene)||one.review.related.includes(r.scene)));
const plan=measure('targetedPlan',()=>ecosystemVerify([room]).plan);
assert.deepEqual(plan.review,one.review);
assert(!plan.commands.some(c=>c.stage==='build'));
if(plan.candidate.state!=='match')assert(!plan.commands.some(c=>c.stage==='replay'));
const full=measure('four',()=>context(['核心/OS/Program/contacts/growth-room.mjs','中枢/AIDEBUG/growth.mjs','核心/OS/Program/workspace/scene.mjs',room]));
assert.deepEqual(sourceIdentity(),source,'输入发生变化，需要重新采样');
console.log(JSON.stringify({time,source,stable:true,changes:paths.length,allPathsAndActionsEqual:true,compare,
 candidate:one.candidate,snapshot:one.snapshot.state,room:{review:one.review,direct:row.checks,route:row.replay,
 originalScenes:plan.replayScenes,commands:plan.commands.map(c=>c.stage),queue:one.queue},
 four:{review:full.review,files:full.scope.files.map(r=>({file:r.file,...r.replay}))},
 elapsedMs:timing},null,2));
