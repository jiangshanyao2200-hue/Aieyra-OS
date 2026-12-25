import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ecosystemDoctor,ecosystemManifest,ecosystemPulse,ecosystemStatus,ecosystemVerify} from './ecosystem.mjs';
import {telemetryFile,telemetrySchema} from '../AIDEBUG/runtime-telemetry.mjs';

test('ecosystemManifest stays lean (< 2 KB) and covers all 4 layers',()=>{
 const manifest=ecosystemManifest();
 const raw=JSON.stringify(manifest);
 assert.equal(manifest.schema,'aieyra.ecosystem.manifest/1');
 assert.ok(Buffer.byteLength(raw,'utf8')<2048,`manifest 体积超标: ${Buffer.byteLength(raw,'utf8')} bytes`);
 for(const key of ['status','doctor','verify','pulse','subsystems','core_compact','core_schema','desktop_describe','sandbox','replay','link_status']){
  assert.ok(manifest.commands[key],`缺少命令 ${key}`);
 }
 assert.ok(manifest.invariants.length>=5);
});

test('ecosystemVerify plans surgical checks without over-expanding replay scenes',()=>{
 const res=ecosystemVerify(['中枢/AIDEBUG/map.mjs','核心/OS/Core/workspace_observe.go'],{run:false});
 assert.equal(res.schema,'aieyra.ecosystem.verify/1');
 assert.equal(res.executed,false);
 assert.deepEqual(res.plan.goPackages,['核心/OS/Core']);
 assert.ok(res.plan.replayScenes.includes('center'));
 assert.equal(res.plan.inputRequiresBuild,true);
 assert.equal(res.plan.needsExeRebuild,res.plan.candidate.state==='mismatch');
 assert.equal(res.plan.needsCockpitSandbox,true);
 assert.ok(res.plan.nodeTests.includes('中枢/AIDEBUG/neural-labels.test.mjs'));
});

test('unmapped input and zero executed checks cannot report success',()=>{
 const res=ecosystemVerify(['no-such-entry.review'],{run:true});
 assert.equal(res.ok,false);
 assert.equal(res.executed,false);
 assert.equal(res.results.length,0);
 assert.equal(res.status,'no-checks');
 assert.equal(res.plan.unmapped.length,1);
});

test('eco verify keeps the target after --run and returns a failing exit code for zero checks',()=>{
 const file=fileURLToPath(new URL('./cli.mjs',import.meta.url));
 const targets=['first.unmapped','second.unmapped'];
 for(const run of [true,false]){
  const args=run?['--run',...targets]:[...targets,'--run=false'];
  const child=spawnSync(process.execPath,[file,'eco','verify',...args],{encoding:'utf8',windowsHide:true,timeout:30000});
  assert.equal(child.status,run?1:0,child.stderr);
  const report=JSON.parse(child.stdout);
  assert.deepEqual(report.plan.inputs,targets);
  assert.equal(report.executed,false);
  assert.equal(report.ok,run?false:undefined);
 }
});

test('ecosystemStatus and ecosystemPulse return sanitized structure on isolated profile',async t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-eco-test-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 fs.writeFileSync(path.join(tmp,telemetryFile),JSON.stringify({
  schema:telemetrySchema,
  turns:[{
   seq:1,protocol:'responses',at:Date.now(),completed:true,status:200,input:1000,cached:400,
   checks:{headersClean:true,schemaClean:true,toolPairingValid:true,toolsSortedDeterministically:true,systemPrefixStable:true,toolSchemaStable:true,historyPrefixStable:true},
   fields:[],
  }],
 }));
 const status=await ecosystemStatus({profileDir:tmp,gatewayStateFile:path.join(tmp,'missing-gw.json')});
 assert.equal(status.schema,'aieyra.ecosystem.status/1');
 assert.equal(status.isLiveProfile,false);
 assert.equal(status.core.online,false);
 assert.equal(status.desktop.online,false);
 assert.equal(status.center.unclassified,0);
 assert.equal(status.center.subsystems.length,6);
 assert.equal(status.runtimeDoctor.severity,'healthy');
 assert.equal(status.runtimeDoctor.incidents,0);
 assert.ok(status.runtimeDoctor.matureBlindSpots>=0);

 // Inject an unread system report + dirty image model config into isolated profile
 fs.mkdirSync(path.join(tmp,'Logs','reports','os','documents'),{recursive:true});
 fs.mkdirSync(path.join(tmp,'Config'),{recursive:true});
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','sys-1.json'),JSON.stringify({
  id:'sys-1',kind:'system',title:'需要留意',error_category:'other',read:false,dismissed:false,at:'2026-12-14T18:00:00Z',
 }));
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','documents','sys-1.md'),'GPT-6.3 Astra: reasoning_effort 参数不受支持 sk-shouldnotleak123');
 fs.writeFileSync(path.join(tmp,'.aieyra-userdata.json'),JSON.stringify({state:'ready',config:'Config/config.json'}));
 fs.writeFileSync(path.join(tmp,'Config','config.json'),JSON.stringify({
  provider_connections:[{id:'p1',enabled:true,api_key:'sk-secret-key-9999'}],
  api_profiles:[
   {id:'img1',connection_id:'p1',kind:'image',model:'img',parameters:{thinking_type:'enabled'}},
   {id:'img2',connection_id:'p1',kind:'image',model:'img',media_parameters:{image:{values:{thinking_type:'enabled'}}}},
  ],
 }));

 const statusWithErr=await ecosystemStatus({profileDir:tmp,gatewayStateFile:path.join(tmp,'missing-gw.json')});
 assert.equal(statusWithErr.runtimeDoctor.severity,'critical');
 assert.equal(statusWithErr.runtimeDoctor.activeSystemErrors,1);
 assert.equal(statusWithErr.runtimeDoctor.configIssues,1);
 assert.match(statusWithErr.nextHint,/eco doctor/);
 assert.ok(!JSON.stringify(statusWithErr).includes('sk-shouldnotleak'));
 assert.ok(!JSON.stringify(statusWithErr).includes('sk-secret-key'));

 const doc=await ecosystemDoctor({profileDir:tmp,gatewayStateFile:path.join(tmp,'missing-gw.json')});
 assert.equal(doc.schema,'aieyra.hub.runtime-health/1');
 assert.equal(doc.severity,'critical');
 assert.equal(doc.incidents,1);
 assert.equal(doc.config.issues.find(i=>i.code==='media_model_with_thinking_params'&&i.target==='img1')?.severity,'advisory');
 assert.equal(doc.config.issues.find(i=>i.code==='media_thinking_in_values'&&i.target==='img2')?.severity,'warning');
 assert.equal(doc.live.isLiveProfile,false);
 assert.ok(!JSON.stringify(doc).includes('sk-shouldnotleak'));

 const pulse=await ecosystemPulse({profileDir:tmp,gatewayStateFile:path.join(tmp,'missing-gw.json')});
 assert.equal(pulse.schema,'aieyra.ecosystem.pulse/1');
 assert.equal(pulse.wire?.state,'pass');
 assert.equal(pulse.wire?.cachePercent,40);
 assert.ok(pulse.activeRoutes.some(r=>r.from==='core.provider'&&r.to==='core.codec'));
});
