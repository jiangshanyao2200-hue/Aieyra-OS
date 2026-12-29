import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {scrubText,attributeErrorNode,inspectRuntimeLogs,diagnoseRuntimeHealth,formatDoctorView} from './runtime-health.mjs';
import {summarizeLiveRuntimeHealth} from './live.mjs';
import {readSystemErrorPage} from './system-error-records.mjs';
import {assessQuality,signalSummary} from './node-quality.mjs';
import storagePaths from '../../核心/OS/Contracts/storage/paths.cjs';

test('scrubText redacts key-value secrets, Basic auth, forward-slash Windows, UNC and Unix home paths while preserving sk- label',()=>{
 const raw=[
  'api_key=SECRET_KEY_999',
  'password=mySecretPass123',
  'access_token="tok_abc123"',
  'Authorization: Basic dXNlcjpwYXNzMTIz',
  'key=sk-proj_1234567890abcdef',
  'C:/Users/alice/AppData/secret.json',
  '\\\\fileserver\\share\\private.db',
  '/home/alice/.ssh/id_rsa',
  '/Users/bob/Desktop/key.pem',
 ].join(' ');
 const clean=scrubText(raw,500);
 for(const leaked of ['SECRET_KEY_999','mySecretPass123','tok_abc123','dXNlcjpwYXNzMTIz','sk-proj_1234567890','Users/alice','fileserver','/home/alice','/Users/bob']){
  assert.ok(!clean.includes(leaked),`must redact ${leaked}, got: ${clean}`);
 }
 assert.match(clean,/\[密钥已隐藏\]/);
 assert.match(clean,/Basic \[已隐藏\]/);
 assert.match(clean,/\[路径已隐藏\]/);
});

test('inspectRuntimeLogs blocks meta.id path traversal, orders mixed-timezone timestamps by epoch, catches undated prepared revisions and scrubs source',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'rh-sensing-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 fs.mkdirSync(path.join(tmp,'Logs','reports','os','documents'),{recursive:true});
 fs.mkdirSync(path.join(tmp,'center','revisions','sub'),{recursive:true});
 // Secret file placed outside documents/ to verify path traversal is blocked.
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','secret.md'),'OUTSIDE_DOCS_PRIVATE_CONTENT');
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','r1.json'),JSON.stringify({
  id:'../secret',kind:'system',title:'安全占位',read:true,dismissed:false,at:'2026-12-26T10:00:00+08:00',
 }));
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','r2.json'),JSON.stringify({
  id:'ok-1',kind:'system',title:'安全占位',read:false,dismissed:false,at:'2026-12-26T05:00:00Z',
 }));
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','documents','ok-1.md'),'安全占位');
 // Undated stuck prepared revision + raw path/secret in source and reason.
 fs.writeFileSync(path.join(tmp,'center','revisions','sub','tx.json'),JSON.stringify([
  {state:'prepared',at:'invalid-date',source:'C:\\Users\\alice\\cfg.json',reason:'stuck'},
  {state:'failed',at:'2026-12-26T01:00:00Z',source:'C:\\Users\\alice\\cfg.json',reason:'api_key=LEAKME_999'},
 ]));

 const logs=inspectRuntimeLogs(tmp,{now:Date.parse('2026-12-26T06:00:00Z')});
 assert(!JSON.stringify(logs).includes('OUTSIDE_DOCS_PRIVATE_CONTENT'),'path traversal outside documents/ must be blocked');
 assert.equal(logs.systemClusters.length,1);
 // 05:00Z is 3 hours newer than 10:00+08:00 (=02:00Z), must win lastAt despite smaller lexicographical hour!
 assert.equal(logs.systemClusters[0].lastAt,'2026-12-26T05:00:00Z');
 assert.equal(logs.revisionIssues.length,2,'undated stuck prepared transaction must be reported');
 assert(!JSON.stringify(logs.revisionIssues).includes('Users\\alice'),'revision source path must be scrubbed');
 assert(!JSON.stringify(logs.revisionIssues).includes('LEAKME_999'),'revision reason secret must be scrubbed');
});

test('diagnoseRuntimeHealth deduplicates coreErrors by report ID without dropping distinct live unread errors when disk reports exist',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'rh-core-dedup-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 fs.mkdirSync(path.join(tmp,'Logs','reports','os','documents'),{recursive:true});
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','disk-1.json'),JSON.stringify({
  id:'disk-1',kind:'system',title:'已落盘故障',read:true,dismissed:false,at:'2026-12-26T05:00:00Z',
 }));
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','documents','disk-1.md'),'ResizeObserver loop');
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','disk-dismissed.json'),JSON.stringify({
  id:'disk-dismissed',kind:'system',title:'已收起故障',read:false,dismissed:true,at:'2026-12-26T04:00:00Z',
 }));

 const diag=diagnoseRuntimeHealth({
  profileDir:tmp,
  coreErrors:[
   // Same ID as disk-1 -> must NOT double-count.
   {id:'disk-1',read:false,category:'other',text:'ResizeObserver loop'},
   // Same ID as dismissed disk report -> must NOT resurrect.
   {id:'disk-dismissed',read:false,category:'other',text:'已收起故障'},
   // Brand new live unread Core error with distinct ID -> MUST surface on api.models!
   {id:'live-core-2',read:false,category:'model',text:'模型服务 401 未授权'},
   // Duplicate live Core entry with same ID -> count once.
   {id:'live-core-2',read:false,category:'model',text:'模型服务 401 未授权'},
  ],
 });
 const rpcAlerts=diag.topAlerts.filter(a=>a.source==='core_rpc');
 assert.equal(rpcAlerts.length,1,'only distinct unseen live unread coreError should surface');
 assert.equal(rpcAlerts[0].nodeId,'api.models');
 assert.equal(diag.incidents,2,'1 disk active report + 1 distinct live unread Core error');
 assert.match(diag.summary,/活跃系统报错 1 条/);
 assert.match(diag.summary,/在线未读系统报错 1 条/);

 // Summary byte cap stays <= 4096 even with huge build_gap payload.
 const hugeGap={online_build:'a'.repeat(32),disk_build:'b'.repeat(32),aligned:false,degraded_capabilities:Array.from({length:60},(_,i)=>`cap_${i}_long_capability_name`)};
 const view=formatDoctorView(diag,{view:'summary',buildGap:hugeGap});
 assert(Buffer.byteLength(JSON.stringify(view),'utf8')<=4096);
});

test('node-quality normalizes awaitingSample rows to learning and keeps same-timestamp correlation pairs order-independent',()=>{
 const now=2_000_000;
 const net={
  nodes:[
   {id:'os.home',label:'首页',module:'home',checks:['c1']},
   {id:'code.canvas',label:'Code',module:'code',checks:['c2']},
  ],
  edges:[{from:'os.home',to:'code.canvas'}],
 };
 const checks={
  c1:{id:'c1',node:'os.home',status:'pass',finished:now-100,buildId:'b1',scene:'s1'},
  c2:{id:'c2',node:'code.canvas',status:'pass',finished:now-100,buildId:'b1',scene:'s1'},
 };
 // A paused-then-resumed awaitingSample row must not raise active alert or degrade priority.
 const q=assessQuality(net,checks,{buildId:'b1',time:now,signals:[
  {node:'os.home',kind:'input',at:now-50,last:350,status:'alert',awaitingSample:true,accepted:10,median:12,ceiling:32},
  {node:'code.canvas',kind:'frame',at:now-40,last:26,status:'steady',awaitingSample:true,accepted:10,median:14,ceiling:28,recent:[12,13,14,15,17,19,22,26]},
 ]});
 assert.equal(q.nodes['os.home'].alert,false,'awaitingSample row cannot trigger active quality alert');
 assert.equal(q.nodes['os.home'].signals,0);
 assert.equal(q.correlations.trends.length,0,'awaitingSample row cannot trigger trend');

 // Same-timestamp multiple alerts on same node must produce identical pair output regardless of input order.
 const sigA={node:'os.home',kind:'input',label:'输入',at:now-10,status:'alert'};
 const sigB={node:'os.home',kind:'frame',label:'帧',at:now-10,status:'alert'};
 const sigC={node:'code.canvas',kind:'frame',label:'帧',at:now-10,status:'alert'};
 const p1=signalSummary(net,[sigA,sigB,sigC],now).pairs;
 const p2=signalSummary(net,[sigC,sigB,sigA],now).pairs;
 assert.deepEqual(p1,p2,'correlation pairs must be deterministic across arrival orders');
 assert.equal(p1.length,1);
});

function profile(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'health-local-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return dir;
}

test('real privacy-filtered Core page only overlaps the matching unread disk count',async t=>{
 const dir=profile(t),reports=path.join(dir,'Logs','reports','os');
 fs.mkdirSync(path.join(reports,'documents'),{recursive:true});
 for(const [id,fields] of [
  ['private-active',{error_category:'model'}],
  ['private-read',{error_category:'storage',read:true}],
  ['private-old',{error_category:'account',dismissed:true}],
  ['private-info',{title:'系统信息'}],
 ]){
  fs.writeFileSync(path.join(reports,id+'.json'),JSON.stringify({kind:'system',id,title:'需要留意',read:false,...fields}));
 }
 const page=await readSystemErrorPage(async()=>({items:['model','model','storage','account'].map((category,i)=>({
  category,read:false,id:'private-id-'+i,text:'private-text',title:'private-title',
 })),next:'private-cursor'}));
 assert.deepEqual(page.records[0],{read:false,category:'model'});
 const diag=diagnoseRuntimeHealth({profileDir:dir,coreErrors:page.records,coreErrorPage:page.counts});
 assert.deepEqual(diag.topAlerts.filter(a=>a.source==='core_rpc').map(a=>a.nodeId).sort(),['api.models','core.storage','topbar.account']);
 assert.equal(diag.incidents,5);
 assert.equal(diag.logs.activeSystemErrors,2);
 assert.equal(diag.logs.unreadSystemErrors,1);
 assert.doesNotMatch(JSON.stringify(diag),/private-/);
});

test('a failed Core read is distinct from an observed empty page',async t=>{
 const dir=profile(t);
 async function inspect(call){
  const page=await readSystemErrorPage(call);
  return diagnoseRuntimeHealth({profileDir:dir,coreErrors:page.records,coreErrorPage:page.counts});
 }
 const failed=await inspect(async()=>{throw Error('private-error');});
 const empty=await inspect(async()=>({items:[]}));
 assert.equal(failed.coreErrorPage,null);
 assert.equal(failed.incidents,0);
 assert.equal(failed.severity,'degraded');
 assert.match(failed.summary,/在线.*不可用/);
 assert.doesNotMatch(JSON.stringify(failed),/private-error/);
 assert.deepEqual(empty.coreErrorPage,{count:0,unread:0,hasMore:false});
 assert.equal(empty.severity,'healthy');
 assert.doesNotMatch(empty.summary,/不可用/);
});

test('stuck revision alone reaches the summary without echoing malformed dates or nested credentials',t=>{
 const dir=profile(t),revisions=path.join(dir,'center','revisions','local');
 fs.mkdirSync(revisions,{recursive:true});
 fs.writeFileSync(path.join(revisions,'config.json'),JSON.stringify([
  {state:'prepared',at:'private-date',source:'config',reason:'key=private-code'},
  {state:'prepared',at:new Date().toISOString(),source:'config'},
  {state:'committed',at:'2026-01-01T01:00:00Z',source:'config'},
 ]));
 const diag=diagnoseRuntimeHealth({profileDir:dir});
 assert.equal(diag.incidents,1);
 assert.match(diag.summary,/配置写入事务异常 1/);
 assert.doesNotMatch(JSON.stringify(formatDoctorView(diag,{view:'hygiene'})),/private-/);
});

test('secret containers and malformed report times never reach diagnostics',t=>{
 const dir=profile(t),reports=path.join(dir,'Logs','reports','os');
 fs.mkdirSync(path.join(reports,'documents'),{recursive:true});
 fs.writeFileSync(path.join(reports,'report.json'),JSON.stringify({
  id:'report',kind:'system',title:'需要留意',at:'private-time',error_category:'storage',
 }));
 fs.writeFileSync(path.join(reports,'documents','report.md'),'保存失败 token=["private-one","private-two"]');
 const detail=scrubText('key=private-code password={"nested":{"text":"private-data"}}');
 assert.doesNotMatch(detail,/private-/);
 assert.doesNotMatch(scrubText('password=private-raw\n下一条'),/private-/);
 assert.doesNotMatch(scrubText('token="private-incomplete'),/private-/);
 assert.doesNotMatch(JSON.stringify(inspectRuntimeLogs(dir)),/private-/);
});

test('host os-dock.log IPC methods, diagnostic phases and consoleErrors route to real owning nodes while keeping workspace:* on desktop.ipc',t=>{
 const dir=profile(t),diagDir=path.join(dir,'center','diagnostics','live');
 fs.mkdirSync(diagDir,{recursive:true});
 const now=Date.parse('2026-12-26T12:00:00Z');
 const stamp=offset=>new Date(now-offset).toISOString();
 fs.writeFileSync(path.join(diagDir,'os-dock.log'),[
  {phase:'ipc-error',detail:'growthRoom:cloud_unavailable',time:stamp(1000)},
  {phase:'ipc-error',detail:'browserUser:Error',time:stamp(2000)},
  {phase:'ipc-error',detail:'moduleAction:Error',time:stamp(3000)},
  {phase:'ipc-error',detail:'onboard:Error',time:stamp(4000)},
  {phase:'ipc-error',detail:'extensionSurface:Error',time:stamp(5000)},
  {phase:'ipc-error',detail:'workspace:settings:TypeError',time:stamp(6000)},
  {phase:'ipc-error',detail:'unknownBridgeMethod:Error',time:stamp(7000)},
  {phase:'center-worker-exited',detail:'code=1',time:stamp(8000)},
  {phase:'renderer-gone',detail:'crashed',time:stamp(9000)},
  {phase:'handoff-chat-failed',detail:'',time:stamp(10000)},
 ].map(r=>JSON.stringify(r)).join('\n')+'\n');

 assert.equal(attributeErrorNode('ipc-error growthRoom:cloud_unavailable').nodeId,'contacts.groups');
 assert.equal(attributeErrorNode('ipc-error browserUser:Error').nodeId,'browser.surface');
 assert.equal(attributeErrorNode('ipc-error moduleAction:Error').nodeId,'desktop.shell');
 assert.equal(attributeErrorNode('ipc-error onboard:Error').nodeId,'api.models');
 assert.equal(attributeErrorNode('ipc-error extensionSurface:Error').nodeId,'desktop.extensions');
 assert.equal(attributeErrorNode('ipc-error workspace:settings:TypeError').nodeId,'desktop.ipc');
 assert.equal(attributeErrorNode('ipc-error unknownBridgeMethod:Error').nodeId,'desktop.ipc');
 assert.equal(attributeErrorNode('center-worker-exited code=1').nodeId,'hub.desktop-host');
 assert.equal(attributeErrorNode('renderer-gone crashed').nodeId,'desktop.shell');
 assert.equal(attributeErrorNode('handoff-chat-failed').nodeId,'eyra.chat-column');

 const logs=inspectRuntimeLogs(dir,{now});
 const nodeOf=detail=>logs.hostErrors.find(e=>e.detail===detail)?.nodeId;
 assert.equal(nodeOf('growthRoom:cloud_unavailable'),'contacts.groups');
 assert.equal(nodeOf('browserUser:Error'),'browser.surface');
 assert.equal(nodeOf('moduleAction:Error'),'desktop.shell');
 assert.equal(nodeOf('onboard:Error'),'api.models');
 assert.equal(nodeOf('extensionSurface:Error'),'desktop.extensions');
 assert.equal(nodeOf('workspace:settings:TypeError'),'desktop.ipc');
 assert.equal(nodeOf('unknownBridgeMethod:Error'),'desktop.ipc');
 assert.equal(logs.hostErrors.find(e=>e.phase==='center-worker-exited')?.nodeId,'hub.desktop-host');
 assert.equal(logs.hostErrors.find(e=>e.phase==='renderer-gone')?.nodeId,'desktop.shell');
 assert.equal(logs.hostErrors.find(e=>e.phase==='handoff-chat-failed')?.nodeId,'eyra.chat-column');

 // Console journal errors: concrete IPC method & page attribution + secret scrubbing.
 const diag=diagnoseRuntimeHealth({
  profileDir:dir,
  now,
  builtAt:NaN,
  consoleErrors:[
   {kind:'ipc.error',page:'ipc',method:'growthRoom',level:'cloud_unavailable',line:0},
   {kind:'ipc.error',page:'ipc',method:'settings',level:'EACCES',line:0},
   {kind:'console.error',page:'hub',level:'api_key=SECRET_LEAK_999',line:42},
   {kind:'console.error',page:'browser',level:'error',line:10},
   {kind:'console.error',surface:'home',level:'error',message:'operations.mjs drag is not defined'},
  ],
 });
 assert.equal(diag.byNode['contacts.groups']?.count,2,'os-dock + consoleErrors growthRoom both route to contacts.groups');
 assert.equal(diag.byNode['browser.surface']?.count,2,'os-dock browserUser + browser page console error route to browser.surface');
 assert.equal(diag.byNode['hub.map']?.count,1,'hub page console error routes to hub.map');
 assert.equal(diag.byNode['operations.canvas']?.count,1,'home page error mentioning operations.mjs routes to operations.canvas');
 assert.equal(diag.byNode['desktop.ipc']?.count,3,'workspace:*, unknown method, and generic settings ipc.error stay on desktop.ipc');
 assert.doesNotMatch(JSON.stringify(diag),/SECRET_LEAK_999/,'consoleErrors alert message must be scrubbed');

 const hint=formatDoctorView(diag,{view:'summary'}).board_hint;
 assert.ok(hint.node_ids.includes('contacts.groups'),'board_hint must highlight real owning node contacts.groups');
 assert.ok(hint.node_ids.includes('browser.surface'),'board_hint must highlight real owning node browser.surface');
 assert.ok(hint.node_ids.includes('hub.map'),'board_hint must highlight real owning node hub.map');
});

async function conversationFixture(t){
 const {default:{recordDiagnostic,ipcDiagnostic}}=await import('../../核心/OS/Client/Desktop/host/center-revisions.cjs');
 const {default:{createErrorJournal}}=await import('../../核心/OS/Client/Desktop/host/cockpit-actions.cjs');
 const {default:profiles}=await import('../../核心/OS/Contracts/storage/profile.cjs');
 const dir=profile(t),config=path.join(dir,'Config','config.json');
 fs.mkdirSync(path.dirname(config));fs.writeFileSync(config,'{}');
 const profileDir=profiles.bind(config).root,journal=createErrorJournal();
 function fail(action,code='Error'){
  journal.recordIpcError('conversation',code,11,action);
  recordDiagnostic(config,'ipc-error',ipcDiagnostic('conversation',code,action),action);
 }
 return {profileDir,journal,fail};
}

test('共享会话桥接按登记操作分别核对磁盘和内存，旧记录保留在桌面桥接',async t=>{
 const {synthesizeHealPlan}=await import('./self-heal.mjs');
 const {profileDir,journal,fail}=await conversationFixture(t);
 const expected=[
  [undefined,'desktop.ipc'],['group_post','contacts.groups'],['session_create','contacts.session'],
  ['program_open','desktop.ipc'],['group_post','contacts.groups'],['draft_save','desktop.ipc'],
  ['contacts','contacts.drawer'],['contact_update','contacts.editor'],['session_usage','core.usage'],
 ];
 for(const [action] of expected)fail(action);
 const consoleErrors=journal.readAll();
 assert.deepEqual(consoleErrors.map(e=>e.action),expected.map(([a])=>a));
 // heal-plan reads the disk stream. Check the independent live reader
 // separately so its 16-alert summary cannot displace the oldest disk row.
 const doctor=diagnoseRuntimeHealth({profileDir,builtAt:0});
 const disk=doctor.logs.hostErrors;
 assert.equal(disk.length,expected.length-1);
 for(const [action,nodeId] of expected){
  const row=disk.find(h=>h.action===action);
  assert.equal(row?.detail,'conversation:Error');
  assert.equal(row.nodeId,nodeId,action);
  assert.equal(row.currentCount,action==='group_post'?2:1);
 }
 const live=diagnoseRuntimeHealth({consoleErrors}).topAlerts.filter(a=>a.source==='desktop_journal');
 assert.deepEqual(live.map(a=>a.nodeId),expected.map(([,id])=>id));
 assert.match(live[1].message,/conversation:group_post/);
 const graph={nodes:Object.fromEntries(expected.map(([,id])=>[id,{label:id}]))};
 const plan=synthesizeHealPlan({doctor,graph,workspace:'mismatch'});
 const original=plan.items.find(i=>i.channel==='os-dock.log'&&i.symptom.includes('未记录具体操作'));
 assert.equal(original?.nodeId,'desktop.ipc');
 assert.equal(original.priority,'P0');
 assert.equal(plan.items.find(i=>i.symptom.includes('操作 group_post'))?.nodeId,'contacts.groups');
 assert.equal(plan.handoff.recovered.length,0);
});

test('共享会话不记录任意参数，不从相似的名称、错误码或取消记录推断业务入口',async t=>{
 const {profileDir,journal,fail}=await conversationFixture(t);
 for(const value of ['group_post:PRIVATE','group_new','__proto__','constructor',['contacts'],{action:'contacts'},null])fail(value);
 fail('draft_save','Error:group_post');
 fail('group_post','AbortError');
 fail('session_create','cloud_cancelled');
 assert.ok(journal.readAll().every(e=>!Object.hasOwn(e,'action')));
 const logs=inspectRuntimeLogs(profileDir);
 assert.equal(logs.hostErrors.length,4);
 assert.ok(logs.hostErrors.every(e=>e.nodeId==='desktop.ipc'&&!Object.hasOwn(e,'action')));
 assert.equal(logs.hostErrors.filter(e=>e.benignCancel).length,2);
 const folder=path.join(profileDir,'center','diagnostics');
 const raw=fs.readFileSync(path.join(folder,fs.readdirSync(folder)[0],'os-dock.log'),'utf8');
 assert.doesNotMatch(raw,/PRIVATE|"action"|draft_save/);
 for(const detail of ['Error:group_post','Error:group_post:PRIVATE','Error:group_new','Error:constructor','TypeError:contacts','AbortError']){
  assert.equal(attributeErrorNode('ipc-error conversation:'+detail).nodeId,'desktop.ipc');
 }
 const consoleErrors=[{kind:'ipc.error',method:'conversation',level:'Error',action:'group_post:PRIVATE'},
  {kind:'ipc.error',method:'conversation',level:'TypeError',action:'contacts'}];
 const alerts=diagnoseRuntimeHealth({consoleErrors}).topAlerts.filter(a=>a.source==='desktop_journal');
 assert.deepEqual(alerts.map(a=>a.nodeId),['desktop.ipc','desktop.ipc']);
 assert.doesNotMatch(JSON.stringify(alerts),/PRIVATE/);
 assert.equal(attributeErrorNode('ipc-error conversationOpen:Error').nodeId,'contacts.drawer');
});

function writeUsageLedger(dir,rows){
 const taskDir=path.join(storagePaths.root(dir,'tasks'),'os-tasks','sess-doctor');
 fs.mkdirSync(taskDir,{recursive:true});
 fs.writeFileSync(path.join(taskDir,'usage.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
}

function writeHostTelemetry(dir,payload){
 const centerDir=path.join(dir,'center');
 fs.mkdirSync(centerDir,{recursive:true});
 fs.writeFileSync(path.join(centerDir,'telemetry.json'),JSON.stringify(payload));
}

test('diagnoseRuntimeHealth fuses fresh Core request outages and host resource anomalies with inferred correlation isolation and strict privacy',t=>{
 const dir=profile(t);
 const now=Date.parse('2026-12-26T12:00:00Z');
 const iso=offset=>new Date(now-offset).toISOString();

 writeHostTelemetry(dir,{
  schema:'aieyra.center-telemetry/1',
  observedAt:iso(10_000),
  host:{
   observedAt:iso(10_000),
   hardware:{
    cpu:{utilizationPercent:95,logicalCores:8},
    memory:{totalBytes:16*1024**3,freeBytes:2*1024**3,usedPercent:87.5},
    disk:{totalBytes:100*1024**3,availableBytes:512*1024**2,usedPercent:99.5},
   },
   network:{externalInterfaces:0,ipv4Up:false,ipv6Up:false,loopbackUp:true},
   processCount:4,
   totalResidentBytes:512*1024**2,
   anomalies:[
    {code:'disk_critical',category:'storage',severity:'critical',nodeId:'../evil',detail:'C:\\Users\\alice\\secret.db sk-poison999999'},
   ],
  },
 });

 writeUsageLedger(dir,[
  {prompt:'TOP_SECRET_PROMPT_1',usage:{at:iso(5000),kind:'model',outcome:'failed',error_category:'temporary_network',http_status:503,attempt:1,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:5400,timing:{first_byte_ms:5200}}},
  {prompt:'TOP_SECRET_PROMPT_2',usage:{at:iso(4000),kind:'model',outcome:'stream_error',error_category:'connection_reset',attempt:1,partial_output:true,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:6100,timing:{first_byte_ms:5600}}},
  {prompt:'TOP_SECRET_PROMPT_3',usage:{at:iso(3000),kind:'model',outcome:'failed',error_category:'temporary_network',http_status:503,attempt:2,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:5900,timing:{first_byte_ms:5500}}},
 ]);

 const diag=diagnoseRuntimeHealth({profileDir:dir,now});
 assert.equal(diag.severity,'critical');
 assert.ok(diag.byNode['core.storage']?.count>=1,'disk_critical must attribute to core.storage');
 assert.ok(diag.byNode['core.provider']?.count>=3,'active request outage + offline network must attribute to core.provider');
 assert.ok(diag.byNode['hub.desktop-host']?.count>=1,'cpu_high must attribute to hub.desktop-host');
 assert.equal(diag.byNode['../evil'],undefined,'untrusted disk nodeId must never enter byNode');

 const hostAlert=diag.topAlerts.find(a=>a.source==='center/telemetry.json'&&a.nodeId==='core.storage');
 const reqAlert=diag.topAlerts.find(a=>a.source==='usage.jsonl'&&a.nodeId==='core.provider');
 assert.equal(hostAlert?.severity,'critical');
 assert.equal(reqAlert?.severity,'critical');
 assert.equal(reqAlert?.count,3);

 // 2 critical incidents (1 disk_critical + 1 ongoing request outage); warnings = 2 (network_offline + cpu_high).
 // Inferred correlations must NOT increment measured incidents or warnings!
 assert.equal(diag.incidents,2);
 assert.equal(diag.warnings,2);
 assert.ok(diag.telemetry?.correlations?.length>=2,'cross-signal inferred correlations must be preserved');
 for(const c of diag.telemetry.correlations){
  assert.equal(c.inferred,true);
  assert.equal(c.basis,'cross_signal');
 }
 assert.equal(diag.telemetry.requests.usage.reported_input,null,'all-unknown usage must keep reported_input=null, never 0');
 assert.equal(diag.telemetry.requests.usage.unknown_count,3);

 const summaryView=formatDoctorView(diag,{view:'summary'});
 assert.ok(Buffer.byteLength(JSON.stringify(summaryView),'utf8')<=3800,'doctor summary view must remain <= 3800 bytes');
 assert.equal(summaryView.counts.telemetry_request_failures,3);
 assert.equal(summaryView.counts.telemetry_host_anomalies,3);
 assert.ok(summaryView.counts.telemetry_correlations>=2);
 assert.ok(summaryView.board_hint.node_ids.includes('core.storage'));
 assert.ok(summaryView.board_hint.node_ids.includes('core.provider'));

 const alertsView=formatDoctorView(diag,{view:'alerts'});
 assert.equal(alertsView.telemetry?.requests?.freshness,'fresh');
 assert.equal(alertsView.telemetry?.host?.freshness,'fresh');
 assert.ok(alertsView.telemetry?.correlations?.every(c=>c.inferred===true));

 const serialized=JSON.stringify({diag,summaryView,alertsView});
 for(const secret of ['TOP_SECRET_PROMPT','sk-poison999999','Users\\alice','../evil']){
  assert.ok(!serialized.includes(secret),`doctor telemetry leaked private text: ${secret}`);
 }
});

test('diagnoseRuntimeHealth separates degraded, recovered, cancelled, stale, future-dated and empty telemetry without false alarms',t=>{
 const now=Date.parse('2026-12-26T12:00:00Z');
 const iso=offset=>new Date(now-offset).toISOString();

 // 1) Isolated 1 failure + warning host anomaly -> degraded (not critical)
 const degradedDir=profile(t);
 writeHostTelemetry(degradedDir,{
  schema:'aieyra.center-telemetry/1',
  observedAt:iso(5000),
  host:{
   observedAt:iso(5000),
   hardware:{
    cpu:{utilizationPercent:22,logicalCores:8},
    memory:{totalBytes:16*1024**3,freeBytes:8*1024**3,usedPercent:50},
    disk:{totalBytes:100*1024**3,availableBytes:8*1024**3,usedPercent:92},
   },
   network:{externalInterfaces:1,ipv4Up:true,ipv6Up:false,loopbackUp:true},
   processCount:3,
   totalResidentBytes:300*1024**2,
   anomalies:[{code:'disk_low',category:'storage',severity:'warning',nodeId:'core.storage'}],
  },
 });
 writeUsageLedger(degradedDir,[
  {usage:{at:iso(2000),kind:'model',outcome:'failed',error_category:'http_503',http_status:503,attempt:1,usage_status:'unknown',duration_ms:200}},
 ]);
 const deg=diagnoseRuntimeHealth({profileDir:degradedDir,now});
 assert.equal(deg.severity,'degraded');
 assert.equal(deg.incidents,0);
 assert.equal(deg.warnings,2,'1 isolated request failure warning + 1 disk_low warning');

 // 2) Recovered request ledger (2 failures followed by 3 trailing successes) + healthy host -> healthy!
 const recDir=profile(t);
 writeUsageLedger(recDir,[
  {usage:{at:iso(6000),kind:'model',outcome:'failed',error_category:'http_503',http_status:503,attempt:1,usage_status:'unknown',duration_ms:100}},
  {usage:{at:iso(5000),kind:'model',outcome:'stream_error',error_category:'unexpected_eof',attempt:1,usage_status:'unknown',duration_ms:120}},
  {usage:{at:iso(4000),kind:'model',outcome:'succeeded',attempt:1,usage_status:'reported',usage_reported:true,input_tokens:200,output_tokens:40,duration_ms:500,timing:{first_byte_ms:120}}},
  {usage:{at:iso(3000),kind:'model',outcome:'succeeded',attempt:1,usage_status:'reported',usage_reported:true,input_tokens:210,output_tokens:45,duration_ms:520,timing:{first_byte_ms:110}}},
  {usage:{at:iso(2000),kind:'model',outcome:'succeeded',attempt:1,usage_status:'reported',usage_reported:true,input_tokens:220,output_tokens:50,duration_ms:510,timing:{first_byte_ms:105}}},
 ]);
 const rec=diagnoseRuntimeHealth({profileDir:recDir,now});
 assert.equal(rec.severity,'healthy','recovered request stream with 3 trailing successes must not stay critical or degraded');
 assert.equal(rec.incidents,0);
 assert.equal(rec.warnings,0);
 assert.ok(rec.topAlerts.some(a=>a.source==='usage.jsonl'&&a.severity==='advisory'),'recovered history should stay advisory');

 // 3) User cancellations only -> healthy (not fault)
 const cancelDir=profile(t);
 writeUsageLedger(cancelDir,[
  {usage:{at:iso(3000),kind:'model',outcome:'cancelled',error_category:'canceled',attempt:1,usage_status:'unknown',duration_ms:80}},
  {usage:{at:iso(2000),kind:'model',outcome:'cancelled',error_category:'canceled',attempt:1,usage_status:'unknown',duration_ms:90}},
 ]);
 const can=diagnoseRuntimeHealth({profileDir:cancelDir,now});
 assert.equal(can.severity,'healthy');
 assert.equal(can.incidents,0);
 assert.equal(can.warnings,0);

 // 4) Stale + future-dated telemetry -> NEVER escalate and NEVER claim pass/fresh
 const staleFutureDir=profile(t);
 writeHostTelemetry(staleFutureDir,{
  schema:'aieyra.center-telemetry/1',
  observedAt:new Date(now+180_000).toISOString(),
  host:{
   observedAt:new Date(now+180_000).toISOString(),
   hardware:{disk:{totalBytes:100*1024**3,availableBytes:100*1024**2,usedPercent:99.9}},
   network:{externalInterfaces:0,loopbackUp:false},
  },
 });
 writeUsageLedger(staleFutureDir,[
  {usage:{at:new Date(now-48*3600*1000).toISOString(),kind:'model',outcome:'failed',error_category:'http_503',http_status:503,usage_status:'unknown',duration_ms:100}},
 ]);
 const sf=diagnoseRuntimeHealth({profileDir:staleFutureDir,now});
 assert.equal(sf.severity,'healthy','stale/future telemetry must never fabricate critical incidents');
 assert.equal(sf.incidents,0);
 assert.equal(sf.warnings,0);
 assert.equal(sf.telemetry.host.freshness,'unavailable');
 assert.equal(sf.telemetry.host.state,'unknown');
 assert.equal(sf.telemetry.requests.freshness,'stale');
 assert.equal(sf.telemetry.requests.state,'unknown');
 assert.deepEqual(sf.telemetry.correlations,[]);

 // 5) Empty profile -> healthy, zero telemetry alerts
 const emptyDir=profile(t);
 const emp=diagnoseRuntimeHealth({profileDir:emptyDir,now});
 assert.equal(emp.severity,'healthy');
 assert.equal(emp.incidents,0);
 assert.equal(emp.warnings,0);
 assert.equal(emp.telemetry.requests.freshness,'empty');
 assert.equal(emp.telemetry.host.freshness,'empty');
 assert.equal(emp.topAlerts.filter(a=>a.source==='usage.jsonl'||a.source==='center/telemetry.json').length,0);
});

test('benign ipc-error cancellations downgrade to advisory without triggering critical doctor or live alarms while real ipc-errors stay critical',t=>{
 const now=Date.parse('2026-12-26T16:30:00Z');
 const builtAt=Date.parse('2026-12-26T15:53:21Z');
 const iso=offset=>new Date(now-offset).toISOString();

 // 1) Benign cancellation only -> healthy, advisory alert, zero host-error live findings.
 const cancelDir=profile(t);
 const diagDir=path.join(cancelDir,'center','diagnostics','live');
 fs.mkdirSync(diagDir,{recursive:true});
 fs.writeFileSync(path.join(diagDir,'os-dock.log'),[
  {phase:'ipc-error',detail:'growthRoom:cloud_cancelled',time:iso(60_000)},
  {phase:'ipc-error',detail:'moduleAction:AbortError',time:iso(30_000)},
 ].map(r=>JSON.stringify(r)).join('\n')+'\n');

 const logs=inspectRuntimeLogs(cancelDir,{now,builtAt});
 assert.equal(logs.hostErrors.length,2);
 assert.ok(logs.hostErrors.every(h=>h.benignCancel===true));

 const diag=diagnoseRuntimeHealth({profileDir:cancelDir,now,builtAt});
 assert.equal(diag.severity,'healthy','benign cancellations must not escalate doctor severity');
 assert.equal(diag.incidents,0);
 assert.equal(diag.warnings,0);
 assert.equal(diag.topAlerts.filter(a=>a.source==='os-dock.log'&&a.severity==='advisory').length,2);
 assert.equal(diag.byNode['contacts.groups'],undefined,'benign cancel must not attribute an active node fault');

 const live=summarizeLiveRuntimeHealth(logs,{issues:[],stats:{errorIssues:0,warningIssues:0}});
 assert.equal(live.findings.filter(f=>f.code==='host-error').length,0);
 assert.equal(live.runtimeHealth.currentHostErrors,0);
 assert.equal(live.runtimeHealth.cancelledHostErrors,2);

 // 2) Mixed benign cancel + real IPC failure -> real failure stays critical in both doctor and live!
 const mixedDir=profile(t);
 const mixedDiag=path.join(mixedDir,'center','diagnostics','live');
 fs.mkdirSync(mixedDiag,{recursive:true});
 fs.writeFileSync(path.join(mixedDiag,'os-dock.log'),[
  {phase:'ipc-error',detail:'growthRoom:cloud_cancelled',time:iso(60_000)},
  {phase:'ipc-error',detail:'growthRoom:cloud_unavailable',time:iso(15_000)},
 ].map(r=>JSON.stringify(r)).join('\n')+'\n');

 const mixedLogs=inspectRuntimeLogs(mixedDir,{now,builtAt});
 const mixedDiagRes=diagnoseRuntimeHealth({profileDir:mixedDir,now,builtAt});
 assert.equal(mixedDiagRes.severity,'critical');
 assert.equal(mixedDiagRes.incidents,1);
 assert.equal(mixedDiagRes.byNode['contacts.groups']?.count,1);

 const mixedLive=summarizeLiveRuntimeHealth(mixedLogs,{issues:[],stats:{errorIssues:0,warningIssues:0}});
 assert.equal(mixedLive.findings.filter(f=>f.code==='host-error').length,1);
 assert.match(mixedLive.findings[0].label,/cloud_unavailable/);
 assert.equal(mixedLive.runtimeHealth.currentHostErrors,1);
 assert.equal(mixedLive.runtimeHealth.cancelledHostErrors,1);
});

test('inspectRuntimeLogs and diagnoseRuntimeHealth distinguish pre-build vs current-build host and system notices',t=>{
 const dir=profile(t);
 const reportsDir=path.join(dir,'Logs','reports','os');
 const diagDir=path.join(dir,'center','diagnostics','live');
 fs.mkdirSync(reportsDir,{recursive:true});
 fs.mkdirSync(diagDir,{recursive:true});
 const builtAt=Date.parse('2026-12-26T15:53:21Z');
 const now=Date.parse('2026-12-26T16:10:00Z');
 fs.writeFileSync(path.join(reportsDir,'pre.json'),JSON.stringify({
  id:'pre',kind:'system',title:'浏览器操作失败',error_category:'package',read:false,dismissed:false,at:'2026-12-26T15:30:20Z',
 }));
 fs.writeFileSync(path.join(diagDir,'os-dock.log'),[
  {phase:'ipc-error',detail:'browserUser:Error',time:'2026-12-26T15:30:58Z'},
  {phase:'ipc-error',detail:'moduleAction:Error',time:'2026-12-26T16:05:00Z'},
 ].map(r=>JSON.stringify(r)).join('\n')+'\n');
 const diag=diagnoseRuntimeHealth({profileDir:dir,now,builtAt});
 assert.equal(diag.logs.systemClusters[0].priorCount,1);
 assert.equal(diag.logs.systemClusters[0].currentCount,0);
 const sysAlert=diag.topAlerts.find(a=>a.source==='Logs/reports/os');
 assert.equal(sysAlert.severity,'critical','open pre-build system notice stays visible until user dismisses');
 assert.match(sysAlert.message,/早于当前构建/);
 assert.equal(diag.priorHostErrors,1);
 assert.equal(diag.topAlerts.filter(a=>a.source==='os-dock.log'&&a.severity==='critical').length,1);
 assert.equal(diag.topAlerts.filter(a=>a.source==='os-dock.log'&&a.severity==='advisory').length,1);
});
