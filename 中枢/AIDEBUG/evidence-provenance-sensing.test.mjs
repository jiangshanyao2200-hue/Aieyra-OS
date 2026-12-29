import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {snapshotEvidence,verifyEvidence,observationVersion} from './evidence.mjs';
import {diskBuild,hash,resourceStatus} from './launch-status.mjs';
import {project} from './project-sources.mjs';
import {verification,nextCheck} from './verification.mjs';
import {desktopFallback,snapshotSchema,snapshotValidity} from './snapshot.mjs';
import {workPaths,planParallelWork} from './cultivation-policy.mjs';

test('evidence.mjs compares expired fallback receipts by epoch ms across timezones and milliseconds',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ev-prov-tz-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const exe=path.join(tmp,'OS.exe');
 fs.writeFileSync(exe,'exe');
 const runtime='d'.repeat(64),scenario='4'.repeat(64);
 const build={build_id:'a'.repeat(32),source_digest:'b'.repeat(64),runtime_digest:runtime,built_at:'2026-12-26T00:00:00Z',version:'0.2.95'};
 fs.writeFileSync(exe+'.build.json',JSON.stringify({build,runtime,binarySHA:hash(exe)}));
 const disk=diskBuild(exe),resources=resourceStatus(disk.build,runtime,disk);
 const page='核心/OS/Client/Desktop/ui/index.html';

 function mkExpired(name,finished){
  const dir=path.join(tmp,name),caps=path.join(dir,'captures'),cap=path.join(caps,'f.png');
  const tr=path.join(dir,'trace.jsonl'),ob=path.join(dir,'observation.json');
  fs.mkdirSync(caps,{recursive:true});
  fs.writeFileSync(cap,'png-'+name);
  fs.writeFileSync(tr,'ok\n');
  const data={part:'ui-probe',passed:true,files:{'f.png':hash(cap)},binarySHA256:disk.binarySHA,traceSHA256:hash(tr),
   report:{replays:[{id:'c',scene:'eyra',fault:null,checks:[{id:'eyra.a',status:'pass'}]}],loadedSources:{[page]:hash(project(page))}}};
  fs.writeFileSync(ob,JSON.stringify(data));
  fs.writeFileSync(path.join(dir,'identity.json'),JSON.stringify({schema:observationVersion,build,runtime,scenario:'e'.repeat(64),scene:'eyra',fault:null,
   binarySHA:disk.binarySHA,frozen:true,probeExit:0,finished,receiptSHA:hash(ob)}));
  return dir;
 }

 // 2026-12-26T10:00:00+08:00 (=02:00Z) is 3h older than 05:00:00Z; 05:00:00.500Z is 500ms newer than 05:00:00Z.
 const oldestTz=mkExpired('oldest-tz','2026-12-26T10:00:00+08:00');
 const middleWhole=mkExpired('middle-whole','2026-12-26T05:00:00Z');
 const newestMs=mkExpired('newest-ms','2026-12-26T05:00:00.500Z');
 for(const order of [[oldestTz,middleWhole,newestMs],[newestMs,middleWhole,oldestTz]]){
  const sel=snapshotEvidence(order,{runtime,scenario},disk,resources);
  assert.equal(sel.evidence.length,1);
  assert.equal(sel.archived,2);
  assert.equal(path.basename(sel.evidence[0].dir),'newest-ms');
 }
});

test('evidence.mjs rejects Windows directory junction / symlink capture escapes and dot-segment names',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ev-prov-link-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const exe=path.join(tmp,'OS.exe');
 fs.writeFileSync(exe,'exe');
 const runtime='d'.repeat(64),scenario='4'.repeat(64);
 const build={build_id:'a'.repeat(32),source_digest:'b'.repeat(64),runtime_digest:runtime,built_at:'2026-12-26T00:00:00Z',version:'0.2.95'};
 fs.writeFileSync(exe+'.build.json',JSON.stringify({build,runtime,binarySHA:hash(exe)}));
 const disk=diskBuild(exe),resources=resourceStatus(disk.build,runtime,disk);
 const page='核心/OS/Client/Desktop/ui/index.html';

 function sealRun(dir,files){
  const tr=path.join(dir,'trace.jsonl'),ob=path.join(dir,'observation.json');
  fs.writeFileSync(tr,'ok\n');
  const sdata={part:'ui-probe',passed:true,files,binarySHA256:disk.binarySHA,traceSHA256:hash(tr),
   report:{replays:[{id:'c',scene:'eyra',fault:null,checks:[{id:'eyra.a',status:'pass'}]}],loadedSources:{[page]:hash(project(page))}}};
  fs.writeFileSync(ob,JSON.stringify(sdata));
  fs.writeFileSync(path.join(dir,'identity.json'),JSON.stringify({schema:observationVersion,build,runtime,scenario,scene:'eyra',fault:null,
   binarySHA:disk.binarySHA,frozen:true,probeExit:0,finished:'2026-12-26T05:00:00Z',receiptSHA:hash(ob)}));
 }

 // 1. Real Windows NTFS directory junction (works without Developer Mode) / POSIX dir symlink on captures/.
 const outsideDir=path.join(tmp,'outside-caps');
 fs.mkdirSync(outsideDir,{recursive:true});
 const outsidePng=path.join(outsideDir,'escape.png');
 fs.writeFileSync(outsidePng,'OUTSIDE_SECRET');
 const juncRun=path.join(tmp,'junc-run');
 fs.mkdirSync(juncRun,{recursive:true});
 fs.symlinkSync(outsideDir,path.join(juncRun,'captures'),process.platform==='win32'?'junction':'dir');
 sealRun(juncRun,{'escape.png':hash(outsidePng)});
 assert.throws(()=>verifyEvidence(juncRun,{runtime,scenario},disk,resources),/采集文件缺失或已变更/);

 // 2. Dot-segment capture names must be rejected explicitly.
 const dotRun=path.join(tmp,'dot-run');
 fs.mkdirSync(path.join(dotRun,'captures'),{recursive:true});
 sealRun(dotRun,{'..':'0'.repeat(64)});
 assert.throws(()=>verifyEvidence(dotRun,{runtime,scenario},disk,resources),/采集文件缺失或已变更/);

 // 3. File symlink inside captures/ (active on POSIX and Windows Developer Mode; non-admin Win EPERM is bounded by junction test above).
 const fileSymRun=path.join(tmp,'filesym-run');
 fs.mkdirSync(path.join(fileSymRun,'captures'),{recursive:true});
 let fileSymlinkCreated=false;
 try{
  fs.symlinkSync(outsidePng,path.join(fileSymRun,'captures','sym.png'),'file');
  fileSymlinkCreated=true;
 }catch(err){
  if(err?.code!=='EPERM'&&err?.code!=='EACCES')throw err;
  t.diagnostic('file-level symlink skipped under non-elevated Windows EPERM; directory junction escape verified above');
 }
 if(fileSymlinkCreated){
  sealRun(fileSymRun,{'sym.png':hash(outsidePng)});
  assert.throws(()=>verifyEvidence(fileSymRun,{runtime,scenario},disk,resources),/采集文件缺失或已变更/);
 }
});

test('verification.mjs ranks static fail/blocked ahead of runtime fail, but runtime fail ahead of static unknown/expired deterministically',()=>{
 const runtimeFail={id:'eyra.send',scene:'eyra',status:'fail',risk:'blocking',basis:'runtime',firstBreak:'eyra.send'};
 const staticUnknown={id:'map.bindings',scene:null,status:'unknown',risk:'low',basis:'static'};
 const staticExpired={id:'edition.integrity',scene:null,status:'expired',risk:'high',basis:'static'};
 const staticBlocked={id:'edition.integrity',scene:null,status:'blocked',risk:'high',basis:'static'};
 const staticFail={id:'map.bindings',scene:null,status:'fail',risk:'medium',basis:'static'};

 assert.equal(nextCheck([staticUnknown,staticExpired,runtimeFail]).id,'eyra.send');
 assert.equal(nextCheck([runtimeFail,staticBlocked]).id,'edition.integrity');
 assert.equal(nextCheck([runtimeFail,staticFail]).id,'map.bindings');
 // Deterministic tie-breaking regardless of input order.
 const a={id:'alpha.check',scene:'alpha',status:'fail',risk:'high',basis:'runtime'};
 const b={id:'beta.check',scene:'beta',status:'fail',risk:'high',basis:'runtime'};
 assert.equal(nextCheck([b,a]).id,'alpha.check');
 assert.equal(nextCheck([a,b]).id,'alpha.check');
 assert.equal(verification([runtimeFail,staticUnknown]).failed,1);
});

test('snapshot.mjs handles incomplete identity without throwing and guards desktopFallback on missing zones/non-object checkRows',()=>{
 const runtime='d'.repeat(64),scenario='4'.repeat(64);
 const build={build_id:'a'.repeat(32),source_digest:'b'.repeat(64),runtime_digest:runtime,built_at:'2026-12-26T00:00:00Z',version:'0.2.95'};
 const validSnap={schema:snapshotSchema,build,network:{nodes:[],edges:[]},checkRows:{},sources:{runtime,scenario},collection:{state:'pass'},checkedAt:'2026-12-26T00:00:00Z'};
 assert.equal(snapshotValidity(validSnap,build,{sources:{runtime,scenario}}).state,'blocked');
 assert.equal(snapshotValidity(validSnap,build,{disk:{state:'pass'}}).state,'blocked');
 const fb=desktopFallback({nodes:[],edges:[]},build,{state:'expired',detail:'stale'},{...validSnap,checkRows:[]});
 assert.equal(fb.checkRows,undefined);
});

test('cultivation-policy.mjs rejects leading whitespace in scopePath so occupied boundaries cannot be bypassed',()=>{
 assert.equal(workPaths([' 中枢/AIDEBUG/hub.mjs']),null);
 assert.equal(workPaths(['中枢/ AIDEBUG/hub.mjs']),null);
 assert.deepEqual(workPaths(['中枢/AIDEBUG/hub.mjs']),['中枢/AIDEBUG/hub.mjs']);
 const plan=planParallelWork(
  [{id:'seat-1',status:'active',ranks:{engineering:{tier:2,cap:2}}}],
  {buildId:'b1',queue:['hub.map'],nodes:{'hub.map':{id:'hub.map',label:'中枢',priority:4,checks:1,measured:0,missing:1,confidence:0,dimensions:[{id:'correct',state:'fail',checks:['c1'],pending:0}]}}},
  {occupiedScopes:[{owner:'other',ref:'SCOPE-1',paths:[' 中枢/AIDEBUG/hub.mjs']}],nodePaths:{'hub.map':['中枢/AIDEBUG/hub.mjs']}},
 );
 assert.equal(plan.allocations.length,0);
 assert.equal(plan.unassigned[0].reason,'unknown_scope');
});
