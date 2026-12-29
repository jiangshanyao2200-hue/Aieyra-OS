'use strict';
// AI-CHAIN: settings.main -> api.models | Sera uses the same validators, CAS writes and history as the UI | models | models.controls
const cfg=require('./config.cjs'),pool=require('./model-pool.cjs'),media=require('./role-media.cjs');
const {createSelfSettings}=require('./self-settings.cjs');
const {modelEditor}=require('./model-setup.cjs');
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const take=(x,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(x,k)).map(k=>[k,x[k]]));
const scopes=['profile','appearance','interface','runtime','config','media','model','connection','eyra_prompt'];
const definitions={
 media:{image:'{mode:follow|off|custom, profile_id?:string}；null 恢复角色默认',video:'同 image。Eyra 只能选 custom 或 off'},
 model:{name:'显示名',protocol:'可选协议见 inspect',path:'相对路径',context:'上下文覆盖值或 null',compact:'压缩阈值',follow_context:'与 context 同用',unlimited_output:'不限输出',parameters:'键和值域见 controls'},
 connection:{name:'显示名',base_url:'同一服务的地址，跨站新密钥由服务商页录入',key_slot:'已有密钥序号，从 1 开始',request_timeout_seconds:'请求超时秒数'},
 eyra_prompt:{text:'按 resource 选择 self 人格、work 工作或 boundary 安全，保存后下次请求生效'}
};
const forbidden=/key|cookie|secret|token_history|password|auth|session|draft|account|api_profiles|provider_connections|role_media|system_prompt|prompt_dir|base_url|_profile[s]?$|_connection[s]?$/i;
const defaults=require('./spec.cjs').defaults();
const permitted=k=>!forbidden.test(k)&&!['__proto__','constructor','prototype'].includes(k);
function page(rows,p){
 const q=String(p.query||'').toLowerCase(),offset=Math.max(0,Math.floor(Number(p.offset)||0)),limit=Math.max(1,Math.min(50,Math.floor(Number(p.limit)||16)));
 const found=q?rows.filter(x=>[x.id,x.name,x.provider,x.model,x.program,x.scope].some(v=>v&&v.toLowerCase().includes(q))):rows;
 return {total:found.length,offset,items:found.slice(offset,offset+limit)};
}
function connectionData(c){
 const keys=[...new Set([...(c.api_key_history||[]),c.api_key].filter(Boolean))];
 const u=new URL(c.base_url);u.search='';u.hash='';u.username='';u.password='';
 return {name:c.name||c.provider,base_url:u.toString().replace(/\/$/,''),request_timeout_seconds:c.request_timeout_seconds??300,key_slot:keys.indexOf(c.api_key)+1,key_count:keys.length};
}
function editableFields(patch,scope){
 if(!object(patch)||!Object.keys(patch).length)throw Error('patch 不能为空');
 for(const k of Object.keys(patch))if(!Object.hasOwn(definitions[scope],k))throw Error('此区域没有字段 '+k);
}
const modelFields=['name','api_protocol','protocol_override','catalog_protocol','endpoint_path','parameters','media_parameters','context_override','compact_at_tokens','compact_preset','tool_validation','response_verified','verified_options','response_observation','parameter_probe','capability_identity','capability_updated_at','capability_source','context_window','context_window_source','vision','tool_calls'];
function modelData(m){return {id:m.id,model:m.model,connection_id:m.connection_id,...take(m,modelFields)};}
function modelView(s,id){
 const e=modelEditor(s,id).editor;
 const {model:m}=e;
 return {...take(m,['id','name','model','kind','enabled','connection_id','context_min','compact_effective_tokens','compact_follows_window','thinking','vision']),
  ...take(e,['protocol','selection','choices','context','context_limit','context_default','compact','output_capped','controls','editable']),path:String(e.path||'').split(/[?#]/)[0]};
}
function connectionEdit(s,id,patch){
 const original=s.provider_connections.find(c=>c.id===id);
 if(!original)throw Error('连接不存在');
 const before=connectionData(original),desired={...before,...patch};
 const keys=[...new Set([...(original.api_key_history||[]),original.api_key].filter(Boolean))];
 if(!Number.isInteger(desired.key_slot)||desired.key_slot<(keys.length?1:0)||desired.key_slot>keys.length)throw Error('请选择此连接已有的 Key 序号');
 if(!Number.isInteger(desired.request_timeout_seconds)||desired.request_timeout_seconds<1||desired.request_timeout_seconds>86400)throw Error('超时秒数超出范围');
 if(typeof desired.name!=='string'||!desired.name.trim()||desired.name.length>120||/[\x00-\x1f\x7f]/.test(desired.name))throw Error('连接名称无效');
 if(typeof desired.base_url!=='string'||/[?#\\\x00-\x1f\x7f]/.test(desired.base_url.trim()))throw Error('新服务地址需在服务商页单独绑定 Key');
 let u,orig;
 try{u=new URL(desired.base_url.trim());orig=new URL(original.base_url);}catch{throw Error('新服务地址需在服务商页单独绑定 Key');}
 if(u.origin!==orig.origin||u.username||u.password||u.search||u.hash)throw Error('新服务地址需在服务商页单独绑定 Key');
 let out=s;
 if(desired.name!==before.name||desired.base_url!==before.base_url)
  out=require('./agent-connections.cjs').edit(s,{id,patch:{name:desired.name,base_url:desired.base_url}});
 const target=out.provider_connections.find(c=>c.id===id);
 target.request_timeout_seconds=desired.request_timeout_seconds;
 if(keys.length)target.api_key=keys[desired.key_slot-1];
 return pool.synchronize(out);
}
// Multiple pages share one configuration file. Check every requested version
// before the first write and let the normal per-store CAS decide at commit.
const pages={
 '个人':['profile'],'外观':['appearance','interface'],'Aieyra API':['config','runtime'],
 '服务商':['connections','connection'],'模型连接':['roles','media','models','model','adapters'],
 '请求记录':['requests','diagnostics'],'提示词':['eyra_prompt'],'更新':['update_status','update_check','update_review']
};
// Disk evidence and live consumption are independent. Only acknowledge the
// specific windows that reported this exact version. A saved model mapping
// alone says nothing about an already running request.
async function delivery(self,action,p,r){
 const write=action==='apply'||action==='restore';
 const current=write?await self.call('inspect',{scope:p.scope,resource:p.resource}):r;
 const expected=write?r.version:p.expected_version;
 const storage=r.verification==='superseded'?'superseded':!current.ok||!current.version||write&&!expected?'unknown':
  expected===undefined?'read_current':current.version===expected?'verified':'superseded';
 const receipt={storage,current_version:current.version,loaded_version:null};
 r.delivery=receipt;
 if(write)r.application=current.application;
 if(storage==='unknown'||storage==='superseded'){
  receipt.activation='unknown';
  receipt.next='重新读取该对象，对比写后版本。不要重复提交。';
  return;
 }
 const app=current.application;
 const consumers=(app?.consumers||[]).filter(c=>c.version===current.version);
 const fields=write?r.fields||[]:p.fields||Object.keys(current.settings||{});
 if(p.scope==='runtime'){
  const schema=require('./settings-runtime.cjs').fields;
  const groups={};
  for(const key of fields){
   if(!Object.hasOwn(schema,key))continue;
   const when=schema[key].effect;
   (groups[when]??=[]).push(key);
  }
  receipt.boundaries=groups;
  const events=Object.keys(groups);
  receipt.activation=events.length===1?events[0]:events.length?'mixed':'unknown';
  if(groups.restart?.length&&write&&r.changed&&!r.replayed)receipt.activation=events.length===1?'pending_restart':'mixed';
  receipt.next=groups.restart?.length?'重启后核对运行实例。保存版本无法证明当前进程已加载。':'按字段生效时机在对应消费程序核对。';
 }else if(['connection','config','model','media','eyra_prompt'].includes(p.scope)){
  receipt.activation='next_request';
  receipt.next='下次请求时核对实际使用的配置。当前请求的加载版本未知。';
 }else{
  receipt.observed_windows=consumers.length;
  if(consumers.length){
   receipt.loaded_version=current.version;
   receipt.activation='observed';
   if(p.scope==='interface'){
    const matches=consumers.filter(c=>Number.isFinite(c.effective_zoom)&&Math.abs(c.effective_zoom-current.settings.zoom)<=.001&&c.zoom_source!=='mismatch');
    receipt.effective_windows=matches.length;
    if(matches.length<consumers.length)receipt.activation=matches.length?'partially_effective':'effective_unconfirmed';
   }
  }else receipt.activation=app?.state==='unavailable'?'unknown':'pending_observation';
  if(p.scope==='appearance'&&fields.includes('window')){
   receipt.next_open=['window'];
   receipt.activation=fields.length===1?'next_open':'mixed';
  }
  if(receipt.activation!=='observed')receipt.next=receipt.next_open?'重新打开窗口后核对尺寸。':'用 verify 查询本次版本及各窗口实际状态，不要重复写入。';
 }
 if(write&&r.verification==='pending')receipt.next='设置已保存，恢复记录或通知仍待核验。请先查 history 和 verify，不要重发。';
}
async function globalSettings(p,invoke){
 const {mode='inspect',targets}=p;
 if(!['inspect','verify','validate','apply'].includes(mode))throw Error('global 请选择 inspect、verify、validate 或 apply');
 if(!Array.isArray(targets)||!targets.length||targets.length>12)throw Error('global 需要 1–12 个 targets');
 const write=mode==='validate'||mode==='apply',seen=new Set(),operations=new Set();
 const rows=targets.map(item=>{
  if(!object(item)||!scopes.includes(item.scope))throw Error('请核对 targets 中的设置区域');
  const row=take(item,['scope','resource','fields','query','limit','offset','expected_version','patch','operation_id']);
  if(!write&&Object.hasOwn(row,'patch'))throw Error('读取设置时不能提交 patch');
  if(write){
   if(row.operation_id!==undefined){
    if(typeof row.operation_id!=='string'||!/^[A-Za-z0-9._:/-]{1,128}$/.test(row.operation_id)||operations.has(row.operation_id))throw Error('每项需使用独立的有效操作编号');
    operations.add(row.operation_id);
   }
   const key=['config','model','connection','media'].includes(row.scope)?'config':
    row.scope==='eyra_prompt'?'prompt/'+(row.resource||'self'):row.scope;
   if(seen.has(key))throw Error('同一配置文件的修改请合并或分次提交，每次先读取最新版本');
   seen.add(key);
  }
  return {...row,actor:p.actor};
 });
 const run=async(row,action)=>{
  try{
   const result=await invoke({...row,action});
   if(!result.ok)return {...take(row,['scope','resource']),...result};
   if(write)delete result.settings;
   else if(result.settings&&Buffer.byteLength(JSON.stringify(result.settings))>8192){
    result.available_fields=Object.keys(result.settings);delete result.settings;
    result.detail='内容较长，用 inspect 和 fields 单独读取';
   }
   return result;
  }catch(e){return {...take(row,['scope','resource']),ok:false,code:e.code||'invalid_settings',error:e.message};}
 };
 const checks=[];
 for(const row of rows)checks.push(await run(row,write?'validate':mode));
 const failures=checks.filter(item=>!item.ok||item.version_matches===false);
 if(failures.length||mode!=='apply'){
  const issue=failures[0];
  return {ok:!issue,mode,phase:write?'validate':mode,saved:false,items:checks,
   ...(issue?{code:issue.code||'version_conflict',error:issue.error||'版本已变化，请重读'}:{})};
 }
 const items=[];
 for(const row of rows){
  const result=await run(row,'apply');items.push(result);
  if(!result.ok||result.verification==='pending'||result.delivery?.storage!=='verified'){
   const pending=rows.slice(items.length).map(r=>({...take(r,['scope','resource','operation_id']),state:'not_attempted'}));
   return {ok:false,mode,phase:'apply',items,code:result.code||'verification_pending',error:result.error||'保存后核验未完成',
    partial:items.some(x=>x.saved&&x.changed),unattempted:pending.length,remaining:pending,
    next:'先核对已保存项的写后版本和恢复编号。仅重做尚未执行的项，失败项先读取当前值。'};
  }
 }
 // Each write has its own CAS. A later write can take long enough for
 // another window to supersede an earlier one. Re-read those versions
 // without replaying any mutation or returning the new settings.
 let issue;
 for(let i=0;i<items.length-1;i++){
  const item=items[i];
  const check=await run({...take(rows[i],['scope','resource','actor']),expected_version:item.version},'verify');
  item.version_matches=check.ok?check.version_matches:null;
  if(item.version_matches===true)continue;
  delete item.application;
  item.delivery=check.delivery||{storage:'unknown',activation:'unknown',loaded_version:null};
  issue??=check.ok?'version_conflict':'verification_pending';
 }
 if(issue)return {ok:false,mode,phase:'verify',code:issue,items,partial:items.some(x=>x.saved&&x.changed),unattempted:0,remaining:[],
  error:'部分设置在后续保存期间已变化或无法核验。',
  next:'请按各项保存版本和恢复编号重新核对。不要重发整批设置或覆盖其他窗口的改动。'};
 return {ok:true,mode,phase:'apply',saved:true,items};
}
function createSera(options){
 const {file,save}=options;
 function specialized(scope,p){
  if(!Object.hasOwn(definitions,scope))return;
  const id=p.resource;
  if(scope==='eyra_prompt'){
   const editor=require('./role-profile.cjs').createRoleProfile(file);
   let folder;
   return {read(){
    const r=editor.call({builtin:'eyra',action:'read'}),item=r.prompts.find(x=>x.id===(id||'self'));
    if(!item)throw Error('未知提示词分区：'+String(id));
    folder=r.prompt_directory;
    return {version:item.version,settings:{text:item.text}};
   },merge:(_,patch)=>{
    editableFields(patch,scope);
    if(typeof patch.text!=='string'||Buffer.byteLength(patch.text)>65536)throw Error('提示词需为 64 KiB 以内的文字');
    return {text:patch.text};
   },write:(next,version)=>editor.call({builtin:'eyra',action:'save',prompt_directory:folder,prompts:[{id:id||'self',version,text:next.text}]})};
  }
  let s,role;
  const profile=current=>current.api_profiles.find(x=>x.id===id);
  const connection=current=>current.provider_connections.find(x=>x.id===id);
  function project(current){
   if(scope==='media')return media.selections(current,role);
   if(scope==='connection'){
    if(!connection(current))throw Error('连接已移除');
    return connectionData(connection(current));
   }
   if(!profile(current))throw Error('模型已移出模型池');
   return modelData(profile(current));
  }
  function draft(next){
   const d=structuredClone(s);
   if(scope==='media')return media.assign(d,role,next);
   if(scope==='connection')return connectionEdit(d,id,next);
   const m=profile(d);
   if(!m||m.model!==next.model||m.connection_id!==next.connection_id||m.id!==next.id)throw Error('该模型绑定已更换，请重新选择');
   for(const k of modelFields){if(Object.hasOwn(next,k))m[k]=next[k];else delete m[k];}
   return pool.synchronize(d);
  }
  return {
   read(){
    const loaded=cfg.load(file);
    s=pool.migrate(loaded.settings);
    if(scope==='media')role=media.contact(file,id);
    return {version:loaded.version,settings:project(s)};
   },
   merge:(_,patch)=>{
    editableFields(patch,scope);
    if(scope==='media')return media.merge(s,role,patch);
    if(scope==='connection')return project(connectionEdit(structuredClone(s),id,patch));
    if(patch.parameters!==undefined&&!object(patch.parameters))throw Error('parameters 必须为对象');
    if(patch.follow_context!==undefined&&(!Object.hasOwn(patch,'context')||typeof patch.follow_context!=='boolean'))throw Error('follow_context 需要与 context 一起设置');
    if(patch.unlimited_output!==undefined&&typeof patch.unlimited_output!=='boolean')throw Error('unlimited_output 需为布尔值');
    return project(modelEditor(structuredClone(s),id,patch).settings);
   },
   restore:prior=>{
    if(scope==='media')return media.merge(s,role,prior);
    return project(draft(prior));
   },
   preflight(next){
    const candidate=draft(next);
    pool.clearSubconscious(candidate);
    const errors=require('./spec.cjs').validate(candidate,{requireKey:false});
    if(errors.length)throw Error(errors.join('\n'));
   },
   write:(next,version)=>save(draft(next),version),
   present:next=>scope==='model'?modelView(draft(next),id):scope==='media'?{...next,...media.describe(draft(next),role)}:next
  };
 }
 const self=createSelfSettings({...options,specialized});
 async function invoke(p){
  if(!object(p))throw Error('设置参数应为对象');
  const {action,scope}=p;
  if(action==='global')return globalSettings(p,invoke);
  if(action==='overview')return {ok:true,scopes,pages,global:{modes:['inspect','verify','validate','apply'],targets:'1–12 组 scope、resource?、fields?，修改需各自 expected_version 与 patch，配置与模型连接共用文件'},actions:['global','roles','models','connections','schema','inspect','validate','apply','verify','history','restore','diagnostics','requests','update_status','update_check','update_review','adapters','adapter_preview','adapter_apply','adapter_reset'],resource:{media:'roles.id',model:'models.id',connection:'connections.id',eyra_prompt:['self','work','boundary']},write:['expected_version','patch','operation_id?'],restore:['expected_version','recovery_id'],filters:['query','offset','limit','fields'],network_requests:0};
  if(action==='requests'){
   // Same local ledger as Settings. Avoid user content or session identifiers.
   const ledger=require('../host/request-records.cjs'),dir=require('./paths.cjs').dataDir(file);
   const rows=ledger.local(dir,{model:p.model,role:p.role,start:p.start,end:p.end,page:p.page,page_size:Math.min(30,Math.max(1,Math.floor(p.limit)||10))});
   const x=rows.filtered;
   return {ok:true,network_requests:0,total:rows.total,page:rows.page,summary:x,
    items:rows.rows.map(row=>take(row,['at','role','model','kind','reported','estimated','input','cached','output','reasoning','duration_ms','timing']))};
  }
  if(['roles','models','connections'].includes(action)){
   const loaded=cfg.load(file),s=pool.migrate(loaded.settings);
   let rows;
   if(action==='roles')rows=media.contacts(file).map(r=>media.describe(s,r));
   if(action==='models')rows=s.api_profiles.map(m=>({...take(m,['id','name','model','provider','connection_id','api_protocol']),kind:pool.kindOf(m),enabled:m.enabled!==false}));
   if(action==='connections')rows=s.provider_connections.map(c=>({...take(c,['id','provider']),enabled:c.enabled!==false,...connectionData(c)}));
   return {ok:true,version:loaded.version,...page(rows,p)};
  }
  if(action==='diagnostics'||action==='history'){
   const d=await self.call('diagnostics',{});
   if(!d.ok)return d;
   if(action==='history')return {ok:true,...page(d.revisions.filter(x=>scopes.includes(x.scope)&&(!scope||x.scope===scope)&&(!p.resource||p.resource===x.resource)&&!(x.scope==='config'&&(!Array.isArray(x.fields)||x.fields.some(k=>!permitted(k))))),p)};
   const {settings:s}=cfg.load(file);
   const warnings=[];
   for(const r of media.contacts(file)){
    for(const [kind,v]of Object.entries(media.describe(s,r).effective))if(['missing','disabled'].includes(v.state))warnings.push({role_id:r.id,kind,state:v.state});
   }
   return {ok:true,checks:d.checks,storage:d.storage,healthy:d.healthy&&!warnings.length,network_requests:0,media_issues:page(warnings,p)};
  }
  if(!scopes.includes(scope))throw Error('请先用 overview 查看设置区域');
  if(action==='schema'){
   if(Object.hasOwn(definitions,scope))return {ok:true,scope,fields:definitions[scope]};
   const r=await self.call('schema',{scope,query:p.query,offset:p.offset,limit:p.limit||16});
   if(scope==='config'&&r.fields)r.fields=take(r.fields,Object.keys(r.fields).filter(permitted));
   if(scope==='appearance')delete r.settings;
   return r;
  }
  if(!['inspect','validate','apply','verify','restore'].includes(action))throw Error('未知设置动作');
  if(['connection','model','media'].includes(scope)){
   if(typeof p.resource!=='string'||!p.resource||p.resource.length>200)throw Error('请先选择 resource');
  }else if(scope==='eyra_prompt'){
   if(!['self','work','boundary'].includes(p.resource||'self'))throw Error('请选择 self、work 或 boundary');
   p={...p,resource:p.resource||'self'};
  }else if(p.resource)throw Error('当前区域无需 resource');
  if(p.fields!==undefined&&(!Array.isArray(p.fields)||!p.fields.length||p.fields.length>40||p.fields.some(k=>typeof k!=='string'||['__proto__','prototype','constructor'].includes(k))))throw Error('fields 需为 1–40 个字段名');
  if(action==='apply'||action==='validate'){
   if(!object(p.patch)||!Object.keys(p.patch).length)throw Error('patch 不能为空');
   if(scope==='config'&&Object.keys(p.patch).some(k=>!permitted(k)))throw Error('请使用专用区域修改模型、连接或提示词');
  }
  if(action==='restore'&&scope==='config'){
   if(typeof p.recovery_id!=='string'||!p.recovery_id)throw Error('恢复记录无效');
   const history=require('./settings-recovery.cjs').createRecovery(require('./paths.cjs').privatePath(file,'settings_revisions'));
   const row=history.read(p.recovery_id);
   if(row.scope!=='config'||row.resource!==(p.resource||''))throw Error('恢复记录不属于当前设置');
   const keys=[...(Array.isArray(row.fields)?row.fields:[]),...Object.keys(row.before?.settings||{})];
   if(!keys.length||keys.some(k=>!permitted(k)))throw Error('请使用专用区域修改模型、连接或提示词');
  }
  const r=await self.call(action==='verify'?'inspect':action,p);
  if(!r.ok)return {ok:false,code:r.code||'invalid_settings',error:r.error||r.errors?.[0]||'设置操作失败',version:r.version,saved:false};
  if(action==='verify')r.version_matches=p.expected_version===undefined?null:r.version===p.expected_version;
  if(action!=='validate')await delivery(self,action,p,r);
  if(r.settings){
   if(scope==='config')r.settings=take(r.settings,Object.keys(r.settings).filter(k=>permitted(k)&&Object.hasOwn(defaults,k)));
   if(p.fields){
    const missing=p.fields.filter(k=>!Object.hasOwn(r.settings,k));
    if(missing.length)r.unavailable_fields=missing;
    r.settings=take(r.settings,p.fields);
   }else if(['apply','validate','restore'].includes(action)&&['config','profile','appearance','runtime'].includes(scope)){
    r.settings=take(r.settings,r.fields);
   }else if(['config','runtime','appearance'].includes(scope)){
    const keys=Object.keys(r.settings).filter(k=>!p.query||k.toLowerCase().includes(String(p.query).toLowerCase()));
    const start=Math.max(0,Number(p.offset)||0);
    r.total=keys.length;r.offset=start;r.settings=take(r.settings,keys.slice(start,start+Math.min(50,Math.max(1,Number(p.limit)||16))));
   }
  }
  return r;
 }
 return async p=>{
  try{return await invoke(p);}catch(e){return {ok:false,code:e.code||'invalid_settings',error:e.message,saved:false};}
 };
}
module.exports={createSera};
