// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: $; setupAccountStatus; setupAccount
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/account.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

const $=id=>document.getElementById(id);
import {reportSystemError} from './feedback.mjs';
import {hideModelTooltip,setTooltipRows} from './tooltip.mjs';
import {topbarMenuGeometry} from './interaction.mjs';
import {paintAccountAvatar} from './account-avatar.mjs';
// AI-NODE: topbar.account | 顶栏账号头像 | #account-status | topbar.account.state, popups.click-ownership
export function setupAccountStatus(api,{onError=()=>{}}={}){
 const button=$('account-status');if(!button||!api.account)return ()=>{};
 const avatar=button.querySelector('.account-status-avatar');let state={},menuRequest='',closed=false,revision=0,identity='';
 button.setAttribute('aria-expanded','false');
 function paint(){
  if(closed)return;
  const name=state.signedIn&&(state.user?.username||state.user?.name)||'Aieyra';
  const next=state.signedIn?String(state.user?.id??name):'';
  if(identity!==next){
   if(identity){dismiss();setTooltipRows(button,null);}
   identity=next;
  }
  button.hidden=!state.signedIn;
  button.setAttribute('aria-label',name+' · API 账号');
  const u=state.user||{},money=n=>n!=null&&Number.isFinite(Number(n))?'$'+(Number(n)/500000).toFixed(2):'—';
  setTooltipRows(button,state.signedIn?[{label:'余额',value:money(u.quota)},{label:'已用',value:money(u.usedQuota)},{label:'请求次数',value:u.requestCount!=null&&Number.isFinite(Number(u.requestCount))?Number(u.requestCount).toLocaleString('zh-CN'):'—'}]:null);
  paintAccountAvatar(avatar,name,state.signedIn?u.avatar:'');
 }
 async function open(){
  if(closed||!state.signedIn)return;
  if(menuRequest){dismiss();return;}
  hideModelTooltip(document,true);
  const id=crypto.randomUUID();menuRequest=id;button.setAttribute('aria-expanded','true');
  try{const box=topbarMenuGeometry(button,{align:'end',width:306});
   // AI-CHAIN: topbar.account -> topbar.account.card | workspace:account(menu) | topbar, popups | topbar.account.quota, topbar.account.compact, popups.click-ownership
   const r=await api.account({action:'menu',request_id:id,anchor:button.getBoundingClientRect().toJSON(),x:box.left,y:box.top,attachment:{kind:'topbar',width:box.width,maxHeight:box.maxHeight}});if(r?.ok===false)throw Error(r.error||'账号暂不可用');}
  catch(e){if(menuRequest===id)onError(e.message);}finally{if(menuRequest===id)clearRequest();}
 }
 function clearRequest(){menuRequest='';button.setAttribute('aria-expanded','false');}
 function dismiss(){if(!menuRequest)return;const id=menuRequest;clearRequest();void api.account({action:'dismiss_menu',request_id:id}).catch(()=>{});}
 const outside=event=>{if(!button.contains(event.target))dismiss();};
 const escape=event=>{
  if(event.key!=='Escape'||event.isComposing||!menuRequest)return;
  event.preventDefault();event.stopPropagation();dismiss();
  if(!button.hidden)button.focus({preventScroll:true});
 };
 document.addEventListener('keydown',escape,true);
 document.addEventListener('pointerdown',outside,true);document.addEventListener('workspace-view-request',dismiss);
 const stop=api.onAccountChanged?.(next=>{revision++;state=next;paint();});
 const ticket=revision;void api.account({action:'status'}).then(next=>{if(ticket===revision){state=next;paint();}}).catch(e=>onError(e.message));
 button.addEventListener('click',open);
 return ()=>{closed=true;dismiss();setTooltipRows(button,null);document.removeEventListener('keydown',escape,true);button.removeEventListener('click',open);document.removeEventListener('pointerdown',outside,true);document.removeEventListener('workspace-view-request',dismiss);stop?.();};
}
import { poolArea, modelPickerActions } from './pool-ui.mjs';
import { hoverCard, keyRow, openModelPicker } from './model-ui.mjs';
// Aieyra API 页（用户 2026-10-16）：登录后列出账号里全部 Key，每把一行：名称 · 截断 Key · 启用开关 · 获取模型列表（弹窗）。
// Key 原文由宿主取回写进配置（aieyra_key_drafts）；渲染层只拿到名称和截断显示。禁用一把 Key 时它加进池子的模型一并移出。
export function setupAccount(api,check,ctx){
 let state={signedIn:false},busy=false,operation=0,generation=0,keysLoading=null,keySignature='',avatarKey='',modelPicker=null;
 const fetching=new Set();
 let openingLogin=false,accountUpdated=false;
 const identity=s=>s.signedIn?String(s.user?.id||''):'';
 function accept(next){
  const id=identity(next),changed=id!==identity(state);
  if(changed){
   generation++;operation++;busy=false;keysLoading=null;fetching.clear();state={signedIn:false};
   modelPicker?.close();modelPicker=null;
  }
  state={...state,...next};
  if(changed)ctx.accountChanged(id);
 }
 const money=v=>v!=null&&Number.isFinite(Number(v))?(Number(v)/500000).toFixed(2):'—';
 const status=(text,error=false)=>{if(error)reportSystemError(text,$('aieyra-status'));else $('aieyra-status').textContent=text||'';};
 function paintAccount(){
  const signed=!!state.signedIn,u=state.user||{},name=u.username||u.name||'Aieyra',initial=signed?[...name][0].toUpperCase():'A';
  $('aieyra-account').dataset.signedIn=String(signed);
  const image=signed&&/^data:image\/(?:png|webp|jpeg);base64,/.test(u.avatar)?u.avatar:'',key=image||initial;
  if(key!==avatarKey){avatarKey=key;const face=$('aieyra-avatar');face.replaceChildren();if(image){const img=document.createElement('img');img.src=image;img.alt='';face.append(img);}else face.textContent=initial;}
  $('aieyra-name').textContent=signed?name:'Aieyra 账号';
  const retry=!!state.refreshError;
  const profile=signed?[u.nickname&&u.nickname!==name?u.nickname:'',u.signature||u.email,u.group?u.group+' 分组':'']:[retry?'登录状态待确认':'尚未登录'];
  $('aieyra-meta').replaceChildren(...profile.filter(Boolean).map(value=>{
   const detail=document.createElement('span');detail.textContent=value;return detail;
  }));
  $('aieyra-stats').hidden=!signed;
  $('aieyra-balance').textContent=money(u.quota);$('aieyra-used').textContent=money(u.usedQuota);
  $('aieyra-requests').textContent=u.requestCount!=null&&Number.isFinite(Number(u.requestCount))?Number(u.requestCount).toLocaleString('zh-CN'):'—';
  $('aieyra-edit-card').hidden=!signed;$('aieyra-login').hidden=signed;$('aieyra-logout').hidden=!signed;
  const sync=$('aieyra-sync');sync.hidden=!signed&&!retry;sync.disabled=busy||!!keysLoading||fetching.size>0;sync.setAttribute('aria-busy',String(!!keysLoading||retry&&busy));sync.querySelector('span').textContent=retry?(busy?'重试中…':'重试账号'):keysLoading?'同步中…':'同步 Key';
  sync.title=retry?'重新读取账号状态':state.keysSyncedAt?'上次同步 '+new Date(state.keysSyncedAt).toLocaleTimeString('zh-CN')+' · 重新同步当前账号':'同步当前登录账号的 Key 和可用状态';
  $('aieyra-logout').disabled=busy||!!keysLoading;
 }
 let closed=false;
 $('aieyra-edit-card').onclick=async()=>{
  if(!state.signedIn)return;
  try{check(await api.account({action:'profile'}));}
  catch(error){status(error.message,true);}
 };
 const connectionOf=token=>ctx.view()?.connections.find(c=>c.token_id===String(token.id)&&(!c.account_id||c.account_id===identity(state)));
 function paintKeys(){
  const box=$('aieyra-keys');
  const signature=JSON.stringify([state.signedIn,state.tokens,state.keyMasks,state.refreshError,ctx.view()?.connections,busy,!!keysLoading,[...fetching]]);if(signature===keySignature)return;keySignature=signature;
  if(!state.signedIn){box.replaceChildren();box.hidden=true;return;}
  box.hidden=false;
  const tokens=state.tokens||[],masks=state.keyMasks||{};
  if(!tokens.length){box.replaceChildren(Object.assign(document.createElement('p'),{className:'key-empty',textContent:state.refreshError?'Key 列表暂时无法读取。':'账号里还没有 Key，请在 Aieyra 网站创建。'}));return;}
  box.replaceChildren(...tokens.map(t=>{
   if(t.managed)return keyRow({id:'account:'+t.id,name:t.name,managed:true,meta:'系统托管 · 按模型自动选择分组'});
   const c=connectionOf(t),enabled=!!(t.usable&&c&&c.enabled!==false),unavailable=t.unavailableReason||'云端不可用';
   return keyRow({id:'account:'+t.id,name:t.name,mask:masks[t.id]||c?.key_mask||'',enabled,meta:!t.usable?unavailable:!c?(masks[t.id]?'待启用':'待同步'):!enabled?'本机已关闭':c.models?c.models+' 个在池':'',hint:!t.usable?unavailable+'，请在账号网站处理后点“同步 Key”':undefined,disabled:busy||!!keysLoading||!t.usable,fetching:fetching.has(t.id),
    onToggle:()=>toggle(t,c,!enabled),onFetch:()=>fetchKey(t)});
  }));
 }
 function paint(){
  paintAccount();paintKeys();
  const view=ctx.view();if(!view)return;
  const models=state.signedIn?view.models.filter(m=>m.source==='aieyra'):[];
  $('aieyra-pool').replaceChildren(poolArea({title:'Aieyra 模型池',models,disabled:busy,empty:state.signedIn?'暂无模型':'登录后可获取模型',onEdit:ctx.editModel,onRemove:m=>ctx.remove(m,'aieyra-status'),decorate:hoverCard}));
 }
 async function run(fn){if(busy)return;busy=true;paint();const op=++operation;try{await fn(()=>op===operation);}catch(e){if(op===operation)status(e.message,true);}finally{if(op===operation){busy=false;paint();}}}
 // The host has already read account and Key metadata. Only an explicit
 // sync may request every Key. A row action belongs to that one row.
 async function loadKeys(tokenID=''){
  if(!state.signedIn)return;
  const captured=generation;
  while(keysLoading){
   const pending=keysLoading;
   let failed=null;
   try{await pending;}catch(e){failed=e;}
   if(captured!==generation||!state.signedIn)return;
   if(!tokenID){if(failed)throw failed;return;}
   if(!failed&&state.keyMasks?.[tokenID])return;
  }
  const task=Promise.resolve().then(async()=>{try{
   const r=check(await api.account(tokenID?{action:'keys',token_id:tokenID}:{action:'sync'}));
   if(captured!==generation)return;
   accept(r);
   // A completed sync is authoritative for masks. An unrelated pool refresh
   // must not hold the sync button or overwrite a later connection edit.
   if(tokenID)await ctx.call({op:'view'});
   else void ctx.refreshPool().catch(error=>{
    if(!closed&&captured===generation)reportSystemError(error);
   });
  }finally{if(keysLoading===task){keysLoading=null;paint();}}});
  keysLoading=task;paint();return task;
 }
 // 每把 Key 第一次用到时由后端收成连接 user-aieyra-<编号>，再取列表。
 async function catalogFor(t){
  const captured=generation;
  await loadKeys(String(t.id));
  if(captured!==generation)throw Error('账号已变化，请重新选择');
  const r=await ctx.call({op:'catalog',token_id:String(t.id),refresh:true});
  if(r.ok===false)throw Error(r.errors?.[0]||'模型列表获取失败');
  return {id:r.connection_id,label:t.name,models:r.models};
 }
 async function fetchKey(t){
  if(fetching.has(t.id)||busy||keysLoading)return;const captured=generation;fetching.add(t.id);status('正在获取 '+t.name+' 的模型列表…');paint();
  try{const source=await catalogFor(t);if(captured!==generation)return;status(source.models.length?'':'这把 Key 暂无可用模型');picker('Aieyra · '+t.name,[source],String(t.id));
   const opened=modelPicker;
   void ctx.call({op:'catalog',token_id:String(t.id),metadata:true}).then(r=>{
    if(modelPicker!==opened||captured!==generation||!r.ok)return;
    const details=new Map(r.models.map(m=>[m.id,m.info]));
    for(const m of source.models)if(details.has(m.id))m.info=details.get(m.id);
    opened.refresh();
   }).catch(()=>{});}
  catch(e){if(captured===generation)status(e.message,true);}finally{if(captured===generation){fetching.delete(t.id);paint();}}
 }
 function picker(title,sources,id){
  modelPicker=openModelPicker({title,sources,opener:()=>[...document.querySelectorAll('.key-line')].find(n=>n.dataset.keyId==='account:'+id)?.querySelector('.key-line-fetch'),ctx:modelPickerActions(ctx,'aieyra-status')});
 }
 async function toggle(t,c,enabled){
  await run(async current=>{
   let connection=c;
   if(enabled){await loadKeys(String(t.id));if(!current())return;const r=await ctx.call({op:'aieyra_key',token_id:String(t.id)});connection=r.connections?.find(x=>x.token_id===String(t.id));}
   if(!current())return;
   if(!connection)throw Error('这把 Key 暂时读不到，请重试');
   const removed=!enabled?ctx.view().models.filter(m=>m.connection_id===connection.id).length:0;
   await ctx.call({op:'key_enabled',connection_id:connection.id,enabled});
   if(current())status(enabled?'已启用 '+t.name:'已禁用 '+t.name+(removed?'，移出 '+removed+' 个模型':''));
  });
 }
 $('aieyra-login').onclick=async()=>{
  const login=$('aieyra-login');
  if(openingLogin){
   try{check(await api.account({action:'login'}));}catch(error){status(error.message,true);}
   return;
  }
  openingLogin=true;paintAccount();status('');
  let dismissed=false;
  try{dismissed=check(await api.account({action:'login',wait_for_close:true})).closed===true;}
  catch(error){status(error.message,true);}
  finally{openingLogin=false;paintAccount();}
  if(dismissed&&login.checkVisibility()&&!login.disabled)login.focus({preventScroll:true});
 };
 $('aieyra-logout').onclick=()=>run(async current=>{const r=check(await api.account({action:'logout'}));if(current())receiveAccount(r);});
 // A background refresh can arrive before the settings page is even shown.
 // Keep its diagnostic and recovery action here, once, until it succeeds.
 function receiveAccount(next){
  const before=identity(state),previous=state.refreshError;accept(next);paint();
  if(next.error&&!next.refreshError)status(next.error,true);
  else if(state.refreshError)status(state.refreshError+'，可重试账号或重新登录。');
  else if(previous||identity(next)!==before)status('');
 }
 $('aieyra-sync').onclick=()=>run(async current=>{
  if(state.refreshError){
   const r=check(await api.account({action:'refresh'}));
   if(current())receiveAccount(r);
   return;
  }
  status('正在同步账号 Key…');await loadKeys();if(current())status(state.keysNotice||'已同步 '+(state.tokens||[]).filter(t=>t.usable).length+' 把 Key');
 });
 const stopAccount=api.onAccountChanged?.(next=>{if(closed)return;accountUpdated=true;receiveAccount(next);});
 return {
  initialize(next){if(closed)return;if(next&&!accountUpdated)receiveAccount(next);else paint();},
  paint,
  close(){
   if(closed)return;
   closed=true;generation++;operation++;fetching.clear();
   try{stopAccount?.();}catch{}
  },
 };
}
