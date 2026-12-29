// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fs; cfg; appearance; hash; object; scopes; error; mergeObject; publicValue; createSelfSettings
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/self-settings.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// A discoverable facade over the existing stores. It does not own a second set
// of preferences. Private snapshots are compressed and never included in diagnostic summaries.
const crypto=require('node:crypto');
const cfg=require('./config.cjs'),spec=require('./spec.cjs'),pool=require('./model-pool.cjs'),resources=require('./resources.cjs');
const appearance=require('./os-appearance.cjs'),{validateType}=require('./settings-runtime.cjs');
const hash=v=>crypto.createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const scopes=['config','profile','appearance','interface','runtime','prompt','runtime_prompt'];
const roleFields=new Map([['vision_enabled','boolean'],['execution_enabled','boolean'],['vision_tools','array'],['execution_tools','array']]);
const serverOwnedConfigKeys=new Set(['official_account','user_connections','user_connection_drafts','aieyra_key_drafts','model_pool_version','api_profiles','provider_connections','role_media']);
function fieldType(key,base){
 const roleType=roleFields.get(key);
 if(roleType)return {type:roleType,nullable:true,null_effect:'inherit'};
 return {type:Array.isArray(base)?'array':typeof base};
}
function error(message,code='invalid_settings'){return Object.assign(Error(message),{code});}
function mergeObject(base,patch){
 if(!object(patch))throw error('patch 必须为对象');const next=structuredClone(base);
 for(const [k,v]of Object.entries(patch)){
  if(['__proto__','prototype','constructor'].includes(k)||!Object.hasOwn(base,k))throw error('未知设置字段：'+k);
  next[k]=object(base[k])&&object(v)?mergeObject(base[k],v):v;
 }
 return next;
}
function publicValue(scope,value,redact){
 if(scope==='profile'){
  const clean=structuredClone(value);
  for(const key of ['avatar','eyraAvatar','background'])if(clean[key])clean[key]={present:true,bytes:Buffer.byteLength(clean[key]),sha256:hash(clean[key])};
  for(const row of Object.values(clean.roles||{}))if(row.avatar)row.avatar={present:true,bytes:Buffer.byteLength(row.avatar),sha256:hash(row.avatar)};
  return clean;
 }
 return scope==='config'?redact(value):value;
}
function createSelfSettings({file,save,redact,onWrite=()=>{},specialized,runtime=require('./settings-runtime.cjs').createRuntimeStore()}){
 const profile=require('../host/profile.cjs').createProfileStore(file),look=appearance.createAppearanceStore(file);
 const history=require('./settings-recovery.cjs').createRecovery(require('./paths.cjs').privatePath(file,'settings_revisions'));
 function effect(scope,keys){
  if(['media','connection','model','eyra_prompt'].includes(scope))return {when:'next_request',status:'saved',consumer:scope};
  if(scope==='config')return {when:'next_request',status:'saved',consumer:'Core Settings at the next request boundary'};
  if(scope==='prompt'||scope==='runtime_prompt')return {when:'next_request',status:'saved',consumer:'external prompt loader'};
  if(scope==='profile'||scope==='interface')return {when:'live',status:'pending_observation',consumer:'OS and conversation renderers; file watcher ≤ 500 ms'};
  if(scope==='appearance')return {when:keys.includes('window')?'mixed':'live',status:'pending_observation',consumer:'OS appearance watcher; window dimensions on next open',next_open:keys.includes('window')?['window']:[]};
  return {when:'per_field',status:'saved',fields:Object.fromEntries(keys.map(k=>[k,runtime.fields[k]?.effect||'restart']))};
 }
 function configMerge(current,patch){
  if(!object(patch))throw error('patch 必须为对象');const defaults=spec.defaults();
  for(const [k,v]of Object.entries(patch)){
   if(['system_prompt','prompt_dir'].includes(k)&&v!==current[k])throw error('请用 eyra_prompt 按区编辑','user_owned_prompt');
   if(serverOwnedConfigKeys.has(k))throw error(k+' 属于受管凭据或模型池字段，请通过专用接口修改','managed_model_field');
   if(!Object.hasOwn(defaults,k))throw error('未知配置字段：'+k);
   const field=fieldType(k,defaults[k]);
   if(v!==null||!field.nullable)validateType(v,field,k);
  }
  let next={...current,...patch};
  for(const key of roleFields.keys()){
   if(!Object.hasOwn(patch,key))continue;
   if(patch[key]===null){delete next[key];continue;}
   // Share tool membership, order and implicit terminal tools with the UI.
   const roles={};
   require('./model-setup.cjs').setRoles(roles,{[key]:patch[key]});
   next[key]=roles[key];
  }
  for(const [k,v]of Object.entries(patch))if(typeof defaults[k]==='number'&&!['temperature','top_p'].includes(k)&&!Number.isSafeInteger(v))throw error(k+' 必须为整数');
  if(current.model_pool_version===1){
   for(const k of [...pool.PARAM_KEYS,'model','adapter','model_context_window','model_vision','base_url','api_key','api_key_history','api_protocol'])if(Object.hasOwn(patch,k)&&JSON.stringify(patch[k])!==JSON.stringify(current[k]))throw error(k+' 属于模型池或连接，请使用 model_update / connection_update','managed_model_field');
  }
  pool.validate(next);if(next.model_pool_version===1)next=pool.synchronize(next);
  const errors=spec.validate(next,{requireKey:false});if(errors.length)throw error(errors.join('\n'));
  return next;
 }
 function adapter(scope,p){
  const extra=specialized?.(scope,p);
  if(extra)return extra;
  if(scope==='config')return {read:()=>{
   const {version,settings}=cfg.load(file);
   return {version,settings:settings.model_pool_version===1?pool.withPoolDefaults(settings):settings};
  },merge:configMerge,write:(v,e)=>save(v,e)};
  if(scope==='profile')return {read:()=>{const r=profile.read();if(r.warning)throw error(r.warning,'profile_invalid');const {version,...settings}=r;return {version,settings};},restore:profile.validate,merge:(_v,patch)=>profile.merge(patch),write:(v,e)=>({ok:true,settings:profile.save(v,e,{initialize:false}),version:cfg.version(profile.file)})};
  if(scope==='appearance')return {read:()=>{const r=look.read();if(!r.ok)throw error(r.error,r.code);return r;},merge:appearance.merge,write:(v,e)=>look.update(v,e)};
  if(scope==='runtime')return {read:runtime.read,merge:runtime.merge,write:(v,e)=>runtime.update(v,e)};
  if(scope==='interface'){
   const zoom=require('./interface-zoom.cjs'),target=zoom.preferenceFile(file);
   return {read:()=>({version:cfg.version(target),settings:{zoom:zoom.readPreference(target)}}),merge:(v,patch)=>{const next=mergeObject(v,patch);validateType(next.zoom,{type:'number',minimum:zoom.MIN,maximum:zoom.MAX},'zoom');if(Math.abs(next.zoom/zoom.STEP-Math.round(next.zoom/zoom.STEP))>1e-7)throw error('zoom 的步长为 '+zoom.STEP);return next;},write:(v,e)=>{zoom.writePreference(target,v.zoom,e);return {ok:true};}};
  }
  if(scope==='prompt'){
   const dir=require('./paths.cjs').resolvePromptDir(cfg.load(file).settings.prompt_dir),editor=require('../host/prompts.cjs').createPromptEditor(dir);
   return {read:()=>{const rows=editor.sections.read(()=>cfg.load(file).settings.system_prompt||'');return {version:hash(rows.map(x=>x.version)),settings:{text:rows.map(x=>x.text).filter(t=>t.trim()).join('\n\n')}};}};
  }
  if(scope==='runtime_prompt'){
   const editor=require('../host/runtime-prompts.cjs').createRuntimePromptEditor(resources.root());
   return {read:()=>{const row=editor.call({action:'read',file:p.resource});return {version:row.version,settings:{text:row.text}};},merge:(v,patch)=>{const next=mergeObject(v,patch);validateType(next.text,{type:'string',maxLength:262144},'text');return next;},write:(v,e)=>editor.call({action:'save',file:p.resource,text:v.text,version:e})};
  }
  throw error('未知设置 scope：'+scope);
 }
 function schema(p){
  if(!p.scope)return {ok:true,schema_version:1,scopes:scopes.map(scope=>({scope,...effect(scope,[])})),related:[{scope:'workspace',tool:'settings',actions:['schema','inspect','validate','apply','restore'],effect:'live',recovery:'previous theme, returned recovery_id',fields:{background:'color',foreground:'color',accent:'color',surface:'color',scale:{min:.85,max:1.4},reduced_motion:'boolean'}},{scope:'terminal',actions:['appearance_read','appearance_update'],effect:'next_open'},{scope:'models',actions:['pool','model_update','model_diagnostics','connections','connection_update','response_test','response_save','connection_recovery','connection_restore']},{scope:'context',tool:'memory',actions:['sessions','new_session','clean_context'],owner:'Eyra'}]};
  let fields;
  if(p.scope==='config')fields=Object.fromEntries(Object.entries(spec.defaults()).map(([k,v])=>[k,{...fieldType(k,v),...(spec.FIELD_MAP[k]||{}),...(serverOwnedConfigKeys.has(k)?{readOnly:true}:{}),effect:'next_request'}]));
  else if(p.scope==='profile'){
   const current=profile.validate({});fields=Object.fromEntries(Object.entries(current).map(([k,v])=>[k,{type:typeof v,effect:'live'}]));
   const wall=require('../host/program-wallpaper.cjs');
   fields.programBackgrounds={type:'object',programs:wall.programs,limits:wall.ranges,note:'按程序合并。blur 为 0–32 px，veil 为 0–1，单项 null 恢复跟随，程序 null 清除该程序覆盖'};
   fields.settingsCanvas={type:'array',items:wall.pinKeys,maxItems:24,uniqueItems:true,note:'旧版展示字段，仅兼容历史配置。当前用 programBackgrounds 调节各程序遮罩和模糊。'};
   const layouts=require('../ui/chat-layout-schema.mjs');
   fields.chatLayout={type:'object',fields:layouts.default.filter(f=>!f.legacy)};
   fields.sidebarChatLayout={type:'object',fields:layouts.SIDEBAR_CHAT_LAYOUT};
   fields.roles={type:'object',roles:['matrix','project','execution','subconscious'],fields:['name','avatar','ring'],rings:require('../../../Halo/official/effects.mjs').effectIDs};
   fields.eyraAvatar.format=fields.avatar.format='small PNG data URL; profile_image accepts a local image path';fields.background.format='JPEG data URL';
  }else if(p.scope==='appearance')return {ok:true,scope:p.scope,...look.read(),effect:effect(p.scope,['window'])};
  else if(p.scope==='interface')fields={zoom:{type:'number',minimum:.8,maximum:1.75,step:.05,effect:'live',note:'保存值是偏好。按窗口查看 effective_zoom 和 zoom_source，分别表示实际比例与来源。size_limit 受尺寸限制，parent 继承父窗，mismatch 表示实际值与目标不符'}};
  else if(p.scope==='runtime')fields=runtime.fields;
  else if(p.scope==='prompt')return {ok:true,scope:p.scope,resources:[{id:'self',title:'人格'},{id:'work',title:'工作'},{id:'boundary',title:'安全'}],actions:['inspect'],editable:false,fields:{text:{type:'string',readOnly:true}},effect:effect(p.scope,[])};
  else if(p.scope==='runtime_prompt')return {ok:true,scope:p.scope,resources:require('../host/runtime-prompts.cjs').createRuntimePromptEditor(resources.root()).call({action:'list'}).files,fields:{text:{type:'string',maxBytes:262144}},effect:effect(p.scope,[])};
  else throw error('未知设置 scope：'+p.scope);
  const entries=Object.entries(fields).filter(([k])=>!p.query||k.toLowerCase().includes(String(p.query).toLowerCase())),offset=Math.max(0,Number(p.offset)||0),limit=Math.max(1,Math.min(100,Number(p.limit)||100));
  return {ok:true,scope:p.scope,total:entries.length,offset,fields:Object.fromEntries(entries.slice(offset,offset+limit))};
 }
 async function call(action,p={}){
  if(action==='schema')return schema(p);
  if(action==='diagnostics'){
   const checks=[];for(const scope of scopes.filter(s=>!s.includes('prompt')))try{const a=adapter(scope,p),r=a.read();a.merge(r.settings,{});checks.push({scope,ok:true,version:r.version,source:r.version==='missing'?'defaults':'stored'});}catch(e){checks.push({scope,ok:false,code:e.code||'invalid_settings',error:e.message});}
   const {items,bytes,limit,budget}=history.scan(checks);
   const revisions=items.map(({key,time,...row})=>row);
   return {ok:true,checks,healthy:checks.every(c=>c.ok),revisions,storage:{bytes,limit,budget,over_budget:bytes>budget},network_requests:0};
  }
  if(p.scope==='prompt'&&action!=='inspect')throw error('请用 eyra_prompt 按区编辑','user_owned_prompt');
  const scope=p.scope||'config',a=adapter(scope,p),current=a.read();
  const present=v=>a.present?a.present(v):publicValue(scope,v,redact);
  if(action==='inspect')return {ok:true,scope,resource:p.resource||'',version:current.version,application:require('./settings-observation.cjs').observed(file,scope,current.version),settings:present(current.settings)};
  if(!['validate','apply','restore'].includes(action))throw error('未知自配置操作');
  const actor=specialized?(p.actor==='eyra'?'Eyra':'Sera'):'settings';
  const op=action==='validate'?null:history.operation(action,scope,p,actor);
  if(op?.receipt)return {...op.receipt,version_matches:op.receipt.version===current.version};
  if(typeof p.expected_version!=='string'||p.expected_version!==current.version)return {ok:false,code:'version_conflict',error:'设置已变化，请重新读取后修改',version:current.version};
  let patch=p.patch,restoredFrom='';
  if(action==='restore'){
   const row=history.read(p.recovery_id);if(row.scope!==scope||row.resource!==(p.resource||''))throw error('恢复记录不属于当前设置');
   // The live CAS protects the interval since the most recent inspect. Also
   // check that the object restored is the one left by the original write.
   // A different role in the same pool can legitimately change the file.
   if(specialized){
    if(row.phase&&row.phase!=='saved'||!row.version)throw error('该次写入尚未核验，请先检查当前对象和恢复记录','recovery_pending');
    const scoped=['media','model'].includes(scope)&&row.after_digest;
    if(scoped?hash(current.settings)!==row.after_digest:row.version!==current.version)
     throw error('该对象已被再次修改，未恢复。请先核对当前值和恢复记录','restore_conflict');
   }
   patch={...row.before.settings};
   if(scope==='config')for(const key of row.fields||[]){
    if(roleFields.has(key)&&!Object.hasOwn(patch,key))patch[key]=null;
   }
   restoredFrom=row.id;
  }
  const next=restoredFrom&&a.restore?a.restore(patch):a.merge(current.settings,patch),keys=Object.keys(patch),changed=JSON.stringify(next)!==JSON.stringify(current.settings);
  a.preflight?.(next);
  const preview={ok:true,scope,resource:p.resource||'',version:current.version,changed,fields:keys,effect:effect(scope,keys)};
  if(action==='validate')return {...preview,validated:true,saved:false,settings:present(next)};
  if(!changed)return {...preview,saved:true,effect:{...preview.effect,status:'unchanged'}};
  const before=scope==='config'?{...current,settings:Object.fromEntries(keys.filter(k=>Object.hasOwn(current.settings,k)).map(k=>[k,current.settings[k]]))}:current;
  const recovery=history.stage(scope,p,before,keys,op,actor);
  const recovery_id=recovery.id;
  let saved;
  try{saved=await a.write(next,p.expected_version);}
  catch(e){recovery.abort();throw e;}
  if(saved.ok===false){recovery.abort();return {...saved,saved:false};}
  preview.operation_id=recovery.operation_id;
  let actual;
  try{
   actual=a.read();
   // A newer UI edit can win between CAS and readback. Never bless that
   // newer value as the postimage of this operation or allow restoring over it.
   const changedSinceSave=specialized&&(
    saved.version&&saved.version!==actual.version||
    ['media','model','interface','runtime','connection','eyra_prompt'].includes(scope)&&
      !require('node:util').isDeepStrictEqual(actual.settings,next)
   );
   if(changedSinceSave){
    preview.storage=recovery.finish(saved.version,undefined,'superseded');
    return {...preview,ok:true,saved:true,version:saved.version,recovery_id,verification:'superseded',
     warning:'写后回读与提交不一致，当前值已保留。请先核对，不要重发或直接恢复。'};
   }
   const afterDigest=specialized&&['media','model'].includes(scope)?hash(actual.settings):undefined;
   preview.storage=recovery.finish(actual.version,afterDigest);
   onWrite(cfg.mtime(file));
  }catch(e){
   return {...preview,ok:true,saved:true,version:actual?.version||saved.version,recovery_id,verification:'pending',warning:e.message};
  }
  return {...preview,version:actual.version,saved:true,recovery_id,...(restoredFrom?{restored_from:restoredFrom}:{}),settings:present(actual.settings)};
 }
 return {async call(action,p){try{return await call(action,p);}catch(e){return {ok:false,code:e.code||'invalid_settings',error:e.message,saved:false};}}};
}
module.exports={createSelfSettings,mergeObject,publicValue};
