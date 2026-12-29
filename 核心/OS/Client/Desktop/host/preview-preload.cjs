// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: install
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/preview-preload.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// 产物预览只多一项能力：alert/confirm/prompt 由 OS 自己画（同步返回，取消为 null）。
// 不暴露 Node、文件或其他宿主接口。
const {contextBridge,ipcRenderer,webFrame,webUtils}=require('electron');

if(process.isMainFrame){
contextBridge.exposeInMainWorld('__aieyraPageDialog',(kind,message,value)=>ipcRenderer.sendSync('aieyra-page-dialog',kind,message==null?'':String(message),value==null?'':String(value)));
const install=()=>{
  const ask=window.__aieyraPageDialog;
  Object.defineProperties(window,{
    prompt:{configurable:true,writable:true,value:(message,value)=>{const r=ask('prompt',message,value);return typeof r==='string'?r:null;}},
    confirm:{configurable:true,writable:true,value:message=>typeof ask('confirm',message)==='string'},
    alert:{configurable:true,writable:true,value:message=>{ask('alert',message);}},
  });
};
if(typeof contextBridge.executeInMainWorld==='function')contextBridge.executeInMainWorld({func:install});
else void webFrame.executeJavaScript('('+install+')()');
}

// Runs only on registered main-frame application surfaces. Reject synthetic drops.
if(process.isMainFrame){
window.addEventListener('dragover',e=>{if(!e.isTrusted)return;if(Array.from(e.dataTransfer?.types||[]).includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
window.addEventListener('drop',async e=>{
 if(!e.isTrusted)return;
 const input=Array.from(e.dataTransfer?.files||[]);if(!input.length)return;e.preventDefault();e.stopImmediatePropagation();
 let ticket;
 try{
  if(input.length>10)throw Error('每次最多拖入 10 个文件');
  const paths=[],files=[],local=input.map(file=>webUtils.getPathForFile(file));
  const order=local.map(path=>path?'p':'f').join('');
  if(order.includes('f')){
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
  const result=await ipcRenderer.invoke('workspace:dropFiles',{paths,files,order,ticket});
  if(result?.ok===false)throw Error(result.error);
 }catch(error){
  if(ticket)void ipcRenderer.invoke('workspace:dropFiles',{ticket,cancel:true}).catch(()=>{});
  const hint=document.createElement('p');hint.textContent=error.message;hint.setAttribute('role','status');hint.style.cssText='position:fixed;top:20px;left:10%;right:10%;z-index:2147483647;padding:16px;background:#171d26;color:#eef4fa;border-radius:14px;text-align:center;pointer-events:none';document.body.append(hint);setTimeout(()=>hint.remove(),5000);}
},true);
}
