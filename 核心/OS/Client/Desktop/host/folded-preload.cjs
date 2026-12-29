// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: listen; programFrame
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/folded-preload.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
if(process.isMainFrame&&!location.search){
 let inside=false;
 const hover=next=>{
  if(next===inside)return;
  inside=next;
  void ipcRenderer.invoke('folded:corner',inside).catch(()=>{});
 };
 window.addEventListener('pointermove',e=>hover(!e.buttons&&e.clientX<210&&innerHeight-e.clientY<=94),{capture:true,passive:true});
 window.addEventListener('pointerout',e=>{if(!e.relatedTarget)hover(false);},{capture:true,passive:true});
 window.addEventListener('blur',()=>hover(false));
}
const listen=channel=>fn=>{const listener=(_e,p)=>fn(p);ipcRenderer.on(channel,listener);return ()=>ipcRenderer.removeListener(channel,listener);};
// This renderer sends all input actions before acknowledging the freeze. The
// owner can then drain its debounced writes without racing another keystroke.
let retiringInput=null;
ipcRenderer.on('folded:drafts',async(_event,p)=>{
 if(p.type==='prepare-drafts'){
  retiringInput={id:p.id,inert:document.documentElement.inert};
  document.documentElement.inert=true;
  const reply=await ipcRenderer.invoke('folded:draftPrepared',{id:p.id,ok:true}).catch(()=>null);
  if(reply?.ok===true)return;
 }else if(p.type!=='resume-drafts')return;
 if(retiringInput?.id===p.id){document.documentElement.inert=retiringInput.inert;retiringInput=null;}
});
contextBridge.exposeInMainWorld('aieyraTips',Object.freeze({call:p=>ipcRenderer.invoke('ui:tip',p)}));
contextBridge.exposeInMainWorld('foldedEyra',Object.freeze({action:p=>ipcRenderer.invoke('folded:action',p),painted:(revision,options)=>ipcRenderer.invoke('folded:painted',{revision,work_hidden:options?.work_hidden===true}),prepared:token=>ipcRenderer.invoke('folded:prepared',{token}),read:p=>ipcRenderer.invoke('folded:read',p),onPrepare:listen('folded:prepare'),onFrame:listen('folded:frame'),onVisibility:listen('folded:visibility')}));

let programFrame=null,programQueue=Promise.resolve(),ownerVersion=0;
const sameOwner=p=>p?.task_id===programFrame?.task_id&&p?.core_epoch===programFrame?.core_epoch&&
 p?.project_id===programFrame?.project_id&&p?.program===programFrame?.program;
ipcRenderer.on('folded:frame',(_e,p)=>{
 if(!sameOwner(p)){ownerVersion++;programQueue=Promise.resolve();}
 programFrame={program:p.program,task_id:p.task_id,core_epoch:p.core_epoch,project_id:p.project_id,frame_revision:p.frame_revision};
});
// Runs only on registered main-frame application surfaces. Reject synthetic drops.
if(process.isMainFrame){
window.addEventListener('dragover',e=>{if(!e.isTrusted)return;if(Array.from(e.dataTransfer?.types||[]).includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
window.addEventListener('drop',async e=>{
 if(!e.isTrusted)return;
 const own=programFrame,version=ownerVersion;
 const input=Array.from(e.dataTransfer?.files||[]);if(!input.length)return;e.preventDefault();e.stopImmediatePropagation();
 // Capture File handles during the drop. A later path-only drop must not
 // overtake a browser read, or hold up input after switching programs.
 if(own?.program&&own.program!=='home'){
  const run=()=>receive(own,version,input,true);
  return programQueue=programQueue.then(run,run);
 }
 return receive(own,version,input,false);
},true);
}
async function receive(own,version,input,program){
 let ticket;
 try{
  if(version!==ownerVersion)throw Error('会话已切换，请重新拖入附件');
  if(input.length>10)throw Error('每次最多拖入 10 个文件');
  const paths=[],files=[],local=input.map(file=>webUtils.getPathForFile(file));
  const order=local.map(path=>path?'p':'f').join('');
  if(!program&&order.includes('f')){
   const start=await ipcRenderer.invoke('workspace:dropFiles',{prepare:true});
   if(!start?.ticket)throw Error(start?.error||'无法接收附件');
   ticket=start.ticket;
  }
  let total=0;
  for(const [i,file] of input.entries()){
   if(local[i]){paths.push(local[i]);continue;}
   if(file.size>32*1024*1024)throw Error('单个文件最多 32 MiB');
   total+=file.size;if(total>64*1024*1024)throw Error('附件合计最多 64 MiB');
   files.push({name:file.name,bytes:new Uint8Array(await file.arrayBuffer())});
  }
  if(version!==ownerVersion)throw Error('会话已切换，请重新拖入附件');
  const result=program?await ipcRenderer.invoke('folded:read',{...own,action:'files',paths,files,order}):
   await ipcRenderer.invoke('workspace:dropFiles',{paths,files,order,ticket});
  if(result?.ok===false)throw Error(result.error);
 }catch(error){
  if(ticket)void ipcRenderer.invoke('workspace:dropFiles',{ticket,cancel:true}).catch(()=>{});
  const hint=document.createElement('p');hint.textContent=error.message;hint.setAttribute('role','status');hint.style.cssText='position:fixed;top:20px;left:10%;right:10%;z-index:2147483647;padding:16px;background:#171d26;color:#eef4fa;border-radius:14px;text-align:center;pointer-events:none';document.body.append(hint);setTimeout(()=>hint.remove(),5000);}
}
