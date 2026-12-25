// AI-CHAIN: ui.entry -> desktop.extensions | 独立窗显示当前程序或会话名称 | topbar | topbar.detach
import {mountProgramIcon} from './program-icons.mjs';

// Keep the full Windows title and the concise OS route label distinct.
// Conversation names belong to the user, including any Aieyra prefix.
export function moduleTitle({kind,title='',chatTarget}){
 if(kind==='conversation'||chatTarget)return title;
 if(kind==='code'&&title==='Aieyra 编程')return 'Code';
 if(kind==='servers'&&title==='Aieyra 服务器')return '服务器管理';
 return title.replace(/^Aieyra /,'');
}

export function createModuleTitlebar(doc=document){
 const brand=doc.querySelector('.module-brand'),mark=brand.querySelector('.module-mark');
 const label=doc.getElementById('module-title'),dock=doc.getElementById('module-dock');
 let kind='',target=null,title='',action='';
 function update(value={}){
  if(value.kind){kind=value.kind;doc.body.dataset.module=kind;}
  if('chatTarget' in value)target=value.chatTarget;
  if(value.desk!==undefined)dock.hidden=value.desk===true;
  if(Number.isFinite(value.barHeight))doc.documentElement.style.setProperty('--bar-height',value.barHeight+'px');
  if(value.title)title=value.title;
  if(!kind)return;
  const text=moduleTitle({kind,title,chatTarget:target});
  if(label.textContent!==text){
   label.textContent=text;
   doc.title=title.startsWith('Aieyra ')?title:title+' · Aieyra';
  }
  const icon=kind==='conversation'?'contacts':kind;
  if(!mountProgramIcon(mark,icon))mountProgramIcon(mark,'home');
  // The directory and conversations have no secondary program agent.
  // Preserve their native drag region even while switching rooms.
  const passive=!action||kind==='conversation'||kind==='contacts';
  brand.toggleAttribute('data-passive',passive);
  mark.disabled=passive;
  if(passive){
   mark.setAttribute('aria-hidden','true');mark.removeAttribute('aria-label');
  }else{
   mark.removeAttribute('aria-hidden');mark.setAttribute('aria-label',text+'，'+action);
  }
 }
 return {update,bindAction(){
  if(mark.onclick)action=mark.getAttribute('aria-label')||'展开或折叠对话';
  update();
 }};
}
