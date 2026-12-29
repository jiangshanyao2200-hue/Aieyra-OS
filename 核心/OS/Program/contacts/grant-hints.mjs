// AI-CHAIN: contacts.session -> os.matrix-library | Explain a blocked grant without modifying the member draft. | browser | browser.entry
export function explainGrants(ids,rows){
 const directory=new Map((Array.isArray(rows)?rows:[]).filter(row=>row&&typeof row.id==='string').map(row=>[row.id,row]));
 const blocked=new Map(),missing=new Set();
 for(const raw of ids||[]){
  const id=typeof raw==='string'?raw.trim():'';
  if(!id)continue;
  const item=directory.get(id);
  if(!item){missing.add(id);continue;}
  if(!item.enabled)blocked.set(id,[id]);
  else if(Array.isArray(item.blockedBy)){
   const deps=item.blockedBy.filter(dep=>typeof dep==='string'&&dep.trim());
   if(deps.length)blocked.set(id,deps);
  }
 }
 return {blocked,missing};
}
export function bindGrantHints({api,doc,roleTools,grantList,labels,readState,selected}){
 const win=doc.defaultView,notice=doc.createElement('p');
 notice.className='ce-grant-info';notice.hidden=true;notice.setAttribute('role','status');
 grantList.after(notice);
 let revision=0,report=null;
 const splitIds=raw=>String(raw||'').split(',').map(s=>s.trim()).filter(Boolean);
 function paint(){
  const state=readState();
  if(!state||roleTools.hidden||!roleTools.open)return;
  const mode=state.toolMode;
  const controls=[...grantList.querySelectorAll('input')];
  const ids=controls.flatMap(c=>splitIds(c.value));
  const chosen=new Set(mode==='all'?ids:mode==='none'?[]:selected());
  const {blocked,missing}=explainGrants(ids,report?.rows);
  const title=id=>(labels&&Object.prototype.hasOwnProperty.call(labels,id)&&labels[id])||id;
  const paused=new Set();
  for(const input of controls){
   const names=splitIds(input.value),base=input.closest?.('label');
   const off=names.filter(id=>blocked.has(id));
   const hint=new Set();
   for(const id of off){
    for(const dep of blocked.get(id)){
     hint.add(title(dep));
     if(chosen.has(id))paused.add(title(dep));
    }
   }
   const reason=hint.size?'工具库已关闭'+[...hint].join('、'):'';
   if(reason){
    if(base){base.dataset.restricted=off.length===names.length?'all':'part';base.title=reason;}
    input.setAttribute('aria-description',reason);
   }else{
    if(base){delete base.dataset.restricted;base.removeAttribute('title');}
    input.removeAttribute('aria-description');
   }
  }
  const unknown=[...missing].filter(id=>chosen.has(id));
  const text=!chosen.size?'这个角色不调用工具':
   !report?'暂时无法核对工具库开关，成员选择已保留':
   paused.size?'工具库已关闭'+[...paused].join('、')+'。保留本页选择，开启后再按任务核验':
   unknown.length?'部分工具尚未登记，使用前由宿主核验':'';
  notice.hidden=!text;notice.textContent=text;
  notice.toggleAttribute('data-blocked',!!paused.size);
  roleTools.dataset.directory=String(report?.revision??'');
 }
 async function read(){
  const state=readState(),turn=++revision;
  if(!state||roleTools.hidden||!roleTools.open||typeof api?.computer!=='function')return;
  let response;
  try{response=await api.computer({action:'tool_directory'});}catch{}
  if(turn!==revision||state!==readState())return;
  report=response?.ok&&Array.isArray(response.rows)?response:null;paint();
 }
 const changed=e=>{if(e.detail?.source!=='contact')void read();};
 win?.addEventListener?.('os-tool-policy-changed',changed);
 function reset(){revision++;report=null;notice.hidden=true;notice.textContent='';delete roleTools.dataset.directory;}
 return {read,paint,reset,close(){reset();win?.removeEventListener?.('os-tool-policy-changed',changed);notice.remove?.();}};
}
