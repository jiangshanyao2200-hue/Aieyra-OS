// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupStatusIndicators; setupSessionStatus
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/session-status.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {programForView} from './program-agent-surface.mjs';
import {bindDialog,bindMenuKeys,bindMenuPointerFocus,positionTopbarMenu,topbarMenuGeometry} from './interaction.mjs';
import {displayModelName,sessionModelChoices} from './model-ui.mjs';
import {usageReadouts} from './status.mjs';
import {animateUI,cancelMotion,motionAllowed,observeMotion} from './motion.mjs';
import {setModelTooltip,setTooltipRows,hideModelTooltip} from './tooltip.mjs';
import {officialWindow} from './model-context.mjs';

// Measure the readouts together: stable rotation without an oversized blank slot.
export function setupStatusIndicators(doc=document){
 const win=doc.defaultView,root=doc.getElementById('session-indicators'),usage=doc.getElementById('usage-anchor'),model=doc.getElementById('model-display');
 const emptyOrbit=doc.createElementNS('http://www.w3.org/2000/svg','circle');emptyOrbit.setAttribute('class','model-empty-orbit');emptyOrbit.setAttribute('cx','12');emptyOrbit.setAttribute('cy','12');emptyOrbit.setAttribute('r','8');model.querySelector('svg')?.append(emptyOrbit);
 const total=doc.getElementById('usage-total'),current=doc.getElementById('usage-current'),name=doc.getElementById('model-name');
 // DOM shaping includes tabular digits, font features and spacing that canvas
 // font shorthand cannot represent. Re-measure only when text or type changes.
 const measure=doc.createElement('span');measure.className='status-readout-measure';measure.setAttribute('aria-hidden','true');root.append(measure);
 const typography=['fontFamily','fontSize','fontWeight','fontStyle','fontStretch','fontVariant','fontFeatureSettings','fontVariationSettings','letterSpacing','wordSpacing','textTransform'];
 const textWidth=(texts,style)=>{for(const key of typography)measure.style[key]=style[key];measure.textContent=texts.join('\n');return Math.ceil(measure.getBoundingClientRect().width);};
 const sizeLabels=usage.querySelector('.status-readout');
 sizeLabels.setAttribute('aria-hidden','true');sizeLabels.hidden=false;
 let measured='',modelWidth=176;
 let data=null,values=null,contentKey='',index=0,timer=0,fitFrame=0,closed=false,held=false,wide=false,scope='';
 const shown=()=>!closed&&!doc.hidden&&doc.body.dataset.visible!=='false';
 const visible=()=>!closed&&!doc.hidden&&doc.body.dataset.visible!=='false'&&(!root.checkVisibility||root.checkVisibility({checkVisibilityCSS:true}));
 function measureWidths(){
  const modelStyle=win.getComputedStyle(name),modelText=name.textContent;
  const signature=JSON.stringify([modelText,...typography.map(k=>modelStyle[k])]);
  if(signature!==measured){measured=signature;modelWidth=Math.min(210,textWidth([modelText],modelStyle)+52);root.style.setProperty('--model-width',Math.max(64,modelWidth)+'px');}
 }
 function paintLayout(){
  model.dataset.wide=model.parentElement.dataset.wide=String(wide);model.dataset.expanded=String(wide);
 }
 function paint(animate=false){
  if(!data)return;
  root.dataset.unconfigured=String(!!data.unconfigured);model.disabled=model.hidden;usage.disabled=false;
  const item=values.items[index];
  total.textContent='';total.hidden=true;delete total.dataset.tip;
  current.textContent=item.label+' '+item.value;delete current.dataset.tip;current.dataset.metric=item.key;
  setTooltipRows(usage,values.rows);usage.setAttribute('aria-label',[data.title||'当前会话','本次总用量 '+values.total,current.textContent,data.context?.local_projection===true?'上下文已精简，原文保留':'','用量详情'].filter(Boolean).join('，'));
  usage.dataset.active=model.dataset.active=String(!!data.active);
  for(const [i,id] of ['input-count','output-count','cache-count','compression-count'].entries()){const node=doc.getElementById(id);node.textContent=['输入','输出','缓存','上下文'][i]+' '+values.items[i].value;node.dataset.tip=values.items[i].tip.replace(/^(IN|OUT) /,'');}
  name.textContent=data.unconfigured?'选择模型':displayModelName(data.model);name.hidden=false;name.setAttribute('aria-hidden','true');
  model.dataset.tip=data.model||'选择模型';model.setAttribute('aria-label',(data.model||'选择模型')+'；切换当前会话模型');
  paintLayout();
  if(animate)animateUI(current,[{opacity:0,transform:'translateY(7px)',filter:'blur(1.5px)'},{opacity:1,transform:'translateY(0)',filter:'blur(0px)'}],{duration:300,easing:'cubic-bezier(.22,.82,.2,1)',key:'usage-readout'});
 }
 function stop(){win.clearTimeout(timer);timer=0;cancelMotion(current);}
 function schedule(){
  if(timer||!data||data.unconfigured||!visible()||held||!motionAllowed(doc))return;
  timer=win.setTimeout(()=>{
   timer=0;if(data?.unconfigured||!visible()||held||!motionAllowed(doc))return;
   index=(index+1)%values.items.length;
   paint(true);schedule();
  },4200);
 }
 function fit(){
  if(!data||!visible())return;
  const bar=root.parentElement,style=win.getComputedStyle(bar),gap=parseFloat(style.columnGap)||0;
  const peers=[...bar.children].filter(n=>n!==root&&!n.hidden&&win.getComputedStyle(n).display!=='none');
  const width=n=>{
   if(n.id!=='desktop-dock')return n.getBoundingClientRect().width;
   const children=[...n.children].filter(c=>!c.hidden&&win.getComputedStyle(c).display!=='none'),space=parseFloat(win.getComputedStyle(n).columnGap)||0;
   return Math.max(124,children.reduce((sum,c)=>{
    const box=win.getComputedStyle(c);
    return sum+c.getBoundingClientRect().width+(parseFloat(box.marginLeft)||0)+(parseFloat(box.marginRight)||0);
   },0)+space*Math.max(0,children.length-1));
  };
  const occupied=peers.reduce((sum,n)=>sum+width(n),0)+gap*peers.length+(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0);
  // Reserve only the measured label and readout while deciding whether to expand.
  const available=bar.clientWidth-occupied;
  measureWidths();
  root.dataset.compact=String(win.innerWidth<800||available<180);
  // The model button, gap and percentage readout need up to 166 CSS px.
  // Keep this decision independent of the collapsed readout's current size.
  root.dataset.iconsOnly=String(available<168);
  // Usage rotates independently. Keep the selected model visible whenever it fits.
  wide=root.dataset.iconsOnly!=='true'&&available>=usage.offsetWidth+modelWidth+16;
  paintLayout();schedule();
 }
 // Core snapshots update the readouts immediately. Their layout reads belong
 // to one frame after the snapshot's DOM writes, not its receiving task.
 function requestFit(){if(!fitFrame&&shown())fitFrame=win.requestAnimationFrame(()=>{fitFrame=0;fit();});}
 function cancelFit(){win.cancelAnimationFrame(fitFrame);fitFrame=0;}
 function resume(){if(closed)return;stop();paintLayout();if(shown())requestFit();else cancelFit();}
 const invalidate=()=>{measured='';resume();};
 const enter=()=>{held=true;stop();},leave=()=>{held=root.contains(doc.activeElement);if(!held)schedule();};
 const focus=()=>{held=true;stop();},blur=()=>win.queueMicrotask(()=>{held=root.matches(':hover')||root.contains(doc.activeElement);if(!held)schedule();});
 root.addEventListener('pointerenter',enter);root.addEventListener('pointerleave',leave);root.addEventListener('focusin',focus);root.addEventListener('focusout',blur);
 const resize=win.ResizeObserver?new win.ResizeObserver(requestFit):null;resize?.observe(root.parentElement);// Sign-in, alerts and module controls change independently of viewport size.
 for(const id of ['desktop-dock','account-status','system-slot','module-bell']){
  const peer=doc.getElementById(id);if(peer)resize?.observe(peer);
 }
 win.addEventListener('resize',resume);doc.addEventListener('visibilitychange',resume);doc.addEventListener('workspace-theme-change',invalidate);doc.fonts?.addEventListener('loadingdone',invalidate);const stopMotion=observeMotion(doc,resume);
 return {update(value){
  if(closed)return;
  const changed=scope!==value.scope,next=usageReadouts(value.usage,value.context),key=JSON.stringify([value.model||'',value.title||'当前会话',!!value.active,!!value.unconfigured,next]);
  scope=value.scope;data=value;values=next;
  if(changed||index>=values.items.length){index=0;stop();}else if(value.unconfigured)stop();
  // Stream phases can refresh the titlebar while every displayed metric stays
  // unchanged. Geometry is invalidated separately by size, theme and font events.
  if(changed||key!==contentKey){contentKey=key;paint();requestFit();}
 },close(){closed=true;stop();cancelFit();stopMotion();measure.remove();resize?.disconnect();win.removeEventListener('resize',resume);doc.removeEventListener('visibilitychange',resume);doc.removeEventListener('workspace-theme-change',invalidate);doc.fonts?.removeEventListener('loadingdone',invalidate);root.removeEventListener('pointerenter',enter);root.removeEventListener('pointerleave',leave);root.removeEventListener('focusin',focus);root.removeEventListener('focusout',blur);}};
}

// The title bar follows the viewed conversation. Background activity never
// selects another conversation, and an asynchronous read cannot change ownership.
// AI-NODE: topbar.usage | 顶栏会话统计 | #usage-anchor | topbar.usage.switch, topbar.usage.hover, handover.pending, handover.stop
export function setupSessionStatus(api,navigation,{doc=document,home=()=>null,changed=()=>{},notice=()=>{}}={}){
 const win=doc.defaultView,button=doc.getElementById('model-display');
 const indicators=doc.getElementById('session-indicators');
 let hiddenForDirectory=false;
 function restoreIndicators(){
  if(hiddenForDirectory)indicators.hidden=false;
  hiddenForDirectory=false;
 }
 let scope={kind:'home',id:home()?.session_id||''},view=null,children=null,epoch=0,timer=0,closed=false,paused=false,loadingEpoch=-1,pending=false,lastError='';
 let modelPool=null,poolRead=null,poolRetry=0,poolEpoch=0;
 // The Workspace toolbar follows the visible Aria project, never a parked
 // Mira contact or whichever conversation happens to be most recent.
 function programSelection(program,open=false){
  const action=open?'program_open':'program';
  if(program==='iris')return null;
  if(program!=='workspace')return {action,program};
  const project_id=navigation.projectId||doc.getElementById('code-module-view')?.dataset.projectId;
  return project_id?{action,program:'workspace',project_id}:null;
 }
 const transition=doc.createElement('div');transition.className='session-handoff';transition.hidden=true;
 transition.setAttribute('role','status');doc.body.append(transition);
 let pendingModel=null,fadeTimer=0;
 function hideTransition(){
  win.clearTimeout(fadeTimer);fadeTimer=0;transition.hidden=true;pendingModel=null;
 }
 function drawTransition(){
  const t=pendingModel;if(!t)return;
  if(key(scope)!==t.owner){hideTransition();return;}
  const current=scope.kind==='home'?home():view;
  const same=current?.roles?.find(a=>a.id===t.actor.id&&a.generation===t.actor.generation);
  if(t.busy&&same&&['running','queued','waiting_user','cancelling'].includes(same.state))return;
  if(t.busy&&!same&&!current?.roles?.length)return;
  t.busy=false;
  if(fadeTimer)return;
  transition.textContent='已切换至 '+t.label;
  fadeTimer=win.setTimeout(()=>{fadeTimer=0;hideTransition();},3400);
 }
 function switched(label,owner,actor,project){
  hideTransition();
  const busy=!!actor?.generation&&['running','queued','waiting_user','cancelling'].includes(actor.state);
  transition.hidden=false;transition.textContent=busy?'下轮切至 '+label:'已切换至 '+label;
  pendingModel={owner:key(scope),label,actor:actor||{},busy};
  if(!busy){drawTransition();return;}
  const cut=doc.createElement('button');cut.type='button';cut.textContent='立即中断并切换';
  cut.onclick=async()=>{
   if(!pendingModel||pendingModel.actor!==actor||pendingModel.owner!==key(scope))return;
   cut.disabled=true;
   try{
    // Cancel only this generation, never the partner or its image orders.
    if(owner.kind==='home')check(await api.cancel({task_id:owner.id,generation:actor.generation}));
    else check(await api.conversation({action:'cancel',id:actor.id,generation:actor.generation,...(project?{project_id:project}:{})}));
    cut.textContent='正在停止';void refresh();
   }catch(e){notice(e.message);cut.disabled=false;}
  };
  transition.append(cut);
 }
 const currentModel=()=>{const current=scope.kind==='home'?home():view;return modelPool?.find(m=>m.id===current?.model_id)||(current?.model_name?{name:current.model_name}:null);};
 // AI-CHAIN: topbar.usage -> lib.model-tip | 用量区模型浮卡
 setModelTooltip(button,currentModel);
 async function refreshModels(){
  if(closed||paused||view?.program==='iris'||poolRead||modelPool||Date.now()<poolRetry||!api.onboard)return;
  const mine=poolEpoch;poolRead=api.onboard({action:'pool',op:'view'});
  try{const result=check(await poolRead);if(!closed&&!paused&&mine===poolEpoch){modelPool=result.models||[];setModelTooltip(button,currentModel);}}
  catch{if(!closed&&!paused&&mine===poolEpoch)poolRetry=Date.now()+30000;}finally{poolRead=null;}
 }
 const check=r=>{if(r?.ok===false)throw Error(r.error||'读取失败');return r;};
 const key=s=>s.kind+':'+s.id;
 function publish(){
  if(closed||paused||scope.kind==='directory')return;
  restoreIndicators();
  if(scope.kind==='home'){const h=home();if(!h||h.session_id!==scope.id)return;const childMatch=children?.id===(h.link?.scope||scope.id)?children:null;view={...h,id:h.session_id,title:'Eyra',kind:'home',roles:[...(h.roles||[]),...(childMatch?childMatch.roles:[])],...(childMatch?.outcomes?{outcomes:childMatch.outcomes}:{}),context:h.roles?.find(r=>r.role==='matrix')?.context,model_target:h.session_id};}
  const value=view||{id:scope.id,session_id:scope.id,kind:scope.kind,program:scope.kind==='program'?programForView(navigation.current):'',title:'会话',roles:[],model_name:'',ready:false,configured:false};
  changed(value);drawTransition();setModelTooltip(button,currentModel);void refreshModels();doc.dispatchEvent(new win.CustomEvent('aieyra:session-status',{detail:value}));
 }
 // Directory and public-room pages have no personal model or usage ledger.
 // Retire any pending reads/menu before a later group focus can register.
 function clearSelection(){
  if(closed||scope.kind==='directory')return;
  epoch++;clearTimeout(timer);timer=0;pending=false;
  cancelOpening();hideTransition();if(dialog.open)dialog.close();
  scope={kind:'directory',id:''};view=null;children=null;lastError='';
  if(indicators&&!indicators.hidden){indicators.hidden=true;hiddenForDirectory=true;}
 }
 function select(next){
  if(closed||(!next?.id&&next?.kind!=='home'))return;
  if(key(next)!==key(scope)){
   scope=next;epoch++;cancelOpening();view=null;children=null;
   if(dialog.open)dialog.close();publish();
  }
  void refresh();
 }
 // Iris owns one accounting session per project. Resolve the existing owner;
 // neither the fixed artist label nor a Home session identifies its ledger.
 async function readIrisOwner(projectId,mine){
  try{
   const result=check(await api.workspaceCanvas({action:'iris_usage',projectId}));
   if(closed||paused||epoch!==mine||view?.projectId!==projectId)return;
   const owner=result?.value?.owner;
   if(owner?.project_id!==projectId||owner.actor_id!=='artist-default'||!owner.session_id)throw Error('无法定位 Iris 当前会话');
   const {summary,context}=result.value;
   lastError='';
   if(view.usage_scope===owner.session_id&&JSON.stringify([summary,context])===JSON.stringify([view.usageSummary,view.context]))return;
   view={...view,session_id:owner.session_id,usage_scope:owner.session_id,usageSummary:summary,context};publish();
  }catch(error){if(!closed&&!paused&&epoch===mine&&view?.projectId===projectId&&error.message!==lastError){lastError=error.message;notice(error.message);}}
 }
 function navigate(event){
  const program=programForView(navigation.current);
  // Iris has its own canvas picker. Other programs share the session picker,
  // including Nova in the main and detached Hub windows.
  const usageOnly=program==='iris';
  button.hidden=button.disabled=usageOnly;
  if(indicators)indicators.dataset.usageOnly=String(usageOnly);
  if(navigation.is('contacts-module-view')||navigation.is('contacts-view')||navigation.is('growth-room-view'))return clearSelection();
  if(usageOnly){
   const projectId=navigation.projectId||doc.getElementById('workspace-module-view')?.dataset.projectId;
   if(scope.kind==='program'&&scope.id==='iris'&&view?.projectId===projectId&&view)return;
   epoch++;cancelOpening();if(dialog.open)dialog.close();
   clearTimeout(timer);pending=false;lastError='';hideTransition();scope={kind:'program',id:'iris'};
   view={...scope,session_id:'iris',program:'iris',projectId,title:'Iris',roles:[],ready:true,model_name:''};
   publish();if(projectId&&api.workspaceCanvas)void refresh();return;
  }
  if(program){
   // The projection can publish its durable session earlier in this same navigation event.
   if(scope.kind!=='program'||view?.program!==program)select({kind:'program',id:program});
  }else if(navigation.is('conversation-view'))select({kind:'conversation',id:doc.body.dataset.conversationId});
  else if(navigation.is('group-view')){
   // Navigation publishes the new key before groups.mjs updates the body.
   const route=event?.detail?.key;
   select({kind:'group',id:route?.startsWith('group:')?route.slice('group:'.length):doc.body.dataset.groupId});
  }else select({kind:'home',id:home()?.session_id});
 }
 async function refresh(){
  clearTimeout(timer);timer=0;if(closed||paused||!scope.id||doc.hidden)return;if(loadingEpoch===epoch){pending=true;return;}loadingEpoch=epoch;
  const mine=epoch,selected={...scope},accountingId=scope.kind==='home'?(home()?.link?.scope||scope.id):scope.id;
  try{
   // A projection may put a durable session/contact ID in scope.id. Only
   // the active page can supply a program name for the Core binding.
   const program=selected.kind==='program'?programForView(navigation.current):'';
   if(selected.kind==='program'&&!program)return;
   if(program==='iris'){
    if(view?.projectId&&api.workspaceCanvas)await readIrisOwner(view.projectId,mine);
    return;
   }
   if(program==='coding'){
    const binding=check(await api.conversation({action:'program',program:'coding'}));if(mine!==epoch||closed||paused)return;
    view={id:binding.binding.scope_id,session_id:binding.binding.scope_id,kind:'group',program:'coding',title:'Coding',configured:binding.configured,ready:binding.configured,roles:[],model_name:''};
    if(binding.binding.host_session_id){const usage=check(await api.conversation({action:'session_usage',id:binding.binding.scope_id}));if(mine!==epoch||closed||paused)return;const row=usage.sessions.find(s=>s.id===binding.binding.scope_id);if(row)view={...view,...row,kind:'group',program:'coding',configured:binding.configured,ready:binding.configured};}
   }else if(selected.kind==='program'){
    const source=programSelection(program);if(!source)return;
    const binding=check(await api.conversation(source));
    if(mine!==epoch||closed||paused||(source.project_id&&source.project_id!==programSelection(program)?.project_id))return;
    const session=binding.session||null,contact={...binding.contact};
    if(session?.model_id)contact.model_id=session.model_id;
    const modelName=modelPool?.find(m=>m.id===contact.model_id)?.name||contact.model_id||'';
    const nextId=session?.id||contact.id||selected.id;
    view={...(session?.id&&view?.id===nextId?view:{roles:[]}),id:nextId,session_id:nextId,kind:'program',program,title:contact.name||program,configured:binding.configured!==false&&!!contact.model_id,ready:binding.configured!==false&&!!contact.model_id,model_id:contact.model_id||'',model_name:modelName,revision:session?.revision,model_target:session?.id||''};
    if(session?.id&&view.configured){
     const result=check(await api.conversation({action:'session_usage',id:session.id}));
     if(mine!==epoch||closed||paused||(source.project_id&&source.project_id!==programSelection(program)?.project_id))return;
     const row=result.sessions?.find(s=>s.id===session.id);
     if(row)view={...view,...row,kind:'program',program,title:contact.name||row.title||program,configured:true,ready:true,model_id:contact.model_id||row.model_id||'',model_name:modelName||row.model_name||''};
    }
   // AI-CHAIN: topbar.usage -> desktop.ipc | session_usage 按当前会话读取 | topbar | topbar.usage.switch
   }else{const result=check(await api.conversation({action:'session_usage',id:accountingId}));if(mine!==epoch||closed||paused||selected.kind==='home'&&accountingId!==(home()?.link?.scope||scope.id))return;const row=result.sessions.find(s=>s.id===accountingId);if(selected.kind==='home')children=row;else view=row?{...view,...row,kind:selected.kind,ready:true}:null;}
   lastError='';publish();
  }
  catch(e){if(mine===epoch&&!closed&&!paused){view=null;publish();if(e.message!==lastError)notice(e.message);lastError=e.message;}}
  finally{if(loadingEpoch===mine){loadingEpoch=-1;if(!closed&&!paused&&scope.id){timer=setTimeout(refresh,pending?0:view?.program==='iris'?6000:1500);pending=false;}}}
 }
 const dialog=doc.createElement('dialog');dialog.className='session-model-menu ui-menu ui-topbar-menu';dialog.setAttribute('aria-label','切换当前会话模型');doc.body.append(dialog);
 let opening=false,saving=false,openEpoch=0,nativeRequest='';
 function cancelOpening(){openEpoch++;opening=false;button.setAttribute('aria-busy','false');if(nativeRequest){void api.sessionModelMenu?.({action:'dismiss',request_id:nativeRequest}).catch(()=>{});nativeRequest='';button.setAttribute('aria-expanded','false');}}
 button.classList.add('ui-topbar-trigger');button.setAttribute('aria-expanded','false');
 const dialogLife=bindDialog(dialog,{opener:button,onClose:()=>button.setAttribute('aria-expanded','false')});
 const stopMenu=bindMenuKeys(dialog,{items:()=>dialog.querySelectorAll('button')});
 const stopPointer=bindMenuPointerFocus(dialog);
 const menuGeometry={region:doc.getElementById('session-indicators')||button.parentElement||button,minWidth:360,maxHeight:384};
 let menuFrame=0;
 const positionModels=()=>{if(dialog.open)positionTopbarMenu(dialog,button,menuGeometry);};
 const scheduleModels=()=>{
  if(closed||!dialog.open||menuFrame)return;
  if(typeof win.requestAnimationFrame==='function'){
   menuFrame=win.requestAnimationFrame(()=>{menuFrame=0;if(!closed)positionModels();});
  }else positionModels();
 };
 win.addEventListener('resize',scheduleModels);win.visualViewport?.addEventListener('resize',scheduleModels);win.visualViewport?.addEventListener('scroll',scheduleModels);
 const menuSize=win.ResizeObserver?new win.ResizeObserver(scheduleModels):null;menuSize?.observe(doc.getElementById('session-indicators')||button);
 async function presentModels(mine,request){
  // Reopening the picker supersedes the last acknowledgement, but a queued
  // handoff still owns its stop action until that generation finishes.
  if(pendingModel&&!pendingModel.busy)hideTransition();
  hideModelTooltip(doc,true);
  if(!api.sessionModelMenu){dialogLife.show();positionModels();button.setAttribute('aria-expanded','true');dialog.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});hideModelTooltip(doc);return;}
  // Menus own a native top layer. A DOM modal would hide the entire program
  // WebContentsView, including its IDE and live chat, to make room for it.
  const box=topbarMenuGeometry(button,menuGeometry),options=[...dialog.querySelectorAll('button')],id='model:'+request+':'+Date.now();
  nativeRequest=id;button.setAttribute('aria-expanded','true');
  try{
   const result=await api.sessionModelMenu({request_id:id,anchor:button.getBoundingClientRect().toJSON(),x:box.left,y:box.top,attachment:{kind:'topbar',width:box.width,maxHeight:box.maxHeight},title:dialog.querySelector('p')?.textContent||'选择模型',items:options.map((option,index)=>({id:String(index),label:option.textContent,selected:option.getAttribute('aria-pressed')==='true',model:option.modelCard||null,params:option.modelParams||null}))});
   if(nativeRequest!==id||closed||paused||mine!==epoch||request!==openEpoch)return;
   nativeRequest='';button.setAttribute('aria-expanded','false');
   const chosenId=typeof result==='object'&&result!==null?result.id:result;
   const chosenParams=typeof result==='object'&&result!==null?result.payload:null;
   if(chosenId!==null&&chosenId!==undefined&&options[Number(chosenId)])await options[Number(chosenId)].onclick(chosenParams);
  }finally{if(nativeRequest===id){nativeRequest='';button.setAttribute('aria-expanded','false');}}
 }
 async function savePoolParams(profileId,changes){
  if(!api.onboard||!profileId||!changes)return;
  const runOp=async(opPayload,retry=true)=>{
   const viewRes=check(await api.onboard({action:'pool',op:'view'}));
   const res=await api.onboard({action:'pool',expected_version:viewRes.version,...opPayload});
   if(res?.ok===false&&res.code==='version_conflict'&&retry)return runOp(opPayload,false);
   return check(res);
  };
  if(changes.thinking&&changes.thinking.key){
   await runOp({op:'thinking',id:profileId,key:changes.thinking.key,value:changes.thinking.value});
  }
  if(Number.isSafeInteger(changes.compact_at_tokens)&&changes.compact_at_tokens>=0){
   await runOp({op:'context',id:profileId,key:'compact_at_tokens',value:changes.compact_at_tokens,mode:'custom'});
  }
 }
 async function menuPool(){
  if(modelPool)return {models:modelPool};
  if(!api.onboard)return null;
  // Metadata supplies the optional parameter editor. The session service owns
  // the selectable IDs and can still switch models while settings are offline.
  let timeout;
  try{
   const result=await Promise.race([poolRead||api.onboard({action:'pool',op:'view'}),
    new Promise(resolve=>{timeout=setTimeout(resolve,350);})]);
   if(result?.ok!==false&&Array.isArray(result?.models))return result;
  }catch{}finally{clearTimeout(timeout);}
  return modelPool?{models:modelPool}:null;
 }
 async function openModels(){
  if(button.hidden||button.disabled)return;
  if(closed||paused||saving||!scope.id)return;if(opening){cancelOpening();return;}if(dialog.open){dialog.close();return;}opening=true;
  const mine=epoch,request=++openEpoch,program=scope.kind==='program'?programForView(navigation.current):'',owner=program==='coding'?{kind:'group',id:view?.id||scope.id}:{...scope};
  try{
   if(scope.kind==='program'&&!program)return;
   const source=program?programSelection(program,program!=='coding'):{action:'session_usage',id:owner.id};
   if(!source){
    if(program==='workspace')notice('请先选择编程项目，再切换会话模型');
    return;
   }
   // The home binding comes from its live snapshot. A usage ledger read
   // contributes nothing to that binding and must not block this menu.
   button.setAttribute('aria-busy','true');
   const [models,status,pool]=await Promise.all([api.conversation({action:'models'}),owner.kind==='home'?null:api.conversation(source),menuPool()]);
   if(mine!==epoch||request!==openEpoch||closed||paused)return;
   button.setAttribute('aria-busy','false');check(models);check(status);
   if(pool?.models){modelPool=pool.models;setModelTooltip(button,currentModel);}
   let current=program?status.contact:owner.kind==='home'?home():status.sessions?.find(s=>s.id===owner.id),roleDefault=null;
   if(program&&program!=='coding'){
    if(!status.session?.id){dialog.replaceChildren(modelSettingsButton('配置模型连接'));await presentModels(mine,request);return;}
    const session=status.session;
    current={...session,model_inherited:!session.model_override,model_target:session.id};
    owner.id=session.id;
   }
   if(program==='coding'){
    owner.id=status.binding.scope_id;
    if(status.binding.host_session_id){const usage=check(await api.conversation({action:'session_usage',id:owner.id}));current=usage.sessions?.find(s=>s.id===owner.id);}
    else if(api.builtinRole){roleDefault=check(await api.builtinRole({action:'read',builtin:'cota'}));current={...status.contact,model_id:roleDefault.model_id,model_inherited:!roleDefault.model_binding};}
    else current=null;
    if(mine!==epoch||request!==openEpoch||closed||paused)return;
   }if(!current){dialog.replaceChildren(modelSettingsButton('配置模型连接'));await presentModels(mine,request);return;}
   const active=current.model_id,binding={...owner,target:current.model_target||owner.id,revision:current.revision,expected_model:active};
   const title=doc.createElement('p');title.textContent=roleDefault?'Cota 默认模型':'当前会话';dialog.replaceChildren(title);
   const inheritLabel=roleDefault||program&&status.contact?.model_inherited?'跟随 Eyra':'使用角色默认模型';
   const inherited=(program!=='coding'||roleDefault)&&current.model_inherited||(!program||program==='coding'&&!roleDefault)&&current.model_override===false;
   const choices=sessionModelChoices(models,{active:inherited?'':active,pool:pool?.models,inheritLabel:owner.kind==='home'?'':inheritLabel});
   for(const {model,poolEntry,card,label,selected} of choices){
    const option=doc.createElement('button');option.type='button';option.textContent=label;option.setAttribute('aria-pressed',String(selected));
    option.onclick=async(paramChanges)=>{if(saving||mine!==epoch||closed||paused)return;saving=true;for(const b of dialog.querySelectorAll('button'))b.disabled=true;
     try{
      if(model.id&&paramChanges&&(paramChanges.thinking||Number.isSafeInteger(paramChanges.compact_at_tokens))){
       await savePoolParams(model.id,paramChanges);
       if(mine!==epoch||closed||paused)return;
      }
      if(roleDefault){check(await api.builtinRole({action:'save',builtin:'cota',profile_version:roleDefault.profile_version,model_version:roleDefault.model_version,model_id:model.id}));check(await api.conversation({action:'program_open',program:'coding'}));}
      else{
       const actor=program&&program!=='coding'?status.session:owner.kind==='home'?home()?.roles?.find(a=>a.role==='matrix'):current.roles?.find(a=>a.id===binding.target);
       if(source.project_id&&source.project_id!==programSelection(program)?.project_id)throw Error('当前项目已切换，请重新选择');
       if(program&&program!=='coding')check(await api.conversation({action:'session_model',id:binding.target,model_id:model.id,revision:binding.revision,...(source.project_id?{project_id:source.project_id}:{})}));
       else check(await api.sessionModel({...binding,model_id:model.id}));
       if(mine===epoch&&!closed&&!paused&&active!==model.id)switched(label,owner,actor,source.project_id);
      }
      if(mine===epoch&&!closed&&!paused){dialog.close();modelPool=null;void refreshModels();void refresh();doc.dispatchEvent(new win.CustomEvent('aieyra:model-changed',{detail:{program,model_id:model.id}}));}
     }
     catch(e){if(mine===epoch&&!closed&&!paused){dialog.close();notice(e.message);void refresh();}}finally{saving=false;if(mine===epoch&&!closed&&!paused)for(const b of dialog.querySelectorAll('button'))b.disabled=false;}
    };
    if(model.id){
     option.modelCard=card;
     setModelTooltip(option,option.modelCard);
     if(poolEntry){
      const maxWin=officialWindow(poolEntry)||0;
      option.modelParams={
       profile_id:poolEntry.id,
       protocol:poolEntry.api_protocol||'',
       thinking:poolEntry.thinking||null,
       thinking_always:!!poolEntry.thinking_always,
       compact_at_tokens:poolEntry.compact_follows_window?poolEntry.compact_window:poolEntry.compact_at_tokens??200000,
       compact_follows_window:poolEntry.compact_follows_window===true,
       compact_effective_tokens:poolEntry.compact_effective_tokens,
       context_max:maxWin,
      };
     }
    }
    dialog.append(option);
   }
   // The inherited default has no model ID. Keep that choice, but still
   // offer setup when the pool has no enabled chat models.
   if(!choices.some(({model})=>model.id))dialog.append(modelSettingsButton('添加模型'));
   await presentModels(mine,request);
  }catch(e){if(mine===epoch&&request===openEpoch&&!closed&&!paused)notice(e.message);}finally{if(request===openEpoch){opening=false;button.setAttribute('aria-busy','false');}}
 }
 function modelSettingsButton(label){
  const button=doc.createElement('button');button.type='button';button.textContent=label;
  button.onclick=async()=>{
   dialog.close();
   try{if(api.openModelSettings)await api.openModelSettings();else doc.getElementById('api-bubble')?.click();}
   catch(error){if(!closed&&!paused)notice(error.message);}
  };
  return button;
 }
 button.onclick=e=>{e.stopPropagation();void openModels();};
 const cancelPending=event=>{if(opening&&(event.type==='keydown'?event.key==='Escape':!button.contains(event.target)))cancelOpening();};
 doc.addEventListener('pointerdown',cancelPending,true);doc.addEventListener('keydown',cancelPending,true);
 // Keep keyboard events bubbling: closing the menu restores focus here, and
 // the workspace still needs Ctrl+Enter to open the composer.
 const programChanged=event=>{
  const p=event.detail;if(closed||paused||!p||p.program==='iris'||p.program==='contacts'||p.program!==programForView(navigation.current))return;
  if(p.project_id&&p.project_id!==programSelection(p.program)?.project_id)return;
  const next={kind:'program',id:p.session?.id||p.contact.id};
  if(key(next)!==key(scope)){scope=next;epoch++;cancelOpening();children=null;if(dialog.open)dialog.close();}
  const snap=p.snapshot,contact={...p.contact,model_id:p.session?.model_id||p.contact.model_id};
  view={id:scope.id,session_id:scope.id,kind:'program',program:p.program,title:contact.name,configured:p.configured,ready:p.configured,model_id:contact.model_id,model_name:modelPool?.find(m=>m.id===contact.model_id)?.name||contact.model_id||'',revision:p.session?.revision,model_target:p.session?.id,context:snap?.context,roles:p.session?[{...p.session,usage:snap?.usage}]:[]};
  publish();if(p.configured)void refresh();
 };
 doc.addEventListener('aieyra:program-agent',programChanged);
 const focus=api.onSessionFocus?.(value=>{
  if(closed||paused||!navigation.is('contacts-module-view'))return;
  if(value?.kind==='group'&&value.id)select({kind:'group',id:value.id});
  else if(!value||value.kind==='growth'||value.kind==='contacts')clearSelection();
 });
 const stopSettings=api.onSettingsChanged?.(()=>{modelPool=null;poolRetry=0;poolEpoch++;void refreshModels();});
 const usageChanged=event=>{
  if(view?.program==='iris'&&view.projectId===event.detail?.projectId)void refresh();
 };
 doc.addEventListener('iris-usage-change',usageChanged);
 const projectChanged=()=>{if(navigation.is('workspace-module-view'))navigate();};
 const codeProjectChanged=()=>{
  if(closed||!navigation.is('code-module-view'))return;
  epoch++;clearTimeout(timer);timer=0;pending=false;
  cancelOpening();hideTransition();if(dialog.open)dialog.close();
  scope={kind:'program',id:'workspace'};
  view=null;children=null;publish();void refresh();
 };
 doc.addEventListener('workspace-project-change',projectChanged);
 doc.addEventListener('code-project-change',codeProjectChanged);
 doc.addEventListener('workspace-view-change',navigate);doc.addEventListener('visibilitychange',refresh);
 return {update(){if(scope.kind==='home'&&home()?.session_id!==scope.id)select({kind:'home',id:home()?.session_id});publish();},refresh,
  suspend(){if(closed||paused)return;hideTransition();paused=true;epoch++;poolEpoch++;cancelOpening();pending=false;clearTimeout(timer);timer=0;if(dialog.open)dialog.close();},
  resume(){
   if(closed||!paused)return;
   paused=false;poolRetry=0;publish();
   void refresh();
  },
  close(){if(closed)return;restoreIndicators();hideTransition();transition.remove();closed=true;paused=true;epoch++;poolEpoch++;cancelOpening();pending=false;clearTimeout(timer);if(menuFrame){win.cancelAnimationFrame?.(menuFrame);menuFrame=0;}focus?.();stopSettings?.();doc.removeEventListener('aieyra:program-agent',programChanged);doc.removeEventListener('iris-usage-change',usageChanged);doc.removeEventListener('workspace-project-change',projectChanged);doc.removeEventListener('code-project-change',codeProjectChanged);doc.removeEventListener('workspace-view-change',navigate);doc.removeEventListener('visibilitychange',refresh);doc.removeEventListener('pointerdown',cancelPending,true);doc.removeEventListener('keydown',cancelPending,true);win.removeEventListener('resize',scheduleModels);win.visualViewport?.removeEventListener('resize',scheduleModels);win.visualViewport?.removeEventListener('scroll',scheduleModels);menuSize?.disconnect();button.onclick=null;button.onkeydown=null;button.setAttribute('aria-expanded','false');stopMenu();stopPointer();dialogLife.destroy();dialog.remove();},start(){if(!closed&&!paused){navigate();if(view?.program!=='iris')void refresh();}}};
}
