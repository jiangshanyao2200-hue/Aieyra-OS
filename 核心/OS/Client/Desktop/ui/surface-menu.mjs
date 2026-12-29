// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: api; opacity; present; accountCard; APP_ICON; appRows; resize; notice
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/surface-menu.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {createModelFilter,normalizeModelQuery} from './model-filter.mjs';
import {menuKey,bindMenuPointerFocus,setMenuAction} from './interaction.mjs';
import {programIconShapes} from './program-icons.mjs';
import {paintAccountAvatar} from './account-avatar.mjs';
import {renderMarkdown} from './markdown.mjs';
import {setupMotion,animateUI,cancelMotion} from './motion.mjs';
setupMotion();
import {applyAppearanceFrame} from './appearance.mjs';
import {configureTooltips,setModelTooltip,hideModelTooltip} from './tooltip.mjs';
import {afterPopupLayout} from './popup-frame.mjs';
import {compactPosition,compactValue,compactLabel,parseCompact,compactHint,compactStep,formatTokens,windowHint} from './model-context.mjs';
const THINK_NAMES={enabled:'开启',disabled:'关闭',none:'关闭',minimal:'极低',low:'低',medium:'中',high:'高',xhigh:'极高',max:'最高',ultra:'极致',auto:'自动',adaptive:'自适应',true:'开启',false:'关闭'};
const api=window.aieyraSurfaceMenu,menu=document.querySelector('[role=menu]'),rows=new Map();let current=0,revision=0,epoch=0,visible=false,passive=false,measuring=false,sizeKey='',accountFields=null,itemsKey='',appsKey='';
let cancelPrepare;
menu.classList.add('ui-menu','ui-menu-native');
bindMenuPointerFocus(menu);
configureTooltips(document,{native:()=>payload=>api.action({id:current,action:'tip',payload})});
const opacity=()=>Number(getComputedStyle(menu).opacity);
function present(){
 menu.style.opacity='1';visible=true;
 if(menu.matches('.models-panel,.account-panel'))animateUI(menu,[{opacity:.85,translate:'0 -3px'},{opacity:1,translate:'0 0'}],{key:'menu-presence',duration:145});
 if(!passive)(menu.querySelector('[role=menuitemradio][aria-checked=true]')||menu.querySelector('summary,button'))?.focus({preventScroll:true});
}
function metaFields(host,values){
 host.replaceChildren(...values.filter(Boolean).map(value=>{
  const field=document.createElement('span');field.textContent=value;return field;
 }));
}
function accountCard(account,fresh){
 if(fresh){
  menu.replaceChildren();const header=document.createElement('header'),avatar=document.createElement('span'),name=document.createElement('strong'),meta=document.createElement('p'),stats=document.createElement('dl'),updated=document.createElement('p');
  avatar.className='account-avatar';meta.className='account-meta';updated.className='account-updated';
  const identity=document.createElement('div');identity.append(name,meta);header.append(avatar,identity);
  const values=['账户余额','累计花费','调用次数'].map(label=>{const cell=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;cell.append(dt,dd);stats.append(cell);return dd;});
  menu.append(header,stats,updated);accountFields={avatar,name,meta,values,updated};
 }
 const {avatar,name,meta,values,updated}=accountFields;name.textContent=account.name;name.setAttribute('aria-label',account.name);meta.textContent=account.meta;
 paintAccountAvatar(avatar,account.name,account.avatar);
 [account.balance,account.used,account.requests].forEach((v,i)=>values[i].textContent=v);updated.textContent=account.updated;
}
const APP_ICON={
 center:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8m0-5v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16m5 0H3v5"/>',
 servers:'<rect x="4" y="4" width="16" height="6.5" rx="2"/><rect x="4" y="13.5" width="16" height="6.5" rx="2"/><path d="M8 7.2h.01M8 16.8h.01"/>',
 notes:'<path d="M5 4.5h14v9.5l-5.5 5.5H5z"/><path d="M13.5 19.5V14H19"/><path d="M8.5 8.5h7M8.5 11.5h4"/>',
 market:'<path d="M4 9.5 5.5 4h13L20 9.5M4 9.5a3 3 0 0 0 5.3 1.9 3.5 3.5 0 0 0 5.4 0A3 3 0 0 0 20 9.5M5.5 13v7h13v-7"/>',
 program:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m9 10 2.5 2L9 14M13 15h3"/>',
 browser:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 contacts:'<circle cx="9" cy="8.5" r="3.5"/><path d="M3 20c.8-3.6 3-5.5 6-5.5s5.2 1.9 6 5.5M16 5.3a3.5 3.5 0 0 1 0 6.4M18 14.8c1.6.8 2.6 2.5 3 5.2"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
 link:'<path d="m9 15 6-6M10 7l2-2a5 5 0 0 1 7 7l-2 2M14 17l-2 2a5 5 0 0 1-7-7l2-2"/>',
};
// 顶栏“应用”：每行打开一个程序，右边的开关决定它在不在顶栏。开关只改显示，菜单不关。
const appDescriptions={
 'module:coding':'Cota、Vaya 和画布助手的项目工作台','module:browser':'网页、书签与历史记录',
 'module:contacts':'联系人与群组','module:link':'工位、工单与消息',
 'module:center':'运行状态、节点与更新','module:workspace':'画布、图片与文件夹',
 'module:servers':'服务器与终端','module:settings':'模型、外观与偏好',
};
function appRows(apps,id){
 menu.replaceChildren(...apps.map(row=>{
  const item=document.createElement('div'),open=document.createElement('button'),icon=document.createElement('span'),copy=document.createElement('span'),name=document.createElement('strong'),about=document.createElement('small'),pin=document.createElement('button');
  item.className='apps-row';open.type='button';open.className='apps-open';open.role='menuitem';icon.className='apps-icon';icon.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(programIconShapes[row.icon]||APP_ICON[row.icon]||APP_ICON.program)+'</svg>';
  open.id='apps-open-'+row.id.replaceAll(':','-');
  copy.className='apps-text';name.textContent=row.title;about.textContent=appDescriptions[row.id]||row.summary;copy.append(name,about);open.append(icon,copy);open.onclick=()=>api.action({id,action:'choose',value:row.id});
  pin.type='button';pin.className='apps-pin';pin.role='switch';pin.setAttribute('aria-checked',String(!!row.pinned));pin.setAttribute('aria-label',(row.pinned?'从顶栏移除 ':'显示到顶栏 ')+row.title);pin.dataset.tip=row.pinned?'从顶栏移除':'显示到顶栏';pin.onclick=()=>api.action({id,action:'toggle',value:row.id});
  item.append(open,pin);return item;
 }));
}
function resize(){
 if(measuring)return;measuring=true;queueMicrotask(()=>{measuring=false;if(!current||!revision)return;
  const b=document.body.getBoundingClientRect(),blur=menu.classList.contains('ui-topbar-menu')&&getComputedStyle(menu).backdropFilter!=='none';
  const key=[current,visible?'':revision,Math.ceil(b.width),Math.ceil(b.height),blur].join(':');if(key===sizeKey)return;sizeKey=key;
  void api.action({id:current,revision,action:'size',width:Math.ceil(b.width),height:Math.ceil(b.height),blur}).catch(()=>{});
 });
}
new ResizeObserver(resize).observe(menu);
matchMedia('(prefers-reduced-transparency: reduce)').addEventListener('change',resize);
function notice(row,index,id){
 let entry=rows.get(row.id);
 if(!entry){
  const details=document.createElement('details'),summary=document.createElement('summary'),dot=document.createElement('span'),title=document.createElement('span'),time=document.createElement('time'),remove=document.createElement('button'),source=document.createElement('small'),reason=document.createElement('p'),body=document.createElement('article'),read=document.createElement('button');
  details.dataset.noticeId=row.id;details.open=false;dot.className='notice-sev-dot';title.className='notice-title';source.className='notice-source-line';reason.className='notice-reason-line';
  remove.type='button';remove.className='notice-dismiss';remove.setAttribute('aria-label','清除这条信息');remove.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';
  remove.onclick=ev=>{ev.preventDefault();ev.stopPropagation();api.action({id,action:'choose',value:'dismiss:'+row.id});};
  summary.append(dot,title,time,remove);read.textContent='知道了';
  read.onclick=()=>api.action({id,action:'choose',value:'read:'+row.id});
  details.append(summary,source,reason,body,read);menu.querySelector('.notice-list').append(details);
  entry={details,dot,title,time,source,reason,body,read,text:undefined,row:null};rows.set(row.id,entry);
  const paint=()=>{if(!details.open)return;const content=entry.row?.content;if(content===entry.text)return;entry.text=content;
   if(content==null){body.textContent='正在读取…';body.classList.add('loading');}else{body.classList.remove('loading');renderMarkdown(body,content);}
  };
  details.addEventListener('toggle',paint);body.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault();});entry.paint=paint;
 }
 entry.row=row;
 entry.details.style.setProperty('--sev-color',row.color||'#78c6ff');
 entry.title.textContent=row.title;
 metaFields(entry.source,[row.severityLabel,row.source]);
 entry.source.hidden=!entry.source.textContent;
 entry.reason.textContent=row.reason||'';
 entry.reason.hidden=!row.reason;
 entry.details.classList.toggle('unread',!row.read);entry.read.hidden=!!row.read;entry.read.disabled=row.content==null;
 const date=new Date(row.at);entry.time.textContent=Number.isFinite(date.getTime())?date.toLocaleString('zh-CN',{hour:'2-digit',minute:'2-digit'}):'';
 entry.paint();
}
const PROTO_NAMES={responses:'Responses',chat_completions:'Chat',anthropic_messages:'Anthropic',google_generate:'Gemini'};
function renderModelsMenu(frame){
 const header=document.createElement('div'),title=document.createElement('div'),label=document.createElement('span'),value=document.createElement('strong');
 header.className='surface-model-head';
 title.className='surface-model-title';
 const selected=frame.items.find(item=>item.selected);
 label.textContent=selected?'当前模型':frame.models.title;
 title.append(label);
 if(selected){
  value.textContent=selected.label;
  value.title=selected.label;
  title.append(value);
  if(selected.model)setModelTooltip(value,selected.model);
 }
 header.append(title);
 const list=document.createElement('div'),empty=document.createElement('p');
 list.className='surface-model-list';
 list.id='surface-model-choices';
 empty.className='surface-model-empty';
 empty.hidden=true;
 empty.setAttribute('role','status');
 empty.textContent='没有匹配的模型';
 const rows=[];
 if(frame.items.length>1||selected){
  const {field,searchBox}=createModelFilter(document,list.id);
  searchBox.oninput=()=>{
   const q=normalizeModelQuery(searchBox.value);
   for(const r of rows)r.wrap.hidden=!!q&&!r.searchText.includes(q);
   empty.hidden=rows.some(r=>!r.wrap.hidden);
   list.scrollTop=0;
   resize();
  };
  searchBox.onkeydown=event=>{
   if(event.isComposing)return;
   if(event.key==='Escape'&&!searchBox.value){event.preventDefault();void api.action({id:frame.id,action:'dismiss'});}
   if(event.key==='ArrowDown'||event.key==='Enter'){
    event.preventDefault();
    const first=list.querySelector('.surface-model-item:not([hidden]) > button');
    if(first){first.focus();if(event.key==='Enter')first.click();}
   }
  };
  header.append(field);
 }
 let expandedRow=null,expandedId=null;
 const collapseExpanded=()=>{
  if(expandedRow){expandedRow.drawer.hidden=true;expandedRow.button.dataset.expanded='false';expandedRow=null;expandedId=null;resize();}
 };
 for(const item of frame.items){
  const wrap=document.createElement('div');
  wrap.className='surface-model-item';
  rows.push({wrap,searchText:normalizeModelQuery(item.label+' '+(item.params?.protocol||''))});
  const button=document.createElement('button');
  button.type='button';
  button.role='menuitemradio';
  button.setAttribute('aria-checked',String(!!item.selected));
  const labelSpan=document.createElement('span');
  labelSpan.className='surface-model-name';
  labelSpan.textContent=item.label;
  button.append(labelSpan);
  if(item.params){
   const badge=document.createElement('span');
   badge.className='surface-model-meta';
   const t=item.params.thinking;
   const tVal=t?(t.value===''||t.value===null||t.value===undefined?'自动':t.key==='reasoning_effort'?String(t.value).toUpperCase():THINK_NAMES[String(t.value)]||String(t.value)):(item.params.thinking_always?'思考':'');
   const ctxText=compactLabel(item.params.compact_at_tokens??200000,item.params.compact_follows_window);
   metaFields(badge,[tVal,ctxText]);
   button.append(badge);
  }
  if(item.model)setModelTooltip(button,item.model);

  if(!item.params){
   button.onclick=()=>api.action({id:frame.id,action:'choose',value:item.id});
   wrap.append(button);
   list.append(wrap);
   continue;
  }

  const drawer=document.createElement('div');
  drawer.className='surface-model-drawer';
  drawer.hidden=true;
  const p=item.params;
  const draft={
   thinkingValue:p.thinking?String(p.thinking.value??''):'',
   thinkingDirty:false,
   compactTokens:p.compact_at_tokens??200000,
   compactDirty:false,
  };

  if(p.thinking){
   const row=document.createElement('div');
   row.className='sm-param-row';
   if(p.thinking.type!=='integer')row.classList.add('sm-thinking-options');
   const lbl=document.createElement('span');
   lbl.className='sm-param-label';
   lbl.textContent=p.thinking.type==='integer'?'思考预算':p.thinking.key==='reasoning_effort'?'思考强度':'思考';
   row.append(lbl);
   if(p.thinking.type==='integer'){
    const min=Number.isFinite(p.thinking.min)?p.thinking.min:0;
    const max=Number.isFinite(p.thinking.max)?p.thinking.max:32000;
    const inp=document.createElement('input');
    inp.type='number';inp.className='sm-inline-input';inp.min=String(min);inp.max=String(max);
    inp.value=draft.thinkingValue;inp.placeholder='默认';
    inp.oninput=()=>{draft.thinkingValue=inp.value;draft.thinkingDirty=true;};
    row.append(inp);
   }else{
    const seg=document.createElement('div');
    seg.className='sm-seg';
    const opts=[['','自动'],...(p.thinking.values||[]).map(v=>[String(v),p.thinking.key==='reasoning_effort'?String(v).toUpperCase():THINK_NAMES[String(v)]||String(v)])];
    for(const [val,text] of opts){
     const b=document.createElement('button');
     b.type='button';b.className='sm-seg-btn';b.textContent=text;b.dataset.value=val;
     const active=!p.thinking.inactive&&draft.thinkingValue===val;
     b.setAttribute('aria-pressed',String(active));
     b.onclick=ev=>{
      ev.stopPropagation();
      draft.thinkingValue=val;draft.thinkingDirty=true;
      for(const sib of seg.querySelectorAll('.sm-seg-btn'))sib.setAttribute('aria-pressed',String(sib===b));
     };
     seg.append(b);
    }
    row.append(seg);
   }
   drawer.append(row);
  }else if(p.thinking_always){
   const row=document.createElement('div');
   row.className='sm-param-row';
   row.innerHTML='<span class="sm-param-label">思考</span><span class="sm-param-static">始终开启</span>';
   drawer.append(row);
  }

  // Context compaction slider + inline editable value + Max badge
  const ctxRow=document.createElement('div');
  ctxRow.className='sm-param-row sm-ctx-row';
  const ctxLbl=document.createElement('span');
  ctxLbl.className='sm-param-label';
  ctxLbl.textContent='压缩目标';
  const ctxCtrl=document.createElement('div');
  ctxCtrl.className='sm-ctx-ctrl';
  const range=document.createElement('input');
  range.type='range';range.className='sm-range';range.min='0';range.max='1000';range.step='any';
  range.value=String(compactPosition(draft.compactTokens));
  const valBtn=document.createElement('button');
  valBtn.type='button';valBtn.className='sm-ctx-val';valBtn.title='点击输入上下文长度（如 128K / 1M）';
  const valInput=document.createElement('input');
  valInput.type='text';valInput.className='sm-inline-input sm-ctx-edit';valInput.hidden=true;valInput.spellcheck=false;valInput.setAttribute('aria-label','压缩目标，输入 0 关闭');
  const paintCtx=()=>{
   range.style.setProperty('--fill',Number(range.value)/10+'%');
   const follows=!draft.compactDirty&&p.compact_follows_window;
   valBtn.textContent=compactLabel(draft.compactTokens,follows);
   valBtn.title=compactHint(draft.compactTokens,follows,draft.compactDirty?null:p.compact_effective_tokens);
   valBtn.setAttribute('aria-label','压缩目标 '+valBtn.textContent);
   range.setAttribute('aria-label','上下文压缩');
   range.setAttribute('aria-valuetext',valBtn.textContent);
  };
  paintCtx();
  range.oninput=()=>{draft.compactTokens=compactValue(Number(range.value));draft.compactDirty=true;paintCtx();};
  range.onkeydown=ev=>{
   const next=compactStep(draft.compactTokens,ev.key);if(next===null)return;
   ev.preventDefault();ev.stopPropagation();
   if(next===draft.compactTokens&&!p.compact_follows_window)return;
   draft.compactTokens=next;draft.compactDirty=true;range.value=String(compactPosition(next));paintCtx();
  };
  valBtn.onclick=ev=>{
   ev.stopPropagation();
   valInput.value=valInput.dataset.initial=draft.compactTokens?compactLabel(draft.compactTokens):'0';
   valBtn.hidden=true;valInput.hidden=false;
   valInput.focus({preventScroll:true});valInput.select();
  };
  const commitCtxInput=()=>{
   if(valInput.hidden)return;
   const parsed=valInput.value===valInput.dataset.initial?null:parseCompact(valInput.value);
   valInput.hidden=true;valBtn.hidden=false;
   if(parsed!==null){draft.compactTokens=parsed;draft.compactDirty=p.compact_follows_window||parsed!==(p.compact_at_tokens??200000);range.value=String(compactPosition(parsed));paintCtx();}
  };
  valInput.addEventListener('keydown',ev=>{
   if(ev.key==='Enter'){ev.preventDefault();ev.stopPropagation();commitCtxInput();}
   else if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();valInput.hidden=true;valBtn.hidden=false;}
  });
  valInput.addEventListener('blur',commitCtxInput);
  ctxCtrl.append(range,valBtn,valInput);
  if(p.context_max>0){
   const maxTag=document.createElement('span');
   maxTag.className='sm-ctx-max';
   maxTag.textContent='Max '+formatTokens(p.context_max);
   maxTag.title=windowHint(p.context_max);
   ctxCtrl.append(maxTag);
  }
  ctxRow.append(ctxLbl,ctxCtrl);
  drawer.append(ctxRow);

  const actions=document.createElement('div');
  actions.className='sm-actions';
  if(p.protocol){
   const proto=document.createElement('span');
   proto.className='sm-proto-badge';
   proto.textContent=PROTO_NAMES[p.protocol]||p.protocol;
   actions.append(proto);
  }
  const cancelBtn=document.createElement('button');
  cancelBtn.type='button';cancelBtn.className='sm-btn-quiet';cancelBtn.textContent='收起';
  cancelBtn.onclick=ev=>{ev.stopPropagation();collapseExpanded();};
  const confirmBtn=document.createElement('button');
  confirmBtn.type='button';confirmBtn.className='sm-btn-confirm';confirmBtn.textContent='确定应用';
  confirmBtn.onclick=ev=>{
   ev.stopPropagation();
   commitCtxInput();
   const payload={};
   if(draft.thinkingDirty&&p.thinking){payload.thinking={key:p.thinking.key,value:draft.thinkingValue};}
   if(draft.compactDirty){payload.compact_at_tokens=draft.compactTokens;}
   api.action({id:frame.id,action:'choose',value:item.id,payload});
  };
  actions.append(cancelBtn,confirmBtn);
  drawer.append(actions);

  const rowRef={button,drawer};
  button.onclick=ev=>{
   ev.stopPropagation();
   hideModelTooltip(document);
   if(expandedId===item.id){
    collapseExpanded();
   }else{
    collapseExpanded();
    expandedRow=rowRef;expandedId=item.id;
    drawer.hidden=false;
    button.dataset.expanded='true';
    resize();
    wrap.scrollIntoView({block:'nearest'});
   }
  };
  wrap.append(button,drawer);
  list.append(wrap);
 }
 list.append(empty);
 menu.replaceChildren(header,list);
}
api.onFrame(frame=>{
 if(frame.phase==='prepare'){
  if(frame.id!==current||frame.revision!==revision)return;
  menu.style.opacity='1';
  const mine=epoch;
  cancelPrepare?.();
  cancelPrepare=afterPopupLayout(menu,()=>{
   if(mine===epoch&&frame.id===current&&frame.revision===revision)void api.action({id:current,revision,action:'painted'}).catch(()=>{});
  });
  return;
 }
 if(frame.phase==='present'){if(frame.id===current&&frame.revision===revision)present();return;}
 cancelPrepare?.();
 if(frame.phase==='hide'){
  hideModelTooltip(document);
  const mine=++epoch,from=opacity();current=frame.id;revision=0;visible=false;menu.style.opacity='0';
  const animation=animateUI(menu,[{opacity:from},{opacity:0}],{kind:'fast',key:'menu-presence'});
  void Promise.resolve(animation?.finished).catch(()=>{}).then(()=>{if(mine===epoch)void api.action({id:frame.id,action:'hidden'}).catch(()=>{});});return;
 }
 const fresh=current!==frame.id;current=frame.id;
 if(!current){hideModelTooltip(document);epoch++;revision=0;visible=false;cancelMotion(menu,'menu-presence');menu.style.opacity='0';menu.replaceChildren();accountFields=null;rows.clear();sizeKey='';menu.classList.remove('ui-topbar-menu');document.body.dataset.topbar='false';return;}
 if(fresh){epoch++;cancelMotion(menu,'menu-presence');menu.style.opacity='1';}
 if(!frame.account)accountFields=null;
 revision=frame.revision;visible=frame.visible===true;passive=frame.passive===true;
 if(frame.limits){menu.style.maxWidth=frame.limits.width+'px';menu.style.maxHeight=frame.limits.height+'px';}
 applyAppearanceFrame(document.body,frame.theme);
 const caption=!!frame.preview&&passive,attached=frame.attachment?.kind==='topbar';menu.classList.toggle('notice-caption',caption);menu.classList.toggle('ui-topbar-menu',attached&&!caption);document.body.dataset.topbar=String(attached);menu.style.width=attached?frame.attachment.width+'px':'';
 // Single-layer topbar surface: crisp bottom radius + inset hairline seam only (no outer shadow clipped at HWND edges, no DWM acrylic double-layer).
 for(const [property,value]of Object.entries({background:'var(--ui-topbar-surface)',border:'0','border-radius':'0 0 var(--ui-radius-menu) var(--ui-radius-menu)','backdrop-filter':'var(--ui-topbar-filter)','box-shadow':'inset 1px 0 0 #ffffff14, inset -1px 0 0 #ffffff14, inset 0 -1px 0 #ffffff14'})){
  if(attached&&!caption)menu.style.setProperty(property,value,'important');else menu.style.removeProperty(property);
 }
 menu.classList.toggle('usage-panel',!!frame.usage);
 menu.classList.toggle('notice-panel',!!frame.rows||!!frame.preview);menu.classList.toggle('account-panel',!!frame.account);menu.classList.toggle('models-panel',!!frame.models);menu.classList.toggle('apps-panel',!!frame.apps);menu.setAttribute('role',frame.preview?'status':frame.rows||frame.account||frame.usage?'region':'menu');
 if(frame.preview){
  const row=document.createElement('div'),summary=document.createElement('p'),details=document.createElement('button');
  row.className='notice-preview-row';
  summary.className='notice-preview-text';summary.textContent=frame.preview;
  details.textContent='查看详情';details.onclick=()=>api.action({id:frame.id,action:'choose',value:'details'});
  row.onclick=ev=>{if(!ev.target.closest('button'))api.action({id:frame.id,action:'choose',value:'details'});};
  row.append(summary,details);
  menu.replaceChildren(row);
 }else if(frame.apps){const next=JSON.stringify(frame.apps);if(!fresh&&next===appsKey){resize();return;}appsKey=next;const focus=document.activeElement?.getAttribute?.('aria-label')?.replace(/^\S+ /,'');appRows(frame.apps,frame.id);if(focus&&!fresh)[...menu.querySelectorAll('.apps-pin')].find(b=>b.getAttribute('aria-label').endsWith(' '+focus))?.focus({preventScroll:true});}
 else if(frame.account)accountCard(frame.account,fresh);
 else if(frame.usage){
  if(fresh){
   const title=document.createElement('strong'),list=document.createElement('dl');
   title.textContent='本次会话用量';
   for(const {label,value} of frame.usage){
    const term=document.createElement('dt'),amount=document.createElement('dd');
    term.textContent=label;amount.textContent=value;list.append(term,amount);
   }
   menu.replaceChildren(title,list);
  }
 }
 else if(frame.rows){
  if(fresh){
   menu.replaceChildren();rows.clear();const heading=document.createElement('header'),title=document.createElement('strong'),clear=document.createElement('button'),close=document.createElement('button'),list=document.createElement('div');
   title.textContent='系统信息';clear.textContent='全部清除';close.className='notice-close ui-icon-button';close.type='button';close.setAttribute('aria-label','收起系统信息');close.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';
   clear.onclick=()=>api.action({id:frame.id,action:'choose',value:'clear'});close.onclick=()=>api.action({id:frame.id,action:'dismiss'});heading.append(title,clear,close);list.className='notice-list';menu.append(heading,list);
  }
  frame.rows.forEach((row,index)=>notice(row,index,frame.id));
 // AI-CHAIN: ui.surface-menu -> lib.model-tip | 原生菜单模型详情
 }else if(fresh||itemsKey!==JSON.stringify(frame.items)){
  itemsKey=JSON.stringify(frame.items);
  if(frame.models){renderModelsMenu(frame);}
  else{menu.replaceChildren(...frame.items.map(item=>{
   const button=document.createElement('button');button.type='button';button.role='menuitem';
   if(attached)button.textContent=item.label;
   else setMenuAction(button,item.id==='open'?'detach':item.id,item.label);
   button.onclick=()=>api.action({id:frame.id,action:'choose',value:item.id});
   return button;
  }));}
 }
 resize();if(fresh&&visible)present();
});
document.documentElement.addEventListener('mouseleave',()=>{if(current)void api.action({id:current,action:'leave'});});
document.fonts.ready.then(resize);
document.addEventListener('keydown',event=>{
 if(event.target?.matches?.('input,textarea'))return;
 if(event.key!=='Escape'&&menu.classList.contains('notice-panel'))return;
 menuKey(event,{items:()=>menu.querySelectorAll('.surface-model-search,.surface-model-item:not([hidden]) > button[role=menuitemradio],button[role=menuitem],summary'),tab:true,onEscape:()=>{if(current)void api.action({id:current,action:'dismiss'});}});
});
