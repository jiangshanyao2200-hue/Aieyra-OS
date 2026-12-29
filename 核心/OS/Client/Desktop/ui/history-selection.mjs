import {bindDialog} from './interaction.mjs';
import {clipboardWriter} from './copy-gesture.mjs';

const button=(label,id)=>{const b=document.createElement('button');b.type='button';b.className='ui-content-button';b.textContent=label;b.dataset.aidebug=id;return b;};
const member=(root,node)=>node?.nodeType===3&&root.contains(node);
const chars=(s,n)=>Array.from(s.slice(0,n)).length;

// Markdown decorations (link destinations, list bullets and theme captions) are
// not source positions. Accept only text nodes with one ordered alignment.
function sourceNodes(root,source){
 const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];let n;
 while((n=walk.nextNode()))if(n.data&&!n.parentElement.closest('.task-mark,.markdown-code-caption,[aria-hidden=true]'))nodes.push({node:n,text:n.data});
 let left=0,right=source.length;
 for(const part of nodes){part.lo=source.indexOf(part.text,left);if(part.lo>=0)left=part.lo+part.text.length;}
 for(const part of nodes.slice().reverse()){part.hi=right>=part.text.length?source.lastIndexOf(part.text,right-part.text.length):-1;if(part.hi>=0)right=part.hi;}
 return nodes.filter(p=>p.lo>=0&&p.lo===p.hi);
}
export function paintHistoryMarks(root,row){
 if(!row?.marks?.length)return;
 const text=typeof row.text==='string'?row.text:'';
 if(!text)return;
 const points=[0];for(const c of text)points.push(points.at(-1)+c.length);
 const maxIndex=points.length-1;
 const ordered=row.marks
  .filter(m=>m&&Number.isInteger(m.start)&&Number.isInteger(m.end)&&m.end>m.start)
  .map(m=>({start:Math.max(0,Math.min(maxIndex,m.start)),end:Math.max(0,Math.min(maxIndex,m.end))}))
  .filter(m=>m.end>m.start)
  .sort((a,b)=>b.start-a.start||b.end-a.end);
 if(!ordered.length)return;
 for(const p of sourceNodes(root,text)){
  let limit=p.node.length;
  for(const mark of ordered){
   const a=Math.max(0,points[mark.start]-p.lo),b=Math.min(limit,points[mark.end]-p.lo);if(!(a<b))continue;
   const node=p.node.splitText(a);node.splitText(b-a);
   const item=document.createElement('mark');item.className='hx-highlight';node.replaceWith(item);item.append(node);
   limit=a;
  }
 }
}
// AI-NODE: eyra.selection | 选区修订 | export function historySelection | eyra.history
export function historySelection(list,{api,rowFor,scope,refresh,fail}){
 const doc=list.ownerDocument,win=doc.defaultView,bar=doc.createElement('div'),copy=button('复制','history.selection.copy'),mark=button('标记','history.selection.mark'),edit=button('修改','history.selection.edit');
 bar.className='ui-menu hx-selection';bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','所选文字');bar.popover='manual';bar.append(copy,mark,edit);
 let current=null,dialog=null,controller=null,pending=false,opened=false,frame=0,ticket=0;
 function hide(){if(bar.matches(':popover-open'))bar.hidePopover();current=null;}
 function update(){
  frame=0;if(!opened||pending||dialog)return;
  const sel=doc.getSelection();if(!sel?.rangeCount||sel.isCollapsed){if(!bar.contains(doc.activeElement))hide();return;}
  const range=sel.getRangeAt(0),startEl=range.startContainer.nodeType===1?range.startContainer:range.startContainer.parentElement,body=startEl?.closest?.('.hx-message > .chat-text');
  if(!body||!list.contains(body)||!body.contains(range.endContainer)||!body.checkVisibility()){hide();return;}
  const row=rowFor(body.parentElement.dataset.historyId);if(!row||row.kind!=='message'){hide();return;}
  const value=range.toString();if(!value.trim()){hide();return;}
  current={value,row,scope:scope(),body};const rect=range.getBoundingClientRect();
  let canEdit=false;
  if(typeof api.context==='function'&&row.editable&&member(body,range.startContainer)&&member(body,range.endContainer)){
   const parts=sourceNodes(body,row.text),a=parts.find(p=>p.node===range.startContainer),b=parts.find(p=>p.node===range.endContainer);
   if(a&&b){const start=a.lo+range.startOffset,end=b.lo+range.endOffset;if(row.text.slice(start,end)===value){
    Object.assign(current,{start:chars(row.text,start),end:chars(row.text,end)});canEdit=true;
   }}
  }
  mark.hidden=edit.hidden=!canEdit;mark.textContent=row.marks?.some(m=>m.start<=current.start&&m.end>=current.end)?'取消标记':'标记';
  if(!bar.matches(':popover-open'))bar.showPopover();
  const size=bar.getBoundingClientRect();bar.style.left=Math.max(6,Math.min(win.innerWidth-size.width-6,rect.left+(rect.width-size.width)/2))+'px';
  bar.style.top=Math.max(6,Math.min(win.innerHeight-size.height-6,rect.top>size.height+12?rect.top-size.height-6:rect.bottom+6))+'px';
 }
 function schedule(){if(!frame)frame=win.requestAnimationFrame(update);}
 bar.onpointerdown=e=>{if(e.button===0)e.preventDefault();};
 function same(s){const now=scope();return opened&&s.scope.task_id===now.task_id&&s.scope.segment===now.segment;}
 async function submit(s,action,replacement){
  if(!s||!same(s))throw Error('会话已切换，请重新选择。');
  const result=await api.context({...s.scope,action,entry_id:s.row.id,version:s.row.edit_version||0,start:s.start,end:s.end,selected:s.value,replacement});
  if(result?.ok!==true)throw Error(result?.error||'未能保存修改。');
  if(same(s)){doc.getSelection()?.removeAllRanges();hide();await refresh();}
 }
 copy.onclick=async()=>{const s=current,own=ticket;if(!s)return;try{await clipboardWriter(api)(s.value);if(own===ticket)hide();}catch(e){if(opened&&own===ticket)fail(e.message);}};
 mark.onclick=async()=>{if(pending||!current)return;const s=current,own=ticket;pending=true;try{await submit(s,'message_mark');}catch(e){if(opened&&own===ticket)fail(e.message);}finally{if(own===ticket)pending=false;}};
 edit.onclick=()=>{
  const s=current;if(!s||pending||dialog)return;hide();dialog=doc.createElement('dialog');dialog.className='contact-editor hx-edit';dialog.setAttribute('aria-label','修改消息');
  const shell=doc.createElement('div'),title=doc.createElement('h3'),field=doc.createElement('textarea'),actions=doc.createElement('footer'),error=doc.createElement('p'),cancel=button('取消','history.selection.cancel'),save=button('保存','history.selection.save');
  shell.className='ce-shell';title.textContent='修改消息';field.value=s.value;field.setAttribute('aria-label','修改所选文字');error.setAttribute('role','alert');error.hidden=true;actions.append(cancel,save);shell.append(title,field,error,actions);dialog.append(shell);doc.body.append(dialog);
  controller=bindDialog(dialog,{opener:s.body.parentElement,canClose:()=>!pending,remove:true,onClose(){dialog=null;controller=null;}});
  cancel.onclick=()=>controller?.close();save.onclick=async()=>{if(pending)return;const own=ticket;pending=true;field.readOnly=cancel.disabled=save.disabled=true;try{await submit(s,'message_edit',field.value);if(own===ticket){pending=false;controller?.close();}}catch(e){if(own===ticket){error.textContent=e.message;error.hidden=false;}}finally{if(own===ticket){pending=false;field.readOnly=cancel.disabled=save.disabled=false;}}};
  controller.show();field.focus();field.select();
 };
 function key(e){if(e.key==='Escape'&&bar.matches(':popover-open')){e.preventDefault();e.stopImmediatePropagation();hide();}}
 return {open(){if(opened)return;opened=true;doc.body.append(bar);doc.addEventListener('selectionchange',schedule);doc.addEventListener('keydown',key,true);win.addEventListener('resize',schedule);list.addEventListener('pointerup',schedule);},
 reset(){ticket++;pending=false;hide();if(dialog){controller?.destroy();dialog.remove();dialog=controller=null;}},
 scroll(){if(!bar.contains(doc.activeElement))hide();},
 close(){this.reset();opened=false;bar.remove();doc.removeEventListener('selectionchange',schedule);doc.removeEventListener('keydown',key,true);win.removeEventListener('resize',schedule);list.removeEventListener('pointerup',schedule);win.cancelAnimationFrame(frame);frame=0;}};
}
