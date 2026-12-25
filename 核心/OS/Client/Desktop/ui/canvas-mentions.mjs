// Shared Workspace chat. Listing reads names; selection freezes the chosen
// objects before they enter the draft owned by this conversation.
import {artistName} from '../../../Program/workspace/artist-identity.mjs';
import {parseLocation,matchesLocation,mentionToken} from '../../../Program/workspace/address.mjs';

export function bindCanvasMentions({input,button,picker,frame,read,select,onLayout,onError}){
 const doc=input.ownerDocument;
 let mode='',request=0,project='',options=[],active=0,loading=false,selecting=false;
 button.setAttribute('aria-controls',picker.id);
 button.setAttribute('aria-expanded','false');
 const token=()=>mentionToken(input);
 const available=()=>{const f=frame();return f.canvas_editing&&f.configured&&f.ready&&f.expanded&&!f.decision;};
 const sameScope=(f)=>available()&&f.task_id===frame().task_id&&f.core_epoch===frame().core_epoch;
 function hide(){
  request++;mode='';project='';options=[];loading=false;selecting=false;active=0;
  picker.hidden=true;picker.replaceChildren();button.setAttribute('aria-expanded','false');
  input.removeAttribute('aria-activedescendant');
 }
 function dismiss(){hide();onLayout();}
 function visibleOptions(){
  const q=parseLocation(mode==='mention'?token()?.query:'');
  return options.filter(ref=>matchesLocation(q,ref.coord,ref.index,ref.name??ref.title)&&
    (q.version?ref.versionId===q.version:!ref.alternate));
 }
 async function pick(ref){
  if(selecting||!ref)return;
  const own=request,scope=frame(),at=mode==='mention'?token():null;
  selecting=true;
  try{
   const result=await read('references',{projectId:project,referenceId:ref.id});
   if(request!==own||!sameScope(scope))return;
   const now=token();
   if(at&&(!now||at.start!==now.start||at.end!==now.end||at.query!==now.query))return;
   const saved=await select(result.reference,true);
   if(saved?.ok===false||request!==own||!sameScope(scope))return;
   const current=token();
   dismiss();
   if(at&&current?.start===at.start&&current.end===at.end&&current.query===at.query){
    input.setRangeText('',at.start,at.end,'end');input.dispatchEvent(new Event('input',{bubbles:true}));
   }
   input.focus();
  }catch(error){if(own===request)onError(error);}
  finally{if(own===request)selecting=false;}
 }
 function render(){
  if(!mode)return;
  picker.replaceChildren();
  const list=visibleOptions();
  if(loading||!list.length){
   picker.textContent=loading?'正在读取画布…':options.length?'没有匹配的对象':'画布里还没有对象';
   input.removeAttribute('aria-activedescendant');return;
  }
  active=Math.min(active,list.length-1);
  const start=Math.max(0,Math.floor(active/50)*50),end=Math.min(start+50,list.length);
  function page(text,to){const b=doc.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{active=to;render();};picker.append(b);}
  if(start)page('上一页',start-1);
  for(let i=start;i<end;i++){
   const ref=list[i],row=doc.createElement('button'),name=doc.createElement('span'),kind=doc.createElement('small');
   row.id='canvas-option-'+i;row.type='button';row.setAttribute('role','option');
   row.setAttribute('aria-selected',String(i===active));
   if(ref.thumbnail?.startsWith('data:image/png;base64,')){
    const thumb=doc.createElement('img');thumb.width=thumb.height=32;thumb.alt='';thumb.src=ref.thumbnail;row.append(thumb);
   }
   name.textContent=ref.title;kind.textContent=ref.kind==='folder'?'文件夹':ref.kind==='image'?'图片':ref.kind==='expert'?'专家':'画布对象';
   row.append(name,kind);row.onclick=()=>void pick(ref);picker.append(row);
  }
  if(end<list.length)page('下一页',end);
  const row=doc.getElementById('canvas-option-'+active);
  input.setAttribute('aria-activedescendant',row.id);row.scrollIntoView({block:'nearest'});
 }
 async function open(next){
  if(!available())return;
  if(mode===next){active=0;render();onLayout();return;}
  hide();mode=next;loading=true;picker.hidden=false;
  const own=request,scope=frame();
  button.setAttribute('aria-expanded','true');render();onLayout();
  try{
   const result=await read('references',{listOnly:true});
   if(own!==request||!sameScope(scope))return;
   options=result.references||[];project=result.projectId;loading=false;render();onLayout();
  }catch(error){if(own===request){dismiss();onError(error);}}
 }
 function edit(event){
  if(!available()||event.isComposing)return;
  if(token())void open('mention');else if(mode==='mention')dismiss();
 }
 function key(event){
  if(!mode||!available()||event.isComposing||event.keyCode===229||event.ctrlKey||event.altKey||event.metaKey||event.shiftKey)return;
  if(!['Escape','ArrowDown','ArrowUp','Enter'].includes(event.key))return;
  event.preventDefault();event.stopImmediatePropagation();
  if(event.key==='Escape'){dismiss();return;}
  const list=visibleOptions();
  if(!list.length)return;
  if(event.key==='Enter'){void pick(list[active]);return;}
  active=Math.max(0,Math.min(list.length-1,active+(event.key==='ArrowDown'?1:-1)));render();
 }
 function outside(event){if(mode&&!picker.contains(event.target)&&!button.contains(event.target)&&event.target!==input)dismiss();}
 button.onclick=()=>mode?dismiss():void open('button');
 input.addEventListener('input',edit);input.addEventListener('compositionend',edit);input.addEventListener('keydown',key,true);
 doc.addEventListener('pointerdown',outside,true);
 return {hide,close(){hide();button.onclick=null;input.removeEventListener('input',edit);input.removeEventListener('compositionend',edit);input.removeEventListener('keydown',key,true);doc.removeEventListener('pointerdown',outside,true);}};
}

// Project metadata travels with the same message on replay. Expose only
// navigation on these chips. No file opening, submission or model invocation.
export function canvasTranscript(value,projectId,reveal){
 const marker='〔只读画布引用。需要像素时按编号使用 canvas 的 view 操作〕\n';
 if(!projectId||typeof value!=='string')return null;
 const i=value.lastIndexOf(marker);
 if(i<0||i&&value[i-1]!=='\n')return null;
 let data;
 try{data=JSON.parse(value.slice(i+marker.length));}catch{return null;}
 if(data?.project_id!==projectId||!data.items?.length||!Array.isArray(data.items)||data.items.length>40)return null;
 const links=[];
 for(const v of data.items){
  if(!/^-?[A-Z]{1,7}-?[1-9]\d{0,7}$/.test(v?.readFromCoord||''))return null;
  const ref={projectId,coordAtSend:v.readFromCoord};
  const artist=v.actor_id==='artist-default';
  if(artist)ref.artist=true;
  else{
   if(![v.placement_id,v.artifact_id,v.version_id].every(s=>typeof s==='string'&&/^[a-z0-9_-]{1,130}$/i.test(s))||!/^[0-9a-f]{64}$/.test(v.sha256))return null;
   Object.assign(ref,{placementId:v.placement_id,artifactId:v.artifact_id,versionId:v.version_id});
  }
  links.push({label:'@'+ref.coordAtSend+'  '+(artist?artistName+' · 绘图专家':v.version_id),open:()=>reveal(ref)});
 }
 return {text:value.slice(0,i).trimEnd(),links};
}
