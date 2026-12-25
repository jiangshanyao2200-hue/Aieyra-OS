// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: program
// Regions: setupProgramAgentWindow
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/program-agent-window.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {setupProgramAgentSurface} from './program-agent-surface.mjs';
import {createContactStore} from './contacts.mjs';
import {setupSessionStatus,setupStatusIndicators} from './session-status.mjs';
import {usageSummary,usageReadouts} from './status.mjs';
import {topbarMenuGeometry} from './interaction.mjs';
import {setupDockAgents} from './dock-agents.mjs';
import {paintProgramStatus} from './program-icons.mjs';
import {setupAccountStatus} from './account.mjs';

export async function setupProgramAgentWindow(api,state,notice,profile){
 // Contacts and detached conversations own their own chat controls. There
 // is no registered "contacts" program Agent or fallback model to open.
 if(state.kind==='contacts'||state.kind==='conversation'){
  const indicators=document.getElementById('session-indicators');
  if(indicators)indicators.hidden=true;
  return ()=>{};
 }
 if(!state.kind||['home','agent','tool','document'].includes(state.kind))return ()=>{};
 // Detached Hub window reports kind='hub', while Core program_agents registers it as 'center'.
 const programKind=state.kind==='hub'?'center':state.kind==='code'?'workspace':state.kind==='workspace'?'iris':state.kind;
 const mark=document.querySelector('.module-mark');
 const checked=value=>{if(value?.ok===false)throw Error(value.error);return value;};
 const bridge={onProgramSidebar:api.onProgramSidebar,onFoldedAction:api.onFoldedAction,onSettingsChanged:api.onSettingsChanged,onAccountChanged:window.aieyraTips?.onAccountChanged,profile:api.profile};
 for(const method of ['conversationAttachment','sessionModel','sessionModelMenu','openModelSettings','builtinRole','onboard','foldedSurface','chatLayerPreference','account'])bridge[method]=args=>api.program({method,args}).then(checked);
 // Preserve the structured send result and the conflicting draft for review.
 bridge.conversation=args=>api.program({method:'conversation',args}).then(value=>args.action==='send'||args.action==='draft_shared_save'?value:checked(value));
 const targets={[programKind]:mark};
 const navigation={current:programKind==='center'?'hub-view':state.kind+'-module-view',projectId:state.projectId,is(view){return view===this.current;}};
 const cleanup=[];
 if(['code','workspace'].includes(state.kind)){
  let projectRevision=Number.isSafeInteger(state.projectRevision)&&state.projectRevision>0?state.projectRevision:0,receivedProject=0;
  const update=({id,revision}={})=>{
   if(!id)return;
   if(Number.isSafeInteger(revision)&&revision>0){
    if(revision<=projectRevision)return;
    projectRevision=revision;
   }else if(projectRevision||id===navigation.projectId)return;
   navigation.projectId=id;
   document.dispatchEvent(new CustomEvent(state.kind+'-project-change',{detail:{projectId:id,projectRevision}}));
  };
  const stop=window.aieyraCanvasProject(event=>{receivedProject++;update(event);});cleanup.push(stop);
  const latest=await api.describe();
  if(!receivedProject||(Number.isSafeInteger(latest?.projectRevision)&&latest.projectRevision>projectRevision)){
   update({id:latest?.projectId,revision:latest?.projectRevision});
  }
  if(state.kind==='workspace'){
   bridge.workspaceCanvas=args=>api.program({method:'workspaceCanvas',args}).then(checked);
   bridge.openIrisModels=()=>api.program({method:'openIrisModels'}).then(checked);
  }else{
   bridge.codeMap=args=>api.program({method:'codeMap',args}).then(checked);
   for(const type of ['code-activity','code-map-refresh','code-overlay-bounds']){
    const forward=event=>void api.program({method:'canvasEvent',args:{type,detail:event.detail}}).catch(()=>{});
    document.addEventListener(type,forward);cleanup.push(()=>document.removeEventListener(type,forward));
   }
  }
 }
 const usageButton=document.getElementById('usage-anchor');
 let usageRows=[];
 const indicators=setupStatusIndicators(),status=setupSessionStatus(bridge,navigation,{notice,changed:value=>{
  const usage=usageSummary(value.roles||[]);
  usageRows=usageReadouts(usage,value.context).rows;
  indicators.update({usage,context:value.context,unconfigured:value.configured===false,model:value.model_name||'',title:value.title,scope:value.id,active:(value.roles||[]).some(r=>['running','queued','cancelling'].includes(r.state))});
 }});
 usageButton.setAttribute('aria-expanded','false');
 let usageRequest='';
 usageButton.onclick=async()=>{
  if(usageRequest){
   const request_id=usageRequest;usageRequest='';usageButton.setAttribute('aria-expanded','false');
   try{checked(await api.program({method:'sessionUsageMenu',args:{action:'dismiss',request_id}}));}catch(error){notice(error.message);}
   return;
  }
  if(!usageRows.length)return;
  const box=topbarMenuGeometry(usageButton,{align:'end',width:302});
  const request_id=usageRequest=crypto.randomUUID();
  usageButton.setAttribute('aria-expanded','true');
  try{
   checked(await api.program({method:'sessionUsageMenu',args:{request_id,anchor:usageButton.getBoundingClientRect().toJSON(),rows:usageRows,x:box.left,y:box.top,attachment:{kind:'topbar',width:box.width,maxHeight:box.maxHeight}}}));
  }catch(error){notice(error.message);}finally{if(usageRequest===request_id){usageRequest='';usageButton.setAttribute('aria-expanded','false');}}
 };
 const closeAccount=setupAccountStatus(bridge,{onError:notice});
 status.start();
 const closeStatus=()=>{usageButton.onclick=null;closeAccount();status.close();indicators.close();for(const stop of cleanup)stop();};
 if(state.kind==='workspace'){
  // Iris is already mounted on the canvas. The title bar only controls it.
  document.getElementById('session-indicators').hidden=false;
  mark.onclick=()=>void api.program({method:'chat_toggle'}).then(checked).catch(e=>notice(e.message));
  mark.setAttribute('aria-label','展开或折叠 Iris 对话');
  const close=()=>{closeStatus();mark.onclick=null;};
  window.addEventListener('pagehide',close,{once:true});
  return close;
 }
 if(state.kind==='coding'){
  document.getElementById('session-indicators').hidden=false;
  const indicator=setupDockAgents(bridge,{targets});
  if(mark){
   mark.onclick=()=>void api.program({method:'chat_toggle'}).then(checked).catch(e=>notice(e.message));
   mark.setAttribute('aria-label','展开或折叠 Coding 对话');
  }
  const close=()=>{closeStatus();indicator.close();if(mark)mark.onclick=null;};
  window.addEventListener('pagehide',close,{once:true});
  return close;
 }
 // Resolve before mounting: third-party pages without a binding report the
 // actual registration failure instead of borrowing the home conversation.
 let binding;
 try{
  binding=await bridge.conversation({action:'program',program:programKind});
 }catch(error){closeStatus();throw error;}
 const store=createContactStore(bridge,{onError:notice,initialContacts:[{...binding.contact,program_session:binding.session}]});
 const indicator=setupDockAgents(bridge,{targets});
 indicator.connectStore(store);
 const project=event=>{
  const value=event.detail?.program===programKind?event.detail:null;
  paintProgramStatus(mark,value?.contact,value?.session);
  indicator.program(value);
 };
 document.addEventListener('aieyra:program-agent',project);
 const surface=setupProgramAgentSurface(bridge,{navigation,profile,canvasEditing:false,onError:notice});
 const stopDrafts=window.aieyraWindowDrafts.listen(async event=>{
  if(event.type!=='prepare-drafts')return;
  let ok=false;
  try{await surface.flush();ok=true;}catch(error){notice(error.message);}
  await window.aieyraWindowDrafts.acknowledge({id:event.id,ok}).catch(()=>{});
 });
 surface.connectStore(store);
 if(mark){mark.onclick=()=>surface.toggle();mark.setAttribute('aria-label','展开或折叠对话');}
 document.getElementById('session-indicators').hidden=false;
 const close=()=>{document.removeEventListener('aieyra:program-agent',project);indicator.close();stopDrafts();surface.close();store.close();closeStatus();};
 window.addEventListener('pagehide',close,{once:true});
 return close;
}
