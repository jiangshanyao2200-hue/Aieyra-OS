// AI-CHAIN: code.canvas -> desktop.ipc | Explicit selection via the shared, serialized project index. | partners | partners.scope
import {setControlIcon} from '../../Client/Desktop/ui/interaction.mjs';
export function setupProjectMenu(root,api,{active,signal,warn,refresh,select}){
 const doc=root.ownerDocument;
 const trigger=doc.createElement('button'),box=doc.createElement('div');
 trigger.type='button';trigger.className='code-projects';
 setControlIcon(trigger,'folder','切换或关联项目');
 trigger.setAttribute('aria-expanded','false');root.querySelector('.code-nav').append(trigger);
 box.className='code-chooser';box.hidden=true;box.dataset.canvasInput='';
 box.setAttribute('role','region');box.setAttribute('aria-label','项目');root.append(box);
 let version=0,busy=false;
 function close(focus=false){
  version++;box.hidden=true;trigger.setAttribute('aria-expanded','false');
  if(focus)trigger.focus({preventScroll:true});
 }
 const item=(text,click)=>{
  const button=doc.createElement('button');button.type='button';button.textContent=text;
  button.onclick=click;box.append(button);return button;
 };
 async function run(fn){
  if(busy||!active())return;
  const current=root.dataset.projectId;
  busy=true;box.inert=true;
  try{
   const result=await fn(current);
   if(!active()||current!==root.dataset.projectId||result?.cancelled)return;
   if(result?.ok===false)throw Error(result.error?.message||result.error||'未完成项目切换');
   close(true);if(result?.value?.id)select(result.value.id);else refresh();
  }catch(error){if(active()){close(true);warn(error.message);}}
  finally{busy=false;box.inert=false;}
 }
 async function open(){
  if(!box.hidden){close(true);return;}
  const v=++version;
  try{
   const listing=await api.codeProject({action:'list'});
   if(v!==version||!active())return;
   const {current,projects}=listing?.value||{};
   if(!projects||current!==root.dataset.projectId){refresh();return;}
   box.replaceChildren();
   const label=doc.createElement('strong');label.textContent='项目';box.append(label);
   for(const {id,name} of projects){
    const row=item(name,()=>id===current?close(true):run(current=>api.codeProject({action:'select',id,current})));
    if(id===current)row.setAttribute('aria-current','true');
   }
   item('新建项目',()=>{
    const form=doc.createElement('form'),input=doc.createElement('input'),submit=doc.createElement('button');
    input.maxLength=72;input.required=true;input.placeholder='项目名称';input.setAttribute('aria-label','项目名称');
    submit.textContent='新建';form.append(input,submit);
    form.onsubmit=e=>{e.preventDefault();const name=input.value.trim();if(name)void run(current=>api.codeProject({action:'create',current,name}));};
    box.replaceChildren(form);input.focus();
   }).className='code-new';
   item('关联本机目录…',()=>run(id=>api.codeMap({id,action:'attach'})));
   if(root.dataset.mapped)item('重新索引',()=>run(id=>api.codeMap({id,action:'scan'})));
   box.hidden=false;trigger.setAttribute('aria-expanded','true');
   box.querySelector('[aria-current]')?.focus({preventScroll:true});
  }catch(error){if(active()&&v===version)warn(error.message);}
 }
 trigger.onclick=open;
 doc.addEventListener('pointerdown',e=>{if(!trigger.contains(e.target)&&!box.contains(e.target))close();},{signal,capture:true});
 doc.defaultView.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.isComposing&&!box.hidden){e.preventDefault();e.stopImmediatePropagation();close(true);}
 },{capture:true,signal});
 signal.addEventListener('abort',()=>{close();trigger.remove();box.remove();},{once:true});
 return {close};
}
