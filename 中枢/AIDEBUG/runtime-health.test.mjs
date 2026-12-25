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
 assert.equal(diag.byNode['desktop.ipc'].count,1);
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
