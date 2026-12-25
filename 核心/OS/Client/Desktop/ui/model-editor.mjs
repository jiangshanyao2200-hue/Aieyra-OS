import {el,protocolName} from './pool-ui.mjs';
import {bindDialog,setControlIcon} from './interaction.mjs';
import {svg,hideModelDetails} from './model-ui.mjs';
import {modelEndpoint} from './model-endpoint.mjs';
import {reportSystemError} from './feedback.mjs';

const labels={minimal:'简短',low:'轻快',medium:'均衡',high:'深入',xhigh:'更深入',max:'最深入',ultra:'充分推敲',none:'直接回答',enabled:'开启',disabled:'关闭',adaptive:'按问题调整'};
const sourceName=s=>({newapi:'Aieyra New API',openrouter:'OpenRouter','models.dev':'models.dev'})[s]||s||'';
const num=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:6});
const money=n=>n==null?'—':'$'+num(n);
const field=(label,input)=>el('label',{class:'me-field'},el('span',{text:label}),input);
function slider({label,icon,values,current,format=String,ends,set}){
 const index=values.indexOf(current);
 const output=el('output',{text:format(current)});
 const range=el('input',{type:'range','aria-label':label,min:0,max:values.length-1,step:1,disabled:values.length<2});
 range.value=String(Math.max(0,index));
 function paint(value){
  const text=format(value);output.textContent=text;range.setAttribute('aria-valuetext',text);
  range.style.setProperty('--me-fill',(100*range.value/Math.max(1,values.length-1))+'%');
 }
 paint(current);
 let moved=false;
 const choose=()=>{const value=values[range.valueAsNumber];set(value);paint(value);};
 range.oninput=()=>{moved=true;choose();};
 range.onpointerdown=()=>{moved=false;};
 range.onpointerup=()=>{if(!moved&&!range.disabled)choose();};
 return el('section',{class:'me-setting'},el('div',{class:'me-setting-head'},svg(icon),el('h3',{text:label}),output),range,
  el('div',{class:'me-ends','aria-hidden':'true'},...ends.map(text=>el('span',{text}))));
}
function facts(entries){
 const rows=entries.filter(([,value])=>value!==undefined&&value!==null&&value!=='');
 return el('dl',{class:'me-facts'},rows.flatMap(([key,value])=>[el('dt',{text:key}),el('dd',{text:String(value)})]));
}
function referencePage(editor){
 const info=editor.model.info,ref=info.reference||{},billing=info.billing,cost=info.price;
 const from=key=>sourceName(ref.field_sources?.[key]||ref.source);
 const measure=(v,src)=>v>0?num(v)+(src?' · '+src:''):'暂未提供';
 const panel=el('div',{class:'me-section'},el('h3',{text:'模型资料'}),facts([
  ['上下文容量',measure(info.context_window,ref.context===info.context_window?from('context'):ref.context?'服务商目录':info.source)],
  ['最大输出',measure(info.max_output,ref.output===info.max_output?from('output'):ref.output?'服务商目录':info.source)],
  ['工具调用',typeof ref.tool_calls==='boolean'?(ref.tool_calls?'支持':'不支持')+' · '+from('tool_calls'):''],
  ['图像输入',typeof ref.vision==='boolean'?(ref.vision?'支持':'不支持')+' · '+from('vision'):''],
  ['官方可用分组',ref.groups?.join('、')],
  ['官方目录接口',ref.routes?.map(r=>r.protocol?protocolName(r.protocol):r.type).join('、')],
  ['OpenRouter 接口',ref.router_endpoints?.map(path=>path.replace(/^\/api\/v1\//,'')).join('、')],
  ['更新于',info.reference_date?new Date(info.reference_date).toLocaleDateString('zh-CN'):'']
 ]));
 const priceTitle=info.pricing_source==='newapi'?'官方基础价':cost?'参考价':'价格';
 const price=el('section',{class:'me-prices'},el('div',{class:'me-section-head'},el('h3',{text:priceTitle}),el('small',{text:sourceName(info.pricing_source)||info.source||''})));
 if(billing?.unit==='dynamic')price.append(el('p',{text:'按官方动态计价规则结算'}));
 else if(billing?.unit==='request')price.append(facts([['每次请求',money(billing.per_request)]]));
 else if(billing?.tiers?.length||cost){
  const tiers=billing?.tiers||[cost],rows=tiers.map(t=>el('tr',{},
   el('th',{scope:'row',text:t.through?'≤ '+num(t.through):t.above?'> '+num(t.above):'全部'}),
   ...['input','output','cache_read'].map(k=>el('td',{text:money(t[k])}))));
  price.append(el('small',{text:'美元 / 百万 token'+(billing?.source==='newapi'?' · 分组倍率前':'')}),
   el('table',{},el('thead',{},el('tr',{},...['上下文长度','输入','输出','缓存读取'].map(s=>el('th',{text:s})))),el('tbody',{},rows)));
 }else price.append(el('p',{text:'暂无报价'}));
 if(!panel.querySelector('dd'))panel.append(el('p',{text:'暂无可用的模型资料'}));
 return billing||cost?[price,panel]:[panel,price];
}

// AI-NODE: settings.model-editor | 模型资料与显示名称 | #model-editor-title | models.identity
// AI-CHAIN: api.models -> settings.model-editor | 模型池按稳定 ID 打开资料 | models | models.identity
export async function openModelEditor({model,call,opener,onSaved}){
 const host=document.querySelector('#onboarding')||document.body;
 if(host.querySelector('.model-editor[open]'))return;
 host.querySelector('.model-editor:not([open])')?.remove();
 hideModelDetails();
 const dialog=el('dialog',{class:'model-editor ui-dialog','aria-labelledby':'model-editor-title'});
 const title=el('h2',{id:'model-editor-title',text:model.name});
 const closeButton=setControlIcon(el('button',{type:'button',class:'me-x'}),'close','关闭');
 const panel=el('div',{class:'me-panel'});
 const notice=el('span',{class:'me-notice',role:'status',text:'正在读取…'});
 const cancel=el('button',{type:'button',class:'text-button',text:'取消'});
 const save=el('button',{type:'submit',class:'primary-pill',text:'保存',disabled:true});
 const reload=el('button',{type:'button',class:'text-button',text:'重新核对',hidden:true});
 const rename=setControlIcon(el('button',{type:'button',class:'me-icon'}),'edit','修改显示名称');
 const nameInput=el('input',{type:'text',maxlength:120,required:true,'aria-label':'显示名称',hidden:true});
 const form=el('form',{noValidate:true},el('header',{class:'me-head'},el('div',{},
  el('div',{class:'me-title'},title,nameInput,rename)),closeButton),panel,el('footer',{class:'me-foot'},notice,reload,cancel,save));
 let editor,version,revision=0,loading=false,saving=false,closed=false,conflict=false;
 const patch={parameters:{}};
 const life=bindDialog(dialog,{opener,remove:true,canClose:()=>!saving,onClose:()=>{closed=true;}});
 closeButton.onclick=cancel.onclick=()=>life.close();
 function dirty(){return Object.keys(patch).length>1||Object.keys(patch.parameters).length>0;}
 function buttons(){save.disabled=conflict||saving||loading||!editor||!dirty();cancel.disabled=closeButton.disabled=saving;reload.hidden=!conflict;reload.disabled=loading;}
 rename.onclick=()=>{if(!editor)return;title.hidden=rename.hidden=true;nameInput.hidden=false;nameInput.focus();nameInput.select();};
 nameInput.oninput=()=>set('name',nameInput.value);
 function set(key,value){patch[key]=value;notice.textContent='';buttons();}
 function setParam(key,value){delete patch.parameters[key];patch.parameters[key]=value;notice.textContent='';buttons();}
 function section(title,children){
  return el('section',{class:'me-section'},el('h3',{text:title}),el('div',{class:'me-fields'},children));
 }

 function reasoningSetting(){
  const primary=editor.model.thinking;
  if(!primary)return editor.model.thinking_always?field('思考',el('output',{text:'始终开启'})):null;
  const read=key=>Object.hasOwn(patch.parameters,key)?patch.parameters[key]:editor.controls.find(f=>f.key===key)?.value;
  const f=editor.controls.find(f=>f.key===primary.key);
  if(!f)return null;
  const select=(key,value)=>{
   for(const name of Object.keys(patch.parameters))if(/^(reasoning_|thinking_)/.test(name))delete patch.parameters[name];
   setParam(key,value);
  };
  if(f.type==='integer'){
   const current=read(f.key),stops=Array.from({length:5},(_,i)=>Math.round(f.min+(f.max-f.min)*i/4));
   const values=[...new Set([...stops,...(Number.isInteger(current)?[current]:[])])].sort((a,b)=>a-b);
   let chosen=Number.isInteger(current);
   const format=v=>chosen?['简短','较短','适中','较长','充分'][Math.round(4*(v-f.min)/Math.max(1,f.max-f.min))]:'选择时长';
   return slider({label:'思考时长',icon:'thought',values,current:current??stops[2],format,
    ends:['更快回答','想得更细'],set:v=>{chosen=true;select(f.key,v);}});
  }
  const values=f.type==='boolean'?[false,true]:[...(f.values||[])];
  if(!values.length)return null;
  const effort=f.key==='reasoning_effort',selected=read(f.key);
  const toggle=effort&&editor.controls.find(c=>c.key==='reasoning_enabled'||['thinking_type','thinking_mode'].includes(c.key)&&c.values?.includes('disabled'));
  if(toggle&&!values.includes('none'))values.unshift('none');
  else if(effort&&values.includes('none'))values.splice(0,values.length,'none',...values.filter(v=>v!=='none'));
  const known=(v)=>values.includes(v);
  const fromModel=editor.model.info.reference?.default_effort;
  const off=toggle&&[false,'disabled'].includes(read(toggle.key));
  const value=off?'none':known(selected)?selected:effort&&known(fromModel)?fromModel:values[Math.floor((values.length-1)/2)];
  const label=v=>effort?String(v).toUpperCase():v===true?'开启':v===false?'关闭':labels[v]||String(v);
  const oldBudget=read('reasoning_budget'),own=Object.hasOwn(patch.parameters,f.key);
  let initial=!own&&primary.inactive?(oldBudget?'已设思考时长':'直接回答'):!known(selected)&&!(effort&&known(fromModel))?'选择档位':'';
  return slider({label:effort?'思考强度':'思考方式',icon:'thought',values,current:value,
   format:v=>initial||label(v),ends:[label(values[0]),label(values.at(-1))],set:v=>{
    initial='';
    if(v==='none'&&toggle&&!f.values.includes(v))select(toggle.key,toggle.type==='boolean'?false:'disabled');
    else select(f.key,v);
   }});
 }
 function formatContextLength(tokens){
  if(!(tokens>0))return '0K';
  if(tokens>=1000000)return Number((tokens/1000000).toFixed(2))+'M';
  return Number((tokens/1000).toFixed(1))+'K';
 }
 function parseContextLength(raw){
  const text=String(raw||'').trim().toUpperCase();
  const match=text.match(/^(\d+(?:\.\d+)?)\s*([KM])?$/);
  if(!match)return null;
  const n=Number(match[1]);
  if(!Number.isFinite(n)||n<=0)return null;
  const unit=match[2];
  if(unit==='M')return Math.round(n*1000000);
  if(unit==='K')return Math.round(n*1000);
  return n>=4096?Math.round(n):Math.round(n*1000);
 }
 function contextValue(){
  const min=editor.model.context_min;
  return Math.min(editor.context_limit||10000000,Math.max(min,patch.context??editor.context??editor.context_default??min));
 }
 function contextSetting(){
  const min=editor.model.context_min,limit=editor.context_limit;
  const max=limit||10000000,current=contextValue();
  const exact=el('input',{type:'text',class:'me-length',value:formatContextLength(current),required:true,spellcheck:'false',autocomplete:'off','aria-label':'上下文长度（K/M）'});
  const range=el('input',{type:'range',min,max,step:1,value:current,'aria-label':'上下文长度'});
  const snap=v=>v===min||v===max?v:max-min>=10000?Math.min(max,Math.max(min,Math.round(v/1000)*1000)):v;
  const paint=(syncInput=true)=>{
   const value=range.valueAsNumber,label=formatContextLength(value);
   if(syncInput)exact.value=label;
   const tokens=value.toLocaleString('zh-CN')+' tokens';
   exact.title=tokens;exact.setAttribute('aria-description',tokens);
   range.title=tokens;range.setAttribute('aria-description',tokens);
   range.setAttribute('aria-valuetext',label);
   range.style.setProperty('--me-fill',(100*(value-min)/Math.max(1,max-min))+'%');
  };
  range.oninput=()=>{const v=snap(range.valueAsNumber);range.value=String(v);exact.setCustomValidity('');set('context',v);paint(true);};
  exact.oninput=()=>{
   const parsed=parseContextLength(exact.value);
   if(parsed===null||parsed<min||parsed>max){exact.setCustomValidity(`请输入 ${formatContextLength(min)} 到 ${formatContextLength(max)} 之间的数值（支持 K / M）`);return;}
   exact.setCustomValidity('');
   range.value=String(parsed);set('context',parsed);paint(false);
  };
  exact.onblur=()=>{
   // The formatted view can be lossy. Focusing it is not an edit.
   if(exact.value===formatContextLength(range.valueAsNumber))return;
   const parsed=parseContextLength(exact.value);
   if(parsed!==null){
    const clamped=Math.min(max,Math.max(min,parsed));
    exact.setCustomValidity('');range.value=String(clamped);set('context',clamped);paint(true);
   }else{exact.setCustomValidity('');paint(true);}
  };
  exact.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();exact.blur();}};
  paint(true);
  return el('section',{class:'me-setting'},el('div',{class:'me-setting-head'},svg('messages'),el('h3',{text:'上下文长度'}),exact),range,
   el('div',{class:'me-ends','aria-hidden':'true'},el('span',{text:formatContextLength(min)}),el('span',{text:formatContextLength(max)})));
 }
 function mediaSetting(f){
  const current=Object.hasOwn(patch.parameters,f.key)?patch.parameters[f.key]:f.value;
  if(f.type==='integer'||f.key==='quality'){
   const values=f.type==='integer'?Array.from({length:f.max-f.min+1},(_,i)=>i+f.min):f.values;
   const quality={low:'普通',medium:'清晰',high:'精细',xhigh:'更精细',max:'最高'};
   const format=v=>f.key==='duration'?v+' 秒':quality[v]||String(v);
   let initial=!values.includes(current);
   return slider({label:f.key==='duration'?'视频时长':f.label,icon:'list',values,current:initial?values[0]:current,
    format:v=>initial?'选择'+(f.key==='duration'?'时长':'画质'):format(v),ends:[format(values[0]),format(values.at(-1))],
    set:v=>{initial=false;setParam(f.key,v);}});
  }
  const names={auto:'适配画面','1024x1024':'方形','1536x1024':'横向','1024x1536':'竖向','1280x720':'横屏','720x1280':'竖屏'};
  const select=el('select',{'aria-label':f.label});
  if(!current)select.append(new Option('选择画幅',''));
  for(const v of f.values||[])select.append(new Option(names[v]||v,v));
  select.value=current||'';select.onchange=()=>setParam(f.key,select.value||null);
  return field(f.label,select);
 }
 function disclosure(id,label,icon,children,opened){
  return el('details',{class:'me-details',id,open:opened},el('summary',{},svg(icon),el('span',{text:label}),svg('chevron')),
   el('div',{class:'me-detail-body'},children));
 }
 function routePage(){
  const rows=[];
  const preview=el('code',{class:'me-url',text:editor.url||'由适配器决定'});
  if(editor.editable){
   const path=el('input',{'aria-label':'请求路径',value:patch.path??editor.path,placeholder:editor.default_path,spellcheck:'false',autocomplete:'off'});
   const updateURL=()=>{
    try{preview.textContent=modelEndpoint(editor.base,editor.protocol,editor.model.model,path.value.trim());path.setCustomValidity('');}
    catch(e){preview.textContent='';notice.textContent=e.message;path.setCustomValidity(e.message);}
   };
   path.oninput=()=>{set('path',path.value);updateURL();};updateURL();
   rows.push(field('请求路径',path));
  }
  return [...(rows.length?[section('调用接口',rows)]:[]),el('section',{class:'me-section'},el('h3',{text:'请求地址'}),preview,
   facts([['服务商',editor.provider],['模型标识',editor.model.model]]))];
 }
 function render(){
  if(!editor||closed)return;
  const scroll=panel.scrollTop,opened=new Set([...panel.querySelectorAll('details[open]')].map(n=>n.id));
  const focus=document.activeElement;
  const focusLabel=panel.contains(focus)?focus.getAttribute('aria-label'):null;
  title.textContent=patch.name??editor.model.name;nameInput.value=title.textContent;
  const settings=editor.model.kind==='chat'?[reasoningSetting(),contextSetting()]:editor.controls.map(mediaSetting);
  panel.replaceChildren(...settings.filter(Boolean),
   disclosure('me-reference','模型资料与价格','list',referencePage(editor),opened.has('me-reference')),
   disclosure('me-connection','连接设置','connection',routePage(),opened.has('me-connection')));
  if(focusLabel)panel.querySelector('[aria-label="'+CSS.escape(focusLabel)+'"]')?.focus({preventScroll:true});
  panel.scrollTop=scroll;buttons();
 }
 async function refresh(){
  const epoch=++revision;
  loading=true;buttons();
  try{
   const submitted=structuredClone(patch);
   const result=await call({op:'config_preview',id:model.id,patch:submitted},false,false);
   if(epoch!==revision||closed)return;
   for(const f of result.editor.controls){
    if(Object.hasOwn(submitted.parameters,f.key)&&patch.parameters[f.key]===submitted.parameters[f.key])
     patch.parameters[f.key]=f.value;
   }
   editor=result.editor;version??=result.version;notice.textContent='';render();
  }catch(e){if(epoch===revision&&!closed)notice.textContent=e.message;}
  finally{if(epoch===revision&&!closed){loading=false;buttons();}}
 }
 form.onsubmit=async event=>{
  event.preventDefault();if(save.disabled||!form.reportValidity())return;
  saving=true;buttons();notice.textContent='正在保存…';
  // Naming, window size, output limit and compaction belong to different
  // controls. Saving one never opts the others into a different policy.
  const settings=patch;
  try{await call({op:'config_save',id:model.id,patch:settings,expected_version:version},false);saving=false;life.close();onSaved?.();}
  catch(e){
   conflict=e.code==='version_conflict';
   if(conflict)notice.textContent='配置已在别处更新，请重新读取。';
   else reportSystemError('模型设置未保存。'+e.message,notice);
  }
  finally{saving=false;buttons();}
 };
 reload.onclick=async()=>{
  reload.disabled=true;
  try{
   const latest=await call({op:'config_preview',id:model.id},false,false);
   if(closed)return;
   version=latest.version;editor=latest.editor;conflict=false;
   await refresh();
   if(!notice.textContent)notice.textContent='已载入最新配置，请核对草稿后保存。';
  }catch(e){notice.textContent=e.message;}
  finally{buttons();}
 };
 dialog.append(form);host.append(dialog);life.show();await refresh();
}
