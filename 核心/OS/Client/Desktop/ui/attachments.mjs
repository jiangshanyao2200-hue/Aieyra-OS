// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: labelPrefix; previewWebReference; labelled; validateAttachments; renderAttachmentList; setupAttachments; createAttachmentCards; paintBubbleAttachments; setupAttachmentIntake
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/attachments.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {bindDialog} from './interaction.mjs';
import {bindComposerMenu} from './composer-menu.mjs';
import {canPreviewMedia} from '../../../Theme/runtime/media.mjs';
import {bindThemeRenderer,disposeThemeTree,withThemeBatch} from '../../../Theme/runtime/layout.mjs';
// 图N / 文件N stays with an attachment while others come and go, so "@图2" in the
// text keeps meaning the same picture; Core labels each image part the same way.
const labelPrefix=a=>a.kind==='image'?'图':'文件';
export function previewWebReference(a,{onClose=()=>{},locate=async()=>({ok:false,error:'来源浏览器当前不可用'})}={}){
 const r=a.web_reference;if(!r)return;
 const dialog=document.createElement('dialog');dialog.className='web-reference-preview ui-dialog';dialog.setAttribute('aria-label','网页引用快照');
 const title=document.createElement('h2'),source=document.createElement('p'),text=document.createElement('pre'),status=document.createElement('p'),foot=document.createElement('footer'),back=document.createElement('button'),close=document.createElement('button');
 const when=document.createElement('time'),captured=Date.parse(r.captured_at);
 if(Number.isFinite(captured)){when.dateTime=new Date(captured).toISOString();when.textContent=new Date(captured).toLocaleString();}
 title.textContent=r.title||'网页区域';source.textContent=r.url||'';source.append(when);
 text.textContent=r.text||'（此区域没有文字）';status.setAttribute('role','status');
 back.textContent='回到来源';back.type=close.type='button';close.textContent='关闭';
 back.onclick=async()=>{back.disabled=true;try{const result=await locate(r);if(result?.ok===false)throw Error(result.error);dialog.close();}catch(e){status.textContent=e.message;}finally{back.disabled=false;}};
 close.onclick=()=>dialog.close();foot.append(back,close);dialog.append(title,source,text,status,foot);document.body.append(dialog);bindDialog(dialog,{remove:true,onClose}).show();
}
function labelled(entries){
 const used=new Set(entries.map(a=>a.label).filter(Boolean));
 return entries.map(a=>{
  if(a.label)return a;
  const prefix=labelPrefix(a),taken=entries.filter(x=>x.label?.startsWith(prefix)).map(x=>Number(x.label.slice(prefix.length)));
  let n=Math.max(0,...taken)+1;if(n>99)for(n=1;used.has(prefix+n);n++);
  used.add(prefix+n);a.label=prefix+n;return a;
 });
}
export function validateAttachments(entries){
 if(!Array.isArray(entries)||entries.length>10)throw Error('每条消息最多添加 10 个附件。');
 let total=0,images=0;const labels=new Set();
 for(const a of entries){
  if(a?.label!==undefined&&(typeof a.label!=='string'||!new RegExp('^'+labelPrefix(a)+'[1-9]\\d?$','u').test(a.label)||labels.has(a.label)))throw Error('附件草稿不完整，请重新添加。');
  if(a?.label)labels.add(a.label);
  if(a?.web_reference&&(!a.web_reference.id||typeof a.web_reference.text!=='string'||JSON.stringify(a.web_reference).length>60000))throw Error('网页引用快照无效。');
  if(!a||typeof a.name!=='string'||!a.name||a.name.length>255||/[\x00-\x1f\x7f/\\]/u.test(a.name)||typeof a.asset!=='string'||!/^[a-f0-9]{64}$/u.test(a.sha256)||!Number.isSafeInteger(a.bytes)||a.bytes<0||a.bytes>32*1024*1024||!['file','image'].includes(a.kind))throw Error('附件草稿不完整，请重新添加。');
  total+=a.bytes;if(a.kind==='image'){if(!['image/png','image/jpeg','image/gif'].includes(a.mime)||a.bytes>8*1024*1024)throw Error('图片只支持 8 MiB 以内的 PNG、JPEG 或 GIF。');images+=a.bytes;}
  else if(a.mime!=='application/octet-stream')throw Error('附件类型无效，请重新添加。');
 }
 if(total>64*1024*1024||images>24*1024*1024)throw Error('附件合计最多 64 MiB，其中图片最多 24 MiB。');
 return labelled(entries.map(a=>({...a})));
}
function attachmentMeta(node,a,draft=false){
 const web=a.web_reference,kind=a.kind==='image'?'图片':'文件';
 const label=web?(draft?'@ 网页区域':'网页引用'):draft&&a.label||kind;
 const bytes=Number.isSafeInteger(a.bytes)&&a.bytes>=0?(a.bytes<1024?a.bytes+' B':Math.ceil(a.bytes/1024)+' KiB'):'';
 for(const value of [label,web&&draft?web.role:bytes]){
  if(!value)continue;
  const part=document.createElement('span');part.textContent=value;node.append(part);
 }
}
export function renderAttachmentList(list,entries,onRemove,{preview,thumbnail,media=true}={}){
  // Removing by keyboard keeps focus in the list (next item, else the input).
  const active=list.ownerDocument.activeElement,oldRows=[...list.children],oldRow=active?.closest('.composer-attachment'),focused=oldRows.indexOf(oldRow),identity=oldRow?.dataset.sha,action=active?.classList.contains('attachment-remove')?'attachment-remove':'attachment-preview';
  disposeThemeTree(list);list.replaceChildren();list.hidden=!entries.length;
  withThemeBatch(list.ownerDocument,()=>entries.forEach((a,index)=>{
   // 与粘贴块同一套玻璃胶囊：类型图标、名称、大小标签、旋转的关闭钮。
   const row=document.createElement('span'),icon=document.createElement('span'),name=document.createElement('span'),meta=document.createElement('span'),remove=document.createElement('button'),body=document.createElement('button'),labels=document.createElement('span');
   row.className='composer-attachment';row.dataset.kind=a.kind;row.dataset.sha=a.sha256;icon.className='attachment-icon';icon.setAttribute('aria-hidden','true');
   name.className='attachment-name';name.textContent=a.name;name.title=a.name;
   meta.className='attachment-meta';attachmentMeta(meta,a,true);
   remove.type='button';remove.className='attachment-remove';remove.setAttribute('aria-label','移除附件 '+a.name);remove.title=remove.getAttribute('aria-label');
   body.type='button';body.className='attachment-preview';body.title=a.kind==='image'||a.web_reference||media&&canPreviewMedia(a)?'查看 '+a.name:a.name;body.setAttribute('aria-label',body.title);body.disabled=a.kind!=='image'&&!a.web_reference&&!(media&&canPreviewMedia(a));
   labels.className='attachment-labels';labels.append(name,meta);labels.dataset.contentSchema='aieyra.content.attachment/1';bindThemeRenderer(labels,'aieyra.content.attachment/1',{name,metadata:meta});body.append(icon,labels);body.onclick=()=>preview?.(a,entries);
   if(a.kind==='image'&&thumbnail){const img=document.createElement('img');img.alt='';img.draggable=false;icon.append(img);Promise.resolve(thumbnail(a)).then(r=>{if(img.isConnected&&r?.data){img.src=r.data;icon.classList.add('has-thumbnail');}}).catch(()=>{body.title='图片暂时无法预览：'+a.name;});}
   remove.onclick=()=>onRemove(a,index);row.append(body,remove);list.append(row);
  }));
  if(focused>=0){const rows=[...list.children],row=rows.find(n=>n.dataset.sha===identity)||rows[Math.min(focused,rows.length-1)],target=row?.querySelector('.'+action+':not(:disabled)')||row?.querySelector('button:not(:disabled)')||list.ownerDocument.getElementById('message');target?.focus({preventScroll:true});}
}
export function setupAttachments(list,button,{choose,album,compact,role,stagePaths,stageBytes,stageFileBytes,preview,thumbnail,onChange,onError,onSettled,onIdle}){
 let entries=[],chain=Promise.resolve();
 const pending=new Set();
 const remove=entry=>{
  if(!entry||!entries.includes(entry))return;
  // A late duplicate must not undo removal. A later explicit add is independent.
  for(const batch of pending)batch.removed.add(entry.sha256);
  entries=entries.filter(a=>a!==entry);render();onChange();
 };
 const render=()=>renderAttachmentList(list,entries,remove,{preview,thumbnail});
 // A retired read may still be awaiting browser bytes or a host reply.
 // Keep serialization within each draft without making the next one wait.
 const transfers=new Map();
 const reset=()=>{
  pending.clear();chain=Promise.resolve();list.setAttribute('aria-busy','false');button.disabled=false;entries=[];
  for(const transfer of transfers.values())transfer.finish(null);
 };
 const add=load=>{
  const batch={removed:new Set()},current=()=>pending.has(batch);
  pending.add(batch);list.setAttribute('aria-busy','true');
  const run=async()=>{let result;
   try{
    if(!current())return;
    result=await load(current);
    if(!current())return;
    if(result?.ok===false)throw Error(result.error||'附件添加失败');
    if(result?.cancelled)return;
    const before=entries.length,warnings=[...(result?.warnings||[])];
    for(const a of result.attachments||[]){
     if(batch.removed.has(a.sha256)||entries.some(x=>x.sha256===a.sha256))continue;
     try{entries=validateAttachments([...entries,a]);if(a.preview_unavailable)warnings.push(a.name+' 已作为普通文件添加，模型需用文件工具读取。');}
     catch(e){warnings.push(a.name+'：'+e.message);}
    }
    // onChange relinquishes ownership of an unconfirmed message.
    if(entries.length!==before){render();onChange();}
    if(warnings.length)onError(warnings.join('\n'));
    return {accepted:(result.attachments||[]).some(a=>entries.some(x=>x.sha256===a.sha256)),warnings};
   }catch(error){if(current())onError(error.message);}
   finally{
    const owned=pending.delete(batch);
    if(owned){list.setAttribute('aria-busy',String(pending.size>0));button.disabled=false;}
    for(const receipt of result?.receipts||[result?.receipt].filter(Boolean))onSettled?.(receipt);
    if(owned&&!pending.size)onIdle?.();
   }
  };const p=chain.then(run,run);chain=p.catch(()=>{});return p;
 };
 // A single queue entry owns this entire gesture, including browser reads.
 // Clearing/restoring a draft retires it before any later bytes arrive.
 const stageParts=async(parts,current)=>{
  const attachments=[],receipts=[],warnings=[];
  for(const {file,paths} of parts){
   if(!current())break;
   try{
    let result;
    if(paths)result=await stagePaths({paths});
    else{
     if((file.size??file.bytes?.byteLength)>32*1024*1024)throw Error('单个文件最多 32 MiB');
     const bytes=file.bytes instanceof Uint8Array?file.bytes:new Uint8Array(await file.arrayBuffer());
     if(!current())break;
     result=await (stageFileBytes||stageBytes)({name:file.name||'附件',bytes});
    }
    if(result?.ok===false)throw Error(result.error||'添加失败');
    attachments.push(...result.attachments||[]);
    receipts.push(...result.receipts||[result.receipt].filter(Boolean));
    warnings.push(...result.warnings||[]);
   }catch(e){warnings.push((file?.name||'附件')+'：'+e.message);}
  }
  return {attachments,receipts,warnings};
 };
 function addDrop(p,open){
  const {ticket}=p;
  if(p.prepare){
   if(!ticket||transfers.has(ticket))return;
   let resolve;
   const ready=new Promise(done=>{resolve=done;});
   // The file still belongs to this draft, but later navigation owns focus.
   const doc=button.ownerDocument;
   const stay=()=>{transfer.reveal=false;};
   const finish=parts=>{
    clearTimeout(timer);doc.removeEventListener?.('workspace-view-request',stay);
    transfers.delete(ticket);resolve(parts);
   };
   const timer=setTimeout(()=>{finish(null);onError('附件读取超时，请重新拖入');},30000);
   const job=add(async current=>{const parts=await ready;return parts?stageParts(parts,current):{cancelled:true};});
   const transfer={finish,job,reveal:true};
   transfers.set(ticket,transfer);
   doc.addEventListener?.('workspace-view-request',stay,{once:true});return;
  }
  const transfer=transfers.get(ticket);
  if(ticket!==undefined&&!transfer)return;
  if(p.cancel){transfer?.finish(null);return;}
  const parts=p.parts||[...(p.paths?.length?[{paths:p.paths}]:[]),...(p.files||[]).map(file=>({file}))];
  if(transfer){transfer.finish(parts);if(transfer.reveal)open?.();return transfer.job;}
  open?.();
  return add(current=>stageParts(parts,current));
 }
 const chooseKind=kind=>add(()=>choose(kind));
 const composerMenu=bindComposerMenu(button.ownerDocument,{file:()=>chooseKind('file'),media:()=>chooseKind('media'),album,compact,role});
 return {
  choose:chooseKind,
  remove:sha=>remove(entries.find(a=>a.sha256===sha)),
  addPaths:paths=>add(()=>stagePaths({paths})),
  addResult:load=>add(()=>load()),
  addDrop,
  addFiles:files=>add(current=>stageParts(Array.from(files,file=>({file})),current)),
  addImages:files=>add(async current=>{
   if(files.length+entries.length>10)throw Error('每条消息最多添加 10 个附件。');
   let total=entries.filter(a=>a.kind==='image').reduce((n,a)=>n+a.bytes,0);
   for(const f of files){if(!['image/png','image/jpeg','image/gif'].includes(f.type)||f.size>8*1024*1024)throw Error('图片只支持 8 MiB 以内的 PNG、JPEG 或 GIF。');total+=f.size;}
   if(total>24*1024*1024)throw Error('图片合计最多 24 MiB。');
   const attachments=[],receipts=[];
   try{
    for(const f of files){
     if(!current())break;
     const bytes=await f.arrayBuffer();if(!current())break;
     const clock=new Date().toTimeString().slice(0,8).replaceAll(':','-'),extension=({'image/png':'png','image/jpeg':'jpg','image/gif':'gif'})[f.type];
     const result=await stageBytes({name:`截图 ${clock}.${extension}`,bytes:new Uint8Array(bytes)});
     if(result?.ok===false)throw Error(result.error||'图片添加失败');
     attachments.push(...(result.attachments||[]));if(result.receipt)receipts.push(result.receipt);
    }
    return {attachments,receipts};
   }catch(error){for(const receipt of receipts)onSettled?.(receipt);throw error;}
  }),
  get pending(){return pending.size>0;},get length(){return entries.length;},values:()=>entries.map(a=>({...a})),save:()=>JSON.stringify(entries),
  restore(metadata){reset();try{entries=validateAttachments(JSON.parse(metadata||'[]'));}catch(error){onError(error.message);}render();},
  clear(){reset();render();onChange();},
  dispose(){reset();composerMenu?.dispose?.();},
 };
}

// The same cards decorate accepted and transport-pending user bubbles without
// changing the chat column's ownership or its scroll/animation behavior.
export function createAttachmentCards(entries){
  const cards=document.createElement('div');cards.className='chat-attachments attachment-cards';
  for(const a of entries){
   const media=canPreviewMedia(a),preview=a.web_reference||a.kind==='image'||media;
   const card=document.createElement(preview?'button':'span'),name=document.createElement('span'),size=document.createElement('small');
   card.className='attachment-card';name.className='attachment-card-name';size.className='attachment-card-meta';
   card.dataset.kind=a.kind;card.title=name.textContent=a.name||'附件';attachmentMeta(size,a);
   if(preview){
    const event=a.web_reference?'eyra-web-reference':media?'eyra-media':'eyra-attachment';
    card.type='button';card.onclick=()=>document.dispatchEvent(new CustomEvent(event,{detail:{attachment:a,attachments:entries}}));
   }
   card.append(name,size);card.dataset.contentSchema='aieyra.content.attachment/1';
   bindThemeRenderer(card,'aieyra.content.attachment/1',{name,metadata:size});cards.append(card);
  }
  return cards;
}

export function setupAttachmentIntake(input,{api,attachments,paste,open,onError}){
 const hint=document.createElement('div');hint.id='attachment-drop-hint';hint.hidden=true;hint.textContent='松开，放到输入框上方';document.body.append(hint);
 let depth=0;
 const receive=async transfer=>{
  const files=Array.from(transfer?.files||[]);
  if(files.length){
   open();let paths=[];try{paths=api.pathsForFiles?.(files)||[];}catch{/* Browser-created File objects have no native path. */}
   if(paths.length===files.length&&paths.every(Boolean)){await attachments.addPaths(paths);return;}
   // Enqueue the entire gesture before the first await. The attachment queue
   // reads serially, and restoring a different draft cancels every old item.
   if(paths.some(Boolean)){await Promise.all(files.map((file,i)=>paths[i]?attachments.addPaths([paths[i]]):attachments.addFiles([file])));return;}
   await (attachments.addFiles?attachments.addFiles(files):attachments.addImages(files));return;
  }
  const text=transfer?.getData('text/plain');if(text){open();paste.insert(text);}
 };
 const onPaste=event=>{
  if(!event.clipboardData?.files?.length)return;
  event.preventDefault();receive(event.clipboardData).catch(error=>onError(error.message));
 };
 input.addEventListener('paste',onPaste);
 // Pictures dragged inside the album and internal drawer/contact drags are routed by their own controllers.
 const relevant=e=>{
  if(e.target?.closest?.('#workspace-module-view'))return false;
  const types=Array.from(e.dataTransfer?.types||[]);
  if(types.includes('application/x-aieyra-images')||types.includes('application/x-aieyra-drawer'))return false;
  if(document.body.dataset.drawerDragging==='true')return false;
  return types.includes('Files');
 };
 // While a dialog holds the screen the message box is out of reach: nothing dropped lands there.
 const modal=()=>!!document.querySelector('dialog:modal');
 const onDragEnter=e=>{if(!relevant(e))return;e.preventDefault();if(modal())return;depth++;hint.hidden=false;};
 const onDragOver=e=>{if(!relevant(e))return;e.preventDefault();if(modal()){e.dataTransfer.dropEffect='none';hint.hidden=true;return;}e.dataTransfer.dropEffect='copy';hint.hidden=false;};
 const onDragLeave=()=>{if(--depth<=0){depth=0;hint.hidden=true;}};
 const onDrop=e=>{depth=0;hint.hidden=true;if(!relevant(e))return;e.preventDefault();if(modal())return;receive(e.dataTransfer).catch(error=>onError(error.message));};
 const onBlur=()=>{depth=0;hint.hidden=true;};
 window.addEventListener('dragenter',onDragEnter);
 window.addEventListener('dragover',onDragOver);
 window.addEventListener('dragleave',onDragLeave);
 window.addEventListener('drop',onDrop);
 const reportFrame=document.getElementById('document-html');
 let reportDoc=null;
 const onReportDragOver=e=>{if(!relevant(e))return;e.preventDefault();if(modal()){e.dataTransfer.dropEffect='none';return;}e.dataTransfer.dropEffect='copy';};
 const onReportDrop=e=>{if(!relevant(e)||!e.dataTransfer?.files?.length)return;e.preventDefault();depth=0;hint.hidden=true;if(modal())return;receive(e.dataTransfer).catch(error=>onError(error.message));};
 const unbindReportDrop=()=>{
  try{reportDoc?.removeEventListener('dragover',onReportDragOver);reportDoc?.removeEventListener('drop',onReportDrop);}catch{}
  reportDoc=null;
 };
 const bindReportDrop=()=>{
  unbindReportDrop();
  try{
   const doc=reportFrame?.contentDocument;if(!doc)return;
   reportDoc=doc;
   doc.addEventListener('dragover',onReportDragOver);
   doc.addEventListener('drop',onReportDrop);
  }catch{}
 };
 reportFrame?.addEventListener('load',bindReportDrop);
 window.addEventListener('blur',onBlur);
 return {
  dispose(){
   input.removeEventListener('paste',onPaste);
   window.removeEventListener('dragenter',onDragEnter);
   window.removeEventListener('dragover',onDragOver);
   window.removeEventListener('dragleave',onDragLeave);
   window.removeEventListener('drop',onDrop);
   window.removeEventListener('blur',onBlur);
   reportFrame?.removeEventListener('load',bindReportDrop);
   unbindReportDrop();
   hint.remove();
  },
 };
}
