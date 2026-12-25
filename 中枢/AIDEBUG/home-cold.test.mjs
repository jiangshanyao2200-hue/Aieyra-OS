import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {test} from 'node:test';
import {verifyEvidence} from './evidence.mjs';
import {diskBuild,resourceStatus,sameBuild} from './launch-status.mjs';
import {project,sourceIdentity} from './project-sources.mjs';

// Check each measured value against the completed command, independently of
// the check's pass flag. The two cases differ only in where the old turns live.
function sample({meta,data,reasons},trace){
 const {scene}=meta;
 assert.deepEqual(reasons,[]);
 assert.equal(meta.probeExit,0);
 assert.equal(meta.fault,null);
 assert.equal(data.passed,true);
 assert.equal(data.report.passed,true);
 assert.deepEqual(data.report.failures,[]);
 assert.ok(!data.report.shutdown?.error);
 const [run]=data.report.replays;
 assert.deepEqual(trace.map(t=>[t.command.op,t.ok]),[['replay',true],['end',true]]);
 assert.equal(trace[0].command.scene,scene);
 assert.deepEqual(trace[0].value,run);
 const row=run.checks.find(r=>r.id===scene+'.first-input');
 assert.equal(row?.status,'pass');
 const v=row.value;
 assert.equal(v.scene,scene);
 assert.equal(v.turns,1500);
 assert.equal(v.recent,40);
 assert.equal(v.pages,150);
 assert.equal(v.oldest,true);
 assert.equal(v.firstKey,'a');
 assert.equal(v.draft,'a海岸');
 assert.equal(v.focused,true);
 assert.equal(v.tail?.visible,true);
 assert.ok(Number.isFinite(v.tail.gap)&&v.tail.gap<=12,'最新回复没有停在读区底部');
 assert.ok(Number.isSafeInteger(v.totalBytes)&&v.totalBytes>20*1024*1024);
 assert.ok(Number.isSafeInteger(v.activeBytes)&&v.activeBytes>0);
 for(const key of ['seedMs','rendererMs','paintMs','inputReadyMs','dispatchMs','keyToPaintMs','firstKeyAtMs','historyMs'])
  assert.ok(Number.isFinite(v[key])&&v[key]>=0,scene+' '+key);
 assert.ok(v.rendererMs<=Math.min(v.inputReadyMs,v.paintMs));
 assert.ok(v.dispatchMs<=v.keyToPaintMs&&v.keyToPaintMs>0);
 assert.ok(v.firstKeyAtMs>=Math.max(v.inputReadyMs,v.paintMs));
 for(const name of [v.shot,v.historyShot])assert.ok(name?.endsWith('.png')&&Object.hasOwn(data.files,name));
 assert.notEqual(data.files[v.shot],data.files[v.historyShot]);
 return v;
}

function pair(a,b){
 const [cold,archive]=a.scene==='homecold'?[a,b]:[b,a];
 assert.equal(cold.scene,'homecold');
 assert.equal(archive.scene,'homearchive');
 assert.equal(cold.activeBytes,cold.totalBytes);
 assert.equal(archive.totalBytes,cold.totalBytes);
 assert.ok(archive.activeBytes<cold.activeBytes);
}

test('首页冷开复核拒绝重复场景、不同总量或没有拆分的旧档案',()=>{
 const a={scene:'homecold',totalBytes:500,activeBytes:500};
 const b={scene:'homearchive',totalBytes:500,activeBytes:20};
 pair(b,a);
 for(const other of [a,{...b,totalBytes:450},{...b,activeBytes:500}])assert.throws(()=>pair(a,other));
});

test('通过标志不能掩盖丢首字、少页、错误采样或命令回执不符',()=>{
 const scene='homecold',value={scene,turns:1500,recent:40,pages:150,oldest:true,firstKey:'a',draft:'a海岸',
  focused:true,totalBytes:25<<20,activeBytes:25<<20,seedMs:10,rendererMs:500,paintMs:880,inputReadyMs:850,
  dispatchMs:10,keyToPaintMs:35,firstKeyAtMs:960,historyMs:800,shot:'a.png',historyShot:'b.png',
  tail:{visible:true,gap:12}};
 const run={scene,checks:[{id:scene+'.first-input',status:'pass',value}]};
 const proof={reasons:[],meta:{scene,fault:null,probeExit:0},data:{passed:true,files:{'a.png':'a','b.png':'b'},
  report:{passed:true,failures:[],replays:[run]}}};
 const trace=[{command:{op:'replay',scene},ok:true,value:run},{command:{op:'end'},ok:true}];
 assert.equal(sample(proof,trace),value);
 for(const patch of [{draft:'海岸'},{focused:false},{pages:149},{oldest:false},{keyToPaintMs:5},{historyShot:'a.png'},
  {tail:{visible:false,gap:0}},{tail:{visible:true,gap:13}},{tail:{visible:true,gap:null}}]){
  run.checks[0].value={...value,...patch};
  assert.throws(()=>sample(proof,trace));
 }
 run.checks[0].value=value;
 assert.throws(()=>sample(proof,[{...trace[0],value:{}},trace[1]]));
});

const runs=process.env.AIEYRA_HOME_RUNS;
test('本版两个隔离桌面均保留首键、草稿、末轮和第一页至最旧页的历史',{skip:!runs},()=>{
 const dirs=runs.split(';').map(s=>s.trim());
 assert.ok(dirs.length===2&&dirs.every(Boolean));
 const disk=diskBuild(project('Aieyra OS.exe')),sources=sourceIdentity();
 assert.equal(disk.state,'pass');
 const resources=resourceStatus(disk.build,sources.runtime,disk);
 const proofs=dirs.map(dir=>verifyEvidence(path.resolve(dir),sources,disk,resources));
 assert.ok(sameBuild(proofs[0].meta.build,proofs[1].meta.build));
 pair(...proofs.map(proof=>{
  const trace=fs.readFileSync(path.join(proof.dir,'trace.jsonl'),'utf8').trim().split(/\r?\n/).map(s=>JSON.parse(s));
  return sample(proof,trace);
 }));
});
