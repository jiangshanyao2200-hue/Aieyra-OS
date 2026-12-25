import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {diskBuild,hash,launchStatus,resourceStatus,shortcutStatus} from './launch-status.mjs';
import {verifyEvidence,observationVersion,snapshotEvidence} from './evidence.mjs';
import {project} from './project-sources.mjs';
import {desktopFallback,snapshotSchema,snapshotValidity} from './snapshot.mjs';
import {executeSuite} from './suite.mjs';

const runtime='d'.repeat(64),scenario='4'.repeat(64);
const build={build_id:'a'.repeat(32),source_digest:'b'.repeat(64),runtime_digest:runtime,built_at:'2026-12-09T00:00:00Z',version:'0.2.95'};
const sources={runtime,scenario};
function fixture(t){
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-provenance-'));
 t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
 const exe=path.join(folder,'OS.exe'),receipt=exe+'.build.json';
 fs.writeFileSync(exe,'new EXE bytes');
 const sidecar={build,runtime,binarySHA:hash(exe)};
 fs.writeFileSync(receipt,JSON.stringify(sidecar));
 return {exe,folder,receipt,sidecar,disk:diskBuild(exe)};
}

test('disk release reports missing and corrupt sidecars and a swapped executable',t=>{
 const {exe,receipt,sidecar,disk}=fixture(t);
 assert.equal(disk.state,'pass');
 fs.writeFileSync(receipt,'{"truncated":');
 assert.equal(diskBuild(exe).code,'invalid-receipt');
 fs.writeFileSync(receipt,JSON.stringify({...sidecar,runtime:'e'.repeat(64)}));
 assert.equal(diskBuild(exe).code,'receipt-resource-mismatch');
 fs.writeFileSync(receipt,JSON.stringify(sidecar));
 fs.writeFileSync(exe,'different EXE bytes');
 assert.equal(diskBuild(exe).code,'binary-mismatch');
 fs.unlinkSync(receipt);
 assert.equal(diskBuild(exe).state,'unknown');
 fs.unlinkSync(exe);
 assert.equal(diskBuild(exe).code,'exe-missing');
});

test('same version and path cannot hide an old process or an invisible entry',t=>{
 const {exe,disk,folder}=fixture(t),oldExe=path.join(folder,'Candidate.exe');
 const link={exists:true,targetExists:true,target:oldExe,hasArguments:false};
 assert.equal(shortcutStatus(link,exe).code,'shortcut-target-mismatch');
 const shortcut=shortcutStatus({...link,target:exe},exe);
 const entry={available:true,visible:true,hit:true,adjacent:false,label:'Workspace',canvas:{active:false,visible:false}};
 const live={online:true,state:'pass',build:{...build,build_id:'c'.repeat(32)},surfaces:[{visible:true,entries:{workspace:entry}}]};
 const resources=resourceStatus(disk.build,runtime,disk),old=launchStatus(shortcut,disk,live,resources);
 assert.equal(old.online.matchesDisk,false);
 assert.equal(old.online.matchesWorkspace,true);
 assert.equal(old.online.state,'fail');
 assert.equal(old.workspace.state,'fail');
 entry.adjacent=true;
 const correct=launchStatus(shortcut,disk,{...live,build},resources);
 assert.equal(correct.online.matchesDisk,true);
 assert.equal(correct.workspace.state,'pass');
 entry.canvas.active=true;
 assert.equal(launchStatus(shortcut,disk,{...live,build},resources).workspace.state,'fail');
 entry.canvas.visible=entry.canvas.hit=true;
 assert.equal(launchStatus(shortcut,disk,{...live,build},resources).workspace.state,'pass');
 entry.available=false;
 assert.equal(launchStatus(shortcut,disk,{...live,build},resources).workspace.state,'unknown');
 const {runtime_digest,...legacy}=build;
 assert.equal(launchStatus(shortcut,disk,{...live,build:legacy},resources).online.matchesDisk,null);
});

test('sealed replay refuses changed captures and unrelated checks and ages after source changes',t=>{
 const {folder,disk}=fixture(t),page='核心/OS/Client/Desktop/ui/index.html';
 const captures=path.join(folder,'captures'),capture=path.join(captures,'frame.png'),trace=path.join(folder,'trace.jsonl'),observation=path.join(folder,'observation.json');
 fs.mkdirSync(captures);fs.writeFileSync(capture,'raw frame');fs.writeFileSync(trace,'completed\n');
 const run={id:'case',scene:'eyra',fault:null,checks:[{id:'eyra.executor',status:'pass'}]};
 const data={part:'ui-probe',passed:true,files:{'frame.png':hash(capture)},binarySHA256:disk.binarySHA,traceSHA256:hash(trace),
  report:{replays:[run],loadedSources:{[page]:hash(project(page))}}};
 const seal=()=>{
  fs.writeFileSync(observation,JSON.stringify(data));
  fs.writeFileSync(path.join(folder,'identity.json'),JSON.stringify({schema:observationVersion,build,...sources,scene:'eyra',fault:null,
   binarySHA:disk.binarySHA,frozen:true,probeExit:0,finished:build.built_at,receiptSHA:hash(observation)}));
 };
 seal();
 const resources=resourceStatus(disk.build,runtime,disk);
 const archives=['first','second','most-recent'].map((name,index)=>{
  const target=path.join(folder,name),header=JSON.parse(fs.readFileSync(path.join(folder,'identity.json')));
  fs.mkdirSync(target);fs.mkdirSync(path.join(target,'captures'));
  for(const f of ['observation.json','trace.jsonl','captures/frame.png'])fs.copyFileSync(path.join(folder,f),path.join(target,f));
  fs.writeFileSync(path.join(target,'identity.json'),JSON.stringify({...header,scenario:'e'.repeat(64),finished:new Date(Date.parse(build.built_at)+index).toISOString()}));
  return target;
 });
 const list=[...archives.reverse(),folder];
 const select=()=>snapshotEvidence(list,sources,disk,resources);
 assert.equal(select().archived,2);
 assert.deepEqual(select().evidence.map(r=>r.dir),[folder,archives[0]]);
 fs.writeFileSync(path.join(archives[0],'captures/frame.png'),'changed');
 assert.equal(select().evidenceErrors.length,1);
 fs.writeFileSync(path.join(archives[1],'trace.jsonl'),'changed');
 assert.equal(select().evidenceErrors.length,2);
 assert.deepEqual(verifyEvidence(folder,sources,disk,resources).reasons,[]);
 assert.deepEqual(verifyEvidence(folder,{runtime,scenario:'e'.repeat(64)},disk,resources).reasons,['回放源码已变化']);
 fs.writeFileSync(trace,'changed');
 assert.throws(()=>verifyEvidence(folder,sources,disk,resources),/命令日志已变更/);
 fs.writeFileSync(trace,'completed\n');
 fs.writeFileSync(capture,'replaced');
 assert.equal(select().evidence.length,0);assert.equal(select().evidenceErrors.length,3);
 assert.throws(()=>verifyEvidence(folder,sources,disk,resources),/采集文件缺失或已变更/);
 fs.writeFileSync(capture,'raw frame');
 run.checks.push(run.checks[0]);seal();
 assert.throws(()=>verifyEvidence(folder,sources,disk,resources),/重复/);
 run.checks=[{id:'center.map',status:'pass'}];seal();
 assert.throws(()=>verifyEvidence(folder,sources,disk,resources),/异属/);
});

test('desktop snapshot cannot keep a pass after the source or release changes',t=>{
 const {disk}=fixture(t),node={id:'executor.entry',checkIds:['eyra.executor'],zone:'runtime.shell',state:'unknown'};
 const network={nodes:[node],edges:[],zones:[{id:node.zone,health:'unknown'}]};
 const checkRows={'eyra.executor':{state:'pass'}};
 const data={schema:snapshotSchema,build,network,checkRows,sources,collection:{state:'pass'},release:disk,checkedAt:build.built_at};
 assert.equal(snapshotValidity(data,build,{disk,sources}).state,'pass');
 assert.equal(snapshotValidity(data,build,{disk:{...disk,receiptSHA:'changed'},sources}).state,'expired');
 assert.equal(snapshotValidity({...data,network:{nodes:[]}},build,{disk,sources}).state,'fail');
 const state=snapshotValidity(data,build,{disk,sources:{...sources,scenario:'e'.repeat(64)}});
 const fallback=desktopFallback(network,build,state,data);
 assert.equal(fallback.network.nodes[0].state,'expired');
 assert.equal(fallback.checkRows['eyra.executor'].state,'expired');
 assert.equal(fallback.checkedAt,null);
});

test('suite keeps executing after failed tests and expires when sources move',t=>{
 const {folder,disk}=fixture(t),seen=[];
 const steps=['fail','pass'].map(id=>({id,command:id,args:[],cwd:folder}));
 const {report,file}=executeSuite({folder,disk,sources,steps,finishIdentity:()=>({disk,sources:{...sources,runtime:'e'.repeat(64)}}),
  spawn:command=>{seen.push(command);return {status:command==='fail'?1:0};}});
 assert.deepEqual(seen,['fail','pass']);
 assert.deepEqual(report.steps.map(row=>row.state),seen);
 assert.equal(report.state,'expired');
 assert.equal(JSON.parse(fs.readFileSync(file,'utf8')).state,'expired');
});
