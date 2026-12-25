// 只读。参数依次为验收根目录、完整构建号。只接纳本批目录，未封存的实窗不计入。
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {basename,join} from 'node:path';
import {diskBuild,hash,resourceStatus} from '../../../中枢/AIDEBUG/launch-status.mjs';
import {project,sourceIdentity,sameSources} from '../../../中枢/AIDEBUG/project-sources.mjs';
import {verifyEvidence} from '../../../中枢/AIDEBUG/evidence.mjs';
import {buildGraph} from '../../../中枢/AIDEBUG/hub.mjs';
const [root,id]=process.argv.slice(2);
assert(root&&/^[a-f0-9]{32}$/.test(id),'需要验收根目录和完整构建号');
const exe=project('Aieyra OS.exe'),disk=diskBuild(exe),current=sourceIdentity();
assert.equal(disk.state,'pass',disk.detail);
assert.equal(disk.build.build_id,id,'候选发生变化');
const resources=resourceStatus(disk.build,current.runtime,disk);
assert.equal(resources.state,'match',resources.detail);
const graph=buildGraph(),suffix='-'+id.slice(0,4);
const result={time:new Date(),version:disk.build.version,build:id,binary:disk.binarySHA,
 receipt:disk.receiptSHA,current,problems:graph.problems.length,unresolved:graph.unresolved.length,
 scenes:[],parts:[],waiting:[],rejected:[]};
const json=file=>JSON.parse(readFileSync(file,'utf8'));
const rows=readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()&&d.name.endsWith(suffix)).map(d=>d.name).sort();
for(const name of rows){
 if(name==='baseline'+suffix)continue; // 源码备份按文件核验，不入回放计数。
 const dir=join(root,name),file=join(dir,'observation.json');
 if(!existsSync(file)){result.waiting.push({name,reason:'未见回放记录'});continue;}
 const row={name};
 try{
  const digest=hash(file),data=json(file),report=data.report;
  row.part=data.part;row.receipt=digest;
  row.captures=Object.keys(data.files||{}).length;
  row.images=Object.keys(data.files||{}).filter(n=>n.endsWith('.png')).length;
  row.failure=report?.failures?.[0]?.error||report?.error?.split('\n')[0]||null;
  assert.equal(data.binarySHA256,disk.binarySHA,'程序与本轮不一致');
  if(data.part==='ui-probe'){
   if(!existsSync(join(dir,'identity.json'))){result.waiting.push({...row,reason:'没有封存身份'});continue;}
   const {meta,reasons}=verifyEvidence(dir,current,disk,resources);
   assert.equal(reasons.length,0,reasons.join('、'));
   assert.equal(meta.probeExit,0,'实窗探针异常退出');
   assert.equal(meta.build.build_id,id);
   assert.equal(meta.fault,null,'故障样本不能算正常路径');
   const expected=Object.values(graph.checks).filter(c=>c.scene===meta.scene).map(c=>c.id).sort();
   const tests=report.replays[0]?.checks||[];
   Object.assign(row,{scene:meta.scene,actualFiles:Object.keys(report.loadedSources).length,
     finished:meta.finished,expected:expected.length,pass:tests.filter(c=>c.status==='pass').map(c=>c.id),
     na:tests.filter(c=>c.status==='na').map(c=>c.id),
     outstanding:tests.filter(c=>c.status!=='pass'&&c.status!=='na').map(c=>c.id)});
   assert(expected.length>0);
   assert.deepEqual(tests.map(c=>c.id).sort(),expected,'当前登记与回放项目不一致');
   assert.equal(row.outstanding.length,0,'存在未通过检查');
   assert(!result.scenes.some(s=>s.scene===meta.scene),'同场景已有一组，不得重复累计');
  }else{
   // 这些检查没有 identity.json。只核实程序、报告与采集物，独立列出。
   assert(data.part&&report.part===data.part);
   assert(row.captures>0,'缺少采集物');
   for(const [capture,digest] of Object.entries(data.files)){
    assert.equal(basename(capture),capture);
    assert.equal(hash(join(dir,'captures',capture)),digest,'采集物与报告不符');
   }
   row.actions=report.actions?.length;
  }
  assert(data.passed===true&&report.passed===true&&!report.failures?.length&&!row.failure,'报告未通过');
  assert.equal(digest,hash(file),'读取时回放记录被更新');
  (data.part==='ui-probe'?result.scenes:result.parts).push(row);
 }catch(e){result.rejected.push({...row,reason:e.message.slice(0,240)});}
}
const proofFile=join(root,'proof'+suffix+'.json');
if(existsSync(proofFile)){
 const proof=json(proofFile);
 assert.equal(proof.id,id);
 assert.equal(proof.sha256,result.binary);
 assert.equal(proof.runtime,current.runtime);
 assert.equal(proof.scenario,current.scenario);
 const recorded=[...result.scenes,...result.parts];
 for(const row of recorded){
  const entries=proof.scenes.filter(v=>v.scene===(row.scene||row.part));
  assert.equal(entries.length,1);
  const [e]=entries;
  assert.equal(e.observation,row.receipt);
  assert.equal(e.files,row.captures);
  assert.equal(e.passed,true);
  assert.deepEqual(e.checks.slice().sort(),[...(row.pass||[]),...(row.na||[])].sort());
 }
 assert.equal(proof.scenes.length,recorded.length);
 result.proof={hash:hash(proofFile),matches:recorded.length};
}
const base=join(root,'baseline'+suffix);
if(existsSync(join(base,'result.json'))){
 const manifest=json(join(base,'files.json')),claim=json(join(base,'result.json'));
 const keys=Object.keys(manifest);
 let bytes=0,trialMatches=0,liveMatches=0;
 for(const key of keys){
  assert(!/^(?:\/|\\|[a-z]:)|(?:^|[\\/])\.\.(?:[\\/]|$)/i.test(key));
  const data=Buffer.from(manifest[key],'utf8');
  bytes+=data.length;
  const trial=join(base,'trial',key),live=project(key);
  if(existsSync(trial)&&readFileSync(trial).equals(data))trialMatches++;
  if(existsSync(live)&&readFileSync(live).equals(data))liveMatches++;
 }
 result.baseline={files:keys.length,bytes,trialMatches,liveMatches,reported:claim};
}
const end=diskBuild(exe);
assert.equal(end.binarySHA,disk.binarySHA);assert.equal(end.receiptSHA,disk.receiptSHA);
assert(sameSources(current,sourceIdentity()),'核对中工作区有变化，重查本轮候选');
const add=(rows,key)=>rows.reduce((sum,row)=>sum+row[key],0);
result.summary={scenes:result.scenes.length,passed:result.scenes.flatMap(c=>c.pass).length,na:result.scenes.flatMap(c=>c.na).length,
 sealedCaptures:add(result.scenes,'captures'),parts:result.parts.length,partCaptures:add(result.parts,'captures'),
 waiting:result.waiting.length,rejected:result.rejected.length};
console.log(JSON.stringify(result,null,2));
if(result.rejected.length)process.exitCode=1;
