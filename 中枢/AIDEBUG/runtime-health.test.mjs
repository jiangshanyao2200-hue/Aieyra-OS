import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
 analyzeBlindSpots,
 attributeErrorNode,
 buildBoardHint,
 diagnoseRuntimeHealth,
 formatDoctorView,
 inspectConfigHealth,
 inspectRuntimeLogs,
 inspectPromptResources,
 scrubText,
} from './runtime-health.mjs';
import {queryArguments} from './cockpit-query.mjs';
import {queryGraph} from './cockpit-worker.mjs';
import partners from '../../核心/OS/Contracts/program-partners.cjs';

test('scrubText masks standalone key prefixes across case and token endings',()=>{
 for(const sample of ['SK-DEMO0001','sK-DEMO0002','sk-DEMO000-','sk-DEMO0001--']){
  assert.equal(scrubText('失败 '+sample+'。重试'),'失败 [密钥已隐藏]。重试');
 }
 assert.equal(scrubText('mask-DEMO0001 sk-short'),'mask-DEMO0001 sk-short');
});

test('scrubText redacts secrets, paths, URLs and summarizes HTML error pages',()=>{
 const raw=[
  'Bearer eyJhbGciOiJIUzI1NiJ9.secret.token',
  'key=sk-proj_1234567890abcdef',
  'https://user:pass@api.example.com/v1/chat',
  'C:\\Users\\alice\\AppData\\Local\\secret.json',
  '-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA\n-----END RSA PRIVATE KEY-----',
 ].join(' ');
 const clean=scrubText(raw,300);
 for(const leaked of ['eyJhbGci','sk-proj_1234567890','user:pass','api.example.com','C:\\Users\\alice','MIIEowIBAAKCAQEA']){
  assert.ok(!clean.includes(leaked),`敏感片段未脱敏: ${leaked}`);
 }
 assert.match(clean,/Bearer \[已隐藏\]/);
 assert.match(clean,/\[密钥已隐藏\]/);
 assert.match(clean,/\[路径已隐藏\]/);
 assert.match(clean,/\[私钥已隐藏\]/);

 const html='HTTP 512 <!DOCTYPE html><html><head><title>512 Origin Error</title></head><body>secret</body></html>';
 assert.equal(scrubText(html),'HTTP 512（512 Origin Error）');
});

test('attributeErrorNode routes runtime errors to their owning topology nodes',()=>{
 for(const text of ['账号服务暂时不可用（403）','账号服务拒绝访问（403）','请重新登录 Aieyra Token']){
  assert.equal(attributeErrorNode(text,'model').nodeId,'topbar.account');
 }
 for(const text of ['模型列表获取失败：HTTP 401','模型服务拒绝访问（403）','模型服务验证失败（401）']){
  assert.equal(attributeErrorNode(text).nodeId,'api.models');
 }
 assert.equal(attributeErrorNode('GPT-6.3 Astra: reasoning_effort 参数不受支持或超出范围').nodeId,'api.models');
 assert.equal(attributeErrorNode('Responses 输出项身份发生变化').nodeId,'core.codec');
 assert.equal(attributeErrorNode('context canceled · 压缩已取消 · SUMMARY_FAILED').nodeId,'core.compact');
 assert.equal(attributeErrorNode('context budget exhausted; hand off a smaller task').nodeId,'core.compact');
 assert.equal(attributeErrorNode('浏览器启动失败 browser.host').nodeId,'browser.surface');
 assert.equal(attributeErrorNode('ipc-error workspace:settings:TypeError').nodeId,'desktop.ipc');
 assert.equal(attributeErrorNode('重复序号内容冲突 补丁第 351 行').nodeId,'core.storage');
 assert.equal(attributeErrorNode('保存个人设置失败 version_conflict').nodeId,'settings.main');
 assert.equal(attributeErrorNode('设置首帧准备超时','connection').nodeId,'settings.main');
 assert.equal(attributeErrorNode('设置页面准备超时').nodeId,'settings.main');
});

test('inspectRuntimeLogs aggregates unread reports, failure dumps, revisions, host logs and hygiene leaks',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-health-logs-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));

 const reportsDir=path.join(tmp,'Logs','reports','os');
 const docsDir=path.join(reportsDir,'documents');
 const failuresDir=path.join(reportsDir,'failures');
 const revDir=path.join(tmp,'center','revisions','p1');
 const diagDir=path.join(tmp,'center','diagnostics','p1');
 const matrixApiDir=path.join(tmp,'Runtime','matrix-api');
 const osLockDir=path.join(tmp,'Runtime','os');
 const settingsObsDir=path.join(tmp,'Runtime','settings-observed');
 for(const d of [docsDir,failuresDir,revDir,diagDir,matrixApiDir,osLockDir,settingsObsDir]){
  fs.mkdirSync(d,{recursive:true});
 }

 // Active unread system error with markdown header + leaked secret in doc
 fs.writeFileSync(path.join(reportsDir,'err-1.json'),JSON.stringify({
  id:'err-1',kind:'system',title:'需要留意',error_category:'other',read:false,dismissed:false,at:'2026-12-14T18:10:00Z',
 }));
 fs.writeFileSync(path.join(docsDir,'err-1.md'),'###\nGPT-6.3 Astra: reasoning_effort 参数不受支持 sk-topsecret123456\n详细堆栈');

 // Dismissed error must not be counted as active
 fs.writeFileSync(path.join(reportsDir,'err-2.json'),JSON.stringify({
  id:'err-2',kind:'system',title:'旧错误',error_category:'model',read:true,dismissed:true,at:'2026-12-14T12:00:00Z',
 }));

 // Failure dumps: generic context canceled enriched by activity SUMMARY_FAILED + HTML 512
 fs.writeFileSync(path.join(failuresDir,'f1.json'),JSON.stringify({
  error:'context canceled',
  activity:{items:[{detail:'压缩已取消 · SUMMARY_FAILED'}]},
 }));
 fs.writeFileSync(path.join(failuresDir,'f2.json'),JSON.stringify({
  error:'HTTP 512 <!DOCTYPE html><html><title>Bad Gateway</title></html>',
 }));

 // Center revision anomalies: 1 failed + 1 stale prepared + 1 committed
 const now=Date.now();
 fs.writeFileSync(path.join(revDir,'config.json'),JSON.stringify([
  {source:'config',state:'committed',at:new Date(now-60000).toISOString()},
  {source:'config',state:'failed',at:new Date(now-30000).toISOString(),reason:'lock_failed'},
  {source:'config',state:'prepared',at:new Date(now-600000).toISOString(),reason:'power_loss'},
 ]));

 // Desktop host os-dock.log
 fs.writeFileSync(path.join(diagDir,'os-dock.log'),[
  JSON.stringify({phase:'window-created',detail:'',time:new Date(now-10000).toISOString()}),
  JSON.stringify({phase:'ipc-error',detail:'workspace:settings:TypeError',time:new Date(now-5000).toISOString()}),
 ].join('\n')+'\n');

 // Runtime hygiene accumulation
 for(let i=0;i<6;i++)fs.writeFileSync(path.join(matrixApiDir,`ep-${i}.json`),'{}');
 for(let i=0;i<41;i++)fs.writeFileSync(path.join(osLockDir,`s-${i}.lock`),'');
 for(let i=0;i<21;i++)fs.writeFileSync(path.join(settingsObsDir,`profile-${i}.json`),'{}');

 const res=inspectRuntimeLogs(tmp,{now});
 assert.equal(res.activeSystemErrors,1);
 assert.equal(res.unreadSystemErrors,1);
 assert.equal(res.dismissedSystemErrors,1);
 assert.equal(res.systemClusters[0].nodeId,'api.models');
 assert.ok(!res.systemClusters[0].headline.includes('sk-topsecret'));
 assert.ok(!res.systemClusters[0].headline.startsWith('###'));

 assert.equal(res.totalFailureDumps,2);
 assert.equal(res.recentFailureDumps,2);
 const compactDump=res.failureClusters.find(c=>c.nodeId==='core.compact');
 assert.ok(compactDump,'context canceled + SUMMARY_FAILED 应归因至 core.compact');
 assert.match(compactDump.headline,/SUMMARY_FAILED/);

 assert.equal(res.revisionIssues.length,2);
 assert.equal(res.hostErrorCount,1);
 assert.equal(res.hostErrors[0].nodeId,'desktop.ipc');
 assert.equal(res.hygiene.staleMatrixApiWarning,true);
 assert.equal(res.hygiene.staleLockWarning,true);
 assert.equal(res.hygiene.staleSettingsObservedWarning,true);
});

test('inspectConfigHealth catches broken refs, disabled connections, protocol mismatch and media thinking params without leaking secrets',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-health-cfg-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 fs.mkdirSync(path.join(tmp,'Config'),{recursive:true});
 fs.writeFileSync(path.join(tmp,'.aieyra-userdata.json'),JSON.stringify({state:'ready',config:'Config/config.json'}));
 fs.writeFileSync(path.join(tmp,'Config','config.json'),JSON.stringify({
  provider_connections:[
   {id:'deepseek',preset:'deepseek',enabled:true,api_key:'sk-secret-deepseek-999999'},
   {id:'conn-off',enabled:false,api_key:'sk-secret-disabled-888888'},
  ],
  user_connections:{
   custom1:{id:'custom1',enabled:true,api_key:'sk-secret-custom-777777'},
  },
  api_profiles:[
   {id:'ds-bad',connection_id:'deepseek',kind:'chat',model:'deepseek-chat',api_protocol:'responses',enabled:true},
   {id:'orphan-1',connection_id:'missing-conn',kind:'chat',model:'gpt-6.3',api_protocol:'responses',enabled:true},
   {id:'on-disabled',connection_id:'conn-off',kind:'chat',model:'gpt-6.2',api_protocol:'chat_completions',enabled:true},
   {id:'img-dirty',connection_id:'custom1',kind:'image',model:'img-1',parameters:{thinking_type:'enabled',reasoning_effort:'low'},enabled:true},
   {id:'img-explicit',connection_id:'custom1',kind:'image',model:'image',enabled:true,media_parameters:{image:{values:{thinking_type:'enabled'}}}},
   {id:'ds-ok',connection_id:'deepseek',base_url:'https://api.deepseek.com',adapter:'deepseek',api_protocol:'responses',kind:'chat',model:'deepseek-flash',enabled:true},
   {id:'no-kind',connection_id:'custom1',model:'gpt-5',enabled:true},
  ],
  active_profile:'missing-role-model',
 }));

 const cfg=inspectConfigHealth(tmp);
 assert.equal(cfg.available,true);
 assert.equal(cfg.stats.errorIssues,2);
 assert.equal(cfg.stats.warningIssues,3);
 assert.equal(cfg.stats.advisoryIssues,2);
 assert(!cfg.issues.some(i=>i.target==='ds-ok'));
 assert.equal(cfg.issues.find(i=>i.code==='media_model_with_thinking_params').severity,'advisory');
 assert.equal(cfg.issues.find(i=>i.code==='media_thinking_in_values').severity,'warning');
 const codes=new Set(cfg.issues.map(i=>i.code));
 for(const expected of [
  'unsupported_provider_protocol',
  'orphan_profile_connection',
  'disabled_connection_active_model',
  'media_model_with_thinking_params',
  'profile_missing_kind',
  'broken_role_reference',
 ]){
  assert.ok(codes.has(expected),`缺少配置问题码: ${expected}`);
 }
 assert.ok(!JSON.stringify(cfg).includes('sk-secret-'),'配置体检输出不得泄露任何 API 密钥');
});

test('analyzeBlindSpots and diagnoseRuntimeHealth classify mature zero-check nodes and live incidents',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-health-diag-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));

 const graph={
  nodes:{
   'core.provider':{id:'core.provider',label:'请求响应',checks:[],source:{file:'核心/OS/Core/provider.go',line:1}},
   'core.chat':{id:'core.chat',label:'对话执行',checks:['eyra.send'],source:{file:'核心/OS/Core/chat.go',line:1}},
   'settings.main':{id:'settings.main',label:'设置页',checks:[],source:{file:'核心/OS/Client/Desktop/ui/settings.mjs',line:1}},
   'hub.map':{id:'hub.map',label:'中枢主板',checks:[],source:{file:'中枢/AIDEBUG/map.mjs',line:1}},
  },
 };

 const spots=analyzeBlindSpots(graph);
 assert.equal(spots.matureZeroCheckCount,2);
 assert.equal(spots.devZeroCheckCount,1);
 assert.deepEqual(spots.matureZeroCheck.map(n=>n.id).sort(),['core.provider','settings.main']);

 // Clean profile -> healthy (blind spots are advisory, not critical)
 const clean=diagnoseRuntimeHealth({profileDir:tmp,graph});
 assert.equal(clean.severity,'healthy');
 assert.equal(clean.incidents,0);
 assert.match(clean.topAlerts[0].message,/core\.provider/);

 // Unread Core RPC error + Desktop IPC error -> critical
 const liveErr=diagnoseRuntimeHealth({
  profileDir:tmp,
  graph,
  consoleErrors:[{kind:'ipc.error',page:'ipc',method:'settings',level:'EACCES',line:0}],
  coreErrors:[{read:false,title:'需要留意',text:'GPT-6.3 Astra: reasoning_effort 参数不受支持',category:'other'}],
 });
 assert.equal(liveErr.severity,'critical');
 assert.equal(liveErr.incidents,2);
 assert.equal(liveErr.byNode['desktop.ipc'].count,1);
 assert.equal(liveErr.byNode['api.models'].count,1);
 assert.match(liveErr.summary,/在线未读系统报错 1 条/);
});

test('formatDoctorView enforces <= 4KB summary cap, tool_ok/severity split, build_gap, board_hint and safe source_preview',()=>{
 const noisy={
  schema:'aieyra.hub.runtime-health/1',
  observedAt:'2026-12-15T00:00:00Z',
  severity:'critical',
  incidents:12,
  warnings:9,
  summary:'活跃系统报错 12 条（未读 12）· 配置异常 9 项',
  byNode:{'api.models':{count:12,sources:['system_report']},'core.storage':{count:2,sources:['runtime_hygiene']}},
  topAlerts:Array.from({length:40},(_,i)=>({
   severity:i<10?'critical':'warning',
   source:'Logs/reports/os',
   nodeId:i%2===0?'api.models':'core.codec',
   count:i+1,
   message:`超长告警信息 #${i} `.repeat(10),
  })),
  logs:{activeSystemErrors:12,unreadSystemErrors:12,recentFailureDumps:3,hostErrorCount:0,revisionIssues:[],hostErrors:[],hygiene:{matrixApiFiles:21,staleMatrixApiWarning:true,osLockFiles:165,staleLockWarning:true,settingsObservedFiles:302,staleSettingsObservedWarning:true}},
  config:{available:true,stats:{errorIssues:0,warningIssues:6,advisoryIssues:5},issues:[]},
  blindSpots:{totalNodes:98,totalZeroCheck:25,matureZeroCheckCount:22,devZeroCheckCount:3,matureZeroCheck:Array.from({length:22},(_,i)=>({id:`core.n${i}`,label:`节点${i}`,zone:'runtime.core',file:'x.go',line:1})),zones:[]},
 };
 const gap={online_build:'89050f794a',disk_build:'10e5ce84bb6d',aligned:false,degraded_capabilities:['console_errors.all']};
 const summary=formatDoctorView(noisy,{view:'summary',buildGap:gap});
 assert.equal(summary.schema,'aieyra.center.doctor/1');
 assert.equal(summary.tool_ok,true);
 assert.equal(summary.severity,'critical');
 assert.deepEqual(summary.build_gap,gap);
 assert.equal(summary.counts.hygiene_warnings,3);
 assert.ok(Buffer.byteLength(JSON.stringify(summary),'utf8')<=4096,'summary view must stay <= 4096 bytes');
 assert.equal(summary.board_hint.schema,'aieyra.hub.board-hint/1');
 assert.ok(summary.board_hint.node_ids.includes('api.models'));
 assert.equal(buildBoardHint({severity:'healthy',topAlerts:[]}).action,'reset');

 // Path traversal protection & valid indexed source preview
 assert.throws(()=>queryArguments({action:'source_preview',path:'../secret.txt'}),/路径穿越/);
 assert.throws(()=>queryArguments({action:'source_preview',path:'C:/Windows/win.ini'}),/路径穿越/);
 const preview=queryGraph({action:'source_preview',path:'中枢/AIDEBUG/hub.mjs',line:1},{});
 assert.equal(preview.schema,'aieyra.center.source-preview/1');
 assert.ok(preview.preview.includes('1: '));
 assert.ok(preview.preview.length<=8192);

 // Shared partner contract
 assert.deepEqual([...partners.ownedPrograms('hub')],['center','center_lab']);
 assert.deepEqual([...partners.ownedPrograms('center')],['center','center_lab']);
 assert.deepEqual([...partners.ownedPrograms('workspace')],['workspace','executor']);
 assert.equal(partners.isPartnerOwner('center','center_lab'),true);
 assert.equal(partners.isPartnerOwner('center','executor'),false);
});

test('prompt resources check sections and role bindings without exposing user overrides',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'prompt-audit-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const write=(file,body)=>{const target=path.join(root,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,body);};
 const file='Program/center.txt',ref='Agent/program/prompts/center.txt',entry={path:ref,legacy_sha256:'a'.repeat(64)};
 write('Config/提示词索引.json',JSON.stringify({resources:[{...entry,file},{...entry,file:file+'#职责'}]}));
 write('Agent/program/catalog.json',JSON.stringify([{id:'center',name:'Nova',tools:['center_doctor'],prompt:file}]));
 write(ref,'Nova\n## 职责\ncenter_doctor');
 write('Overrides/Prompt/'+file,'');
 assert.deepEqual(inspectPromptResources(root,root),{entries:2,files:1,fragments:1,roles:1,overrides:2,issues:[]});
 write('Overrides/Prompt/'+file,'my private words');
 const diagnosis=inspectPromptResources(root,root);
 assert.equal(diagnosis.issues.length,1);
 assert(!JSON.stringify(diagnosis).includes('private'));
 write(ref,'Nova\n## 职责\ncenter_unavailable');
 assert(inspectPromptResources(root,root).issues.some(v=>v.reason.includes('工具')));
});
test('diagnoseRuntimeHealth splits pre-build and post-build host error counts within the same detail cluster',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-health-split-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const diagDir=path.join(tmp,'center','diagnostics','p1');
 fs.mkdirSync(diagDir,{recursive:true});
 const now=Date.now();
 const builtAt=new Date(now-60000).toISOString();
 fs.writeFileSync(path.join(tmp,'Aieyra OS.exe.build.json'),JSON.stringify({build:{built_at:builtAt}}));
 fs.writeFileSync(path.join(diagDir,'os-dock.log'),[
  JSON.stringify({phase:'ipc-error',detail:'growthRoom:cloud_unavailable',time:new Date(now-180000).toISOString()}),
  JSON.stringify({phase:'ipc-error',detail:'growthRoom:cloud_unavailable',time:new Date(now-120000).toISOString()}),
  JSON.stringify({phase:'ipc-error',detail:'growthRoom:cloud_unavailable',time:new Date(now-10000).toISOString()}),
 ].join('\n')+'\n');
 const diag=diagnoseRuntimeHealth({profileDir:tmp,projectRoot:tmp});
 assert.equal(diag.priorHostErrors,2);
 assert.equal(diag.logs.hostErrorCount-diag.priorHostErrors,1);
 assert.equal(diag.incidents,1+diag.prompts.issues.length);
 assert.equal(diag.byNode['contacts.groups'].count,1);
 assert.equal(diag.byNode['desktop.ipc'],undefined);
 const crit=diag.topAlerts.find(a=>a.severity==='critical'&&a.source==='os-dock.log');
 const adv=diag.topAlerts.find(a=>a.severity==='advisory'&&a.source==='os-dock.log');
 assert.equal(crit?.count,1);
 assert.equal(adv?.count,2);
});
test('layout, operations, model and package errors are explained separately',async()=>{
 const {classifyNotice}=await import('../../核心/OS/Client/Desktop/ui/runtime-immune.mjs');
 for(const [text,word] of [['ResizeObserver loop completed with undelivered notifications.','布局'],
  ['ReferenceError: drag is not defined (operations.mjs:258)','运营'],
  ['official package is not in this host’s trusted catalog: aieyra.browser@1.1.56','浏览器'],
  ['GPT-6.3 Astra: reasoning_effort 参数不受支持或超出范围','思考强度']]){
  const notice=classifyNotice({text});
  assert(notice.headline.includes(word),notice.headline);assert.equal(notice.severity,'error');
 }
});

test('diagnoseRuntimeHealth classifies explicit cancelled context-canceled dumps as advisory while keeping real failures as warning',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-health-cancel-dump-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const failDir=path.join(tmp,'Logs','reports','os','failures');
 fs.mkdirSync(failDir,{recursive:true});
 fs.writeFileSync(path.join(failDir,'failure-cancelled-1.json'),JSON.stringify({
  state:'cancelled',
  error:'context canceled',
  activity:{items:[]},
 }));
 const onlyCancel=diagnoseRuntimeHealth({profileDir:tmp});
 assert.equal(onlyCancel.logs.recentFailureDumps,0);
 assert.equal(onlyCancel.logs.cancelledFailureDumps,1);
 assert.equal(onlyCancel.cancelledFailureDumps,1);
 assert.equal(onlyCancel.warnings,0);
 assert.ok(onlyCancel.topAlerts.some(a=>a.severity==='advisory'&&a.source==='Logs/reports/os/failures'&&a.message.includes('主动取消')));

 // A non-cancelled context canceled dump must STILL raise a warning!
 fs.writeFileSync(path.join(failDir,'failure-real-2.json'),JSON.stringify({
  state:'failed',
  error:'context canceled',
  activity:{items:[]},
 }));
 const withReal=diagnoseRuntimeHealth({profileDir:tmp});
 assert.equal(withReal.logs.recentFailureDumps,1);
 assert.equal(withReal.logs.cancelledFailureDumps,1);
 assert.equal(withReal.warnings,1);
 assert.ok(withReal.topAlerts.some(a=>a.severity==='warning'&&a.source==='Logs/reports/os/failures'));
});

test('diagnoseRuntimeHealth deduplicates redacted Core unread errors against disk notices using Core canonical categories',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-health-core-dedup-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const reportsDir=path.join(tmp,'Logs','reports','os');
 const docsDir=path.join(reportsDir,'documents');
 fs.mkdirSync(docsDir,{recursive:true});

 // 1) Legacy "other" notice whose body Core classifies as "connection" ("连接超时 timeout").
 fs.writeFileSync(path.join(reportsDir,'n1.json'),JSON.stringify({
  id:'n1',kind:'system',title:'需要留意',error_category:'other',read:false,dismissed:false,at:'2026-12-26T10:00:00Z',
 }));
 fs.writeFileSync(path.join(docsDir,'n1.md'),'连接超时 timeout');

 // 2) "connection" notice whose body contains "aborted" (Hub maps to topbar.account, Core keeps "connection").
 fs.writeFileSync(path.join(reportsDir,'n2.json'),JSON.stringify({
  id:'n2',kind:'system',title:'需要留意',error_category:'connection',read:false,dismissed:false,at:'2026-12-26T10:01:00Z',
 }));
 fs.writeFileSync(path.join(docsDir,'n2.md'),'request aborted while syncing');

 // Redacted Core rows (same shape as readSystemErrorPage): 2 matching unread "connection" rows -> zero double-count!
 const dedup=diagnoseRuntimeHealth({
  profileDir:tmp,
  coreErrors:[{category:'connection',read:false},{category:'connection',read:false}],
 });
 assert.equal(dedup.incidents,2,'matching redacted Core unread rows must not be double-counted');
 assert.equal(dedup.topAlerts.filter(a=>a.source==='core_rpc').length,0);

 // 3) An extra Core unread row beyond disk count (3 vs 2) must STILL surface as 1 core_rpc incident.
 const extra=diagnoseRuntimeHealth({
  profileDir:tmp,
  coreErrors:[{category:'connection',read:false},{category:'connection',read:false},{category:'connection',read:false}],
 });
 assert.equal(extra.incidents,3);
 assert.equal(extra.topAlerts.filter(a=>a.source==='core_rpc').length,1);
});

test('共创群 HTTP 故障只提取当次有效的操作、状态码与时间',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-room-review-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const diagDir=path.join(tmp,'center','diagnostics','p1');
 fs.mkdirSync(diagDir,{recursive:true});
 const now=Date.now(),builtAt=now-60000;
 const row=(suffix,delta)=>JSON.stringify({phase:'ipc-error',detail:'growthRoom:cloud_http'+suffix,time:new Date(now+delta).toISOString()});
 fs.writeFileSync(path.join(diagDir,'os-dock.log'),[
  row('',-100000),row('',-5000),row(':room:503',-1000),row(':agenda:502',1000),
  row(':directory',-1200),row(':private:503',-500),row(':room:201',-600),row(':room:503:extra',-800)
 ].join('\n')+'\n');
 const diag=diagnoseRuntimeHealth({profileDir:tmp,projectRoot:tmp,now,builtAt});
 const faults=diag.topAlerts.filter(a=>a.roomHttp);
 assert.equal(faults.length,4);
 assert.ok(faults.every(a=>a.count===1&&a.severity==='critical'));
 const hit=action=>faults.find(a=>a.roomHttp.action===action)?.roomHttp;
 assert.deepEqual(hit('unknown'),{action:'unknown',http:null,at:now-5000});
 assert.deepEqual(hit('room'),{action:'room',http:503,at:now-1000});
 assert.deepEqual(hit('agenda'),{action:'agenda',http:502,at:null});
 assert.deepEqual(hit('directory'),{action:'directory',http:null,at:now-1200});
 assert.equal(diag.priorHostErrors,1);
});

for(const unified of [false,true])test('共创群本机联测 · '+(unified?'统一资料':'原有资料')+' · 发言与重开分别失败，手动重试保留同一草稿和请求号',async t=>{
 const {default:{createContactsRoom}}=await import('../../核心/OS/Client/Desktop/host/contacts-room.cjs');
 const {default:{recordDiagnostic,ipcDiagnostic}}=await import('../../核心/OS/Client/Desktop/host/center-revisions.cjs');
 const {synthesizeHealPlan}=await import('./self-heal.mjs');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-room-handoff-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 fs.mkdirSync(path.join(tmp,'Config'));
 const config=path.join(tmp,'Config','config.json'),builtAt=Date.now()-100;
 fs.writeFileSync(config,'{}\n');
 const {default:profiles}=await import('../../核心/OS/Contracts/storage/profile.cjs');
 if(unified)fs.writeFileSync(path.join(tmp,profiles.marker),JSON.stringify({
  schema:profiles.schema,id:'1'.repeat(32),state:'ready',config:'Config/config.json'
 }));
 const profile=profiles.bind(config);
 assert.equal(profile.unified,unified);
 const drafts=[],calls=[],requests=[];
 const content='fixture-only-draft',detail='fixture-only-service-body';
 let failNext=null;
 const room=createContactsRoom({
  subscribe(){},status:()=>({signedIn:true,user:{id:11}}),
  async growth(p){
   calls.push(p.action);
   if(p.action==='discuss'){requests.push(p.request);drafts.push(p.content);}
   if(failNext){
    const status=failNext;failNext=null;
    throw Object.assign(Error(detail),{code:'cloud_http',status});
   }
   return {ok:true,seat:3,unchanged:true};
  }
 });
 // Same diagnostic arguments as the desktop IPC boundary, on a disposable profile.
 const invoke=async p=>{
  try{return await room(p);}
  catch(error){
   recordDiagnostic(config,'ipc-error',ipcDiagnostic('growthRoom',error.code,p.action,error.status));
   throw error;
  }
 };
 const open=()=>invoke({action:'room',last:40});
 const initial=(await open()).draft;
 const {draft}=await invoke({action:'draft_save',seat:3,text:content,revision:initial.revision});
 const send=d=>invoke({action:'discuss',seat:3,revision:d.revision,content:d.text});
 failNext=503;await assert.rejects(send(draft),{status:503});
 failNext=502;await assert.rejects(open(),{status:502});
 const restored=(await open()).draft;
 assert.deepEqual(restored,draft);
 assert.deepEqual(calls,['room','discuss','room','room']);
 const inspect=()=>diagnoseRuntimeHealth({profileDir:profile.root,projectRoot:tmp,builtAt});
 const before=inspect();
 assert.equal(before.logs.hostErrorCount,2);
 assert.equal((await send(restored)).draft.text,'');
 assert.equal((await send(draft)).ok,false);
 assert.equal((await open()).draft.text,'');
 assert.deepEqual(drafts,[content,content]);
 assert.ok(requests[0]);assert.equal(requests[1],requests[0]);
 const doctor=inspect();
 assert.equal(doctor.logs.hostErrorCount,before.logs.hostErrorCount);
 const graph={nodes:{'contacts.groups':{label:'共创群'}}};
 const plan=synthesizeHealPlan({doctor,graph,workspace:'unchecked',now:Date.now()});
 const failures=plan.items.filter(item=>item.roomHttp);
 assert.equal(failures.length,2);
 assert.deepEqual(Object.fromEntries(failures.map(i=>[i.roomHttp.action,i.roomHttp.http])),{discuss:503,room:502});
 assert.equal(plan.handoff.watch.filter(i=>i.nodeId==='contacts.groups').length,2);
 assert.equal(plan.handoff.recovered.length,0);
 const snapshot=JSON.stringify([doctor.logs.hostErrors,plan.handoff,failures]);
 for(const value of [content,detail,requests[0]])assert.ok(!snapshot.includes(value));
});

test('同版重启保留其他进程的历史通信异常，交错出现的新故障仍可提报',async t=>{
 const {diagnosePlanHealth,synthesizeHealPlan,formatHealPlan}=await import('./self-heal.mjs');
 const profileDir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-restart-'));
 t.after(()=>fs.rmSync(profileDir,{recursive:true,force:true}));
 const dir=path.join(profileDir,'center','diagnostics','fixture');
 fs.mkdirSync(dir,{recursive:true});
 const now=Date.now(),started=now-30000,built=started-60000;
 const iso=ms=>new Date(ms).toISOString();
 const build={build_id:'a'.repeat(32),built_at:iso(built)};
 const graph={nodes:{'desktop.ipc':{},'desktop.shell':{},'contacts.groups':{}}};
 const host={online:true,build:build.build_id,identityMatch:true,hostBuiltAt:built,hostStartedAt:started,
  hostObservedAt:now-1,hostPid:32501};
 const old={phase:'ipc-error',detail:'conversation:Error',pid:48112,time:iso(started-1255)};
 const write=rows=>fs.writeFileSync(path.join(dir,'os-dock.log'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
 function read(update,workspace='match',extra={}){
  const sense={...host,...update};
  const doctor=diagnosePlanHealth({profileDir,projectRoot:profileDir,graph,build,now,sense,...extra});
  const plan=synthesizeHealPlan({doctor,graph,sense,buildId:build.build_id,now,workspace});
  const item=plan.items.find(i=>i.channel==='os-dock.log');
  return {doctor,plan,item,...plan.handoff};
 }
 write([old,{...old,time:iso(built-1)},{...old,detail:'conversation:AbortError'}]);
 for(const workspace of ['match','mismatch','unchecked']){
  const {doctor,plan,item,proposals,watch,recovered}=read({},workspace);
  assert.equal(doctor.logs.hostErrorCount,3);
  assert.equal(doctor.priorHostErrors,1);
  assert.equal(doctor.cancelledHostErrors,1);
  assert.equal(doctor.byNode['desktop.ipc'].count,1);
  assert.equal(doctor.topAlerts.find(a=>a.source==='os-dock.log'&&a.severity==='critical').count,1);
  assert.equal(item.preBuild,false);
  assert.equal(item.priority,'P1');
  assert.equal(item.beforeHostCount,1);
  assert.match(item.symptom,/未记录具体操作.*本次启动前/);
  assert.equal(proposals.length,0);
  assert.equal(recovered.length,0);
  assert.equal(watch.length,1);
  assert.deepEqual(watch[0].host,{current:1,prior:1,latest:started-1255,beforeHostCount:1});
  assert.match(watch[0].evidence,/本次启动前/);
  assert.match(formatHealPlan(plan),/本次启动前/);
  assert.doesNotMatch(JSON.stringify([doctor,plan]),/"(?:hostPid|pid)"/);
 }
 // A separate, current in-memory fault at the same node takes precedence.
 const journal=read({},'match',{consoleErrors:[{kind:'ipc.error',method:'conversation',level:'Error'}]});
 assert.equal(journal.proposals[0].priority,'P0');
 for(const invalid of [{online:false},{identityMatch:false},{hostPid:undefined},{hostPid:'32501'},
  {hostPid:0},{hostStartedAt:built-1},{hostStartedAt:now},{hostObservedAt:now-20000},
  {hostObservedAt:now+1},{hostBuiltAt:built+1},{build:'b'.repeat(32)}]){
  const {item}=read(invalid);
  assert.equal(item.beforeHostCount,undefined);
  assert.equal(item.priority,'P0');
 }
 const current={...old,time:iso(started+1),pid:host.hostPid};
 for(const rows of [[old,current],[current,old],[old,{...old,time:'unknown'}],[old,{...old,pid:undefined}]]){
  write(rows);
  const {item,proposals,watch}=read();
  assert.equal(item.beforeHostCount,1);
  assert.equal(item.priority,'P0');
  assert.equal(proposals[0].host.current,2);
  assert.equal(proposals[0].host.beforeHostCount,1);
  assert.equal(watch.length,0);
 }
 for(const row of [{pid:host.hostPid},{pid:'48112'},{pid:0},{time:iso(started)},{time:iso(now+1)},
  {phase:'renderer-gone'},{phase:'load-failed'}]){
  write([{...old,...row}]);
  const {item,proposals}=read();
  assert.equal(item.beforeHostCount,undefined);
  assert.equal(item.priority,'P0');
  assert.equal(proposals.length,1,JSON.stringify(row));
  assert.equal(proposals[0].nodeId,row.phase?'desktop.shell':'desktop.ipc');
 }
 write([{...old,detail:'growthRoom:cloud_http:room:503'},{...current,detail:'growthRoom:cloud_http:agenda:502'}]);
 const room=read();
 assert.equal(room.watch.length,1);
 assert.match(room.watch[0].evidence,/打开共创群.*503.*本次启动前/);
 assert.equal(room.proposals.length,1);
 assert.match(room.proposals[0].evidence,/议程读取.*502/);
 assert.doesNotMatch(room.proposals[0].evidence,/本次启动前/);
});

test('桌面交接沿用同一次宿主读取，按时间分开且不把旧进程的故障交给磁盘版',async t=>{
 const {diagnosePlanHealth,synthesizeHealPlan,formatHealPlan}=await import('./self-heal.mjs');
 const profileDir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-split-clock-'));
 t.after(()=>fs.rmSync(profileDir,{recursive:true,force:true}));
 const logs=path.join(profileDir,'center','diagnostics','p1');
 fs.mkdirSync(logs,{recursive:true});
 const now=Date.now(),diskTime=now-4000,runningTime=now-9000;
 const iso=at=>new Date(at).toISOString();
 const build={build_id:'a'.repeat(32),built_at:iso(diskTime)};
 const sense={online:true,build:'b'.repeat(32),identityMatch:false,hostObservedAt:now-2,hostBuiltAt:runningTime};
 const graph={nodes:{'contacts.groups':{label:'共创群'}}};
 const row=(time,detail='growthRoom:cloud_http:room:503')=>JSON.stringify({phase:'ipc-error',detail,time});
 const write=lines=>fs.writeFileSync(path.join(logs,'os-dock.log'),lines.join('\n')+'\n');
 const initial=[row(iso(runningTime-1)),row(iso(runningTime)),row(iso(diskTime-1)),
  row(iso(diskTime-50),'growthRoom:cloud_cancelled')];
 write(initial);
 const read=update=>diagnosePlanHealth({profileDir,projectRoot:profileDir,graph,build,now,sense:{...sense,...update}});
 const plan=doctor=>synthesizeHealPlan({doctor,sense,graph,buildId:build.build_id,now,workspace:'match'});
 const prior=read();
 assert.deepEqual(prior.logs.hostWindow,{beforeDisk:2,sinceDisk:0,latest:diskTime-1});
 assert.equal(prior.logs.hostErrorCount,4);
 assert.equal(prior.logs.hostErrors.find(r=>!r.benignCancel).currentCount,0);
 assert.match(formatHealPlan(plan(prior)),/桌面运行 bbbbbbbb，磁盘 aaaaaaaa.*2 次宿主异常.*0 次/);
 const first=plan(prior).handoff;
 assert.equal(first.recovered.length,0);
 assert.equal(first.proposals.length,0);
 assert.equal(first.watch.length,1);
 assert.deepEqual(first.watch[0].between,{count:2,latest:diskTime-1});
 assert.match(first.watch[0].evidence,/两版构建时间之间 2 次.*打开共创群.*503/);
 write([...initial,row(iso(diskTime)),row(iso(now-5)),row(iso(now+1)),row('unknown')]);
 const current=read();
 assert.deepEqual(current.logs.hostWindow,{beforeDisk:2,sinceDisk:2,latest:now-5});
 const held=plan(current).handoff;
 assert.equal(held.proposals.length,0);
 const room=held.watch.filter(r=>r.key.includes('growthRoom'));
 assert.equal(room.length,1);
 assert.deepEqual(room[0].between,{count:2,latest:diskTime-1});
 assert.match(room[0].evidence,/两版构建时间之间 2 次/);
 for(const update of [{online:false},{build:build.build_id},{identityMatch:true},{hostObservedAt:now-20000},
    {hostObservedAt:now+1},{build:'invalid'}]){
  const ignored=read(update);
  assert.equal(ignored.buildTransition,undefined);
  assert.equal(ignored.logs.hostWindow,undefined);
 }
 for(const hostBuiltAt of [NaN,diskTime,diskTime+1,now+1]){
  const gap=read({hostBuiltAt});
  assert.equal(gap.buildTransition.beforeDisk,undefined);
  assert.match(formatHealPlan(plan(gap)),/缺少可比较的日志时间区间/);
 }
});
