// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: $; names; withoutOfficial; setupConnection
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/connection.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

const $=id=>document.getElementById(id);
import {reportSystemError} from './feedback.mjs';
import { setupAccount } from './account.mjs';
import { setupProviders } from './providers-page.mjs';
import { openModelEditor } from './model-editor.mjs';
import { el, modelSelect, protocolSelect, protocolName } from './pool-ui.mjs';
import { compactPosition, compactValue, compactLabel, compactHint, compactStep, parseCompact, formatTokens, officialWindow, windowHint } from './model-context.mjs';
import { bindTidyRange } from './tidy-range.mjs';

// 保存、失败与重试共用一条反馈。重试时取消上一次复原，避免覆盖新的结果。
export async function saveWithFeedback(button,save){
 if(button.disabled||button.getAttribute('aria-busy')==='true')return false;
 clearTimeout(button._flash);
 button.dataset.label??=button.textContent;
 button.dataset.saved='saving';
 button.setAttribute('aria-busy','true');
 button.textContent='保存中';
 button.disabled=true;
 let ok=false;
 try{
  ok=!!(await save(button.dataset.save));
  return ok;
 }finally{
  button.removeAttribute('aria-busy');
  button.disabled=false;
  button.dataset.saved=String(ok);
  button.textContent=ok?'已保存':'未保存';
  button._flash=setTimeout(()=>{
   delete button.dataset.saved;
   button.textContent=button.dataset.label;
  },ok?1600:2600);
 }
}
// 设置 · 模型（2026-10-14）：Aieyra API、服务商、模型连接三页。用户只配模型池和基础模型，其余交给 Agent。
// 三页共用一份后端视图（src/model-setup.cjs 的 view）；每次修改带版本号，改完整页重画。
const names={enabled:'开启',disabled:'关闭',none:'关闭',minimal:'极低',low:'低',medium:'中',high:'高',xhigh:'极高',max:'最高',ultra:'极致',auto:'自动',adaptive:'自适应',true:'开启',false:'关闭'};
function withoutOfficial(view){
 const connections=view.connections.filter(c=>c.source!=='aieyra');
 const models=view.models.filter(m=>m.source!=='aieyra');
 const retained=new Set(models.map(m=>m.id));
 const roles={...view.roles};
 for(const key of ['matrix_profile','subconscious_profile','vision_profile','execution_profile','video_profile']){
  if(!retained.has(roles[key]))roles[key]='';
 }
 for(const key of ['matrix_alternates','image_profiles'])roles[key]=roles[key].filter(id=>retained.has(id));
 roles.image_generation_enabled=roles.image_profiles.length>0;
 return {...view,connections,models,roles};
}
// AI-NODE: api.models | 服务商与模型连接 | #link-matrix | eyra.model, eyra.chat, models.controls, models.key-switch, foundation.save
export function setupConnection(api,check,onSaved){
 let mediaOwner='eyra',view=null,version='',loading=null,busy=false,contextSaving=null,accountID='',accountRevision=0;
 const contextPending=new Map(),contextFailures=new Map();
 const pages={};
 function receive(r,paint,notify){
  const mainBefore=view?.roles.matrix_profile;
  view=accountID?r:withoutOfficial(r);version=r.version;
  if(paint)paintAll();
  if(notify&&mainBefore!==undefined&&mainBefore!==view.roles.matrix_profile)void onSaved?.({quiet:true});
 }
 // 每次修改都表达用户的意图（加入、移除、指定），不依赖旧页面状态；配置在别处刚写过时重新读取后自动再试一次。
 async function call(p,retry=true,paint=true){
  const revision=accountRevision;
  let r=await api.onboard({action:'pool',...(p.op==='view'||p.op==='catalog'?{}:{expected_version:version}),...p});
  if(revision!==accountRevision)return r;
  if(r?.ok===false&&r.code==='version_conflict'){await load(paint);if(retry&&revision===accountRevision)return call(p,false,paint);throw Object.assign(Error('配置刚刚在别处改过，已重新读取，请再试一次'),{code:'version_conflict'});}
  check(r);
  if(r.version)version=r.version;
  if(r.models&&r.connections)receive(r,paint,true);
  return r;
 }
 async function load(paint=true,refresh=false){
  if(loading)return loading;
  const revision=accountRevision,baseline=version;
  const task=Promise.resolve().then(async()=>{
   const r=await api.onboard({action:'pool',op:'view'});
   if(revision!==accountRevision||baseline!==version)return;
   check(r);
   // Reopening a retained pane must discover writes from other OS surfaces.
   // An unchanged version keeps live inputs, focus and unsaved edits intact.
   if(!refresh||!view||r.version!==baseline||JSON.stringify(r.media_roles)!==JSON.stringify(view.media_roles))receive(r,paint,false);
  }).finally(()=>{if(loading===task)loading=null;});
  loading=task;return task;
 }
 function accountChanged(id){
  if(id===accountID)return;
  accountID=id;
  const revision=++accountRevision,started=!!view||!!loading;
  loading=null;
  if(view){view=withoutOfficial(view);paintAll();}
  if(started)void load().catch(error=>{if(revision===accountRevision)setStatus('aieyra-status',error.message,true);});
 }
 async function remove(m,statusId){
  try{await call({op:'remove',id:m.id});setStatus(statusId,'已移出 '+m.name);}catch(e){setStatus(statusId,e.message,true);}
 }
 function setStatus(id,text,error=false){const n=$(id);if(!n)return;if(error)reportSystemError(text,n);else n.textContent=text||'';}
 // 保存：每次修改已经带版本号落盘；这里重新读取一次确认落盘内容。反馈就在按钮上（变成“已保存”），不另弹提示。
 async function save(statusId){
  try{while(contextSaving)await contextSaving;if(contextFailures.size)throw Error([...contextFailures.values()][0]);await load();setStatus(statusId,'');void onSaved?.({quiet:true});return true;}catch(e){setStatus(statusId,e.message,true);return false;}
 }
 const ctx={view:()=>view,call,remove,save,accountChanged,editModel:model=>openModelEditor({model,call,
  opener:()=>document.querySelector('.pool-chip[data-profile="'+CSS.escape(model.id)+'"] .pool-edit'),onSaved:()=>onSaved?.({quiet:true})})};
 for(const button of document.querySelectorAll('[data-clear-source]'))button.onclick=async()=>{
  if(button.disabled)return;const source=button.dataset.clearSource,status=source==='aieyra'?'aieyra-status':'providers-status';
  const count=view?.models.filter(m=>m.source===source).length||0;if(!count){setStatus(status,'模型池已为空');return;}
  button.disabled=true;
  try{
   const {confirmDialog}=await import('./contacts.mjs');
   if(!await confirmDialog({title:'清空'+(source==='aieyra'?' Aieyra ':'服务商')+'模型池？',body:'移出 '+count+' 个模型，保留账号、Key 和连接。',action:'清空'}))return;
   while(contextSaving)await contextSaving;
   await call({op:'clear',source});setStatus(status,'已清空模型池');void onSaved?.({quiet:true});
  }catch(error){setStatus(status,error.message,true);}finally{button.disabled=false;}
 };
 for(const button of document.querySelectorAll('#onboarding .settings-save[data-save]'))button.addEventListener('click',()=>saveWithFeedback(button,save));
 pages.account=setupAccount(api,check,ctx);
 // AI-CHAIN: api.models -> api.providers | 装配服务商列表
 pages.providers=setupProviders(ctx);
 // —— 模型连接页 ——
 const providerName=m=>view.connections.find(c=>c.id===m.connection_id)?.name||'';
 const byId=id=>view.models.find(m=>m.id===id);
 const kindOf=m=>m.video_verified||m.kind==='video'?'video':m.kind==='image'?'image':'chat';
 const fieldsFor=(model,kind)=>model?.media?.[kind] || (model&&kindOf(model)===kind?model:null);
 const selectableModels=()=>view.models.filter(m=>m.enabled!==false).map(m=>({...m,provider_name:providerName(m)}));
 const syncButton=$('model-metadata-sync');
 const templateChoices=new Set();
 let syncReset;
 if(syncButton)syncButton.onclick=async()=>{
  if(syncButton.disabled)return;
  clearTimeout(syncReset);$('model-sync-summary').textContent='';
  const revision=accountRevision;
  syncButton.disabled=true;
  syncButton.setAttribute('aria-busy','true');
  syncButton.textContent='正在获取…';
  setStatus('links-status','');
  try{
   const {fetch_token}=await call({op:'metadata_fetch',sources:['models.dev','openrouter'],fields:['parameters','pricing']});
   if(revision!==accountRevision)return;
   syncButton.textContent='正在同步…';
   await contextSaving;
   if(revision!==accountRevision)return;
   const {metadata_sync:stats}=await call({op:'metadata_sync',fetch_token});
   if(revision!==accountRevision)return;
   const incomplete=stats.sources.some(source=>!source.ok);
   syncButton.textContent=stats.matched?(incomplete?'部分同步成功':'同步成功'):'暂无匹配参数';
   $('model-sync-summary').textContent=`${stats.parameterMatched} 个模型已同步，${stats.total-stats.parameterMatched} 个未获取参数`+(incomplete?' · 部分目录未连接':'');
  }catch(error){
   if(revision===accountRevision){syncButton.textContent='同步失败';setStatus('links-status',error.message,true);}
  }finally{
   syncButton.disabled=false;
   syncButton.removeAttribute('aria-busy');
   syncReset=setTimeout(()=>{syncButton.textContent='同步模型参数';$('model-sync-summary').textContent='';},5000);
  }
 };
 async function apply(patch,text){
  if(busy)return;busy=true;await contextSaving;
  const host=$('links-body');if(host)host.dataset.busy='true';
  try{await call({op:'roles',...patch},!patch.role_id,false);setStatus('links-status',text||'已保存');}catch(e){setStatus('links-status',e.message,true);}
  finally{busy=false;if(host)delete host.dataset.busy;paintLinks();}
 }
 // AI-SPEC: model.parameter-paint | 参数切换就地更新并静默同步，不在读回前重建整树 | 知识库/共识/模块/M06-模型连接服务商与API账本.md
 async function saveParam(op,model,key,value,kind,{inPlaceGroup=null,inPlaceValue=null}={}){
  if(busy)return;
  if(contextSaving)await contextSaving;
  const focused=document.activeElement,label=focused?.matches('#links-body input')?focused.getAttribute('aria-label'):null;
  let moved=false;
  const leave=()=>{moved=true;};
  if(label){document.addEventListener('focusin',leave);document.addEventListener('pointerdown',leave);document.addEventListener('keydown',leave);}
  busy=true;
  const host=$('links-body');if(host)host.dataset.busy='true';
  let prevChecked=null;
  if(inPlaceGroup){
   prevChecked=[...inPlaceGroup.querySelectorAll('[role=radio]')].map(b=>[b,b.getAttribute('aria-checked')]);
   for(const [b] of prevChecked)b.setAttribute('aria-checked',String(b.dataset.value===String(inPlaceValue??'')));
  }
  let ok=false;
  try{
   // Defer full DOM rebuild until after save; for in-place radio groups, avoid destroying DOM at all if structure is unchanged.
   await call({op,id:model.id,key,value,...(kind?{kind}:{})},true,!inPlaceGroup);
   ok=true;
   setStatus('links-status','已保存');
  }catch(e){
   if(prevChecked)for(const [b,old] of prevChecked)b.setAttribute('aria-checked',old);
   setStatus('links-status',e.message,true);
  }finally{
   busy=false;
   if(host)delete host.dataset.busy;
   if(!inPlaceGroup||!ok)paintLinks();
   else{
    // Sync active state cleanly against returned view without destroying DOM nodes.
    const nextModel=byId(model.id),nextFields=fieldsFor(nextModel,kind||'chat');
    const actual=op==='thinking'?nextFields?.thinking?.value:nextFields?.parameters?.find(p=>p.key===key)?.value;
    const inactive=op==='thinking'&&nextFields?.thinking?.inactive;
    for(const b of inPlaceGroup.querySelectorAll('[role=radio]')){
     b.setAttribute('aria-checked',String(!inactive&&String(actual??'')===b.dataset.value));
    }
   }
   if(label){
    document.removeEventListener('focusin',leave);document.removeEventListener('pointerdown',leave);document.removeEventListener('keydown',leave);
    if(!moved&&[document.body,document.documentElement].includes(document.activeElement)){
     const next=[...$('links-body').querySelectorAll('input')].find(n=>n.getAttribute('aria-label')===label);
     if(next&&!next.disabled&&next.getClientRects().length)next.focus({preventScroll:true});
    }
   }
  }
 }
 // Keep the live range node while writes are in flight. Coalesce only pending
 // targets; a later drag is always saved after the earlier request completes.
 function saveContext(model,value,mode='custom'){
  contextPending.set(model.id,{value,mode});
  if(contextSaving)return contextSaving;
  contextSaving=(async()=>{
   while(contextPending.size){
    const [id,target]=contextPending.entries().next().value;contextPending.delete(id);
    try{await call({op:'context',id,key:'compact_at_tokens',value:target.value,mode:target.mode},true,false);contextFailures.delete(id);setStatus('links-status',contextPending.size?'正在保存…':'已保存');}
    catch(error){const text=error.message+'；当前选择已保留，请再次调整以重试。';contextFailures.set(id,text);setStatus('links-status',text,true);}
   }
  })().finally(()=>{contextSaving=null;});
  return contextSaving;
 }
 // 档位（思考、开关、枚举）：一排胶囊，直接点选；"自动/默认"在最前。
 function segments(label,options,value,onPick,inactive=false){
  const group=el('div',{class:'param-seg',role:'radiogroup','aria-label':label});
  for(const [v,text] of options){
   const on=!inactive&&String(value??'')===v;
   group.append(el('button',{type:'button',role:'radio','aria-checked':String(on),class:'param-seg-item',dataset:{value:v},disabled:busy,onclick:event=>{if(event.currentTarget.getAttribute('aria-checked')!=='true')onPick(v,group);}},text));
  }
  return group;
 }
 // 数值：拉条 + 右边数值；"默认"表示交给服务商，点数值旁的 × 回到默认。
 function slider(label,f,onSave){
  const num=v=>v===''||v===null||v===undefined?null:Number(v);
  const min=Number.isFinite(f.min)?f.min:0,max=Number.isFinite(f.max)?Math.min(f.max,f.key==='seed'?99999:f.max):1;
  const step=f.type==='integer'?1:max-min<=2?.01:.1,current=num(f.value);
  const range=el('input',{type:'range',min:String(min),max:String(max),step:String(step),value:String(current??min),'aria-label':label,disabled:busy});
  // AI-CHAIN: api.models -> lib.range | 连接参数滑条
  bindTidyRange(range,{integer:f.type==='integer'});
  if(f.key==='reasoning_budget'){
   const exact=el('input',{type:'number',min:String(min),max:String(max),step:String(step),value:current===null?'':String(current),placeholder:'默认','aria-label':label+' token 数',disabled:busy});
   const fill=()=>range.style.setProperty('--fill',((Number(range.value)-min)/(max-min||1)*100)+'%');fill();
   range.addEventListener('input',()=>{exact.value=range.value;fill();});
   const save=()=>{if(exact.checkValidity())void onSave(exact.value);else exact.reportValidity();};
   range.addEventListener('change',save);exact.addEventListener('change',save);
   const reset=current===null?null:el('button',{type:'button',class:'param-reset','aria-label':label+' 恢复默认',title:'恢复默认',disabled:busy,onclick:()=>onSave('')},'×');
   return el('div',{class:'param-slider param-budget',dataset:{set:String(current!==null)}},range,exact,reset);
  }
  const out=el('output',{class:'param-value',text:current===null?'默认':String(current)});
  const fill=()=>range.style.setProperty('--fill',((Number(range.value)-min)/(max-min||1)*100)+'%');
  fill();
  range.addEventListener('input',()=>{out.textContent=String(Number(range.value));out.dataset.set='true';fill();});
  range.addEventListener('change',()=>onSave(range.value));
  const reset=current===null?null:el('button',{type:'button',class:'param-reset','aria-label':label+' 恢复默认',title:'恢复默认',disabled:busy,onclick:()=>onSave('')},'×');
  return el('div',{class:'param-slider',dataset:{set:String(current!==null)}},range,out,reset);
 }
 // The slider stores a target. Show the saved, budget-limited trigger on hover.
 function contextRow(model,label){
  if(!model)return null;
  let follows=model.compact_follows_window===true;
  let value=follows?model.compact_window:model.compact_at_tokens??200000;
  const saved=value,maxWin=officialWindow(model);
  const range=el('input',{type:'range',min:'0',max:'1000',step:'any',value:String(compactPosition(value)), 'aria-label':label+' 上下文压缩',disabled:busy,dataset:{param:'compact_at_tokens'}});
  const number=el('button',{type:'button',class:'range-value range-value-btn',title:'点击自定义输入上下文压缩阈值',disabled:busy,'aria-label':label+' 自定义上下文压缩数值'});
  const editor=el('input',{type:'text',class:'range-inline-edit',hidden:true,spellcheck:'false',autocomplete:'off','aria-label':label+' 输入上下文压缩数值（如 200K 或 1M）'});
  const maxBadge=maxWin>0?el('span',{class:'context-max-badge',title:windowHint(maxWin),text:'Max '+formatTokens(maxWin)}):null;
  const control=el('div',{class:'context-slider'},range,number,editor,maxBadge);
  const paint=()=>{
   range.style.setProperty('--fill',Number(range.value)/Number(range.max)*100+'%');
   const text=compactLabel(value,follows);
   number.title=compactHint(value,follows,value===saved&&follows===!!model.compact_follows_window?model.compact_effective_tokens:null);
   number.setAttribute('aria-label',label+' 压缩目标 '+text);
   number.textContent=text;
   number.value=text;
   range.setAttribute('aria-valuetext',text);
  };
  paint();
  const commitInline=()=>{
   if(editor.hidden)return;
   const parsed=editor.value===editor.dataset.initial?null:parseCompact(editor.value);
   editor.hidden=true;
   number.hidden=false;
   if(parsed!==null&&(parsed!==value||follows)){
    follows=false;value=parsed;
    range.value=String(compactPosition(value));
    paint();
    void saveContext(model,value,'custom');
   }
  };
  number.onclick=()=>{
   if(busy)return;
   editor.value=editor.dataset.initial=value?compactLabel(value):'0';
   number.hidden=true;
   editor.hidden=false;
   editor.focus({preventScroll:true});
   editor.select();
  };
  editor.addEventListener('keydown',event=>{
   if(event.key==='Enter'){event.preventDefault();commitInline();}
   else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();editor.hidden=true;number.hidden=false;number.focus({preventScroll:true});}
  });
  editor.addEventListener('blur',commitInline);
  range.addEventListener('input',()=>{follows=false;value=compactValue(Number(range.value));paint();});
  range.addEventListener('change',()=>void saveContext(model,value,'custom'));
  range.addEventListener('keydown',event=>{
   const next=compactStep(value,event.key);if(next===null)return;
   event.preventDefault();if(next===value&&!follows)return;
   follows=false;value=next;
   range.value=String(compactPosition(value));paint();void saveContext(model,value,'custom');
  });
  return el('div',{class:'param-row context-row'},el('span',{class:'param-name',text:'上下文压缩'}),el('div',{class:'context-controls'},control));
 }
 // 一个参数一行：名称在左，控件紧挨在右（思考的档位就在"思考"旁边，不另起一排）。
 function paramRows(model,label,kind){
  const rows=[];
  const fields=fieldsFor(model,kind);
  const t=fields?.thinking;
  if(t){
   const budget=t.type==='integer',control=budget?slider(label+' 思考预算',t,v=>saveParam('thinking',model,t.key,v)):segments(label+' 思考',[['','自动'],...t.values.map(v=>[String(v),(t.key==='reasoning_effort'?String(v).toUpperCase():names[String(v)]||String(v))])],t.value,(v,group)=>saveParam('thinking',model,t.key,v,kind,{inPlaceGroup:group,inPlaceValue:v}),t.inactive);
   rows.push(el('div',{class:'param-row'},el('span',{class:'param-name',text:budget?'思考预算':t.key==='reasoning_effort'?'思考强度':'思考'}),t.hint?el('div',{},control,el('small',{class:'param-context-hint',text:t.hint})):control));
  }else if(fields?.thinking_always)rows.push(el('div',{class:'param-row'},el('span',{class:'param-name',text:'思考'}),el('span',{class:'param-context-hint',text:'始终开启'})));
  if(kind==='chat'&&model?.protocol_choices?.length>1){
   const inherit=model.protocol_override?'跟随服务商':'跟随服务商 · '+protocolName(model.api_protocol);
   const select=protocolSelect(label+' 接口协议',model.protocol_override,model.protocol_choices,inherit);
   select.disabled=busy;select.addEventListener('change',()=>saveParam('protocol',model,'api_protocol',select.value));
   rows.push(el('label',{class:'param-row'},el('span',{class:'param-name',text:'接口协议'}),select));
  }
  for(const f of fields?.parameters||[]){
   const change=(v,group)=>saveParam('param',model,f.key,v,kind,group?{inPlaceGroup:group,inPlaceValue:v}:{});
   const control=f.type==='enum'||f.type==='boolean'
    ?segments(label+' '+f.label,[['','默认'],...f.values.map(v=>[String(v),names[String(v)]||String(v)])],f.value,change)
    :slider(label+' '+f.label,f,change);
   rows.push(el('div',{class:'param-row'},el('span',{class:'param-name',text:f.label}),control));
  }
  const context=kind==='chat'&&contextRow(model,label);if(context)rows.push(context);
  return rows;
 }
 function modelBox(title,select,model,role){
  const kind=role==='matrix'?'chat':role;
  const params=kind==='chat'?paramRows(model,title,kind):[];
  const templateId='link-template-'+role;
  const current=fieldsFor(model,kind)?.parameter_template || '';
  const candidates=model?view.models.filter(m=>m.id!==model.id&&kindOf(m)===kind&&!fieldsFor(m,kind)?.parameter_template):[];
  const key=kind+':'+(model?.id||'');
  const enabled=!!model&&(!!current||templateChoices.has(key));
  async function saveTemplate(value){
   if(busy||!model)return;
   busy=true;
   try{
    await contextSaving;
    await call({op:'parameter_template',id:model.id,kind,template_id:value});
    setStatus('links-status','已保存');
   }catch(error){setStatus('links-status',error.message,true);}
   finally{busy=false;paintLinks();}
  }
  const roleControl=el('div',{class:'link-control'},select||el('span',{class:'link-unavailable',text:'暂无可用模型'}));
  const roleRow=el('div',{class:'link-row'},el('span',{class:'link-name',text:title}),roleControl);
  if(!model)return el('div',{class:'links-area role-box'},roleRow);
  const track=el('span',{class:'template-switch-track','aria-hidden':'true'},el('span',{class:'template-switch-thumb'}));
  const toggle=el('button',{type:'button',class:'template-toggle',role:'switch','aria-label':title+' 套用参数','aria-checked':String(enabled),'aria-controls':templateId+'-slot',disabled:busy},
   el('span',{class:'template-toggle-label',text:'套用参数'}),track);
  const slotInner=el('div',{class:'model-template-inner'});
  const slot=el('div',{id:templateId+'-slot',class:'model-template',hidden:!enabled,dataset:{open:String(enabled)}},slotInner);
  const controls=el('div',{class:'model-role-controls',dataset:{template:String(enabled)}},
   slot,toggle);
  let closeTimer=0;
  function showTemplate(){
   const template=modelSelect({id:templateId,label:title+' 套用参数',empty:'选择参数模型',disabled:busy,
    models:candidates.map(m=>({...m,provider_name:providerName(m)})),value:current,onChange:saveTemplate});
   if(current&&template.value!==current){
    const saved=new Option(byId(current)?.name||current,current);saved.disabled=true;template.append(saved);template.value=current;
   }
   slotInner.replaceChildren(template);
  }
  if(enabled)showTemplate();
  toggle.onclick=()=>{
   if(busy)return;
   clearTimeout(closeTimer);closeTimer=0;
   const open=toggle.getAttribute('aria-checked')!=='true';
   controls.dataset.template=String(open);
   toggle.setAttribute('aria-checked',String(open));
   if(open){
    templateChoices.add(key);
    if(!slotInner.firstChild)showTemplate();
    slot.hidden=false;slot.inert=false;
    slot.dataset.open='false';
    void slot.offsetWidth;
    slot.dataset.open='true';
    return;
   }
   templateChoices.delete(key);
   slot.dataset.open='false';
   slot.inert=true;
   const reduced=document.body.classList.contains('reduce-motion')||matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
   const finish=()=>{
    if(slot.dataset.open==='true')return;
    slot.hidden=true;slot.inert=false;slotInner.replaceChildren();
    if(current)void saveTemplate('');
   };
   if(reduced){finish();return;}
   let done=false;
   const settle=()=>{if(done)return;done=true;clearTimeout(closeTimer);slot.removeEventListener('transitionend',onEnd);finish();};
   const onEnd=event=>{if(event.target===slot&&event.propertyName==='grid-template-columns')settle();};
   slot.addEventListener('transitionend',onEnd);
   closeTimer=setTimeout(settle,320);
  };
  const value=roleControl;
  const inline=el('div',{class:'role-inline'});
  value.replaceWith(inline);inline.append(value,controls);
  return el('div',{class:'links-area role-box'},roleRow,
   params.length?el('div',{class:'link-params'},...params):null);
 }
 function rolePicker(){
  const roles=view.media_roles||[{id:'eyra',name:'Eyra'}];
  const selected=roles.find(x=>x.id===mediaOwner)||roles[0];
  mediaOwner=selected.id;
  let slot=$('link-owner-slot');
  if(!slot&&syncButton){
   slot=el('div',{id:'link-owner-slot'});
   syncButton.before(slot);
  }
  if(slot){
   const pick=el('select',{id:'link-media-owner','aria-label':'配置角色',disabled:busy});
   for(const row of roles){
    const same=roles.some(other=>other.id!==row.id&&other.name===row.name);
    pick.append(new Option(row.name+(same?' · '+row.id.slice(0,6):''),row.id));
   }
   pick.value=mediaOwner;
   pick.addEventListener('change',()=>{
    if(busy)return;
    mediaOwner=pick.value;setStatus('links-status','');paintLinks();
   });
   slot.replaceChildren(pick);
  }
  return selected;
 }
 function memberMediaBox(owner,kind,media){
  const actual=owner.effective[kind],title=kind==='image'?'生图模型':'视频模型';
  const chosen=actual.mode==='custom'?actual.profile_id:'';
  const candidates=media;
  const value=actual.mode==='follow'?'follow':chosen?'model/'+chosen:'off';
  const select=el('select',{id:'link-role-'+kind,'aria-label':owner.name+' '+title,disabled:busy});
  const primary=byId(kind==='image'?view.roles.image_profiles[0]:view.roles.video_profile);
  select.append(new Option('跟随 Eyra · '+(primary?.name||'未配置'),'follow'),new Option('未配置','off'));
  const custom=el('optgroup',{label:'自定义'});
  for(const m of candidates)custom.append(new Option(m.name+(m.provider_name?' · '+m.provider_name:''),'model/'+m.id));
  if(chosen&&!candidates.some(m=>m.id===chosen)){
   const unavailable=new Option('已失效 · 重新选择',value);
   unavailable.disabled=true;custom.prepend(unavailable);
  }
  if(custom.children.length)select.append(custom);
  select.value=value;
  select.addEventListener('change',()=>{
   const v=select.value;
   const item=v.startsWith('model/')?{mode:'custom',profile_id:v.slice(6)}:{mode:v};
   void apply({op:'role_media',role_id:owner.id,patch:{[kind]:item}},owner.name+' · '+title+'已保存');
  });
  const note=actual.mode==='follow'?(primary?'':'Eyra 尚未选择'):actual.mode==='off'?'':actual.state==='selected'&&candidates.some(m=>m.id===chosen)?'自定义':'连接不可用';
  return el('div',{class:'links-area role-box media-member'},el('div',{class:'link-row'},
   el('span',{class:'link-name',text:title}),el('div',{class:'link-control'},select,el('span',{class:'member-media-origin',text:note}))));
 }
 function paintLinks(){
  if(!view)return;
  const chats=selectableModels(),media=chats,r=view.roles,main=byId(r.matrix_profile);
  const owner=rolePicker();
  if(syncButton)syncButton.hidden=owner.id!=='eyra'||!media.length;
  if(owner.id!=='eyra'){
   const kinds=owner.id==='artist-default'?['image']:['image','video'];
   $('links-body').replaceChildren(...kinds.map(kind=>memberMediaBox(owner,kind,media)));
   return;
  }
  const mainSelect=chats.length?modelSelect({id:'link-matrix',label:'Eyra 模型',models:chats,value:r.matrix_profile,placeholder:'选择模型',disabled:busy,onChange:id=>{if(id)void apply({matrix_profile:id});}}):null;
  const imageSelect=media.length?modelSelect({id:'link-image-default',label:'生图模型',models:media,value:r.image_profiles[0]||'',empty:'未配置',disabled:busy,onChange:id=>apply({image_profiles:id?[id]:[]},id?'生图模型已保存':'已取消生图模型')}):null;
  const videoSelect=media.length?modelSelect({id:'link-video-default',label:'视频模型',models:media,value:r.video_profile||'',empty:'未配置',disabled:busy,onChange:id=>apply({video_profile:id},id?'视频模型已保存':'已取消视频模型')}):null;
  
  if(!media.length){
   $('links-body').replaceChildren(el('p',{class:'link-pool-empty',text:view.models.length?'目前没有已启用的模型。':'目前模型为空，请登录或者添加API服务商。'}));
   return;
  }
  $('links-body').replaceChildren(
   modelBox('Eyra 模型',mainSelect,main,'matrix'),
   modelBox('Eyra 生图',imageSelect,byId(r.image_profiles[0]),'image'),
   modelBox('Eyra 视频',videoSelect,byId(r.video_profile),'video'),
  );
 }
 function paintAll(){pages.account.paint();pages.providers.paint();paintLinks();}
 return {
  initialize(_providers,accountState,initialAvatar){pages.account.initialize(accountState,initialAvatar);},
  async open({refresh=false}={}){
   try{await load(true,refresh);}
   catch(e){
    const status=['links-status','providers-status','aieyra-status'].map($).find(n=>n&&!n.closest('[hidden]'));
    reportSystemError('模型设置暂时无法读取。'+e.message,status);
   }
  },
 };
}

