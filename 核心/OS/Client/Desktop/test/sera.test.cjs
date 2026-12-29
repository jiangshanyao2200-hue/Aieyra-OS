'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const test=require('node:test'),assert=require('node:assert/strict');
const cfg=require('../src/config.cjs'),pool=require('../src/model-pool.cjs'),spec=require('../src/spec.cjs');
const {createSystemSettings}=require('../src/system-settings.cjs');
const alice='a'.repeat(32),bob='b'.repeat(32);
function setup(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'sera-isolated-')),file=path.join(root,'Config','config.json');
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const s=pool.migrate(spec.defaults()),base='http://127.0.0.1:51234/v1';
 s.provider_connections=[{id:'test',provider:'custom',preset:'custom',base_url:base,name:'Local',api_protocol:'responses',api_key:'fixture-secret-1',api_key_history:['fixture-secret-1','fixture-secret-2'],request_timeout_seconds:300,enabled:true}];
 const profile={id:'saved',name:'Chat',model:'gpt-6.3-astra',connection_id:'test',provider:'custom',base_url:base,api_protocol:'responses',adapter:'openai',kind:'chat',enabled:true,context_window:128000,context_window_source:'synced_model_reference',output_limit:8192,tool_calls:true,parameter_specs:[{key:'stream',type:'boolean'},{key:'max_tokens',type:'integer',min:1,max:8192}],parameters:pool.parameters({...spec.defaults(),max_tokens:1024,reasoning_effort:'high',model_options:{reasoning_effort:'high'}})};
 s.api_profiles=[profile,{...profile,id:'second',model:'gpt-6.2-sol',name:'Second'}];
 s.active_profile=s.matrix_profile=profile.id;
 s.image_profiles=['saved'];s.video_profile='saved';
 s.prompt_dir=path.join(root,'prompt');
 fs.writeFileSync(file,JSON.stringify(pool.synchronize(s)));
 const dir=path.join(require('../src/paths.cjs').privatePath(file,'conversations'),'contacts');
 fs.mkdirSync(dir,{recursive:true});
 for(const [id,model_id]of [[alice,''],[bob,'second']])fs.writeFileSync(path.join(dir,id+'.json'),JSON.stringify({id,name:'Same',defaults:{model_id}}));
 const service=createSystemSettings(file);
 const call=async(action,p={},ok=true)=>{
  const r=await service.call('sera',{action,...p},'local-fixture');
  assert.ok(!JSON.stringify(r).includes('fixture-secret'),action+' exposed credentials');
  assert.equal(r.ok,ok,action+' '+(r.error||r.code||''));return r;
 };
 return {call,file,service};
}
test('Sera separates a stored revision from the actual consumers and effective zoom',async t=>{
 const {file,call}=setup(t),scope='interface';
 const observation=require('../src/settings-observation.cjs');
 t.after(()=>{observation.release(file,41);observation.release(file,42);});
 const original=await call('inspect',{scope});
 const saved=await call('apply',{scope,patch:{zoom:1.25},expected_version:original.version});
 assert.equal(saved.delivery.storage,'verified');
 assert.equal(saved.delivery.activation,'pending_observation');
 assert.equal(saved.delivery.loaded_version,null);
 assert.ok(observation.acknowledge(file,scope,saved.version,41,1.25,'preference').observed);
 const request={scope,expected_version:saved.version};
 const verified=await call('verify',request);
 assert.equal(verified.delivery.activation,'observed');
 assert.equal(verified.delivery.loaded_version,saved.version);
 assert.equal(verified.delivery.effective_windows,1);
 assert.ok(observation.acknowledge(file,scope,saved.version,42,1,'size_limit').observed);
 const constrained=await call('verify',request);
 assert.equal(constrained.delivery.activation,'partially_effective');
 assert.equal(constrained.delivery.observed_windows,2);
 assert.equal(constrained.delivery.effective_windows,1);
 observation.release(file,41);
 assert.equal((await call('verify',request)).delivery.activation,'effective_unconfirmed');
 await call('apply',{...request,patch:{zoom:1.3}});
 const old=await call('verify',request);
 assert.equal(old.delivery.storage,'superseded');
 assert.equal(old.delivery.loaded_version,null);
});
test('Sera reports pending restart and mixed effects against an isolated runtime only',async t=>{
 const {file}=setup(t);
 let current={version:'a',settings:{control_port:32000,settings_reload:'request_boundary'}};
 const runtime={
  fields:require('../src/settings-runtime.cjs').fields,
  read:()=>structuredClone(current),
  merge:(v,patch)=>({...v,...patch}),
  update:next=>({ok:true,...(current={version:'b',settings:next})})
 };
 const sera=require('../src/sera.cjs').createSera({file,runtime});
 const result=await sera({action:'apply',scope:'runtime',expected_version:'a',patch:{control_port:32100}});
 assert.equal(result.ok,true);
 assert.equal(result.delivery.activation,'pending_restart');
 assert.equal(result.delivery.loaded_version,null);
 const check=await sera({action:'verify',scope:'runtime',expected_version:'b',fields:['settings_reload','control_port']});
 assert.equal(check.delivery.storage,'verified');
 assert.equal(check.delivery.activation,'mixed');
 assert.deepEqual(check.delivery.boundaries,{next_request:['settings_reload'],restart:['control_port']});
 assert.equal(check.delivery.loaded_version,null);
});
test('Sera stops a batch after uncertain notification without replaying or writing later targets',async t=>{
 const {file,call}=setup(t);
 const a=await call('inspect',{scope:'interface'}),b=await call('inspect',{scope:'eyra_prompt',resource:'work'});
 const sera=require('../src/sera.cjs').createSera({file,onWrite(){throw Error('fixture lost acknowledgement');}});
 const result=await sera({action:'global',mode:'apply',targets:[
  {scope:'interface',patch:{zoom:1.2},expected_version:a.version},
  {scope:'eyra_prompt',resource:'work',patch:{text:'should not run'},expected_version:b.version}
 ]});
 assert.equal(result.ok,false);assert.equal(result.code,'verification_pending');
 assert.equal(result.partial,true);assert.equal(result.unattempted,1);
 assert.deepEqual(result.remaining,[{scope:'eyra_prompt',resource:'work',state:'not_attempted'}]);
 assert.ok(result.items[0].saved&&result.items[0].recovery_id);
 assert.equal((await call('inspect',{scope:'interface'})).settings.zoom,1.2);
 assert.equal((await call('inspect',{scope:'eyra_prompt',resource:'work'})).version,b.version);
});
test('Sera rechecks earlier targets before claiming a complete batch and keeps a concurrent edit intact',async t=>{
 const {file,call}=setup(t),zoom=require('../src/interface-zoom.cjs'),pref=zoom.preferenceFile(file);
 const first=await call('inspect',{scope:'interface'}),second=await call('inspect',{scope:'eyra_prompt',resource:'work'});
 let writes=0;
 const sera=require('../src/sera.cjs').createSera({file,onWrite(){
  if(++writes===2)zoom.writePreference(pref,1.4,cfg.version(pref));
 }});
 const batch=await sera({action:'global',mode:'apply',targets:[
  {scope:'interface',patch:{zoom:1.2},expected_version:first.version},
  {scope:'eyra_prompt',resource:'work',patch:{text:'sensitive prompt'},expected_version:second.version}
 ]});
 assert.equal(writes,2);
 assert.equal(batch.ok,false);
 assert.equal(batch.phase,'verify');
 assert.equal(batch.unattempted,0);
 assert.equal(batch.items[0].delivery.storage,'superseded');
 assert.equal(batch.items[0].version_matches,false);
 assert.equal(batch.items[0].delivery.current_version,cfg.version(pref));
 assert.equal(batch.items[1].delivery.storage,'verified');
 assert.ok(batch.items.every(item=>item.saved&&item.recovery_id));
 assert.doesNotMatch(JSON.stringify(batch),/sensitive prompt/);
 assert.equal(zoom.readPreference(pref),1.4);
 const old=await call('restore',{scope:'interface',recovery_id:batch.items[0].recovery_id,expected_version:cfg.version(pref)},false);
 assert.equal(old.code,'restore_conflict');
 assert.equal(zoom.readPreference(pref),1.4);
});
test('Sera refuses an old recovery point after the same role changed even with a fresh file version',async t=>{
 const {call}=setup(t),q={scope:'media',resource:alice};
 const initial=await call('inspect',q);
 const first=await call('apply',{...q,patch:{image:{mode:'custom',profile_id:'second'}},expected_version:initial.version});
 assert.equal(first.delivery.storage,'verified');
 assert.equal(first.delivery.activation,'next_request');assert.equal(first.delivery.loaded_version,null);
 const second=await call('apply',{...q,patch:{image:{mode:'off'}},expected_version:first.version});
 const rollback=await call('restore',{...q,expected_version:second.version,recovery_id:first.recovery_id},false);
 assert.equal(rollback.code,'restore_conflict');
 assert.equal((await call('inspect',q)).settings.effective.image.mode,'off');
});
test('Sera does not certify a subsequent edit as the intended written version',async t=>{
 const {file}=setup(t);
 let state={version:'a',settings:{control_port:32100}};
 const runtime={fields:require('../src/settings-runtime.cjs').fields,
  read:()=>structuredClone(state),merge:(v,patch)=>({...v,...patch}),
  update(){state={version:'c',settings:{control_port:32102}};return {ok:true,version:'b'};}
 };
 const sera=require('../src/sera.cjs').createSera({file,runtime});
 const saved=await sera({action:'apply',scope:'runtime',expected_version:'a',patch:{control_port:32101}});
 assert.equal(saved.delivery.storage,'superseded');
 assert.equal(saved.delivery.current_version,'c');
 assert.equal(saved.delivery.loaded_version,null);
 const back=await sera({action:'restore',scope:'runtime',recovery_id:saved.recovery_id,expected_version:'c'});
 assert.equal(back.code,'recovery_pending');
 assert.equal(state.settings.control_port,32102);
});
test('Sera reads local cache evidence without exposing session, message or key',async t=>{
 const {call,file}=setup(t);
 const dir=path.join(require('../src/paths.cjs').privatePath(file,'tasks'),'os-tasks','unit');
 fs.mkdirSync(dir,{recursive:true});
 const sample={session:'fixture-secret-session',role:'Sera',text:'fixture-secret-text',usage:{at:new Date().toISOString(),kind:'chat',model:'local-only',input_tokens:400,cached_tokens:260,output_tokens:30,usage_reported:true,duration_ms:491}};
 fs.writeFileSync(path.join(dir,'usage.jsonl'),JSON.stringify(sample)+'\n');
 const r=await call('requests',{model:'local-only',role:'Sera',limit:1});
 assert.equal(r.network_requests,0);assert.equal(r.total,1);
 assert.equal(r.summary.cacheRate,65);assert.equal(r.items[0].duration_ms,491);
 assert.equal((await call('requests',{model:'unused'})).summary.cacheRate,null);
});
test('Sera coordinates global settings in one call and preflights the whole batch',async t=>{
 const {call}=setup(t);
 const overview=await call('overview');
 assert.equal(Object.keys(overview.pages).length,8);
 assert.ok(overview.actions.includes('global'));
 const lookup=[{scope:'interface',fields:['zoom']},{scope:'eyra_prompt',resource:'work'}];
 const before=(await call('global',{targets:lookup})).items;
 const targets=lookup.map((x,i)=>({...x,expected_version:before[i].version,patch:i?{text:'Sera test'}:{zoom:1.25}}));
 const stale=structuredClone(targets);
 stale[1].expected_version='stale';
 const denied=await call('global',{mode:'apply',targets:stale},false);
 assert.equal(denied.phase,'validate');assert.equal(denied.items[1].code,'version_conflict');
 await call('global',{mode:'apply',targets:[...targets,targets[0]]},false);
 await call('global',{mode:'apply',targets:targets.map(row=>({...row,operation_id:'duplicate'}))},false);
 await call('global',{mode:'apply',targets:[targets[0],{scope:'config',patch:{api_key:'test'}}]},false);
 assert.equal((await call('inspect',lookup[0])).version,before[0].version);
 const preview=await call('global',{mode:'validate',targets});
 assert.equal(preview.saved,false);assert.equal((await call('inspect',lookup[1])).version,before[1].version);
 const saved=await call('global',{mode:'apply',targets});
 assert.ok(saved.items.every(x=>x.saved&&x.recovery_id&&!x.settings));
 const verify=lookup.map((x,i)=>({...x,expected_version:saved.items[i].version}));
 const final=await call('global',{mode:'verify',targets:verify});
 assert.equal(final.items[0].settings.zoom,1.25);assert.equal(final.items[1].settings.text,'Sera test');
 await call('global',{mode:'apply',targets},false);
 for(const [i,row] of saved.items.entries()){
  const back=await call('restore',{...verify[i],recovery_id:row.recovery_id});
  assert.deepEqual(back.settings,before[i].settings);
 }
});
test('Sera and Eyra share independent revisions and exact retry receipts',async t=>{
 const {call}=setup(t),scope='eyra_prompt';
 const a=await call('inspect',{scope,resource:'self'}),b=await call('inspect',{scope,resource:'work'});
 const patch={text:'test work section'},write={scope,resource:'work',patch,expected_version:b.version,operation_id:'edit-work'};
 const first=await call('apply',write);
 assert.equal((await call('apply',write)).recovery_id,first.recovery_id);
 await call('apply',{...write,patch:{text:'other'}},false);
 await call('apply',{scope,resource:'self',expected_version:a.version,patch:{text:''},actor:'eyra'});
 assert.equal((await call('inspect',{scope,resource:'work'})).settings.text,patch.text);
 assert.equal((await call('inspect',{scope,resource:'self'})).settings.text,'');
 const items=(await call('history',{scope})).items;
 assert.equal(items.filter(i=>i.resource==='work').length,1);
 assert.equal(items.find(i=>i.resource==='self').actor,'Eyra');
});
test('Sera edits and restores the isolated Eyra prompt through the normal editor',async t=>{
 const {call,file}=setup(t),scope='eyra_prompt';
 const dir=path.join(path.dirname(path.dirname(file)),'prompt');
 assert.equal(require('../src/paths.cjs').resolvePromptDir(cfg.load(file).settings.prompt_dir),dir);
 fs.mkdirSync(dir,{recursive:true});
 const prompt=path.join(dir,'协约.txt');fs.writeFileSync(prompt,'original');
 const before=await call('inspect',{scope});
 assert.equal(before.settings.text,'original');
 const patch={text:'test value'};
 const validated=await call('validate',{scope,expected_version:before.version,patch});
 assert.equal(fs.readFileSync(prompt,'utf8'),'original');
 const saved=await call('apply',{scope,expected_version:validated.version,patch});
 assert.equal((await call('inspect',{scope})).settings.text,'test value');
 assert.equal(fs.readFileSync(prompt,'utf8'),'original');
 await call('restore',{scope,expected_version:saved.version,recovery_id:saved.recovery_id});
 assert.equal((await call('inspect',{scope})).settings.text,'original');
 assert.equal(fs.readFileSync(prompt,'utf8'),'original');
});
test('Sera checks stored pool defaults without rewriting data or overlooking malformed rows',async t=>{
 const {call,file}=setup(t);
 const sample=fs.readFileSync(file,'utf8');
 for(const value of [undefined,null,false,'bad']){
  const config=JSON.parse(sample);
  config.provider_connections[0].api_key_history=value;
  config.api_profiles[0].enabled=null;
  config.api_profiles[1].enabled=false;
  const raw=JSON.stringify(config);
  fs.writeFileSync(file,raw);
  const report=await call('diagnostics');
  const check=report.checks.find(row=>row.scope==='config');
  assert.equal(check.ok,value==null,check.error);
  if(value==null){
   const patch={vision_enabled:true};
   const preview=await call('validate',{scope:'config',expected_version:check.version,patch});
   assert.equal(preview.validated,true);
   assert.equal(preview.saved,false);
   const models=await call('models');
   assert.deepEqual(models.items.map(m=>m.enabled),[true,false]);
  }else assert.match(check.error,/密钥列表格式无效/);
  assert.equal(fs.readFileSync(file,'utf8'),raw);
 }
});
test('Sera lists and filters settings without returning credentials or paying a provider',async t=>{
 const {call}=setup(t);
 for(const action of ['overview','models','connections','roles','history','diagnostics'])await call(action);
 const fields=await call('inspect',{scope:'config',fields:['api_key','api_profiles','vision_enabled']});
 assert.equal(Object.hasOwn(fields.settings,'api_key'),false);
 assert.equal((await call('connections')).items[0].key_count,2);
 assert.ok((await call('schema',{scope:'media'})).fields.video);
 assert.equal((await call('models',{query:'second',limit:1})).total,1);
 const after=await call('verify',{scope:'interface',expected_version:'other'});
 assert.equal(after.version_matches,false);
});
test('Sera edits and restores just one role, stale revisions cannot overwrite UI edits',async t=>{
 const {call,file,service}=setup(t);
 const scope='media',resource=alice;
 const before=await call('inspect',{scope,resource});
 assert.equal(before.settings.effective.image.mode,'follow');
 assert.equal((await call('inspect',{scope,resource:bob})).settings.effective.image.mode,'off');
 const input={scope,resource,expected_version:before.version,patch:{image:{mode:'custom',profile_id:'second'},video:{mode:'off'}}};
 const preview=await call('validate',input);
 assert.equal(cfg.version(file),before.version);
 const written=await call('apply',input);
 assert.deepEqual(written.settings,preview.settings);
 assert.equal(written.settings.effective.image.profile_id,'second');
 assert.equal(written.settings.effective.video.mode,'off');
 assert.equal((await call('apply',input,false)).code,'version_conflict');
 const view=await service.call('pool',{op:'view'});
 assert.equal(view.media_roles.find(x=>x.id===alice).effective.image.profile_id,'second');
 const changed=await service.call('pool',{op:'role_media',role_id:bob,patch:{video:{mode:'custom',profile_id:'second'}},expected_version:view.version});
 assert.ok(changed.ok);
 assert.equal(changed.media_roles.find(x=>x.id===bob).effective.video.profile_id,'second');
 const saved=await call('apply',{scope,resource:'eyra',expected_version:changed.version,patch:{image:{mode:'off'},video:{mode:'custom',profile_id:'second'}}});
 assert.equal(saved.settings.effective.video.profile_id,'second');
 const restored=await call('restore',{scope,resource,expected_version:saved.version,recovery_id:written.recovery_id});
 assert.equal(restored.settings.effective.image.mode,'follow');
 assert.equal(restored.settings.effective.image.profile_id,'');
 assert.equal(restored.settings.effective.video.profile_id,'second');
 assert.equal(cfg.load(file).settings.role_media[bob].video.profile_id,'second');
 await call('restore',{scope,resource:bob,expected_version:restored.version,recovery_id:written.recovery_id},false);
 for(const patch of [{video:{mode:'custom',profile_id:'missing'}},{video:{mode:'follow',profile_id:'second'}},{invalid:{mode:'off'}}])
  await call('apply',{scope,resource,expected_version:restored.version,patch},false);
 assert.equal(cfg.version(file),restored.version);
});
test('Sera uses the existing editor, supports model undo and rejects unknown parameters',async t=>{
 const {call}=setup(t);
 const params={scope:'model',resource:'saved'};
 const before=await call('inspect',params);
 assert.ok(before.settings.controls.length);
 await call('validate',{...params,expected_version:before.version,patch:{parameters:{unknown:1}}},false);
 const changed=await call('apply',{...params,expected_version:before.version,patch:{name:'Astra',context:64000}});
 assert.equal(changed.settings.name,'Astra');
 assert.equal(changed.settings.context,64000);
 const after=await call('restore',{...params,expected_version:changed.version,recovery_id:changed.recovery_id});
 assert.equal(after.settings.name,before.settings.name);
 assert.equal(after.settings.context,before.settings.context);
});
test('Sera selects an existing key without copying its value into a receipt or recovery file',async t=>{
 const {call,file}=setup(t),params={scope:'connection',resource:'test'};
 const before=await call('inspect',params);
 await call('apply',{...params,expected_version:before.version,patch:{base_url:'https://other.invalid/v1'}},false);
 const saved=await call('apply',{...params,expected_version:before.version,patch:{key_slot:2,request_timeout_seconds:140}});
 assert.equal(saved.settings.key_slot,2);
 const dir=require('../src/paths.cjs').privatePath(file,'settings_revisions');
 const checkpoint=require('../src/settings-recovery.cjs').createRecovery(dir).read(saved.recovery_id);
 assert.equal(JSON.stringify(checkpoint.before).includes('fixture-secret'),false);
 const restored=await call('restore',{...params,expected_version:saved.version,recovery_id:saved.recovery_id});
 assert.deepEqual(restored.settings,before.settings);
});
test('contact model choices validate as one version and carry no tool grants',async t=>{
 const {file,service}=setup(t),view=await service.call('pool',{op:'view'});
 const before=cfg.load(file).settings;
 const patch={op:'contact_models',role_id:alice,id:'saved',context:64000,
  media:{image:{mode:'custom',profile_id:'second'},video:{mode:'off'}},expected_version:view.version};
 const valid=await service.call('pool',{...patch,preview:true});assert.ok(valid.ok);
 assert.equal(cfg.version(file),view.version);
 const result=await service.call('pool',patch);
 assert.equal(result.ok,true,JSON.stringify(result.errors));
 const after=cfg.load(file).settings;
 assert.equal(after.api_profiles.find(p=>p.id==='saved').compact_at_tokens,64000);
 assert.deepEqual(after.role_media[alice],patch.media);
 for(const k of ['vision_tools','execution_tools'])assert.deepEqual(after[k],before[k]);
 assert.equal((await service.call('pool',patch)).code,'version_conflict');
 const latest=await service.call('pool',{op:'view'});
 assert.equal(latest.media_roles.find(r=>r.id===alice).effective.image.profile_id,'second');
 assert.equal(latest.media_roles.find(r=>r.id===alice).effective.video.mode,'off');
});

test('role-profile synchronizes active model snapshot and blocks cross-role media mutation; model-setup keeps custom contacts',async t=>{
 const {file,service}=setup(t);
 // Give 'second' a distinct max_tokens so we prove top-level snapshot synchronizes on Eyra model switch.
 const cur=cfg.load(file);
 cur.settings.api_profiles.find(p=>p.id==='second').parameters.max_tokens=2048;
 cur.settings.matrix_alternates=['second'];
 cfg.save(file,cur.settings,cur.version);

 const eyra=await service.call('role_profile',{action:'read',builtin:'eyra'});
 const switched=await service.call('role_profile',{action:'save',builtin:'eyra',model_id:'second',model_version:eyra.model_version});
 assert.equal(switched.ok,true);
 const onDisk=cfg.load(file).settings;
 assert.equal(onDisk.active_profile,'second');
 assert.equal(onDisk.model,'gpt-6.2-sol');
 assert.equal(onDisk.max_tokens,2048);
 assert.equal(onDisk.matrix_alternates.includes('second'),false);

 // Cota cannot mutate Eyra's role_media by passing role_id: 'eyra'.
 const cota=await service.call('role_profile',{action:'read',builtin:'cota'});
 await assert.rejects(
  ()=>service.call('role_profile',{action:'save',builtin:'cota',model_version:cota.model_version,model_options:{id:cota.model_id,role_id:'eyra',media:{image:{mode:'off'}}}}),
  /角色连接不匹配/
 );

 // model-setup duplicate add and unchanged aieyra_bind must preserve custom contact media_roles.
 const {GATEWAY,AIEYRA}=require('../src/model-setup.cjs');
 const cur2=cfg.load(file);
 cur2.settings.user_connection_drafts={aieyra:{api_key:'sk-aieyra-bound',base_url:GATEWAY}};
 cur2.settings.provider_connections.push({id:AIEYRA,provider:'custom',name:'Aieyra',base_url:GATEWAY,api_key:'sk-aieyra-bound',api_key_history:['sk-aieyra-bound'],request_timeout_seconds:300,user_slot:'aieyra',enabled:true});
 cfg.save(file,cur2.settings,cur2.version);
 const v=await service.call('pool',{op:'view'});
 const dupAdd=await service.call('pool',{op:'add',connection_id:'test',model:'gpt-6.3-astra',expected_version:v.version});
 assert.equal(dupAdd.ok,true);
 assert.ok(dupAdd.media_roles.some(r=>r.id===alice),'duplicate add dropped custom contact media_roles');
 assert.ok(dupAdd.media_roles.some(r=>r.id===bob),'duplicate add dropped custom contact media_roles');
 const noopBind=await service.call('pool',{op:'aieyra_bind',expected_version:v.version});
 assert.equal(noopBind.ok,true);
 assert.ok(noopBind.media_roles.some(r=>r.id===alice),'unchanged aieyra_bind dropped custom contact media_roles');
});
