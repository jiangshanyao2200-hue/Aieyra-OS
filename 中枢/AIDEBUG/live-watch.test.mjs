import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {watchLive,describeReload,summarizeLiveRuntimeHealth} from './live.mjs';
import {parseHubOptions} from './hub.mjs';
import storage from '../../核心/OS/Contracts/storage/profile.cjs';
import registry from '../../核心/OS/Client/Desktop/host/modules/registry.cjs';

const root=path.resolve('核心/OS'),exe=path.resolve('Aieyra OS.exe'),at='2026-12-25T01:00:00.000Z';
const build={build_id:'a'.repeat(32),source_digest:'b'.repeat(64),built_at:at};
const surface={id:1,visible:true,view:'hub-view',viewport:[640,720]};
function reload(state='applied',sequence=1){
 return {schema:'aieyra.reload/1',enabled:true,sequence,pending:0,
  latest:{kind:'styles',generation:sequence,files:['中枢/AIDEBUG/map.css'],applied:1,failed:0,state,at},
  history:[],link:{state:'ready',revision:'abccba',visible:true}};
}
function snapshot(value=reload()){
 return {online:true,state:'pass',pid:12,identity:{hostPid:12,startedAt:at,root,core:{path:exe},build,reload:value},
  surfaces:[surface],build,observedAt:at};
}
async function collect(samples){
 const rows=[];let index=0;
 const last=await watchLive(exe,root,{count:samples.length,interval:1,isJson:true,events:new EventEmitter(),
  probe:async()=>samples[index++],emit:line=>{assert(!line.includes('\n'));rows.push(JSON.parse(line));}});
 assert.equal(index,samples.length);
 return {rows,last};
}

test('live --watch options are scoped, integer and order independent',()=>{
 const parse=(...args)=>parseHubOptions('live',args);
 const plain=parse('--json');
 assert.equal(plain.watch,undefined);
 assert.deepEqual(parse('--count','3','--watch','--interval','1000','--json'),{...plain,count:3,interval:1000,watch:true});
 assert.throws(()=>parseHubOptions('launch',['--watch']));
 assert.throws(()=>parse('--watch','--watch'));
 for(const name of ['--count','--interval']){
  assert.throws(()=>parse(name,'1'));
  assert.throws(()=>parse('--watch',name,'1',name,'2'));
  for(const v of ['',undefined,'--json','-1','0','0.5','NaN','1e2','9007199254740992'])assert.throws(()=>parse('--watch',name,v));
 }
 assert.throws(()=>parse('--watch','--interval','2147483648'));
});

test('sampling counts unchanged frames, reconnects and detects a new process at the same PID',async()=>{
 const online=snapshot(),notRunning={online:false,state:'unknown',code:'instance-offline'};
 const changed={...online,identity:{...online.identity,startedAt:'2026-12-25T02:00:00.000Z'}};
 const {rows,last}=await collect([notRunning,notRunning,online,{...online,observedAt:'2026-12-25T01:01:01.000Z'},
  changed,notRunning,online,online]);
 assert.deepEqual(rows.map(r=>r.sample),[1,3,5,6,7]);
 assert.equal(last.pid,12);
 assert.equal(rows[0].code,'instance-offline');
 assert.equal(rows[1].build,build.build_id);
});

test('reload, Link and window transitions are retained without copying private values',async()=>{
 const base=snapshot(),hidden='PRIVATE_personal-name',r=reload();
 r.history=[{path:hidden}];r.latest.files=[hidden];r.latest.error=hidden;
 const same=snapshot(r);
 same.identity.root=hidden;same.identity.chat=hidden;same.findings=[{label:hidden}];
 same.surfaces=[{...surface,page:hidden,focus:hidden,selected:[hidden],handle:hidden}];
 const next=snapshot({...r,pending:1});
 const link=snapshot({...r,link:{state:'reloading',revision:hidden,visible:false}});
 const resized={...link,surfaces:[{...surface,viewport:[320,420],overflow:true}]};
 const {rows}=await collect([base,same,next,link,resized]);
 assert(!JSON.stringify(rows).includes(hidden));
 assert.deepEqual(rows.map(r=>r.sample),[1,3,4,5]);
 assert.equal(rows[0].reload.latest.fileCount,1);
 assert.equal(rows[1].reload.pending,1);
 assert.deepEqual(rows[2].reload.link,{state:'reloading',revision:null,visible:false});
 assert.deepEqual(rows[3].surfaces[0].flags,['overflow']);
});

test('older hosts, all reload dispositions and nonstandard kinds remain readable',async()=>{
 const states=['applied','failed','waiting','reopen','restart','mixed'];
 const {rows}=await collect([snapshot(null),...states.map(state=>snapshot(reload(state)))]);
 assert.equal(rows[0].reload,null);
 assert.deepEqual(rows.slice(1).map(row=>row.reload.latest.state),states);
 assert.equal(describeReload(), '');
 const r=reload('mixed');r.latest.kind='user@host';r.latest.failed=2;
 const line=describeReload(r);
 assert.match(line,/unknown mixed/);assert.match(line,/失败 2/);assert.match(line,/Link ready/);
 assert(!line.includes('user@host'));
});

test('only one read at a time, only lightweight observations and no signal handlers left behind',async()=>{
 const events=new EventEmitter(),lines=[];
 let active=0,probes=0;
 const last=await watchLive(exe,root,{events,interval:1,count:3,emit:line=>lines.push(line),
  probe:async(file,dir,options)=>{
   assert.equal(file,exe);assert.equal(dir,root);assert.equal(options.lightweight,true);
   assert(!options.operation);assert.equal(++active,1);probes++;
   await wait(6);active--;return snapshot();
  }});
 assert.equal(probes,3);assert.equal(lines.length,1);assert.match(lines[0],/热重载/);
 assert.equal(last.state,'pass');assert.deepEqual(events.eventNames(),[]);
});

test('Ctrl+C cancels a long pending wait. Output failure also cleans up', {timeout:2000},async()=>{
 const events=new EventEmitter();
 let seen=0;
 const last=await watchLive(exe,root,{events,interval:60000,probe:async()=>snapshot(),
  emit:()=>{seen++;setImmediate(()=>events.emit('SIGINT'));}});
 assert.equal(last,null);assert.equal(seen,1);assert.deepEqual(events.eventNames(),[]);
 await assert.rejects(watchLive(exe,root,{events,count:2,probe:async()=>snapshot(),emit:()=>{throw Error('stopped');}}),/stopped/);
 assert.deepEqual(events.eventNames(),[]);
});

test('registered instance only uses identity and ui_observe and releases the connection on stop', {timeout:2000},async t=>{
 const prior=process.env.LOCALAPPDATA;
 process.env.LOCALAPPDATA=path.resolve('.');
 t.after(()=>{if(prior===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=prior;});
 t.mock.method(storage,'readMarker',()=>({state:'ready',config:'Config/config.json'}));
 t.mock.method(storage,'bind',()=>({}));
 const events=new EventEmitter(),calls=[],rows=[];
 let connections=0,closed=0;
 t.mock.method(registry,'connect',async()=>{
  const n=++connections;
  if(n===1)return null;
  let fail;
  return {info:{pid:12},close(){closed++;fail?.(Error('closed'));},async request(method){
   calls.push(method);
   if(method==='identity')return n===2?{...snapshot().identity,hostPid:99}:snapshot().identity;
   if(n===3)throw Error('brief interruption');
   if(n===4)return {surfaces:[surface]};
   setImmediate(()=>events.emit('SIGTERM'));
   return new Promise((_,reject)=>{fail=reject;});
  }};
 });
 const last=await watchLive(exe,root,{events,interval:1,count:8,isJson:true,emit:line=>rows.push(JSON.parse(line))});
 assert.deepEqual(calls,['identity','identity','ui_observe','identity','ui_observe','identity','ui_observe']);
 assert.deepEqual(rows.map(row=>row.code||row.state),['instance-offline','invalid-live-identity','window-observation-failed','pass']);
 assert.equal(rows[1].reload,null);
 assert.equal(last,null);assert.equal(closed,4);assert.deepEqual(events.eventNames(),[]);
});

test('维修计划的进程和启动时间取自同一次宿主身份核对',async t=>{
 const {readHandoffSignals}=await import('./agent-handoff.mjs');
 const {profileDir}=await import('./desktop-status.mjs');
 const prior=process.env.LOCALAPPDATA;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-probe-'));
 process.env.LOCALAPPDATA=dir;
 t.after(()=>{
  if(prior===undefined)delete process.env.LOCALAPPDATA;else process.env.LOCALAPPDATA=prior;
  fs.rmSync(dir,{recursive:true,force:true});
 });
 t.mock.method(storage,'readMarker',()=>({state:'ready',config:'Config/config.json'}));
 t.mock.method(storage,'bind',()=>({}));
 const calls=[];
 let pid=12;
 t.mock.method(registry,'connect',async()=>({info:{pid},close(){calls.push('close');},async request(method){
  calls.push(method);
  if(method==='identity')return snapshot().identity;
  return {schema:'aieyra.hub.sense/1',hostPid:99,hostStartedAt:1};
 }}));
 const read=()=>readHandoffSignals({profile:profileDir(),exe,build,isLive:true,brief:true});
 const {sense}=await read();
 assert.equal(sense.identityMatch,true);
 assert.equal(sense.hostPid,12);
 assert.equal(sense.hostStartedAt,Date.parse(at));
 pid=13;
 const invalid=await read();
 assert.equal(invalid.sense.online,false);
 assert.equal(invalid.sense.hostPid,undefined);
 assert.deepEqual(calls,['identity','ui_sense','close','identity','close']);
});

test('a large batch and a Link backend handoff keep their actual state and count',async()=>{
 const probes=['office-host','office-service'].map(kind=>{
  const r=reload('restart');
  Object.assign(r.latest,{kind,files:Array(24).fill('sample'),fileCount:99});
  r.link.state='failed';
  return snapshot(r);
 });
 const {rows}=await collect(probes);
 assert.deepEqual(rows.map(row=>row.reload.latest.kind),['office-host','office-service']);
 for(const {reload:r} of rows){
  assert.equal(r.latest.fileCount,99);
  assert.equal(r.link.state,'failed');
 }
});

test('summarizeLiveRuntimeHealth suppresses pre-build hostErrors (currentCount===0) and annotates pre-build system notices',()=>{
 const {findings,runtimeHealth}=summarizeLiveRuntimeHealth({
  activeSystemErrors:1,
  unreadSystemErrors:1,
  recentFailureDumps:0,
  hostErrorCount:9,
  systemClusters:[
   {headline:'浏览器载荷不匹配',count:1,unread:1,priorCount:1,currentCount:0,nodeId:'browser.surface'},
  ],
  hostErrors:[
   {phase:'ipc-error',detail:'browserUser:Error',nodeId:'browser.surface',count:6,priorCount:6,currentCount:0},
   {phase:'ipc-error',detail:'moduleAction:Error',nodeId:'desktop.shell',count:3,priorCount:2,currentCount:1},
  ],
 },{stats:{errorIssues:0,warningIssues:0},issues:[]});
 assert.equal(runtimeHealth.priorHostErrors,8);
 assert.equal(runtimeHealth.currentHostErrors,1);
 const hostFindings=findings.filter(f=>f.code==='host-error');
 assert.equal(hostFindings.length,1,'pre-build-only host errors must not trigger active live alarms');
 assert.match(hostFindings[0].label,/moduleAction:Error \(1 次\)/);
 const sysFindings=findings.filter(f=>f.code==='runtime-system-error');
 assert.equal(sysFindings.length,1);
 assert.match(sysFindings[0].label,/早于当前构建/);
});
