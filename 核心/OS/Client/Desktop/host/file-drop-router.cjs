// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: createFileDropRouter
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/file-drop-router.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Native auxiliary windows own chat drops only. A project destination must
// come from the authenticated main window, with a finite world-space point.
const canvasSurfaces=new Set(['workspace-canvas','expert-domain','expert-input']);
function canvasDrop(p){
 if(!canvasSurfaces.has(p.surfaceTarget)||!/^proj-[a-z0-9][a-z0-9_-]{0,62}$/.test(p.projectId)||
   !Number.isFinite(p.point?.x)||!Number.isFinite(p.point?.y))throw Error('落点已改变，请重新拖入素材');
 if(!(p.bytes instanceof Uint8Array)||p.bytes.byteLength>64*1024*1024||typeof p.name!=='string'||p.name.length>255)
   throw Error('图片无效或超过单张 64 MiB');
 return {action:'import',projectId:p.projectId,surfaceTarget:p.surfaceTarget,point:{x:p.point.x,y:p.point.y},bytes:p.bytes,name:p.name};
}
// Electron supplies paths for native files and bytes for browser Files.
// Keep contiguous paths batched, without moving them ahead of other items.
function dropParts(paths,files,order='p'.repeat(paths.length)+'f'.repeat(files.length)){
 const size=paths.length+files.length;
 if(!size||size>10||typeof order!=='string'||order.length!==size||/[^pf]/.test(order)||order.split('p').length-1!==paths.length)
  throw Error('附件顺序无效，请重新拖入');
 const parts=[];let i=0,j=0;
 for(const type of order){
  if(type==='f'){parts.push({file:files[j++]});continue;}
  if(!parts.at(-1)?.paths)parts.push({paths:[]});
  parts.at(-1).paths.push(paths[i++]);
 }
 return parts;
}
function createFileDropRouter({ipcMain,send}){
 const targets=new Map();let serial=0;
 function cancel(queue,ticket){
  if(!queue.delete(ticket))return;
  // The receiving page may already be gone during desktop shutdown.
  try{send({surfaceTarget:'chat-draft',ticket,cancel:true});}catch{}
 }
 function register(wc,allowed){
  targets.get(wc)?.dispose();
  const queue=new Map();
  const abandon=()=>{for(const id of queue.keys())cancel(queue,id);};
  const navigate=(_event,_url,same,main)=>{if(main&&!same)abandon();};
  function dispose(){
   targets.delete(wc);
   wc.removeListener?.('destroyed',dispose);
   wc.removeListener?.('render-process-gone',abandon);
   wc.removeListener?.('did-start-navigation',navigate);
   abandon();
  }
  targets.set(wc,{allowed,queue,dispose});
  wc.once('destroyed',dispose);
  wc.on?.('render-process-gone',abandon);
  wc.on?.('did-start-navigation',navigate);
 }
 ipcMain.handle('workspace:dropFiles',(event,raw)=>{
  const p=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  const target=targets.get(event.sender);
  if(!target||!event.senderFrame||event.senderFrame!==event.sender.mainFrame)return {ok:false,error:'此页面不能添加附件'};
  const {queue,allowed}=target;
  const pending=queue.get(p?.ticket);
  try{
   if(!allowed(event.senderFrame.url))throw Error('此页面不能添加附件');
   if(p.surfaceTarget&&p.surfaceTarget!=='chat-draft')throw Error('请在对应项目的画布中添加素材');
   // Bind the drop to the current draft before an auxiliary window starts
   // reading bytes. A completion can only consume its own sender's ticket.
   if(p.prepare===true){
    if(p.ticket!==undefined||p.cancel)throw Error('请重新拖入附件');
    const now=Date.now();
    for(const [id,expires] of queue)if(expires<=now)cancel(queue,id);
    if(queue.size>=10)throw Error('请等待上一批附件读取完成');
    const ticket=++serial;
    send({surfaceTarget:'chat-draft',ticket,prepare:true});
    queue.set(ticket,now+30000);return {ok:true,ticket};
   }
   if(p.ticket!==undefined){
    if(!pending)throw Error('请重新拖入附件');
    if(p.cancel===true||pending<=Date.now()){
     cancel(queue,p.ticket);
     return p.cancel===true?{ok:true}:{ok:false,error:'附件读取超时，请重新拖入'};
    }
   }
   const paths=p.paths||[],files=p.files||[];
   if(!Array.isArray(paths)||!Array.isArray(files)||!paths.length&&!files.length||paths.length+files.length>10||paths.some(x=>typeof x!=='string'||!x.trim()||x.length>32768||x.includes('\0')||/^(?:\\\\|\/\/|\/\\|\\\/)/.test(x.trim())))throw Error('每次最多拖入 10 个有效本地文件');
   let total=0;
   for(const f of files){if(!f||typeof f.name!=='string'||f.name.length>255||!(f.bytes instanceof Uint8Array)||f.bytes.byteLength>32*1024*1024)throw Error('文件内容无效或超过 32 MiB');total+=f.bytes.byteLength;}
   if(total>64*1024*1024)throw Error('附件合计最多 64 MiB');
   const parts=dropParts(paths,files,p.order);
   send({parts,ticket:p.ticket,surfaceTarget:'chat-draft'});
   if(pending)queue.delete(p.ticket);
   return {ok:true};
  }catch(e){if(pending)cancel(queue,p.ticket);return {ok:false,error:e.message};}
 });
 return {canvasDrop,register,close(){for(const target of targets.values())target.dispose();ipcMain.removeHandler('workspace:dropFiles');}};
}
module.exports={createFileDropRouter,canvasDrop,dropParts};
