import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createDesktopHub,projectLinkView} from './desktop-status.mjs';

test('model option failures reach the model node even in older reports, informational notices stay untouched',async t=>{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-ledger-'));
 t.after(()=>fs.rm(profile,{recursive:true,force:true}));
 const dir=path.join(profile,'Logs','reports','os');
 await fs.mkdir(path.join(dir,'documents'),{recursive:true});
 const hub=createDesktopHub({},{profile});
 for(const [id,fields] of [['old',{error_category:'other'}],['new',{error_category:'model',read:true}],['gone',{dismissed:true,error_category:'model'}],['info',{title:'系统信息'}]]){
  await fs.writeFile(path.join(dir,id+'.json'),JSON.stringify({kind:'system',id,...fields}));
  await fs.writeFile(path.join(dir,'documents',id+'.md'),'GPT-6.3 Astra: reasoning_effort 参数不受支持或超出范围');
 }
 const {data}=await hub({action:'immune_ledger'});
 assert.deepEqual(data.byNode,{'api.models':2});
 assert.equal(data.unread,1);
 assert.equal(data.clusters.length,1);
 assert.equal(data.clusters[0].category,'model');
 const observer=createDesktopHub({},{profile,observer:true});
 for(const request of [
  {action:'doc_write',path:'INDEX.md',content:'fixture'},
  {action:'immune_dismiss',all:true},
  {action:'cultivation',request:{op:'snapshot',refresh:true}},
  ...['sync','status','verdict','nominate','limit','benchmark','recheck'].map(op=>({action:'cultivation',request:{op,confirmed:true}}))
 ])assert.equal((await observer(request)).code,'HUB_READ_ONLY');
 assert.equal((await observer({action:'immune_ledger'})).data.total,2);
 assert.equal((await hub({action:'immune_dismiss',all:true})).data.dismissed,2);
 assert.equal(JSON.parse(await fs.readFile(path.join(dir,'info.json'),'utf8')).dismissed,undefined);
});

test('the desktop ledger and live monitor agree on legacy account and model refusals',async t=>{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-notices-'));
 t.after(()=>fs.rm(profile,{recursive:true,force:true}));
 const dir=path.join(profile,'Logs','reports','os');
 await fs.mkdir(path.join(dir,'documents'),{recursive:true});
 for(const [id,text] of [['account','账号服务拒绝访问（403）'],['model','模型拒绝访问（403）']]){
  await fs.writeFile(path.join(dir,id+'.json'),JSON.stringify({kind:'system',id,error_category:'model'}));
  await fs.writeFile(path.join(dir,'documents',id+'.md'),text);
 }
 const {data}=await createDesktopHub({},{profile,observer:true})({action:'immune_ledger'});
 assert.deepEqual(data.byNode,{'topbar.account':1,'api.models':1});
 assert.equal(data.clusters.find(c=>c.nodeId==='topbar.account').category,'account');
 const {inspectRuntimeLogs}=await import('./runtime-health.mjs');
 const logs=inspectRuntimeLogs(profile);
 assert.equal(logs.activeSystemErrors,2);
 assert.equal(logs.systemClusters.find(c=>c.nodeId==='topbar.account').category,'account');
 assert.equal(JSON.parse(await fs.readFile(path.join(dir,'account.json'),'utf8')).error_category,'model');
});

test('desktop hub surfaces real Core request telemetry and host resource telemetry read-only across status, module and observer windows with strict isolation',async t=>{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-tele-'));
 const emptyProfile=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-empty-'));
 t.after(async()=>{
  await fs.rm(profile,{recursive:true,force:true});
  await fs.rm(emptyProfile,{recursive:true,force:true});
 });

 // 1) Cold / empty isolated profile -> unknown/empty, never 0 usage or pass.
 const observerEmpty=createDesktopHub({},{profile:emptyProfile,observer:true});
 const emptyRes=await observerEmpty({action:'request_telemetry'});
 assert.equal(emptyRes.ok,true);
 assert.equal(emptyRes.data.requests.freshness,'empty');
 assert.equal(emptyRes.data.requests.state,'unknown');
 assert.equal(emptyRes.data.requests.usage.reported.input,null);
 assert.equal(emptyRes.data.host.freshness,'empty');
 assert.equal(emptyRes.data.host.state,'unknown');
 const emptyStatus=await observerEmpty({action:'status'});
 assert.equal(emptyStatus.ok,true);
 assert.equal(emptyStatus.data.requestTelemetry.freshness,'empty');
 assert.equal(emptyStatus.data.hostTelemetry.freshness,'empty');

 // 2) Populate real Core usage.jsonl + real Desktop center/telemetry.json in profile.
 const storagePaths=(await import('../../核心/OS/Contracts/storage/paths.cjs')).default;
 const convDir=storagePaths.root(profile,'conversations');
 await fs.mkdir(convDir,{recursive:true});
 const now=Date.now();
 const iso=ms=>new Date(now-ms).toISOString();
 const ledgerLines=[
  JSON.stringify({session:'secret-sess',prompt:'PRIVATE_PROMPT',usage:{at:iso(4000),kind:'model:retry:http_503',outcome:'retried',error_category:'http_503',http_status:503,attempt:1,usage_status:'unknown',usage_reported:false,input_tokens:0,output_tokens:0,duration_ms:120,host:'api.example.test',model:'gpt-5',timing:{first_byte_ms:110}}}),
  JSON.stringify({session:'secret-sess',usage:{at:iso(3000),kind:'model',outcome:'succeeded',attempt:2,usage_status:'reported',usage_reported:true,input_tokens:600,output_tokens:90,cached_tokens:300,duration_ms:800,host:'api.example.test',model:'gpt-5',timing:{first_byte_ms:95,first_event_ms:120,text_ms:150}}}),
  JSON.stringify({session:'secret-sess',usage:{at:iso(2000),kind:'model',outcome:'stream_error',error_category:'unexpected_eof',attempt:1,partial_output:true,usage_status:'estimated',usage_estimated:true,input_tokens:450,output_tokens:25,duration_ms:650,host:'api.example.test',model:'gpt-5',timing:{first_event_ms:180,text_ms:210}}}),
  JSON.stringify({session:'secret-sess',usage:{at:iso(1000),kind:'model',outcome:'cancelled',error_category:'canceled',attempt:1,usage_status:'unknown',usage_reported:false,input_tokens:0,output_tokens:0,duration_ms:60,host:'https://u:p@api.example.test/v1',model:'gpt-5 sk-secret9999'}}),
 ];
 await fs.writeFile(path.join(convDir,'usage.jsonl'),ledgerLines.join('\n')+'\n');
 await fs.mkdir(path.join(profile,'center'),{recursive:true});
 await fs.writeFile(path.join(profile,'center','telemetry.json'),JSON.stringify({
  host:{
   observedAt:iso(500),
   resourceState:'fail',
   hardware:{
    cpu:{utilizationPercent:42.5,logicalCores:8},
    memory:{totalBytes:16*1024**3,freeBytes:6*1024**3,usedPercent:62.5},
    disk:{totalBytes:100*1024**3,availableBytes:400*1024**2,usedPercent:99.6},
   },
   network:{externalInterfaces:0,ipv4Up:false,ipv6Up:false,loopbackUp:true},
   processCount:9,
   totalResidentBytes:512*1024**2,
   anomalies:[
    {code:'disk_critical',category:'storage',severity:'critical',nodeId:'core.storage',detail:'C:\\Users\\alice\\CoreData full'},
    {code:'network_offline',category:'network',severity:'warning',nodeId:'core.provider',detail:'192.168.1.50 down'},
   ],
  },
 }));

 const observer=createDesktopHub({},{profile,observer:true});
 const live=await observer({action:'request_telemetry'});
 assert.equal(live.ok,true);
 assert.equal(live.data.requests.freshness,'fresh');
 assert.equal(live.data.requests.state,'fail');
 assert.deepEqual(live.data.requests.outcomes,{succeeded:1,retried:1,stream_error:1,cancelled:1,failed:0,unknown:0});
 assert.equal(live.data.requests.usage.reportedCount,1);
 assert.equal(live.data.requests.usage.estimatedCount,1);
 assert.equal(live.data.requests.usage.unknownCount,2);
 assert.equal(live.data.requests.usage.reported.input,600);
 assert.equal(live.data.requests.usage.estimated.input,450);
 assert.equal(live.data.requests.ttft.firstByteMs.samples,2);
 assert.equal(live.data.requests.ttft.firstByteMs.missing,2);
 assert.equal(live.data.host.freshness,'fresh');
 assert.equal(live.data.host.state,'fail');
 assert.equal(live.data.host.storage.state,'fail');
 assert.equal(live.data.host.network.state,'watch');

 // Privacy check on the serialized hub response.
 const serialized=JSON.stringify(live);
 for(const secret of ['PRIVATE_PROMPT','secret-sess','sk-secret','192.168.1.50','C:\\Users\\alice','u:p@']){
  assert.ok(!serialized.includes(secret),'desktop-status leaked private string: '+secret);
 }

 // Single-node ownership: core.provider gets both; core.storage gets host only; browser.surface gets neither.
 const providerMod=await observer({action:'module',nodeId:'core.provider'});
 assert.equal(providerMod.data.requestTelemetry.outcomes.retried,1);
 assert.equal(providerMod.data.hostTelemetry.network.state,'watch');
 const storageMod=await observer({action:'module',nodeId:'core.storage'});
 assert.equal(storageMod.data.requestTelemetry,undefined);
 assert.equal(storageMod.data.hostTelemetry.storage.state,'fail');
 const browserMod=await observer({action:'module',nodeId:'browser.surface'});
 assert.equal(browserMod.data.requestTelemetry,undefined);
 assert.equal(browserMod.data.hostTelemetry,undefined);

 // Cross-profile isolation: emptyProfile still sees empty.
 const isolatedAgain=await observerEmpty({action:'request_telemetry'});
 assert.equal(isolatedAgain.data.requests.freshness,'empty');
 assert.equal(isolatedAgain.data.host.freshness,'empty');

 // 3) Unified profile layout (.aieyra-userdata.json -> Sessions/conversations/usage.jsonl) binds automatically on read.
 const unified=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-unified-'));
 t.after(()=>fs.rm(unified,{recursive:true,force:true}));
 await fs.mkdir(path.join(unified,'Config'),{recursive:true});
 await fs.mkdir(path.join(unified,'Sessions','conversations'),{recursive:true});
 await fs.writeFile(path.join(unified,'Config','config.json'),'{}');
 await fs.writeFile(path.join(unified,'.aieyra-userdata.json'),JSON.stringify({schema:'aieyra.user-data/1',id:'a'.repeat(32),state:'ready',config:'Config/config.json'}));
 await fs.writeFile(path.join(unified,'Sessions','conversations','usage.jsonl'),JSON.stringify({
  usage:{at:iso(500),kind:'model',outcome:'succeeded',attempt:1,usage_status:'reported',usage_reported:true,input_tokens:320,output_tokens:45,duration_ms:280,host:'api.example.test',model:'gpt-5',timing:{first_byte_ms:80,first_event_ms:95}},
 })+'\n');
 const unifiedHub=createDesktopHub({},{profile:unified,observer:true});
 const unifiedRes=await unifiedHub({action:'request_telemetry'});
 assert.equal(unifiedRes.ok,true);
 assert.equal(unifiedRes.data.requests.freshness,'fresh','unified profile Sessions/conversations/usage.jsonl must be discovered automatically');
 assert.equal(unifiedRes.data.requests.sampleCount,1);
 assert.equal(unifiedRes.data.requests.usage.reported.input,320);

 // 4) Joint readback negative cases: future +24h telemetry.json cannot report fresh/pass, and unknown anomaly detail never leaks.
 const futureProf=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-future-'));
 t.after(()=>fs.rm(futureProf,{recursive:true,force:true}));
 await fs.mkdir(path.join(futureProf,'center'),{recursive:true});
 await fs.writeFile(path.join(futureProf,'center','telemetry.json'),JSON.stringify({
  host:{
   observedAt:new Date(Date.now()+24*3600*1000).toISOString(),
   hardware:{memory:{totalBytes:16*1024**3,freeBytes:8*1024**3,usedPercent:50},disk:{totalBytes:100*1024**3,availableBytes:50*1024**3,usedPercent:50}},
   network:{externalInterfaces:1,ipv4Up:true,ipv6Up:false,loopbackUp:true},
  },
 }));
 const futureHub=createDesktopHub({},{profile:futureProf,observer:true});
 const futureRead=await futureHub({action:'request_telemetry'});
 assert.equal(futureRead.data.host.freshness,'unavailable');
 assert.equal(futureRead.data.host.state,'unknown');
 assert.equal(futureRead.data.host.ageMs,null);

 const unknownDetailProf=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-unk-detail-'));
 t.after(()=>fs.rm(unknownDetailProf,{recursive:true,force:true}));
 await fs.mkdir(path.join(unknownDetailProf,'center'),{recursive:true});
 await fs.writeFile(path.join(unknownDetailProf,'center','telemetry.json'),JSON.stringify({
  host:{
   observedAt:new Date().toISOString(),
   hardware:{memory:{totalBytes:16*1024**3,freeBytes:8*1024**3,usedPercent:50},disk:{totalBytes:100*1024**3,availableBytes:50*1024**3,usedPercent:50}},
   network:{externalInterfaces:1,ipv4Up:true,ipv6Up:false,loopbackUp:true},
   anomalies:[{code:'new_sensor',category:'storage',severity:'warning',nodeId:'core.storage',detail:'password=leaked-pass /srv/secret/path'}],
  },
 }));
 const unkHub=createDesktopHub({},{profile:unknownDetailProf,observer:true});
 const unkMod=await unkHub({action:'module',nodeId:'core.storage'});
 assert.equal(unkMod.data.hostTelemetry.anomalies[0].detail,'存储资源异常');
 const unkText=JSON.stringify(unkMod.data.hostTelemetry);
 assert.ok(!unkText.includes('leaked-pass')&&!unkText.includes('/srv/secret/path'));
});

test('projectLinkView forwards observedAt and perception.blocking counts while stripping private fields and preserving isolation',async t=>{
 const nowIso=new Date(Date.now()-5000).toISOString();
 const projected=projectLinkView({
  office:'online',
  tasks:2,
  reservations:3,
  issues:0,
  channels:{realtime:2,on_demand:4,bad:'sk-secret-channel'},
  members:6,
  observedAt:nowIso,
  actor:'agent-private-actor-id',
  secret:'sk-live-secret-999',
  events:[{text:'PRIVATE_EVENT_TEXT'}],
  perception:{
   online:6,
   blocking:{tasks:1,expiredWithWork:2,staleAck:1,note:'C:\\Users\\alice\\private.txt'},
  },
 });
 assert.equal(projected.office,'online');
 assert.equal(projected.observedAt,nowIso);
 assert.deepEqual(projected.perception,{blocking:{tasks:1,expiredWithWork:2,staleAck:1}});
 assert.deepEqual(projected.channels,{realtime:2,on_demand:4});
 const serialized=JSON.stringify(projected);
 for(const leaked of ['agent-private-actor-id','sk-live-secret-999','sk-secret-channel','PRIVATE_EVENT_TEXT','Users\\alice']){
  assert.ok(!serialized.includes(leaked),'projectLinkView leaked private field: '+leaked);
 }

 // Missing/invalid observedAt and missing blocking stay omitted rather than fabricating defaults.
 const sparse=projectLinkView({office:'offline',observedAt:'not-a-date',tasks:null,reservations:null,issues:null,members:null});
 assert.equal(sparse.office,'offline');
 assert.equal(sparse.observedAt,undefined);
 assert.equal(sparse.perception,undefined);
 assert.equal(sparse.tasks,null);

 // Isolated observer hub never leaks daily Link summary on link.* modules.
 const isoDir=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-link-iso-'));
 t.after(()=>fs.rm(isoDir,{recursive:true,force:true}));
 const isoHub=createDesktopHub({},{profile:isoDir,observer:true});
 const isoMod=await isoHub({action:'module',nodeId:'link.sharing'});
 assert.equal(isoMod.ok,true);
 assert.deepEqual(isoMod.data.linkView,{isolated:true});
});

test('projectLinkView forwards sanitized awaitingAck.over600Seats and immune/domain caches invalidate on dismiss',async t=>{
 const withAck=projectLinkView({
  office:'online',
  tasks:0,
  reservations:1,
  issues:0,
  members:4,
  perception:{
   blocking:{tasks:0,expiredWithWork:0,staleAck:0},
   awaitingAck:{over600Seats:2,seats:['agent-secret-1'],note:'sk-private-ack-token'},
  },
 });
 assert.deepEqual(withAck.perception,{
  blocking:{tasks:0,expiredWithWork:0,staleAck:0},
  awaitingAck:{over600Seats:2},
 });
 const raw=JSON.stringify(withAck);
 assert.ok(!raw.includes('agent-secret-1')&&!raw.includes('sk-private-ack-token'));

 const ackOnly=projectLinkView({
  office:'online',
  perception:{awaitingAck:{over600Seats:1}},
 });
 assert.deepEqual(ackOnly.perception,{awaitingAck:{over600Seats:1}});

 // Verify immune_ledger cache returns defensive clones and invalidates immediately upon immune_dismiss.
 const prof=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-immune-cache-'));
 t.after(()=>fs.rm(prof,{recursive:true,force:true}));
 const reportsDir=path.join(prof,'Logs','reports','os');
 const docsDir=path.join(reportsDir,'documents');
 await fs.mkdir(docsDir,{recursive:true});
 await fs.writeFile(path.join(reportsDir,'notice-1.json'),JSON.stringify({
  id:'notice-1',kind:'system',title:'需要留意',error_category:'model',read:false,dismissed:false,at:new Date().toISOString(),
 }));
 await fs.writeFile(path.join(docsDir,'notice-1.md'),'HTTP 503 服务暂不可用\n');

 const hub=createDesktopHub({},{profile:prof,observer:false});
 const first=await hub({action:'immune_ledger'});
 assert.equal(first.ok,true);
 assert.equal(first.data.total,1);
 first.data.clusters.push({fake:true});
 const second=await hub({action:'immune_ledger'});
 assert.equal(second.data.clusters.length,1,'cached immune ledger must return defensive clone');

 const dismissed=await hub({action:'immune_dismiss',ids:['notice-1']});
 assert.equal(dismissed.ok,true);
 assert.equal(dismissed.data.dismissed,1);
 assert.equal(dismissed.data.ledger.total,0,'immune_dismiss must invalidate cache immediately');

 const after=await hub({action:'immune_ledger'});
 assert.equal(after.data.total,0);

 // Verify dev.knowledge & dev.library domain reads return consistent defensive clones across repeated hits.
 const kb1=await hub({action:'domain',domain:'dev.knowledge'});
 assert.equal(kb1.ok,true);
 assert.ok(Array.isArray(kb1.data.docs)&&kb1.data.docs.length>0);
 const origLen=kb1.data.docs.length;
 kb1.data.docs.pop();
 const kb2=await hub({action:'domain',domain:'dev.knowledge'});
 assert.equal(kb2.data.docs.length,origLen,'dev.knowledge cache must return fresh clones');

 const lib1=await hub({action:'domain',domain:'dev.library'});
 assert.equal(lib1.ok,true);
 assert.ok(Array.isArray(lib1.data.components));
 const lib2=await hub({action:'domain',domain:'dev.library'});
 assert.equal(lib2.data.components.length,lib1.data.components.length);
});

test('immune_ledger blocks meta.id path traversal, scrubs secrets/paths, preserves Chinese HTTP status code, and invalidates on documents/*.md updates',async t=>{
 const prof=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-immune-sec-'));
 t.after(()=>fs.rm(prof,{recursive:true,force:true}));
 const reportsDir=path.join(prof,'Logs','reports','os');
 const docsDir=path.join(reportsDir,'documents');
 await fs.mkdir(docsDir,{recursive:true});
 await fs.writeFile(path.join(reportsDir,'secret.md'),'TOP_SECRET_OUTSIDE_DOCUMENTS\n');
 await fs.writeFile(path.join(reportsDir,'trav.json'),JSON.stringify({
  id:'../secret',kind:'system',title:'需要留意',error_category:'other',read:false,dismissed:false,at:'2026-12-26T10:00:00Z',
 }));
 await fs.writeFile(path.join(reportsDir,'leak.json'),JSON.stringify({
  id:'leak-1',kind:'system',title:'需要留意',error_category:'model',read:false,dismissed:false,at:'2026-12-26T10:01:00Z',
 }));
 const winPath='C:\\'+'Users\\demo\\secret.txt';
 await fs.writeFile(path.join(docsDir,'leak-1.md'),`Authorization: Bearer eyJsecret.jwt.token key=sk-1234567890abcdef path=${winPath}\n`);
 await fs.writeFile(path.join(reportsDir,'html.json'),JSON.stringify({
  id:'html-502',kind:'system',title:'需要留意',error_category:'model',read:false,dismissed:false,at:'2026-12-26T10:02:00Z',
 }));
 await fs.writeFile(path.join(docsDir,'html-502.md'),'<html><title>Bad Gateway</title><body>状态码：502</body></html>');
 await fs.writeFile(path.join(reportsDir,'late.json'),JSON.stringify({
  id:'late-doc',kind:'system',title:'需要留意',error_category:'other',read:false,dismissed:false,at:'2026-12-26T10:03:00Z',
 }));

 const hub=createDesktopHub({},{profile:prof,observer:true});
 const first=await hub({action:'immune_ledger'});
 assert.equal(first.ok,true);
 const dumped=JSON.stringify(first.data);
 assert.ok(!dumped.includes('TOP_SECRET_OUTSIDE_DOCUMENTS'),'meta.id traversal must not read files outside documents/');
 assert.ok(!dumped.includes('eyJsecret.jwt.token'),'Bearer token must be scrubbed before IPC');
 assert.ok(!dumped.includes('sk-1234567890abcdef'),'sk- key must be scrubbed before IPC');
 assert.ok(!dumped.includes(winPath),'Windows absolute path must be scrubbed before IPC');
 const htmlCluster=first.data.clusters.find(c=>c.ids.includes('html-502'));
 assert.match(htmlCluster.headline,/HTTP 502/,'stripHtmlSummary must preserve Chinese 状态码 capture group');
 assert.equal(first.data.clusters.find(c=>c.ids.includes('late-doc')).nodeId,'runtime.immune');

 // Now write late-doc.md WITHOUT touching late.json -> cache fingerprint must invalidate!
 await fs.writeFile(path.join(docsDir,'late-doc.md'),'GPT-6: reasoning_effort 参数不受支持或超出范围\n');
 const second=await hub({action:'immune_ledger'});
 assert.equal(second.ok,true);
 const lateCluster=second.data.clusters.find(c=>c.ids.includes('late-doc'));
 assert.equal(lateCluster.nodeId,'api.models','documents/*.md changes must invalidate immune_ledger cache');
 assert.match(lateCluster.headline,/reasoning_effort/);
});

test('desktop-status blocks case-insensitive readonly doc_write, atomic concurrent immune_dismiss, and bounded workspace-monitor worker',async t=>{
 const {createWorkspaceMonitor}=await import('./workspace-monitor.mjs');
 const prof=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-stage76-'));
 t.after(()=>fs.rm(prof,{recursive:true,force:true}));

 // 1) Read-only guard on 07-协同记录与执行依据.md must be case-insensitive (prevents Windows NTFS .MD bypass).
 const prevLocal=process.env.LOCALAPPDATA;
 process.env.LOCALAPPDATA=prof;
 try{
  const realProf=path.join(prof,'AieyraOS-PublicSource','CoreData');
  await fs.mkdir(realProf,{recursive:true});
  const hub=createDesktopHub({},{profile:realProf,observer:false});
  await assert.rejects(
   ()=>hub({action:'doc_write',path:'共识/07-协同记录与执行依据.MD',content:'tampered'}),
   /只读/,
   'uppercase .MD must not bypass readonly consensus document guard',
  );

  // 2) Concurrent immune_dismiss on overlapping IDs must use unique atomic temps and leave zero .tmp.* files.
  const reportsDir=path.join(realProf,'Logs','reports','os');
  await fs.mkdir(reportsDir,{recursive:true});
  for(const id of ['n1','n2']){
   await fs.writeFile(path.join(reportsDir,`${id}.json`),JSON.stringify({
    id,kind:'system',title:'需要留意',error_category:'other',read:false,dismissed:false,at:'2026-12-26T10:00:00Z',
   }));
  }
  await Promise.all([
   hub({action:'immune_dismiss',ids:['n1','n2']}),
   hub({action:'immune_dismiss',ids:['n1','n2']}),
  ]);
  const files=await fs.readdir(reportsDir);
  assert.equal(files.some(f=>f.includes('.tmp.')),false,'concurrent immune_dismiss must leave zero orphan temp files');
  for(const id of ['n1','n2']){
   const parsed=JSON.parse(await fs.readFile(path.join(reportsDir,`${id}.json`),'utf8'));
   assert.equal(parsed.dismissed,true);
  }
 }finally{
  if(prevLocal===undefined)delete process.env.LOCALAPPDATA;
  else process.env.LOCALAPPDATA=prevLocal;
 }

 // 3) Workspace monitor recovers after scan rejection/timeout without permanently pinning active.
 let attempts=0;
 const mon=createWorkspaceMonitor(
  {snapshotPath:path.join(prof,'snap.json'),exe:path.join(prof,'missing.exe')},
  {
   watch:()=>()=>{},
   stat:()=>'same',
   scan:async({revision})=>{
    attempts++;
    if(attempts===1)throw Error('工作区读取超时');
    return {status:{workspace:{revision}}};
   },
  },
 );
 await assert.rejects(()=>mon.read(),/超时/);
 const recovered=await mon.read();
 assert.ok(recovered?.status?.workspace?.revision>=1);
 mon.close();
});

test('doc_write blocks NTFS trailing-dot readonly bypass, serializes concurrent CAS writes, and dismissImmuneIds skips symlinks',async t=>{
 const prof=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-w53-'));
 t.after(()=>fs.rm(prof,{recursive:true,force:true}));
 const prevLocal=process.env.LOCALAPPDATA;
 process.env.LOCALAPPDATA=prof;
 const scratchRel=`_test-w53-${Date.now()}-${Math.random().toString(16).slice(2)}.md`;
 const scratchFull=fileURLToPath(new URL('./知识库/'+scratchRel,import.meta.url));
 t.after(async()=>{await fs.rm(scratchFull,{force:true});});
 try{
  const realProf=path.join(prof,'AieyraOS-PublicSource','CoreData');
  await fs.mkdir(realProf,{recursive:true});
  const hub=createDesktopHub({},{profile:realProf,observer:false});

  // 1) NTFS trailing-dot / trailing-space / ADS paths must be rejected before touching readonly consensus doc.
  for(const bad of ['共识./07-协同记录与执行依据.md','共识 /07-协同记录与执行依据.md','共识/07-协同记录与执行依据.md:ads','bad\x00.md']){
   await assert.rejects(()=>hub({action:'doc_write',path:bad,content:'tampered'}),/非法文档路径/);
  }

  // 2) Concurrent doc_write with the same expected_revision must serialize: one succeeds and the second gets DOC_CONFLICT.
  const created=await hub({action:'doc_write',path:scratchRel,expected_revision:'missing',content:'v0'});
  assert.equal(created.ok,true);
  assert.equal(await fs.readFile(scratchFull,'utf8'),'v0','cleanup must target the actual document in a Unicode checkout');
  const rev0=created.data.revision;
  // Omitting expected_revision on an existing document must return DOC_CONFLICT instead of clobbering.
  const noCas=await hub({action:'doc_write',path:scratchRel,content:'clobber'});
  assert.equal(noCas.ok,false);
  assert.equal(noCas.code,'DOC_CONFLICT');
  const [r1,r2]=await Promise.all([
   hub({action:'doc_write',path:scratchRel,expected_revision:rev0,content:'v1-a'}),
   hub({action:'doc_write',path:scratchRel,expected_revision:rev0,content:'v1-b'}),
  ]);
  const oks=[r1,r2].filter(r=>r.ok);
  const conflicts=[r1,r2].filter(r=>!r.ok&&r.code==='DOC_CONFLICT');
  assert.equal(oks.length,1,'exactly one concurrent CAS writer may succeed');
  assert.equal(conflicts.length,1,'the competing concurrent CAS writer must get DOC_CONFLICT');

  // 3) dismissImmuneIds ignores symlinked report JSON files (when OS allows symlink creation).
  const reportsDir=path.join(realProf,'Logs','reports','os');
  const outside=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-hub-w53-out-'));
  t.after(()=>fs.rm(outside,{recursive:true,force:true}));
  await fs.mkdir(reportsDir,{recursive:true});
  const secretFile=path.join(outside,'outside.json');
  const originalPayload=JSON.stringify({id:'sym-1',kind:'system',title:'需要留意',error_category:'other',dismissed:false});
  await fs.writeFile(secretFile,originalPayload);
  let linked=false;
  try{
   await fs.symlink(secretFile,path.join(reportsDir,'sym-1.json'),'file');
   linked=true;
  }catch(e){
   if(e?.code!=='EPERM'&&e?.code!=='EACCES')throw e;
  }
  if(linked){
   const res=await hub({action:'immune_dismiss',ids:['sym-1']});
   assert.equal(res.data.dismissed,0,'symlinked report file must not be dismissed or replaced');
   assert.equal(await fs.readFile(secretFile,'utf8'),originalPayload);
  }
 }finally{
  if(prevLocal===undefined)delete process.env.LOCALAPPDATA;
  else process.env.LOCALAPPDATA=prevLocal;
 }
});
